/* ==========================================================================
   CONSTRUCTORES UI Y VISTAS POR ROL (CONECTADAS AL BACKEND SQLITE)
   ========================================================================== */

function el(t, a) {
  var e = document.createElement(t);
  a = a || {};
  for (var k in a) {
    if (k === "class") e.className = a[k];
    else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), a[k]);
    else e.setAttribute(k, a[k]);
  }
  function add(c) {
    if (c == null) return;
    if (Array.isArray(c)) { c.forEach(add); return; }
    e.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(c) : c);
  }
  for (var i = 2; i < arguments.length; i++) add(arguments[i]);
  return e;
}

function mark() {
  var s = el("span", { class: "mark" });
  s.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21v-9M12 12C12 7 8 5 4 5c0 4 3 7 8 7zM12 14c0-4 3-6 8-6 0 4-3 7-8 6z"/></svg>';
  return s;
}

function header() {
  var isDark = document.documentElement.getAttribute("data-theme") === "dark";
  var themeBtn = el("button", {
    class: "btn sec sm",
    type: "button",
    "aria-label": "Cambiar tema",
    onclick: toggleTheme
  }, isDark ? "☀ Claro" : "☾ Oscuro");

  var n = me
    ? el("nav", {},
        el("span", { style: "color:var(--muted);font-size:.9rem" }, me.nombre + (me.hc ? " (" + me.hc + ")" : "")),
        themeBtn,
        el("button", { class: "btn sec sm", onclick: function () { go(view === "home" ? homeForRole(me.rol) : "home"); } }, view === "home" ? "Mi panel" : "Inicio"),
        el("button", { class: "btn sec sm", onclick: function () { apiLogout(); go("home"); } }, "Salir")
      )
    : el("nav", {},
        el("a", { class: "hide", href: "#servicios" }, "Servicios"),
        el("a", { class: "hide", href: "#equipo" }, "Equipo"),
        el("a", { class: "hide", href: "#obras" }, "Obras sociales"),
        themeBtn,
        el("button", { class: "btn sm", onclick: function () { go("login"); } }, "Portal clínico")
      );

  return el("header", { class: "site no-print" },
    el("div", { class: "wrap hd" },
      el("a", { class: "logo", href: "#", onclick: function (e) { e.preventDefault(); go("home"); } }, mark(), "Raíz Nutrición"),
      n
    )
  );
}

var PLATE = '<svg viewBox="0 0 220 220" role="img" aria-label="Plato saludable: mitad verduras, un cuarto proteínas, un cuarto cereales"><circle cx="110" cy="110" r="108" fill="#EAF6F3"/><path d="M110 12A98 98 0 0 0 110 208Z" fill="#3E8E5A"/><path d="M110 12A98 98 0 0 1 208 110L110 110Z" fill="#E0527F"/><path d="M208 110A98 98 0 0 1 110 208L110 110Z" fill="#E5A82B"/><g font-family="Figtree,sans-serif" font-size="11" font-weight="700" fill="#fff"><text x="40" y="114">½ Verduras</text><text x="132" y="66">¼ Proteínas</text><text x="132" y="160" fill="#1b1b1b">¼ Cereales</text></g></svg>';

/* ==========================================================================
   1. PORTADA INSTITUCIONAL
   ========================================================================== */
function homeView() {
  var hero = el("div", { class: "hero" },
    el("div", {},
      el("h1", {}, "Nutrición clínica con seguimiento real"),
      el("p", {}, "Planes alimentarios adaptados a tu historia clínica, tu rutina y tu cobertura médica. Atención presencial en Mar del Plata y teleconsulta."),
      el("div", { class: "acts" },
        el("button", { class: "btn lemon", onclick: function () { go(me ? homeForRole(me.rol) : "login"); } }, me ? "Ir a mi panel" : "Ingresar al portal"),
        el("a", { class: "btn sec", style: "color:#EAF6F3;border-color:#3b6a72", href: "#servicios" }, "Especialidades")
      )
    )
  );
  var pl = el("div", { style: "display:grid;justify-items:center" });
  pl.innerHTML = PLATE;
  hero.appendChild(pl);

  var sv = [
    ["Nutrición clínica y metabólica", "Abordaje integral en diabetes, dislipemias, hipertensión y salud digestiva."],
    ["Nutrición deportiva y antropometría", "Evaluación ISAK, composición corporal y periodización nutricional."],
    ["Pediatría, embarazo y lactancia", "Acompañamiento seguro en cada etapa de crecimiento y gestación."],
    ["Trastornos de la conducta alimentaria", "Trabajo interdisciplinario con enfoque respetuoso y sostenido."],
    ["Obras sociales y prepagas", "Atención por OSDE, Swiss Medical, IOMA, Galeno, Medifé y particular."],
    ["Teleconsulta y seguimiento digital", "Turnos online, historia clínica digitalizada y evolución antropométrica."]
  ];

  return el("div", {}, header(), el("main", { class: "wrap" }, hero,
    el("section", { id: "servicios" },
      el("h2", {}, "Especialidades clínicas"),
      el("div", { class: "cols" }, sv.map(function (s) { return el("div", {}, el("h3", {}, s[0]), el("p", {}, s[1])); }))
    ),
    el("section", { id: "equipo" },
      el("h2", {}, "Equipo profesional"),
      el("div", { class: "cols" }, PROFS.map(function (p) {
        return el("div", {},
          el("div", { class: "av", style: "background:" + p.color }, p.nombre.split(" ")[1][0]),
          el("h3", {}, p.nombre),
          el("p", {}, p.esp + " · " + p.mat)
        );
      }))
    ),
    el("section", { id: "obras" },
      el("h2", {}, "Coberturas médicas"),
      el("p", { style: "color:var(--muted)" }, "Trabajamos con reintegros y convenios directos. Podés subir tu orden autorizada o comprobante de copago desde el portal."),
      el("div", { class: "acts", style: "margin-top:12px" }, OBRAS.map(function (o) { return el("span", { class: "tag confirmado" }, o); }))
    ),
    el("section", { id: "portal" },
      el("h2", {}, "Portal de pacientes y gestión clínica"),
      el("ol", { class: "steps" },
        el("li", {}, el("h3", {}, "Reservá tu turno"), el("p", { style: "margin:0;color:var(--muted)" }, "Elegí profesional, modalidad presencial u online y agendá directo en la agenda.")),
        el("li", {}, el("h3", {}, "Gestioná tus pagos"), el("p", { style: "margin:0;color:var(--muted)" }, "Subí comprobantes de transferencia u órdenes de obra social desde tu celular.")),
        el("li", {}, el("h3", {}, "Seguí tu evolución"), el("p", { style: "margin:0;color:var(--muted)" }, "Consultá tu plan alimentario listo para imprimir y tu curva antropométrica."))
      ),
      el("div", { style: "margin-top:20px" }, el("button", { class: "btn", onclick: function () { go(me ? homeForRole(me.rol) : "login"); } }, "Acceder al sistema"))
    ),
    el("footer", {},
      el("div", {}, el("b", {}, "Raíz Nutrición"), el("div", {}, "Centro de nutrición clínica · Mar del Plata")),
      el("div", {}, el("b", {}, "Horarios de atención"), el("div", {}, "Lunes a viernes de 08:30 a 19:00 h")),
      el("div", {}, el("b", {}, "Contacto"), el("div", {}, "WhatsApp: +54 9 223 436-2887"), el("div", {}, "turnos@raiznutricion.com.ar"))
    )
  ));
}

/* ==========================================================================
   2. INICIO DE SESIÓN CONTRA EL SERVIDOR
   ========================================================================== */
function loginView() {
  var err = el("div", { class: "err", role: "alert" });
  var em = el("input", { id: "em", type: "text", autocomplete: "username", placeholder: "Correo electrónico o DNI" });
  var pw = el("input", { id: "pw", type: "password", autocomplete: "current-password" });
  var btnIngresar = el("button", { class: "btn", type: "button" }, "Ingresar");

  function enter() {
    err.textContent = "";
    if (!em.value.trim() || !pw.value) {
      err.textContent = "Completá tu correo o DNI y contraseña.";
      return;
    }
    btnIngresar.disabled = true;
    btnIngresar.textContent = "Ingresando...";
    apiLogin(em.value.trim(), pw.value)
      .then(function () {
        go(homeForRole(me.rol));
      })
      .catch(function (e) {
        btnIngresar.disabled = false;
        btnIngresar.textContent = "Ingresar";
        err.textContent = e.message || "Credenciales incorrectas.";
      });
  }

  btnIngresar.onclick = enter;
  pw.addEventListener("keydown", function (e) { if (e.key === "Enter") enter(); });

  function quick(label, email) {
    return el("button", {
      class: "btn sec sm",
      type: "button",
      onclick: function () { em.value = email; pw.value = "demo123"; enter(); }
    }, label);
  }

  return el("div", {}, header(),
    el("div", { class: "wrap" },
      el("div", { class: "login" },
        el("button", { class: "btn sec sm", style: "margin-bottom:14px", onclick: function () { go("home"); } }, "← Volver al inicio"),
        el("div", { class: "card" },
          el("h2", {}, "Ingreso al sistema"),
          el("label", { for: "em" }, "Correo electrónico o DNI"), em,
          el("label", { for: "pw" }, "Contraseña"), pw,
          err,
          el("div", { style: "margin-top:14px" }, btnIngresar),
          el("div", { class: "hint" },
            el("b", {}, "Acceso rápido (clave demo123):"),
            el("div", { style: "margin-top:6px;font-size:.82rem" }, "Pacientes:"),
            el("div", { class: "acts", style: "margin:4px 0 8px" },
              quick("Sofía Méndez", "sofia@demo.com"),
              quick("Tomás Rojas", "tomas@demo.com")
            ),
            el("div", { style: "font-size:.82rem" }, "Equipo clínico y administración:"),
            el("div", { class: "acts", style: "margin-top:4px" },
              quick("Lic. Lucía Ferrer", "lucia@demo.com"),
              quick("Lic. Martín Quiroga", "martin@demo.com"),
              quick("Recepción Central", "recepcion@demo.com")
            )
          )
        )
      )
    )
  );
}

/* ==========================================================================
   VISOR MODAL DE COMPROBANTES
   ========================================================================== */
function openReceiptModal(b) {
  var dlg = document.getElementById("modal-visor");
  dlg.textContent = "";
  var u = getUser(b.uid) || {};
  var content = b.img
    ? el("img", { src: b.img, alt: "Comprobante", style: "max-width:100%;max-height:62vh;border-radius:10px;display:block;margin:12px auto;border:1px solid var(--line)" })
    : el("div", { class: "hint", style: "text-align:center;padding:30px;margin:14px 0" },
        el("b", {}, "Archivo adjunto: " + (b.archivo || "comprobante.pdf")),
        el("p", { style: "margin:8px auto 0;max-width:44ch" }, "Documento PDF validado en el sistema.")
      );

  dlg.appendChild(el("div", {},
    el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px" },
      el("h3", { style: "margin:0" }, b.concepto + " · " + money(b.monto)),
      el("button", { class: "btn sec sm", type: "button", onclick: function () { dlg.close(); } }, "Cerrar")
    ),
    el("p", { style: "color:var(--muted);font-size:.88rem;margin-top:6px" },
      (u.nombre || "—") + " (" + (u.hc || "") + ") · Cobertura: " + (b.cobertura || "Particular") + (b.bono ? " · Bono: " + b.bono : "") + " · Fecha: " + fdate(b.fecha)
    ),
    content,
    b.motivo ? el("div", { class: "err" }, "Motivo de rechazo: " + b.motivo) : null
  ));
  dlg.showModal();
}

function thumb(b) {
  return b.img
    ? el("img", { class: "thumb", src: b.img, alt: "Ver comprobante", title: "Ampliar", onclick: function () { openReceiptModal(b); } })
    : el("button", { class: "thumb", type: "button", title: "Ver detalle", onclick: function () { openReceiptModal(b); } }, "PDF");
}

/* ==========================================================================
   3. PORTAL DEL PACIENTE
   ========================================================================== */
function patientView() {
  var mine = db.filter(function (b) { return b.uid === me.id; }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
  var paid = mine.filter(function (b) { return b.estado === "aprobada"; }).reduce(function (s, b) { return s + b.monto; }, 0);
  var ficha = pac[me.id] || {};
  var ws = (ficha.pesos || []).slice().sort(function (a, b) { return a.f.localeCompare(b.f); });
  var lastW = ws[ws.length - 1];
  var imc = lastW && ficha.talla ? calcIMC(lastW.kg, ficha.talla) : null;

  return el("div", {}, header(),
    el("div", { class: "wrap page" },
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px" },
        el("div", {},
          el("span", { class: "badge-hc" }, me.hc + " · DNI " + (me.dni || "—") + " · " + (me.os || "Particular")),
          el("h1", { style: "font-size:1.95rem;margin:4px 0 0" }, "Hola, " + me.nombre.split(" ")[0])
        ),
        el("button", { class: "btn sec sm", onclick: function () { window.print(); } }, "🖨 Imprimir mi plan")
      ),
      el("div", { class: "stats" },
        nextCard(me.id),
        el("div", { class: "card" },
          el("span", {}, "Último peso / IMC"),
          el("b", {}, lastW ? String(lastW.kg).replace(".", ",") + " kg" : "—"),
          el("span", {}, imc ? "IMC " + imc.val + " (" + imc.cat + ")" : "Sin talla registrada")
        ),
        el("div", { class: "card" }, el("span", {}, "Comprobantes enviados"), el("b", {}, mine.length)),
        el("div", { class: "card" }, el("span", {}, "Pagos aprobados"), el("b", {}, money(paid)))
      ),
      el("div", { class: "grid" }, bookCard(false), turList(me.id)),
      el("div", { class: "grid" }, planCard(me.id), pesoCard(me.id, false)),
      el("div", { class: "grid" }, boletaFormCard(), boletaListCard(mine))
    )
  );
}

function boletaFormCard() {
  var err = el("div", { class: "err", role: "alert" });
  var con = el("select", { id: "con" }, ["Consulta inicial", "Consulta de seguimiento", "Antropometría ISAK", "Plan mensual"].map(function (x) { return el("option", {}, x); }));
  var cob = el("select", { id: "cob" }, [(me.os || "Particular") + " (Copago)", (me.os || "Particular") + " (100% autorizado)", "Particular"].map(function (x) { return el("option", {}, x); }));
  var bono = el("input", { id: "bono", placeholder: "Opcional (ej. AUT-1234)" });
  var mon = el("input", { id: "mon", type: "number", inputmode: "numeric", min: "0", placeholder: "26000" });
  var fec = el("input", { id: "fec", type: "date", value: iso(new Date()) });
  var fil = el("input", { id: "fil", type: "file", accept: "image/*,application/pdf" });

  function add(img, name, mime) {
    var obj = {
      id: "b" + Date.now(), uid: me.id, prof: 0, concepto: con.value, cobertura: cob.value,
      bono: bono.value.trim(), monto: Number(mon.value) || 0, fecha: fec.value,
      estado: "pendiente", motivo: "", img: img, archivo: name, mime: mime
    };
    db.push(obj);
    render(true);
    apiSync("PUT", "/boletas/" + obj.id, obj).then(function () {
      toast("Comprobante guardado en el servidor.");
      render(true);
    });
  }

  function send() {
    err.textContent = "";
    var f = fil.files[0];
    if (mon.value === "" || Number(mon.value) < 0 || !fec.value) { err.textContent = "Indicá el monto (0 si es cobertura 100%) y la fecha."; return; }
    if (!f) { err.textContent = "Adjuntá la foto o PDF del comprobante u orden."; return; }
    if (f.size > 8 * 1024 * 1024) { err.textContent = "El archivo supera los 8 MB."; return; }
    if (f.type.indexOf("image/") !== 0) { add(null, f.name, f.type || "application/pdf"); return; }

    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var s = Math.min(1, 420 / Math.max(im.width, im.height));
        var c = document.createElement("canvas");
        c.width = Math.round(im.width * s);
        c.height = Math.round(im.height * s);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        add(c.toDataURL("image/jpeg", .65), f.name, "image/jpeg");
      };
      im.onerror = function () { err.textContent = "No se pudo procesar la imagen."; };
      im.src = r.result;
    };
    r.readAsDataURL(f);
  }

  return el("div", { class: "card" },
    el("h2", {}, "Subir boleta u orden"),
    el("div", { class: "row" },
      el("div", {}, el("label", { for: "con" }, "Práctica"), con),
      el("div", {}, el("label", { for: "cob" }, "Modalidad de cobertura"), cob)
    ),
    el("div", { class: "row3" },
      el("div", {}, el("label", { for: "mon" }, "Monto abonado ($)"), mon),
      el("div", {}, el("label", { for: "bono" }, "Nro. autorización"), bono),
      el("div", {}, el("label", { for: "fec" }, "Fecha"), fec)
    ),
    el("label", { for: "fil" }, "Comprobante o autorización (imagen / PDF)"), fil,
    err,
    el("div", { style: "margin-top:14px" }, el("button", { class: "btn", type: "button", onclick: send }, "Enviar comprobante"))
  );
}

function boletaListCard(mine) {
  var list = mine.length
    ? mine.map(function (b) {
        return el("div", { class: "item" },
          thumb(b),
          el("div", { class: "grow" },
            el("b", {}, b.concepto),
            el("small", {}, fdate(b.fecha) + " · " + (b.cobertura || "Particular") + " · " + money(b.monto)),
            b.motivo ? el("small", { style: "color:var(--bad);font-weight:500" }, "Motivo: " + b.motivo) : null
          ),
          el("span", { class: "tag " + b.estado }, cap(b.estado))
        );
      })
    : el("div", { class: "empty" }, "Todavía no subiste comprobantes.");

  return el("div", { class: "card" }, el("h2", {}, "Mis pagos y autorizaciones"), list);
}

function planCard(uid) {
  var u = getUser(uid) || {};
  var d = pac[uid] || { indic: "", objetivo: "", alergias: "" };
  return el("div", { class: "card", id: "print-area" },
    el("div", { class: "print-only", style: "border-bottom:2px solid #0B5560;padding-bottom:12px;margin-bottom:18px" },
      el("h2", { style: "margin:0;color:#0B5560" }, "Raíz Nutrición · Centro de Nutrición Clínica"),
      el("div", {}, "Paciente: " + (u.nombre || "") + " (" + (u.hc || "") + ") · DNI: " + (u.dni || "—") + " · Fecha: " + fdate(iso(new Date())))
    ),
    el("h2", {}, "Mi plan alimentario"),
    d.objetivo ? el("div", { class: "hint", style: "margin-bottom:12px;margin-top:0" }, el("b", {}, "Objetivo terapéutico: "), d.objetivo) : null,
    d.alergias && d.alergias !== "Ninguna" && d.alergias !== "Ninguna conocida"
      ? el("div", { style: "color:var(--bad);font-size:.88rem;font-weight:600;margin-bottom:10px" }, "⚠ Alergias / Intolerancias: " + d.alergias)
      : null,
    d.indic
      ? el("div", { style: "white-space:pre-wrap;line-height:1.6" }, d.indic)
      : el("div", { class: "empty" }, "Tu nutricionista todavía no publicó el plan alimentario.")
  );
}

function pesoCard(uid, editable) {
  var d = pac[uid] || (pac[uid] = { indic: "", pesos: [] });
  var ws = (d.pesos || []).slice().sort(function (a, b) { return a.f.localeCompare(b.f); });
  var err = el("div", { class: "err", role: "alert" });
  var fmt = function (n) { return n != null && n !== "" ? String(n).replace(".", ",") : "—"; };

  var kg = el("input", { id: "kg", type: "number", inputmode: "decimal", step: "0.1", min: "20", max: "400", placeholder: "70,5" });
  var cin = el("input", { id: "cin", type: "number", inputmode: "decimal", step: "0.5", min: "30", max: "250", placeholder: "82" });
  var gra = el("input", { id: "gra", type: "number", inputmode: "decimal", step: "0.1", min: "3", max: "70", placeholder: "28,5" });
  var mus = el("input", { id: "mus", type: "number", inputmode: "decimal", step: "0.1", min: "10", max: "70", placeholder: "31,0" });
  var fe = el("input", { id: "kf", type: "date", max: iso(new Date()), value: iso(new Date()) });

  function reg() {
    err.textContent = "";
    var v = parseFloat(String(kg.value).replace(",", "."));
    if (!(v >= 20 && v <= 400) || !fe.value) { err.textContent = "Ingresá un peso válido (20 a 400 kg) y fecha."; return; }
    var c = parseFloat(String(cin.value).replace(",", "."));
    var g = parseFloat(String(gra.value).replace(",", "."));
    var m = parseFloat(String(mus.value).replace(",", "."));
    d.pesos = (d.pesos || []).filter(function (x) { return x.f !== fe.value; });
    d.pesos.push({
      id: "m" + Date.now(),
      f: fe.value,
      kg: Math.round(v * 10) / 10,
      cintura: c > 0 ? Math.round(c * 10) / 10 : null,
      grasa: g > 0 ? Math.round(g * 10) / 10 : null,
      musculo: m > 0 ? Math.round(m * 10) / 10 : null
    });
    render(true);
    apiSync("PUT", "/fichas/" + uid, d).then(function () {
      toast("Medición guardada en la base de datos.");
      render(true);
    });
  }

  function delW(f) {
    d.pesos = d.pesos.filter(function (x) { return x.f !== f; });
    render(true);
    apiSync("PUT", "/fichas/" + uid, d).then(function () {
      toast("Registro eliminado.");
      render(true);
    });
  }

  var chart = el("div"), first = ws[0], last = ws[ws.length - 1];
  if (ws.length > 1) {
    var W = 340, H = 105, P = 14;
    var mn = Math.min.apply(null, ws.map(function (x) { return x.kg; })) - 1;
    var mx = Math.max.apply(null, ws.map(function (x) { return x.kg; })) + 1;
    var pts = ws.map(function (x, i) {
      return [P + i * (W - 2 * P) / (ws.length - 1), H - P - (x.kg - mn) / (mx - mn) * (H - 2 * P)];
    });
    chart.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Curva de peso" style="width:100%;height:auto"><polyline fill="none" stroke-width="2.5" style="stroke:var(--brand)" points="' + pts.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ") + '"/>' + pts.map(function (p) { return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5" style="fill:var(--brand)"/>'; }).join("") + '</svg>';
  }

  var dl = last && first ? Math.round((last.kg - first.kg) * 10) / 10 : 0;
  var tbl = ws.length
    ? el("table", { class: "tbl" },
        el("thead", {}, el("tr", {}, el("th", {}, "Fecha"), el("th", {}, "Peso"), el("th", {}, "IMC"), el("th", {}, "Cintura"), el("th", {}, "% Grasa"), el("th", {}, "% Músc."), el("th", {}, ""))),
        el("tbody", {}, ws.slice().reverse().slice(0, 8).map(function (x) {
          var im = d.talla ? calcIMC(x.kg, d.talla) : null;
          return el("tr", {},
            el("td", {}, fdate(x.f)),
            el("td", {}, el("b", {}, fmt(x.kg) + " kg")),
            el("td", {}, im ? im.val : "—"),
            el("td", {}, x.cintura ? fmt(x.cintura) + " cm" : "—"),
            el("td", {}, x.grasa ? fmt(x.grasa) + "%" : "—"),
            el("td", {}, x.musculo ? fmt(x.musculo) + "%" : "—"),
            el("td", {}, el("button", { class: "btn sec xs", type: "button", onclick: function () { delW(x.f); } }, "×"))
          );
        }))
      )
    : null;

  return el("div", { class: "card" },
    el("h2", {}, editable ? "Antropometría y composición corporal" : "Mi evolución física"),
    chart,
    el("div", { style: "color:var(--muted);font-size:.9rem;margin:6px 0 10px" },
      last
        ? "Actual: " + fmt(last.kg) + " kg (" + fdate(last.f) + ")" + (ws.length > 1 ? " · Variación acumulada: " + (dl > 0 ? "+" : "") + fmt(dl) + " kg." : ".")
        : "Sin mediciones cargadas."
    ),
    el("div", { class: "row4" },
      el("div", {}, el("label", { for: "kg" }, "Peso (kg)*"), kg),
      el("div", {}, el("label", { for: "cin" }, "Cintura (cm)"), cin),
      el("div", {}, el("label", { for: "gra" }, "% Grasa"), gra),
      el("div", {}, el("label", { for: "mus" }, "% Músculo"), mus)
    ),
    el("div", { class: "row", style: "margin-top:4px" },
      el("div", {}, el("label", { for: "kf" }, "Fecha medición"), fe),
      el("div", { style: "align-self:end" }, el("button", { class: "btn sm", type: "button", style: "width:100%", onclick: reg }, "Registrar medición"))
    ),
    err,
    tbl
  );
}

/* ==========================================================================
   4. CONSULTORIO DEL NUTRICIONISTA
   ========================================================================== */
function doctorView() {
  var pIdx = me.profIdx != null ? me.profIdx : 0;
  if (!dia) dia = iso(new Date());

  var misTurnos = tur.filter(function (t) { return t.prof === pIdx && t.fecha === dia && t.estado !== "cancelado"; })
    .sort(function (a, b) { return a.hora.localeCompare(b.hora); });

  var enEspera = misTurnos.filter(function (t) { return t.estado === "espera"; });
  var allPac = USERS.filter(function (u) { return u.rol === "paciente"; });

  var qInput = el("input", {
    id: "dpq", type: "search", placeholder: "Buscar paciente por nombre, DNI o HC...", value: pq,
    oninput: function (e) {
      pq = e.target.value;
      render(true);
      var n = document.getElementById("dpq");
      if (n) { n.focus(); n.setSelectionRange(pq.length, pq.length); }
    }
  });

  var matches = pq.trim()
    ? allPac.filter(function (u) { return (u.nombre + " " + (u.dni || "") + " " + (u.hc || "")).toLowerCase().indexOf(pq.toLowerCase()) > -1; }).slice(0, 6)
    : [];

  var selPac = psel ? getUser(psel) : null;

  function setEstadoTurno(tObj, st) {
    tObj.estado = st;
    render(true);
    apiSync("PUT", "/turnos/" + tObj.id, tObj).then(function () {
      toast("Estado actualizado: " + ESTADOS_TURNO[st]);
      render(true);
    });
  }

  return el("div", {}, header(),
    el("div", { class: "wrap page" },
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px" },
        el("h1", { style: "font-size:1.95rem;margin:0" }, "Consultorio · " + PROFS[pIdx].nombre),
        el("span", { class: "badge-hc" }, PROFS[pIdx].esp + " · " + PROFS[pIdx].mat)
      ),
      enEspera.length
        ? el("div", { class: "card", style: "border-left:5px solid var(--warn)" },
            el("b", {}, "🔔 Pacientes aguardando en sala de espera (" + enEspera.length + "): "),
            enEspera.map(function (t) { return userName(t.uid) + " (" + t.hora + " h · hace " + minsDesde(t.llegada) + " min)"; }).join(" | ")
          )
        : null,
      el("div", { class: "grid" },
        el("div", { class: "card" },
          el("h2", {}, "Mi agenda del día"),
          el("input", { type: "date", value: dia, onchange: function (e) { dia = e.target.value || dia; render(true); } }),
          el("div", { style: "margin:8px 0;color:var(--muted);font-size:.9rem" }, longDate(dia)),
          misTurnos.length
            ? misTurnos.map(function (t) {
                var u = getUser(t.uid) || {};
                return el("div", { class: "item" },
                  el("div", { class: "grow" },
                    el("b", {}, t.hora + " · " + (u.nombre || "—")),
                    el("small", {}, (u.hc || "") + " · " + (u.os || "Particular") + " · " + t.mod + (t.estado === "espera" ? " · Esperando " + minsDesde(t.llegada) + " min" : ""))
                  ),
                  el("span", { class: "tag " + t.estado }, ESTADOS_TURNO[t.estado]),
                  el("div", { class: "acts" },
                    el("button", { class: "btn sm", type: "button", onclick: function () { psel = t.uid; render(true); } }, "Abrir HC"),
                    t.estado === "espera" || t.estado === "confirmado"
                      ? el("button", { class: "btn sec sm", type: "button", onclick: function () { setEstadoTurno(t, "consultorio"); } }, "Llamar")
                      : null,
                    t.estado === "consultorio"
                      ? el("button", { class: "btn sec sm", type: "button", onclick: function () { setEstadoTurno(t, "atendido"); } }, "Finalizar")
                      : null
                  )
                );
              })
            : el("div", { class: "empty" }, "No tenés turnos programados para esta fecha.")
        ),
        el("div", {},
          el("div", { class: "card" },
            el("h2", {}, "Historia clínica digital"),
            qInput,
            matches.length
              ? el("div", { class: "acts", style: "margin-top:10px" }, matches.map(function (u) {
                  return el("button", {
                    class: "btn sec sm" + (psel === u.id ? " on" : ""),
                    type: "button",
                    onclick: function () { psel = u.id; pq = ""; render(true); }
                  }, u.hc + " · " + u.nombre);
                }))
              : null
          ),
          selPac ? fichaEditorCard(selPac) : el("div", { class: "card empty" }, "Seleccioná un paciente de tu agenda o buscalo por DNI/nombre para editar su anamnesis, antropometría y plan.")
        )
      )
    )
  );
}

function fichaEditorCard(u) {
  var d = pac[u.id] || (pac[u.id] = { indic: "", notas: "", pesos: [] });
  var ws = (d.pesos || []).slice().sort(function (a, b) { return a.f.localeCompare(b.f); });
  var lastW = ws[ws.length - 1];
  var imc = lastW && d.talla ? calcIMC(lastW.kg, d.talla) : null;

  var talla = el("input", { type: "number", min: "50", max: "240", value: d.talla || "", placeholder: "165" });
  var obj = el("input", { value: d.objetivo || "", placeholder: "Ej. Control metabólico / Descenso de peso" });
  var pat = el("input", { value: d.patologias || "", placeholder: "Ej. DBT2, HTA, Hipotiroidismo" });
  var ale = el("input", { value: d.alergias || "", placeholder: "Ej. Celiaquía, APLV, Ninguna" });
  var med = el("input", { value: d.medicacion || "", placeholder: "Ej. Metformina 850 mg" });
  var taPlan = el("textarea", { rows: "7" }); taPlan.value = d.indic || "";
  var taNotas = el("textarea", { rows: "3" }); taNotas.value = d.notas || "";

  function guardarHC() {
    d.talla = Number(talla.value) || null;
    d.objetivo = obj.value.trim();
    d.patologias = pat.value.trim();
    d.alergias = ale.value.trim();
    d.medicacion = med.value.trim();
    d.indic = taPlan.value.trim();
    d.notas = taNotas.value.trim();
    d.notasPrivadas = d.notas ? [{ id: "np" + Date.now(), f: iso(new Date()), prof: me.nombre, texto: d.notas }] : [];
    render(true);
    apiSync("PUT", "/fichas/" + u.id, d).then(function () {
      toast("Historia clínica guardada en SQLite (" + u.hc + ").");
      render(true);
    });
  }

  return el("div", {},
    el("div", { class: "card" },
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px" },
        el("div", {},
          el("span", { class: "badge-hc" }, u.hc + " · DNI " + (u.dni || "—")),
          el("h2", { style: "margin:4px 0 0" }, u.nombre + (u.fnac ? " (" + calcEdad(u.fnac) + ")" : ""))
        ),
        el("button", { class: "btn sec sm", type: "button", onclick: function () { window.print(); } }, "🖨 Imprimir plan")
      ),
      el("p", { style: "color:var(--muted);font-size:.88rem;margin:6px 0 12px" },
        "Cobertura: " + (u.os || "Particular") + (u.af ? " (Afiliado " + u.af + ")" : "") + (u.tel ? " · Tel: " + u.tel : "") + (imc ? " · IMC actual: " + imc.val + " (" + imc.cat + ")" : "")
      ),
      el("div", { class: "row3" },
        el("div", {}, el("label", {}, "Talla (cm)"), talla),
        el("div", {}, el("label", {}, "Alergias / Intolerancias"), ale),
        el("div", {}, el("label", {}, "Medicación habitual"), med)
      ),
      el("div", { class: "row" },
        el("div", {}, el("label", {}, "Antecedentes / Patologías"), pat),
        el("div", {}, el("label", {}, "Objetivo terapéutico"), obj)
      ),
      el("label", {}, "Plan alimentario e indicaciones (visible para el paciente)"), taPlan,
      el("label", {}, "Evolución clínica privada (uso interno profesional)"), taNotas,
      el("div", { style: "margin-top:14px" }, el("button", { class: "btn", type: "button", onclick: guardarHC }, "Guardar historia clínica"))
    ),
    pesoCard(u.id, true),
    el("div", { class: "print-only", id: "print-area" },
      el("h2", { style: "color:#0B5560;border-bottom:2px solid #0B5560;padding-bottom:8px" }, "Raíz Nutrición · Plan Alimentario Personalizado"),
      el("p", {}, "Paciente: " + u.nombre + " (" + u.hc + ") · DNI: " + (u.dni || "—") + " · Fecha: " + fdate(iso(new Date()))),
      el("p", {}, "Profesional: " + me.nombre + " (" + (PROFS[me.profIdx || 0].mat) + ")"),
      el("div", { style: "white-space:pre-wrap;margin-top:16px" }, d.indic || "")
    )
  );
}

/* ==========================================================================
   5. PANEL DE RECEPCIÓN Y ADMINISTRACIÓN
   ========================================================================== */
function staffView() {
  return tab === "boletas" ? staffBoletas() : tab === "pacientes" ? staffPac() : staffTurnos();
}

function tabsBar() {
  var esperaCount = tur.filter(function (t) { return t.fecha === iso(new Date()) && t.estado === "espera"; }).length;
  var bolPend = db.filter(function (b) { return b.estado === "pendiente"; }).length;

  return el("div", { class: "tabs", role: "group", "aria-label": "Módulos de recepción" },
    el("button", { class: "btn sec sm" + (tab === "turnos" ? " on" : ""), onclick: function () { tab = "turnos"; render(true); } }, "Agenda y Sala de espera" + (esperaCount ? " (" + esperaCount + ")" : "")),
    el("button", { class: "btn sec sm" + (tab === "boletas" ? " on" : ""), onclick: function () { tab = "boletas"; render(true); } }, "Caja y Boletas" + (bolPend ? " (" + bolPend + ")" : "")),
    el("button", { class: "btn sec sm" + (tab === "pacientes" ? " on" : ""), onclick: function () { tab = "pacientes"; render(true); } }, "Padrón de Pacientes (" + USERS.filter(function (u) { return u.rol === "paciente"; }).length + ")")
  );
}

function staffTurnos() {
  if (!dia) dia = iso(new Date());
  var rows = tur.filter(function (t) { return t.fecha === dia && (pf === "all" || t.prof === Number(pf)); })
    .sort(function (a, b) { return a.hora.localeCompare(b.hora); });

  function setEstado(tObj, e) {
    tObj.estado = e;
    if (e === "espera") tObj.llegada = Date.now();
    render(true);
    apiSync("PUT", "/turnos/" + tObj.id, tObj).then(function () {
      toast("Turno: " + ESTADOS_TURNO[e]);
      render(true);
    });
  }

  function waRecordatorio(t) {
    var u = getUser(t.uid) || {};
    var tel = (u.tel || "").replace(/\D/g, "");
    var msg = "Hola " + (u.nombre || "").split(" ")[0] + ", te recordamos tu turno en Raíz Nutrición el " + longDate(t.fecha) + " a las " + t.hora + " h con " + PROFS[t.prof].nombre + " (" + t.mod + ").";
    window.open("https://wa.me/" + (tel ? "549" + tel : WA) + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
  }

  var di = el("input", { type: "date", value: dia, onchange: function (e) { dia = e.target.value || dia; render(true); } });
  var cnt = function (e) { return tur.filter(function (t) { return t.fecha === dia && t.estado === e; }).length; };

  var vistaBtns = el("div", { class: "acts" },
    el("button", { class: "btn sec xs" + (agendaVista === "dia" ? " on" : ""), onclick: function () { agendaVista = "dia"; render(true); } }, "Vista diaria"),
    el("button", { class: "btn sec xs" + (agendaVista === "semana" ? " on" : ""), onclick: function () { agendaVista = "semana"; render(true); } }, "Vista semanal")
  );

  var agendaContent = agendaVista === "semana"
    ? renderWeekGrid(dia, pf)
    : (rows.length
        ? rows.map(function (t) {
            var u = getUser(t.uid) || {};
            return el("div", { class: "item" },
              el("div", { class: "grow" },
                el("b", {}, t.hora + " · " + (u.nombre || "—") + " "),
                el("span", { class: "badge-hc" }, u.hc || ""),
                el("small", {}, PROFS[t.prof].nombre + " · " + t.mod + " · " + (u.os || "Particular") + (t.estado === "espera" ? " · En sala hace " + minsDesde(t.llegada) + " min" : ""))
              ),
              el("span", { class: "tag " + t.estado }, ESTADOS_TURNO[t.estado]),
              el("div", { class: "acts" },
                t.estado === "confirmado" ? el("button", { class: "btn sm", onclick: function () { setEstado(t, "espera"); } }, "Llegó (Sala)") : null,
                t.estado === "espera" ? el("button", { class: "btn sm", onclick: function () { setEstado(t, "consultorio"); } }, "A consultorio") : null,
                t.estado === "consultorio" ? el("button", { class: "btn sm", onclick: function () { setEstado(t, "atendido"); } }, "Atendido") : null,
                t.estado === "confirmado" ? el("button", { class: "btn sec sm", title: "Recordatorio WhatsApp", onclick: function () { waRecordatorio(t); } }, "WA") : null,
                t.estado === "confirmado" || t.estado === "espera" ? el("button", { class: "btn sec sm", onclick: function () { setEstado(t, "ausente"); } }, "Ausente") : null,
                t.estado !== "cancelado" && t.estado !== "atendido" ? el("button", { class: "btn sec sm", onclick: function () { setEstado(t, "cancelado"); } }, "Cancelar") : null
              )
            );
          })
        : el("div", { class: "empty" }, "No hay turnos registrados para este día."));

  return el("div", {}, header(),
    el("div", { class: "wrap page" },
      el("h1", { style: "font-size:1.95rem" }, "Administración y Recepción"),
      tabsBar(),
      el("div", { class: "stats" },
        el("div", { class: "card" }, el("b", {}, cnt("confirmado")), el("span", {}, "Por llegar hoy")),
        el("div", { class: "card" }, el("b", { style: "color:var(--warn)" }, cnt("espera")), el("span", {}, "En sala de espera")),
        el("div", { class: "card" }, el("b", { style: "color:var(--ok)" }, cnt("atendido")), el("span", {}, "Atendidos")),
        el("div", { class: "card" }, el("b", {}, db.filter(function (b) { return b.estado === "pendiente"; }).length), el("span", {}, "Boletas pendientes"))
      ),
      el("div", { class: "grid" },
        el("div", {}, bookCard(true), blockSlotCard()),
        el("div", { class: "card" },
          el("div", { style: "display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px" },
            el("h2", { style: "margin:0" }, "Agenda clínica"),
            vistaBtns
          ),
          el("div", { class: "row" }, di, pfSel()),
          el("div", { style: "margin:10px 0 6px;color:var(--muted);font-size:.9rem" }, longDate(dia)),
          agendaContent
        )
      )
    )
  );
}

function renderWeekGrid(baseDate, profFilter) {
  var p = baseDate.split("-"), d = new Date(p[0], p[1] - 1, p[2]);
  var day = d.getDay(), diff = d.getDate() - day + (day === 0 ? -6 : 1);
  var monday = new Date(d.setDate(diff));
  var cols = [];
  for (var i = 0; i < 5; i++) {
    var cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    var f = iso(cur);
    var dayTur = tur.filter(function (t) { return t.fecha === f && t.estado !== "cancelado" && (profFilter === "all" || t.prof === Number(profFilter)); })
      .sort(function (a, b) { return a.hora.localeCompare(b.hora); });
    cols.push(el("div", { class: "week-col" },
      el("h4", {}, longDate(f)),
      dayTur.length
        ? dayTur.map(function (t) {
            return el("div", { class: "week-pill" },
              el("b", {}, t.hora + " "), userName(t.uid),
              el("div", { style: "color:var(--muted);font-size:.74rem" }, PROFS[t.prof].nombre.split(" ").slice(0, 2).join(" ") + " · " + ESTADOS_TURNO[t.estado])
            );
          })
        : el("div", { class: "empty", style: "font-size:.8rem" }, "Libre")
    ));
  }
  return el("div", { class: "week-grid" }, cols);
}

function blockSlotCard() {
  var bp = el("select", {}, PROFS.map(function (p, i) { return el("option", { value: i }, p.nombre); }));
  var bf = el("input", { type: "date", min: iso(new Date()), value: iso(new Date()) });
  var bh = el("select", {}, HORAS.map(function (h) { return el("option", { value: h }, h); }));

  function toggleBlock() {
    var pr = Number(bp.value), f = bf.value, h = bh.value;
    if (!f || isWeekend(f)) { toast("Seleccioná un día hábil."); return; }
    var existente = blq.filter(function (b) { return b.prof === pr && b.fecha === f && b.hora === h; })[0];
    if (existente) {
      blq = blq.filter(function (b) { return b.id !== existente.id; });
      render(true);
      apiSync("DELETE", "/bloqueos/" + existente.id).then(function () {
        toast("Franja horaria desbloqueada.");
        render(true);
      });
    } else {
      var nb = { id: "blq" + Date.now(), prof: pr, fecha: f, hora: h, motivo: "Bloqueado por recepción" };
      blq.push(nb);
      render(true);
      apiSync("PUT", "/bloqueos/" + nb.id, nb).then(function () {
        toast("Horario bloqueado en agenda.");
        render(true);
      });
    }
  }

  return el("div", { class: "card" },
    el("h3", {}, "Bloquear / liberar horario"),
    el("p", { style: "color:var(--muted);font-size:.85rem;margin-bottom:8px" }, "Inhabilitá franjas por licencias, congresos o feriados."),
    el("div", { class: "row3" }, bp, bf, bh),
    el("div", { style: "margin-top:10px" }, el("button", { class: "btn sec sm", type: "button", onclick: toggleBlock }, "Alternar bloqueo"))
  );
}

function staffBoletas() {
  var rows = db.filter(function (b) {
    var u = getUser(b.uid) || {};
    var txt = (u.nombre + " " + (u.dni || "") + " " + (u.hc || "") + " " + (b.cobertura || "")).toLowerCase();
    return (filtro === "todas" || b.estado === filtro) && txt.indexOf(qv.toLowerCase()) > -1;
  }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });

  var cnt = function (e) { return db.filter(function (b) { return b.estado === e; }).length; };
  var tot = db.filter(function (b) { return b.estado === "aprobada"; }).reduce(function (s, b) { return s + b.monto; }, 0);

  function setEstado(bObj, e, mot) {
    bObj.estado = e;
    bObj.motivo = mot || "";
    render(true);
    apiSync("PUT", "/boletas/" + bObj.id, bObj).then(function () {
      toast("Comprobante marcado como " + e + ".");
      render(true);
    });
  }

  function rechazarPrompt(b) {
    var mot = window.prompt("Motivo del rechazo (lo verá el paciente):", "Comprobante ilegible o importe incompleto");
    if (mot !== null) setEstado(b, "rechazada", mot.trim());
  }

  var fs = el("select", { onchange: function (e) { filtro = e.target.value; render(true); } },
    ["todas", "pendiente", "aprobada", "rechazada"].map(function (x) {
      var o = el("option", { value: x }, x === "todas" ? "Todos los estados" : cap(x) + "s");
      if (x === filtro) o.selected = true;
      return o;
    })
  );

  var q = el("input", {
    id: "qb", type: "search", placeholder: "Buscar por paciente, DNI, HC o obra social...", value: qv,
    oninput: function (e) {
      qv = e.target.value;
      render(true);
      var n = document.getElementById("qb");
      if (n) { n.focus(); n.setSelectionRange(qv.length, qv.length); }
    }
  });

  return el("div", {}, header(),
    el("div", { class: "wrap page" },
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px" },
        el("h1", { style: "font-size:1.95rem;margin:0" }, "Administración y Recepción"),
        el("button", { class: "btn sec sm", type: "button", onclick: exportCSV }, "⬇ Exportar cierre de caja (CSV)")
      ),
      tabsBar(),
      el("div", { class: "stats" },
        el("div", { class: "card" }, el("b", { style: "color:var(--warn)" }, cnt("pendiente")), el("span", {}, "Por auditar")),
        el("div", { class: "card" }, el("b", { style: "color:var(--ok)" }, cnt("aprobada")), el("span", {}, "Aprobadas")),
        el("div", { class: "card" }, el("b", { style: "color:var(--bad)" }, cnt("rechazada")), el("span", {}, "Rechazadas")),
        el("div", { class: "card" }, el("b", {}, money(tot)), el("span", {}, "Recaudación aprobada"))
      ),
      el("div", { class: "card" },
        el("div", { class: "row", style: "margin-bottom:10px" }, q, fs),
        rows.length
          ? rows.slice(0, 25).map(function (b) {
              var u = getUser(b.uid) || {};
              return el("div", { class: "item" },
                thumb(b),
                el("div", { class: "grow" },
                  el("b", {}, (u.nombre || "—") + " "),
                  el("span", { class: "badge-hc" }, (u.hc || "") + " · " + (b.cobertura || "Particular")),
                  el("small", {}, b.concepto + " · " + fdate(b.fecha) + " · " + money(b.monto) + (b.bono ? " · Bono: " + b.bono : "")),
                  b.motivo ? el("small", { style: "color:var(--bad)" }, "Rechazo: " + b.motivo) : null
                ),
                el("span", { class: "tag " + b.estado }, cap(b.estado)),
                el("div", { class: "acts" },
                  el("button", { class: "btn sec sm", type: "button", onclick: function () { openReceiptModal(b); } }, "Ver"),
                  b.estado !== "aprobada" ? el("button", { class: "btn sm", type: "button", onclick: function () { setEstado(b, "aprobada", ""); } }, "Aprobar") : null,
                  b.estado !== "rechazada" ? el("button", { class: "btn sec sm", type: "button", onclick: function () { rechazarPrompt(b); } }, "Rechazar") : null
                )
              );
            })
          : el("div", { class: "empty" }, "No hay comprobantes que coincidan.")
      )
    )
  );
}

function staffPac() {
  var all = USERS.filter(function (u) { return u.rol === "paciente"; });
  var ql = pq.toLowerCase();
  var fl = all.filter(function (u) {
    var mTxt = (u.nombre + " " + u.email + " " + (u.dni || "") + " " + (u.hc || "")).toLowerCase().indexOf(ql) > -1;
    var mOs = pos === "all" || u.os === pos;
    return mTxt && mOs;
  });

  var PS = 12, pages = Math.max(1, Math.ceil(fl.length / PS));
  if (pp > pages) pp = pages;
  var slice = fl.slice((pp - 1) * PS, pp * PS);

  var qInp = el("input", {
    id: "pq", type: "search", placeholder: "Buscar por nombre, DNI, Nro. HC o correo...", value: pq,
    oninput: function (e) {
      pq = e.target.value;
      pp = 1;
      render(true);
      var n = document.getElementById("pq");
      if (n) { n.focus(); n.setSelectionRange(pq.length, pq.length); }
    }
  });

  var osSel = el("select", { onchange: function (e) { pos = e.target.value; pp = 1; render(true); } },
    [el("option", { value: "all" }, "Todas las coberturas")].concat(OBRAS.map(function (o) {
      var op = el("option", { value: o }, o);
      if (pos === o) op.selected = true;
      return op;
    }))
  );

  var nn = el("input", { placeholder: "Nombre y apellido*" });
  var ndni = el("input", { placeholder: "DNI (sin puntos)*" });
  var ne = el("input", { type: "email", placeholder: "Correo electrónico*" });
  var ntel = el("input", { type: "tel", placeholder: "Teléfono / WhatsApp" });
  var nfn = el("input", { type: "date" });
  var nos = el("select", {}, OBRAS.map(function (o) { return el("option", { value: o }, o); }));
  var naf = el("input", { placeholder: "Nro. de afiliado" });
  var err = el("div", { class: "err", role: "alert" });

  function addPac() {
    err.textContent = "";
    var nom = nn.value.trim(), dni = ndni.value.replace(/\D/g, ""), em = ne.value.trim().toLowerCase();
    if (!nom || dni.length < 7 || em.indexOf("@") < 1) {
      err.textContent = "Completá nombre, DNI válido y correo electrónico.";
      return;
    }
    var id = "p" + Date.now();
    var nuevoUser = {
      id: id, rol: "paciente", dni: dni, nombre: nom, email: em,
      tel: ntel.value.trim(), fnac: nfn.value, os: nos.value, af: naf.value.trim(), clave: "demo123"
    };
    apiSync("PUT", "/usuarios/" + id, nuevoUser).then(function (res) {
      pq = res.hc || nom;
      render(true);
      toast("Paciente registrado con " + (res.hc || "HC") + " (clave inicial: " + (res.claveInicial || "demo123") + ").");
    });
  }

  return el("div", {}, header(),
    el("div", { class: "wrap page" },
      el("h1", { style: "font-size:1.95rem" }, "Administración y Recepción"),
      tabsBar(),
      el("div", { class: "card" },
        el("div", { class: "row3", style: "margin-bottom:10px" },
          qInp, osSel,
          el("div", { style: "align-self:center;color:var(--muted);font-size:.9rem" }, "Mostrando " + fl.length + " de " + all.length + " historias clínicas")
        ),
        el("details", {},
          el("summary", {}, "+ Empadronar nuevo paciente"),
          el("div", { class: "row3", style: "margin-top:8px" },
            el("div", {}, el("label", {}, "Nombre y apellido*"), nn),
            el("div", {}, el("label", {}, "DNI*"), ndni),
            el("div", {}, el("label", {}, "Correo electrónico*"), ne)
          ),
          el("div", { class: "row4" },
            el("div", {}, el("label", {}, "Teléfono"), ntel),
            el("div", {}, el("label", {}, "Fecha nacimiento"), nfn),
            el("div", {}, el("label", {}, "Obra social"), nos),
            el("div", {}, el("label", {}, "Nro. afiliado"), naf)
          ),
          err,
          el("div", { style: "margin-top:12px" }, el("button", { class: "btn sm", type: "button", onclick: addPac }, "Crear Historia Clínica"))
        )
      ),
      el("div", { class: "card" },
        slice.length
          ? el("table", { class: "tbl" },
              el("thead", {}, el("tr", {}, el("th", {}, "HC"), el("th", {}, "Paciente"), el("th", {}, "DNI"), el("th", {}, "Cobertura"), el("th", {}, "Contacto"), el("th", {}, "Acción"))),
              el("tbody", {}, slice.map(function (u) {
                return el("tr", {},
                  el("td", {}, el("span", { class: "badge-hc" }, u.hc || "—")),
                  el("td", {}, el("b", {}, u.nombre)),
                  el("td", {}, u.dni || "—"),
                  el("td", {}, (u.os || "Particular") + (u.af ? " (" + u.af + ")" : "")),
                  el("td", {}, u.tel || u.email),
                  el("td", {}, el("button", {
                    class: "btn sec xs",
                    type: "button",
                    onclick: function () { bk.uid = u.id; tab = "turnos"; render(true); toast("Seleccionado para turno: " + u.nombre); }
                  }, "Dar turno"))
                );
              }))
            )
          : el("div", { class: "empty" }, "No se encontraron pacientes."),
        pages > 1
          ? el("div", { class: "acts", style: "justify-content:center;margin-top:14px" },
              el("button", { class: "btn sec sm", disabled: pp <= 1, onclick: function () { pp--; render(true); } }, "Anterior"),
              el("span", { style: "color:var(--muted);font-size:.9rem" }, "Página " + pp + " de " + pages),
              el("button", { class: "btn sec sm", disabled: pp >= pages, onclick: function () { pp++; render(true); } }, "Siguiente")
            )
          : null
      )
    )
  );
}

/* ==========================================================================
   COMPONENTES COMPARTIDOS DE TURNOS
   ========================================================================== */
function pfSel() {
  return el("select", { onchange: function (e) { pf = e.target.value; render(true); } },
    [el("option", { value: "all" }, "Todos los profesionales")].concat(PROFS.map(function (p, i) {
      var o = el("option", { value: i }, p.nombre);
      if (String(i) === String(pf)) o.selected = true;
      return o;
    }))
  );
}

function pacPick() {
  var cur = getUser(bk.uid);
  var dl = el("datalist", { id: "plist" }, USERS.filter(function (u) { return u.rol === "paciente"; }).slice(0, 600).map(function (u) {
    return el("option", { value: u.hc + " · " + u.nombre + " (DNI " + (u.dni || "") + ")" });
  }));
  var inp = el("input", {
    id: "bu", list: "plist", autocomplete: "off", placeholder: "Escribí HC, DNI o nombre",
    value: cur ? cur.hc + " · " + cur.nombre + " (DNI " + (cur.dni || "") + ")" : "",
    onchange: function (e) {
      var m = USERS.filter(function (u) { return u.rol === "paciente" && (u.hc + " · " + u.nombre + " (DNI " + (u.dni || "") + ")") === e.target.value; })[0];
      if (m) { bk.uid = m.id; toast("Paciente: " + m.nombre); }
    }
  });
  return el("div", {}, inp, dl);
}

function nextCard(uid) {
  var now = iso(new Date()) + " " + new Date().toTimeString().slice(0, 5);
  var n = tur.filter(function (t) {
    return t.uid === uid && (t.estado === "confirmado" || t.estado === "espera") && (t.fecha + " " + t.hora) >= now;
  }).sort(function (a, b) { return (a.fecha + a.hora).localeCompare(b.fecha + b.hora); })[0];

  return el("div", { class: "card" },
    el("span", {}, "Próximo turno"),
    n
      ? [
          el("b", { style: "font-size:1.1rem" }, longDate(n.fecha)),
          el("span", {}, n.hora + " h · " + PROFS[n.prof].nombre + " · " + n.mod),
          el("div", { style: "margin-top:6px" }, el("button", { class: "btn sec xs", type: "button", onclick: function () { downloadICS(n); } }, "📅 Agendar (.ics)"))
        ]
      : el("b", { style: "font-size:1.1rem" }, "Sin turnos")
  );
}

function bookCard(staff) {
  var err = el("div", { class: "err", role: "alert" }), today = iso(new Date());
  var sel = function (id, opts, val, fn) {
    return el("select", { id: id, onchange: function (e) { fn(e.target.value); bk.hora = ""; render(true); } },
      opts.map(function (o) {
        var op = el("option", { value: o[0] }, o[1]);
        if (String(o[0]) === String(val)) op.selected = true;
        return op;
      })
    );
  };

  var pacField = staff ? [el("label", { for: "bu" }, "Paciente (HC / DNI / Nombre)"), pacPick()] : null;
  var fi = el("input", { id: "bf", type: "date", min: today, value: bk.fecha, onchange: function (e) { bk.fecha = e.target.value; bk.hora = ""; render(true); } });
  var slots = el("div", { class: "slots", role: "group" });

  if (!bk.fecha) slots.appendChild(el("div", { class: "empty" }, "Elegí una fecha para consultar disponibilidad."));
  else if (isWeekend(bk.fecha)) slots.appendChild(el("div", { class: "empty" }, "La clínica atiende de lunes a viernes."));
  else {
    HORAS.forEach(function (h) {
      var b = el("button", {
        type: "button",
        class: "slot" + (bk.hora === h ? " on" : ""),
        onclick: function () { bk.hora = h; render(true); }
      }, h);
      if (taken(bk.prof, bk.fecha, h)) b.disabled = true;
      slots.appendChild(b);
    });
  }

  function book() {
    err.textContent = "";
    var uid = staff ? bk.uid : me.id;
    if (!bk.fecha || bk.fecha < today || isWeekend(bk.fecha) || !bk.hora) {
      err.textContent = "Seleccioná un día hábil y un horario libre.";
      return;
    }
    if (taken(bk.prof, bk.fecha, bk.hora)) {
      err.textContent = "Ese horario ya no está disponible.";
      return;
    }
    if (tur.some(function (t) { return t.uid === uid && t.fecha === bk.fecha && t.estado !== "cancelado"; })) {
      err.textContent = "El paciente ya posee un turno activo en esa fecha.";
      return;
    }
    var uObj = getUser(uid) || {};
    var nuevoTurno = {
      id: "t" + Date.now(), uid: uid, prof: bk.prof, fecha: bk.fecha, hora: bk.hora,
      mod: bk.mod, cobertura: uObj.os || "Particular", bono: "", estado: "confirmado", llegada: null
    };
    var h = bk.hora, f = bk.fecha;
    bk.hora = "";
    tur.push(nuevoTurno);
    render(true);
    apiSync("PUT", "/turnos/" + nuevoTurno.id, nuevoTurno).then(function () {
      toast("Turno agendado en servidor: " + fdate(f) + " a las " + h + " h.");
      render(true);
    });
  }

  return el("div", { class: "card" },
    el("h2", {}, staff ? "Asignar nuevo turno" : "Reservar un turno"),
    pacField,
    el("div", { class: "row" },
      el("div", {}, el("label", { for: "bp" }, "Profesional"), sel("bp", PROFS.map(function (p, i) { return [i, p.nombre]; }), bk.prof, function (v) { bk.prof = Number(v); })),
      el("div", {}, el("label", { for: "bm" }, "Modalidad"), sel("bm", [["Presencial", "Presencial"], ["Online", "Online"]], bk.mod, function (v) { bk.mod = v; }))
    ),
    el("label", { for: "bf" }, "Fecha"), fi,
    el("label", {}, "Horarios disponibles"), slots,
    err,
    el("div", { style: "margin-top:14px" }, el("button", { class: "btn", type: "button", onclick: book }, "Confirmar turno"))
  );
}

function turList(uid) {
  var mine = tur.filter(function (t) { return t.uid === uid; }).sort(function (a, b) { return (b.fecha + b.hora).localeCompare(a.fecha + a.hora); });

  function cancel(tObj) {
    tObj.estado = "cancelado";
    render(true);
    apiSync("PUT", "/turnos/" + tObj.id, tObj).then(function () {
      toast("Turno cancelado.");
      render(true);
    });
  }

  return el("div", { class: "card" },
    el("h2", {}, "Mis turnos"),
    mine.length
      ? mine.map(function (t) {
          return el("div", { class: "item" },
            el("div", { class: "grow" },
              el("b", {}, longDate(t.fecha) + " · " + t.hora + " h"),
              el("small", {}, PROFS[t.prof].nombre + " · " + t.mod)
            ),
            el("span", { class: "tag " + t.estado }, ESTADOS_TURNO[t.estado]),
            t.estado === "confirmado"
              ? el("div", { class: "acts" },
                  el("button", { class: "btn sec sm", type: "button", onclick: function () { downloadICS(t); } }, ".ics"),
                  el("button", { class: "btn sec sm", type: "button", onclick: function () { cancel(t); } }, "Cancelar")
                )
              : null
          );
        })
      : el("div", { class: "empty" }, "Aún no tenés turnos registrados.")
  );
}
