import { EventEmitter } from "node:events";

/** Base de los conectores: estado + reconexión con espera creciente. */
export class Conector extends EventEmitter {
  constructor(plataforma) {
    super();
    this.plataforma = plataforma;
    this.canal = null;
    this.activo = false;
    this.intentos = 0;
    this.timer = null;
    this.live = false; // ¿está transmitiendo de verdad? (estar en el chat no es estar en vivo)
  }
  estado(estado, detalle = "") {
    if (estado !== "conectado") this.live = false;
    this.ultimoEstado = { plataforma: this.plataforma, canal: this.canal, estado, detalle, live: this.live };
    this.emit("estado", this.ultimoEstado);
  }
  setLive(v) {
    v = !!v;
    if (v === this.live) return;
    this.live = v;
    if (this.ultimoEstado) this.estado(this.ultimoEstado.estado, this.ultimoEstado.detalle);
  }
  // Revisa cada cierto tiempo si el canal está en vivo (lo usan Twitch y Kick).
  vigilarLive(fn, cadaMs) {
    clearInterval(this.liveTimer);
    const tick = async () => {
      if (!this.activo || this.ultimoEstado?.estado !== "conectado") return;
      try {
        this.setLive(await fn());
      } catch {
        /* se vuelve a intentar en el siguiente tick */
      }
    };
    tick();
    this.liveTimer = setInterval(tick, cadaMs);
  }
  evento(e) {
    this.emit("evento", { plataforma: this.plataforma, ...e });
  }
  async conectar(canal) {
    await this.desconectar();
    this.canal = String(canal || "").trim().replace(/^@/, "").replace(/^https?:\/\/[^/]+\/@?/, "").split(/[/?#]/)[0];
    if (!this.canal) return;
    this.activo = true;
    this.intentos = 0;
    this.intentar();
  }
  async intentar() {
    if (!this.activo) return;
    this.estado("conectando");
    try {
      await this.abrir();
      this.intentos = 0;
    } catch (e) {
      this.reintentar(e?.message || String(e));
    }
  }
  reintentar(detalle) {
    if (!this.activo) return;
    if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT/.test(detalle)) detalle = "Sin conexión a internet";
    detalle = String(detalle).slice(0, 120);
    this.intentos++;
    const seg = Math.min(120, 5 * 2 ** Math.min(this.intentos - 1, 5));
    this.estado("esperando", `${detalle} · reintento en ${seg} s`);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.intentar(), seg * 1000);
  }
  async desconectar() {
    this.activo = false;
    clearTimeout(this.timer);
    clearInterval(this.liveTimer);
    try {
      await this.cerrar();
    } catch {
      /* nada */
    }
    if (this.canal) this.estado("apagado");
  }
  async abrir() {}
  async cerrar() {}
}
