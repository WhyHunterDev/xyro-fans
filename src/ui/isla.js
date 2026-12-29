// Xyro Royal: descargar y jugar. Sale en la pestaña Juegos y, para quien no tiene comunidad, al entrar con su cuenta.
"use strict";
(() => {
  const cajas = $$(".isla-ctl");
  let S = null;
  let error = "";

  async function pedir(a) {
    error = "";
    try {
      S = await X.isla(a);
    } catch (e) {
      error = errTxt(e);
    }
    pintar();
  }
  const boton = (cls, txt, a) => {
    const b = el("button", cls, txt);
    b.type = "button";
    b.onclick = () => {
      b.disabled = true;
      pedir(a);
    };
    return b;
  };

  function piezas(completa) {
    if (!S) return [];
    if (S.fase !== "nada") {
      const barra = el("progress", "isla-barra");
      barra.max = 100;
      if (S.fase === "bajando") barra.value = S.pct;
      barra.setAttribute("aria-label", "Descarga de Xyro Royal");
      const fila = el("div", "isla-fila");
      fila.append(el("span", "muted chico", S.fase === "bajando" ? `Descargando… ${S.pct} %` : "Instalando…"));
      if (S.fase === "bajando") fila.append(boton("link", "Cancelar", "cancelar"));
      return [barra, fila];
    }
    const peso = S.megas ? ` (${S.megas} MB)` : "";
    const fila = el("div", "isla-fila");
    if (S.version) {
      const b = boton("btn grande", S.jugando ? "Jugando…" : "Jugar", "jugar");
      b.disabled = S.jugando;
      fila.append(b);
      if (S.nueva) fila.append(boton("btn sec", `Actualizar${peso}`, "instalar"));
      if (completa && !S.jugando) fila.append(boton("link", "Quitar de mi PC", "quitar"));
    } else fila.append(boton("btn grande", `Descargar gratis${peso}`, "instalar"));
    return [fila];
  }

  function pintar() {
    cajas.forEach((c) => {
      c.replaceChildren(...piezas(c.dataset.completa === "1"));
      if (error) {
        const p = el("p", "error", error);
        p.setAttribute("role", "alert");
        c.append(p);
      }
    });
  }

  X.on.isla((s) => {
    S = s;
    pintar();
  });
  pedir("estado").then(() => X.isla("consultar").then((s) => ((S = s), pintar())).catch(() => {}));
})();
