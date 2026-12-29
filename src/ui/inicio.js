// Lo que ve cualquier persona, tenga o no comunidad: su personaje, sus XyroCoins y las comunidades donde está.
// Los nombres de comunidades se ponen con textContent.
"use strict";
(() => {
  let D = null; // { monedas, look, comunidades }
  let cargando = false;
  let ultima = 0;

  // El personaje 3D solo vive mientras se ve (igual que en xyrito.js)
  function muneco(caja, look) {
    if (!caja.offsetParent || !E?.overlay) {
      caja.replaceChildren();
      delete caja.dataset.src;
      return;
    }
    const src = `${E.overlay}/overlay/x/personaje?vista=1&look=${encodeURIComponent(JSON.stringify(look || {}))}`;
    if (caja.dataset.src === src) return;
    caja.dataset.src = src;
    const f = document.createElement("iframe");
    f.src = src;
    f.title = "Tu personaje";
    f.tabIndex = -1;
    caja.replaceChildren(f);
  }
  const munecos = () => {
    muneco($("#yo-pj"), D?.look);
    muneco($("#cr-pj"), D?.look);
  };

  function lista(ul) {
    const cs = D?.comunidades;
    const max = Number(ul.dataset.max) || 99;
    if (!cs?.length) {
      const li = el("li", "vacio");
      const b = el("button", "btn sec", "Buscar comunidades");
      b.type = "button";
      b.onclick = () => X.abrir(`${FANS}/fans`);
      li.append(el("p", "", !D ? "Cargando…" : cs ? "Aún no estás en ninguna. Entra al enlace de tu creador favorito y únete gratis." : "No se pudieron cargar. Míralas en la web."));
      if (D) li.append(b);
      return ul.replaceChildren(li);
    }
    ul.replaceChildren(
      ...cs.slice(0, max).map((c) => {
        const li = el("li");
        const info = el("div", "f-info");
        info.append(el("b", "", c.nombre), el("span", "muted chico", c.mia ? "Es tuya" : c.puesto ? `Puesto ${fmt(c.puesto)} este mes` : `${fmt(c.puntos)} puntos`));
        const b = el("button", "btn sec", "Abrir");
        b.type = "button";
        b.setAttribute("aria-label", `Abrir ${c.nombre}`);
        b.onclick = () => X.abrir(`${FANS}/fans/${encodeURIComponent(c.slug)}`);
        li.append(avatar(c.nombre, c.foto, true), info, b);
        return li;
      }),
    );
    if (cs.length > max) {
      const li = el("li");
      const b = el("button", "link", `Ver las ${cs.length}`);
      b.type = "button";
      b.onclick = () => irA("comunidades");
      li.append(b);
      ul.append(li);
    }
  }

  function pintar() {
    $("#yo-monedas").textContent = D?.monedas == null ? "" : `${fmt(D.monedas)} XyroCoins`;
    $$(".coms").forEach(lista);
    munecos();
  }

  async function cargar() {
    if (cargando || !E || (!E.vinculado && !E.jugador)) return;
    cargando = true;
    try {
      D = await X.inicio();
      ultima = Date.now();
      if (D.jugador && !E.jugador) {
        E.jugador = D.jugador;
        window.pintar?.();
      }
    } catch {
      D ??= {};
    } finally {
      cargando = false;
    }
    pintar();
  }

  $("#yo-vestir").onclick = () => X.abrir(`${FANS}/fans/yo#personaje`);
  $("#b-explorar").onclick = () => X.abrir(`${FANS}/fans`);
  $$("[data-tab]").forEach((b) =>
    b.addEventListener("click", () =>
      setTimeout(() => {
        munecos();
        if (/^(isla|comunidades)$/.test(b.dataset.tab) && Date.now() - ultima > 60_000) cargar();
      }, 0),
    ),
  );
  // Al volver de la web (se unió a otra comunidad o cambió su ropa) se actualiza solo
  addEventListener("focus", () => ($("#yo-pj").offsetParent || $("#t-comunidades").offsetParent) && Date.now() - ultima > 15_000 && cargar());
  window.XyroInicio = { cargar };
  if (E) cargar();
})();
