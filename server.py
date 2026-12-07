#!/usr/bin/env python3
"""Servidor de demostración de Raíz Nutrición: API JSON + SQLite.
Usa solo la librería estándar de Python. Correr:  python3 server.py
"""
import json, sqlite3, hashlib, secrets, os, re, datetime
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

DB = os.environ.get("DB_PATH", "clinica.db")
PORT = int(os.environ.get("PORT", "8765"))
# En tu compu escucha solo en 127.0.0.1. En un hosting (Render pone RENDER=true) tiene que escuchar en 0.0.0.0.
HOST = os.environ.get("HOST", "0.0.0.0" if os.environ.get("RENDER") else "127.0.0.1")
SESIONES = {}  # token -> (usuario_id, rol). En producción: tabla con vencimiento.


class Err(Exception):
    def __init__(self, code, msg):
        self.code, self.msg = code, msg


def conn():
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys=ON")
    return c


def hash_clave(clave, salt=None):
    salt = salt or secrets.token_hex(8)
    h = hashlib.scrypt(clave.encode(), salt=salt.encode(), n=2**14, r=8, p=1).hex()
    return f"{salt}${h}"


def clave_ok(clave, guardado):
    return secrets.compare_digest(hash_clave(clave, guardado.split("$")[0]), guardado)


# ---- Conversión de filas SQL al formato que ya usa el front (camelCase) ----
def user_out(r):
    return {"id": r["id"], "rol": r["rol"], "nombre": r["nombre"], "email": r["email"], "hc": r["hc"],
            "dni": r["dni"], "tel": r["tel"], "nacimiento": r["nacimiento"], "obraSocial": r["obra_social"],
            "nroAfiliado": r["nro_afiliado"], "profAsignado": r["prof_asignado"], "profIndex": r["prof_index"]}
    # Ojo: clave_hash NO sale nunca de la base.


def turno_out(r):
    return {"id": r["id"], "uid": r["uid"], "prof": r["prof"], "fecha": r["fecha"], "hora": r["hora"],
            "mod": r["modalidad"], "cobertura": r["cobertura"], "bono": r["bono"] or "",
            "estado": r["estado"], "llegada": r["llegada"] or ""}


def boleta_out(r):
    return {"id": r["id"], "uid": r["uid"], "prof": r["prof"], "concepto": r["concepto"], "monto": r["monto"],
            "fecha": r["fecha"], "estado": r["estado"], "motivoRechazo": r["motivo_rechazo"] or "",
            "archivo": r["archivo"], "mime": r["mime"], "dataUrl": r["adjunto"]}


def snapshot(c, rol, uid):
    """Devuelve solo lo que ESE usuario tiene permiso de ver."""
    q = lambda sql, *a: c.execute(sql, a).fetchall()
    if rol == "paciente":
        users = q("SELECT * FROM usuarios WHERE id=? OR rol='profesional'", uid)
        turnos = q("SELECT * FROM turnos WHERE uid=?", uid)
        boletas = q("SELECT * FROM boletas WHERE uid=?", uid)
        visibles = {uid}
    else:  # demo: en producción los pacientes se piden de a páginas con /api/pacientes
        users = q("SELECT * FROM usuarios")
        turnos = q("SELECT * FROM turnos WHERE fecha >= date('now','-60 day')")
        boletas = q("SELECT * FROM boletas")
        visibles = {u["id"] for u in users if u["rol"] == "paciente"}
    fichas = {}
    for f in q("SELECT * FROM fichas"):
        if f["uid"] in visibles:
            fichas[f["uid"]] = {"talla": f["talla"], "objetivo": f["objetivo"] or "", "patologias": f["patologias"] or "",
                                "alergias": f["alergias"] or "", "medicacion": f["medicacion"] or "",
                                "indicaciones": f["indicaciones"] or "", "mediciones": [], "notasPrivadas": []}
    for m in q("SELECT * FROM mediciones ORDER BY fecha"):
        if m["uid"] in fichas:
            fichas[m["uid"]]["mediciones"].append({"id": m["id"], "f": m["fecha"], "kg": m["kg"], "cintura": m["cintura"],
                                                    "grasa": m["grasa"], "musculo": m["musculo"]})
    if rol == "profesional":  # solo ellos reciben las notas privadas
        for n in q("SELECT * FROM notas_privadas ORDER BY fecha"):
            if n["uid"] in fichas:
                fichas[n["uid"]]["notasPrivadas"].append({"id": n["id"], "f": n["fecha"], "prof": n["prof_nombre"], "texto": n["texto"]})
    ocupados = [{"prof": t["prof"], "fecha": t["fecha"], "hora": t["hora"]}
                for t in q("SELECT prof,fecha,hora FROM turnos WHERE estado<>'cancelado' AND fecha>=date('now')")]
    return {"users": [user_out(u) for u in users], "turnos": [turno_out(t) for t in turnos],
            "boletas": [boleta_out(b) for b in boletas], "fichas": fichas, "ocupados": ocupados,
            "bloqueos": [dict(b) for b in q("SELECT * FROM bloqueos")]}


# ---- Escrituras, con permisos por rol ----
def put_turno(c, ses, tid, b):
    rol, uid = ses
    if rol == "paciente" and b.get("uid") != uid:
        raise Err(403, "No podés sacar turnos a nombre de otra persona.")
    previo = c.execute("SELECT uid FROM turnos WHERE id=?", (tid,)).fetchone()
    if previo and rol == "paciente" and previo["uid"] != uid:
        raise Err(403, "Ese turno no es tuyo.")
    try:
        c.execute("""INSERT INTO turnos(id,uid,prof,fecha,hora,modalidad,cobertura,bono,estado,llegada)
                     VALUES(?,?,?,?,?,?,?,?,?,?)
                     ON CONFLICT(id) DO UPDATE SET prof=excluded.prof, fecha=excluded.fecha, hora=excluded.hora,
                       modalidad=excluded.modalidad, cobertura=excluded.cobertura, bono=excluded.bono,
                       estado=excluded.estado, llegada=excluded.llegada""",
                  (tid, b["uid"], b["prof"], b["fecha"], b["hora"], b["mod"], b.get("cobertura"), b.get("bono"),
                   b.get("estado", "confirmado"), b.get("llegada")))
    except sqlite3.IntegrityError:
        raise Err(409, "Ese horario ya está ocupado. Elegí otro.")


def put_boleta(c, ses, bid, b):
    rol, uid = ses
    previo = c.execute("SELECT uid FROM boletas WHERE id=?", (bid,)).fetchone()
    if rol == "paciente":
        if b.get("uid") != uid or (previo and previo["uid"] != uid):
            raise Err(403, "Solo podés cargar boletas propias.")
        b = dict(b, estado="pendiente", motivoRechazo="")  # el paciente no se aprueba a sí mismo
    elif rol == "profesional":
        raise Err(403, "Las boletas las gestiona recepción.")
    c.execute("""INSERT INTO boletas(id,uid,prof,concepto,monto,fecha,estado,motivo_rechazo,archivo,mime,adjunto)
                 VALUES(?,?,?,?,?,?,?,?,?,?,?)
                 ON CONFLICT(id) DO UPDATE SET estado=excluded.estado, motivo_rechazo=excluded.motivo_rechazo""",
              (bid, b["uid"], b.get("prof"), b["concepto"], b["monto"], b["fecha"], b.get("estado", "pendiente"),
               b.get("motivoRechazo"), b.get("archivo"), b.get("mime"), b.get("dataUrl")))


def put_ficha(c, ses, uid, b):
    rol, mi_id = ses
    if rol == "recepcion" or (rol == "paciente" and uid != mi_id):
        raise Err(403, "No tenés acceso a esa ficha clínica.")
    if rol == "profesional":
        c.execute("""INSERT INTO fichas(uid,talla,objetivo,patologias,alergias,medicacion,indicaciones) VALUES(?,?,?,?,?,?,?)
                     ON CONFLICT(uid) DO UPDATE SET talla=excluded.talla, objetivo=excluded.objetivo, patologias=excluded.patologias,
                       alergias=excluded.alergias, medicacion=excluded.medicacion, indicaciones=excluded.indicaciones""",
                  (uid, b.get("talla"), b.get("objetivo"), b.get("patologias"), b.get("alergias"), b.get("medicacion"), b.get("indicaciones")))
        c.execute("DELETE FROM notas_privadas WHERE uid=?", (uid,))
        for n in b.get("notasPrivadas", []):
            c.execute("INSERT INTO notas_privadas VALUES(?,?,?,?,?)", (n["id"], uid, n["f"], n.get("prof"), n["texto"]))
    else:
        c.execute("INSERT OR IGNORE INTO fichas(uid) VALUES(?)", (uid,))
    c.execute("DELETE FROM mediciones WHERE uid=?", (uid,))  # el paciente solo puede tocar sus mediciones
    for m in b.get("mediciones", []):
        c.execute("INSERT INTO mediciones VALUES(?,?,?,?,?,?,?)",
                  (m["id"], uid, m["f"], m.get("kg"), m.get("cintura"), m.get("grasa"), m.get("musculo")))


def put_usuario(c, ses, uid, b):
    rol = ses[0]
    nuevo = not c.execute("SELECT 1 FROM usuarios WHERE id=?", (uid,)).fetchone()
    if rol == "profesional" and not nuevo:  # el profesional solo corrige la cobertura del paciente
        c.execute("UPDATE usuarios SET obra_social=?, nro_afiliado=? WHERE id=? AND rol='paciente'",
                  (b.get("obraSocial"), b.get("nroAfiliado"), uid))
        return {}
    if rol != "recepcion":
        raise Err(403, "Solo recepción da de alta pacientes o modifica sus datos personales.")
    if nuevo:
        n = c.execute("SELECT COALESCE(MAX(CAST(SUBSTR(hc,4) AS INTEGER)),0)+1 FROM usuarios").fetchone()[0]
        hc = f"HC-{n:04d}"  # en PostgreSQL: una SEQUENCE
        clave = b.get("clave") or secrets.token_urlsafe(6)
        try:
            c.execute("INSERT INTO usuarios(id,rol,nombre,email,clave_hash,hc,dni,tel,nacimiento,obra_social,nro_afiliado,prof_asignado) "
                      "VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                      (uid, "paciente", b["nombre"], b["email"].lower(), hash_clave(clave), hc, b.get("dni"), b.get("tel"),
                       b.get("nacimiento"), b.get("obraSocial"), b.get("nroAfiliado"), b.get("profAsignado")))
        except sqlite3.IntegrityError:
            raise Err(409, "Ya existe un paciente con ese DNI o correo.")
        return {"hc": hc, "claveInicial": clave}
    c.execute("UPDATE usuarios SET nombre=?,tel=?,nacimiento=?,obra_social=?,nro_afiliado=?,prof_asignado=? WHERE id=?",
              (b["nombre"], b.get("tel"), b.get("nacimiento"), b.get("obraSocial"), b.get("nroAfiliado"), b.get("profAsignado"), uid))
    return {}


def buscar_pacientes(c, ses, qs):
    if ses[0] == "paciente":
        raise Err(403, "Sin acceso al padrón.")
    q = (qs.get("q", [""])[0]).strip().lower()
    os_ = qs.get("os", ["all"])[0]
    page = max(1, int(qs.get("page", ["1"])[0]))
    size = min(50, int(qs.get("size", ["8"])[0]))
    where, args = "rol='paciente'", []
    if q:
        where += " AND (LOWER(nombre) LIKE ? OR dni LIKE ? OR LOWER(hc) LIKE ? OR LOWER(email) LIKE ?)"
        args += [f"%{q}%"] * 4
    if os_ != "all":
        where += " AND obra_social=?"
        args.append(os_)
    total = c.execute(f"SELECT COUNT(*) FROM usuarios WHERE {where}", args).fetchone()[0]
    rows = c.execute(f"SELECT * FROM usuarios WHERE {where} ORDER BY nombre LIMIT ? OFFSET ?", args + [size, (page - 1) * size]).fetchall()
    return {"total": total, "page": page, "size": size, "items": [user_out(r) for r in rows]}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def _send(self, code, obj):
        body = b"" if code == 204 else json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        for k, v in {"Content-Type": "application/json; charset=utf-8", "Content-Length": str(len(body)),
                     "Access-Control-Allow-Origin": "*",  # demo. En producción: solo el dominio de la clínica.
                     "Access-Control-Allow-Headers": "Content-Type, Authorization",
                     "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS",
                     "Access-Control-Allow-Private-Network": "true"}.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self): self._send(204, {})

    def _run(self, method):
        u = urlparse(self.path)
        path, qs = u.path, parse_qs(u.query)
        c = None
        try:
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n) or b"{}") if n else {}
            c = conn()
            if method == "POST" and path == "/api/login":
                r = c.execute("SELECT * FROM usuarios WHERE email=?", (str(body.get("email", "")).strip().lower(),)).fetchone()
                if not r or not clave_ok(str(body.get("clave", "")), r["clave_hash"]):
                    raise Err(401, "Correo o contraseña incorrectos.")
                tok = secrets.token_urlsafe(24)
                SESIONES[tok] = (r["id"], r["rol"])
                return self._send(200, {"token": tok, "user": user_out(r)})
            tok = (self.headers.get("Authorization") or "").replace("Bearer ", "")
            if tok not in SESIONES:
                raise Err(401, "Iniciá sesión para continuar.")
            uid, rol = SESIONES[tok]
            ses = (rol, uid)
            m = re.fullmatch(r"/api/(turnos|boletas|fichas|usuarios)/([\w.-]+)", path)
            if method == "GET" and path == "/api/snapshot":
                return self._send(200, snapshot(c, rol, uid))
            if method == "GET" and path == "/api/pacientes":
                return self._send(200, buscar_pacientes(c, ses, qs))
            if m and method == "PUT":
                fn = {"turnos": put_turno, "boletas": put_boleta, "fichas": put_ficha, "usuarios": put_usuario}[m.group(1)]
                extra = fn(c, ses, m.group(2), body)
                c.commit()
                return self._send(200, extra or {"ok": True})
            if m and method == "DELETE" and m.group(1) == "boletas":
                if rol != "recepcion":
                    raise Err(403, "Solo recepción elimina boletas.")
                c.execute("DELETE FROM boletas WHERE id=?", (m.group(2),))
                c.commit()
                return self._send(200, {"ok": True})
            raise Err(404, "No existe esa ruta.")
        except Err as e:
            self._send(e.code, {"error": e.msg})
        except (KeyError, ValueError, json.JSONDecodeError):
            self._send(400, {"error": "Datos incompletos o inválidos."})
        except sqlite3.Error:
            self._send(500, {"error": "Error en la base de datos. Probá de nuevo."})
        finally:
            if c:
                c.close()  # cierra y deshace lo que no se confirmó: evita bloqueos

    def do_GET(self):
        if urlparse(self.path).path in ("/", "/index.html"):  # sirve la página desde el mismo servidor
            f = os.path.join(os.path.dirname(os.path.abspath(__file__)), "clinica.html")
            if os.path.exists(f):
                data = open(f, "rb").read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
        self._run("GET")

    def do_POST(self): self._run("POST")
    def do_PUT(self): self._run("PUT")
    def do_DELETE(self): self._run("DELETE")


def iniciar_db():
    nueva = not os.path.exists(DB)
    c = conn()
    if nueva:
        c.executescript(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "schema.sql"), encoding="utf-8").read())
        hoy = datetime.date.today()
        d = lambda n: (hoy + datetime.timedelta(days=n)).isoformat()
        clave = hash_clave("demo123")
        U = "INSERT INTO usuarios(id,rol,nombre,email,clave_hash,hc,dni,tel,nacimiento,obra_social,nro_afiliado,prof_asignado,prof_index) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)"
        c.executemany(U, [
            ("p1", "paciente", "Sofía Méndez", "sofia@demo.com", clave, "HC-0001", "35842190", "2235412290", "1991-05-14", "OSDE", "61284901201", 0, None),
            ("p2", "paciente", "Tomás Rojas", "tomas@demo.com", clave, "HC-0002", "38910445", "2236189943", "1995-09-22", "Particular", "", 1, None),
            ("n1", "profesional", "Lic. Lucía Ferrer", "lucia@demo.com", clave, None, None, None, None, None, None, None, 0),
            ("n2", "profesional", "Lic. Martín Quiroga", "martin@demo.com", clave, None, None, None, None, None, None, None, 1),
            ("n3", "profesional", "Lic. Carolina Ibarra", "carolina@demo.com", clave, None, None, None, None, None, None, None, 2),
            ("s1", "recepcion", "Recepción Central", "recepcion@demo.com", clave, None, None, None, None, None, None, None, None)])
        c.execute("INSERT INTO turnos VALUES('t1','p1',0,?,'10:00','Presencial','Copago Obra Social','AUT-88412','confirmado','')", (d(1),))
        c.execute("INSERT INTO turnos VALUES('t2','p2',1,?,'11:00','Online','Particular','','confirmado','')", (d(1),))
        c.execute("INSERT INTO boletas VALUES('b1','p1',0,'Consulta inicial',28000,?,'pendiente','','comprobante.pdf','application/pdf',NULL)", (d(-2),))
        c.execute("INSERT INTO fichas VALUES('p1',165,'Descenso gradual de peso','Resistencia a la insulina leve','Lactosa','Metformina 500 mg','Desayuno: infusión + 2 tostadas integrales')")
        c.execute("INSERT INTO mediciones VALUES('m1','p1',?,71.4,79.5,28.5,29.3)", (d(-7),))
        c.execute("INSERT INTO notas_privadas VALUES('np1','p1',?, 'Lic. Lucía Ferrer','Buena adherencia. Refiere ansiedad dulce nocturna.')", (d(-7),))
        c.commit()
    c.close()


if __name__ == "__main__":
    iniciar_db()
    print(f"Servidor en http://localhost:{PORT}  (escucha en {HOST}, base: {DB})", flush=True)
    ThreadingHTTPServer((HOST, PORT), H).serve_forever()
