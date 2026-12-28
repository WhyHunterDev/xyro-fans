// Overlays (vista previa en vivo + editor de diseño) y Estudio de overlays (escenas con capas).
// Usa $, $$, el, X, E, toast, irA, errTxt de app.js. Todo texto del creador va con textContent.
"use strict";

const OVS = [
  { id: "top_v", arch: "top", t: "🏆 Top de fans · vertical", d: "Para TikTok o pantallas verticales.", w: 440, h: 520 },
  { id: "top_h", arch: "top", t: "🏆 Top de fans · horizontal", d: "Barra para Twitch y Kick.", w: 1280, h: 96 },
  { id: "alertas", arch: "alertas", t: "🔔 Alertas de fans", d: "Regalos, subs, seguidores y fans que se unen.", w: 800, h: 300 },
  { id: "codigo", arch: "codigo", t: "💬 Cartel «escribe tu código»", d: "Enseña a tus fans a sumar puntos.", w: 680, h: 120 },
  { id: "meta", arch: "meta", t: "🎯 Meta de la comunidad", d: "Barra con el avance de tu meta activa.", w: 720, h: 140 },
];
const OV = Object.fromEntries(OVS.map((o) => [o.id, o]));
const COLORES = ["#a855f7", "#ec4899", "#3b82f6", "#06b6d4", "#22c55e", "#f59e0b", "#ef4444", "#ffffff"];
const FUENTES_UI = ["Segoe UI", "Bahnschrift", "Arial Black", "Trebuchet MS", "Impact", "Consolas", "Georgia"];
// Las vistas previas no abren conexión propia: la app les manda los cambios al toque.
function difundir(msg) {
  for (const f of document.querySelectorAll("iframe")) f.contentWindow?.postMessage(msg, "*");
}
const difundirEstilo = () => difundir({ canal: "estilo", overlays: E.overlays || {}, escenas: E.escenas || [] });
const ovUrl = (o, demo) => `${E.overlay}/overlay/${o.arch}?id=${o.id}${demo ? "&demo=1" : ""}`;

// Mete un overlay (iframe a su tamaño real) escalado dentro de una caja.
function marcoOverlay(caja, o, maxH) {
  caja.replaceChildren();
  const f = document.createElement("iframe");
  f.src = ovUrl(o, true);
  f.title = o.t;
  f.setAttribute("scrolling", "no");
  f.width = o.w;
  f.height = o.h;
  caja.append(f);
  const ajustar = () => {
    const s = Math.min(caja.clientWidth / o.w, (maxH || caja.clientHeight) / o.h, 1.4);
    f.style.transform = `translate(-50%,-50%) scale(${s})`;
  };
  new ResizeObserver(ajustar).observe(caja);
  ajustar();
}

// ---------- Overlays OBS ----------
let ovPintados = null;
function pintarOverlays() {
  const box = $("#ovs");
  if (!E.overlay) {
    box.replaceChildren(el("p", "error", "No se pudo abrir el servidor de overlays (puertos 4777-4780 ocupados)."));
    return;
  }
  if (ovPintados === E.overlay) return;
  ovPintados = E.overlay;
  box.replaceChildren();
  for (const o of OVS) {
    const card = el("div", "ov");
    const prev = el("div", "ov-prev");
    marcoOverlay(prev, o, 200);
    prev.onclick = () => abrirEditor(o.id);
    const info = el("div", "ov-info");
    const tx = el("div");
    tx.append(el("b", "", o.t), el("p", "muted chico", o.d));
    const fila = el("div", "fila");
    const editar = el("button", "btn mini", "🎨 Editar");
    editar.onclick = () => abrirEditor(o.id);
    const copiar = el("button", "btn mini sec", "Copiar enlace");
    copiar.onclick = () => X.copiar(ovUrl(o)).then(() => toast("Enlace copiado. Pégalo en OBS → Fuente → Navegador."));
    fila.append(editar, copiar);
    info.append(tx, fila);
    card.append(prev, info);
    box.append(card);
  }
}

let ovActual = null;
function campo(etq, control, clase = "") {
  const c = el("label", "ove-campo " + clase);
  c.append(el("span", "", etq), control);
  return c;
}
function chips(opciones, valor, alElegir) {
  const d = el("div", "ove-chips");
  for (const [v, t] of opciones) {
    const b = el("button", v === valor ? "on" : "", t);
    b.type = "button";
    b.onclick = (ev) => {
      ev.preventDefault();
      $$("button", d).forEach((x) => x.classList.toggle("on", x === b));
      alElegir(v);
    };
    d.append(b);
  }
  return d;
}
function colores(valor, alElegir) {
  const d = el("div", "ove-colores");
  const marcar = (v) => $$("button", d).forEach((x) => x.classList.toggle("on", x.dataset.c === v));
  for (const c of COLORES) {
    const b = el("button");
    b.type = "button";
    b.dataset.c = c;
    b.style.setProperty("--c", c);
    b.onclick = (ev) => {
      ev.preventDefault();
      marcar(c);
      inp.value = c;
      alElegir(c, true);
    };
    d.append(b);
  }
  const lib = el("span", "color-libre");
  const inp = el("input");
  inp.type = "color";
  inp.value = valor;
  inp.oninput = () => alElegir(inp.value, false);
  inp.onchange = () => {
    marcar(inp.value);
    alElegir(inp.value, true);
  };
  lib.append(inp);
  d.append(lib);
  marcar(valor);
  return d;
}
function rango(min, max, paso, valor, sufijo, alMover) {
  const d = el("div", "ove-rango");
  const r = el("input");
  r.type = "range";
  Object.assign(r, { min, max, step: paso, value: valor });
  const b = el("b", "", `${valor}${sufijo}`);
  r.oninput = () => {
    b.textContent = `${r.value}${sufijo}`;
    alMover(Number(r.value), false);
  };
  r.onchange = () => alMover(Number(r.value), true);
  d.append(r, b);
  return d;
}
function interruptor(valor, alCambiar) {
  const l = el("span", "ove-sw");
  const i = el("input");
  i.type = "checkbox";
  i.checked = !!valor;
  i.onchange = () => alCambiar(i.checked);
  l.append(i, el("i"));
  return l;
}
function textoInp(valor, ph, alCambiar) {
  const i = el("input");
  i.value = valor || "";
  i.placeholder = ph;
  i.maxLength = 80;
  i.oninput = () => alCambiar(i.value, false);
  i.onchange = () => alCambiar(i.value, true);
  return i;
}
function selector(opciones, valor, alCambiar) {
  const s = el("select");
  for (const o of opciones) {
    const op = el("option", "", o);
    op.value = o;
    s.append(op);
  }
  s.value = valor;
  s.onchange = () => alCambiar(s.value);
  return s;
}

async function cambiarOv(k, v, guardar = true) {
  if (!ovActual) return;
  const id = ovActual;
  E.overlays = E.overlays || {};
  E.overlays[id] = { ...(E.overlays[id] || {}), [k]: v };
  difundirEstilo();
  const r = await X.overlayCfg(id, { [k]: v }, guardar);
  if (r) E.overlays[id] = r;
}

function abrirEditor(id) {
  const o = OV[id];
  if (!o) return;
  ovActual = id;
  irA("overlays");
  $("#ov-editor").hidden = false;
  $("#ove-titulo").textContent = o.t;
  marcoOverlay($("#ove-marco"), o);
  const c = (E.overlays || {})[id] || {};
  const box = $("#ove-campos");
  box.replaceChildren();
  const sec = (t) => box.append(el("p", "ove-sec", t));

  sec("Diseño");
  box.append(campo("Estilo", chips([["cristal", "Cristal"], ["solido", "Sólido"], ["neon", "Neón"], ["degradado", "Degradado"], ["minimo", "Sin fondo"]], c.estilo, (v) => cambiarOv("estilo", v))));
  box.append(campo("Color principal", colores(c.acento, (v, g) => cambiarOv("acento", v, g))));
  box.append(campo("Color 2", colores(c.acento2, (v, g) => cambiarOv("acento2", v, g))));
  box.append(campo("Fuente", selector(FUENTES_UI, c.fuente, (v) => cambiarOv("fuente", v))));
  box.append(campo("Tamaño", rango(40, 200, 5, c.escala, "%", (v, g) => cambiarOv("escala", v, g))));
  box.append(campo("Esquinas", rango(0, 48, 1, c.radio, " px", (v, g) => cambiarOv("radio", v, g))));
  box.append(campo("Fondo", rango(0, 100, 5, c.opacidad, "%", (v, g) => cambiarOv("opacidad", v, g))));
  box.append(campo("Animación", chips([["suave", "Suave"], ["rebote", "Rebote"], ["deslizar", "Deslizar"], ["ninguna", "Sin animación"]], c.animacion, (v) => cambiarOv("animacion", v))));

  if (id === "top_v" || id === "top_h") {
    sec("Contenido");
    box.append(campo("Periodo", chips([["hoy", "Hoy"], ["siempre", "De siempre"]], c.periodo, (v) => cambiarOv("periodo", v))));
    box.append(campo("Ranking", chips([["activos", "Más activos"], ["vistas", "Más tiempo en live"], ["apoyos", "Más apoyos"]], c.tipo, (v) => cambiarOv("tipo", v))));
    box.append(campo("Cuántos fans", rango(1, 10, 1, c.max, "", (v, g) => cambiarOv("max", v, g))));
    box.append(campo("Título", textoInp(c.titulo, "Top fans", (v, g) => cambiarOv("titulo", v, g))));
    if (id === "top_v") box.append(campo("Mostrar el enlace de tu comunidad", interruptor(c.pie, (v) => cambiarOv("pie", v)), "linea"));
  }
  if (id === "alertas") {
    sec("Alertas");
    box.append(campo("Sonido", interruptor(c.sonido, (v) => cambiarOv("sonido", v)), "linea"));
    box.append(campo("Volumen", rango(0, 100, 5, c.volumen, "%", (v, g) => cambiarOv("volumen", v, g))));
    box.append(campo("Duración", rango(3, 15, 1, c.duracion, " s", (v, g) => cambiarOv("duracion", v, g))));
    box.append(campo("Alerta cuando un fan comenta", interruptor(c.alertaChat, (v) => cambiarOv("alertaChat", v)), "linea"));
    const p = el("button", "btn mini sec", "Probar una alerta en OBS");
    p.type = "button";
    p.onclick = () => X.probarAlerta().then(() => toast("Alerta enviada al overlay."));
    box.append(p);
  }
  if (id === "codigo") {
    sec("Textos");
    box.append(campo("Texto grande", textoInp(c.texto1, "Escribe tu código en el chat", (v, g) => cambiarOv("texto1", v, g))));
    box.append(campo("Texto chico", textoInp(c.texto2, "Suma puntos y entra al top ·", (v, g) => cambiarOv("texto2", v, g))));
  }
  if (id === "meta") {
    sec("Texto");
    box.append(campo("Título (vacío = el de tu meta)", textoInp(c.titulo, "Meta de la comunidad", (v, g) => cambiarOv("titulo", v, g))));
  }
}
$("#ove-cerrar").onclick = () => {
  $("#ov-editor").hidden = true;
  $("#ove-marco").replaceChildren();
  ovActual = null;
};
$("#ove-copiar").onclick = () => ovActual && X.copiar(ovUrl(OV[ovActual])).then(() => toast("Enlace copiado. Pégalo en OBS → Fuente → Navegador."));
$("#ove-reset").onclick = async () => {
  if (!ovActual) return;
  const r = await X.overlayCfg(ovActual, null, true);
  if (r && E.overlays) E.overlays[ovActual] = r;
  difundirEstilo();
  abrirEditor(ovActual);
  toast("Diseño restablecido.");
};
$("#aj-overlays").onclick = () => irA("overlays");

// ---------- Estudio de overlays ----------
const TAM = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080] };
const EMOJIS = ["⭐", "🔥", "💜", "👑", "🎁", "🏆", "🎮", "🎯", "⚡", "💎", "🚀", "❤️", "😎", "🎉", "📢", "🔴", "✨", "🍀", "🐺", "🦄"];
const NOMBRE_TIPO = { overlay: "Overlay", texto: "Texto", imagen: "Imagen", icono: "Ícono" };
const ES = { lista: [], id: null, sel: null, hist: [], idx: -1, escala: 1, frameDe: null };
const nuevaId = () => Math.random().toString(36).slice(2, 10);
const esc = () => ES.lista.find((e) => e.id === ES.id) || null;
const capaSel = () => esc()?.capas.find((c) => c.id === ES.sel) || null;

function nombreCapa(c) {
  if (c.nombre) return c.nombre;
  if (c.tipo === "overlay") return OV[c.ov]?.t.replace(/^\S+\s/, "") || "Overlay";
  if (c.tipo === "texto") return (c.texto || "Texto").slice(0, 24);
  if (c.tipo === "icono") return `Ícono ${c.emoji || ""}`;
  return NOMBRE_TIPO[c.tipo];
}

let tGuardar = null;
let rafVivo = 0;
function enviar(final) {
  const e = esc();
  if (!e) return;
  $("#es-frame").contentWindow?.postMessage({ canal: "escena", escena: e }, "*");
  $("#es-sync").textContent = "● Guardando…";
  if (!final) {
    if (rafVivo) return;
    rafVivo = requestAnimationFrame(() => {
      rafVivo = 0;
      X.guardarEscena(esc(), false);
    });
    return;
  }
  clearTimeout(tGuardar);
  tGuardar = setTimeout(async () => {
    const r = await X.guardarEscena(esc(), true);
    const i = ES.lista.findIndex((x) => x.id === r.id);
    if (i >= 0) ES.lista[i] = { ...r, capas: ES.lista[i].capas };
    E.escenas = ES.lista;
    $("#es-sync").textContent = "● Guardado";
  }, 150);
}
function historial() {
  const e = esc();
  if (!e) return;
  const j = JSON.stringify(e);
  if (ES.hist[ES.idx] === j) return;
  ES.hist = ES.hist.slice(0, ES.idx + 1);
  ES.hist.push(j);
  if (ES.hist.length > 60) ES.hist.shift();
  ES.idx = ES.hist.length - 1;
}
function cambio() {
  historial();
  enviar(true);
  pintarEstudio();
}
function volverA(i) {
  if (i < 0 || i >= ES.hist.length) return;
  ES.idx = i;
  const e = JSON.parse(ES.hist[i]);
  ES.lista = ES.lista.map((x) => (x.id === e.id ? e : x));
  if (!e.capas.some((c) => c.id === ES.sel)) ES.sel = null;
  enviar(true);
  pintarEstudio();
}

function iniciarEstudio() {
  ES.lista = JSON.parse(JSON.stringify(E.escenas || []));
  if (!ES.lista.length) {
    const e = { id: nuevaId(), nombre: "Mi escena", formato: "9:16", capas: [] };
    e.capas.push({ id: nuevaId(), tipo: "overlay", ov: "codigo", x: 60, y: 80, w: 960, h: 170, opacidad: 100, visible: true });
    e.capas.push({ id: nuevaId(), tipo: "overlay", ov: "top_v", x: 40, y: 1260, w: 520, h: 600, opacidad: 100, visible: true });
    e.capas.push({ id: nuevaId(), tipo: "overlay", ov: "alertas", x: 140, y: 560, w: 800, h: 300, opacidad: 100, visible: true });
    ES.lista.push(e);
  }
  const guardada = localStorage.getItem("es-actual");
  ES.id = ES.lista.some((e) => e.id === guardada) ? guardada : ES.lista[0].id;
  ES.hist = [];
  ES.idx = -1;
  historial();
  enviar(true);
  pintarEstudio();
}

function pintarEstudio() {
  const e = esc();
  if (!e || !E.overlay) return;
  localStorage.setItem("es-actual", e.id);
  const sel = $("#es-sel");
  sel.replaceChildren();
  for (const x of ES.lista) {
    const o = el("option", "", `${x.nombre} · ${x.capas.length} capas`);
    o.value = x.id;
    sel.append(o);
  }
  sel.value = e.id;
  $$("#es-formato button").forEach((b) => b.classList.toggle("on", b.dataset.f === e.formato));
  $("#es-deshacer").disabled = ES.idx <= 0;
  $("#es-rehacer").disabled = ES.idx >= ES.hist.length - 1;
  const src = `${E.overlay}/overlay/escena?id=${encodeURIComponent(e.id)}&editor=1`;
  if (ES.frameDe !== src) {
    ES.frameDe = src;
    $("#es-frame").src = src;
    $("#es-frame").onload = () => {
      difundirEstilo();
      $("#es-frame").contentWindow?.postMessage({ canal: "escena", escena: esc() }, "*");
    };
  }
  medirLienzo();
  pintarCapas();
  pintarProps();
}

function medirLienzo() {
  const e = esc();
  if (!e) return;
  const [W, H] = TAM[e.formato];
  const lz = $("#es-lienzo");
  const s = Math.min((lz.clientWidth - 24) / W, (lz.clientHeight - 24) / H);
  ES.escala = s > 0 ? s : 0.2;
  const st = $("#es-escenario");
  st.style.width = `${W * ES.escala}px`;
  st.style.height = `${H * ES.escala}px`;
  pintarCajas();
}
new ResizeObserver(() => !$("#t-estudio").hidden && medirLienzo()).observe($("#es-lienzo"));

function pintarCajas() {
  const e = esc();
  const box = $("#es-cajas");
  box.replaceChildren();
  if (!e) return;
  const s = ES.escala;
  e.capas.forEach((c) => {
    if (c.visible === false) return;
    const d = el("div", "es-caja" + (c.id === ES.sel ? " sel" : "") + (c.bloqueado ? " bloq" : ""));
    d.dataset.id = c.id;
    d.style.left = `${c.x * s}px`;
    d.style.top = `${c.y * s}px`;
    d.style.width = `${c.w * s}px`;
    d.style.height = `${c.h * s}px`;
    d.append(el("span", "es-etq", nombreCapa(c)));
    if (c.id === ES.sel && !c.bloqueado) for (const k of ["nw", "ne", "sw", "se"]) {
      const h = el("i", `es-h ${k}`);
      h.dataset.h = k;
      d.append(h);
    }
    box.append(d);
  });
}

// Arrastrar y cambiar tamaño
let arr = null;
$("#es-cajas").addEventListener("pointerdown", (ev) => {
  const caja = ev.target.closest(".es-caja");
  if (!caja) {
    ES.sel = null;
    pintarEstudio();
    return;
  }
  const c = esc().capas.find((x) => x.id === caja.dataset.id);
  if (!c) return;
  if (ES.sel !== c.id) {
    ES.sel = c.id;
    pintarCapas();
    pintarProps();
    pintarCajas();
  }
  if (c.bloqueado) return;
  arr = { c, h: ev.target.dataset.h || null, x0: ev.clientX, y0: ev.clientY, o: { x: c.x, y: c.y, w: c.w, h: c.h }, movio: false, prop: c.w / c.h };
  $("#es-cajas").setPointerCapture(ev.pointerId);
  ev.preventDefault();
});
$("#es-cajas").addEventListener("pointermove", (ev) => {
  if (!arr) return;
  const e = esc();
  const [W, H] = TAM[e.formato];
  const s = ES.escala;
  const dx = (ev.clientX - arr.x0) / s;
  const dy = (ev.clientY - arr.y0) / s;
  if (Math.abs(dx) + Math.abs(dy) > 1) arr.movio = true;
  const c = arr.c;
  const o = arr.o;
  const iman = (v, puntos) => {
    for (const p of puntos) if (Math.abs(v - p) < 14 / Math.max(s, 0.2) * 0.5) return p;
    return v;
  };
  if (!arr.h) {
    let x = o.x + dx;
    let y = o.y + dy;
    const cx = iman(x + o.w / 2, [W / 2]);
    x = cx !== x + o.w / 2 ? cx - o.w / 2 : iman(x, [0, W - o.w]);
    const cy = iman(y + o.h / 2, [H / 2]);
    y = cy !== y + o.h / 2 ? cy - o.h / 2 : iman(y, [0, H - o.h]);
    c.x = Math.round(x);
    c.y = Math.round(y);
  } else {
    let { x, y, w, h } = o;
    if (arr.h.includes("e")) w = o.w + dx;
    if (arr.h.includes("s")) h = o.h + dy;
    if (arr.h.includes("w")) { w = o.w - dx; x = o.x + dx; }
    if (arr.h.includes("n")) { h = o.h - dy; y = o.y + dy; }
    const fija = !ev.shiftKey && c.tipo !== "texto"; // overlays, imágenes e íconos mantienen su forma (Shift = libre)
    if (fija) {
      if (Math.abs(dx) > Math.abs(dy)) { const nh = w / arr.prop; if (arr.h.includes("n")) y = o.y + o.h - nh; h = nh; }
      else { const nw = h * arr.prop; if (arr.h.includes("w")) x = o.x + o.w - nw; w = nw; }
    }
    c.w = Math.max(20, Math.round(w));
    c.h = Math.max(20, Math.round(h));
    c.x = Math.round(x);
    c.y = Math.round(y);
  }
  pintarCajas();
  enviar(false);
});
const soltar = () => {
  if (!arr) return;
  const movio = arr.movio;
  arr = null;
  if (movio) cambio();
};
$("#es-cajas").addEventListener("pointerup", soltar);
$("#es-cajas").addEventListener("pointercancel", soltar);

function pintarCapas() {
  const e = esc();
  const ul = $("#es-lista");
  ul.replaceChildren();
  $("#es-n").textContent = String(e.capas.length);
  if (!e.capas.length) ul.append(el("li", "vacio", "Usa «Agregar» para poner tu primer overlay."));
  [...e.capas].reverse().forEach((c) => {
    const li = el("li", c.id === ES.sel ? "sel" : "");
    const punto = el("span", `es-tipo t-${c.tipo}`, { overlay: "🎬", texto: "🔤", imagen: "🖼️", icono: "✨" }[c.tipo]);
    const nom = el("span", "es-nom", nombreCapa(c));
    const b = (txt, tit, fn, on, mv) => {
      const x = el("button", "es-mini" + (on ? " off" : "") + (mv ? " mv" : ""), txt);
      x.type = "button";
      x.title = tit;
      x.onclick = (ev) => {
        ev.stopPropagation();
        fn();
      };
      return x;
    };
    li.append(
      punto,
      nom,
      b("▲", "Subir", () => mover(c, 1), false, true),
      b("▼", "Bajar", () => mover(c, -1), false, true),
      b(c.visible === false ? "🙈" : "👁", c.visible === false ? "Mostrar" : "Ocultar", () => { c.visible = c.visible === false; cambio(); }, c.visible === false),
      b(c.bloqueado ? "🔒" : "🔓", c.bloqueado ? "Desbloquear" : "Bloquear", () => { c.bloqueado = !c.bloqueado; cambio(); }, c.bloqueado),
    );
    li.onclick = () => {
      ES.sel = c.id;
      pintarEstudio();
    };
    ul.append(li);
  });
}
function mover(c, d) {
  const capas = esc().capas;
  const i = capas.indexOf(c);
  const j = i + d;
  if (j < 0 || j >= capas.length) return;
  [capas[i], capas[j]] = [capas[j], capas[i]];
  cambio();
}

function pintarProps() {
  const box = $("#es-props");
  box.replaceChildren();
  const e = esc();
  const c = capaSel();
  const [W, H] = TAM[e.formato];
  if (!c) {
    box.append(el("p", "muted es-vacio", "Toca una capa en el lienzo o en la lista para editarla."));
    const inf = el("div", "es-info");
    inf.append(el("p", "chico", `Tamaño de la fuente en OBS: ${W} × ${H}`), el("p", "muted chico", "En OBS: Fuente → Navegador → pega el enlace de la escena y pon ese ancho y alto."));
    box.append(inf);
    return;
  }
  const num = (k, etq) => {
    const i = el("input");
    i.type = "number";
    i.value = c[k];
    i.onchange = () => { c[k] = Math.round(Number(i.value) || 0); cambio(); };
    return campo(etq, i, "mini");
  };
  const grid = el("div", "es-grid4");
  grid.append(num("x", "X"), num("y", "Y"), num("w", "Ancho"), num("h", "Alto"));
  box.append(campo("Nombre", textoInp(c.nombre || "", nombreCapa(c), (v, g) => { c.nombre = v; if (g) cambio(); })), grid);
  box.append(campo("Opacidad", rango(0, 100, 5, c.opacidad ?? 100, "%", (v, g) => { c.opacidad = v; g ? cambio() : enviar(false); })));

  if (c.tipo === "overlay") {
    box.append(campo("Overlay", selectorPares(OVS.map((o) => [o.id, o.t]), c.ov, (v) => { c.ov = v; c.nombre = ""; cambio(); })));
    const b = el("button", "btn mini", "🎨 Editar el diseño de este overlay");
    b.type = "button";
    b.onclick = () => abrirEditor(c.ov);
    box.append(b, el("p", "muted chico", "El diseño se aplica en todas tus escenas y en el enlace suelto del overlay."));
  }
  if (c.tipo === "texto") {
    const ta = el("textarea");
    ta.rows = 3;
    ta.maxLength = 300;
    ta.value = c.texto || "";
    ta.oninput = () => { c.texto = ta.value; enviar(false); pintarCajas(); };
    ta.onchange = () => cambio();
    box.append(campo("Texto", ta), el("p", "muted chico", "Puedes usar {comunidad}, {enlace} y {fans}: se llenan solos."));
    box.append(campo("Tamaño", rango(12, 300, 2, c.tam || 64, " px", (v, g) => { c.tam = v; g ? cambio() : enviar(false); })));
    box.append(campo("Color", colores(c.color || "#ffffff", (v, g) => { c.color = v; g ? cambio() : enviar(false); })));
    box.append(campo("Fuente", selector(FUENTES_UI, c.fuente || "Segoe UI", (v) => { c.fuente = v; cambio(); })));
    box.append(campo("Alinear", chips([["izq", "Izquierda"], ["centro", "Centro"], ["der", "Derecha"]], c.alinear || "centro", (v) => { c.alinear = v; cambio(); })));
    box.append(campo("Negrita", interruptor(c.negrita !== false, (v) => { c.negrita = v; cambio(); }), "linea"));
    box.append(campo("Sombra", interruptor(c.sombra !== false, (v) => { c.sombra = v; cambio(); }), "linea"));
    box.append(campo("Fondo de color", interruptor(!!c.fondo, (v) => { c.fondo = v; cambio(); }), "linea"));
    box.append(campo("Animación", animSel(c)));
  }
  if (c.tipo === "imagen") {
    const b = el("button", "btn mini sec", "Cambiar imagen");
    b.type = "button";
    b.onclick = async () => {
      const r = await X.elegirImagen().catch((err) => toast(errTxt(err)));
      if (!r) return;
      c.src = r.src;
      c.h = Math.round(c.w * (r.h / r.w));
      cambio();
    };
    box.append(b);
    box.append(campo("Esquinas", rango(0, 400, 2, c.radio || 0, " px", (v, g) => { c.radio = v; g ? cambio() : enviar(false); })));
    box.append(campo("Ajuste", chips([["contener", "Completa"], ["cubrir", "Rellenar"]], c.cubrir ? "cubrir" : "contener", (v) => { c.cubrir = v === "cubrir"; cambio(); })));
    box.append(campo("Animación", animSel(c)));
  }
  if (c.tipo === "icono") {
    const g = el("div", "es-emojis");
    for (const m of EMOJIS) {
      const b = el("button", m === c.emoji ? "on" : "", m);
      b.type = "button";
      b.onclick = () => { c.emoji = m; cambio(); };
      g.append(b);
    }
    box.append(campo("Ícono", g), campo("Animación", animSel(c)));
  }
  const acc = el("div", "es-acc");
  const a = (t, fn, cls = "sec") => {
    const b = el("button", `btn mini ${cls}`, t);
    b.type = "button";
    b.onclick = fn;
    acc.append(b);
  };
  a("Centrar", () => { c.x = Math.round((W - c.w) / 2); c.y = Math.round((H - c.h) / 2); cambio(); });
  a("Duplicar", duplicar);
  a("Al frente", () => { const cs = esc().capas; cs.splice(cs.indexOf(c), 1); cs.push(c); cambio(); });
  a("Borrar", borrarCapa, "peligro");
  box.append(acc);
}
function selectorPares(pares, valor, alCambiar) {
  const s = el("select");
  for (const [v, t] of pares) {
    const o = el("option", "", t);
    o.value = v;
    s.append(o);
  }
  s.value = valor;
  s.onchange = () => alCambiar(s.value);
  return s;
}
function animSel(c) {
  return selectorPares([["ninguna", "Sin animación"], ["latido", "Latido"], ["flotar", "Flotar"], ["girar", "Girar"], ["brillo", "Brillo"]], c.anim || "ninguna", (v) => { c.anim = v; cambio(); });
}
function duplicar() {
  const c = capaSel();
  if (!c) return;
  const n = { ...JSON.parse(JSON.stringify(c)), id: nuevaId(), x: c.x + 30, y: c.y + 30, nombre: c.nombre ? `${c.nombre} copia` : "" };
  esc().capas.push(n);
  ES.sel = n.id;
  cambio();
}
function borrarCapa() {
  const e = esc();
  if (!ES.sel) return;
  e.capas = e.capas.filter((c) => c.id !== ES.sel);
  ES.sel = null;
  cambio();
}

async function agregar(tipo, ov) {
  const e = esc();
  if (!e) return;
  if (e.capas.length >= 40) return toast("Máximo 40 capas por escena.");
  const [W, H] = TAM[e.formato];
  const c = { id: nuevaId(), tipo, opacidad: 100, visible: true };
  if (tipo === "overlay") {
    const o = OV[ov];
    const s = Math.min(1, (W * 0.9) / o.w);
    Object.assign(c, { ov, w: Math.round(o.w * s), h: Math.round(o.h * s) });
  } else if (tipo === "texto") {
    Object.assign(c, { texto: "{comunidad}", tam: Math.round(W * 0.06), w: Math.round(W * 0.8), h: Math.round(W * 0.12), color: "#ffffff" });
  } else if (tipo === "icono") {
    Object.assign(c, { emoji: "⭐", anim: "flotar", w: Math.round(W * 0.18), h: Math.round(W * 0.18) });
  } else if (tipo === "imagen") {
    const r = await X.elegirImagen().catch((err) => toast(errTxt(err)));
    if (!r) return;
    const w = Math.round(Math.min(W * 0.5, r.w));
    Object.assign(c, { src: r.src, w, h: Math.round(w * (r.h / r.w)) });
  }
  c.x = Math.round((W - c.w) / 2);
  c.y = Math.round((H - c.h) / 2);
  e.capas.push(c);
  ES.sel = c.id;
  cambio();
}

// Barra del estudio
const pop = $("#es-pop-ov");
for (const o of OVS) {
  const b = el("button", "", o.t);
  b.type = "button";
  b.onclick = () => {
    pop.hidden = true;
    agregar("overlay", o.id);
  };
  pop.append(b);
}
$("#es-add-ov").onclick = (ev) => {
  ev.stopPropagation();
  pop.hidden = !pop.hidden;
};
document.addEventListener("click", () => (pop.hidden = true));
$$("[data-add]").forEach((b) => (b.onclick = () => agregar(b.dataset.add)));
// Cada formato guarda su propio acomodo: cambiar 9:16 → 16:9 → 9:16 deja todo como estaba.
$$("#es-formato button").forEach((b) => (b.onclick = () => {
  const e = esc();
  if (!e || e.formato === b.dataset.f) return;
  const viejo = e.formato;
  const nuevo = b.dataset.f;
  e.por = e.por || {};
  e.por[viejo] = Object.fromEntries(e.capas.map((c) => [c.id, [c.x, c.y, c.w, c.h, c.tam || 0]]));
  const [W0, H0] = TAM[viejo];
  const [W1, H1] = TAM[nuevo];
  const guardado = e.por[nuevo] || {};
  for (const c of e.capas) {
    const g = guardado[c.id];
    if (g) {
      [c.x, c.y, c.w, c.h] = g;
      if (g[4]) c.tam = g[4];
      continue;
    }
    // Primera vez en este formato: mismo tamaño, misma posición relativa, sin salirse.
    const s = Math.min(1, W1 / c.w, H1 / c.h);
    c.w = Math.round(c.w * s);
    c.h = Math.round(c.h * s);
    if (c.tam) c.tam = Math.round(c.tam * s);
    const cx = ((c.x + c.w / 2) / W0) * W1;
    const cy = ((c.y + c.h / 2) / H0) * H1;
    c.x = Math.round(Math.max(0, Math.min(W1 - c.w, cx - c.w / 2)));
    c.y = Math.round(Math.max(0, Math.min(H1 - c.h, cy - c.h / 2)));
  }
  e.formato = nuevo;
  cambio();
}));
$("#es-sel").onchange = (ev) => {
  ES.id = ev.target.value;
  ES.sel = null;
  ES.hist = [];
  ES.idx = -1;
  historial();
  pintarEstudio();
};
$("#es-nueva").onclick = () => {
  const e = { id: nuevaId(), nombre: `Escena ${ES.lista.length + 1}`, formato: esc()?.formato || "9:16", capas: [] };
  ES.lista.push(e);
  ES.id = e.id;
  ES.sel = null;
  ES.hist = [];
  ES.idx = -1;
  cambio();
  toast("Escena nueva creada.");
};
$("#es-renombrar").onclick = () => {
  const e = esc();
  if (!e) return;
  const sel = $("#es-sel");
  const i = el("input", "es-renombre");
  i.value = e.nombre;
  i.maxLength = 40;
  sel.hidden = true;
  sel.after(i);
  i.focus();
  i.select();
  const fin = () => {
    if (i.value.trim()) e.nombre = i.value.trim();
    i.remove();
    sel.hidden = false;
    cambio();
  };
  i.onblur = fin;
  i.onkeydown = (k) => k.key === "Enter" && i.blur();
};
$("#es-borrar").onclick = async (ev) => {
  const b = ev.currentTarget;
  if (b.dataset.seguro !== "1") {
    b.dataset.seguro = "1";
    b.textContent = "¿Seguro? Toca otra vez";
    setTimeout(() => { b.dataset.seguro = ""; b.textContent = "Borrar"; }, 3500);
    return;
  }
  b.dataset.seguro = "";
  b.textContent = "Borrar";
  const id = ES.id;
  E.escenas = await X.borrarEscena(id);
  ES.lista = ES.lista.filter((e) => e.id !== id);
  if (!ES.lista.length) return iniciarEstudio();
  ES.id = ES.lista[0].id;
  ES.sel = null;
  ES.hist = [];
  ES.idx = -1;
  historial();
  pintarEstudio();
};
const urlEscena = () => `${E.overlay}/overlay/escena?id=${encodeURIComponent(ES.id)}`;
$("#es-copiar").onclick = () => {
  const [W, H] = TAM[esc().formato];
  X.copiar(urlEscena()).then(() => toast(`Enlace copiado. En OBS ponle ${W} × ${H}.`));
};
$("#es-ver").onclick = () => X.abrir(urlEscena());
$("#es-deshacer").onclick = () => volverA(ES.idx - 1);
$("#es-rehacer").onclick = () => volverA(ES.idx + 1);

document.addEventListener("keydown", (ev) => {
  if ($("#t-estudio").hidden || $("#v-app").hidden) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  const k = ev.key.toLowerCase();
  if ((ev.ctrlKey || ev.metaKey) && k === "z") { ev.preventDefault(); return volverA(ES.idx - 1); }
  if ((ev.ctrlKey || ev.metaKey) && k === "y") { ev.preventDefault(); return volverA(ES.idx + 1); }
  if ((ev.ctrlKey || ev.metaKey) && k === "d") { ev.preventDefault(); return duplicar(); }
  const c = capaSel();
  if (!c) return;
  if (k === "delete" || k === "backspace") { ev.preventDefault(); return borrarCapa(); }
  const paso = ev.shiftKey ? 10 : 1;
  const mov = { arrowleft: [-paso, 0], arrowright: [paso, 0], arrowup: [0, -paso], arrowdown: [0, paso] }[k];
  if (mov && !c.bloqueado) {
    ev.preventDefault();
    c.x += mov[0];
    c.y += mov[1];
    pintarCajas();
    enviar(false);
    clearTimeout(ES.tFlecha);
    ES.tFlecha = setTimeout(cambio, 400);
  }
});

// Abrir el estudio al entrar a su pestaña
$('nav button[data-tab="estudio"]').addEventListener("click", () => {
  if (!ES.id || !ES.lista.length) iniciarEstudio();
  else requestAnimationFrame(pintarEstudio);
});
