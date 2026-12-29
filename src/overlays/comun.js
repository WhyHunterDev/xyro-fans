// Utilidades de los overlays (sin librerías). El diseño de cada overlay se guarda en la app
// y llega por /datos y por el canal «estilo»; con ?demo=1 muestran datos de ejemplo (vista previa).
const BASE_OV = { acento: "#a855f7", acento2: "#ec4899", estilo: "cristal", fuente: "Segoe UI", escala: 100, radio: 22, opacidad: 90, animacion: "suave" };
const DEMO_FANS = [["Luna", 12], ["Diego_GG", 9], ["Valeria", 8], ["ElPapu", 6], ["Mika", 5], ["Bruno", 4], ["Sofi", 3], ["Teo", 3], ["Abril", 2], ["Nico", 2]];
const demoTop = (k) => DEMO_FANS.map(([a, n], i) => ({ puesto: i + 1, alias: a, foto_url: null, nivel: n, puntos: Math.round((2400 - i * 210) * k) }));
const DEMO = {
  comunidad: { slug: "tu-comunidad", nombre: "Tu comunidad" },
  servidor: "https://fans.xyrostudio.net",
  fans: 1284,
  tops: { hoy: { activos: demoTop(1), vistas: demoTop(0.6), apoyos: demoTop(1.8) }, siempre: { activos: demoTop(12), vistas: demoTop(8), apoyos: demoTop(15) } },
  metas: [{ titulo: "5,000 puntos esta semana", recompensa: "Live especial de 4 horas", objetivo: 5000, progreso: 3460, aportantes: 87, hasta: new Date(Date.now() + 3 * 864e5).toISOString() }],
};
const hexRgb = (h) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || "");
  const n = parseInt(m ? m[1] : "a855f7", 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};
const FUENTES = ["Segoe UI", "Bahnschrift", "Arial Black", "Trebuchet MS", "Impact", "Consolas", "Georgia"];

window.XF = {
  q: new URLSearchParams(location.search),
  get id() {
    const id = this.q.get("id");
    if (id) return id;
    const f = location.pathname.split("/").pop();
    return f === "top" ? (this.q.get("forma") === "horizontal" ? "top_h" : "top_v") : f;
  },
  demo: new URLSearchParams(location.search).has("demo"),
  cfg: { ...BASE_OV },
  estilo: {},
  alCambiar: [],
  el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  },
  av(nombre, foto) {
    const a = XF.el("span", "av");
    if (foto && /^https:\/\//.test(foto)) a.style.backgroundImage = `url("${foto.replace(/["\\]/g, "")}")`;
    else a.textContent = (nombre || "?").trim().charAt(0).toUpperCase();
    return a;
  },
  enlace(d) {
    return d?.comunidad ? String(d.enlace || `${d.servidor || ""}/fans/${d.comunidad.slug}`).replace(/^https?:\/\//, "") : "";
  },
  async datos() {
    if (XF.demo) return { ...DEMO, estilo: XF.estilo };
    try {
      return await (await fetch("/datos", { cache: "no-store" })).json();
    } catch {
      return {};
    }
  },
  ponerEstilo(e) {
    XF.estilo = e || {};
    const c = { ...BASE_OV, ...((XF.estilo.overlays || {})[XF.id] || {}) };
    XF.cfg = c;
    const r = document.documentElement.style;
    r.setProperty("--ac", c.acento);
    r.setProperty("--ac-rgb", hexRgb(c.acento));
    r.setProperty("--ac2", c.acento2);
    r.setProperty("--ac2-rgb", hexRgb(c.acento2));
    r.setProperty("--op", String(Math.max(0, Math.min(100, c.opacidad)) / 100));
    r.setProperty("--r", `${Math.max(0, Math.min(48, c.radio))}px`);
    r.setProperty("--font", `"${FUENTES.includes(c.fuente) ? c.fuente : "Segoe UI"}", "Segoe UI", system-ui, sans-serif`);
    document.body.style.zoom = String(Math.max(40, Math.min(200, c.escala)) / 100);
    document.body.className = document.body.className.replace(/\b[ea]-\S+/g, "").trim();
    document.body.classList.add(`e-${c.estilo}`, `a-${c.animacion}`);
    for (const fn of XF.alCambiar) fn(c);
  },
  sonar(fuerte) {
    const c = XF.cfg;
    if (!c.sonido || XF.demo) return;
    try {
      const ctx = XF.ctx || (XF.ctx = new AudioContext());
      const vol = Math.max(0, Math.min(1, (c.volumen ?? 60) / 100)) * 0.25;
      (fuerte ? [660, 880, 1320] : [740, 990]).forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = f;
        const t = ctx.currentTime + i * 0.09;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.4);
      });
    } catch {}
  },
  oyentes: [],
  escuchar(fn) {
    XF.oyentes.push(fn);
  },
};
document.body.classList.add("e-cristal", "a-suave");
fetch("/datos", { cache: "no-store" })
  .then((r) => r.json())
  .then((d) => XF.ponerEstilo(d.estilo))
  .catch(() => XF.ponerEstilo({}));
// Los navegadores abren pocas conexiones por sitio: solo una página «madre» escucha el canal en vivo.
// Las vistas previas (demo/editor) y los overlays dentro de una escena reciben todo por postMessage.
XF.porMensaje = XF.demo || XF.q.has("editor") || XF.q.has("anidado");
XF.recibir = (d) => {
  if (!d || typeof d !== "object") return;
  for (const f of document.querySelectorAll("iframe")) f.contentWindow?.postMessage(d, "*");
  if (d.canal === "estilo") return XF.ponerEstilo(d);
  if (XF.demo && d.canal !== "escena") return;
  for (const fn of XF.oyentes) fn(d);
};
if (XF.porMensaje) {
  addEventListener("message", (ev) => {
    if (ev.source === window.parent) XF.recibir(ev.data);
  });
} else {
  const es = new EventSource("/eventos");
  es.onmessage = (m) => {
    try {
      XF.recibir(JSON.parse(m.data));
    } catch {}
  };
}
