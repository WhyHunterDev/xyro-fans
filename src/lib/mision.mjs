// Misiones de comunidad: junta lo que hace cada persona en el live (TikTok, Twitch, Kick) y lo manda en paquetes.
// Las misiones las pone Xyro Club; qué cuenta, los topes y la meta los decide la base (fans_app_mision).
import { limpiarUsuario } from "./motor.mjs";

const SUB = 100; // una suscripción vale como un regalo de 100

export class Mision {
  constructor({ ahora = () => Date.now() } = {}) {
    this.ahora = ahora;
    this.tipos = new Set(); // lo que hace falta contar ahora
    this.vaciar();
  }
  vaciar() {
    this.junta = new Map(); // plat:usuario -> { comentarios, minutos, taps, regalos }
    this.chat = new Map(); // plat:usuario -> { en, texto } (contra el spam)
    this.sinCuenta = new Map(); // plat:usuario -> cuándo se vio sin cuenta conectada
  }
  /** Misiones que llegan del servidor: solo se cuenta lo que alguna sin cumplir necesita. */
  poner(lista) {
    this.tipos = new Set((lista || []).filter((m) => !m.cumplida).map((m) => m.tipo));
    if (!this.tipos.size) this.junta.clear();
  }
  sumar(plataforma, usuario, tipo, n) {
    usuario = limpiarUsuario(usuario);
    if (!usuario || !["tiktok", "twitch", "kick"].includes(plataforma) || !(n > 0)) return;
    const k = `${plataforma}:${usuario}`;
    // Sin cuenta conectada: se vuelve a preguntar al minuto, por si ya se unió.
    if (this.ahora() - (this.sinCuenta.get(k) ?? -Infinity) < 60_000) return;
    const j = this.junta.get(k) || {};
    j[tipo] = Math.min(100_000, (j[tipo] || 0) + Math.floor(n));
    this.junta.set(k, j);
  }
  entrada(ev) {
    const t = this.tipos;
    if (ev.tipo === "like" && t.has("taps") && ev.plataforma === "tiktok") this.sumar(ev.plataforma, ev.usuario, "taps", Math.min(100, Number(ev.cantidad) || 1));
    else if (ev.tipo === "gift" && t.has("regalos")) this.sumar(ev.plataforma, ev.usuario, "regalos", Math.max(1, Number(ev.cantidad) || 1));
    else if (ev.tipo === "sub" && t.has("regalos")) this.sumar(ev.plataforma, ev.usuario, "regalos", SUB);
    // En Twitch y Kick no hay taptaps: ahí la base cuenta cada comentario como 20.
    else if (ev.tipo === "chat" && (t.has("comentarios") || (t.has("taps") && ev.plataforma !== "tiktok"))) {
      // Un comentario cada 10 s por persona, y no el mismo repetido.
      const k = `${ev.plataforma}:${limpiarUsuario(ev.usuario)}`;
      const texto = String(ev.texto || "").trim().toLowerCase();
      const a = this.chat.get(k);
      if (texto.length < 2 || (a && (this.ahora() - a.en < 10_000 || a.texto === texto))) return;
      this.chat.set(k, { en: this.ahora(), texto });
      this.sumar(ev.plataforma, ev.usuario, "comentarios", 1);
    }
  }
  /** Cada minuto: 1 minuto para cada persona presente (["twitch:ana", …]). */
  minuto(presentes) {
    if (!this.tipos.has("minutos")) return;
    for (const k of new Set(presentes)) {
      const i = k.indexOf(":");
      this.sumar(k.slice(0, i), k.slice(i + 1), "minutos", 1);
    }
  }
  tomar(max = 200) {
    const out = [];
    for (const [k, j] of this.junta) {
      if (out.length >= max) break;
      const i = k.indexOf(":");
      out.push({ plataforma: k.slice(0, i), usuario: k.slice(i + 1), ...j });
      this.junta.delete(k);
    }
    return out;
  }
  devolver(lote) {
    for (const { plataforma, usuario, ...j } of lote) for (const [tipo, n] of Object.entries(j)) this.sumar(plataforma, usuario, tipo, n);
  }
  respuesta(lote, resultados) {
    lote.forEach((a, i) => {
      const k = `${a.plataforma}:${a.usuario}`;
      if (resultados?.[i] === "sin_cuenta") this.sinCuenta.set(k, this.ahora());
      else this.sinCuenta.delete(k);
    });
  }
}
