// Xyro Club para Windows — proceso principal.
import { app, BrowserWindow, ipcMain, shell, clipboard, safeStorage, net, Menu, dialog, nativeImage } from "electron";
import { randomBytes } from "node:crypto";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import updaterPkg from "electron-updater";
import { Config } from "./lib/config.mjs";
import { Api } from "./lib/api.mjs";
import { Motor } from "./lib/motor.mjs";
import { Mision } from "./lib/mision.mjs";
import { Moderador, limpiarMod, rellenar } from "./lib/moderar.mjs";
import { BotMod } from "./lib/botmod.mjs";
import { OverlayServer } from "./lib/overlay.mjs";
import { resumenHoy } from "./lib/hoy.mjs";
import { Cuenta, enlaceCorto, SLUG_RE, rpcJugador } from "./lib/cuenta.mjs";
import { Isla, JUEGOS } from "./lib/isla.mjs";
import { conLaPropia, limpiarAvisos } from "./lib/logros.mjs";
import { PERFIL, URL_PERFIL, normal, nuevoCodigo, perfilKick, perfilTwitch } from "./lib/perfiles.mjs";
import { TikTok } from "./conectores/tiktok.mjs";
import { Twitch } from "./conectores/twitch.mjs";
import { Kick } from "./conectores/kick.mjs";

const { autoUpdater } = updaterPkg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VERSION = app.getVersion();

// La app se llamó «Xyro Fans» hasta la 0.4.1. Sus datos (sesión, ajustes, overlays, medios)
// siguen en la carpeta vieja para que nadie pierda nada al pasar a Xyro Club.
app.setPath("userData", path.join(app.getPath("appData"), "Xyro Fans"));

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let config, api, overlay;
const motor = new Motor();
let datos = null; // última respuesta de /api/fans/app/yo
let actualizacion = null;
let panel = null; // comunidad, canales verificados, publicaciones, metas y miembros (fans_app_accion 'panel')

// Preferencias de la app (Ajustes)
const PREFS_BASE = { iniciarWindows: false, iniciarOculto: false };
const prefs = () => ({ ...PREFS_BASE, ...(config.get("prefs") || {}) });
// Bot de voz (lee el chat con las voces de Windows; nada sale de la PC)
const VOZ_BASE = {
  activo: false, chats: true, regalos: true, subs: true, follows: false, nombres: true,
  plataformas: ["tiktok", "twitch", "kick"], voz: "", volumen: 80, velocidad: 1, tono: 1,
  sinComandos: true, sinLinks: true, sinEmojis: true, maxLargo: 140, espera: 5, minRegalo: 1, bloq: "", ignorar: "",
};
const VOZ_RANGO = { volumen: [0, 100], velocidad: [0.5, 2], tono: [0.5, 2], maxLargo: [20, 300], espera: [0, 60], minRegalo: [1, 100000] };
function vozCfg() {
  return { ...VOZ_BASE, ...(config.get("voz") || {}) };
}
function limpiarVoz(c = {}) {
  const v = {};
  for (const [k, base] of Object.entries(VOZ_BASE)) {
    if (!(k in c)) continue;
    const x = c[k];
    if (typeof base === "boolean") v[k] = !!x;
    else if (typeof base === "number") {
      const [a, b] = VOZ_RANGO[k];
      const n = Number(x);
      if (Number.isFinite(n)) v[k] = Math.min(b, Math.max(a, n));
    } else if (Array.isArray(base)) v[k] = Array.isArray(x) ? x.filter((p) => ["tiktok", "twitch", "kick"].includes(p)) : base;
    else v[k] = String(x ?? "").slice(0, k === "voz" ? 200 : 500);
  }
  return v;
}

// Diseño de cada overlay (se edita en «Overlays OBS») y escenas del Estudio.
const OV_IDS = ["top_v", "top_h", "alertas", "codigo", "meta"];
const OV_BASE = { acento: "#a855f7", acento2: "#ec4899", estilo: "cristal", fuente: "Segoe UI", escala: 100, radio: 22, opacidad: 90, animacion: "suave" };
const OV_EXTRA = {
  top_v: { periodo: "hoy", tipo: "activos", max: 5, titulo: "", pie: true },
  top_h: { periodo: "hoy", tipo: "activos", max: 4, titulo: "", pie: false },
  alertas: { sonido: true, volumen: 60, duracion: 6, alertaChat: true },
  codigo: { texto1: "", texto2: "" },
  meta: { titulo: "" },
};
const OV_OPC = {
  estilo: ["cristal", "solido", "neon", "degradado", "minimo"],
  animacion: ["suave", "rebote", "deslizar", "ninguna"],
  fuente: ["Segoe UI", "Bahnschrift", "Arial Black", "Trebuchet MS", "Impact", "Consolas", "Georgia"],
  periodo: ["hoy", "siempre"],
  tipo: ["activos", "vistas", "apoyos"],
};
const OV_RANGO = { escala: [40, 200], radio: [0, 48], opacidad: [0, 100], max: [1, 10], volumen: [0, 100], duracion: [3, 15] };
function overlaysCfg() {
  const g = config.get("overlays") || {};
  const viejo = config.get("prefs") || {};
  return Object.fromEntries(
    OV_IDS.map((id) => {
      const base = { ...OV_BASE, ...OV_EXTRA[id] };
      if (viejo.acento) base.acento = viejo.acento;
      if (id === "alertas") for (const k of ["sonido", "volumen", "duracion", "alertaChat"]) if (k in viejo) base[k] = viejo[k];
      return [id, { ...base, ...(g[id] || {}) }];
    }),
  );
}
function limpiarOv(id, cambios) {
  const base = { ...OV_BASE, ...OV_EXTRA[id] };
  const out = {};
  for (const [k, v] of Object.entries(cambios || {})) {
    if (!(k in base)) continue;
    if (typeof base[k] === "boolean") out[k] = !!v;
    else if (k === "acento" || k === "acento2") {
      if (/^#[0-9a-f]{6}$/i.test(v)) out[k] = String(v).toLowerCase();
    } else if (OV_OPC[k]) {
      if (OV_OPC[k].includes(v)) out[k] = v;
    } else if (OV_RANGO[k]) out[k] = Math.max(OV_RANGO[k][0], Math.min(OV_RANGO[k][1], Math.round(Number(v) || 0)));
    else if (typeof base[k] === "string") out[k] = String(v ?? "").slice(0, 80);
  }
  return out;
}
const escenas = () => config.get("escenas") || [];

// Alertas por evento (pestaña «Alertas»): estilo, tamaño, sonido propio y voz de cada una.
const AL_EV = ["follow", "gift", "sub", "union", "fan", "mvp", "logro", "carta"];
const AL_ESTILOS = ["personaje", "busto", "moneda", "portal", "corazon", "orbita", "pildora", "sorpresa"];
const AL_TAM = ["normal", "compacta", "sorpresa"];
const AL_MSG = {
  follow: "{nombre} te empezó a seguir",
  gift: "{nombre} envió {regalo}. ¡Gracias!",
  sub: "{nombre} se suscribió. ¡Gracias!",
  union: "{nombre} se unió a tu comunidad",
  fan: "{nombre} dice: {mensaje}",
  mvp: "¡{nombre} llegó al live! Es MVP de Xyro Club.",
  logro: "{nombre} {logro}",
  carta: "{nombre} sacó la carta {carta}. ¡Es {rareza}!",
};
const AL_BASE = (ev) => ({
  on: ev !== "fan",
  estilo: { follow: "personaje", gift: "moneda", sub: "portal", union: "orbita", fan: "pildora", mvp: "portal", logro: "personaje", carta: "carta" }[ev],
  tam: ev === "fan" ? "compacta" : "normal",
  volumen: 80,
  sonido: "",
  sonidoNombre: "",
  voz: ev === "gift" || ev === "sub" || ev === "mvp" || ev === "logro" || ev === "carta",
  msg: AL_MSG[ev],
  min: 1,
});
function alertasEv() {
  const g = config.get("alertasEv") || {};
  const viejo = (config.get("overlays") || {}).alertas || {};
  return Object.fromEntries(
    AL_EV.map((ev) => {
      const b = AL_BASE(ev);
      if (ev === "fan" && viejo.alertaChat === true) b.on = true;
      if (typeof viejo.volumen === "number") b.volumen = viejo.volumen;
      if (viejo.sonido === false) b.volumen = 0;
      return [ev, { ...b, ...(g[ev] || {}) }];
    }),
  );
}
function limpiarAlerta(ev, c = {}) {
  const b = AL_BASE(ev);
  const o = {};
  if ("on" in c) o.on = !!c.on;
  if ("voz" in c) o.voz = !!c.voz;
  if (AL_ESTILOS.includes(c.estilo)) o.estilo = c.estilo;
  if (AL_TAM.includes(c.tam)) o.tam = c.tam;
  if ("volumen" in c) o.volumen = Math.max(0, Math.min(100, Math.round(Number(c.volumen) || 0)));
  if ("min" in c) o.min = Math.max(1, Math.min(100000, Math.round(Number(c.min) || 1)));
  if ("sonido" in c) o.sonido = /^\/medios\/[a-z0-9_-]+\.(mp3|wav|ogg)$/i.test(c.sonido || "") ? c.sonido : "";
  if ("sonidoNombre" in c) o.sonidoNombre = String(c.sonidoNombre || "").slice(0, 80);
  if ("msg" in c) o.msg = String(c.msg ?? "").slice(0, 160) || b.msg;
  return o;
}
const estiloOverlay = () => ({ overlays: overlaysCfg(), escenas: escenas(), alertas: alertasEv() });

const TIPOS_CAPA = ["overlay", "texto", "imagen", "icono"];
function limpiarEscena(e) {
  const num = (v, a, b, d = 0) => Math.max(a, Math.min(b, Math.round(Number(v) || d)));
  const txt = (v, n) => String(v ?? "").slice(0, n);
  const formato = ["9:16", "16:9", "1:1"].includes(e?.formato) ? e.formato : "9:16";
  const capas = (Array.isArray(e?.capas) ? e.capas : []).slice(0, 40).filter((c) => TIPOS_CAPA.includes(c?.tipo)).map((c) => ({
    id: txt(c.id, 24).replace(/[^a-z0-9_-]/gi, "") || randomBytes(6).toString("hex"),
    tipo: c.tipo,
    nombre: txt(c.nombre, 40),
    x: num(c.x, -4000, 4000), y: num(c.y, -4000, 4000), w: num(c.w, 10, 4000, 100), h: num(c.h, 10, 4000, 100),
    visible: c.visible !== false, bloqueado: !!c.bloqueado, opacidad: num(c.opacidad, 0, 100, 100),
    ov: OV_IDS.includes(c.ov) ? c.ov : undefined,
    texto: c.tipo === "texto" ? txt(c.texto, 300) : undefined,
    tam: c.tipo === "texto" ? num(c.tam, 8, 400, 64) : undefined,
    color: /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : undefined,
    fuente: OV_OPC.fuente.includes(c.fuente) ? c.fuente : undefined,
    negrita: c.negrita === false ? false : undefined,
    alinear: ["izq", "centro", "der"].includes(c.alinear) ? c.alinear : undefined,
    sombra: c.sombra === false ? false : undefined,
    fondo: c.fondo ? true : undefined,
    anim: ["ninguna", "latido", "flotar", "girar", "brillo"].includes(c.anim) ? c.anim : undefined,
    src: /^\/medios\/[a-z0-9_-]+\.(png|jpe?g|webp|gif)$/i.test(c.src || "") ? c.src : undefined,
    radio: c.tipo === "imagen" ? num(c.radio, 0, 400) : undefined,
    cubrir: c.cubrir ? true : undefined,
    emoji: c.tipo === "icono" ? txt(c.emoji, 8) : undefined,
  }));
  // Acomodo guardado de cada formato: { "16:9": { idCapa: [x, y, w, h, tam] } }
  const por = {};
  for (const f of ["9:16", "16:9", "1:1"]) {
    const m = e?.por?.[f];
    if (!m || typeof m !== "object") continue;
    por[f] = {};
    for (const c of capas) if (Array.isArray(m[c.id])) por[f][c.id] = m[c.id].slice(0, 5).map((v) => num(v, -4000, 4000));
  }
  return { id: txt(e?.id, 24).replace(/[^a-z0-9_-]/gi, "") || randomBytes(6).toString("hex"), nombre: txt(e?.nombre, 40) || "Escena", formato, capas, por };
}

const enviarUI = (canal, payload) => {
  if (win && !win.isDestroyed()) win.webContents.send(canal, payload);
};

// ---------- Juegos: Xyro Royal y Expedición Xyro ----------
// Van en la carpeta local, no en la de datos: pesan y no deben viajar con el perfil de Windows.
const crearJuego = (id, args) =>
  new Isla({
    juego: JUEGOS[id],
    dir: path.join(process.env.LOCALAPPDATA || app.getPath("userData"), JUEGOS[id].carpeta),
    base: (!app.isPackaged && process.env.XYRO_ISLA_URL) || JUEGOS[id].base,
    fetch: (url, o) => net.fetch(url, o),
    avisar: (s) => {
      enviarUI("isla", { ...s, juego: id });
      mirarSala(id, s);
    },
    args,
    pase: async () => ({ XYRO_JUGADOR: await paseJugador() }),
  });
const juegos = {
  // Royal escucha los regalos del live en este puerto (solo dentro de esta PC)
  royal: crearJuego("royal", () => (overlay?.puerto ? ["-xyro", String(overlay.puerto)] : [])),
  expedicion: crearJuego("expedicion", () => []),
};

// ---------- Cuenta del jugador ----------
// Para jugar hace falta cuenta, con o sin comunidad. El pase (xj_...) solo sirve para el juego y va cifrado en esta PC.
const equipoPc = () => `${os.hostname()}`.slice(0, 60);
const jugador = () => {
  const j = config.getSecreto("jugador");
  return j?.token ? j : null;
};
function guardarJugador(r) {
  const foto = /^https:\/\//.test(r.foto || "") ? r.foto : null;
  config.setSecreto("jugador", { token: r.token, nombre: String(r.nombre || "Jugador").slice(0, 30), foto });
}
async function salirJugador() {
  const j = jugador();
  config.setSecreto("jugador", null);
  if (j) await rpcJugador("fans_jugador_salir", { p_token: j.token }).catch(() => {});
}
async function paseJugador() {
  const sinRed = () => new Error("No hay conexión con Xyro Club. Revisa tu internet y prueba otra vez.");
  const j = jugador();
  if (j) {
    const e = await rpcJugador("fans_royal", { p_token: j.token, p_accion: "leer" }).catch(() => {
      throw sinRed();
    });
    if (e?.ok) return j.token;
    config.setSecreto("jugador", null); // se cerró desde otra PC
  }
  // El creador ya vinculado juega con su propia cuenta, sin entrar otra vez
  if (config.token) {
    const r = await rpcJugador("fans_jugador_desde_app", { p_token: config.token, p_equipo: equipoPc() }).catch(() => {
      throw sinRed();
    });
    if (r?.token) return guardarJugador(r), r.token;
  }
  if (j) enviarUI("estado", estadoApp());
  throw new Error("Entra con tu cuenta de Xyro Club para jugar.");
}

// ---------- Leer webs públicas (perfiles, estado del live) ----------
// Primero con la red de Electron; si Cloudflare pide navegador real, con una ventana oculta.
async function leerWeb(url, { method = "GET", headers = {}, body, json = false, navegador = false } = {}) {
  const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
  try {
    const r = await net.fetch(url, { method, body, headers: { "user-agent": UA, accept: json ? "application/json" : "text/html,*/*", ...headers } });
    if (r.ok) {
      const txt = await r.text();
      if (!json) return txt;
      return JSON.parse(txt);
    }
    if (!navegador) throw new Error(`HTTP ${r.status}`);
  } catch (e) {
    if (!navegador) throw e;
  }
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, javascript: true } });
  try {
    await w.loadURL(url, { userAgent: UA });
    for (let i = 0; i < 12; i++) {
      const txt = await w.webContents.executeJavaScript(json ? "document.body ? document.body.innerText : ''" : "document.documentElement.outerHTML");
      if (!json && txt.length > 2000) return txt;
      if (json) {
        try {
          return JSON.parse(txt);
        } catch {
          /* aún cargando */
        }
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error("La página no respondió");
  } finally {
    w.destroy();
  }
}

async function buscarCanalKick(slug) {
  const p = await perfilKick(leerWeb, slug);
  if (!p.existe) throw new Error("No encontré ese canal de Kick");
  return p;
}

// Kick da la clave vigente de su chat (Pusher) en este endpoint público.
async function pedirPusherKick() {
  const j = await leerWeb("https://web.kick.com/api/v1/realtime/connection", {
    method: "POST",
    json: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ accepted_providers: ["pusher"] }),
  });
  const d = j?.data || j || {};
  const key = d.app_key || d.pusher?.app_key;
  const cluster = d.cluster || d.pusher?.cluster;
  return key && cluster ? { key, cluster } : null;
}

const liveTwitch = async (canal) => (await perfilTwitch(leerWeb, canal)).live;

// ---------- Bot de moderación ----------
const moderador = new Moderador({});
const bot = new BotMod({
  servidor: () => config.servidor,
  guardar: (p, c) => {
    const t = config.getSecreto("botCuentas") || {};
    if (c) t[p] = c;
    else delete t[p];
    config.setSecreto("botCuentas", Object.keys(t).length ? t : null);
    enviarUI("bot", estadoBot());
  },
});
let botPendiente = null; // { estado, p, vence }
const registroMod = [];
const NOMBRE_REGLA = { enlaces: "enlace", palabras: "palabra prohibida", spam: "spam", mayus: "mayúsculas", emojis: "muchos emojis", largo: "mensaje muy largo", bloqueados: "usuario bloqueado" };
const estadoBot = () => ({ cuentas: bot.estado(), cfg: moderador.cfg, registro: registroMod.slice(0, 60) });
function anotarMod(r) {
  registroMod.unshift({ ...r, en: Date.now() });
  registroMod.length = Math.min(registroMod.length, 200);
}
const enlaceComunidad = () => {
  const c = datos?.comunidad || config.get("comunidad"); // «datos» trae el enlace nuevo si lo cambió en la web
  return c?.slug ? enlaceCorto(c.slug) : "";
};
function moderar(e) {
  const r = moderador.revisar(e);
  const p = e.plataforma;
  if (!r) {
    const resp = moderador.cfg.activo ? moderador.comando(e) : null;
    if (resp && bot.puede(p)) {
      bot.decir(p, rellenar(resp, { usuario: e.nombre || e.usuario, enlace: enlaceComunidad(), comunidad: config.get("comunidad")?.nombre }), e.canalId).catch((err) => anotarMod({ p, usuario: e.usuario, regla: "comando", accion: "error", detalle: err.message }));
    }
    return null;
  }
  // En TikTok (o sin bot conectado) solo se oculta en Xyro
  const accion = r.accion !== "ocultar" && bot.puede(p) ? r.accion : "ocultar";
  const fila = { p, usuario: e.nombre || e.usuario, texto: String(e.texto || "").slice(0, 140), regla: r.regla, accion, seg: r.seg };
  anotarMod(fila);
  if (accion !== "ocultar") {
    const motivo = `Xyro Club: ${NOMBRE_REGLA[r.regla] || r.regla}`;
    (async () => {
      try {
        if (accion === "borrar") await bot.borrar(p, e);
        else await bot.silenciar(p, e, r.seg, motivo);
        if (r.aviso) await bot.decir(p, rellenar(r.aviso, { usuario: e.nombre || e.usuario, enlace: enlaceComunidad() }), e.canalId);
      } catch (err) {
        fila.error = String(err.message || err).slice(0, 120);
      }
      enviarUI("bot", estadoBot());
    })();
  } else enviarUI("bot", estadoBot());
  return { regla: r.regla, accion };
}
// «Iniciar sesión con TikTok/Twitch/Kick» para conectar el LIVE: la cuenta queda verificada sin código en la bio.
let canalPendiente = null;
async function alVolverCanal(d) {
  if (!canalPendiente || d.s !== canalPendiente.estado || Date.now() > canalPendiente.vence) return false;
  const p = canalPendiente.p;
  canalPendiente = null;
  if (d.error || d.p !== p || !d.u) {
    enviarUI("aviso", d.error === "cancelado" ? "Cancelaste el inicio de sesión." : `No se pudo iniciar sesión con ${NOMBRE_PLAT[p]}. Inténtalo otra vez.`);
    return true;
  }
  const u = normal(d.u);
  try {
    const r = await api.canal(p, u);
    if (r.estado === "ocupado") {
      enviarUI("aviso", `Tu cuenta de ${NOMBRE_PLAT[p]} ya está conectada en otra comunidad.`);
      return true;
    }
  } catch {
    enviarUI("aviso", "No pude guardar tu cuenta. Revisa tu internet e inténtalo otra vez.");
    return true;
  }
  config.set("canales", { ...config.get("canales", {}), [p]: u });
  config.set("verificados", { ...verificados(), [p]: u });
  const oficiales = config.get("canalesOficiales", {});
  config.set("canalesOficiales", { ...oficiales, [p]: u });
  const pend = config.get("codigosVerif", {});
  delete pend[p];
  config.set("codigosVerif", pend);
  await conectores[p].conectar(u).catch(() => {});
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
  enviarUI("estado", estadoApp());
  enviarUI("aviso", `✓ ${NOMBRE_PLAT[p]} conectado como ${p === "tiktok" ? "@" : ""}${u}.`);
  return true;
}

function alVolverBot(d) {
  if (!botPendiente || d.s !== botPendiente.estado || Date.now() > botPendiente.vence) return false;
  const p = botPendiente.p;
  botPendiente = null;
  if (d.error || d.p !== p || !d.at) {
    enviarUI("aviso", d.error === "cancelado" ? "Cancelaste la conexión del bot." : "No se pudo conectar el bot. Inténtalo otra vez.");
    return true;
  }
  bot.conectar(p, { at: d.at, rt: d.rt, exp: d.exp, id: d.id, usuario: d.u });
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
  enviarUI("aviso", `🛡 Bot conectado en ${p === "twitch" ? "Twitch" : "Kick"} como ${d.u}.`);
  return true;
}

// ---------- Conectores ----------
const conectores = { tiktok: new TikTok(), twitch: new Twitch(liveTwitch), kick: new Kick(buscarCanalKick, pedirPusherKick) };
for (const c of Object.values(conectores)) {
  c.on("estado", (e) => enviarUI("conector", e));
  c.on("evento", (e) => {
    if (e.tipo === "chat") {
      const m = moderar(e);
      if (m) {
        enviarUI("feed", { ...e, en: Date.now(), moderado: m });
        return; // no suma puntos, no sale en overlays ni se lee
      }
    }
    motor.entrada(e);
    mision.entrada(e);
    enviarUI("feed", { ...e, en: Date.now() });
    if (e.tipo === "gift" || e.tipo === "sub" || e.tipo === "follow") overlay?.publicar("evento", e);
    // Chat para los overlays de los packs (solo lo que el overlay muestra)
    if (e.tipo === "chat" && e.texto) overlay?.publicar("chat", { plataforma: e.plataforma, usuario: e.usuario, nombre: e.nombre, texto: String(e.texto).slice(0, 300) });
  });
}
const EN_VIVO = (c) => c.ultimoEstado?.estado === "conectado" && c.live;
const algunoEnVivo = () => Object.values(conectores).some(EN_VIVO);

// ---------- Envío de eventos al servidor ----------
let enviando = false;
async function vaciarCola() {
  if (enviando || !config.token) return;
  const lote = motor.tomar(200);
  if (!lote.length) return;
  enviando = true;
  try {
    const r = await api.eventos(lote);
    const hechos = motor.respuesta(lote, r.resultados);
    for (const h of hechos) {
      if (h.saludo) overlay.publicar("mvp", { nombre: h.fan.alias });
      if (h.puntos > 0 || h.codigo) {
        enviarUI("puntos", h);
        overlay.publicar("puntos", h);
      }
    }
    enviarUI("contadores", { ...motor.contadores, cola: motor.cola.length });
  } catch (e) {
    if (e.status === 401) {
      enviarUI("aviso", "Esta PC ya no está vinculada. Vuelve a entrar con Google.");
      config.token = null;
      enviarUI("estado", estadoApp());
    } else motor.devolver(lote);
  } finally {
    enviando = false;
  }
}

// ---------- Cartas Vault ----------
// Las cartas se guardan en la web; aquí se guardan sus imágenes para la alerta del live.
const vaultImg = new Map(); // carta_id -> imagen (data URL)
let vaultDesde = null; // hora del servidor de la última revisión
let vaultHay = false; // hay cartas y sobres abiertos: vale la pena revisar
async function vaultListar() {
  const r = await api.vault("listar");
  vaultImg.clear();
  for (const k of r.cartas || []) if (k.imagen) vaultImg.set(k.id, k.imagen);
  vaultHay = !!r.cfg?.activo && (r.cartas || []).some((k) => k.activa);
  return r;
}
async function revisarVault() {
  if (!config.token || !vaultHay) return;
  try {
    const r = await api.vault("recientes", vaultDesde ? { desde: vaultDesde } : {});
    const primera = !vaultDesde;
    vaultDesde = r.ahora || vaultDesde;
    if (primera) return; // al abrir la app no repite lo de antes
    for (const v of r.sacadas || []) {
      if (!vaultImg.has(v.carta_id)) await vaultListar().catch(() => {});
      const a = { ...v, imagen: vaultImg.get(v.carta_id) || "" };
      overlay.publicar("carta", a);
      enviarUI("carta", a);
      vaultDesde = v.creado_en > vaultDesde ? v.creado_en : vaultDesde;
    }
  } catch {
    /* sin internet: se reintenta */
  }
}

// ---------- «Está en vivo» y «sala abierta» en la página de la comunidad ----------
// La página lo muestra sola. Si la app se cierra o se va internet, el servidor lo quita: 10 min el live, 40 la sala.
let ahoraVivo = null; // lo último que se avisó
let ahoraSala = "";
let salaDesde = 0;
let ahoraEn = 0;
let ahoraPausa = 0;
async function avisarAhora(cambio = {}) {
  if (!config.token) return void ((ahoraVivo = null), (ahoraSala = ""));
  const vivo = Object.entries(conectores).find(([, c]) => EN_VIVO(c))?.[0] || "";
  if ("sala" in cambio) (ahoraSala = cambio.sala), (salaDesde = Date.now());
  else if (ahoraSala && !royalAbierto && Date.now() - salaDesde > 40 * 60_000) (ahoraSala = ""), enviarUI("sala", "");
  const toca = "sala" in cambio || vivo !== (ahoraVivo ?? "") || ((vivo || (ahoraSala && royalAbierto)) && Date.now() - ahoraEn > 4 * 60_000);
  if (!toca || Date.now() < ahoraPausa) return;
  const datos = { ...cambio };
  if (vivo || ahoraVivo) datos.vivo = vivo;
  if (ahoraSala && royalAbierto) datos.sala = ahoraSala; // con el juego abierto se renueva; si no, vence sola
  try {
    const r = await rpcJugador("fans_app_ahora", { p_token: config.token, p_datos: datos });
    if (r?.ok === false) throw new Error(r.motivo || "No se pudo.");
    ahoraVivo = vivo;
    ahoraEn = Date.now();
  } catch (e) {
    ahoraPausa = "sala" in cambio ? 0 : Date.now() + (e.status === 404 ? 10 * 60_000 : 30_000);
    if ("sala" in cambio) {
      if (cambio.sala) ahoraSala = "";
      throw e.status ? new Error("No se pudo abrir en tu página. Prueba otra vez.") : e;
    }
  }
}
// Al cerrar el juego se cierra la sala: ya no hay a dónde entrar.
let royalAbierto = false;
function mirarSala(id, s) {
  if (id !== "royal") return;
  if (royalAbierto && !s.jugando && ahoraSala) cerrarSala().catch(() => {});
  royalAbierto = !!s.jugando;
}
async function cerrarSala() {
  await avisarAhora({ sala: "" });
  enviarUI("sala", "");
}

// ---------- Lo que logran los fans jugando ----------
// El juego lo manda al servidor; aquí se lee solo mientras el creador está en vivo.
let logroDesde = null; // hora del servidor de la última revisión
let logroPausa = 0;
async function revisarLogros() {
  if (!config.token || !algunoEnVivo()) return void (logroDesde = null);
  if (Date.now() < logroPausa) return;
  try {
    const r = await rpcJugador("fans_juego_avisos", { p_token: config.token, p_desde: logroDesde });
    const primera = !logroDesde;
    logroDesde = r?.ahora || logroDesde;
    if (primera) return; // al empezar el live no repite lo de antes
    for (const v of limpiarAvisos(r?.avisos)) {
      overlay.publicar("logro", v);
      enviarUI("logro", v);
    }
  } catch (e) {
    if (e.status === 404) logroPausa = Date.now() + 10 * 60_000; // el servidor aún no lo tiene
  }
}

// ---------- Premios, votaciones y guía de inicio ----------
let juego = null; // { premios, pedidos, votaciones, entregados }
let pedidosVistos = null; // ids ya avisados
async function refrescarJuego() {
  if (!config.token) return null;
  try {
    juego = await api.juego("listar");
    const ids = (juego.pedidos || []).map((p) => p.id);
    if (pedidosVistos) {
      const n = juego.pedidos.filter((p) => !pedidosVistos.has(p.id));
      if (n.length) enviarUI("aviso", n.length === 1 ? `🎁 ${n[0].alias} pidió «${n[0].titulo}»` : `🎁 ${n.length} fans pidieron premios`);
    }
    pedidosVistos = new Set(ids);
    enviarUI("juego", juego);
  } catch {
    /* sin internet: queda el anterior */
  }
  return juego;
}
const GUIA_BASE = { obs: false, enlace: false, oculta: false };
const guia = () => ({ ...GUIA_BASE, ...(config.get("guia") || {}) });
function guiaSet(k, v) {
  if (!(k in GUIA_BASE)) return;
  if (guia()[k] === !!v) return;
  config.set("guia", { ...guia(), [k]: !!v });
  enviarUI("guia", guia());
}

// Nivel de la comunidad (boosts). Cambia poco: se mira cada 5 minutos.
let nivel = null;
let nivelEn = 0;
async function refrescarNivel() {
  const slug = (datos?.comunidad || config.get("comunidad"))?.slug;
  if (!config.token || !slug || (nivel && Date.now() - nivelEn < 295_000)) return;
  nivelEn = Date.now();
  nivel = await api.nivel(slug).catch(() => nivel);
  enviarUI("nivel", nivel);
}

async function refrescarPanel() {
  if (!config.token) return null;
  try {
    panel = await api.accion("panel");
    overlay.publicar("panel", { metas: panel.metas || [] });
    enviarUI("panel", panel);
  } catch {
    /* sin internet: queda el anterior */
  }
  return panel;
}

// ---------- El personaje de la comunidad ----------
let mascota = null; // de aquí sale su nombre
let personaje = null; // lo que lleva puesto: { piel, ojos, puesto }
let personajeEn = 0;
let mascotaEn = 0;
function publicarDatos() {
  overlay.setDatos({ ...datos, metas: panel?.metas || [], servidor: config.servidor, enlace: enlaceComunidad(), mascota, personaje, misiones });
}

// ---------- Misiones de comunidad ----------
const mision = new Mision();
let misiones = null; // { misiones, fragmentos, impulsos, … } de la base
let misionEn = 0;
let misionOcupada = false;
function ponerMisiones(r) {
  misiones = { ...r, sinCuenta: mision.sinCuenta.size };
  delete misiones.resultados;
  mision.poner(r.misiones);
  misionEn = Date.now();
  overlay.datos = { ...overlay.datos, misiones };
  overlay.publicar("mision", { estado: misiones });
  enviarUI("mision", misiones);
}
// Cada 6 s manda lo juntado; si no hay nada, mira cada minuto cómo va.
async function vaciarMision() {
  if (misionOcupada || !config.token) return;
  const lote = mision.tomar();
  if (!lote.length && Date.now() - misionEn < 60_000) return;
  misionOcupada = true;
  try {
    const r = await api.mision(lote.length ? "aportar" : "leer", lote.length ? { aportes: lote } : {});
    if (config.token) {
      mision.respuesta(lote, r.resultados);
      ponerMisiones(r);
      for (const n of r.nuevas || []) enviarUI("aviso", `🎉 ¡Misión cumplida! Tu comunidad ganó ${n.fragmentos} ${n.fragmentos === 1 ? "fragmento" : "fragmentos"}.`);
    }
  } catch (e) {
    misionEn = Date.now() - 45_000; // sin internet: reintenta en unos 15 s
    if (e.status !== 401) mision.devolver(lote);
  } finally {
    misionOcupada = false;
  }
}
// Quién está viendo: los que hicieron algo en los últimos 5 min y, en Twitch, los que siguen en el chat.
function presentesMision() {
  const vivo = (p) => conectores[p].ultimoEstado?.estado === "conectado" && conectores[p].live;
  const lista = [...motor.activos.keys()].filter((k) => vivo(k.split(":")[0]));
  if (vivo("twitch")) for (const u of conectores.twitch.presentes) lista.push(`twitch:${u}`);
  return lista;
}
async function refrescarMascota() {
  if (!config.token || Date.now() - mascotaEn < 55_000) return;
  mascotaEn = Date.now();
  try {
    const r = await api.xyrito("leer");
    if (!r.mascota) return;
    mascota = r.mascota;
    enviarUI("mascota", mascota);
  } catch {
    /* sin internet: queda el anterior */
  }
}

// Un moderador puede vestirlo desde la web: se vuelve a mirar cada 5 minutos.
async function refrescarPersonaje() {
  if (!config.token || Date.now() - personajeEn < 295_000) return;
  personajeEn = Date.now();
  try {
    const r = await api.personaje("leer");
    if (r.look) personaje = r.look;
  } catch {
    /* sin internet: queda el anterior */
  }
}

async function refrescarDatos() {
  if (!config.token) return null;
  try {
    [datos] = await Promise.all([api.yo(), refrescarMascota(), refrescarPersonaje(), refrescarNivel()]);
    publicarDatos();
    enviarUI("datos", datos);
  } catch (e) {
    if (e.status === 401) {
      config.token = null;
      enviarUI("estado", estadoApp());
    }
  }
  return datos;
}

function estadoApp() {
  return {
    version: VERSION,
    vinculado: !!config.token,
    jugador: jugador() && { nombre: jugador().nombre, foto: jugador().foto },
    cuenta: datosCuenta(),
    enlace: enlaceComunidad(),
    nivel,
    comunidad: config.get("comunidad"),
    servidor: config.servidor,
    canales: config.get("canales", {}),
    verificados: verificados(),
    oficiales: config.get("canalesOficiales", {}),
    autoConectar: config.get("autoConectar", true),
    prefs: prefs(),
    voz: vozCfg(),
    overlays: overlaysCfg(),
    alertas: alertasEv(),
    bot: estadoBot(),
    escenas: escenas(),
    panel,
    juego,
    guia: guia(),
    mascota,
    misiones,
    overlay: overlay?.puerto ? `http://127.0.0.1:${overlay.puerto}` : null,
    conectores: Object.fromEntries(Object.entries(conectores).map(([k, c]) => [k, c.ultimoEstado ?? { estado: "apagado" }])),
    contadores: { ...motor.contadores, cola: motor.cola.length },
    actualizacion,
    datos,
  };
}

// ---------- Entrar con Google (en el navegador) y crear la comunidad ----------
let loginPendiente = null; // { estado, vence }
let cuenta = null; // Cuenta con el token de acceso (dura 1 hora; sirve para crear la comunidad)
const datosCuenta = () => {
  if (!cuenta?.valida) return null;
  const { nombre, foto } = cuenta.info;
  return { nombre, foto: /^https:\/\//.test(foto) && foto.length <= 500 ? foto : null };
};
let fotoPendiente = null; // Buffer JPEG elegido por el creador

// Borra todo lo de la comunidad anterior (canales, verificados, actividad) para que otra cuenta no lo vea.
async function limpiarComunidad() {
  await salirJugador(); // otra cuenta no debe jugar con el personaje de esta
  await Promise.all(Object.values(conectores).map((c) => c.desconectar()));
  for (const k of ["canales", "verificados", "codigosVerif", "canalesOficiales", "comunidad", "guia"]) config.set(k, null);
  motor.cola.length = 0;
  for (const k of Object.keys(motor.contadores)) motor.contadores[k] = 0;
  datos = null;
  panel = null;
  nivel = null;
  juego = null;
  mascota = null;
  mascotaEn = 0;
  personaje = null;
  personajeEn = 0;
  misiones = null;
  misionEn = 0;
  mision.poner(null);
  pedidosVistos = null;
  overlay?.setDatos({});
}

// Los canales que la base ya tiene verificados para ESTA comunidad.
function aplicarCanalesServidor() {
  const lista = panel?.canales || [];
  const canales = {};
  const ver = {};
  for (const k of lista) {
    canales[k.plataforma] = k.usuario;
    ver[k.plataforma] = k.usuario;
  }
  config.set("canales", canales); // solo los verificados de esta comunidad; nada por defecto
  config.set("verificados", ver);
}

async function vincularCodigo(codigo) {
  const equipo = `${os.hostname()}`.slice(0, 60);
  const r = await api.vincular(String(codigo || ""), equipo);
  const antes = config.get("comunidad");
  if (!antes || antes.id !== r.comunidad?.id) await limpiarComunidad();
  config.token = r.token;
  config.set("comunidad", r.comunidad);
  await refrescarPanel();
  aplicarCanalesServidor();
  await Promise.all([refrescarDatos(), refrescarJuego()]);
  vaultDesde = null;
  vaultListar().catch(() => {});
  return estadoApp();
}

async function vincularConCuenta() {
  const codigo = await cuenta.nuevoCodigo();
  const e = await vincularCodigo(codigo);
  cuenta = null; // ya no hace falta: la app sigue con su propio token
  fotoPendiente = null;
  return e;
}

function alVolverLogin(estado, at) {
  if (!loginPendiente || estado !== loginPendiente.estado || Date.now() > loginPendiente.vence) return false;
  const c = new Cuenta(at);
  if (!c.valida) return false;
  loginPendiente = null;
  cuenta = c;
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
  (async () => {
    try {
      const com = await cuenta.miComunidad();
      if (com) {
        const e = await vincularConCuenta();
        enviarUI("cuenta", { listo: true, estado: e });
      } else {
        // Sin comunidad entra igual: juega, ve sus comunidades y crea la suya cuando quiera.
        const r = await cuenta.entrarJugador(equipoPc());
        if (!r?.token) throw new Error("No se pudo entrar. Intenta otra vez.");
        await salirJugador();
        guardarJugador(r);
        enviarUI("cuenta", { listo: true, estado: estadoApp() });
      }
    } catch (e) {
      cuenta = null;
      enviarUI("cuenta", { error: e.message || "No se pudo entrar. Intenta otra vez." });
    }
  })();
  return true;
}

function registrarIpcCuenta() {
  ipcMain.handle("entrarGoogle", async () => {
    if (!overlay?.puerto) throw new Error("No se pudo abrir el puerto local (4777–4780). Cierra otras copias de la app.");
    const estado = randomBytes(24).toString("base64url");
    loginPendiente = { estado, vence: Date.now() + 10 * 60_000 };
    await shell.openExternal(`${config.servidor}/fans/app/entrar?puerto=${overlay.puerto}&s=${estado}`);
    return true;
  });
  ipcMain.handle("cancelarLogin", () => {
    loginPendiente = null;
  });
  // Inicio de cualquier persona: XyroCoins, personaje y las comunidades donde está
  ipcMain.handle("inicio", async () => {
    const p_token = await paseJugador();
    const [r, royal, hoy] = await Promise.all([
      rpcJugador("fans_jugador_inicio", { p_token }).catch(() => null),
      rpcJugador("fans_royal", { p_token, p_accion: "leer" }).catch(() => null),
      rpcJugador("fans_juego_progreso", { p_token, p_accion: "leer" }).catch(() => null),
    ]);
    const deClan = hoy?.clan ? await rpcJugador("fans_clan", { p_slug: hoy.clan }).catch(() => null) : null;
    return {
      hoy: resumenHoy(hoy, deClan),
      sala: ahoraSala,
      ...(r || {}),
      comunidades: conLaPropia(r?.comunidades, config.token ? config.get("comunidad") : null),
      monedas: r?.monedas ?? royal?.monedas ?? null,
      prendas: royal?.prendas || null,
      ...(royal && "clan" in royal ? { clan: royal.clan || "" } : {}),
      jugador: estadoApp().jugador,
    };
  });
  // La comunidad con la que juega: sus logros salen en el live de ese creador
  ipcMain.handle("clan", async (_e, slug) => {
    const r = await rpcJugador("fans_jugador_clan", { p_token: await paseJugador(), p_slug: String(slug || "") });
    if (r?.ok === false) throw new Error(r.motivo || "No se pudo.");
    return true;
  });
  // Abre o cierra la sala del creador en su página
  ipcMain.handle("sala", async (_e, codigo) => {
    const c = String(codigo || "");
    if (c && !/^[A-HJKMNP-Z2-9]{6}$/.test(c)) throw new Error("Ese código no es de una sala.");
    if (!config.token) throw new Error("Crea tu comunidad para abrirle tu sala.");
    if (c) await avisarAhora({ sala: c });
    else await cerrarSala();
    return ahoraSala;
  });
  ipcMain.handle("slugLibre", async (_e, slug) => {
    if (!cuenta?.valida) throw new Error("Vuelve a entrar con Google.");
    return cuenta.slugLibre(String(slug || ""));
  });
  ipcMain.handle("elegirFoto", async () => {
    const r = await dialog.showOpenDialog(win, {
      title: "Foto de tu comunidad",
      properties: ["openFile"],
      filters: [{ name: "Imágenes", extensions: ["jpg", "jpeg", "png", "webp"] }],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    let img = nativeImage.createFromPath(r.filePaths[0]);
    if (img.isEmpty()) throw new Error("No se pudo leer esa imagen. Prueba con JPG o PNG.");
    // Recorte cuadrado al centro y 512×512: queda liviana y nítida en tops y overlays.
    const { width: w, height: h } = img.getSize();
    const lado = Math.min(w, h);
    img = img.crop({ x: Math.floor((w - lado) / 2), y: Math.floor((h - lado) / 2), width: lado, height: lado });
    if (lado > 512) img = img.resize({ width: 512, height: 512, quality: "best" });
    fotoPendiente = img.toJPEG(88);
    return "data:image/jpeg;base64," + fotoPendiente.toString("base64");
  });
  ipcMain.handle("elegirCarta", async () => {
    const r = await dialog.showOpenDialog(win, {
      title: "Imagen de la carta",
      properties: ["openFile"],
      filters: [{ name: "Imágenes", extensions: ["jpg", "jpeg", "png", "webp"] }],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    let img = nativeImage.createFromPath(r.filePaths[0]);
    if (img.isEmpty()) throw new Error("No se pudo leer esa imagen. Prueba con JPG o PNG.");
    // Recorte de carta (5:7) al centro y 300×420: liviana para la web y la alerta.
    const { width: w, height: h } = img.getSize();
    const cw = Math.min(w, Math.floor((h * 5) / 7));
    const ch = Math.min(h, Math.floor((cw * 7) / 5));
    img = img.crop({ x: Math.floor((w - cw) / 2), y: Math.floor((h - ch) / 2), width: cw, height: ch });
    img = img.resize({ width: 300, height: 420, quality: "best" });
    for (const q of [86, 76, 64, 50, 38]) {
      const url = "data:image/jpeg;base64," + img.toJPEG(q).toString("base64");
      if (url.length <= 85000) return url;
    }
    throw new Error("La imagen es muy pesada. Prueba con otra.");
  });
  ipcMain.handle("crearComunidad", async (_e, d) => {
    if (!cuenta || !cuenta.valida) throw new Error("Tu sesión venció. Vuelve a entrar con Google.");
    const nombre = String(d?.nombre || "").trim().slice(0, 60);
    const slug = String(d?.slug || "").trim().toLowerCase();
    if (nombre.length < 2) throw new Error("El nombre necesita al menos 2 letras.");
    if (!SLUG_RE.test(slug)) throw new Error("El enlace necesita de 3 a 30 letras, números o guiones.");
    if (!(await cuenta.slugLibre(slug))) throw new Error("Ese enlace ya está ocupado. Prueba con otro.");
    let foto_url = null;
    if (d?.conFoto && d?.fotoGoogle) foto_url = /^https:\/\//.test(cuenta.info.foto) && cuenta.info.foto.length <= 500 ? cuenta.info.foto : null;
    else if (d?.conFoto && fotoPendiente) foto_url = await cuenta.subirFoto(fotoPendiente, "jpg");
    try {
      await cuenta.crearComunidad({ nombre, slug, foto_url });
    } catch (e) {
      if (e.code === "23505") {
        const ya = await cuenta.miComunidad().catch(() => null);
        if (!ya) throw new Error("Ese enlace ya está ocupado. Prueba con otro.");
      } else throw new Error("No se pudo crear la comunidad. Intenta otra vez.");
    }
    return vincularConCuenta();
  });
}

// ---------- Verificar que el canal es del creador ----------
// El creador pone un código en su biografía; la app lo lee del perfil público y la base
// guarda que ese canal es de su comunidad (un canal no puede estar en dos comunidades).
const NOMBRE_PLAT = { tiktok: "TikTok", twitch: "Twitch", kick: "Kick" };
const verificados = () => config.get("verificados", {});
const esVerificado = (p, canal) => !!canal && verificados()[p] === normal(canal);

function codigoPara(p, canal) {
  const pend = config.get("codigosVerif", {});
  const u = normal(canal);
  if (pend[p]?.usuario !== u) {
    pend[p] = { usuario: u, codigo: nuevoCodigo() };
    config.set("codigosVerif", pend);
  }
  return pend[p].codigo;
}

async function conectarCanal(p, canal) {
  const c = conectores[p];
  if (!c) return { ok: false };
  const u = normal(canal);
  const canales = config.get("canales", {});
  canales[p] = u;
  config.set("canales", canales);
  if (!esVerificado(p, u)) return { verificar: true, codigo: codigoPara(p, u), perfil: URL_PERFIL[p](u), plataforma: NOMBRE_PLAT[p], usuario: u };
  await c.conectar(u);
  return { ok: true };
}

async function verificarCanal(p, canal) {
  const u = normal(canal);
  const codigo = codigoPara(p, u);
  let perfil;
  try {
    perfil = await PERFIL[p](leerWeb, u);
  } catch {
    throw new Error(`No pude abrir tu perfil de ${NOMBRE_PLAT[p]}. Revisa tu internet e intenta otra vez.`);
  }
  if (perfil.existe === false) throw new Error(`No encontré «${u}» en ${NOMBRE_PLAT[p]}. Revisa que esté bien escrito.`);
  if (!String(perfil.bio || "").toUpperCase().includes(codigo)) {
    throw new Error(
      p === "tiktok"
        ? `Aún no veo ${codigo} en tu biografía. TikTok tarda en mostrar el cambio: espera 1 o 2 minutos y vuelve a tocar Verificar.`
        : `Aún no veo ${codigo} en tu biografía. Guarda el cambio y vuelve a tocar Verificar.`,
    );
  }
  const r = await api.canal(p, u);
  if (r.estado === "ocupado") throw new Error(`Ese canal de ${NOMBRE_PLAT[p]} ya está verificado en otra comunidad.`);
  config.set("verificados", { ...verificados(), [p]: u });
  const pend = config.get("codigosVerif", {});
  delete pend[p];
  config.set("codigosVerif", pend);
  await conectores[p].conectar(u);
  return estadoApp();
}

// ---------- IPC ----------
function registrarIpc() {
  ipcMain.handle("estado", () => estadoApp());
  ipcMain.handle("vincular", (_e, codigo) => vincularCodigo(codigo));
  ipcMain.handle("desvincular", async () => {
    await vaciarCola().catch(() => {});
    await limpiarComunidad();
    config.token = null;
    cuenta = null;
    vaultHay = false;
    vaultImg.clear();
    return estadoApp();
  });
  ipcMain.handle("accion", async (_e, accion, d) => {
    const r = await api.accion(String(accion), d && typeof d === "object" ? d : {});
    if (r.ok === false) throw new Error(r.motivo || "No se pudo.");
    await refrescarPanel();
    if (accion === "perfil") await refrescarDatos();
    return estadoApp();
  });
  ipcMain.handle("vault", async (_e, accion, d) => {
    const a = String(accion);
    if (a === "listar") return vaultListar();
    if (!["cfg", "guardar", "borrar"].includes(a)) throw new Error("Acción desconocida");
    const r = await api.vault(a, d && typeof d === "object" ? d : {});
    if (r.ok === false) throw new Error(r.motivo || "No se pudo.");
    const lista = await vaultListar();
    return { ...r, lista };
  });
  ipcMain.handle("juego", async (_e, accion, d) => {
    const a = String(accion);
    if (a !== "listar") {
      if (!["premio_guardar", "premio_borrar", "pedido", "votacion", "votacion_cerrar"].includes(a)) throw new Error("Acción desconocida");
      const r = await api.juego(a, d && typeof d === "object" ? d : {});
      if (r.ok === false) throw new Error(r.motivo || "No se pudo.");
      if (a === "votacion") await refrescarPanel();
    }
    await refrescarJuego();
    return estadoApp();
  });
  ipcMain.handle("xyrito", async (_e, d) => {
    const r = await api.xyrito("guardar", { nombre: String(d?.nombre || "").slice(0, 40), color: String(d?.color || "cian") });
    if (r.ok === false || !r.mascota) throw new Error(r.motivo || "No se pudo guardar.");
    mascota = r.mascota;
    publicarDatos();
    enviarUI("mascota", mascota);
    return mascota;
  });
  ipcMain.handle("personaje", async (_e, accion, d) => {
    const a = String(accion);
    if (!["leer", "guardar", "comprar"].includes(a)) throw new Error("Acción desconocida");
    const r = await api.personaje(a, d && typeof d === "object" ? d : {});
    if (r.ok === false || !r.look) throw new Error(r.motivo || "No se pudo.");
    personaje = r.look;
    personajeEn = Date.now();
    publicarDatos();
    return r;
  });
  ipcMain.handle("videos", async (_e, accion, d) => {
    const a = String(accion);
    if (!["leer", "agregar", "primero", "borrar", "ficha"].includes(a)) throw new Error("Acción desconocida");
    const r = await api.videos(a, d && typeof d === "object" ? d : {});
    if (r.ok === false) throw new Error(r.motivo || "No se pudo.");
    return { videos: r.videos || [], ficha: r.ficha || {} };
  });
  ipcMain.handle("mision", async (_e, accion, d) => {
    const a = String(accion);
    if (!["leer", "impulso"].includes(a)) throw new Error("Acción desconocida");
    const r = await api.mision(a, d && typeof d === "object" ? d : {});
    if (r.ok === false) throw new Error(r.motivo || "No se pudo.");
    ponerMisiones(r);
    return misiones;
  });
  ipcMain.handle("guia", (_e, k, v) => {
    guiaSet(String(k), v);
    return guia();
  });
  ipcMain.handle("refrescarPanel", async () => {
    await refrescarPanel();
    return estadoApp();
  });
  ipcMain.handle("refrescar", () => refrescarDatos());
  ipcMain.handle("conectar", (_e, plataforma, canal) => conectarCanal(plataforma, canal));
  ipcMain.handle("verificar", (_e, plataforma, canal) => verificarCanal(plataforma, canal));
  ipcMain.handle("desconectar", async (_e, plataforma) => conectores[plataforma]?.desconectar());
  ipcMain.handle("ajuste", (_e, k, v) => {
    if (k === "autoConectar") config.set("autoConectar", !!v);
    if (k in PREFS_BASE) {
      const p = prefs();
      p[k] = !!v;
      config.set("prefs", p);
      aplicarInicio();
    }
    return estadoApp();
  });
  ipcMain.handle("abrir", (_e, url) => {
    if (/^https:\/\//i.test(url) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(url)) shell.openExternal(url);
  });
  ipcMain.handle("isla", async (_e, a, id = "royal", sala) => {
    const isla = Object.hasOwn(juegos, id) ? juegos[id] : null;
    if (!isla) throw new Error("Ese juego no existe.");
    if (a === "estado") return isla.estado();
    if (a === "consultar") return isla.consultar();
    if (a === "instalar") return isla.instalar();
    if (a === "jugar") return isla.jugar(id === "royal" ? String(sala || "") : "");
    if (a === "quitar") return isla.quitar();
    if (a === "cancelar") return isla.cancelar(), isla.estado();
    throw new Error("Acción desconocida");
  });
  ipcMain.handle("copiar", (_e, txt) => clipboard.writeText(String(txt)));
  ipcMain.handle("instalar", () => autoUpdater.quitAndInstall(true, true)); // sin ventanas ni permisos de administrador, y se vuelve a abrir
  ipcMain.handle("vozCfg", (_e, cambios) => {
    if (cambios) config.set("voz", { ...vozCfg(), ...limpiarVoz(cambios) });
    return vozCfg();
  });
  ipcMain.handle("overlayCfg", (_e, id, cambios, guardar = true) => {
    if (!OV_IDS.includes(id)) return null;
    const g = config.get("overlays") || {};
    g[id] = cambios === null ? {} : { ...(g[id] || {}), ...limpiarOv(id, cambios) };
    if (guardar) config.set("overlays", g);
    else config.data.overlays = g;
    overlay.setEstilo(estiloOverlay());
    return overlaysCfg()[id];
  });
  ipcMain.handle("guardarEscena", (_e, e, guardar = true) => {
    const limpia = limpiarEscena(e);
    const lista = escenas().filter((x) => x.id !== limpia.id);
    const i = escenas().findIndex((x) => x.id === limpia.id);
    lista.splice(i < 0 ? lista.length : i, 0, limpia);
    if (guardar) config.set("escenas", lista.slice(0, 30));
    else config.data.escenas = lista.slice(0, 30);
    overlay.estilo = estiloOverlay();
    overlay.publicar("escena", { escena: limpia });
    return limpia;
  });
  ipcMain.handle("borrarEscena", (_e, id) => {
    config.set("escenas", escenas().filter((x) => x.id !== id));
    overlay.setEstilo(estiloOverlay());
    return escenas();
  });
  ipcMain.handle("elegirImagen", async () => {
    const r = await dialog.showOpenDialog(win, {
      title: "Elegir imagen",
      properties: ["openFile"],
      filters: [{ name: "Imágenes", extensions: ["png", "jpg", "jpeg", "webp", "gif"] }],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const ext = path.extname(r.filePaths[0]).slice(1).toLowerCase();
    if (!/^(png|jpe?g|webp|gif)$/.test(ext)) throw new Error("Ese archivo no es una imagen.");
    if (fs.statSync(r.filePaths[0]).size > 10 * 1024 * 1024) throw new Error("La imagen pesa más de 10 MB.");
    const dir = path.join(app.getPath("userData"), "medios");
    fs.mkdirSync(dir, { recursive: true });
    const nombre = `${randomBytes(8).toString("hex")}.${ext}`;
    fs.copyFileSync(r.filePaths[0], path.join(dir, nombre));
    const img = nativeImage.createFromPath(path.join(dir, nombre));
    const t = img.isEmpty() ? { width: 400, height: 400 } : img.getSize();
    return { src: `/medios/${nombre}`, w: t.width, h: t.height };
  });
  ipcMain.handle("modCfg", (_e, cambios) => {
    if (cambios) {
      const c = limpiarMod({ ...moderador.cfg, ...cambios });
      config.set("moderacion", c);
      moderador.set(c);
    }
    return estadoBot();
  });
  ipcMain.handle("canalOficial", async (_e, p) => {
    if (!conectores[p]) return false;
    if (!overlay?.puerto) throw new Error("No se pudo abrir el puerto local (4777–4780). Cierra otras copias de la app.");
    const estado = randomBytes(24).toString("base64url");
    canalPendiente = { estado, p, vence: Date.now() + 10 * 60_000 };
    await shell.openExternal(`${config.servidor}/api/fans/conectar/${p}/canal?puerto=${overlay.puerto}&s=${estado}`);
    return true;
  });
  ipcMain.handle("botConectar", async (_e, p) => {
    if (p !== "twitch" && p !== "kick") return false;
    if (!overlay?.puerto) throw new Error("No se pudo abrir el puerto local (4777–4780). Cierra otras copias de la app.");
    const estado = randomBytes(24).toString("base64url");
    botPendiente = { estado, p, vence: Date.now() + 10 * 60_000 };
    await shell.openExternal(`${config.servidor}/api/fans/conectar/${p}/bot?puerto=${overlay.puerto}&s=${estado}`);
    return true;
  });
  ipcMain.handle("botQuitar", (_e, p) => {
    if (p === "twitch" || p === "kick") bot.quitar(p);
    return estadoBot();
  });
  ipcMain.handle("botProbar", async (_e, p) => {
    await bot.decir(p, "🛡 El bot de Xyro Club está conectado.");
    return true;
  });
  ipcMain.handle("alertasCfg", (_e, ev, cambios) => {
    if (AL_EV.includes(ev) && cambios) {
      const g = config.get("alertasEv") || {};
      g[ev] = { ...(g[ev] || {}), ...limpiarAlerta(ev, cambios) };
      config.set("alertasEv", g);
      overlay.setEstilo(estiloOverlay());
    }
    return estiloOverlay();
  });
  ipcMain.handle("elegirSonido", async () => {
    const r = await dialog.showOpenDialog(win, {
      title: "Elegir sonido",
      properties: ["openFile"],
      filters: [{ name: "Sonidos", extensions: ["mp3", "wav", "ogg"] }],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const ext = path.extname(r.filePaths[0]).slice(1).toLowerCase();
    if (!/^(mp3|wav|ogg)$/.test(ext)) throw new Error("Ese archivo no es un sonido (usa MP3, WAV u OGG).");
    if (fs.statSync(r.filePaths[0]).size > 5 * 1024 * 1024) throw new Error("El sonido pesa más de 5 MB.");
    const dir = path.join(app.getPath("userData"), "medios");
    fs.mkdirSync(dir, { recursive: true });
    const nombre = `${randomBytes(8).toString("hex")}.${ext}`;
    fs.copyFileSync(r.filePaths[0], path.join(dir, nombre));
    return { src: `/medios/${nombre}`, nombre: path.basename(r.filePaths[0]).slice(0, 80) };
  });
  ipcMain.handle("probarAlertaEv", (_e, ev) => {
    const n = { usuario: "fan_de_prueba", nombre: "Fan de prueba", plataforma: "tiktok" };
    if (ev === "union") overlay.publicar("puntos", { ...n, codigo: true, tipo: "vinculo", puntos: 10, fan: { alias: "Fan de prueba", nivel: 1 } });
    else if (ev === "mvp") overlay.publicar("mvp", { nombre: "Fan de prueba" });
    else if (ev === "logro") overlay.publicar("logro", { tipo: "victoria", jugador: "Fan de prueba", texto: "ganó en Xyro Royal" });
    else if (ev === "carta") overlay.publicar("carta", { alias: "Fan de prueba", carta: "Dragón dorado", rareza: "legendaria", numero: 1, stock: 10, imagen: [...vaultImg.values()][0] || "" });
    else if (ev === "fan") overlay.publicar("puntos", { ...n, tipo: "comentario_live", texto: "¡Qué buen live!", puntos: 2, fan: { alias: "Fan de prueba", nivel: 7 } });
    else if (AL_EV.includes(ev)) overlay.publicar("evento", { ...n, tipo: ev, cantidad: 30, detalle: ev === "gift" ? "Rosa x30" : ev === "sub" ? "sub" : undefined });
  });
  ipcMain.handle("abrirDatos", () => shell.openPath(app.getPath("userData")));
  ipcMain.handle("probarAlerta", () => {
    const h = { tipo: "regalo_live", plataforma: "tiktok", usuario: "fan_de_prueba", puntos: 50, fan: { alias: "Fan de prueba", nivel: 7 } };
    overlay.publicar("puntos", h);
    enviarUI("puntos", h);
  });
}

// ---------- Iniciar con Windows ----------
function aplicarInicio() {
  if (!app.isPackaged || process.platform !== "win32") return;
  const p = prefs();
  app.setLoginItemSettings({ openAtLogin: p.iniciarWindows, args: p.iniciarOculto ? ["--oculto"] : [] });
}

// ---------- Ventana ----------
function crearVentana() {
  win = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: "#09090B",
    title: "Xyro Club",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // el bot de voz sigue leyendo con la ventana minimizada
    },
  });
  win.loadFile(path.join(__dirname, "ui", "index.html"));
  if (process.argv.includes("--oculto")) win.once("ready-to-show", () => win.minimize());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
}

// Estados: buscando · al_dia · descargando (con %) · lista · error · desarrollo
function actualizaciones() {
  const avisar = (a) => {
    actualizacion = { ...a, revisado: Date.now() };
    enviarUI("estado", estadoApp());
  };
  ipcMain.handle("buscarActualizacion", async () => {
    if (!app.isPackaged) {
      avisar({ estado: "desarrollo" });
      return estadoApp();
    }
    if (actualizacion?.estado === "descargando" || actualizacion?.estado === "lista") return estadoApp();
    avisar({ estado: "buscando" });
    await autoUpdater.checkForUpdates().catch((e) => avisar({ estado: "error", detalle: String(e?.message || e).slice(0, 140) }));
    return estadoApp();
  });
  ipcMain.handle("novedades", () => {
    try {
      return JSON.parse(fs.readFileSync(path.join(__dirname, "novedades.json"), "utf8"));
    } catch {
      return [];
    }
  });
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("checking-for-update", () => avisar({ estado: "buscando" }));
  autoUpdater.on("update-not-available", () => avisar({ estado: "al_dia" }));
  autoUpdater.on("update-available", (i) => avisar({ estado: "descargando", version: i.version, pct: 0 }));
  autoUpdater.on("download-progress", (p) => {
    const pct = Math.floor(p.percent || 0);
    if (actualizacion?.pct !== pct) avisar({ estado: "descargando", version: actualizacion?.version, pct });
  });
  autoUpdater.on("update-downloaded", (i) => avisar({ estado: "lista", version: i.version }));
  autoUpdater.on("error", (e) => {
    if (actualizacion?.estado === "buscando" || actualizacion?.estado === "descargando")
      avisar({ estado: "error", detalle: "No se pudo buscar la actualización. Revisa tu internet." });
  });
  autoUpdater.checkForUpdates().catch(() => {});
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 3 * 3600_000);
}

// Solo desarrollo: eventos falsos para probar la app sin estar en vivo.
function simular() {
  const c = conectores.tiktok;
  c.canal = "simulado";
  c.estado("conectado", "@simulado (prueba)");
  const users = ["luna", "diego_gg", "valeria", "elpapu", "mika"];
  let i = 0;
  setInterval(() => {
    const u = users[i++ % users.length];
    const r = i % 7;
    if (r === 0) c.evento({ tipo: "gift", usuario: u, nombre: u, cantidad: 30, detalle: "Rosa x30" });
    else if (r === 3) c.evento({ tipo: "chat", usuario: u, nombre: u, texto: String(1000 + i) });
    else c.evento({ tipo: "chat", usuario: u, nombre: u, texto: `mensaje ${i}` });
  }, 400);
}

app.on("second-instance", () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  config = new Config(app.getPath("userData"), safeStorage);
  api = new Api(config, VERSION);
  overlay = new OverlayServer(path.join(__dirname, "overlays"), path.join(app.getPath("userData"), "medios"));
  await overlay.iniciar();
  overlay.onLogin = alVolverLogin;
  overlay.onBot = alVolverBot;
  overlay.onCanal = (d) => {
    if (!canalPendiente || d.s !== canalPendiente.estado) return false;
    alVolverCanal(d);
    return true;
  };
  overlay.onObs = () => config.token && guiaSet("obs", true); // OBS abrió un overlay: paso hecho
  moderador.set(config.get("moderacion") || {});
  bot.cargar(config.getSecreto("botCuentas") || {});
  overlay.setEstilo(estiloOverlay());
  aplicarInicio();
  registrarIpc();
  registrarIpcCuenta();
  crearVentana();
  actualizaciones();
  refrescarJuego();
  await refrescarPanel();
  if (panel) aplicarCanalesServidor();
  await refrescarDatos();
  if (config.token && config.get("autoConectar", true)) {
    const canales = config.get("canales", {});
    for (const [p, canal] of Object.entries(canales)) if (esVerificado(p, canal) && conectores[p]) conectores[p].conectar(canal);
  }
  if (!app.isPackaged && process.env.XYRO_FANS_SIMULAR) simular();
  setInterval(vaciarCola, 4000);
  setInterval(() => {
    if (algunoEnVivo()) motor.tickMinuto();
    mision.minuto(presentesMision());
  }, 60_000);
  setInterval(vaciarMision, 6000);
  // Top de creadores: mientras se lee un LIVE de TikTok, suma horas en vivo (Twitch y Kick los mide el servidor)
  setInterval(() => {
    const t = conectores.tiktok;
    if (config.token && t.live && t.ultimoEstado?.estado === "conectado") api.vivo().catch(() => {});
  }, 4 * 60_000);
  vaciarMision();
  setInterval(refrescarDatos, 30_000);
  setInterval(refrescarPanel, 90_000);
  setInterval(refrescarJuego, 45_000);
  setInterval(revisarVault, 8000);
  setInterval(revisarLogros, 6000);
  setInterval(() => avisarAhora().catch(() => {}), 20_000);
  setInterval(() => vaultListar().catch(() => {}), 10 * 60_000);
  if (config.token) vaultListar().then(revisarVault).catch(() => {});
});

app.on("window-all-closed", async () => {
  if (config.token && (ahoraVivo || ahoraSala)) await rpcJugador("fans_app_ahora", { p_token: config.token, p_datos: { vivo: "", sala: "" } }, 2500).catch(() => {});
  await vaciarCola().catch(() => {});
  await Promise.all(Object.values(conectores).map((c) => c.desconectar()));
  overlay?.cerrar();
  app.quit();
});
