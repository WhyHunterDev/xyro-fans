// Acciones del bot de moderación con la cuenta del propio streamer (Twitch y Kick).
// Los tokens los da la web (OAuth oficial) y se guardan cifrados en esta PC; la web solo los renueva.

const TWITCH = "https://api.twitch.tv/helix";
const KICK = "https://api.kick.com/public/v1";

export class BotMod {
  /** @param {{ servidor: () => string, guardar: (p: string, c: object|null) => void }} o */
  constructor(o) {
    this.servidor = o.servidor;
    this.guardar = o.guardar;
    this.cuentas = {}; // p -> { at, rt, exp (ms), id, usuario, cliente? }
  }
  cargar(cuentas) {
    this.cuentas = { ...(cuentas || {}) };
  }
  estado() {
    return Object.fromEntries(["twitch", "kick"].map((p) => [p, this.cuentas[p] ? { usuario: this.cuentas[p].usuario || "" } : null]));
  }
  conectar(p, t) {
    this.cuentas[p] = { at: t.at, rt: t.rt, exp: Date.now() + (Number(t.exp) || 3600) * 1000, id: t.id, usuario: t.usuario };
    this.guardar(p, this.cuentas[p]);
  }
  quitar(p) {
    delete this.cuentas[p];
    this.guardar(p, null);
  }
  async renovar(p) {
    const c = this.cuentas[p];
    if (!c?.rt) throw new Error("Vuelve a conectar el bot.");
    const r = await fetch(`${this.servidor()}/api/fans/conectar/${p}/renovar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rt: c.rt }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.at) {
      if (r.status === 401) this.quitar(p);
      throw new Error("El permiso del bot venció. Vuelve a conectarlo.");
    }
    Object.assign(c, { at: j.at, rt: j.rt || c.rt, exp: Date.now() + (Number(j.exp) || 3600) * 1000 });
    this.guardar(p, c);
  }
  async clienteTwitch(c) {
    if (c.cliente) return c.cliente;
    const r = await fetch("https://id.twitch.tv/oauth2/validate", { headers: { authorization: `OAuth ${c.at}` } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error("token"), { status: r.status });
    c.cliente = j.client_id;
    return c.cliente;
  }
  async pedir(p, url, opts = {}, otra = true) {
    const c = this.cuentas[p];
    if (!c) throw new Error("Bot no conectado");
    if (Date.now() > c.exp - 60_000) await this.renovar(p);
    const h = { authorization: `Bearer ${c.at}`, "content-type": "application/json", ...(opts.headers || {}) };
    try {
      if (p === "twitch") h["client-id"] = await this.clienteTwitch(c);
    } catch (e) {
      if (e.status === 401 && otra) {
        await this.renovar(p);
        return this.pedir(p, url, opts, false);
      }
      throw e;
    }
    const r = await fetch(url, { ...opts, headers: h });
    if (r.status === 401 && otra) {
      await this.renovar(p);
      return this.pedir(p, url, opts, false);
    }
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(j.message || `Error ${r.status}`);
    }
    return r.status === 204 ? {} : r.json().catch(() => ({}));
  }
  puede(p) {
    return !!this.cuentas[p];
  }
  /** e: evento de chat con id (mensaje), uid (usuario) y canalId (dueño del canal). */
  async borrar(p, e) {
    const c = this.cuentas[p];
    if (!c || !e.id) return false;
    if (p === "twitch") {
      const q = new URLSearchParams({ broadcaster_id: e.canalId || c.id, moderator_id: c.id, message_id: e.id });
      await this.pedir(p, `${TWITCH}/moderation/chat?${q}`, { method: "DELETE" });
    } else await this.pedir(p, `${KICK}/chat/${encodeURIComponent(e.id)}`, { method: "DELETE" });
    return true;
  }
  async silenciar(p, e, seg, motivo) {
    const c = this.cuentas[p];
    if (!c || !e.uid) return false;
    if (p === "twitch") {
      const q = new URLSearchParams({ broadcaster_id: e.canalId || c.id, moderator_id: c.id });
      await this.pedir(p, `${TWITCH}/moderation/bans?${q}`, {
        method: "POST",
        body: JSON.stringify({ data: { user_id: String(e.uid), duration: Math.max(1, Math.min(1209600, seg)), reason: motivo } }),
      });
    } else {
      await this.pedir(p, `${KICK}/moderation/bans`, {
        method: "POST",
        body: JSON.stringify({ broadcaster_user_id: Number(c.id), user_id: Number(e.uid), duration: Math.max(1, Math.min(10080, Math.ceil(seg / 60))), reason: motivo }),
      });
    }
    return true;
  }
  async decir(p, texto, canalId) {
    const c = this.cuentas[p];
    if (!c || !texto) return false;
    const message = String(texto).slice(0, p === "twitch" ? 450 : 450);
    if (p === "twitch") {
      await this.pedir(p, `${TWITCH}/chat/messages`, { method: "POST", body: JSON.stringify({ broadcaster_id: canalId || c.id, sender_id: c.id, message }) });
    } else {
      await this.pedir(p, `${KICK}/chat`, { method: "POST", body: JSON.stringify({ type: "user", broadcaster_user_id: Number(c.id), content: message }) });
    }
    return true;
  }
}
