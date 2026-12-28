// Misión de comunidad: junta lo que hace cada persona en el live (TikTok, Twitch, Kick) y lo
// manda en paquetes. Qué cuenta, los topes y la meta los decide la base (fans_app_mision).
import { limpiarUsuario } from "./motor.mjs";

const SUB = 100; // una suscripción vale como un regalo de 100
export const VALE = { taps: "like", comentarios: "chat", regalos: "gift" };

export class Mision {
  constructor({ ahora = () => Date.now() } = {}) {
    this.ahora = ahora;
    this.activa = null; // { id, tipo, … } tal como la manda la base
    this.vaciar();
  }
  vaciar() {
    this.junta = new Map(); // plat:usuario -> cantidad
    this.chat = new Map(); // plat:usuario -> { en, texto } (contra el spam)
    this.sinCuenta = new Map(); // plat:usuario -> cuándo se vio sin cuenta conectada
  }
  /** Estado que llega del servidor. Si cambió de misión, lo juntado ya no vale. */
  poner(m) {
    const viva = m && !m.cumplida ? m : null;
    if (viva?.id !== this.activa?.id) this.vaciar();
    this.activa = viva;
  }
  sumar(plataforma, usuario, n) {
    usuario = limpiarUsuario(usuario);
    if (!this.activa || !usuario || !["tiktok", "twitch", "kick"].includes(plataforma) || !(n > 0)) return;
    if (this.activa.tipo === "taps" && plataforma !== "tiktok") return;
    const k = `${plataforma}:${usuario}`;
    // Sin cuenta conectada: se vuelve a preguntar al minuto, por si ya se unió.
    if (this.ahora() - (this.sinCuenta.get(k) ?? -Infinity) < 60_000) return;
    this.junta.set(k, Math.min(100_000, (this.junta.get(k) || 0) + Math.floor(n)));
  }
  entrada(ev) {
    const tipo = this.activa?.tipo;
    if (!tipo) return;
    if (tipo === "taps" && ev.tipo === "like") this.sumar(ev.plataforma, ev.usuario, Math.min(100, Number(ev.cantidad) || 1));
    else if (tipo === "regalos" && ev.tipo === "gift") this.sumar(ev.plataforma, ev.usuario, Math.max(1, Number(ev.cantidad) || 1));
    else if (tipo === "regalos" && ev.tipo === "sub") this.sumar(ev.plataforma, ev.usuario, SUB);
    else if (tipo === "comentarios" && ev.tipo === "chat") {
      // Un comentario cada 10 s por persona, y no el mismo repetido.
      const k = `${ev.plataforma}:${limpiarUsuario(ev.usuario)}`;
      const texto = String(ev.texto || "").trim().toLowerCase();
      const a = this.chat.get(k);
      if (texto.length < 2 || (a && (this.ahora() - a.en < 10_000 || a.texto === texto))) return;
      this.chat.set(k, { en: this.ahora(), texto });
      this.sumar(ev.plataforma, ev.usuario, 1);
    }
  }
  /** Cada minuto: 1 minuto para cada persona presente (["twitch:ana", …]). */
  minuto(presentes) {
    if (this.activa?.tipo !== "minutos") return;
    for (const k of new Set(presentes)) {
      const i = k.indexOf(":");
      this.sumar(k.slice(0, i), k.slice(i + 1), 1);
    }
  }
  tomar(max = 200) {
    const out = [];
    for (const [k, n] of this.junta) {
      if (out.length >= max) break;
      const i = k.indexOf(":");
      out.push({ plataforma: k.slice(0, i), usuario: k.slice(i + 1), n });
      this.junta.delete(k);
    }
    return out;
  }
  devolver(lote) {
    for (const { plataforma, usuario, n } of lote) {
      const k = `${plataforma}:${usuario}`;
      this.junta.set(k, (this.junta.get(k) || 0) + n);
    }
  }
  respuesta(lote, resultados) {
    lote.forEach((a, i) => {
      const k = `${a.plataforma}:${a.usuario}`;
      if (resultados?.[i] === "sin_cuenta") this.sinCuenta.set(k, this.ahora());
      else this.sinCuenta.delete(k);
    });
  }
}
