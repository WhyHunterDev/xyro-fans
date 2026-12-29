// Overlays 3D especiales (los mismos de la galería web streams.xyrostudio.net/overlays).
// Se sirven en /overlay/x/<id> y se configuran por la URL. Aquí: lista con vista previa y editor.
// Catálogo: especiales-catalogo.js (npm run catalogo). Usa $, el, X, E, toast de app.js y campo/colores de estudio.js. Los valores se guardan en este PC.
"use strict";
(() => {
  let CAT = null;
  let pintado = null;
  const C1 = "#22d3ee";
  const C2 = "#ff4d8d";
  const guardados = (id) => {
    try {
      return JSON.parse(localStorage.getItem("xs-esp-" + id) || "{}");
    } catch {
      return {};
    }
  };
  const guardar = (id, v) => localStorage.setItem("xs-esp-" + id, JSON.stringify(v));
  // Piezas de un pack como overlays normales (mismo editor y mismos enlaces)
  function piezasDe(pk) {
    const P = window.XS_PACKS || { piezas: [] };
    return P.piezas.map((z) => ({ ...z, id: `pack-${pk.id}-${z.clave}`, fijo: `pack=${pk.id}${z.fijo ? "&" + z.fijo : ""}`, c1: pk.c, c2: pk.c2, nombre: `${z.nombre}` }));
  }
  // Las vistas previas llevan editor=1: chat y alertas muestran ejemplos en vez de esperar tu live
  const prevUrl = (o, v) => {
    const u = url(o, v);
    return u + (u.includes("?") ? "&" : "?") + "editor=1";
  };
  function url(o, v) {
    const q = new URLSearchParams();
    for (const c of o.campos) {
      const x = String(v[c.k] ?? c.def).trim();
      if (x !== c.def) q.set(c.k, x);
    }
    if (v.c && v.c !== (o.c1 || C1)) q.set("c", v.c.replace("#", ""));
    if (v.c2 && v.c2 !== (o.c2 || C2)) q.set("c2", v.c2.replace("#", ""));
    const s = [o.fijo, q.toString()].filter(Boolean).join("&");
    return `${E.overlay}/overlay/x/${o.archivo || o.id}${s ? "?" + s : ""}`;
  }
  // iframe al tamaño de diseño, escalado a la caja; solo vive mientras se ve (ahorra CPU)
  function vista(caja, o, src, maxH) {
    caja.replaceChildren();
    const w = o.tipo === "escena" ? 1920 : o.w, h = o.tipo === "escena" ? 1080 : o.h;
    let f = null;
    const ajustar = () => {
      if (!f) return;
      const s = Math.min(caja.clientWidth / w, (maxH || caja.clientHeight) / h, 1.2);
      f.style.transform = `translate(-50%,-50%) scale(${s})`;
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !f) {
        f = document.createElement("iframe");
        f.src = src;
        f.title = o.nombre;
        f.setAttribute("scrolling", "no");
        f.width = w;
        f.height = h;
        caja.append(f);
        ajustar();
      } else if (!e.isIntersecting && f) {
        f.remove();
        f = null;
      }
    });
    io.observe(caja);
    new ResizeObserver(ajustar).observe(caja);
    return () => io.disconnect();
  }
  function pintar() {
    const box = $("#esp-lista");
    if (!box || !E?.overlay || pintado === E.overlay) return;
    CAT = window.XS_ESPECIALES || [];
    pintado = E.overlay;
    box.replaceChildren(...CAT.map(tarjeta));
    pintarPacks();
  }
  let packSel = localStorage.getItem("xs-pack") || "neon";
  function pintarPacks() {
    const P = window.XS_PACKS;
    const chips = $("#pk-chips"), lista = $("#pk-lista");
    if (!P || !chips) return;
    chips.replaceChildren();
    for (const pk of P.packs) {
      const b = el("button", pk.id === packSel ? "on" : "", (pk.pro ? "👑 " : "") + pk.nombre);
      b.type = "button";
      b.style.setProperty("--c", pk.c);
      b.onclick = () => {
        packSel = pk.id;
        localStorage.setItem("xs-pack", pk.id);
        pintarPacks();
      };
      chips.append(b);
    }
    const pk = P.packs.find((x) => x.id === packSel) || P.packs[0];
    $("#pk-desc").textContent = pk.desc + (pk.pro ? " Se abre cuando tu comunidad llega al nivel 3." : "");
    lista.replaceChildren(...piezasDe(pk).map(tarjeta));
  }
  function tarjeta(o) {
    const card = el("div", "ov");
    const prev = el("div", "ov-prev");
    vista(prev, o, prevUrl(o, guardados(o.id)), 200);
    prev.onclick = () => abrir(o);
    const info = el("div", "ov-info");
    const tx = el("div");
    const t = el("div", "fila");
    t.append(el("b", "", o.nombre));
    if (o.app) t.append(el("span", "esp-extra", "Con tus datos"));
    t.append(el("span", "esp-tam", `${o.w}×${o.h}`));
    tx.append(t, el("p", "muted chico", o.desc));
    const fila = el("div", "fila");
    const ed = el("button", "btn mini", "🎨 Personalizar");
    ed.onclick = () => abrir(o);
    const cp = el("button", "btn mini sec", "Copiar enlace");
    cp.onclick = () => X.copiar(url(o, guardados(o.id))).then(() => toast(`Enlace copiado. En OBS: Fuente → Navegador, ${o.w}×${o.h}.`));
    fila.append(ed, cp);
    info.append(tx, fila);
    card.append(prev, info);
    return card;
  }
  let soltar = null;
  function abrir(o) {
    const v = guardados(o.id);
    $("#esp-titulo").textContent = o.nombre;
    const ed = $("#esp-editor");
    ed.hidden = false;
    // Las vistas de la lista se apagan mientras editas (menos CPU y la vista grande se pinta bien)
    $("#esp-lista").hidden = true;
    $("#ovs").hidden = true;
    $("#pk-lista").hidden = true;
    let t = null;
    const recargar = () => {
      soltar?.();
      soltar = vista($("#esp-marco"), o, prevUrl(o, v));
    };
    const cambio = () => {
      guardar(o.id, v);
      clearTimeout(t);
      t = setTimeout(recargar, 400);
    };
    const box = $("#esp-campos");
    box.replaceChildren();
    if (o.app) box.append(el("p", "esp-dato", "✨ " + o.app));
    for (const c of o.campos) {
      let ctl;
      if (c.tipo === "opciones") {
        ctl = el("select");
        for (const [val, txt] of c.ops) {
          const op = el("option", "", txt);
          op.value = val;
          ctl.append(op);
        }
        ctl.value = v[c.k] ?? c.def;
        ctl.onchange = () => {
          v[c.k] = ctl.value;
          cambio();
        };
      } else {
        ctl = el("input");
        ctl.type = c.tipo === "numero" ? "number" : "text";
        ctl.maxLength = 200;
        ctl.value = v[c.k] ?? c.def;
        ctl.oninput = () => {
          v[c.k] = ctl.value;
          cambio();
        };
      }
      box.append(campo(c.l, ctl));
    }
    box.append(campo("Color 1", colores(v.c || o.c1 || C1, (x) => ((v.c = x), cambio()))));
    box.append(campo("Color 2", colores(v.c2 || o.c2 || C2, (x) => ((v.c2 = x), cambio()))));
    box.append(el("p", "muted chico", `En OBS: Fuente → Navegador → pega el enlace. Tamaño ${o.w}×${o.h}.`));
    $("#esp-copiar").onclick = () => X.copiar(url(o, v)).then(() => toast("Enlace copiado. Pégalo en OBS."));
    $("#esp-reset").onclick = () => {
      localStorage.removeItem("xs-esp-" + o.id);
      abrir(o);
    };
    recargar();
  }
  $$("[data-o]").forEach((b) =>
    b.addEventListener("click", () => {
      if (!$("#esp-editor").hidden) $("#esp-cerrar").click();
      $$("[data-o]").forEach((x) => ($("#" + x.dataset.o).hidden = x !== b));
      setTimeout(pintar, 0);
    }),
  );
  $("#esp-cerrar").onclick = () => {
    soltar?.();
    soltar = null;
    $("#esp-marco").replaceChildren();
    $("#esp-editor").hidden = true;
    $("#esp-lista").hidden = false;
    $("#ovs").hidden = false;
    $("#pk-lista").hidden = false;
    pintado = null;
    pintar();
  };
  const vigilar = setInterval(() => {
    if (!$("#t-overlays")?.hidden && E?.overlay) pintar();
    if (pintado) clearInterval(vigilar);
  }, 1500);
})();
