// Xyrito: la mascota de la comunidad (nombre, color, evolución y enlace para OBS).
// El lobo se dibuja en /overlay/x/xyrito, el mismo que sale en el live y en la web.
"use strict";
(() => {
  const ETAPAS = [["Cachorro", 0], ["Joven", 500], ["Adulto", 5000], ["Alfa", 25000], ["Legendario", 100000]];
  const COLORES = { cian: "#22d3ee", violeta: "#a855f7", rosa: "#ff4d9d", fuego: "#ff5a2c", dorado: "#fbbf24", verde: "#34d873" };
  const AURAS = [["", "Sin aura"], ["neon", "Neón"], ["fuego", "Fuego"], ["galaxia", "Galaxia"]];
  const BASE = { nombre: "Xyrito", color: "cian", etapa: 1, xp: 0, desde: 0, hasta: 500, hoy: 0 };
  let color = null; // color elegido y aún sin guardar
  let aura = localStorage.getItem("xs-xy-aura") || "";
  const M = () => E?.mascota || BASE;

  function marco(caja, q) {
    const src = `${E.overlay}/overlay/x/xyrito?${q}`;
    if (caja.dataset.src === src) return;
    caja.dataset.src = src;
    const f = document.createElement("iframe");
    f.src = src;
    f.title = "Xyrito";
    f.setAttribute("scrolling", "no");
    caja.replaceChildren(f);
  }
  const url = (extra) => new URLSearchParams({ ...(aura ? { aura } : {}), ...extra }).toString();
  const falta = (m) => (m.hasta ? `Faltan ${fmt(Math.max(0, m.hasta - m.xp))} puntos para ser ${ETAPAS[m.etapa][0]}` : "¡Llegó a su forma final!");
  const pct = (m) => (m.hasta ? Math.min(100, Math.max(3, ((m.xp - m.desde) / (m.hasta - m.desde)) * 100)) : 100) + "%";

  function pintar() {
    if (!E?.overlay || !E.vinculado) return;
    const m = M();
    const c = color || m.color;
    $("#ini-xy-n").textContent = m.nombre;
    $("#ini-xy-e").textContent = ETAPAS[m.etapa - 1][0];
    $("#ini-xy-b").style.width = $("#xy-barra").style.width = pct(m);
    $("#ini-xy-f").textContent = $("#xy-falta").textContent = falta(m);
    $("#xy-etapa").textContent = `${m.nombre} · ${ETAPAS[m.etapa - 1][0]}`;
    $("#xy-hoy").textContent = `+${fmt(m.hoy)} puntos hoy`;
    $("#v-app").style.setProperty("--xy", COLORES[m.color] || COLORES.cian);
    if (document.activeElement !== $("#xy-nombre") && !$("#xy-nombre").dataset.tocado) $("#xy-nombre").value = m.nombre;
    marcos();
    $("#xy-colores").replaceChildren(
      ...Object.entries(COLORES).map(([id, hex]) => {
        const b = el("button", "xy-color" + (id === c ? " on" : ""));
        b.type = "button";
        b.title = id[0].toUpperCase() + id.slice(1);
        b.setAttribute("aria-label", b.title);
        b.style.setProperty("--c", hex);
        b.onclick = () => {
          color = id;
          pintar();
        };
        return b;
      }),
    );
    $("#xy-aura").replaceChildren(
      ...AURAS.map(([id, n]) => {
        const b = el("button", "xy-aura" + (id === aura ? " on" : ""), n);
        b.type = "button";
        b.onclick = () => {
          aura = id;
          localStorage.setItem("xs-xy-aura", id);
          pintar();
        };
        return b;
      }),
    );
    $("#xy-etapas").replaceChildren(
      ...ETAPAS.map(([n, p], i) => {
        const d = el("div", "xy-et" + (i + 1 === m.etapa ? " on" : i + 1 > m.etapa ? " falta" : ""));
        const img = el("img");
        img.src = `${E.overlay}/overlay/x/xyrito-${i + 1}.webp`;
        img.alt = "";
        d.append(img, el("b", "", n), el("span", "muted chico", p ? `${fmt(p)} puntos` : "Al empezar"));
        return d;
      }),
    );
  }
  // Los lobos animados solo viven mientras su pestaña se ve (ahorra CPU en pleno live)
  function marcos() {
    const m = M();
    const ver = (caja, tab, q) => {
      if (!$(tab).hidden) return marco(caja, q);
      caja.replaceChildren();
      delete caja.dataset.src;
    };
    ver($("#ini-xy"), "#t-comunidad", url({ vista: 1, e: m.etapa, color: m.color, aura: "" }));
    ver($("#xy-marco"), "#t-xyrito", url({ demo: 1, placa: "no", e: m.etapa, n: m.nombre, color: color || m.color }));
  }
  $$("[data-tab]").forEach((b) => b.addEventListener("click", () => setTimeout(() => E?.overlay && marcos(), 0)));
  $("#xy-nombre").addEventListener("input", (e) => (e.target.dataset.tocado = "1"));
  $("#xy-guardar").onclick = async (ev) => {
    const b = ev.currentTarget;
    const nombre = $("#xy-nombre").value.trim();
    $("#xy-error").textContent = "";
    if (nombre.length < 2) return ($("#xy-error").textContent = "Ponle un nombre de 2 letras o más.");
    b.disabled = true;
    try {
      E.mascota = await X.xyrito({ nombre, color: color || M().color });
      color = null;
      delete $("#xy-nombre").dataset.tocado;
      pintar();
      toast(`¡Listo! ${E.mascota.nombre} ya se ve así en tu live y en tu comunidad.`);
    } catch (e) {
      $("#xy-error").textContent = errTxt(e);
    } finally {
      b.disabled = false;
    }
  };
  $("#xy-copiar").onclick = () =>
    X.copiar(`${E.overlay}/overlay/x/xyrito${aura ? "?" + url({}) : ""}`).then(() => toast("Enlace copiado. En OBS: Fuente → Navegador, 720×900."));
  $("#b-invitar").onclick = () =>
    X.copiar(`🐺 Únete a mi comunidad, gana puntos y ayuda a crecer a ${M().nombre}: ${webUrl().replace("//creators.xyrostudio.net", "//fans.xyrostudio.net")}`).then(() =>
      toast("Mensaje copiado. Pégalo en tu bio, tus redes o tu chat."),
    );
  X.on.mascota((m) => {
    E.mascota = m;
    pintar();
  });
  window.XyroXyrito = { pintar };
})();
