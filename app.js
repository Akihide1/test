/* ==========================================================================
   ENRUTADOR, CONTROL DE TEMA Y ARRANQUE CON SESIÓN DEL SERVIDOR
   ========================================================================== */

var app = document.getElementById("app");
var tt;

function toast(m) {
  var t = document.getElementById("toast");
  t.textContent = m;
  t.className = "on";
  clearTimeout(tt);
  tt = setTimeout(function () { t.className = ""; }, 3200);
}

function toggleTheme() {
  var cur = document.documentElement.getAttribute("data-theme");
  var next = cur === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try { localStorage.setItem(KEY + "_theme", next); } catch (e) {}
  render(true);
}

function initTheme() {
  try {
    var saved = localStorage.getItem(KEY + "_theme");
    if (saved) document.documentElement.setAttribute("data-theme", saved);
  } catch (e) {}
}

var HV = { login: "ingreso", patient: "paciente", staff: "recepcion", doctor: "consultorio" };

function homeForRole(r) {
  return r === "recepcion" ? "staff" : r === "profesional" ? "doctor" : "patient";
}

function go(v) {
  view = v;
  render();
  var h = HV[v] || "";
  if (location.hash.slice(1) !== h) location.hash = h;
}

function fromHash() {
  var h = location.hash.slice(1), v = "home";
  for (var k in HV) {
    if (HV[k] === h) v = k;
  }
  if (v === "patient" || v === "staff" || v === "doctor") {
    v = !me ? "login" : homeForRole(me.rol);
  }
  return v;
}

window.addEventListener("hashchange", function () {
  var v = fromHash();
  if (v !== view) {
    view = v;
    render();
    var a = document.getElementById(location.hash.slice(1));
    if (v === "home" && a) a.scrollIntoView();
  }
});

function render(keep) {
  var y = window.scrollY;
  app.textContent = "";
  var screen = view === "home"
    ? homeView()
    : view === "login"
      ? loginView()
      : view === "staff"
        ? staffView()
        : view === "doctor"
          ? doctorView()
          : patientView();
  app.appendChild(screen);
  window.scrollTo(0, keep ? y : 0);
}

/* Inicialización: restaura sesión si el servidor sigue activo */
initTheme();
var savedTok = null;
try { savedTok = sessionStorage.getItem(KEY + "_tok"); } catch (e) {}

if (savedTok) {
  AUTH_TOKEN = savedTok;
  apiRefresh()
    .then(function () {
      var meMatch = USERS.filter(function (u) { return u.id === bk.uid; })[0];
      // Determinar usuario actual desde snapshot si el servidor respondió
      return apiCall("GET", "/snapshot");
    })
    .then(function (snap) {
      // Si es paciente, users solo trae al paciente y los 3 profesionales
      var pUsers = (snap.users || []).filter(function (u) { return u.rol === "paciente"; });
      if (pUsers.length === 1) me = pUsers[0];
      view = fromHash();
      render();
    })
    .catch(function () {
      apiLogout();
      view = fromHash();
      render();
    });
} else {
  view = fromHash();
  render();
}
