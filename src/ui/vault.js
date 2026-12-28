// Pestaña «Cartas Vault»: el creador diseña cartas (imagen, rareza, stock) y pone el precio del sobre.
// Los fans abren los sobres en la web de la comunidad; aquí se ven las últimas sacadas.
"use strict";
(() => {
  const RAR = [
    { k: "comun", n: "Común", p: 60 },
    { k: "rara", n: "Rara", p: 28 },
    { k: "epica", n: "Épica", p: 10 },
    { k: "legendaria", n: "Legendaria", p: 2 },
  ];
  const RN = Object.fromEntries(RAR.map((r) => [r.k, r.n]));
  let V = null; // { cfg, cartas, abiertos, coleccionistas }
  let ed = null; // carta en edición
  let cargando = false;

  const mk = (tag, cls, ...hijos) => {
    const e = el(tag, cls);
    e.append(...hijos);
    return e;
  };
  const boton = (cls, ...hijos) => {
    const b = el("button", cls);
    b.type = "button";
    b.append(...hijos);
    return b;
  };

  /** Dibuja una carta (imagen + marco por rareza + nombre). */
  function carta(k, chico = false) {
    const c = el("div", `vt-carta r-${k.rareza || "comun"}` + (chico ? " chica" : ""));
    const arte = el("div", "arte");
    if (k.imagen) {
      const img = document.createElement("img");
      img.src = k.imagen;
      img.alt = "";
      arte.append(img);
    } else arte.append(el("span", "vacia", "🖼"));
    c.append(arte, el("div", "brillo"), mk("div", "pie", el("b", "", k.nombre || "Sin nombre"), el("span", "", RN[k.rareza] || "Común")));
    if (k.club) c.append(el("span", "vt-club", "Xyro Club"));
    return c;
  }

  function pintarStats() {
    const s = $("#vt-stats");
    const n = V?.cartas?.filter((k) => k.activa).length || 0;
    const caja = (num, txt) => mk("div", "card vt-stat", el("b", "", fmt(num)), el("span", "muted chico", txt));
    s.replaceChildren(caja(n, "cartas en sobres"), caja(V?.abiertos || 0, "sobres abiertos"), caja(V?.coleccionistas || 0, "coleccionistas"));
  }

  function pintarGrid() {
    const g = $("#vt-grid");
    const nueva = boton("vt-nueva", el("span", "mas", "＋"), el("span", "", "Nueva carta"));
    nueva.onclick = () => editar(null);
    const propias = (V?.cartas || []).filter((k) => !k.club);
    const club = (V?.cartas || []).filter((k) => k.club);
    const item = (k) => {
      const b = boton("vt-item" + (ed?.id === k.id ? " on" : "") + (k.activa ? "" : " off"), carta(k, true));
      const quedan = k.stock == null ? "Sin límite" : `${k.sacadas}/${k.stock} sacadas`;
      b.append(el("span", "vt-meta", k.activa ? quedan : "Oculta"));
      b.onclick = () => editar(k);
      return b;
    };
    g.replaceChildren(nueva, ...propias.map(item));
    $("#vt-grid-club").replaceChildren(...club.map(item));
    $("#vt-grupo-club").hidden = !club.length;
  }

  function pintarCfg() {
    const on = !!V?.cfg?.activo;
    $("#vt-activo").checked = on;
    $("#vt-estado").textContent = on ? "Sobres abiertos" : "Sobres cerrados";
    $("#vt-precio").value = V?.cfg?.precio ?? 100;
  }

  // ---------- Editor ----------
  function pintarEditor() {
    $("#vt-ed-t").textContent = ed.id ? "Editar carta" : "Nueva carta";
    $("#vt-ed-carta").replaceWith(Object.assign(carta(ed), { id: "vt-ed-carta" }));
    $$("#vt-rar button").forEach((b) => b.classList.toggle("on", b.dataset.r === ed.rareza));
    $("#vt-borrar").hidden = !ed.id || !!ed.club;
    const club = !!ed.club;
    $("#vt-club-nota").hidden = !club;
    ["#vt-img", "#vt-nombre", "#vt-desc", "#vt-stock", "#vt-activa", "#vt-guardar"].forEach((s) => ($(s).disabled = club));
    $$("#vt-rar button").forEach((b) => (b.disabled = club));
    if (club) $("#vt-ed-t").textContent = "Carta de Xyro Club";
  }
  function editar(k) {
    ed = k ? { ...k } : { id: null, nombre: "", descripcion: "", imagen: "", rareza: "comun", stock: null, activa: true, sacadas: 0 };
    $("#vt-nombre").value = ed.nombre || "";
    $("#vt-desc").value = ed.descripcion || "";
    $("#vt-stock").value = ed.stock ?? "";
    $("#vt-activa").checked = ed.activa !== false;
    pintarEditor();
    pintarGrid();
  }
  $("#vt-rar").append(
    ...RAR.map((r) => {
      const b = boton(`r-${r.k}`, el("b", "", r.n), el("span", "", `${r.p} %`));
      b.dataset.r = r.k;
      b.onclick = () => {
        ed.rareza = r.k;
        pintarEditor();
      };
      return b;
    }),
  );
  $("#vt-nombre").oninput = (e) => {
    ed.nombre = e.target.value;
    $("#vt-ed-carta .pie b").textContent = ed.nombre || "Sin nombre";
  };
  $("#vt-desc").oninput = (e) => (ed.descripcion = e.target.value);
  $("#vt-img").onclick = async () => {
    try {
      const url = await X.elegirCarta();
      if (!url) return;
      ed.imagen = url;
      ed.imagenNueva = true;
      pintarEditor();
    } catch (e) {
      toast(errTxt(e));
    }
  };
  $("#vt-guardar").onclick = async () => {
    const nombre = $("#vt-nombre").value.trim();
    if (nombre.length < 2) return toast("Ponle un nombre a la carta (mínimo 2 letras).");
    const st = $("#vt-stock").value.trim();
    const d = {
      id: ed.id || "",
      nombre,
      descripcion: $("#vt-desc").value.trim(),
      rareza: ed.rareza,
      stock: st ? Math.max(1, Math.min(100000, Math.round(Number(st) || 1))) : "",
      activa: $("#vt-activa").checked,
    };
    if (ed.imagenNueva || !ed.id) d.imagen = ed.imagen || "";
    const b = $("#vt-guardar");
    b.disabled = true;
    try {
      const r = await X.vault("guardar", d);
      V = r.lista;
      toast(ed.id ? "Carta guardada." : "Carta creada. Ya puede salir en los sobres.");
      editar(V.cartas.find((k) => k.id === r.id) || null);
      pintarStats();
    } catch (e) {
      toast(errTxt(e));
    } finally {
      b.disabled = false;
    }
  };
  $("#vt-borrar").onclick = async () => {
    if (!ed?.id) return;
    try {
      const r = await X.vault("borrar", { id: ed.id });
      V = r.lista;
      toast(r.oculta ? "Algunos fans ya la tienen: la ocultamos de los sobres, pero sigue en sus colecciones." : "Carta borrada.");
      editar(null);
      pintarStats();
    } catch (e) {
      toast(errTxt(e));
    }
  };

  // ---------- Sobres ----------
  async function guardarCfg() {
    try {
      const precio = Math.max(10, Math.min(100000, Math.round(Number($("#vt-precio").value) || 100)));
      const activo = $("#vt-activo").checked;
      if (activo && !(V?.cartas || []).some((k) => k.activa)) {
        $("#vt-activo").checked = false;
        return toast("Primero crea al menos una carta.");
      }
      const r = await X.vault("cfg", { activo, precio });
      V = r.lista;
      pintarCfg();
      if (activo) toast("Sobres abiertos. Tus fans ya pueden abrirlos en tu web.");
    } catch (e) {
      toast(errTxt(e));
      pintarCfg();
    }
  }
  $("#vt-activo").onchange = guardarCfg;
  $("#vt-precio").onchange = guardarCfg;
  $("#vt-web").onclick = () => X.abrir(`${webUrl()}#vault`);
  $("#vt-ir-alertas").onclick = (e) => {
    e.preventDefault();
    irA("alertas");
  };

  // ---------- Últimas sacadas ----------
  const ultimas = [];
  X.on.carta((a) => {
    ultimas.unshift(a);
    ultimas.length = Math.min(ultimas.length, 12);
    const ul = $("#vt-ultimas");
    ul.replaceChildren(
      ...ultimas.map((u) => {
        const li = el("li", `r-${u.rareza}`);
        li.append(el("b", "", u.alias || "Un fan"), el("span", "", ` sacó ${u.carta}`), el("i", "", `${RN[u.rareza] || ""}${u.stock ? ` · #${u.numero}/${u.stock}` : ""}`));
        return li;
      }),
    );
    if (V) {
      V.abiertos = (V.abiertos || 0) + 1;
      pintarStats();
    }
  });

  async function cargar() {
    if (cargando || !E?.comunidad) return;
    cargando = true;
    try {
      V = await X.vault("listar");
      pintarCfg();
      pintarStats();
      if (!ed) editar(null);
      else pintarGrid();
    } catch (e) {
      $("#vt-grid").replaceChildren(el("p", "muted", "No pude cargar tus cartas: " + errTxt(e)));
    } finally {
      cargando = false;
    }
  }
  $('[data-tab="vault"]').addEventListener("click", () => setTimeout(cargar, 0));
  window.XyroVault = { cargar };
})();
