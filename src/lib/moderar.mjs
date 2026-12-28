// Bot de moderación: reglas del chat (sin red). Decide qué hacer con cada mensaje; las acciones
// reales (borrar, silenciar, responder) las hace lib/botmod.mjs con la cuenta del streamer.

export const ACCIONES = ["ocultar", "borrar", "timeout"];
export const REGLAS = ["enlaces", "palabras", "spam", "mayus", "emojis", "largo", "bloqueados"];

export const MOD_BASE = {
  activo: false,
  exentos: { mods: true, subs: false, vip: true },
  reglas: {
    enlaces: { on: true, accion: "borrar", seg: 60, aviso: "@{usuario} sin enlaces en el chat, porfa 🙏", permitidos: "" },
    palabras: { on: true, accion: "timeout", seg: 60, aviso: "", lista: "" },
    spam: { on: true, accion: "timeout", seg: 30, aviso: "@{usuario} no repitas el mismo mensaje 😅", veces: 3, ventana: 30 },
    mayus: { on: false, accion: "borrar", seg: 30, aviso: "@{usuario} baja las mayúsculas 🙂", pct: 70, min: 12 },
    emojis: { on: false, accion: "borrar", seg: 30, aviso: "", max: 12 },
    largo: { on: false, accion: "borrar", seg: 30, aviso: "", max: 300 },
    bloqueados: { on: true, accion: "ocultar", seg: 600, aviso: "", lista: "" },
  },
  comandos: [
    { c: "!comunidad", r: "Únete a mi comunidad y sube en el top: {enlace}" },
    { c: "!xyro", r: "Escribe tu código de fan en el chat para sumar puntos en mi comunidad 💜" },
  ],
  esperaCmd: 15,
};

const RANGOS = {
  seg: [5, 86400], veces: [2, 20], ventana: [5, 600], pct: [30, 100], min: [4, 200], max: [1, 2000],
};
const txt = (v, n) => String(v ?? "").slice(0, n);

/** Mezcla lo guardado con lo base y limpia todo (lo que llega de la UI no se confía). */
export function limpiarMod(c = {}) {
  const b = MOD_BASE;
  const out = { activo: !!c.activo, exentos: {}, reglas: {}, comandos: [], esperaCmd: b.esperaCmd };
  for (const k of Object.keys(b.exentos)) out.exentos[k] = k in (c.exentos || {}) ? !!c.exentos[k] : b.exentos[k];
  for (const r of REGLAS) {
    const base = b.reglas[r];
    const v = { ...base, ...((c.reglas || {})[r] || {}) };
    const o = {};
    for (const [k, d] of Object.entries(base)) {
      const x = v[k];
      if (k === "on") o.on = !!x;
      else if (k === "accion") o.accion = ACCIONES.includes(x) ? x : d;
      else if (RANGOS[k]) {
        const n = Math.round(Number(x));
        o[k] = Number.isFinite(n) ? Math.max(RANGOS[k][0], Math.min(RANGOS[k][1], n)) : d;
      } else o[k] = txt(x, k === "aviso" ? 200 : 3000);
    }
    out.reglas[r] = o;
  }
  const cmds = Array.isArray(c.comandos) ? c.comandos : b.comandos;
  out.comandos = cmds
    .slice(0, 30)
    .map((x) => ({ c: "!" + txt(x?.c, 30).toLowerCase().replace(/^!+/, "").replace(/[^a-z0-9áéíóúñü_-]/g, ""), r: txt(x?.r, 400).trim() }))
    .filter((x) => x.c.length > 1 && x.r);
  const n = Math.round(Number(c.esperaCmd));
  out.esperaCmd = Number.isFinite(n) ? Math.max(0, Math.min(300, n)) : b.esperaCmd;
  return out;
}

const LINK = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|io|gg|tv|live|me|ly|pe|es|co|xyz|ru|link|app|site|store|shop|info|biz)(?:\/\S*)?\b/gi;
const EMOJI = /\p{Extended_Pictographic}/gu;
const lista = (s) =>
  String(s || "")
    .toLowerCase()
    .split(/[,\n]/)
    .map((x) => x.trim().replace(/^@/, ""))
    .filter(Boolean);
const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[0@4]/g, (c) => ({ 0: "o", "@": "a", 4: "a" })[c])
    .replace(/[13]/g, (c) => ({ 1: "i", 3: "e" })[c])
    .replace(/\s+/g, " ");

export class Moderador {
  constructor(cfg) {
    this.set(cfg);
    this.historial = new Map(); // usuario -> [{t, texto}]
    this.ultimoCmd = new Map();
  }
  set(cfg) {
    this.cfg = limpiarMod(cfg);
  }
  exento(e) {
    const r = e.rol || {};
    const x = this.cfg.exentos;
    return !!(r.dueno || (x.mods && r.mod) || (x.subs && r.sub) || (x.vip && r.vip));
  }
  /** Devuelve { regla, accion, seg, aviso } o null si el mensaje está bien. */
  revisar(e) {
    if (!this.cfg.activo || e.tipo !== "chat") return null;
    const R = this.cfg.reglas;
    const usuario = String(e.usuario || "").toLowerCase();
    const texto = String(e.texto || "");
    const hit = (regla) => ({ regla, accion: R[regla].accion, seg: R[regla].seg, aviso: R[regla].aviso });

    if (R.bloqueados.on && lista(R.bloqueados.lista).includes(usuario)) return hit("bloqueados");
    if (this.exento(e)) return null;

    // Spam: el mismo mensaje varias veces en poco tiempo (se cuenta antes de las otras reglas)
    const ahora = Date.now();
    const h = (this.historial.get(usuario) || []).filter((x) => ahora - x.t < R.spam.ventana * 1000);
    const clave = norm(texto).replace(/[^a-z0-9]/g, "");
    h.push({ t: ahora, k: clave });
    this.historial.set(usuario, h.slice(-20));
    if (this.historial.size > 3000) this.historial.delete(this.historial.keys().next().value);

    if (R.palabras.on) {
      const n = ` ${norm(texto)} `;
      const malas = lista(R.palabras.lista).map(norm);
      if (malas.some((p) => p && (p.includes(" ") ? n.includes(p) : new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(n)))) return hit("palabras");
    }
    if (R.enlaces.on) {
      const ok = lista(R.enlaces.permitidos);
      const links = texto.match(LINK) || [];
      if (links.some((l) => !ok.some((d) => l.toLowerCase().includes(d)))) return hit("enlaces");
    }
    if (R.spam.on && clave.length >= 2 && h.filter((x) => x.k === clave).length >= R.spam.veces) return hit("spam");
    if (R.largo.on && texto.length > R.largo.max) return hit("largo");
    if (R.emojis.on && (texto.match(EMOJI) || []).length > R.emojis.max) return hit("emojis");
    if (R.mayus.on) {
      const letras = texto.replace(/[^a-záéíóúñü]/gi, "");
      if (letras.length >= R.mayus.min) {
        const may = letras.replace(/[^A-ZÁÉÍÓÚÑÜ]/g, "").length;
        if ((may / letras.length) * 100 >= R.mayus.pct) return hit("mayus");
      }
    }
    return null;
  }
  /** Comando de chat (!comunidad…): devuelve la respuesta o null. Respeta la espera entre usos. */
  comando(e) {
    const t = String(e.texto || "").trim().toLowerCase();
    if (!t.startsWith("!")) return null;
    const c = this.cfg.comandos.find((x) => t === x.c || t.startsWith(x.c + " "));
    if (!c) return null;
    const k = `${e.plataforma}:${c.c}`;
    if (Date.now() - (this.ultimoCmd.get(k) || 0) < this.cfg.esperaCmd * 1000) return null;
    this.ultimoCmd.set(k, Date.now());
    return c.r;
  }
}

export const rellenar = (plantilla, d) =>
  String(plantilla || "")
    .replace(/\{usuario\}/g, d.usuario || "")
    .replace(/\{enlace\}/g, d.enlace || "")
    .replace(/\{comunidad\}/g, d.comunidad || "")
    .slice(0, 450);
