// Packs temáticos de Xyro Club: mismos colores, letra, partículas y adornos en todas las piezas
// (marco de cámara, chat, alertas y pantallas). Se elige con ?pack=neon|infierno|hielo|sakura.
// Va después de xo.js. Los colores del pack se pueden cambiar con ?c= y ?c2= como siempre.
(() => {
  const PACKS = {
    neon: { nombre: "Neón Cyber", c1: "#00f0ff", c2: "#ff2bd6", c3: "#7c3aed", fondo: "#04020d", part: "datos", letra: '"Bahnschrift","Segoe UI",sans-serif', titulo: '"Bahnschrift","Arial Black",sans-serif', icono: "⚡" },
    infierno: { nombre: "Infierno", c1: "#ffb000", c2: "#ff2a00", c3: "#8a0f00", fondo: "#0a0302", part: "brasas", letra: '"Bahnschrift","Segoe UI",sans-serif', titulo: '"Impact","Arial Black",sans-serif', icono: "🔥" },
    hielo: { nombre: "Cristal Ártico", c1: "#a5f3ff", c2: "#5b8cff", c3: "#1e3a8a", fondo: "#020814", part: "nieve", letra: '"Segoe UI Variable","Segoe UI",sans-serif', titulo: '"Bahnschrift","Arial Black",sans-serif', icono: "❄️" },
    sakura: { nombre: "Sakura", c1: "#ffc2df", c2: "#ff5fa2", c3: "#b45309", fondo: "#12060c", part: "petalos", letra: '"Segoe UI Variable","Segoe UI",sans-serif', titulo: '"Georgia","Times New Roman",serif', icono: "🌸" },
    oro: { nombre: "Obsidiana Dorada", c1: "#f3e5ab", c2: "#d4af37", c3: "#6b5310", fondo: "#0b0a0d", part: "polvo", letra: '"Segoe UI Variable","Segoe UI",sans-serif', titulo: '"Georgia","Times New Roman",serif', icono: "👑" },
    astral: { nombre: "Eclipse Astral", c1: "#ff9e44", c2: "#a855f7", c3: "#3b0764", fondo: "#090517", part: "estrellas", letra: '"Segoe UI Variable","Segoe UI",sans-serif', titulo: '"Bahnschrift","Arial Black",sans-serif', icono: "🌙" },
    mecha: { nombre: "Mecha Carbono", c1: "#ff5500", c2: "#94a3b8", c3: "#1f2937", fondo: "#111318", part: "chispas", letra: '"Bahnschrift","Segoe UI",sans-serif', titulo: '"Bahnschrift","Arial Black",sans-serif', icono: "⚙️" },
    // Exclusivos de comunidades de nivel 3 (pro: true). «marca» usa los colores y el logo de cada comunidad.
    trono: { pro: true, nombre: "Trono Estelar", c1: "#ffe7a3", c2: "#8b5cff", c3: "#2e1065", fondo: "#07051a", part: "estrellas", letra: '"Segoe UI Variable","Segoe UI",sans-serif', titulo: '"Georgia","Times New Roman",serif', icono: "👑" },
    prisma: { pro: true, nombre: "Prisma Vivo", c1: "#9ff5ff", c2: "#ff8be0", c3: "#6d5bff", fondo: "#080714", part: "prismas", letra: '"Segoe UI Variable","Segoe UI",sans-serif', titulo: '"Bahnschrift","Arial Black",sans-serif', icono: "💎" },
    marca: { pro: true, nombre: "Tu marca", c1: "#ff4d8d", c2: "#7c5cff", c3: "#1e1b4b", fondo: "#08060f", part: "prismas", letra: '"Segoe UI Variable","Segoe UI",sans-serif', titulo: '"Bahnschrift","Arial Black",sans-serif', icono: "⭐" },
    selva: { nombre: "Selva Bioluminiscente", c1: "#10f2b4", c2: "#a3e635", c3: "#064e3b", fondo: "#051412", part: "esporas", letra: '"Segoe UI Variable","Segoe UI",sans-serif', titulo: '"Bahnschrift","Arial Black",sans-serif', icono: "🍃" },
  };
  const id = PACKS[XO.p("pack")] ? XO.p("pack") : "neon";
  const P = { ...PACKS[id], id };
  const r = document.documentElement.style;
  const poner = (k, v) => {
    r.setProperty("--" + k, v);
    r.setProperty(`--${k}-rgb`, XO.rgb(v));
  };
  if (!XO.q.get("c")) { XO.c1 = P.c1; poner("c1", P.c1); }
  if (!XO.q.get("c2")) { XO.c2 = P.c2; poner("c2", P.c2); }
  if (!XO.q.get("c3")) { XO.c3 = P.c3; poner("c3", P.c3); }
  r.setProperty("--f", P.letra);
  r.setProperty("--fx", P.titulo);
  r.setProperty("--fondo", P.fondo);
  document.documentElement.classList.add("pk-" + id);

  // Partículas del pack sobre un canvas. zona(x,y,w,h) opcional: solo dibuja donde devuelve true.
  const GLIFOS = [..."01アイウエオカキクケコｱｲｳ<>/#$"];
  function particulas(canvas, opc = {}) {
    const N = Math.round((opc.n || 70) * (P.part === "datos" ? 0.45 : P.part === "petalos" ? 0.6 : 1)), zona = opc.zona;
    const ps = [];
    const nueva = (w, h, inicio) => {
      const p = { x: Math.random() * w, y: inicio ? Math.random() * h : 0, v: 0.3 + Math.random(), s: 0.5 + Math.random(), a: Math.random() * 6.28, f: Math.random() * 6.28, g: "" };
      if (P.part === "brasas") p.y = inicio ? Math.random() * h : h + 10;
      if (P.part === "polvo" || P.part === "esporas") p.y = inicio ? Math.random() * h : h + 10;
      if (P.part === "estrellas") { p.y = Math.random() * h; p.x = inicio ? Math.random() * w : -10; }
      if (P.part === "chispas") { p.y = inicio ? Math.random() * h : -10; }
      if (P.part === "datos") p.g = GLIFOS[(Math.random() * GLIFOS.length) | 0];
      return p;
    };
    const c1 = XO.rgb(XO.c1), c2 = XO.rgb(XO.c2);
    XO.lienzo(canvas, (x, w, h, t, dpr) => {
      x.clearRect(0, 0, w, h);
      if (!ps.length) for (let i = 0; i < N; i++) ps.push(nueva(w, h, true));
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        const k = dpr * (opc.escala || 1) * Math.max(0.3, Math.min(1.4, Math.min(w, h) / (dpr * 720)));
        if (P.part === "polvo" || P.part === "esporas") {
          p.y -= p.v * (P.part === "polvo" ? 0.35 : 0.6) * k;
          p.x += Math.sin(t * 0.7 + p.f) * 0.35 * k;
          if (p.y < -20) p.y = h + 10;
        } else if (P.part === "prismas") {
          p.y -= p.v * 0.5 * k;
          p.x += Math.sin(t * 0.6 + p.f) * 0.5 * k;
          p.a += 0.012 * p.v;
          if (p.y < -20) p.y = h + 10;
        } else if (P.part === "estrellas") {
          p.x += p.v * 0.15 * k;
          if (p.x > w + 10) p.x = -10;
        } else if (P.part === "chispas") {
          p.x += (p.v * 3 + 1) * k * (p.f > 3.14 ? 1 : -1);
          p.y += (p.v * 4 + 2) * k;
        } else if (P.part === "brasas") {
          p.y -= p.v * 1.6 * k;
          p.x += Math.sin(t * 2 + p.f) * 0.6 * k;
        } else if (P.part === "datos") {
          p.y += p.v * 2.2 * k;
          if (Math.random() < 0.02) p.g = GLIFOS[(Math.random() * GLIFOS.length) | 0];
        } else if (P.part === "nieve") {
          p.y += p.v * 0.9 * k;
          p.x += Math.sin(t + p.f) * 0.5 * k;
        } else {
          p.y += p.v * 1.1 * k;
          p.x += (Math.sin(t * 0.8 + p.f) * 0.9 + 0.5) * k;
          p.a += 0.02 * p.v;
        }
        if (p.y < -20 || p.y > h + 20 || p.x > w + 20 || p.x < -20) { ps[i] = nueva(w, h, false); continue; }
        if (zona && !zona(p.x / w, p.y / h)) continue;
        const s = p.s * k;
        if (P.part === "polvo") {
          const br = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + p.f * 3));
          x.fillStyle = `rgba(${c1},${br * 0.8})`;
          x.fillRect(p.x, p.y, 1.6 * s + 0.6, 1.6 * s + 0.6);
          if (br > 0.92) { x.fillStyle = `rgba(255,250,230,${br})`; x.fillRect(p.x - 3 * s, p.y, 7 * s, 1); x.fillRect(p.x, p.y - 3 * s, 1, 7 * s); }
          continue;
        }
        if (P.part === "prismas") {
          const r = (5 + 7 * p.s) * s, br = 0.35 + 0.65 * Math.abs(Math.sin(p.a * 2));
          const pt = (j) => [p.x + Math.cos(p.a + j * 2.094) * r, p.y + Math.sin(p.a + j * 2.094) * r * 0.9];
          for (let j = 0; j < 3; j++) {
            const [ax, ay] = pt(j), [bx, by] = pt(j + 1);
            x.fillStyle = `rgba(${[c1, c2, "255,255,255"][j]},${br * [0.75, 0.6, 0.85][j]})`;
            x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(ax, ay); x.lineTo(bx, by); x.fill();
          }
          continue;
        }
        if (P.part === "estrellas") {
          const br = 0.3 + 0.7 * Math.abs(Math.sin(t * (0.6 + p.v) + p.f));
          x.fillStyle = p.v > 1.15 ? `rgba(${c1},${br})` : `rgba(240,230,255,${br})`;
          x.beginPath(); x.arc(p.x, p.y, (0.6 + p.s * 0.9) * s, 0, 6.28); x.fill();
          continue;
        }
        if (P.part === "chispas") {
          const dx = (p.v * 3 + 1) * (p.f > 3.14 ? 1 : -1), dy = p.v * 4 + 2;
          x.strokeStyle = `rgba(${c1},.9)`; x.lineWidth = 1.4 * s;
          x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - dx * 4 * s, p.y - dy * 4 * s); x.stroke();
          x.fillStyle = "rgba(255,240,200,.95)"; x.fillRect(p.x - 1, p.y - 1, 2.2 * s, 2.2 * s);
          continue;
        }
        if (P.part === "esporas") {
          const br = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + p.f));
          const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, 7 * s);
          g.addColorStop(0, `rgba(230,255,240,${br})`); g.addColorStop(0.35, `rgba(${p.v > 1 ? c2 : c1},${br * 0.7})`); g.addColorStop(1, `rgba(${c1},0)`);
          x.fillStyle = g; x.fillRect(p.x - 7 * s, p.y - 7 * s, 14 * s, 14 * s);
          continue;
        }
        if (P.part === "brasas") {
          const vida = Math.min(1, p.y / h + 0.2);
          const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, 6 * s);
          g.addColorStop(0, `rgba(255,240,200,${vida})`);
          g.addColorStop(0.3, `rgba(${c1},${vida * 0.9})`);
          g.addColorStop(1, `rgba(${c2},0)`);
          x.fillStyle = g;
          x.fillRect(p.x - 6 * s, p.y - 6 * s, 12 * s, 12 * s);
        } else if (P.part === "datos") {
          x.font = `${Math.round(14 * s + 8)}px Consolas, monospace`;
          x.fillStyle = `rgba(${p.v > 0.9 ? c2 : c1},${0.18 + p.s * 0.25})`;
          x.fillText(p.g, p.x, p.y);
        } else if (P.part === "nieve") {
          x.fillStyle = `rgba(235,250,255,${0.4 + p.s * 0.5})`;
          x.beginPath();
          x.arc(p.x, p.y, 1.5 * s + 0.8, 0, 6.28);
          x.fill();
          if (p.s > 1.2) {
            x.strokeStyle = `rgba(${c1},.6)`;
            x.lineWidth = 1;
            for (let j = 0; j < 3; j++) {
              const an = j * 1.047 + t * 0.3;
              x.beginPath();
              x.moveTo(p.x - Math.cos(an) * 5 * s, p.y - Math.sin(an) * 5 * s);
              x.lineTo(p.x + Math.cos(an) * 5 * s, p.y + Math.sin(an) * 5 * s);
              x.stroke();
            }
          }
        } else {
          x.save();
          x.translate(p.x, p.y);
          x.rotate(p.a);
          x.scale(1, Math.abs(Math.sin(p.a * 1.3)) * 0.7 + 0.3);
          x.fillStyle = `rgba(${p.v > 1 ? c2 : c1},.85)`;
          x.beginPath();
          x.ellipse(0, 0, 7 * s, 4 * s, 0, 0, 6.28);
          x.fill();
          x.restore();
        }
      }
    });
  }

  // Adorno de esquina por pack (SVG). lado: 0 arriba-izq, 1 arriba-der, 2 abajo-der, 3 abajo-izq
  const SVG = {
    neon: `<svg viewBox="0 0 120 120"><path d="M6 60V18L18 6h42" fill="none" stroke="var(--c1)" stroke-width="6"/><path d="M20 34V22l2-2h12M6 78v10M78 6h10" fill="none" stroke="var(--c2)" stroke-width="4"/><rect x="40" y="16" width="14" height="4" fill="var(--c2)"/><circle cx="18" cy="18" r="4" fill="#fff"/></svg>`,
    infierno: `<svg viewBox="0 0 120 120"><defs><linearGradient id="gi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="var(--c1)"/><stop offset="1" stop-color="var(--c2)"/></linearGradient></defs><path d="M4 70 C4 30 14 10 6 2 C30 10 50 6 70 4 C50 16 26 22 22 36 C18 48 14 58 4 70Z" fill="url(#gi)"/><path d="M8 46 L2 38 L12 40Z M40 8 L36 0 L48 6Z" fill="var(--c2)"/><path d="M16 30 q8 -12 22 -16" stroke="#fff6" stroke-width="2" fill="none"/></svg>`,
    hielo: `<svg viewBox="0 0 120 120"><defs><linearGradient id="gh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="var(--c1)"/><stop offset="1" stop-color="var(--c2)" stop-opacity=".6"/></linearGradient></defs><g fill="url(#gh)" stroke="#fff" stroke-width=".8" stroke-opacity=".7"><path d="M4 4 L16 62 L10 66 L2 10Z"/><path d="M4 4 L62 16 L66 10 L10 2Z"/><path d="M4 4 L40 40 L34 44 L2 8Z" opacity=".9"/><path d="M8 20 L26 30 L12 34Z"/><path d="M20 8 L30 26 L34 12Z"/><path d="M4 4 L22 84 L16 86Z" opacity=".55"/><path d="M4 4 L84 22 L86 16Z" opacity=".55"/></g><circle cx="8" cy="8" r="3" fill="#fff"/></svg>`,
    sakura: `<svg viewBox="0 0 120 120"><path d="M6 80 V20 Q6 6 20 6 H80" fill="none" stroke="var(--c3)" stroke-width="5"/><path d="M14 70 V26 Q14 14 26 14 H70" fill="none" stroke="#f5d08a" stroke-width="2"/><g transform="translate(22 22)"><g fill="var(--c1)" stroke="var(--c2)" stroke-width="1.2"><ellipse cx="0" cy="-11" rx="7" ry="11"/><ellipse cx="0" cy="-11" rx="7" ry="11" transform="rotate(72)"/><ellipse cx="0" cy="-11" rx="7" ry="11" transform="rotate(144)"/><ellipse cx="0" cy="-11" rx="7" ry="11" transform="rotate(216)"/><ellipse cx="0" cy="-11" rx="7" ry="11" transform="rotate(288)"/></g><circle r="4" fill="#f5d08a"/></g></svg>`,
    oro: `<svg viewBox="0 0 120 120"><defs><linearGradient id="go" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6d5"/><stop offset=".4" stop-color="var(--c2)"/><stop offset="1" stop-color="#5c4510"/></linearGradient></defs><path d="M4 70V20Q4 4 20 4h50" fill="none" stroke="url(#go)" stroke-width="7"/><path d="M16 56V26q0-10 10-10h30" fill="none" stroke="url(#go)" stroke-width="2"/><path d="M4 4l22 22" stroke="url(#go)" stroke-width="3"/><rect x="18" y="18" width="16" height="16" transform="rotate(45 26 26)" fill="url(#go)" stroke="#fff6d5" stroke-width="1"/><circle cx="4" cy="74" r="3" fill="var(--c2)"/><circle cx="74" cy="4" r="3" fill="var(--c2)"/></svg>`,
    astral: `<svg viewBox="0 0 120 120"><g fill="none" stroke="var(--c1)" stroke-width="2.5"><circle cx="26" cy="26" r="22" stroke-dasharray="10 6"><animateTransform attributeName="transform" type="rotate" from="0 26 26" to="360 26 26" dur="20s" repeatCount="indefinite"/></circle><circle cx="26" cy="26" r="14" stroke="var(--c2)"/></g><circle cx="26" cy="26" r="8" fill="var(--c2)"/><circle cx="30" cy="23" r="7" fill="#090517"/><path d="M4 60V8M8 4h52" stroke="var(--c2)" stroke-width="3"/><circle cx="48" cy="26" r="2.5" fill="#fff"/></svg>`,
    mecha: `<svg viewBox="0 0 120 120"><path d="M4 4h56l-10 10H14v36L4 60Z" fill="#2a2f38" stroke="var(--c2)" stroke-width="2"/><path d="M8 8h44l-6 6H14v30l-6 6Z" fill="none" stroke="var(--c1)" stroke-width="3"/><rect x="62" y="6" width="26" height="6" fill="var(--c1)" transform="skewX(-30)"/><rect x="6" y="64" width="6" height="22" fill="var(--c1)"/><circle cx="20" cy="20" r="4" fill="#94a3b8" stroke="#111318" stroke-width="2"/></svg>`,
    trono: `<svg viewBox="0 0 120 120"><defs><linearGradient id="gt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset=".4" stop-color="var(--c1)"/><stop offset="1" stop-color="#8a6a1a"/></linearGradient></defs><path d="M5 84V24Q5 5 24 5h60" fill="none" stroke="url(#gt)" stroke-width="6" stroke-linecap="round"/><path d="M16 66V28q0-12 12-12h38" fill="none" stroke="var(--c2)" stroke-width="2.5"/><g transform="translate(29 29) rotate(-45)"><path d="M-22 12-26-10-13-1 0-20 13-1 26-10 22 12Z" fill="url(#gt)" stroke="#5c4510" stroke-width="1"/><path d="M-13-1 0-20v32h-22l-4-22Z" fill="#fff" opacity=".28"/><path d="M0-9 5-2 0 6-5-2Z" fill="var(--c2)"/><path d="M0-9 5-2H-5Z" fill="#fff" opacity=".7"/><circle cy="-22" r="3" fill="#fff"/></g><circle cx="88" cy="5" r="3.5" fill="var(--c1)"/><circle cx="5" cy="88" r="3.5" fill="var(--c1)"/></svg>`,
    prisma: `<svg viewBox="0 0 120 120"><g stroke="#fff" stroke-opacity=".7" stroke-width=".7"><path d="M4 4 34 22 22 34Z" fill="#fff" fill-opacity=".9"/><path d="M4 4 22 34 10 62Z" fill="var(--c1)" fill-opacity=".85"/><path d="M4 4 34 22 62 10Z" fill="var(--c2)" fill-opacity=".85"/><path d="M34 22 62 10 92 14 58 26Z" fill="var(--c3)" fill-opacity=".75"/><path d="M22 34 10 62 14 92 26 58Z" fill="var(--c3)" fill-opacity=".75"/><path d="M34 22 58 26 40 40Z" fill="var(--c1)" fill-opacity=".6"/><path d="M22 34 26 58 40 40Z" fill="var(--c2)" fill-opacity=".6"/><path d="M34 22 22 34 40 40Z" fill="#fff" fill-opacity=".5"/></g><path d="M46 46 50 40 54 46 50 56Z" fill="#fff"><animate attributeName="opacity" values="1;.2;1" dur="2.2s" repeatCount="indefinite"/></path></svg>`,
    marca: `<svg viewBox="0 0 120 120"><defs><linearGradient id="gm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="var(--c1)"/><stop offset="1" stop-color="var(--c2)"/></linearGradient></defs><path d="M4 92V22L22 4h70L78 16H30L16 30v48Z" fill="url(#gm)"/><path d="M4 92V22L22 4h70l-6 5H25L9 25v60Z" fill="#fff" opacity=".35"/><path d="M34 26h30l-6 6H37l-5 5v21l-6 6V34Z" fill="var(--c2)" opacity=".85"/><circle cx="36" cy="36" r="4" fill="#fff"><animate attributeName="opacity" values="1;.3;1" dur="2s" repeatCount="indefinite"/></circle></svg>`,
    selva: `<svg viewBox="0 0 120 120"><path d="M4 80 C14 50 6 30 20 18 C32 8 54 12 80 4" fill="none" stroke="#0f3d2e" stroke-width="7" stroke-linecap="round"/><path d="M4 80 C14 50 6 30 20 18 C32 8 54 12 80 4" fill="none" stroke="var(--c2)" stroke-width="2" stroke-linecap="round"/><path d="M22 18c8-12 22-10 24-2-10 6-18 6-24 2Z" fill="var(--c2)"/><path d="M12 40c-10-6-8-20 0-22 4 10 4 16 0 22Z" fill="var(--c1)"/><circle cx="42" cy="12" r="4" fill="var(--c1)"><animate attributeName="opacity" values="1;.3;1" dur="2.4s" repeatCount="indefinite"/></circle><circle cx="8" cy="58" r="3.5" fill="var(--c1)"><animate attributeName="opacity" values=".3;1;.3" dur="2s" repeatCount="indefinite"/></circle></svg>`,
  };
  function esquinas(caja, tam) {
    [0, 1, 2, 3].forEach((i) => {
      const e = XO.el("div", "pk-esq pk-esq" + i);
      e.innerHTML = SVG[id];
      e.style.width = e.style.height = tam + "px";
      caja.append(e);
    });
  }
  // Canal en vivo dentro de la app (chat y alertas). En la web devuelve false y cada pieza usa su demo.
  function enVivo(fn) {
    if (!XO.app || XO.q.has("anidado") || XO.q.has("editor")) return false;
    const es = new EventSource("/eventos");
    es.onmessage = (m) => {
      try {
        fn(JSON.parse(m.data));
      } catch {}
    };
    return true;
  }
  // Marca de la comunidad (desde el nivel 1): colores, logo y sonidos de la comunidad. Se lee una vez al abrir.
  // En la web la comunidad va en ?de=slug; en la app sale sola. En vistas previas nada se bloquea.
  const previa = XO.q.has("editor") || XO.q.has("anidado") || XO.q.has("demo");
  async function leerPro() {
    // Vista previa del editor: colores y logo aún sin guardar.
    if (previa && /^(https:\/\/[a-z0-9]+\.supabase\.co\/storage\/|blob:)/.test(XO.p("logo"))) return { activo: true, marca: { logo: XO.p("logo"), sonidos: {} } };
    const de = XO.p("de") || (await XO.datos())?.comunidad?.slug;
    if (!de) return P.pro && !previa ? { activo: false } : null;
    try {
      const r = await fetch(`${XO.app || location.hostname === "127.0.0.1" ? "https://fans.xyrostudio.net" : ""}/api/fans/pro?c=${encodeURIComponent(de)}`);
      return r.ok ? await r.json() : null;
    } catch {
      return null; // sin internet no se castiga a nadie
    }
  }
  const pro = leerPro().then((e) => {
    if (P.pro && !previa && e && !e.activo) {
      document.documentElement.classList.add("pk-cerrado");
      const c = XO.el("div", "pk-candado", "👑 Este pack se abre en el nivel 3 de la comunidad");
      document.body.append(c);
      return null;
    }
    const m = e?.marca ?? null;
    // «Tu marca» se vuelve a abrir una vez con los colores guardados: así todas las piezas nacen con ellos.
    if (m && id === "marca" && !XO.q.get("c") && !XO.q.get("c2")) {
      const u = new URL(location.href);
      u.searchParams.set("c", m.c1.slice(1));
      u.searchParams.set("c2", m.c2.slice(1));
      location.replace(u);
      return null;
    }
    return m ? { ...m, logo: m.logo || (id === "marca" ? e.foto : null) } : null;
  });
  window.XP = { ...P, PACKS, pro, particulas, esquinas, enVivo };
})();
