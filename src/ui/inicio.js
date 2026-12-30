// Lo que ve cualquier persona, tenga o no comunidad: su personaje, sus Puntos Royal, sus XyroCoins y las comunidades donde está.
// Los nombres de comunidades se ponen con textContent.
"use strict";
(() => {
  let D = null; // { monedas, coins, look, comunidades }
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

  // Lo que se puede ganar: [prenda, nombre, rareza, misiones cumplidas]. 0 = exclusiva de MVP.
  const ROPA = [
    ["cabeza_gorro", "Gorro", "comun", 1], ["pies_botas", "Botas", "comun", 1], ["cara_gafas", "Gafas", "rara", 5], ["cabeza_audifonos", "Audífonos", "rara", 5],
    ["torso_chaqueta", "Chaqueta", "rara", 15], ["espalda_mochila", "Mochila", "rara", 15], ["mano_objeto_microfono", "Micrófono", "epica", 15],
    ["espalda_alas", "Alas", "epica", 40], ["cabeza_corona", "Corona", "legendaria", 40],
    ["cabeza_halo", "Halo", "mvp", 0], ["torso_armadura", "Armadura", "mvp", 0], ["espalda_cristal", "Alas de cristal", "mvp", 0],
  ];
  function pintarRopa() {
    if (!E?.overlay) return;
    const tengo = new Set(D?.prendas || []);
    $("#premios-pj").replaceChildren(
      ...ROPA.map(([id, nombre, rareza, n]) => {
        const li = el("li", `rar-${rareza}${tengo.has(id) ? " lo-tengo" : ""}`);
        const img = el("img");
        img.src = `${E.overlay}/overlay/x/pj_${id}.webp`;
        img.alt = "";
        li.append(img, el("b", "", nombre), el("span", "", tengo.has(id) ? "Ya es tuya" : n ? `${n} ${n === 1 ? "misión" : "misiones"}` : "Con MVP"));
        return li;
      }),
    );
  }

  // ---------- Invitar a una partida privada ----------
  const codigo = () => $("#sala-cod").value.toUpperCase().replace(/[\s-]/g, "");
  const CODIGO = /^[A-HJKMNP-Z2-9]{6}$/; // el que da el juego
  const enlaceSala = () => `${E.enlace || "https://club.xyrostudio.net"}/jugar?sala=${codigo()}`;
  $("#sala-cod").oninput = () => {
    const i = $("#sala-cod");
    i.value = codigo();
    for (const b of ["#sala-copiar", "#sala-avisar", "#sala-entrar"]) $(b).disabled = !CODIGO.test(i.value);
  };
  $("#sala-f").onsubmit = (e) => {
    e.preventDefault();
    if (!CODIGO.test(codigo())) return;
    X.copiar(`Juega Xyro Royal conmigo. Entra aquí: ${enlaceSala()}`).then(() => toast("Invitación copiada. Pégala en tu chat o en Discord."));
  };
  // Abrir la sala a la comunidad: la página la muestra a todos hasta que se cierre
  function pintarSala(c) {
    $("#sala-abierta").hidden = !c;
    $("#sala-abierta b").textContent = c ? `Tu sala ${c} está abierta en tu página.` : "";
  }
  const cambiarSala = async (b, c, listo) => {
    b.disabled = true;
    try {
      pintarSala(await X.sala(c));
      toast(listo);
    } catch (e) {
      toast(errTxt(e));
    }
    b.disabled = b.id === "sala-avisar" && !CODIGO.test(codigo());
  };
  $("#sala-avisar").onclick = (e) => cambiarSala(e.currentTarget, codigo(), "Listo. Tu página muestra el botón para entrar.");
  $("#sala-cerrar").onclick = (e) => cambiarSala(e.currentTarget, "", "Sala cerrada.");
  X.on.sala(pintarSala);

  // Misiones de hoy y la meta del clan en Xyro Royal
  function medidor(texto, valor, pct, lista) {
    const li = el("li", lista ? "lista" : "");
    const barra = el("div", "barra");
    const i = el("i");
    i.style.width = `${Math.min(100, pct)}%`;
    barra.append(i);
    li.append(el("b", "", texto), el("span", "", valor), barra);
    return li;
  }
  function pintarHoy() {
    const h = D?.hoy;
    $("#hoy").hidden = !h;
    if (!h) return;
    $("#hoy-ev").textContent = h.evento ? `Esta semana, doble experiencia en ${h.evento}.` : "Dan experiencia para tu pase gratis.";
    $("#hoy-m").replaceChildren(...h.misiones.map((m) => medidor(m.texto, m.avance >= m.meta ? "Lista" : `${m.avance} / ${m.meta}`, (m.avance / m.meta) * 100, m.avance >= m.meta)));
    const c = h.clan;
    const caja = $("#hoy-clan");
    if (!c) {
      const b = el("button", "btn sec", "Elegir comunidad");
      b.type = "button";
      b.onclick = () => irA("comunidades");
      return caja.replaceChildren(el("h3", "", "Juega con un clan"), el("p", "muted", "Tu comunidad es tu clan. Lo que juegas suma para una meta de la semana con premios para todos."), b);
    }
    const ul = el("ul", "hoy-m");
    ul.append(medidor(c.meta ? `Meta de la semana ${c.n}/${c.de}` : "¡Todas las metas cumplidas!", c.meta ? `${fmt(c.puntos)} / ${fmt(c.meta.puntos)}` : fmt(c.puntos), c.meta ? (c.puntos / c.meta.puntos) * 100 : 100, !c.meta));
    caja.replaceChildren(el("h3", "", `Clan ${c.nombre}`), el("p", "muted", c.puesto ? `Puesto ${c.puesto} de ${c.clanes} esta semana` : "Nadie ha jugado esta semana. Empieza tú."), ul);
    if (c.meta) {
      const falta = c.faltan ? `${c.faltan === 1 ? "Falta 1 jugador que sume" : `Faltan ${c.faltan} jugadores que sumen`} ${c.aporte} puntos. ` : "";
      caja.append(el("p", "muted", `${falta}Al llegar: ${c.meta.monedas} Puntos Royal para cada uno que sumó ${c.aporte} puntos y ${c.meta.fragmentos} ${c.meta.fragmentos === 1 ? "fragmento" : "fragmentos"} para la comunidad.`));
    }
  }
  $("#sala-entrar").onclick = () => X.isla("jugar", "royal", codigo()).catch((e) => toast(errTxt(e)));
  $("#b-planes").onclick = () => X.abrir(`${FANS}/fans/plus`);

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
        li.append(avatar(c.nombre, c.foto, true), info);
        // Con cuál juega: sus logros salen en el live de ese creador
        if (D.clan != null && !ul.dataset.max) {
          const es = D.clan === c.slug;
          const j = el("button", es ? "btn" : "btn sec", es ? "Juegas con esta" : "Jugar con esta");
          j.type = "button";
          j.setAttribute("aria-pressed", es);
          j.onclick = async () => {
            j.disabled = true;
            try {
              await X.clan(es ? "" : c.slug);
              D.clan = es ? "" : c.slug;
              setTimeout(cargar, 0); // la meta de abajo es la del clan nuevo
              toast(es ? "Ahora juegas sin comunidad." : `Ahora juegas con ${c.nombre}.`);
            } catch (e) {
              toast(errTxt(e));
            }
            pintar();
          };
          li.append(j);
        }
        li.append(b);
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
    $("#yo-monedas").textContent = D?.monedas == null ? "" : `${fmt(D.monedas)} Puntos Royal${D.coins ? ` · ${fmt(D.coins)} XyroCoins` : ""}`;
    $$(".coms").forEach(lista);
    $("#sala-avisar").hidden = !E?.vinculado;
    pintarHoy();
    pintarSala(D?.sala || "");
    pintarRopa();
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
