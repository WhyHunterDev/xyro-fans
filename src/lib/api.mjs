// Llamadas al servidor de Xyro Club (la web). Usa fetch de Node/Electron.
export class Api {
  constructor(config, version) {
    this.config = config;
    this.version = version;
  }
  async req(ruta, { method = "GET", body, auth = true } = {}) {
    const headers = { "content-type": "application/json", "x-xyro-fans-app": this.version };
    if (auth) {
      const t = this.config.token;
      if (!t) throw Object.assign(new Error("Sin vincular"), { status: 401 });
      headers.authorization = `Bearer ${t}`;
    }
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 15000);
    try {
      const r = await fetch(this.config.servidor + ruta, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl.signal,
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(data.error || `Error ${r.status}`), { status: r.status });
      return data;
    } finally {
      clearTimeout(to);
    }
  }
  vincular(codigo, equipo) {
    return this.req("/api/fans/app/vincular", { method: "POST", auth: false, body: { codigo, equipo, version: this.version } });
  }
  nivel(slug) {
    return this.req(`/api/fans/nivel?c=${encodeURIComponent(slug)}`, { auth: false });
  }
  yo() {
    return this.req("/api/fans/app/yo");
  }
  canal(plataforma, usuario) {
    return this.req("/api/fans/app/canal", { method: "POST", body: { plataforma, usuario } });
  }
  accion(accion, datos = {}) {
    return this.req("/api/fans/app/accion", { method: "POST", body: { accion, datos } });
  }
  vault(accion, datos = {}) {
    return this.req("/api/fans/app/vault", { method: "POST", body: { accion, datos } });
  }
  juego(accion, datos = {}) {
    return this.req("/api/fans/app/juego", { method: "POST", body: { accion, datos } });
  }
  xyrito(accion, datos = {}) {
    return this.req("/api/fans/app/xyrito", { method: "POST", body: { accion, datos } });
  }
  personaje(accion, datos = {}) {
    return this.req("/api/fans/app/personaje", { method: "POST", body: { accion, datos } });
  }
  videos(accion, datos = {}) {
    return this.req("/api/fans/app/videos", { method: "POST", body: { accion, datos } });
  }
  mision(accion, datos = {}) {
    return this.req("/api/fans/app/mision", { method: "POST", body: { accion, datos } });
  }
  /** Horas en vivo de TikTok para el top de creadores. */
  vivo() {
    return this.req("/api/fans/app/vivo", { method: "POST", body: {} });
  }
  eventos(eventos) {
    return this.req("/api/fans/eventos", { method: "POST", body: { eventos } });
  }
}
