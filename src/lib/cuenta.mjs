// Cuenta del creador dentro de la app (después de «Entrar con Google» en la web).
// La web entrega solo el token de acceso (dura ~1 hora; no la clave para renovarlo).
// Con él la app crea la comunidad, sube la foto y saca un código para vincularse;
// luego lo olvida y sigue con su propio token de app. Todo pasa por las reglas (RLS)
// de Supabase como si el creador lo hiciera en la web.

// Valores PÚBLICOS (los mismos que usa la web en el navegador).
export const SUPABASE_URL = process.env.XYRO_FANS_SUPABASE_URL || "https://ncksvwgvxzgylbljkzqk.supabase.co";
export const SUPABASE_KEY = "sb_publishable_6B0zdYv_udou2rK72MyDcg_qTtWoEaQ";

export const SLUG_RE = /^[a-z0-9][a-z0-9_-]{2,29}$/;
const RESERVADOS = new Set([
  "panel", "nueva", "api", "login", "admin", "app", "descargar", "explorar", "jugar", "plus", "pro", "top", "yo",
  // páginas de club.xyrostudio.net: ahí vive el enlace corto de cada comunidad (src/lib/streams.ts de la web)
  "auth", "campaigns", "creadores", "dashboard", "fans", "legal", "overlays", "streams", "xyro",
]);

/** El enlace que el creador pone en su descripción. */
export const enlaceCorto = (slug) => (RESERVADOS.has(slug) ? `https://fans.xyrostudio.net/fans/${slug}` : `https://club.xyrostudio.net/${slug}`);

/** «Luna Gamer ✨» → «luna-gamer» (para el enlace de la comunidad). */
export function slugDe(nombre) {
  let s = String(nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
  if (s.length && s.length < 3) s = (s + "-fans").slice(0, 30);
  return s;
}

export function leerToken(at) {
  try {
    const p = JSON.parse(Buffer.from(String(at).split(".")[1], "base64url").toString("utf8"));
    if (!p.sub || !p.exp) return null;
    const m = p.user_metadata || {};
    return {
      uid: p.sub,
      vence: p.exp * 1000,
      email: p.email || "",
      nombre: m.full_name || m.name || "",
      foto: m.avatar_url || m.picture || "",
    };
  } catch {
    return null;
  }
}

/** Funciones del pase de jugador: no llevan sesión, el pase va dentro. */
export async function rpcJugador(fn, body, espera = 12_000) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(espera),
  });
  if (!r.ok) throw Object.assign(new Error(`Error ${r.status}`), { status: r.status });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

export class Cuenta {
  constructor(at) {
    this.at = at;
    this.info = leerToken(at);
  }
  get valida() {
    return !!this.info && this.info.vence > Date.now() + 30_000;
  }
  async req(ruta, { method = "GET", body, headers = {}, crudo = false } = {}) {
    if (!this.valida) throw Object.assign(new Error("Tu sesión venció. Vuelve a entrar con Google."), { status: 401 });
    const r = await fetch(SUPABASE_URL + ruta, {
      method,
      headers: {
        apikey: SUPABASE_KEY,
        authorization: `Bearer ${this.at}`,
        ...(crudo ? {} : { "content-type": "application/json" }),
        ...headers,
      },
      body: crudo ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
    const txt = await r.text();
    let data = null;
    try {
      data = txt ? JSON.parse(txt) : null;
    } catch {
      data = txt;
    }
    if (!r.ok) throw Object.assign(new Error(data?.message || data?.error || `Error ${r.status}`), { status: r.status, code: data?.code });
    return data;
  }
  async miComunidad() {
    const rows = await this.req(`/rest/v1/comunidades?owner_id=eq.${this.info.uid}&select=id,slug,nombre,foto_url`);
    return rows?.[0] ?? null;
  }
  async slugLibre(slug) {
    if (!SLUG_RE.test(slug) || RESERVADOS.has(slug)) return false;
    const rows = await this.req(`/rest/v1/comunidades?slug=eq.${encodeURIComponent(slug)}&select=id`);
    return !rows?.length;
  }
  async subirFoto(buffer, ext = "jpg") {
    const ruta = `${this.info.uid}/${Date.now()}-comunidad.${ext}`;
    await this.req(`/storage/v1/object/fans/${ruta}`, {
      method: "POST",
      crudo: true,
      body: buffer,
      headers: { "content-type": ext === "png" ? "image/png" : "image/jpeg", "cache-control": "3600" },
    });
    return `${SUPABASE_URL}/storage/v1/object/public/fans/${ruta}`;
  }
  async crearComunidad({ nombre, slug, foto_url }) {
    const rows = await this.req("/rest/v1/comunidades", {
      method: "POST",
      headers: { prefer: "return=representation" },
      body: { owner_id: this.info.uid, nombre, slug, foto_url: foto_url || null, idioma: "es" },
    });
    return rows?.[0] ?? null;
  }
  /** Pase de jugador: sirve para jugar aunque no tenga comunidad. */
  entrarJugador(equipo) {
    return this.req("/rest/v1/rpc/fans_jugador_entrar", { method: "POST", body: { p_equipo: equipo } });
  }
  nuevoCodigo() {
    return this.req("/rest/v1/rpc/fans_app_nuevo_codigo", { method: "POST", body: {} });
  }
}
