#!/usr/bin/env python3
"""Servidor de demostración de Raíz Nutrición: API JSON + SQLite + Archivos estáticos.
Listo para correr en local o desplegar en Render (host 0.0.0.0 y variable PORT).
"""
import json, sqlite3, hashlib, secrets, os, re, datetime, mimetypes
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB = os.environ.get("DB_PATH", os.path.join(BASE_DIR, "clinica.db"))
PORT = int(os.environ.get("PORT", "8765"))
HOST = os.environ.get("HOST", "0.0.0.0")
SESIONES = {}  # token -> (usuario_id, rol)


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


def user_out(r):
    return {
        "id": r["id"],
        "rol": r["rol"],
        "nombre": r["nombre"],
        "email": r["email"],
        "hc": r["hc"],
        "dni": r["dni"],
        "tel": r["tel"],
        "fnac": r["nacimiento"],
        "os": r["obra_social"],
        "af": r["nro_afiliado"],
        "profAsignado": r["prof_asignado"],
        "profIdx": r["prof_index"]
    }


def turno_out(r):
    est = r["estado"]
    if est == "en_espera":
        est = "espera"
    elif est == "en_consultorio":
        est = "consultorio"
    return {
        "id": r["id"],
        "uid": r["uid"],
        "prof": r["prof"],
        "fecha": r["fecha"],
        "hora": r["hora"],
        "mod": r["modalidad"],
        "cobertura": r["cobertura"] or "",
        "bono": r["bono"] or "",
        "estado": est,
        "llegada": int(r["llegada"]) if (r["llegada"] and str(r["llegada"]).isdigit()) else None
    }


def boleta_out(r):
    return {
        "id": r["id"],
        "uid": r["uid"],
        "prof": r["prof"],
        "concepto": r["concepto"],
        "cobertura": r["cobertura"] or "Particular",
        "bono": r["bono"] or "",
        "monto": r["monto"],
        "fecha": r["fecha"],
        "estado": r["estado"],
        "motivo": r["motivo_rechazo"] or "",
        "archivo": r["archivo"],
        "mime": r["mime"],
        "img": r["adjunto"]
    }


def snapshot(c, rol, uid):
    q = lambda sql, *a: c.execute(sql, a).fetchall()
    if rol == "paciente":
        users = q("SELECT * FROM usuarios WHERE id=? OR rol='profesional'", uid)
        turnos = q("SELECT * FROM turnos WHERE uid=?", uid)
        boletas = q("SELECT * FROM boletas WHERE uid=?", uid)
        visibles = {uid}
    else:
        users = q("SELECT * FROM usuarios")
        turnos = q("SELECT * FROM turnos WHERE fecha >= date('now','-90 day')")
        boletas = q("SELECT * FROM boletas")
        visibles = {u["id"] for u in users if u["rol"] == "paciente"}

    fichas = {}
    for f in q("SELECT * FROM fichas"):
        if f["uid"] in visibles:
            fichas[f["uid"]] = {
                "talla": f["talla"],
                "objetivo": f["objetivo"] or "",
                "patologias": f["patologias"] or "",
                "alergias": f["alergias"] or "",
                "medicacion": f["medicacion"] or "",
                "indic": f["indicaciones"] or "",
                "notas": "",
                "pesos": [],
                "notasPrivadas": []
            }
    for m in q("SELECT * FROM mediciones ORDER BY fecha"):
        if m["uid"] in fichas:
            fichas[m["uid"]]["pesos"].append({
                "id": m["id"],
                "f": m["fecha"],
                "kg": m["kg"],
                "cintura": m["cintura"],
                "grasa": m["grasa"],
                "musculo": m["musculo"]
            })
    if rol == "profesional":
        for n in q("SELECT * FROM notas_privadas ORDER BY fecha"):
            if n["uid"] in fichas:
                fichas[n["uid"]]["notasPrivadas"].append({
                    "id": n["id"], "f": n["fecha"], "prof": n["prof_nombre"], "texto": n["texto"]
                })
                fichas[n["uid"]]["notas"] = n["texto"]

    ocupados = [{"prof": t["prof"], "fecha": t["fecha"], "hora": t["hora"]}
                for t in q("SELECT prof,fecha,hora FROM turnos WHERE estado<>'cancelado' AND fecha>=date('now')")]

    return {
        "users": [user_out(u) for u in users],
        "turnos": [turno_out(t) for t in turnos],
        "boletas": [boleta_out(b) for b in boletas],
        "fichas": fichas,
        "ocupados": ocupados,
        "bloqueos": [dict(b) for b in q("SELECT * FROM bloqueos")]
    }


def put_turno(c, ses, tid, b):
    rol, uid = ses
    if rol == "paciente" and b.get("uid") != uid:
        raise Err(403, "No podés sacar turnos a nombre de otra persona.")
    previo = c.execute("SELECT uid FROM turnos WHERE id=?", (tid,)).fetchone()
    if previo and rol == "paciente" and previo["uid"] != uid:
        raise Err(403, "Ese turno no es tuyo.")

    est = b.get("estado", "confirmado")
    if est == "espera":
        est = "en_espera"
    elif est == "consultorio":
        est = "en_consultorio"

    llegada = str(b.get("llegada")) if b.get("llegada") else ""
    try:
        c.execute("""INSERT INTO turnos(id,uid,prof,fecha,hora,modalidad,cobertura,bono,estado,llegada)
                     VALUES(?,?,?,?,?,?,?,?,?,?)
                     ON CONFLICT(id) DO UPDATE SET prof=excluded.prof, fecha=excluded.fecha, hora=excluded.hora,
                       modalidad=excluded.modalidad, cobertura=excluded.cobertura, bono=excluded.bono,
                       estado=excluded.estado, llegada=excluded.llegada""",
                  (tid, b["uid"], b["prof"], b["fecha"], b["hora"], b["mod"],
                   b.get("cobertura", ""), b.get("bono", ""), est, llegada))
    except sqlite3.IntegrityError:
        raise Err(409, "Ese horario ya está ocupado. Elegí otro.")


def put_boleta(c, ses, bid, b):
    rol, uid = ses
    previo = c.execute("SELECT uid FROM boletas WHERE id=?", (bid,)).fetchone()
    if rol == "paciente":
        if b.get("uid") != uid or (previo and previo["uid"] != uid):
            raise Err(403, "Solo podés cargar boletas propias.")
        b = dict(b, estado="pendiente", motivo="")
    elif rol == "profesional":
        raise Err(403, "Las boletas las gestiona recepción.")

    c.execute("""INSERT INTO boletas(id,uid,prof,concepto,cobertura,bono,monto,fecha,estado,motivo_rechazo,archivo,mime,adjunto)
                 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
                 ON CONFLICT(id) DO UPDATE SET estado=excluded.estado, motivo_rechazo=excluded.motivo_rechazo""",
              (bid, b["uid"], b.get("prof", 0), b["concepto"], int(b.get("monto") or 0), b["fecha"],
               b.get("estado", "pendiente"), b.get("motivo", ""), b.get("archivo"), b.get("mime"), b.get("img")))


def put_ficha(c, ses, uid, b):
    rol, mi_id = ses
    if rol == "recepcion" or (rol == "paciente" and uid != mi_id):
        raise Err(403, "No tenés acceso a esa ficha clínica.")
    if rol == "profesional":
        c.execute("""INSERT INTO fichas(uid,talla,objetivo,patologias,alergias,medicacion,indicaciones) VALUES(?,?,?,?,?,?,?)
                     ON CONFLICT(uid) DO UPDATE SET talla=excluded.talla, objetivo=excluded.objetivo, patologias=excluded.patologias,
                       alergias=excluded.alergias, medicacion=excluded.medicacion, indicaciones=excluded.indicaciones""",
                  (uid, b.get("talla"), b.get("objetivo"), b.get("patologias"), b.get("alergias"),
                   b.get("medicacion"), b.get("indic")))
        c.execute("DELETE FROM notas_privadas WHERE uid=?", (uid,))
        notas_list = b.get("notasPrivadas", [])
        if notas_list:
            for n in notas_list:
                c.execute("INSERT INTO notas_privadas VALUES(?,?,?,?,?)",
                          (n.get("id") or ("np" + secrets.token_hex(4)), uid, n.get("f") or datetime.date.today().isoformat(), n.get("prof"), n["texto"]))
        elif b.get("notas"):
            prof_row = c.execute("SELECT nombre FROM usuarios WHERE id=?", (mi_id,)).fetchone()
            p_nom = prof_row["nombre"] if prof_row else "Profesional"
            c.execute("INSERT INTO notas_privadas VALUES(?,?,?,?,?)",
                      ("np" + secrets.token_hex(4), uid, datetime.date.today().isoformat(), p_nom, b["notas"]))
    else:
        c.execute("INSERT OR IGNORE INTO fichas(uid) VALUES(?)", (uid,))

    c.execute("DELETE FROM mediciones WHERE uid=?", (uid,))
    for m in b.get("pesos", []):
        mid = m.get("id") or ("m" + secrets.token_hex(4))
        c.execute("INSERT INTO mediciones VALUES(?,?,?,?,?,?,?)",
                  (mid, uid, m["f"], m.get("kg"), m.get("cintura"), m.get("grasa"), m.get("musculo")))


def put_usuario(c, ses, uid, b):
    rol = ses[0]
    nuevo = not c.execute("SELECT 1 FROM usuarios WHERE id=?", (uid,)).fetchone()
    if rol == "profesional" and not nuevo:
        c.execute("UPDATE usuarios SET obra_social=?, nro_afiliado=? WHERE id=? AND rol='paciente'",
                  (b.get("os"), b.get("af"), uid))
        return {}
    if rol != "recepcion":
        raise Err(403, "Solo recepción da de alta pacientes o modifica sus datos personales.")
    if nuevo:
        n = c.execute("SELECT COALESCE(MAX(CAST(SUBSTR(hc,4) AS INTEGER)),0)+1 FROM usuarios").fetchone()[0]
        hc = f"HC-{n:04d}"
        clave = b.get("clave") or "demo123"
        try:
            c.execute("INSERT INTO usuarios(id,rol,nombre,email,clave_hash,hc,dni,tel,nacimiento,obra_social,nro_afiliado,prof_asignado) "
                      "VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                      (uid, "paciente", b["nombre"], b["email"].lower(), hash_clave(clave), hc, b.get("dni"),
                       b.get("tel"), b.get("fnac"), b.get("os"), b.get("af"), b.get("profAsignado")))
        except sqlite3.IntegrityError:
            raise Err(409, "Ya existe un paciente con ese DNI o correo.")
        return {"hc": hc, "claveInicial": clave}
    c.execute("UPDATE usuarios SET nombre=?,tel=?,nacimiento=?,obra_social=?,nro_afiliado=?,prof_asignado=? WHERE id=?",
              (b["nombre"], b.get("tel"), b.get("fnac"), b.get("os"), b.get("af"), b.get("profAsignado"), uid))
    return {}


def put_bloqueo(c, ses, bid, b):
    if ses[0] != "recepcion":
        raise Err(403, "Solo recepción bloquea o libera horarios.")
    c.execute("INSERT OR REPLACE INTO bloqueos(id,prof,fecha,hora,motivo) VALUES(?,?,?,?,?)",
              (bid, b["prof"], b["fecha"], b["hora"], b.get("motivo", "")))


STATIC_FILES = {
    "/": "index.html",
    "/index.html": "index.html",
    "/styles.css": "styles.css",
    "/data.js": "data.js",
    "/views.js": "views.js",
    "/app.js": "app.js"
}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send_json(self, code, obj):
        body = b"" if code == 204 else json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        for k, v in {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Length": str(len(body)),
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type, Authorization",
            "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS"
        }.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._send_json(204, {})

    def _run_api(self, method):
        u = urlparse(self.path)
        path, qs = u.path, parse_qs(u.query)
        c = None
        try:
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n) or b"{}") if n else {}
            c = conn()

            if method == "POST" and path == "/api/login":
                ident = str(body.get("email", "")).strip().lower()
                r = c.execute("SELECT * FROM usuarios WHERE LOWER(email)=? OR dni=?", (ident, ident)).fetchone()
                if not r or not clave_ok(str(body.get("clave", "")), r["clave_hash"]):
                    raise Err(401, "Correo, DNI o contraseña incorrectos.")
                tok = secrets.token_urlsafe(24)
                SESIONES[tok] = (r["id"], r["rol"])
                return self._send_json(200, {"token": tok, "user": user_out(r)})

            tok = (self.headers.get("Authorization") or "").replace("Bearer ", "")
            if tok not in SESIONES:
                raise Err(401, "Iniciá sesión para continuar.")
            uid, rol = SESIONES[tok]
            ses = (rol, uid)

            if method == "GET" and path == "/api/snapshot":
                return self._send_json(200, snapshot(c, rol, uid))

            m = re.fullmatch(r"/api/(turnos|boletas|fichas|usuarios|bloqueos)/([\w.-]+)", path)
            if m and method == "PUT":
                recurso, rid = m.group(1), m.group(2)
                fn = {
                    "turnos": put_turno,
                    "boletas": put_boleta,
                    "fichas": put_ficha,
                    "usuarios": put_usuario,
                    "bloqueos": put_bloqueo
                }[recurso]
                extra = fn(c, ses, rid, body)
                c.commit()
                return self._send_json(200, extra or {"ok": True})

            if m and method == "DELETE":
                recurso, rid = m.group(1), m.group(2)
                if recurso == "boletas":
                    if rol != "recepcion":
                        raise Err(403, "Solo recepción elimina boletas.")
                    c.execute("DELETE FROM boletas WHERE id=?", (rid,))
                    c.commit()
                    return self._send_json(200, {"ok": True})
                if recurso == "bloqueos":
                    if rol != "recepcion":
                        raise Err(403, "Solo recepción libera horarios.")
                    c.execute("DELETE FROM bloqueos WHERE id=?", (rid,))
                    c.commit()
                    return self._send_json(200, {"ok": True})

            raise Err(404, "No existe esa ruta.")
        except Err as e:
            self._send_json(e.code, {"error": e.msg})
        except (KeyError, ValueError, json.JSONDecodeError):
            self._send_json(400, {"error": "Datos incompletos o inválidos."})
        except sqlite3.Error as e:
            self._send_json(500, {"error": f"Error en la base de datos: {e}"})
        finally:
            if c:
                c.close()

    def do_GET(self):
        path = urlparse(self.path).path
        if path in STATIC_FILES:
            fpath = os.path.join(BASE_DIR, STATIC_FILES[path])
            if os.path.exists(fpath):
                data = open(fpath, "rb").read()
                ctype, _ = mimetypes.guess_type(fpath)
                self.send_response(200)
                self.send_header("Content-Type", f"{ctype or 'text/plain'}; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
        self._run_api("GET")

    def do_POST(self):
        self._run_api("POST")

    def do_PUT(self):
        self._run_api("PUT")

    def do_DELETE(self):
        self._run_api("DELETE")


def iniciar_db():
    nueva = not os.path.exists(DB)
    c = conn()
    if nueva:
        c.executescript(open(os.path.join(BASE_DIR, "schema.sql"), encoding="utf-8").read())
        hoy = datetime.date.today()
        d = lambda n: (hoy + datetime.timedelta(days=n)).isoformat()
        clave = hash_clave("demo123")
        U = "INSERT INTO usuarios(id,rol,nombre,email,clave_hash,hc,dni,tel,nacimiento,obra_social,nro_afiliado,prof_asignado,prof_index) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)"
        c.executemany(U, [
            ("p1", "paciente", "Sofía Méndez", "sofia@demo.com", clave, "HC-0001", "38451920", "2235412098", "1994-05-14", "OSDE", "210-884920-01", 0, None),
            ("p2", "paciente", "Tomás Rojas", "tomas@demo.com", clave, "HC-0002", "35109284", "2236198432", "1990-11-02", "Particular", "", 1, None),
            ("p3", "paciente", "Valeria Domínguez", "valeria@demo.com", clave, "HC-0003", "27940112", "2234981120", "1980-08-23", "Swiss Medical", "SMG-994012", 2, None),
            ("pr1", "profesional", "Lic. Lucía Ferrer", "lucia@demo.com", clave, None, None, None, None, None, None, None, 0),
            ("pr2", "profesional", "Lic. Martín Quiroga", "martin@demo.com", clave, None, None, None, None, None, None, None, 1),
            ("pr3", "profesional", "Lic. Carolina Ibarra", "carolina@demo.com", clave, None, None, None, None, None, None, None, 2),
            ("s1", "recepcion", "Recepción Central", "recepcion@demo.com", clave, None, None, None, None, None, None, None, None)
        ])
        c.execute("INSERT INTO turnos VALUES('t1','p1',0,?,'10:00','Presencial','OSDE (Copago)','AUT-88412','en_espera',?)",
                  (d(0), str(int(datetime.datetime.now().timestamp() * 1000) - 14 * 60000)))
        c.execute("INSERT INTO turnos VALUES('t2','p2',1,?,'16:00','Online','Particular','','confirmado','')", (d(0),))
        c.execute("INSERT INTO turnos VALUES('t3','p3',2,?,'11:30','Presencial','Swiss Medical (100%)','SM-44102','confirmado','')", (d(1),))
        c.execute("INSERT INTO boletas VALUES('b1','p1',0,'Consulta inicial','OSDE (Copago)','AUT-9921',12000,?,'aprobada','','comprobante-osde.pdf','application/pdf',NULL)", (d(-15),))
        c.execute("INSERT INTO boletas VALUES('b2','p2',1,'Consulta de seguimiento','Particular','',26000,?,'pendiente','','transferencia-mp.pdf','application/pdf',NULL)", (d(-2),))
        c.execute("INSERT INTO boletas VALUES('b3','p1',0,'Antropometría ISAK','Particular','',30000,?,'pendiente','','pago-antropo.pdf','application/pdf',NULL)", (d(-1),))
        c.execute("INSERT INTO fichas VALUES('p1',165,'Descenso de masa grasa y control glucémico','Resistencia a la insulina leve','Ninguna conocida','Metformina 500 mg (cena)','DESAYUNO (08:00)\n• Infusión sin azúcar + 2 tostadas de pan integral con queso untable descremado y 1 huevo revuelto.\n\nALMUERZO (13:00)\n• ½ plato de vegetales crudos o cocidos + ¼ de pechuga de pollo o pescado + ¼ de arroz integral o legumbres.')")
        c.execute("INSERT INTO fichas VALUES('p2',178,'Hipertrofia y rendimiento en running 10K','Ninguna','Intolerancia leve a lactosa','Ninguna','Pre-entreno (60 min antes): 1 banana madura + 1 rebanada de pan blanco con mermelada.')")
        c.execute("INSERT INTO fichas VALUES('p3',160,'Alimentación saludable post-embarazo','Hipotiroidismo controlado','Ninguna','Levotiroxina 75 mcg en ayunas','')")
        c.execute("INSERT INTO mediciones VALUES('m1','p1',?,74.2,86,33.5,27.1)", (d(-60),))
        c.execute("INSERT INTO mediciones VALUES('m2','p1',?,72.6,84,32.0,27.5)", (d(-30),))
        c.execute("INSERT INTO mediciones VALUES('m3','p1',?,71.4,82.5,30.8,27.9)", (d(-7),))
        c.execute("INSERT INTO mediciones VALUES('m4','p2',?,81.5,83,16.2,38.4)", (d(-14),))
        c.execute("INSERT INTO notas_privadas VALUES('np1','p1',?,'Lic. Lucía Ferrer','Paciente muy adherente al plan. Mejoró energía vespertina.')", (d(-7),))
        c.commit()
    c.close()


if __name__ == "__main__":
    iniciar_db()
    print(f"Servidor Raíz Nutrición en http://{HOST}:{PORT} (DB: {DB})")
    ThreadingHTTPServer((HOST, PORT), H).serve_forever()
