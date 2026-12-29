// Pestaña «Alertas»: cada evento con su estilo, tamaño, sonido propio y voz, y vista previa al lado.
"use strict";
(() => {
  const EVS = [
    { ev: "follow", sec: "Seguidores", titulo: "Nuevo seguidor", desc: "Cuando alguien empieza a seguirte.", ico: "👤" },
    { ev: "gift", sec: "Regalos", titulo: "Regalo", desc: "Cuando te envían un regalo, bits o Kicks.", ico: "🎁" },
    { ev: "sub", sec: "Suscripciones", titulo: "Nuevo sub", desc: "Subs de Twitch y Kick, y súper fans de TikTok.", ico: "⭐" },
    { ev: "union", sec: "Tu comunidad", titulo: "Se unió a tu comunidad", desc: "Cuando un fan escribe su código en tu chat y entra a tu comunidad.", ico: "💜" },
    { ev: "fan", sec: "Chat", titulo: "Fan en el live", desc: "Cuando un fan de tu comunidad escribe en el chat (máximo una cada 2 segundos).", ico: "💬" },
    { ev: "mvp", sec: "MVP", titulo: "Llegó un MVP", desc: "Cuando alguien con Xyro MVP da su primera señal en tu live. Sale una vez por live.", ico: "👑" },
    { ev: "logro", sec: "Juegos", titulo: "Logros de tus jugadores", desc: "Cuando alguien que juega con tu comunidad gana una partida, vence a un jefe o consigue un logro en Xyro Royal.", ico: "🏆" },
    { ev: "carta", sec: "Cartas Vault", titulo: "Carta Vault", desc: "Cuando un fan abre un sobre y saca una carta rara o mejor.", ico: "🃏" },
  ];
  const RARS = [
    [1, "Rara o mejor"],
    [2, "Épica o mejor"],
    [3, "Solo legendaria"],
  ];
  const RNOM = { comun: "común", rara: "rara", epica: "épica", legendaria: "legendaria" };
  const RIDX = { comun: 0, rara: 1, epica: 2, legendaria: 3 };
  const ESTILOS = [
    ["personaje", "Personaje"],
    ["busto", "Busto"],
    ["moneda", "Moneda"],
    ["portal", "Portal"],
    ["corazon", "Corazón"],
    ["orbita", "Órbita"],
    ["pildora", "Píldora"],
    ["sorpresa", "Sorpresa"],
  ];
  const TAMS = [
    ["normal", "Normal · 7 s"],
    ["compacta", "Compacta · 4 s"],
    ["sorpresa", "Sorpresa"],
  ];
  const DET = { gift: "envió Rosa x30", union: "desde tiktok · +10 pts", fan: "Nivel 7 · +2 pts", follow: "", sub: "", mvp: "llegó al live", logro: "ganó en Xyro Royal", carta: "sacó «Dragón dorado» · #1 de 10" };
  let cfg = {}; // ev -> ajustes
  let actual = "follow";
  let frame = null;

  const svg = (id, cls = "ic") => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("class", cls);
    const u = document.createElementNS("http://www.w3.org/2000/svg", "use");
    u.setAttribute("href", `#${id}`);
    s.append(u);
    return s;
  };
  const boton = (cls, ...hijos) => {
    const b = el("button", cls);
    b.type = "button";
    b.append(...hijos);
    return b;
  };

  // ---------- Vista previa ----------
  function enviar(msg) {
    frame?.contentWindow?.postMessage(msg, "*");
  }
  // En silencio, salvo «Probar» o al elegir un sonido (sonar: true).
  function probar(ev = actual, extra = {}) {
    const carta = ev === "carta" ? { rareza: "legendaria", carta: "Dragón dorado" } : {};
    enviar({ canal: "probar", ev, nombre: "LunaGamer_23", det: DET[ev], ...carta, ...extra });
  }
  function montarVista() {
    if (frame || !E?.overlay) return;
    const marco = $("#al-marco");
    frame = document.createElement("iframe");
    frame.src = `${E.overlay}/overlay/alertas?id=alertas&editor=1`;
    frame.title = "Vista previa de alertas";
    frame.addEventListener("load", () => {
      enviar({ canal: "estilo", overlays: E.overlays || {}, escenas: E.escenas || [], alertas: cfg });
      setTimeout(() => probar(), 250);
    });
    marco.append(frame);
    ajustar();
  }
  function ajustar() {
    const caja = $("#al-escena");
    if (!frame || !caja.clientWidth) return;
    frame.style.transform = `scale(${caja.clientWidth / 460})`;
  }
  addEventListener("resize", ajustar);

  function pintarTabs() {
    const t = $("#al-tabs");
    t.replaceChildren(
      ...EVS.map((e) => {
        const b = boton(e.ev === actual ? "on" : "", el("span", "", e.ico), el("span", "tx", e.titulo));
        b.title = e.titulo;
        b.onclick = () => {
          actual = e.ev;
          pintarTabs();
          probar();
          $(`#al-c-${e.ev}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
        };
        return b;
      }),
    );
  }

  // ---------- Guardar ----------
  let tG = {};
  function guardar(ev, cambios, luego) {
    Object.assign(cfg[ev], cambios);
    enviar({ canal: "estilo", overlays: E.overlays || {}, escenas: E.escenas || [], alertas: cfg });
    clearTimeout(tG[ev]);
    tG[ev] = setTimeout(async () => {
      try {
        const est = await X.alertasCfg(ev, cambios);
        cfg = est.alertas;
        if (E) E.alertas = cfg;
        luego?.();
      } catch (e) {
        toast(errTxt(e));
      }
    }, 250);
  }

  // ---------- Tarjetas ----------
  function miniatura(estilo) {
    const m = el("span", `th th-${estilo}`);
    if (estilo === "sorpresa") {
      m.append(svg("i-sorpresa", "ic th-ico"));
      return m;
    }
    m.append(el("i", "th-fx"), el("span", "th-av", "L"), el("b", "th-cinta", ""), el("span", "th-nom", "LunaGamer"));
    return m;
  }

  function tarjeta(e) {
    const c = cfg[e.ev];
    const card = el("section", "al-card" + (c.on ? "" : " apagada"));
    card.id = `al-c-${e.ev}`;

    // Cabecera
    const cab = el("div", "al-cab");
    const ico = el("span", "al-ico", e.ico);
    const tt = el("div", "al-tt");
    tt.append(el("h3", "", e.titulo), el("p", "muted chico", e.desc));
    const sw = el("span", "ove-sw");
    const chk = el("input");
    chk.type = "checkbox";
    chk.checked = c.on;
    chk.title = "Activar o apagar esta alerta";
    chk.onchange = () => {
      card.classList.toggle("apagada", !chk.checked);
      guardar(e.ev, { on: chk.checked });
    };
    sw.append(chk, el("i"));
    const plegar = boton("al-plegar", el("span", "", "⌃"));
    plegar.title = "Mostrar u ocultar";
    plegar.onclick = () => card.classList.toggle("cerrada");
    cab.append(ico, tt, sw, plegar);
    cab.addEventListener("click", (ev) => {
      if (ev.target === cab || ev.target.closest(".al-tt") || ev.target === ico) {
        actual = e.ev;
        pintarTabs();
        probar();
      }
    });

    const cuerpo = el("div", "al-body");

    // Estilo (la carta tiene su propia animación: se voltea y brilla según la rareza)
    const estilos = el("div", "al-estilos");
    if (e.ev === "carta") {
      cuerpo.append(el("p", "al-lbl", "Mostrar desde"));
      const sr = el("div", "al-seg");
      for (const [k, n] of RARS) {
        const b = boton((c.min || 1) === k ? "on" : "", el("span", "", n));
        b.onclick = () => {
          sr.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
          guardar(e.ev, { min: k });
        };
        sr.append(b);
      }
      cuerpo.append(sr, el("p", "muted chico", "La carta aparece volteándose, con el color de su rareza."));
    } else cuerpo.append(el("p", "al-lbl", "Estilo"));
    for (const [k, n] of ESTILOS) {
      const b = boton("al-est" + (c.estilo === k ? " on" : ""), miniatura(k), el("span", "nm", n));
      b.onclick = () => {
        $$(".al-est", estilos).forEach((x) => x.classList.toggle("on", x === b));
        guardar(e.ev, { estilo: k });
        actual = e.ev;
        pintarTabs();
        probar(e.ev, { estilo: k });
      };
      estilos.append(b);
    }
    if (e.ev !== "carta") cuerpo.append(estilos);

    // Tamaño y probar
    cuerpo.append(el("p", "al-lbl", "Tamaño"));
    const fila = el("div", "al-fila");
    const seg = el("div", "al-seg");
    for (const [k, n] of TAMS) {
      const b = boton(c.tam === k ? "on" : "", ...(k === "sorpresa" ? [svg("i-sorpresa"), el("span", "", n)] : [el("span", "", n)]));
      b.onclick = () => {
        $$("button", seg).forEach((x) => x.classList.toggle("on", x === b));
        guardar(e.ev, { tam: k });
        actual = e.ev;
        pintarTabs();
        probar(e.ev, { tam: k });
      };
      seg.append(b);
    }
    const pb = boton("al-probar", svg("i-play"), el("span", "", "Probar"));
    pb.title = "Se ve aquí y en OBS";
    pb.onclick = () => {
      actual = e.ev;
      pintarTabs();
      probar(e.ev, { sonar: true });
      X.probarAlertaEv(e.ev);
    };
    fila.append(seg, pb);
    cuerpo.append(fila);

    if (e.ev === "gift") {
      const m = el("label", "al-linea");
      const n = el("input", "al-num");
      n.type = "number";
      n.min = 1;
      n.value = c.min;
      n.onchange = () => guardar(e.ev, { min: Math.max(1, Number(n.value) || 1) });
      m.append(el("span", "", "Solo regalos desde (monedas, bits o Kicks)"), n);
      cuerpo.append(m);
    }

    // Sonido
    cuerpo.append(el("hr"), el("p", "al-sec", "Sonido"));
    const sl = el("div", "al-linea");
    const num = el("label", "al-pct");
    const ni = el("input");
    ni.type = "number";
    ni.min = 0;
    ni.max = 100;
    ni.value = c.volumen;
    num.append(ni, el("span", "", "%"));
    sl.append(el("span", "", "Sonido de la alerta"), num);
    const rg = el("input", "al-rango");
    rg.type = "range";
    rg.min = 0;
    rg.max = 100;
    rg.step = 5;
    rg.value = c.volumen;
    const pintarRango = () => rg.style.setProperty("--p", `${rg.value}%`);
    pintarRango();
    rg.oninput = () => {
      ni.value = rg.value;
      pintarRango();
      guardar(e.ev, { volumen: Number(rg.value) });
    };
    ni.onchange = () => {
      const v = Math.max(0, Math.min(100, Number(ni.value) || 0));
      ni.value = rg.value = v;
      pintarRango();
      guardar(e.ev, { volumen: v });
    };
    cuerpo.append(sl, rg, el("p", "muted chico", "Bájalo a 0 para dejarla en silencio."));
    cuerpo.append(el("p", "al-lbl", "Sonido propio"));
    const sp = el("div", "al-sonido");
    const pintarSonido = () => {
      sp.replaceChildren();
      const b = boton("al-sonido-btn", svg("i-musica"), el("span", "", c.sonido ? c.sonidoNombre || "Sonido propio" : "Elegir un sonido (MP3, WAV u OGG)"));
      b.onclick = async () => {
        try {
          const r = await X.elegirSonido();
          if (!r) return;
          c.sonido = r.src;
          c.sonidoNombre = r.nombre;
          guardar(e.ev, { sonido: r.src, sonidoNombre: r.nombre }, () => probar(e.ev, { sonar: true }));
          pintarSonido();
        } catch (err) {
          toast(errTxt(err));
        }
      };
      sp.append(b);
      if (c.sonido) {
        const q = boton("al-quitar", el("span", "", "✕"));
        q.title = "Volver al sonido de Xyro";
        q.onclick = () => {
          c.sonido = "";
          c.sonidoNombre = "";
          guardar(e.ev, { sonido: "", sonidoNombre: "" });
          pintarSonido();
        };
        sp.append(q);
      }
    };
    pintarSonido();
    cuerpo.append(sp);

    // Voz
    cuerpo.append(el("hr"));
    const vz = el("div", "al-linea");
    const vsw = el("label", "al-voz");
    const vs = el("span", "ove-sw");
    const vchk = el("input");
    vchk.type = "checkbox";
    vchk.checked = c.voz;
    vs.append(vchk, el("i"));
    vsw.append(vs, el("span", "", "Decir un mensaje"));
    vz.append(el("p", "al-sec", "Voz"), vsw);
    const msg = el("input", "al-msg");
    msg.maxLength = 160;
    msg.value = c.msg;
    msg.placeholder = "{nombre} te empezó a seguir";
    const ayuda = el("p", "muted chico", e.ev === "gift" ? "Usa {nombre} y {regalo}. Se lee con la voz que elegiste en «Chat y voz»." : e.ev === "fan" ? "Usa {nombre} y {mensaje}. Se lee con la voz que elegiste en «Chat y voz»." : e.ev === "carta" ? "Usa {nombre}, {carta} y {rareza}. Se lee con la voz que elegiste en «Chat y voz»." : e.ev === "logro" ? "Usa {nombre} y {logro}. Se lee con la voz que elegiste en «Chat y voz»." : "Usa {nombre}. Se lee con la voz que elegiste en «Chat y voz».");
    const vcaja = el("div", "al-vcaja");
    vcaja.append(msg, ayuda);
    vcaja.hidden = !c.voz;
    vchk.onchange = () => {
      vcaja.hidden = !vchk.checked;
      guardar(e.ev, { voz: vchk.checked });
    };
    msg.oninput = () => guardar(e.ev, { msg: msg.value });
    const oir = boton("btn mini sec", el("span", "", "🔊 Escuchar"));
    oir.onclick = () => window.XyroVoz?.decir(llenar(e.ev, { nombre: "Luna Gamer", regalo: "Rosa x30", mensaje: "¡qué buen live!", carta: "Dragón dorado", rareza: "legendaria", logro: "ganó en Xyro Royal" }), true);
    vcaja.append(oir);
    cuerpo.append(vz, vcaja);

    card.append(cab, cuerpo);
    const grupo = el("div", "al-grupo");
    grupo.append(el("p", "al-grupo-t", e.sec), card);
    return grupo;
  }

  function pintar() {
    $("#al-lista").replaceChildren(...EVS.map(tarjeta));
    pintarTabs();
  }

  // ---------- Voz de las alertas ----------
  function llenar(ev, d) {
    const plantilla = cfg[ev]?.msg || "";
    return plantilla
      .replace(/\{nombre\}/g, d.nombre || "alguien")
      .replace(/\{regalo\}/g, String(d.regalo || "un regalo").replace(/ x1$/, "").replace(/ x(\d+)$/, ", $1 veces"))
      .replace(/\{mensaje\}/g, d.mensaje || "")
      .replace(/\{logro\}/g, d.logro || "consiguió un logro")
      .replace(/\{carta\}/g, d.carta || "una carta")
      .replace(/\{rareza\}/g, d.rareza || "")
      .slice(0, 220);
  }
  const nombreVoz = (n) => String(n || "alguien").replace(/[_.]+/g, " ").replace(/\d{3,}/g, "").trim() || "alguien";
  function decirAlerta(ev, d) {
    const c = cfg[ev];
    const V = window.XyroVoz;
    if (!c?.on || !c.voz || !V) return;
    // Si el bot del chat ya lee este tipo, no se repite
    const bot = V.cfg;
    const yaLee = bot?.activo && ((ev === "gift" && bot.regalos) || (ev === "sub" && bot.subs) || (ev === "follow" && bot.follows) || (ev === "fan" && bot.chats));
    if (yaLee) return;
    V.decir(llenar(ev, { ...d, nombre: nombreVoz(d.nombre) }), ev !== "fan");
  }
  const ultimoTexto = new Map(); // "plataforma:usuario" -> último mensaje, para {mensaje}
  X.on.feed((f) => {
    if (f.tipo === "chat") {
      ultimoTexto.set(`${f.plataforma}:${String(f.usuario).toLowerCase()}`, f.texto);
      if (ultimoTexto.size > 500) ultimoTexto.delete(ultimoTexto.keys().next().value);
    }
    if (f.tipo === "gift" && (Number(f.cantidad) || 0) < (cfg.gift?.min || 1)) return;
    if (["follow", "gift", "sub"].includes(f.tipo)) decirAlerta(f.tipo, { nombre: f.nombre || f.usuario, regalo: f.detalle });
  });
  let ultimoFan = 0;
  X.on.puntos((h) => {
    if (h.saludo) decirAlerta("mvp", { nombre: h.fan.alias });
    if (h.codigo) return decirAlerta("union", { nombre: h.fan?.alias || h.usuario });
    const texto = ultimoTexto.get(`${h.plataforma}:${String(h.usuario).toLowerCase()}`);
    if (h.tipo === "comentario_live" && texto && Date.now() - ultimoFan > 2500) {
      ultimoFan = Date.now();
      decirAlerta("fan", { nombre: h.fan?.alias || h.usuario, mensaje: String(texto).slice(0, 140) });
    }
  });

  X.on.logro((a) => decirAlerta("logro", { nombre: a.jugador, logro: a.texto }));
  X.on.carta((a) => {
    if ((RIDX[a.rareza] ?? 0) < (cfg.carta?.min || 1)) return;
    decirAlerta("carta", { nombre: a.alias, carta: a.carta, rareza: RNOM[a.rareza] || "" });
  });

  $("#al-repetir").onclick = () => probar();
  $("#al-copiar").onclick = () => {
    X.copiar(`${E.overlay}/overlay/alertas`);
    toast("Enlace copiado. En OBS: Fuente → Navegador → pega el enlace (800 × 300).");
  };
  $('[data-tab="alertas"]').addEventListener("click", () =>
    setTimeout(() => {
      montarVista();
      ajustar();
    }, 0),
  );

  (async () => {
    const st = await X.estado();
    cfg = st.alertas || {};
    pintar();
  })();
})();
