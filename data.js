/* ==========================================================================
   CAPA DE DATOS CONECTADA AL SERVIDOR (API + SQLite)
   ========================================================================== */

var KEY = "rn_clinica_v3";
var WA = "5492234362887";
var API_BASE = "/api";
var AUTH_TOKEN = null;

var PROFS = [
  { id: "pr1", nombre: "Lic. Lucía Ferrer", esp: "Nutrición clínica y diabetes", mat: "MP 4128", color: "#2E7D5B" },
  { id: "pr2", nombre: "Lic. Martín Quiroga", esp: "Nutrición deportiva", mat: "MP 4892", color: "#B2315B" },
  { id: "pr3", nombre: "Lic. Carolina Ibarra", esp: "Pediatría, embarazo y lactancia", mat: "MP 5031", color: "#7A5A00" }
];

var OBRAS = ["Particular", "OSDE", "Swiss Medical", "IOMA", "Galeno", "Medifé", "PAMI"];
var HORAS = ["08:30", "09:15", "10:00", "10:45", "11:30", "14:30", "15:15", "16:00", "16:45", "17:30", "18:15"];

var ESTADOS_TURNO = {
  confirmado: "Confirmado",
  espera: "En sala de espera",
  consultorio: "En consultorio",
  atendido: "Atendido",
  ausente: "Ausente",
  cancelado: "Cancelado"
};

var USERS = [], db = [], tur = [], pac = {}, blq = [], ocupados = [];
var me = null, view = "home", filtro = "todas", qv = "", tab = "turnos";
var pq = "", pos = "all", psel = "", pp = 1, pf = "all", dia = "", agendaVista = "dia";
var bk = { uid: "p1", prof: 0, mod: "Presencial", fecha: "", hora: "" };

function apiCall(method, path, body, useAuth) {
  var headers = { "Content-Type": "application/json" };
  if (useAuth !== false && AUTH_TOKEN) {
    headers["Authorization"] = "Bearer " + AUTH_TOKEN;
  }
  return fetch(API_BASE + path, {
    method: method,
    headers: headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  }).then(function (r) {
    return r.text().then(function (txt) {
      var j = txt ? JSON.parse(txt) : {};
      if (!r.ok) {
        var e = new Error(j.error || ("Error " + r.status));
        e.status = r.status;
        throw e;
      }
      return j;
    });
  });
}

function apiLogin(email, clave) {
  return apiCall("POST", "/login", { email: email, clave: clave }, false).then(function (res) {
    AUTH_TOKEN = res.token;
    me = res.user;
    try { sessionStorage.setItem(KEY + "_tok", AUTH_TOKEN); } catch (e) {}
    return apiRefresh();
  });
}

function apiLogout() {
  AUTH_TOKEN = null;
  me = null;
  USERS = []; db = []; tur = []; pac = {}; blq = []; ocupados = [];
  try { sessionStorage.removeItem(KEY + "_tok"); } catch (e) {}
}

function apiRefresh() {
  return apiCall("GET", "/snapshot").then(function (snap) {
    USERS = snap.users || [];
    tur = snap.turnos || [];
    db = snap.boletas || [];
    pac = snap.fichas || {};
    blq = snap.bloqueos || [];
    ocupados = snap.ocupados || [];
    if (me) {
      var updatedMe = getUser(me.id);
      if (updatedMe) me = updatedMe;
    }
    var firstPac = USERS.filter(function (u) { return u.rol === "paciente"; })[0];
    if (firstPac && !getUser(bk.uid)) bk.uid = firstPac.id;
  });
}

function apiSync(method, path, body) {
  return apiCall(method, path, body)
    .then(function (res) {
      return apiRefresh().then(function () { return res; });
    })
    .catch(function (err) {
      toast(err.message || "Error al guardar en el servidor.");
      apiRefresh().then(function () { render(true); });
      throw err;
    });
}

function iso(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function longDate(s) {
  var p = s.split("-");
  return cap(new Date(p[0], p[1] - 1, p[2]).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }));
}

function fdate(s) {
  if (!s) return "—";
  var p = s.split("-");
  return p[2] + "/" + p[1] + "/" + p[0];
}

function cap(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}

function money(n) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
}

function calcEdad(fnac) {
  if (!fnac) return "";
  var p = fnac.split("-"), hoy = new Date(), e = hoy.getFullYear() - Number(p[0]);
  if (hoy.getMonth() + 1 < Number(p[1]) || (hoy.getMonth() + 1 === Number(p[1]) && hoy.getDate() < Number(p[2]))) e--;
  return e + " años";
}

function calcIMC(kg, tallaCm) {
  if (!kg || !tallaCm) return null;
  var m = tallaCm / 100, imc = Math.round((kg / (m * m)) * 10) / 10;
  var cat = imc < 18.5 ? "Bajo peso" : imc < 25 ? "Normopeso" : imc < 30 ? "Sobrepeso" : "Obesidad";
  return { val: imc, cat: cat };
}

function minsDesde(ts) {
  if (!ts) return 0;
  return Math.max(1, Math.round((Date.now() - Number(ts)) / 60000));
}

function getUser(id) {
  return USERS.filter(function (x) { return x.id === id; })[0] || null;
}

function userName(id) {
  var u = getUser(id);
  return u ? u.nombre : "—";
}

function isBlocked(prof, f, h) {
  return blq.some(function (b) { return b.prof === prof && b.fecha === f && b.hora === h; });
}

function taken(prof, f, h) {
  if (isBlocked(prof, f, h)) return true;
  if (ocupados.some(function (o) { return o.prof === prof && o.fecha === f && o.hora === h; })) return true;
  return tur.some(function (t) {
    return t.prof === prof && t.fecha === f && t.hora === h && t.estado !== "cancelado";
  });
}

function isWeekend(s) {
  var p = s.split("-"), w = new Date(p[0], p[1] - 1, p[2]).getDay();
  return w === 0 || w === 6;
}

function downloadICS(t) {
  var ini = t.fecha.replace(/-/g, "") + "T" + t.hora.replace(":", "") + "00";
  var hp = t.hora.split(":"), m = Number(hp[0]) * 60 + Number(hp[1]) + 45;
  var fin = t.fecha.replace(/-/g, "") + "T" + String(Math.floor(m / 60)).padStart(2, "0") + String(m % 60).padStart(2, "0") + "00";
  var ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Raiz Nutricion//ES",
    "BEGIN:VEVENT", "UID:" + t.id + "@raiznutricion.com.ar",
    "DTSTART:" + ini, "DTEND:" + fin,
    "SUMMARY:Consulta Nutricion - " + PROFS[t.prof].nombre,
    "DESCRIPTION:Modalidad: " + t.mod + " | Centro Clinico Raiz Nutricion",
    "LOCATION:" + (t.mod === "Online" ? "Videollamada" : "Consultorio Raiz Nutricion - Mar del Plata"),
    "END:VEVENT", "END:VCALENDAR"
  ].join("\r\n");
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  a.download = "turno-raiz-" + t.fecha + ".ics";
  a.click();
}

function exportCSV() {
  var lines = ["Fecha;HC;DNI;Paciente;Obra Social;Profesional;Concepto;Cobertura;Nro Bono;Monto ARS;Estado"];
  db.forEach(function (b) {
    var u = getUser(b.uid) || {};
    var pr = PROFS[b.prof] ? PROFS[b.prof].nombre : "—";
    lines.push([b.fecha, u.hc || "", u.dni || "", u.nombre || "—", u.os || "", pr, b.concepto, b.cobertura || "Particular", b.bono || "", b.monto, cap(b.estado)].join(";"));
  });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
  a.download = "caja-raiz-nutricion-" + iso(new Date()) + ".csv";
  a.click();
}
