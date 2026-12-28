// El personaje de la comunidad: nombre, ropa y enlace para OBS.
// Se dibuja y se viste con /overlay/x/personaje y personaje-editor, los mismos archivos de la web.
"use strict";
(() => {
  const AURAS = [["", "Sin aura"], ["neon", "Neón"], ["fuego", "Fuego"], ["galaxia", "Galaxia"]];
  let aura = localStorage.getItem("xs-xy-aura") || "";
  const nombre = () => E?.mascota?.nombre || "Xyrito";

  function marco(caja, ruta, titulo) {
    const src = `${E.overlay}/overlay/x/${ruta}`;
    if (caja.dataset.src === src) return;
    caja.dataset.src = src;
    const f = document.createElement("iframe");
    f.src = src;
    f.title = titulo;
    caja.replaceChildren(f);
  }
  // Los marcos 3D solo viven mientras su pestaña se ve (ahorra CPU en pleno live)
  function marcos() {
    const ver = (caja, tab, ...m) => {
      if (!$(tab).hidden) return marco(caja, ...m);
      caja.replaceChildren();
      delete caja.dataset.src;
    };
    ver($("#ini-xy"), "#t-comunidad", "personaje?vista=1", "Personaje");
    ver($("#xy-editor"), "#t-xyrito", "personaje-editor?de=comunidad", "Vestir personaje");
  }
  // El editor pide leer, guardar o comprar; aquí se manda al servidor con el token de la app.
  addEventListener("message", async (e) => {
    const f = $("#xy-editor iframe");
    if (!f || e.source !== f.contentWindow || e.origin !== E.overlay || typeof e.data?.pj !== "number") return;
    const { pj, accion, datos } = e.data;
    let r;
    try {
      r = { pj, datos: await X.personaje(accion, datos) };
    } catch (er) {
      r = { pj, error: errTxt(er) };
    }
    f.contentWindow?.postMessage(r, E.overlay);
  });

  function pintar() {
    if (!E?.overlay || !E.vinculado) return;
    $("#ini-xy-n").textContent = nombre();
    if (document.activeElement !== $("#xy-nombre") && !$("#xy-nombre").dataset.tocado) $("#xy-nombre").value = nombre();
    marcos();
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
  }
  $$("[data-tab]").forEach((b) => b.addEventListener("click", () => setTimeout(() => E?.overlay && marcos(), 0)));
  $("#xy-nombre").addEventListener("input", (e) => (e.target.dataset.tocado = "1"));
  $("#xy-guardar").onclick = async (ev) => {
    const b = ev.currentTarget;
    const n = $("#xy-nombre").value.trim();
    $("#xy-error").textContent = "";
    if (n.length < 2) return ($("#xy-error").textContent = "Ponle un nombre de 2 letras o más.");
    b.disabled = true;
    try {
      E.mascota = await X.xyrito({ nombre: n, color: E.mascota?.color || "cian" });
      delete $("#xy-nombre").dataset.tocado;
      pintar();
      toast(`¡Listo! Ahora se llama ${nombre()}.`);
    } catch (e) {
      $("#xy-error").textContent = errTxt(e);
    } finally {
      b.disabled = false;
    }
  };
  $("#xy-copiar").onclick = () =>
    X.copiar(`${E.overlay}/overlay/x/personaje${aura ? `?aura=${aura}` : ""}`).then(() => toast("Enlace copiado. En OBS: Fuente → Navegador, 720×900."));
  $("#b-invitar").onclick = () =>
    X.copiar(`💜 Únete a mi comunidad, gana puntos y ayuda a vestir a ${nombre()}: ${webUrl().replace("//creators.xyrostudio.net", "//fans.xyrostudio.net")}`).then(() =>
      toast("Mensaje copiado. Pégalo en tu bio, tus redes o tu chat."),
    );
  X.on.mascota((m) => {
    E.mascota = m;
    pintar();
  });
  window.XyroXyrito = { pintar };
})();
