// Chat unificado (TikTok, Twitch y Kick) y bot de voz con las voces de Windows.
// Todo texto que viene del chat se pone con textContent. La voz se genera en la PC (speechSynthesis), nada sale a internet.
"use strict";
(() => {
  const NOMBRE_PLAT = { tiktok: "TikTok", twitch: "Twitch", kick: "Kick" };
  const MAX = 500;
  const mensajes = []; // {id, plataforma, tipo, usuario, nombre, texto, cantidad, detalle, en}
  const niveles = new Map(); // "plataforma:usuario" -> nivel del fan
  const vistos = []; // [en, usuario] para estadísticas
  let regalos = 0;
  let filtroP = "todas";
  let filtroT = "todo";
  let busca = "";
  let sig = 1;

  const lista = $("#ch-lista");
  const caja = $(".ch-lista-caja");
  const abajo = $("#ch-abajo");

  // ---------- Chat ----------
  const hora = (t) => new Date(t).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit", hour12: true });
  const tono = (s) => {
    let h = 0;
    for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return h % 360;
  };
  const esApoyo = (m) => m.tipo === "gift" || m.tipo === "sub" || m.tipo === "follow";
  const textoDe = (m) =>
    m.tipo === "chat" ? m.texto : m.tipo === "gift" ? `envió ${m.detalle || "un regalo"}` : m.tipo === "sub" ? (m.detalle === "super fan" ? "ahora es súper fan" : "se suscribió") : "te empezó a seguir";
  const icono = (m) => (m.tipo === "gift" ? "🎁" : m.tipo === "sub" ? "⭐" : m.tipo === "follow" ? "➕" : "");

  function pasa(m) {
    if (filtroP !== "todas" && m.plataforma !== filtroP) return false;
    if (filtroT === "chat" && m.tipo !== "chat") return false;
    if (filtroT === "apoyo" && !esApoyo(m)) return false;
    if (busca && !`${m.nombre} ${m.usuario} ${textoDe(m)}`.toLowerCase().includes(busca)) return false;
    return true;
  }

  function fila(m) {
    const li = el("li", "ch-m" + (esApoyo(m) ? ` apoyo ${m.tipo}` : "") + (m.moderado ? " moderado" : ""));
    li.dataset.id = m.id;
    const cab = el("div", "ch-cab");
    cab.append(el("span", `tag ${m.plataforma}`, NOMBRE_PLAT[m.plataforma] || m.plataforma));
    const n = el("b", "ch-n", m.nombre || m.usuario);
    n.style.setProperty("--h", tono(m.usuario || m.nombre));
    cab.append(n);
    const nv = niveles.get(`${m.plataforma}:${String(m.usuario).toLowerCase()}`);
    if (nv) cab.append(el("span", "nivel", `Nv ${nv}`));
    cab.append(el("span", "ch-h", hora(m.en)));
    const leer = el("button", "ch-leer", "🔊");
    leer.type = "button";
    leer.title = "Leer en voz alta";
    leer.onclick = () => Voz.decir(frase(m, true), true);
    cab.append(leer);
    const t = el("div", "ch-t");
    const ic = icono(m);
    if (ic) t.append(el("span", "ch-ic", ic));
    t.append(document.createTextNode(textoDe(m)));
    li.append(cab, t);
    if (m.moderado) {
      const QUE = { ocultar: "oculto en Xyro", borrar: "borrado", timeout: "silenciado" };
      const R = { enlaces: "enlace", palabras: "palabra prohibida", spam: "spam", mayus: "mayúsculas", emojis: "emojis", largo: "muy largo", bloqueados: "bloqueado" };
      li.append(el("div", "ch-mod", `🛡 ${QUE[m.moderado.accion] || "moderado"} · ${R[m.moderado.regla] || m.moderado.regla}`));
    }
    return li;
  }

  const alFondo = () => caja.scrollHeight - caja.scrollTop - caja.clientHeight < 40;
  function bajar() {
    caja.scrollTop = caja.scrollHeight;
    abajo.hidden = true;
  }

  function vacio() {
    if (lista.children.length) return;
    const li = el("li", "vacio");
    li.textContent = E?.vinculado ? "Cuando alguien escriba en tu live, aparece aquí. Conecta tus canales en «En vivo»." : "Vincula tu comunidad y conecta tus canales para ver el chat aquí.";
    lista.append(li);
  }

  function pintar() {
    lista.replaceChildren(...mensajes.filter(pasa).slice(-200).map(fila));
    vacio();
    bajar();
  }

  function agregar(m) {
    mensajes.push(m);
    if (mensajes.length > MAX) mensajes.shift();
    if (!pasa(m)) return;
    const pegado = alFondo();
    lista.querySelector(".vacio")?.remove();
    lista.append(fila(m));
    while (lista.children.length > 200) lista.firstElementChild.remove();
    if (pegado) bajar();
    else abajo.hidden = false;
  }

  function stats() {
    const ahora = Date.now();
    while (vistos.length && ahora - vistos[0][0] > 5 * 60000) vistos.shift();
    const min = vistos.filter((v) => ahora - v[0] <= 60000 && v[2] === "chat").length;
    $("#ch-mpm").textContent = fmt(min);
    $("#ch-unicos").textContent = fmt(new Set(vistos.map((v) => v[1])).size);
    $("#ch-regalos").textContent = fmt(regalos);
  }
  setInterval(stats, 2000);

  X.on.feed((f) => {
    if (f.tipo === "like") return;
    const m = { ...f, id: sig++, en: f.en || Date.now() };
    vistos.push([m.en, `${m.plataforma}:${m.usuario}`, m.tipo]);
    if (m.tipo === "gift") regalos++;
    agregar(m);
    if (!m.moderado) Voz.evento(m);
  });
  X.on.puntos((h) => {
    if (h.fan?.nivel && h.usuario) niveles.set(`${h.plataforma}:${String(h.usuario).toLowerCase()}`, h.fan.nivel);
  });

  caja.addEventListener("scroll", () => {
    if (alFondo()) abajo.hidden = true;
  });
  abajo.onclick = bajar;
  $$("#ch-plat button").forEach(
    (b) =>
      (b.onclick = () => {
        $$("#ch-plat button").forEach((x) => x.classList.toggle("on", x === b));
        filtroP = b.dataset.p;
        pintar();
      }),
  );
  $$("#ch-tipo button").forEach(
    (b) =>
      (b.onclick = () => {
        $$("#ch-tipo button").forEach((x) => x.classList.toggle("on", x === b));
        filtroT = b.dataset.t;
        pintar();
      }),
  );
  $("#ch-buscar").addEventListener("input", (e) => {
    busca = e.target.value.trim().toLowerCase();
    pintar();
  });
  $("#ch-limpiar").onclick = () => {
    mensajes.length = 0;
    pintar();
  };

  // ---------- Bot de voz ----------
  const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200d\ufe0f]/gu;
  const LINK = /\b(?:https?:\/\/|www\.)\S+|\b\S+\.(?:com|net|org|io|gg|tv|live|me|ly|pe|es|co)(?:\/\S*)?/gi;

  function nombreHablado(m) {
    return String(m.nombre || m.usuario || "alguien").replace(EMOJI, "").replace(/[_.]+/g, " ").replace(/\d{3,}/g, "").trim() || "alguien";
  }
  function limpiar(t, c) {
    let s = String(t || "");
    if (c.sinLinks) s = s.replace(LINK, " enlace ");
    if (c.sinEmojis) s = s.replace(EMOJI, " ");
    s = s.replace(/(.)\1{3,}/gu, "$1$1$1"); // «holaaaaaa» -> «holaaa»
    s = s.replace(/\b(\w{1,6})(\1){2,}/giu, "$1$1"); // «jajajajaja» -> «jaja»
    s = s.replace(/\s+/g, " ").trim();
    if (s.length > c.maxLargo) s = s.slice(0, c.maxLargo).replace(/\s+\S*$/, "") + "…";
    return s;
  }
  const lista_ = (s) =>
    String(s || "")
      .toLowerCase()
      .split(/[,\n]/)
      .map((x) => x.trim().replace(/^@/, ""))
      .filter(Boolean);

  function frase(m, manual) {
    const c = Voz.cfg;
    const quien = nombreHablado(m);
    if (m.tipo === "chat") {
      const t = limpiar(m.texto, c);
      if (!t) return "";
      return c.nombres || manual ? `${quien} dice: ${t}` : t;
    }
    if (m.tipo === "gift") return `${quien} envió ${String(m.detalle || "un regalo").replace(/ x1$/, "").replace(/ x(\d+)$/, ", $1 veces")}. ¡Gracias!`;
    if (m.tipo === "sub") return m.detalle === "super fan" ? `${quien} ahora es súper fan. ¡Gracias!` : `${quien} se suscribió. ¡Gracias!`;
    if (m.tipo === "follow") return `${quien} te empezó a seguir`;
    return "";
  }

  const Voz = {
    cfg: null,
    cola: [],
    hablando: null,
    ultimo: new Map(), // usuario -> última vez leído
    voces: [],
    evento(m) {
      const c = this.cfg;
      if (!c?.activo) return;
      if (!c.plataformas.includes(m.plataforma)) return;
      const u = String(m.usuario || "").toLowerCase();
      if (lista_(c.ignorar).includes(u)) return;
      if (m.tipo === "chat") {
        if (!c.chats) return;
        const t = String(m.texto || "").trim();
        if (c.sinComandos && /^[!/.]/.test(t)) return;
        const bajo = t.toLowerCase();
        if (lista_(c.bloq).some((p) => bajo.includes(p))) return;
        const k = `${m.plataforma}:${u}`;
        const antes = this.ultimo.get(k) || 0;
        if (Date.now() - antes < c.espera * 1000) return;
        this.ultimo.set(k, Date.now());
      } else if (m.tipo === "gift") {
        if (!c.regalos || (m.cantidad || 0) < c.minRegalo) return;
      } else if (m.tipo === "sub") {
        if (!c.subs) return;
      } else if (m.tipo === "follow") {
        if (!c.follows) return;
      } else return;
      const f = frase(m);
      if (f) this.decir(f, esApoyo(m));
    },
    decir(texto, primero) {
      if (!texto || !("speechSynthesis" in window)) return;
      // Regalos y subs pasan adelante de los mensajes; la cola no crece sin fin
      if (primero) {
        const i = this.cola.findIndex((x) => !x.primero);
        this.cola.splice(i < 0 ? this.cola.length : i, 0, { texto, primero });
      } else this.cola.push({ texto, primero });
      while (this.cola.length > 25) {
        const i = this.cola.findIndex((x) => !x.primero);
        this.cola.splice(i < 0 ? 0 : i, 1);
      }
      this.siguiente();
      this.pintarCola();
    },
    siguiente() {
      if (this.hablando || !this.cola.length) return;
      const { texto } = this.cola.shift();
      const c = this.cfg || {};
      const u = new SpeechSynthesisUtterance(texto);
      const v = this.voces.find((x) => x.voiceURI === c.voz) || this.porDefecto();
      if (v) {
        u.voice = v;
        u.lang = v.lang;
      } else u.lang = "es-ES";
      u.volume = (c.volumen ?? 80) / 100;
      u.rate = c.velocidad || 1;
      u.pitch = c.tono || 1;
      const fin = () => {
        if (this.hablando !== u) return;
        clearTimeout(this.guardia);
        this.hablando = null;
        this.pintarAhora();
        setTimeout(() => this.siguiente(), 120);
      };
      u.onend = fin;
      u.onerror = fin;
      this.hablando = u;
      // Si Windows se queda trabado, se suelta solo
      clearTimeout(this.guardia);
      this.guardia = setTimeout(() => {
        speechSynthesis.cancel();
        fin();
      }, 8000 + texto.length * 150);
      speechSynthesis.speak(u);
      this.pintarAhora(texto);
      this.pintarCola();
    },
    saltar() {
      speechSynthesis.cancel();
      const u = this.hablando;
      if (u) u.onend?.();
    },
    vaciar() {
      this.cola.length = 0;
      this.saltar();
      this.pintarCola();
    },
    porDefecto() {
      const es = this.voces.filter((v) => /^es/i.test(v.lang));
      return es.find((v) => /natural|online|neural/i.test(v.name)) || es.find((v) => /es-(MX|US|419|PE)/i.test(v.lang)) || es[0] || this.voces.find((v) => v.default) || this.voces[0];
    },
    pintarAhora(texto) {
      const a = $("#v-ahora");
      if (texto) a.replaceChildren(el("span", "ch-onda"), el("span", "", texto));
      else a.replaceChildren(el("span", "muted chico", this.cfg?.activo ? "Esperando mensajes…" : "En silencio"));
    },
    pintarCola() {
      $("#v-cola").textContent = this.cola.length;
    },
    cargarVoces() {
      this.voces = speechSynthesis.getVoices().slice().sort((a, b) => (/^es/i.test(b.lang) - /^es/i.test(a.lang)) || a.name.localeCompare(b.name));
      const s = $("#v-voz");
      const def = this.porDefecto();
      s.replaceChildren(
        ...this.voces.map((v) => {
          const o = el("option", "", `${v.name.replace(/^Microsoft /, "").replace(/ - .*$/, "")} · ${v.lang}`);
          o.value = v.voiceURI;
          return o;
        }),
      );
      if (!this.voces.length) s.append(el("option", "", "No hay voces instaladas"));
      s.value = this.voces.some((v) => v.voiceURI === this.cfg?.voz) ? this.cfg.voz : def?.voiceURI || "";
    },
  };
  window.XyroVoz = Voz; // para pruebas

  // ---------- Ajustes del bot ----------
  function pintarCfg() {
    const c = Voz.cfg;
    $("#v-activo").checked = c.activo;
    $$("[data-v]").forEach((i) => {
      const k = i.dataset.v;
      if (i.type === "checkbox") i.checked = !!c[k];
      else i.value = c[k];
    });
    $$("[data-vb]").forEach((b) => (b.textContent = etiqueta(b.dataset.vb, c[b.dataset.vb])));
    $$("#v-plats button").forEach((b) => b.classList.toggle("on", c.plataformas.includes(b.dataset.p)));
    $("#v-bloq").value = c.bloq;
    $("#v-ignorar").value = c.ignorar;
    $("#dot-voz").classList.toggle("live", c.activo);
    if (!Voz.hablando) Voz.pintarAhora();
  }
  function etiqueta(k, v) {
    if (k === "volumen") return `${v}%`;
    if (k === "velocidad" || k === "tono") return `${Number(v).toFixed(1)}x`;
    if (k === "maxLargo") return `${v} letras`;
    if (k === "espera") return v ? `${v} s` : "No";
    if (k === "minRegalo") return fmt(v);
    return v;
  }
  let tGuardar;
  async function guardar(cambios, ya) {
    Object.assign(Voz.cfg, cambios);
    clearTimeout(tGuardar);
    const ir = async () => (Voz.cfg = await X.vozCfg(Voz.cfg));
    if (ya) await ir();
    else tGuardar = setTimeout(ir, 350);
  }

  $("#v-activo").addEventListener("change", async (e) => {
    await guardar({ activo: e.target.checked }, true);
    if (!e.target.checked) Voz.vaciar();
    pintarCfg();
    toast(e.target.checked ? "🔊 Bot de voz encendido" : "Bot de voz apagado");
  });
  $$("[data-v]").forEach((i) =>
    i.addEventListener(i.type === "range" ? "input" : "change", () => {
      const k = i.dataset.v;
      const v = i.type === "checkbox" ? i.checked : Number(i.value);
      const b = $(`[data-vb="${k}"]`);
      if (b) b.textContent = etiqueta(k, v);
      guardar({ [k]: v });
    }),
  );
  $$("#v-plats button").forEach(
    (b) =>
      (b.onclick = () => {
        b.classList.toggle("on");
        guardar({ plataformas: $$("#v-plats button.on").map((x) => x.dataset.p) });
      }),
  );
  $("#v-voz").addEventListener("change", (e) => {
    guardar({ voz: e.target.value });
    Voz.vaciar();
    Voz.decir("Hola, así sueno en tu directo.", true);
  });
  $("#v-bloq").addEventListener("input", (e) => guardar({ bloq: e.target.value }));
  $("#v-ignorar").addEventListener("input", (e) => guardar({ ignorar: e.target.value }));
  $("#v-probar").onclick = () =>
    Voz.decir(frase({ tipo: "chat", plataforma: "tiktok", usuario: "fan_de_prueba", nombre: "Fan de prueba", texto: "¡Hola! Así se escucha tu chat en el directo 🔥" }, true), true);
  $("#v-saltar").onclick = () => Voz.saltar();
  $("#v-vaciar").onclick = () => Voz.vaciar();

  // ---------- Arranque ----------
  (async () => {
    const st = await X.estado();
    Voz.cfg = st.voz || (await X.vozCfg());
    Voz.cargarVoces();
    if ("speechSynthesis" in window) speechSynthesis.addEventListener("voiceschanged", () => Voz.cargarVoces());
    pintarCfg();
    pintar();
  })();
})();
