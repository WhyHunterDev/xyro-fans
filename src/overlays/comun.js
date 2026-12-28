// Utilidades de los overlays (sin librerías).
window.XF = {
  estilo: {},
  // Cambia el morado de los overlays por el color elegido en Ajustes (sin recargar en OBS).
  ponerEstilo(e) {
    XF.estilo = e || {};
    const ac = /^#[0-9a-f]{6}$/i.test(XF.estilo.acento || "") ? XF.estilo.acento.slice(1).toLowerCase() : "a855f7";
    document.querySelectorAll("style").forEach((st) => {
      if (!st.dataset.base) st.dataset.base = st.textContent;
      st.textContent = st.dataset.base.replace(/a855f7/gi, ac);
    });
  },
  sonar(fuerte) {
    if (!XF.estilo.sonido) return;
    try {
      const ctx = XF.ctx || (XF.ctx = new AudioContext());
      const vol = Math.max(0, Math.min(1, (XF.estilo.volumen ?? 60) / 100)) * 0.25;
      (fuerte ? [660, 880, 1320] : [740, 990]).forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = f;
        const t = ctx.currentTime + i * 0.09;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.4);
      });
    } catch {}
  },
  q: new URLSearchParams(location.search),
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
  async datos() {
    try {
      return await (await fetch("/datos", { cache: "no-store" })).json();
    } catch {
      return {};
    }
  },
  escuchar(fn) {
    const es = new EventSource("/eventos");
    es.onmessage = (m) => {
      try {
        const d = JSON.parse(m.data);
        if (d.canal === "estilo") return XF.ponerEstilo(d);
        fn(d);
      } catch {}
    };
  },
};
XF.datos().then((d) => XF.ponerEstilo(d.estilo));
