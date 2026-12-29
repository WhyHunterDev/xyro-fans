// Xyro Club · overlays especiales. Sin librerías. Todo se configura por la URL:
//   ?t=texto&s=subtexto&c=22d3ee&c2=ff4d8d  (+ campos propios de cada overlay)
// Dentro de la app (127.0.0.1) además leen los datos de tu comunidad desde /datos.
(() => {
  const q = new URLSearchParams(location.search);
  const hex = (v, d) => {
    v = String(v || "").replace("#", "");
    return /^[0-9a-f]{6}$/i.test(v) ? "#" + v : d;
  };
  const rgb = (h) => {
    const n = parseInt(h.slice(1), 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  };
  const X = (window.XO = {
    q,
    app: location.hostname === "127.0.0.1" && !q.has("demo"),
    p(k, d = "") {
      const v = q.get(k);
      return (v == null || v.trim() === "" ? d : v).slice(0, 240);
    },
    n(k, d, min, max) {
      const v = parseFloat(q.get(k));
      return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
    },
    lista(k, d) {
      return X.p(k, d).split(/[|,]/).map((s) => s.trim()).filter(Boolean).slice(0, 40);
    },
    c1: hex(q.get("c"), "#22d3ee"),
    c2: hex(q.get("c2"), "#ff4d8d"),
    c3: hex(q.get("c3"), "#7c5cff"),
    el(tag, cls, txt) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (txt != null) e.textContent = txt;
      return e;
    },
    // Imagen con grosor (la imagen oficial del regalo que manda TikTok): copias apiladas en Z, las de atrás más oscuras.
    img3d(url, capas = 14, paso = 1.6) {
      const w = X.el("div", "i3d");
      for (let i = capas - 1; i >= 0; i--) {
        const im = new Image();
        im.src = url;
        im.alt = "";
        im.draggable = false;
        im.style.transform = `translateZ(${-i * paso}px)`;
        if (i) im.style.filter = `brightness(${(0.25 + (1 - i / capas) * 0.35).toFixed(2)})`;
        w.append(im);
      }
      return w;
    },
    // Recuerda la imagen oficial de cada regalo que llega (para las vistas previas de después).
    regaloImg(nombre, url) {
      const k = "xo-regalo-" + String(nombre || "").trim().toLowerCase();
      try {
        if (url && /^https:\/\//.test(url)) localStorage.setItem(k, url);
        return localStorage.getItem(k) || "";
      } catch {
        return url || "";
      }
    },
    // Texto con grosor real: varias capas apiladas en Z (se ve 3D al girar).
    t3d(txt, capas = 18, paso = 1.8) {
      const w = X.el("div", "t3d");
      for (let i = capas - 1; i >= 0; i--) {
        const s = X.el("span", i ? (i === capas - 1 ? "tl tb" : "tl") : "tf", txt);
        s.style.transform = `translateZ(${-i * paso}px)`;
        if (i) s.style.color = `color-mix(in srgb, var(--c3) ${Math.round(85 - (i / capas) * 55)}%, #05030c)`;
        w.append(s);
      }
      return w;
    },
    // Escala un escenario de w×h al tamaño de la fuente de OBS.
    escenario(w, h, el = document.getElementById("s")) {
      el.style.width = w + "px";
      el.style.height = h + "px";
      const fit = () => el.style.setProperty("--k", Math.min(innerWidth / w, innerHeight / h));
      addEventListener("resize", fit);
      fit();
      return el;
    },
    lienzo(c, fn) {
      const ctx = c.getContext("2d");
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const tam = () => {
        c.width = Math.round(c.clientWidth * dpr);
        c.height = Math.round(c.clientHeight * dpr);
      };
      addEventListener("resize", tam);
      tam();
      let t0 = performance.now();
      const loop = (t) => {
        fn(ctx, c.width, c.height, (t - t0) / 1000, dpr);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
    // Datos de tu comunidad (solo dentro de la app). En la web devuelve null.
    async datos() {
      if (!X.app) return null;
      try {
        return await (await fetch("/datos", { cache: "no-store" })).json();
      } catch {
        return null;
      }
    },
    rgb,
  });
  const r = document.documentElement.style;
  for (const [k, v] of [["c1", X.c1], ["c2", X.c2], ["c3", X.c3]]) {
    r.setProperty("--" + k, v);
    r.setProperty(`--${k}-rgb`, rgb(v));
  }
  if (q.has("fondo")) document.documentElement.style.background = "#0b0814";
})();
