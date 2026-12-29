// Ventana principal de Xyro Club. Todo texto que viene de fans o de chats se pone con textContent.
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
const FANS = "https://fans.xyrostudio.net";
const com = () => E?.datos?.comunidad || E?.comunidad || {};
const webUrl = () => `${FANS}/fans/${com().slug || ""}`; // la página, para abrirla
const enlaceFans = () => E?.enlace || webUrl(); // el enlace corto, para compartirlo
const sinHttps = (u) => u.replace(/^https:\/\//, "");
const copiarEnlace = () =>
  X.copiar(enlaceFans()).then(() => {
    toast("Enlace copiado. Pégalo en tu descripción.");
    X.guia("enlace", true);
  });

// ---------- Vistas ----------
let eraVinculado = null;
function pintar() {
  const dentro = E.vinculado || !!E.jugador;
  $("#v-vincular").hidden = dentro;
  $("#v-app").hidden = !dentro;
  $("#ver").textContent = E.version;
  if (!dentro) {
    if ($("#p-esperando").hidden) pasoVin("p-entrar");
    eraVinculado = null;
    return;
  }
  // Con comunidad salen «Mi comunidad» y «Mi live»; sin ella, «Crear mi comunidad».
  $("#n-crear").hidden = E.vinculado;
  $$("[data-grupo]").forEach((b) => (b.hidden = !E.vinculado));
  $("#sw-auto").hidden = !E.vinculado;
  if (eraVinculado !== E.vinculado) {
    eraVinculado = E.vinculado;
    if (E.vinculado) irA("comunidad");
    else irA("isla");
    window.XyroInicio?.cargar();
  }
  const c = com();
  const yo = { nombre: E.jugador?.nombre || c.nombre || "Mi cuenta", foto: E.jugador ? E.jugador.foto : c.foto_url };
  $("#yo-nombre").textContent = yo.nombre;
  $("#yo-foto").replaceWith(Object.assign(avatar(yo.nombre, yo.foto), { id: "yo-foto" }));
  pintarAjustes(yo, c);
  pintarUpd();
  pintarCrear();
  if (!E.vinculado) return;
  $("#com-nombre").textContent = c.nombre || "Mi comunidad";
  $("#com-foto").replaceWith(Object.assign(avatar(c.nombre, c.foto_url, true), { id: "com-foto" }));
  for (const p of ["tiktok", "twitch", "kick"]) {
    const box = $(`.plat[data-p="${p}"]`);
    const inp = $("input", box);
    if (document.activeElement !== inp) inp.value = E.canales?.[p] || "";
    pintarConector({ estado: "apagado", ...(E.conectores?.[p] || {}), plataforma: p });
  }
  $("#a-auto").checked = !!E.autoConectar;
  pintarEnlace();
  pintarNivel();
  if (E.panel) pintarPanel(E.panel);
  window.XyroJuego?.pintar();
  window.XyroXyrito?.pintar();
  window.XyroMisiones?.pintar();
  pintarOverlays();
  pintarContadores(E.contadores);
  if (E.datos) pintarDatos(E.datos);
}

function pintarNivel() {
  const n = E.nivel;
  $("#c-nivel").hidden = !n;
  if (!n) return;
  $("#nv-gema").dataset.n = Math.min(4, n.nivel);
  $("#nv-t").textContent = `Nivel ${n.nivel}`;
  $("#nv-s").textContent = n.sigue ? `${n.faltan === 1 ? "Falta 1 boost" : `Faltan ${n.faltan} boosts`} para el nivel ${n.sigue}` : "Es el nivel más alto";
  $("#nv-b").style.width = `${Math.max(2, n.pct)}%`;
}

function pintarEnlace() {
  const c = com();
  $("#en-foto").replaceWith(Object.assign(avatar(c.nombre, c.foto_url), { id: "en-foto", className: "avatar xl" }));
  $("#en-url").textContent = sinHttps(enlaceFans());
  const REDES = [
    ["tiktok", "TikTok", E.canales?.tiktok ? `https://www.tiktok.com/@${E.canales.tiktok}` : "https://www.tiktok.com/"],
    ["twitch", "Twitch", "https://www.twitch.tv/settings/profile"],
    ["kick", "Kick", E.canales?.kick ? `https://kick.com/${E.canales.kick}` : "https://kick.com/"],
  ];
  $("#en-redes").replaceChildren(
    ...REDES.map(([id, n, url]) => {
      const d = el("div", "card");
      const t = el("b", "red-n", n);
      t.prepend(el("i", id));
      const b = el("button", "btn sec", `Abrir ${n}`);
      b.type = "button";
      b.onclick = () => X.abrir(url);
      d.append(t, b);
      return d;
    }),
  );
}
$("#en-copiar").onclick = copiarEnlace;
$("#b-copiar-enlace").onclick = copiarEnlace;
$("#en-ir").onclick = () => irA("comunidad");
$("#b-ver-web").onclick = () => X.abrir(webUrl());
$("#b-portada").onclick = () => X.abrir(`${webUrl()}/ajustes`);
$("#lv-alertas").onclick = () => $("#al-copiar").click();
$("#lv-mision").onclick = () => $("#mi-obs").click();
$("#lv-top").onclick = () => X.copiar(`${E.overlay}/overlay/top`).then(() => toast("Enlace copiado. En OBS: Fuente → Navegador → pega el enlace."));
$("#b-votar").onclick = () => {
  // Lo que ya escribió pasa a ser la pregunta
  const t = $("#p-texto").value.trim();
  irA("gestionar", "g-votaciones");
  if (t) $("#vo-texto").value = t.slice(0, 200);
};

function pintarUpd() {
  const u = E.actualizacion || {};
  const lista = u.estado === "lista";
  $("#u-ver").textContent = E.version;
  $("#b-ver").classList.toggle("hay", lista || u.estado === "descargando");
  $("#dot-upd").classList.toggle("live", lista);
  const txt = {
    buscando: "Buscando actualizaciones…",
    al_dia: "✓ Tienes la última versión.",
    descargando: `Descargando la versión ${u.version || ""}… ${u.pct ?? 0}%`,
    lista: `✨ La versión ${u.version} está lista. Reinicia para instalarla.`,
    error: u.detalle || "No se pudo buscar la actualización.",
    desarrollo: "Modo desarrollo: las actualizaciones solo funcionan en la app instalada.",
  };
  $("#u-estado").textContent = txt[u.estado] || "La app revisa sola si hay una versión nueva.";
  $("#u-barra").hidden = u.estado !== "descargando";
  $("#u-barra i").style.width = `${u.pct ?? 0}%`;
  const b = $("#b-buscar-upd");
  b.textContent = lista ? "Reiniciar e instalar" : u.estado === "buscando" ? "Buscando…" : "Buscar actualizaciones";
  b.disabled = u.estado === "buscando" || u.estado === "descargando";
  const box = $("#upd");
  box.hidden = !lista;
  if (lista) {
    box.replaceChildren(el("span", "", `✨ Versión ${u.version} lista`));
    const bi = el("button", "btn mini", "Reiniciar y actualizar");
    bi.onclick = () => X.instalar();
    box.append(bi);
  }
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
  const envivo = e.estado === "conectado" && e.live;
  const nombres = { conectado: "Conectado · sin live", conectando: "Conectando…", esperando: "Esperando live", apagado: "Apagado", error: "Error" };
  est.textContent = envivo ? "En vivo" : nombres[e.estado] || e.estado;
  est.className = `estado ${envivo ? "envivo" : e.estado}`;
  box.classList.toggle("conectado", e.estado === "conectado" && !envivo);
  box.classList.toggle("envivo", envivo);
  $(".det", box).textContent = e.detalle || "";
  const btn = $(".fila button", box);
  const on = e.estado !== "apagado";
  btn.textContent = on ? "Desconectar" : "Conectar";
  btn.classList.toggle("sec", on);
  if (box.dataset.on !== String(on)) $(".manual", box).open = on; // conectado: «Desconectar» queda a la vista
  box.dataset.on = String(on);
  const ofi = E?.oficiales?.[e.plataforma];
  const ok = $(".oficial-ok", box);
  ok.hidden = !ofi;
  ok.textContent = ofi ? `✓ Cuenta oficial: ${e.plataforma === "tiktok" ? "@" : ""}${ofi}` : "";
  $(".b-oficial span", box).textContent = ofi ? "Cambiar de cuenta" : `Iniciar sesión con ${{ tiktok: "TikTok", twitch: "Twitch", kick: "Kick" }[e.plataforma]}`;
  if (E?.conectores) E.conectores[e.plataforma] = e;
  const live = Object.values(E?.conectores || {}).some((c) => c.estado === "conectado" && c.live);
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
    toast("¡Listo! Ya estás en tu comunidad.");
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
const pasoVin = (id) => ["p-entrar", "p-esperando"].forEach((p) => ($("#" + p).hidden = p !== id));
let creando = false; // volvió a entrar con Google desde «Crear mi comunidad»
const nueva = { nombre: "", slug: "", slugTocado: false, foto: null, fotoGoogle: false, lista: false };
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
  $("#b-crear").disabled = true;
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
      $("#b-crear").disabled = !(libre && nueva.nombre.trim().length >= 2);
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
// Con la cuenta recién confirmada se crea directo; si pasó más de una hora, se confirma otra vez.
function pintarCrear() {
  if (E.vinculado) return;
  const c = E.cuenta;
  $("#cr-entrar").hidden = !!c;
  $("#cr-datos").hidden = !c;
  if (!c) return void (nueva.lista = false);
  if (nueva.lista) return;
  nueva.lista = true;
  if (!nueva.nombre && c.nombre) {
    nueva.nombre = c.nombre.slice(0, 60);
    nueva.slug = slugDe(nueva.nombre);
    $("#i-nombre").value = nueva.nombre;
    $("#i-slug").value = nueva.slug;
  }
  if (!nueva.foto && c.foto) {
    nueva.foto = c.foto;
    nueva.fotoGoogle = true;
  }
  pintarFoto($("#foto-prev"));
  revisarSlug();
}
const entrarGoogle = async () => {
  $("#vin-error").textContent = "";
  try {
    await X.entrarGoogle();
    pasoVin("p-esperando");
  } catch (e) {
    $("#vin-error").textContent = errTxt(e);
  }
};
$("#b-google").onclick = entrarGoogle;
$("#cr-google").onclick = async () => {
  $("#crear-error").textContent = "";
  try {
    await X.entrarGoogle();
    creando = true;
    $("#cr-espera").hidden = false;
  } catch (e) {
    $("#crear-error").textContent = errTxt(e);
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
  if (!nueva.foto) pintarFoto($("#foto-prev"));
  revisarSlug();
});
$("#i-slug").addEventListener("input", (e) => {
  nueva.slugTocado = true;
  nueva.slug = e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30);
  e.target.value = nueva.slug;
  revisarSlug();
});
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
$("#cr-datos").onsubmit = async (ev) => {
  ev.preventDefault();
  const b = $("#b-crear");
  if (b.disabled) return;
  b.disabled = true;
  b.textContent = "Creando…";
  $("#crear-error").textContent = "";
  try {
    E = await X.crearComunidad({ nombre: nueva.nombre.trim(), slug: nueva.slug, fotoGoogle: nueva.fotoGoogle, conFoto: !!nueva.foto });
    pintar();
    irA("enlace");
  } catch (e) {
    $("#crear-error").textContent = errTxt(e);
    E = await X.estado(); // si venció la cuenta, pide confirmarla
    pintar();
  } finally {
    b.disabled = false;
    b.textContent = "Crear mi comunidad";
  }
};
X.on.cuenta((c) => {
  $("#cr-espera").hidden = true;
  pasoVin("p-entrar");
  if (c.error) {
    $(creando ? "#crear-error" : "#vin-error").textContent = c.error;
    creando = false;
    return;
  }
  E = c.estado;
  pintar();
  if (creando && !E.vinculado) irA("crear");
  creando = false;
});

// Menú. Un botón puede estar en la fila de un grupo (Mi comunidad, Mi live) o llevar a una pantalla
// de más adentro (data-en = grupo, data-de = sección que queda marcada). «enlace» va sin fila.
const deGrupo = (g, x) => x && $$(".subnav button", g).find((b) => b.dataset.tab === x || b.dataset.o === x || b.dataset.g?.split(" ").includes(x));
$$("[data-tab]").forEach((b) =>
  b.addEventListener("click", () => {
    const g = b.closest(".grupo") || (b.dataset.en && $(`.grupo[data-sub="${b.dataset.en}"]`));
    const marca = b.closest(".subnav") ? b : g && deGrupo(g, b.dataset.de);
    $$(".grupo").forEach((x) => (x.hidden = x !== g || !marca));
    if (marca) $$(".subnav button", g).forEach((x) => x.classList.toggle("on", x === marca));
    $$(".lado button").forEach((x) => x.classList.toggle("on", x === b || (!!g && x.dataset.grupo === g.dataset.sub)));
    $$(".tab").forEach((t) => (t.hidden = t.id !== `t-${b.dataset.tab}`));
    if (b.dataset.g) $$(".gsec").forEach((s) => (s.hidden = !b.dataset.g.split(" ").includes(s.id)));
    if (b.dataset.tab === "actualizaciones") pintarNovedades();
    $("main").scrollTop = 0;
  }),
);
$$("[data-grupo]").forEach((b) =>
  b.addEventListener("click", () => $(`.grupo[data-sub="${b.dataset.grupo}"] .subnav button.on`).click()),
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
  const verif = $(".verif", box);
  let pend = null;
  const mostrarVerif = (r) => {
    pend = r;
    verif.hidden = !r;
    if (!r) return;
    $(".v-usuario", verif).textContent = `${p === "tiktok" ? "@" : ""}${r.usuario}`;
    $("code", verif).textContent = r.codigo;
    $(".v-error", verif).textContent = "";
  };
  const go = async () => {
    const on = (E.conectores?.[p]?.estado || "apagado") !== "apagado";
    if (on) return X.desconectar(p);
    if (!inp.value.trim()) return inp.focus();
    try {
      const r = await X.conectar(p, inp.value.trim());
      mostrarVerif(r?.verificar ? r : null);
    } catch (e) {
      toast(errTxt(e));
    }
  };
  $(".fila button", box).addEventListener("click", go);
  $(".b-oficial", box).addEventListener("click", async () => {
    const on = (E.conectores?.[p]?.estado || "apagado") !== "apagado";
    if (on) await X.desconectar(p);
    try {
      await X.canalOficial(p);
      toast(`Inicia sesión en la ventana que se abrió. Al terminar vuelves solo aquí.`);
    } catch (e) {
      toast(errTxt(e));
    }
  });
  inp.addEventListener("keydown", (e) => e.key === "Enter" && go());
  inp.addEventListener("input", () => mostrarVerif(null));
  $(".v-copiar", verif).onclick = () => pend && X.copiar(pend.codigo).then(() => toast("Código copiado."));
  $(".v-perfil", verif).onclick = () => pend && X.abrir(pend.perfil);
  $(".v-ok", verif).onclick = async (ev) => {
    if (!pend) return;
    const b = ev.currentTarget;
    b.disabled = true;
    b.textContent = "Revisando…";
    $(".v-error", verif).textContent = "";
    try {
      E = await X.verificar(p, pend.usuario);
      mostrarVerif(null);
      toast("✓ Canal verificado. Ya puedes quitar el código de tu biografía.");
      pintar();
    } catch (e) {
      $(".v-error", verif).textContent = errTxt(e);
    } finally {
      b.disabled = false;
      b.textContent = "Ya lo puse, verificar";
    }
  };
});

// ---------- Actualizaciones ----------
$("#b-plegar").onclick = () => {
  const m = $("#v-app").classList.toggle("plegado");
  localStorage.setItem("xs-plegado", m ? "1" : "");
};
if (localStorage.getItem("xs-plegado")) $("#v-app").classList.add("plegado");
$("#b-buscar-upd").onclick = async () => {
  const u = E.actualizacion;
  if (u?.estado === "lista") return X.instalar();
  E = await X.buscarActualizacion();
  pintarUpd();
};
let novedadesCargadas = false;
async function pintarNovedades() {
  if (novedadesCargadas) return;
  novedadesCargadas = true;
  const lista = await X.novedades();
  const box = $("#u-novedades");
  box.replaceChildren();
  for (const n of lista) {
    const c = el("div", "nov");
    const cab = el("div", "nov-cab");
    cab.append(el("span", "nov-ver", `v${n.version}`), el("b", "", n.titulo || ""), el("span", "muted chico", n.fecha || ""));
    if (n.version === E.version) cab.append(el("span", "nov-tag", "Tu versión"));
    const ul = el("ul");
    for (const t of n.cambios || []) ul.append(el("li", "", t));
    c.append(cab, ul);
    box.append(c);
  }
}
$("#a-auto").onchange = (e) => X.ajuste("autoConectar", e.target.checked);
$("#b-desvincular").onclick = async (ev) => {
  const b = ev.currentTarget;
  if (b.dataset.seguro !== "1") {
    b.dataset.seguro = "1";
    b.textContent = "Toca otra vez para cerrar sesión";
    setTimeout(() => {
      b.dataset.seguro = "";
      b.textContent = "Cerrar sesión en esta PC";
    }, 4000);
    return;
  }
  b.dataset.seguro = "";
  b.textContent = "Cerrar sesión en esta PC";
  E = await X.desvincular();
  $$(".plat input").forEach((i) => (i.value = ""));
  [$("#l-puntos")].forEach((l) => l.replaceChildren(el("li", "vacio", "Conecta un live para ver la actividad aquí.")));
  pintar();
};

// ---------- Ir a una pestaña ----------
function irA(tab, sec) {
  const b = (sec && deGrupo($(".grupo[data-sub=gente]"), sec)) || $(`.subnav [data-tab="${tab}"]`) || $(`[data-tab="${tab}"]`);
  b?.click();
  if (sec === "g-votaciones") $("#vo-texto").focus();
  else if (sec && b?.dataset.g?.includes(" ")) $("#" + sec).scrollIntoView({ block: "start" });
  if (tab === "comunidad" && sec === "publicar") $("#p-texto").focus();
}
$$("[data-ir]").forEach((b) => (b.onclick = () => irA(b.dataset.ir, b.dataset.sec)));

// ---------- Gestionar ----------
async function accion(btn, nombre, datos, errSel, okMsg) {
  if (btn) btn.disabled = true;
  if (errSel) $(errSel).textContent = "";
  try {
    E = await X.accion(nombre, datos);
    if (E.panel) pintarPanel(E.panel);
    if (okMsg) toast(okMsg);
    return true;
  } catch (e) {
    if (errSel) $(errSel).textContent = errTxt(e);
    else toast(errTxt(e));
    return false;
  } finally {
    if (btn) btn.disabled = false;
  }
}
const contarTexto = () => ($("#p-cuenta").textContent = $("#p-texto").value.length > 1500 ? `${$("#p-texto").value.length}/2000` : "");
$("#p-texto").addEventListener("input", contarTexto);
$("#b-publicar").onclick = async (ev) => {
  const texto = $("#p-texto").value.trim();
  if (!texto) return ($("#p-error").textContent = "Escribe algo para tu comunidad.");
  if (await accion(ev.currentTarget, "publicar", { texto }, "#p-error", "¡Publicado! Tus fans ya lo ven.")) {
    $("#p-texto").value = "";
    contarTexto();
  }
};
$("#b-meta").onclick = async (ev) => {
  const titulo = $("#m-titulo").value.trim();
  const objetivo = Number($("#m-objetivo").value);
  if (titulo.length < 3) return ($("#m-error").textContent = "Ponle un título a la meta.");
  if (!(objetivo >= 50)) return ($("#m-error").textContent = "La meta debe ser de 50 puntos o más.");
  const d = { titulo, recompensa: $("#m-premio").value.trim(), objetivo, dias: Number($("#m-dias").value) };
  if (await accion(ev.currentTarget, "meta", d, "#m-error", "Meta creada 🎯")) {
    $("#m-titulo").value = "";
    $("#m-premio").value = "";
  }
};
$("#b-perfil").onclick = (ev) =>
  accion(
    ev.currentTarget,
    "perfil",
    { nombre: $("#pf-nombre").value.trim(), frase: $("#pf-frase").value.trim(), horario_live: $("#pf-horario").value.trim() },
    "#pf-error",
    "Perfil guardado.",
  );
$("#f-buscar").addEventListener("input", () => E.panel && pintarFans(E.panel.miembros));

function tarjetaMeta(m, borrable) {
  const c = el("div", "meta-card");
  const pct = Math.min(100, Math.round((Number(m.progreso || 0) / Math.max(1, m.objetivo)) * 100));
  const fin = new Date(m.hasta).getTime() < Date.now();
  const cab = el("div", "meta-cab");
  cab.append(el("b", "", `🎯 ${m.titulo}`), el("span", "muted chico", fin ? "Terminó" : `Termina ${hasta(m.hasta)}`));
  const barra = el("div", "barra meta-barra" + (pct >= 100 ? " llena" : ""));
  const i = el("i");
  i.style.width = `${pct}%`;
  barra.append(i);
  const pie = el("div", "meta-pie");
  pie.append(el("span", "", `${fmt(m.progreso)} / ${fmt(m.objetivo)} puntos · ${pct}%`), el("span", "muted", `${fmt(m.aportantes)} fans aportando`));
  c.append(cab, barra, pie);
  if (m.recompensa) c.append(el("p", "chico premio", `🎁 ${m.recompensa}`));
  if (borrable) {
    const b = el("button", "btn mini sec borrar", "Quitar");
    b.onclick = () => accion(b, "borrar_meta", { id: m.id }, null, "Meta quitada.");
    c.append(b);
  }
  return c;
}
function hasta(iso) {
  const d = (new Date(iso).getTime() - Date.now()) / 86400000;
  if (d < 1) return "hoy";
  if (d < 2) return "mañana";
  return `en ${Math.ceil(d)} días`;
}
function pintarFans(lista) {
  const ul = $("#l-fans");
  ul.replaceChildren();
  const q = $("#f-buscar").value.trim().toLowerCase();
  const fans = (lista || []).filter((f) => !q || String(f.alias || "").toLowerCase().includes(q) || String(f.numero) === q);
  if (!fans.length) return ul.append(el("li", "vacio", q ? "Ningún fan con ese nombre." : "Aún no hay fans. Comparte tu comunidad en tus lives."));
  for (const f of fans) {
    const li = el("li", f.bloqueado ? "bloq" : "");
    const info = el("div", "f-info");
    info.append(el("b", "", f.alias || "Fan"), el("span", "muted chico", `Fan #${f.numero} · Nivel ${f.nivel} · ${fmt(f.puntos)} pts`));
    const b = el("button", "btn mini " + (f.bloqueado ? "sec" : "peligro-sua"), f.bloqueado ? "Desbloquear" : "Bloquear");
    b.onclick = () =>
      accion(b, "bloquear", { fan_id: f.fan_id, bloqueado: !f.bloqueado }, null, f.bloqueado ? "Fan desbloqueado." : "Fan bloqueado.");
    li.append(avatar(f.alias), info, b);
    ul.append(li);
  }
}
let perfilCargado = null;
function pintarPanel(P) {
  // Publicaciones
  const ul = $("#l-pubs");
  ul.replaceChildren();
  if (!P.publicaciones?.length) ul.append(el("li", "vacio", "Aún no publicas nada. Tu primera publicación sale en la página de tu comunidad."));
  for (const x of P.publicaciones || []) {
    const li = el("li");
    const top = el("div", "pub-cab");
    top.append(el("span", "muted chico", hace(x.creado_en)));
    const b = el("button", "btn mini sec", "Borrar");
    b.onclick = () => accion(b, "borrar_pub", { id: x.id }, null, "Publicación borrada.");
    top.append(b);
    li.append(top, el("p", "pub-txt", x.texto || ""));
    if (x.encuesta?.length) {
      const enc = el("div", "pub-enc");
      for (const o of x.encuesta) enc.append(el("span", "", o));
      li.append(enc);
    }
    ul.append(li);
  }
  // Metas
  for (const sel of ["#l-metas", "#c-metas"]) {
    const box = $(sel);
    box.replaceChildren();
    const metas = P.metas || [];
    if (!metas.length && sel === "#l-metas") box.append(el("p", "muted vacio-caja", "No hay metas activas. Crea una y motiva a tu comunidad."));
    for (const m of sel === "#c-metas" ? metas.filter((m) => new Date(m.hasta) > Date.now()).slice(0, 1) : metas) box.append(tarjetaMeta(m, sel === "#l-metas"));
  }
  pintarFans(P.miembros);
  // Perfil (solo la primera vez o si cambió en el servidor, para no borrar lo que escribe)
  const c = P.comunidad || {};
  const firma = JSON.stringify([c.nombre, c.frase, c.horario_live]);
  if (perfilCargado !== firma && !$("#t-gestionar").contains(document.activeElement)) {
    perfilCargado = firma;
    $("#pf-nombre").value = c.nombre || "";
    $("#pf-frase").value = c.frase || "";
    $("#pf-horario").value = c.horario_live || "";
  }
  const cv = $("#pf-canales");
  cv.replaceChildren(el("p", "muted chico", "Canales verificados:"));
  const N = { tiktok: "TikTok", twitch: "Twitch", kick: "Kick" };
  if (!P.canales?.length) cv.append(el("span", "chip-ver no", "Ninguno aún · conéctalos en Mi live"));
  for (const k of P.canales || []) cv.append(el("span", `chip-ver ${k.plataforma}`, `✓ ${N[k.plataforma] || k.plataforma} · ${k.usuario}`));
}

// ---------- Ajustes ----------
function pintarAjustes(yo, c) {
  $("#aj-nombre").textContent = yo.nombre;
  $("#aj-slug").textContent = c.slug ? `Tu comunidad: ${c.nombre || c.slug}` : "Entraste con Google";
  $("#aj-foto").replaceWith(Object.assign(avatar(yo.nombre, yo.foto), { id: "aj-foto" }));
  const P = E.prefs || {};
  $$("[data-pref]").forEach((i) => {
    if (document.activeElement !== i) i.checked = !!P[i.dataset.pref];
  });
}
$$("[data-pref]").forEach((i) =>
  i.addEventListener("change", async () => {
    E = await X.ajuste(i.dataset.pref, i.checked);
  }),
);
$("#aj-discord").onclick = () => X.abrir("https://discord.gg/R39CwRC2bP");
$("#aj-datos").onclick = () => X.abrirDatos();

// ---------- Eventos del proceso principal ----------
X.on.estado((e) => {
  E = e;
  pintar();
});
X.on.datos((d) => {
  if (!E || !d) return;
  E.datos = d;
  pintarDatos(d);
});
X.on.conector(pintarConector);
X.on.panel((P) => {
  E.panel = P;
  pintarPanel(P);
});
X.on.nivel((n) => {
  E.nivel = n;
  pintarNivel();
});
X.on.contadores(pintarContadores);
X.on.aviso(toast);
X.on.puntos((h) => {
  const li = el("li");
  li.append(el("span", `tag ${h.plataforma}`, h.plataforma), el("span", "u", h.fan?.alias || h.usuario));
  li.append(el("span", "t", h.codigo ? `🔗 se vinculó como @${h.usuario}` : TIPO[h.tipo] || h.tipo));
  if (h.puntos > 0) li.append(el("span", "p", `+${h.puntos}`));
  agregarFeed("#l-puntos", li);
});

(async () => {
  // Espera a que carguen los demás archivos (estudio.js, misiones.js…): pintar() los usa.
  if (document.readyState !== "complete") await new Promise((r) => addEventListener("load", r, { once: true }));
  E = await X.estado();
  pintar();
  $("#l-puntos").append(el("li", "vacio", "Conecta un live para ver la actividad aquí."));
})();
