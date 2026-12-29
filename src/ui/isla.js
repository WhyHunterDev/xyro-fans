// Descargar y jugar cada juego. Cada caja .isla-ctl dice cuál es en data-juego.
"use strict";
for (const [juego, titulo] of [["royal", "Xyro Royal"], ["expedicion", "Expedición Xyro"]]) (() => {
  const cajas = $$(`.isla-ctl[data-juego="${juego}"]`);
  let S = null;
  let error = "";

  async function pedir(a) {
    error = "";
    try {
      S = await X.isla(a, juego);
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
      barra.setAttribute("aria-label", `Descarga de ${titulo}`);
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

  // Expedición pasa a ser un modo de Xyro Royal desde la 0.9.0: su tarjeta se va sola.
  const conModos = (v) => !!v && (v.split(".")[0] > 0 || v.split(".")[1] >= 9);
  function pintarModos() {
    if (juego !== "royal") return;
    const junto = conModos(S?.publicada) || conModos(S?.version);
    $("#royal-modos").hidden = !junto;
    $("#h-expedicion").hidden = junto;
    $("#sala-entrar").hidden = !conModos(S?.version) || !!S.jugando;
  }

  function pintar() {
    pintarModos();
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
    if (s.juego !== juego) return;
    S = s;
    pintar();
  });
  pedir("estado").then(() => X.isla("consultar", juego).then((s) => ((S = s), pintar())).catch(() => {}));
})();
