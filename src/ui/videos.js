// Mis videos: la página del creador en la web (videos por enlace, presentación y contacto).
"use strict";
(() => {
  const RED = { tiktok: "TikTok", youtube: "YouTube", twitch: "Twitch", kick: "Kick" };
  const CAMPOS = ["bio", "discord", "web", "correo"];
  let datos = null; // lo último que dijo el servidor
  let de = null; // comunidad a la que pertenece
  let cargando = false;

  const boton = (cls, txt, fn) => {
    const b = el("button", cls, txt);
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  async function hacer(btn, a, d, ok, errSel) {
    btn.disabled = true;
    $(errSel).textContent = "";
    try {
      datos = await X.videos(a, d);
      pintar(a === "ficha");
      toast(ok);
      return true;
    } catch (e) {
      $(errSel).textContent = errTxt(e);
      return false;
    } finally {
      btn.disabled = false;
    }
  }

  function pintar(conFicha) {
    const { videos, ficha } = datos;
    if (conFicha) for (const k of CAMPOS) $(`#vi-${k}`).value = ficha[k] || "";
    if (!videos.length) return $("#vi-lista").replaceChildren(el("li", "vi-vacio muted", "Aún no tienes videos. Empieza con el que mejor muestre lo que haces."));
    $("#vi-lista").replaceChildren(
      ...videos.map((v, i) => {
        const li = el("li");
        const mini = el("span", `vi-mini ${v.plataforma}`, RED[v.plataforma]);
        if (v.mini) {
          const img = el("img");
          img.alt = "";
          img.referrerPolicy = "no-referrer";
          img.onerror = () => img.remove();
          img.src = v.mini;
          mini.append(img);
        }
        const info = el("div", "f-info");
        info.append(el("b", "", v.titulo || `Video de ${RED[v.plataforma]}`), el("span", "muted chico", i ? RED[v.plataforma] : `${RED[v.plataforma]} · Sale primero`));
        li.append(mini, info);
        if (i) li.append(boton("btn mini sec", "Poner primero", (ev) => hacer(ev.currentTarget, "primero", { id: v.id }, "Listo, ahora sale primero.", "#vi-error")));
        li.append(boton("btn mini sec", "Quitar", (ev) => hacer(ev.currentTarget, "borrar", { id: v.id }, "Video quitado de tu página.", "#vi-error")));
        return li;
      }),
    );
  }

  async function cargar() {
    const yo = E?.comunidad?.slug;
    if (!E?.vinculado || cargando || (datos && de === yo)) return;
    cargando = true;
    $("#vi-error").textContent = "";
    try {
      datos = await X.videos("leer", {});
      de = yo;
      pintar(true);
    } catch (e) {
      $("#vi-error").textContent = errTxt(e);
    } finally {
      cargando = false;
    }
  }
  $('[data-g="g-videos"]').addEventListener("click", cargar);

  const agregar = async () => {
    const url = $("#vi-url").value.trim();
    if (!url) return ($("#vi-error").textContent = "Pega el enlace del video.");
    if (await hacer($("#vi-agregar"), "agregar", { url }, "¡Listo! Ya se ve en tu página.", "#vi-error")) $("#vi-url").value = "";
  };
  $("#vi-agregar").onclick = agregar;
  $("#vi-url").addEventListener("keydown", (e) => e.key === "Enter" && !$("#vi-agregar").disabled && agregar());
  $("#vi-ver").onclick = () => X.abrir(webUrl().replace("//creators.xyrostudio.net", "//fans.xyrostudio.net") + "#videos");
  $("#vi-guardar").onclick = (ev) => {
    const d = Object.fromEntries(CAMPOS.map((k) => [k, $(`#vi-${k}`).value.trim()]));
    // Muchos pegan el enlace sin https://
    for (const k of ["discord", "web"]) if (d[k] && !/^https?:\/\//i.test(d[k])) d[k] = `https://${d[k]}`;
    hacer(ev.currentTarget, "ficha", d, "Guardado. Ya se ve en tu página.", "#vi-ferror");
  };
})();
