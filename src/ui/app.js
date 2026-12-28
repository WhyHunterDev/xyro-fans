// Ventana principal de Xyro Fans. Todo texto que viene de fans o de chats se pone con textContent.
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const X = window.xyro;
let E = null; // estado de la app
let topKey = "hoy.activos";

const fmt = (n) => Number(n || 0).toLocaleString("es-PE");
const errTxt = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), 2600);
}
function el(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}
function avatar(nombre, foto, grande) {
  const a = el("span", "avatar" + (grande ? " grande" : ""));
  if (foto && /^https:\/\//.test(foto)) a.style.backgroundImage = `url("${foto.replace(/["\\]/g, "")}")`;
  else a.textContent = (nombre || "?").trim().charAt(0).toUpperCase();
  return a;
}
function hace(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
}
const TIPO = {
  comentario: "comentó en tu muro",
  comentario_live: "comentó en tu live",
  like_live: "dio likes",
  regalo_live: "te apoyó con un regalo",
  vista_live: "vio tu live",
  follow: "te siguió",
  sub: "se suscribió",
  racha_live: "mantiene su racha de lives 🔥",
  reaccion: "reaccionó en tu muro",
  voto: "votó en tu encuesta",
  checkin: "entró a la comunidad hoy",
  reto: "completó los retos del día",
};
const webUrl = () => (E?.comunidad ? `${E.servidor}/fans/${E.comunidad.slug}` : E?.servidor + "/fans/panel");

// ---------- Vistas ----------
function pintar() {
  $("#v-vincular").hidden = E.vinculado;
  $("#v-app").hidden = !E.vinculado;
  $("#ver").textContent = E.version;
  if (!E.vinculado) return;
  const c = E.datos?.comunidad || E.comunidad || {};
  $("#com-nombre").textContent = c.nombre || "Mi comunidad";
  $("#com-slug").textContent = c.slug ? `/fans/${c.slug}` : "";
  $("#com-foto").replaceWith(Object.assign(avatar(c.nombre, c.foto_url, true), { id: "com-foto" }));
  for (const p of ["tiktok", "twitch", "kick"]) {
    const box = $(`.plat[data-p="${p}"]`);
    const inp = $("input", box);
    if (!inp.value && E.canales?.[p]) inp.value = E.canales[p];
    pintarConector({ estado: "apagado", ...(E.conectores?.[p] || {}), plataforma: p });
  }
  $("#a-auto").checked = !!E.autoConectar;
  $("#a-servidor").value = E.servidor;
  pintarOverlays();
  pintarContadores(E.contadores);
  pintarUpd();
  if (E.datos) pintarDatos(E.datos);
}

function pintarUpd() {
  const u = E.actualizacion;
  const box = $("#upd");
  box.hidden = !u;
  if (!u) return;
  box.replaceChildren();
  if (u.estado === "lista") {
    box.append(el("span", "", `✨ Versión ${u.version} lista`));
    const b = el("button", "btn mini", "Reiniciar y actualizar");
    b.onclick = () => X.instalar();
    box.append(b);
  } else box.append(el("span", "", `⬇️ Descargando versión ${u.version}…`));
}

function pintarDatos(d) {
  $("#s-fans").textContent = fmt(d.fans);
  $("#s-nuevos").textContent = fmt(d.nuevos?.length);
  $("#s-puntos").textContent = fmt(d.hoy?.puntos);
  $("#s-activos").textContent = fmt(d.hoy?.activos);
  pintarTop(d);
  const act = $("#l-act");
  act.replaceChildren();
  for (const a of d.actividad || []) {
    const li = el("li");
    li.append(el("span", `tag ${a.plataforma}`, a.plataforma), el("span", "u", a.alias), el("span", "t", TIPO[a.tipo] || a.tipo));
    li.append(el("span", "p", `+${a.puntos}`), el("span", "muted chico", hace(a.en)));
    act.append(li);
  }
  if (!act.children.length) act.append(el("li", "vacio", "Todavía no hay actividad. Comparte tu comunidad o conecta tu live."));
  const nu = $("#l-nuevos");
  nu.replaceChildren();
  for (const n of d.nuevos || []) {
    const li = el("li");
    li.append(avatar(n.alias, n.foto_url), el("span", "", n.alias), el("span", "muted chico", `#${n.numero_fan}`));
    nu.append(li);
  }
  if (!nu.children.length) nu.append(el("li", "vacio", "Sin fans nuevos hoy."));
}

function pintarTop(d) {
  const [a, b] = topKey.split(".");
  const rows = d?.tops?.[a]?.[b] || [];
  const ol = $("#l-top");
  ol.replaceChildren();
  rows.forEach((r) => {
    const li = el("li");
    const nom = el("span", "nom", r.alias);
    nom.append(el("span", "nivel", `Nv ${r.nivel}`));
    li.append(el("span", "pos", String(r.puesto)), avatar(r.alias, r.foto_url), nom, el("span", "pts", fmt(r.puntos)));
    ol.append(li);
  });
  if (!rows.length) ol.append(el("li", "vacio", "Aún nadie en este top."));
}

function pintarConector(e) {
  const box = $(`.plat[data-p="${e.plataforma}"]`);
  if (!box) return;
  const est = $(".estado", box);
  const nombres = { conectado: "En vivo", conectando: "Conectando…", esperando: "Esperando", apagado: "Apagado", error: "Error" };
  est.textContent = nombres[e.estado] || e.estado;
  est.className = `estado ${e.estado}`;
  box.classList.toggle("conectado", e.estado === "conectado");
  $(".det", box).textContent = e.detalle || "";
  const btn = $("button", box);
  const on = e.estado !== "apagado";
  btn.textContent = on ? "Desconectar" : "Conectar";
  btn.classList.toggle("sec", on);
  if (E?.conectores) E.conectores[e.plataforma] = e;
  const live = Object.values(E?.conectores || {}).some((c) => c.estado === "conectado");
  $("#dot-vivo").classList.toggle("live", live);
}

function pintarContadores(c) {
  if (!c) return;
  for (const k of ["mensajes", "likes", "regalos", "vinculos", "enviados"]) $(`#c-${k}`).textContent = fmt(c[k]);
}

function agregarFeed(lista, li) {
  const ul = $(lista);
  if (ul.firstElementChild?.classList.contains("vacio")) ul.replaceChildren();
  ul.prepend(li);
  while (ul.children.length > 150) ul.lastElementChild.remove();
}

const OVERLAYS = [
  { t: "🏆 Top de fans (vertical)", q: "/overlay/top?periodo=hoy&tipo=activos&forma=vertical", d: "Para TikTok o pantallas verticales. 400×700." },
  { t: "🏆 Top de fans (horizontal)", q: "/overlay/top?periodo=hoy&tipo=activos&forma=horizontal", d: "Barra abajo, para Twitch y Kick. 1280×160." },
  { t: "🔔 Alertas de fans", q: "/overlay/alertas", d: "Puntos, regalos, subs y fans que se vinculan. 800×300." },
  { t: "🔗 Cartel «escribe tu código»", q: "/overlay/codigo", d: "Enseña a tus fans a vincularse. 600×200." },
];
function pintarOverlays() {
  const box = $("#ovs");
  box.replaceChildren();
  if (!E.overlay) {
    box.append(el("p", "error", "No se pudo abrir el servidor de overlays (puertos 4777-4780 ocupados)."));
    return;
  }
  for (const o of OVERLAYS) {
    const url = E.overlay + o.q;
    const card = el("div", "ov");
    card.append(el("b", "", o.t), el("p", "muted chico", o.d), el("code", "", url));
    const fila = el("div", "fila");
    const copiar = el("button", "btn mini", "Copiar enlace");
    copiar.onclick = () => X.copiar(url).then(() => toast("Enlace copiado. Pégalo en OBS → Navegador."));
    const ver = el("button", "btn mini sec", "Ver");
    ver.onclick = () => X.abrir(url);
    fila.append(copiar, ver);
    card.append(fila);
    box.append(card);
  }
}

// ---------- Eventos de la UI ----------
$("#f-vincular").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const codigo = $("#i-codigo").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  $("#vin-error").textContent = "";
  if (codigo.length !== 8) return ($("#vin-error").textContent = "El código tiene 8 letras o números.");
  const b = $("#f-vincular button");
  b.disabled = true;
  try {
    E = await X.vincular(codigo);
    pintar();
    toast("¡Listo! Tu PC quedó vinculada.");
    pasoVin("p-entrar");
  } catch (e) {
    $("#vin-error").textContent = errTxt(e);
  } finally {
    b.disabled = false;
  }
});
$("#i-codigo").addEventListener("input", (e) => {
  const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  e.target.value = v.length > 4 ? `${v.slice(0, 4)}-${v.slice(4)}` : v;
});

// ---------- Entrar con Google y crear la comunidad ----------
const pasoVin = (id) => ["p-entrar", "p-esperando", "p-crear"].forEach((p) => ($("#" + p).hidden = p !== id));
const subPaso = (n) => {
  ["c1", "c2", "c3"].forEach((c, i) => ($("#" + c).hidden = i !== n - 1));
  $$(".puntitos i").forEach((d, i) => d.classList.toggle("on", i < n));
  $("#crear-error").textContent = "";
};
const nueva = { nombre: "", slug: "", slugTocado: false, foto: null, fotoGoogle: false, googleFoto: null };
const SLUG_OK = /^[a-z0-9][a-z0-9_-]{2,29}$/;
function slugDe(n) {
  let s = n
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
  if (s.length && s.length < 3) s = (s + "-fans").slice(0, 30);
  return s;
}
let slugTimer = null;
function revisarSlug() {
  const st = $("#slug-estado");
  const s = nueva.slug;
  $("#b-c1").disabled = true;
  clearTimeout(slugTimer);
  st.className = "slug-estado";
  if (!s) {
    st.textContent = "";
    return;
  }
  if (!SLUG_OK.test(s)) {
    st.textContent = "mín. 3";
    st.className = "slug-estado mal";
    return;
  }
  st.textContent = "…";
  slugTimer = setTimeout(async () => {
    try {
      const libre = await X.slugLibre(s);
      if (s !== nueva.slug) return;
      st.textContent = libre ? "✓ libre" : "✗ ocupado";
      st.className = "slug-estado " + (libre ? "ok" : "mal");
      $("#b-c1").disabled = !(libre && nueva.nombre.trim().length >= 2);
    } catch (e) {
      st.textContent = "";
      $("#crear-error").textContent = errTxt(e);
    }
  }, 350);
}
function pintarFoto(nodo) {
  nodo.textContent = "";
  nodo.style.backgroundImage = "";
  if (nueva.foto && /^(https:|data:image\/)/.test(nueva.foto)) nodo.style.backgroundImage = `url("${nueva.foto.replace(/["\\]/g, "")}")`;
  else nodo.textContent = (nueva.nombre || "?").trim().charAt(0).toUpperCase();
}
function abrirCrear(c) {
  pasoVin("p-crear");
  $("#cu-nombre").textContent = c.nombre || c.email || "creador";
  const av = avatar(c.nombre, c.foto);
  av.id = "cu-foto";
  $("#cu-foto").replaceWith(av);
  nueva.googleFoto = c.foto || null;
  $("#b-foto-google").hidden = !nueva.googleFoto;
  if (!nueva.nombre && c.nombre) {
    nueva.nombre = c.nombre;
    $("#i-nombre").value = c.nombre;
    nueva.slug = slugDe(c.nombre);
    $("#i-slug").value = nueva.slug;
  }
  subPaso(1);
  revisarSlug();
  setTimeout(() => $("#i-nombre").focus(), 50);
}
$("#b-google").onclick = async () => {
  $("#vin-error").textContent = "";
  try {
    await X.entrarGoogle();
    pasoVin("p-esperando");
  } catch (e) {
    $("#vin-error").textContent = errTxt(e);
  }
};
$("#b-cancelar-login").onclick = () => {
  X.cancelarLogin();
  pasoVin("p-entrar");
};
$("#b-con-codigo").onclick = () => {
  $("#f-vincular").hidden = !$("#f-vincular").hidden;
  if (!$("#f-vincular").hidden) $("#i-codigo").focus();
};
$("#i-nombre").addEventListener("input", (e) => {
  nueva.nombre = e.target.value;
  if (!nueva.slugTocado) {
    nueva.slug = slugDe(nueva.nombre);
    $("#i-slug").value = nueva.slug;
  }
  revisarSlug();
});
$("#i-slug").addEventListener("input", (e) => {
  nueva.slugTocado = true;
  nueva.slug = e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30);
  e.target.value = nueva.slug;
  revisarSlug();
});
$("#b-c1").onclick = () => {
  subPaso(2);
  pintarFoto($("#foto-prev"));
};
const elegirFoto = async () => {
  try {
    const f = await X.elegirFoto();
    if (f) {
      nueva.foto = f;
      nueva.fotoGoogle = false;
      pintarFoto($("#foto-prev"));
    }
  } catch (e) {
    $("#crear-error").textContent = errTxt(e);
  }
};
$("#b-foto").onclick = elegirFoto;
$("#b-foto-subir").onclick = elegirFoto;
$("#b-foto-google").onclick = () => {
  nueva.foto = nueva.googleFoto;
  nueva.fotoGoogle = true;
  pintarFoto($("#foto-prev"));
};
$("#b-c2-atras").onclick = () => subPaso(1);
$("#b-c2").onclick = () => {
  subPaso(3);
  pintarFoto($("#r-foto"));
  $("#r-nombre").textContent = nueva.nombre.trim();
  $("#r-enlace").textContent = `creators.xyrostudio.net/fans/${nueva.slug}`;
};
$("#b-c3-atras").onclick = () => subPaso(2);
$("#b-crear").onclick = async () => {
  const b = $("#b-crear");
  b.disabled = true;
  b.textContent = "Creando…";
  try {
    E = await X.crearComunidad({ nombre: nueva.nombre.trim(), slug: nueva.slug, fotoGoogle: nueva.fotoGoogle, conFoto: !!nueva.foto });
    pintar();
    toast("🎉 ¡Tu comunidad ya existe! Comparte tu enlace con tus fans.");
  } catch (e) {
    $("#crear-error").textContent = errTxt(e);
  } finally {
    b.disabled = false;
    b.textContent = "✨ Crear mi comunidad";
  }
};
X.on.cuenta((c) => {
  if (!c) return pasoVin("p-entrar");
  if (c.error) {
    pasoVin("p-entrar");
    $("#vin-error").textContent = c.error;
    return;
  }
  if (c.listo) {
    E = c.estado;
    pintar();
    pasoVin("p-entrar");
    toast("¡Listo! Entraste y tu PC quedó vinculada.");
    return;
  }
  abrirCrear(c);
});
$("#b-ver-web").onclick = () => X.abrir(webUrl());

$$("nav button").forEach((b) =>
  b.addEventListener("click", () => {
    $$("nav button").forEach((x) => x.classList.toggle("on", x === b));
    $$(".tab").forEach((t) => (t.hidden = t.id !== `t-${b.dataset.tab}`));
  }),
);
$$("#seg-top button").forEach((b) =>
  b.addEventListener("click", () => {
    topKey = b.dataset.k;
    $$("#seg-top button").forEach((x) => x.classList.toggle("on", x === b));
    pintarTop(E.datos);
  }),
);
$$(".plat").forEach((box) => {
  const p = box.dataset.p;
  const inp = $("input", box);
  const go = async () => {
    const on = (E.conectores?.[p]?.estado || "apagado") !== "apagado";
    if (on) await X.desconectar(p);
    else if (inp.value.trim()) await X.conectar(p, inp.value.trim());
    else inp.focus();
  };
  $("button", box).addEventListener("click", go);
  inp.addEventListener("keydown", (e) => e.key === "Enter" && go());
});
$("#b-probar").onclick = () => X.probarAlerta().then(() => toast("Alerta enviada al overlay."));
$("#a-auto").onchange = (e) => X.ajuste("autoConectar", e.target.checked);
$("#b-servidor").onclick = async () => {
  E = await X.ajuste("servidor", $("#a-servidor").value);
  toast("Servidor guardado.");
  pintar();
};
$("#b-desvincular").onclick = async () => {
  E = await X.desvincular();
  pintar();
};

// ---------- Eventos del proceso principal ----------
X.on.estado((e) => {
  E = e;
  pintar();
});
X.on.datos((d) => {
  E.datos = d;
  pintarDatos(d);
});
X.on.conector(pintarConector);
X.on.contadores(pintarContadores);
X.on.aviso(toast);
X.on.feed((f) => {
  if (f.tipo === "like") return;
  const li = el("li");
  li.append(el("span", `tag ${f.plataforma}`, f.plataforma), el("span", "u", f.nombre || f.usuario));
  const txt = f.tipo === "chat" ? f.texto : f.tipo === "gift" ? `🎁 ${f.detalle || "regalo"}` : f.tipo === "sub" ? `⭐ ${f.detalle || "sub"}` : "➕ te siguió";
  li.append(el("span", "t", txt));
  agregarFeed("#l-feed", li);
});
X.on.puntos((h) => {
  const li = el("li");
  li.append(el("span", `tag ${h.plataforma}`, h.plataforma), el("span", "u", h.fan?.alias || h.usuario));
  li.append(el("span", "t", h.codigo ? `🔗 se vinculó como @${h.usuario}` : TIPO[h.tipo] || h.tipo));
  if (h.puntos > 0) li.append(el("span", "p", `+${h.puntos}`));
  agregarFeed("#l-puntos", li);
});

(async () => {
  E = await X.estado();
  pintar();
  ["#l-feed", "#l-puntos"].forEach((s) => $(s).append(el("li", "vacio", "Conecta un live para ver la actividad aquí.")));
})();
