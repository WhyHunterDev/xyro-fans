// Guía de inicio (Mi comunidad) + Premios y Votaciones (Gestionar).
// Todo texto que viene de fans se pone con textContent.
"use strict";
(() => {
  const J = () => E?.juego || { premios: [], pedidos: [], votaciones: [], entregados: 0 };
  const ICO = { saludo: "👋", juego: "🎮", discord: "💬", cosmetico: "✨", otro: "🎁" };
  // Puntos pensados para que el primer premio llegue en 1 o 2 lives (un fan activo gana unos 20 a 60 por live).
  const IDEAS_PREMIO = [
    { tipo: "saludo", titulo: "Saludo con tu nombre en el live", detalle: "Te saludo en vivo en el próximo live", puntos_min: 50 },
    { tipo: "otro", titulo: "Eliges el reto del live", detalle: "Propones un reto y lo hago en vivo", puntos_min: 200, cupos: 5 },
    { tipo: "juego", titulo: "Una partida conmigo", detalle: "Jugamos juntos en un live", puntos_min: 400, cupos: 5 },
    { tipo: "discord", titulo: "Rol especial en Discord", detalle: "Un rol solo para los más fieles", puntos_min: 300 },
  ];
  const PACK = IDEAS_PREMIO.slice(0, 3);
  const IDEAS_VOTO = [
    { n: "¿Qué jugamos?", texto: "¿Qué jugamos en el próximo live?", op: [] },
    { n: "Elige el reto", texto: "¿Qué reto hago en el próximo live?", op: [] },
    { n: "¿Qué día?", texto: "¿Qué día hacemos el live especial?", op: ["Viernes", "Sábado", "Domingo"] },
  ];

  const boton = (cls, txt, fn) => {
    const b = el("button", cls, txt);
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  async function hacer(btn, a, d, ok, errSel) {
    if (btn) btn.disabled = true;
    if (errSel) $(errSel).textContent = "";
    try {
      E = await X.juego(a, d);
      pintar();
      if (E.panel) pintarPanel(E.panel);
      if (ok) toast(ok);
      return true;
    } catch (e) {
      if (errSel) $(errSel).textContent = errTxt(e);
      else toast(errTxt(e));
      return false;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ---------- Premios ----------
  let editando = null; // id del premio en edición
  function llenarPremio(p, id = null) {
    editando = id;
    $("#pr-titulo").value = p?.titulo || "";
    $("#pr-detalle").value = p?.detalle || "";
    $("#pr-tipo").value = p?.tipo || "saludo";
    $("#pr-puntos").value = p?.puntos_min ?? 100;
    $("#pr-cupos").value = p?.cupos ?? "";
    $("#pr-ed-t").textContent = id ? "Editar premio" : "Nuevo premio";
    $("#pr-guardar").textContent = id ? "Guardar cambios" : "Crear premio";
    $("#pr-cancelar").hidden = !id;
    $("#pr-ideas").hidden = !!id;
    $("#pr-error").textContent = "";
  }
  for (const i of IDEAS_PREMIO)
    $("#pr-ideas").append(
      boton("chip-btn", `${ICO[i.tipo]} ${i.titulo}`, () => {
        llenarPremio(i);
        $("#pr-titulo").focus();
      }),
    );
  $("#pr-cancelar").onclick = () => llenarPremio(null);
  $("#pr-guardar").onclick = async (ev) => {
    const titulo = $("#pr-titulo").value.trim();
    const pts = $("#pr-puntos").value.trim();
    const cu = $("#pr-cupos").value.trim();
    if (titulo.length < 2) return ($("#pr-error").textContent = "Escribe qué se gana el fan.");
    if (!/^\d+$/.test(pts) || Number(pts) > 1000000) return ($("#pr-error").textContent = "Pon cuántos puntos hacen falta (0 a 1,000,000).");
    if (cu && (!/^\d+$/.test(cu) || Number(cu) < 1 || Number(cu) > 10000)) return ($("#pr-error").textContent = "Los cupos van de 1 a 10,000, o déjalo vacío.");
    const d = { titulo, detalle: $("#pr-detalle").value.trim(), tipo: $("#pr-tipo").value, puntos_min: Number(pts), cupos: cu };
    if (editando) d.id = editando;
    if (await hacer(ev.currentTarget, "premio_guardar", d, editando ? "Premio guardado." : "¡Premio creado! Tus fans ya lo ven.", "#pr-error")) llenarPremio(null);
  };

  function pintarPremios() {
    const { premios, pedidos } = J();
    $("#pr-pedidos-caja").hidden = !pedidos.length;
    $("#pr-pedidos").replaceChildren(
      ...pedidos.map((p) => {
        const li = el("li");
        const info = el("div", "f-info");
        info.append(el("b", "", p.alias || "Fan"), el("span", "chico", `${ICO[p.tipo] || "🎁"} ${p.titulo}`), el("span", "muted chico", `Fan #${p.numero ?? "?"} · Nivel ${p.nivel ?? 1} · ${hace(p.creado_en)}`));
        li.append(
          avatar(p.alias, p.foto_url),
          info,
          boton("btn mini", "Entregado", (ev) => hacer(ev.currentTarget, "pedido", { id: p.id, estado: "entregado" }, "Marcado como entregado.")),
          boton("btn mini sec", "Rechazar", (ev) => hacer(ev.currentTarget, "pedido", { id: p.id, estado: "rechazado" }, "Pedido rechazado.")),
        );
        return li;
      }),
    );
    const ul = $("#pr-lista");
    if (!premios.length) {
      const v = el("li", "pr-vacio");
      v.append(el("p", "", "Aún no tienes premios. Empieza con estos 3 y cámbialos cuando quieras:"), muestraPack(), boton("btn", "Crear estos 3 premios", crearPack));
      ul.replaceChildren(v);
    } else
      ul.replaceChildren(
        ...premios.map((p) => {
          const li = el("li", p.activa ? "" : "off");
          const info = el("div", "f-info");
          const cup = p.cupos ? ` · ${p.usados}/${p.cupos} cupos` : p.usados ? ` · ${p.usados} ${p.usados === 1 ? "pedido" : "pedidos"}` : "";
          info.append(el("b", "", p.titulo), el("span", "muted chico", `${fmt(p.puntos_min)} puntos${cup} · ${p.activa ? (p.pueden === 1 ? "1 fan ya llega" : `${fmt(p.pueden)} fans ya llegan`) : "Pausado"}`));
          li.append(
            el("span", "pr-ico", ICO[p.tipo] || "🎁"),
            info,
            boton("btn mini sec", "Editar", () => {
              llenarPremio(p, p.id);
              $("#pr-ed").scrollIntoView({ behavior: "smooth", block: "center" });
            }),
            boton("btn mini sec", p.activa ? "Pausar" : "Activar", (ev) => hacer(ev.currentTarget, "premio_guardar", { id: p.id, activa: !p.activa }, p.activa ? "Premio pausado: tus fans ya no lo ven." : "Premio activo otra vez.")),
          );
          // Con pedidos no se borra (el fan perdería el suyo): solo se pausa.
          if (!p.usados)
            li.append(
              boton("btn mini sec", "Borrar", async (ev) => {
                if ((await hacer(ev.currentTarget, "premio_borrar", { id: p.id }, "Premio borrado.")) && editando === p.id) llenarPremio(null);
              }),
            );
          return li;
        }),
      );
    const n = pedidos.length;
    $("#n-pedidos").hidden = !n;
    $("#n-pedidos").textContent = n;
    $("#dot-premios").classList.toggle("hay", n > 0);
    // En Resumen, los 3 primeros con su botón
    const box = $("#c-pedidos");
    if (!n) box.replaceChildren(el("li", "vacio", "Nadie espera un premio ahora."));
    else {
      box.replaceChildren(...pedidos.slice(0, 3).map((p) => {
        const li = el("li");
        const info = el("div", "f-info");
        info.append(el("b", "", p.alias || "Fan"), el("span", "muted chico", p.titulo));
        li.append(avatar(p.alias, p.foto_url), info, boton("btn mini", "Entregado", (ev) => hacer(ev.currentTarget, "pedido", { id: p.id, estado: "entregado" }, "Marcado como entregado.")));
        return li;
      }));
      if (n > 3) {
        const li = el("li");
        li.append(boton("link", `Ver los ${n}`, () => irA("gestionar", "g-premios")));
        box.append(li);
      }
    }
  }

  function muestraPack() {
    const d = el("div", "pack");
    for (const p of PACK) {
      const c = el("div", "pack-c");
      c.append(el("span", "pr-ico", ICO[p.tipo]), el("b", "", p.titulo), el("span", "muted chico", `${p.puntos_min} puntos${p.cupos ? ` · ${p.cupos} cupos` : ""}`));
      d.append(c);
    }
    return d;
  }
  async function crearPack(ev) {
    const b = ev.currentTarget;
    b.disabled = true;
    // Si se corta a la mitad, solo crea los que faltan.
    for (const p of PACK) {
      if (J().premios.some((x) => x.titulo === p.titulo)) continue;
      if (!(await hacer(null, "premio_guardar", p))) {
        b.disabled = false;
        return;
      }
    }
    toast("🎁 Listo: tus fans ya ven 3 premios en tu comunidad.");
  }

  // ---------- Votaciones ----------
  for (const i of IDEAS_VOTO)
    $("#vo-ideas").append(
      boton("chip-btn", i.n, () => {
        $("#vo-texto").value = i.texto;
        $$("#vo-opciones input").forEach((x, k) => (x.value = i.op[k] || ""));
        $("#vo-opciones input").focus();
      }),
    );
  $("#vo-crear").onclick = async (ev) => {
    const texto = $("#vo-texto").value.trim();
    const opciones = $$("#vo-opciones input").map((i) => i.value.trim()).filter(Boolean);
    if (!texto) return ($("#vo-error").textContent = "Escribe la pregunta.");
    if (opciones.length < 2) return ($("#vo-error").textContent = "Pon al menos 2 opciones.");
    if (await hacer(ev.currentTarget, "votacion", { texto, opciones }, "📊 ¡Votación abierta! Avísales en el live.", "#vo-error")) {
      $("#vo-texto").value = "";
      $$("#vo-opciones input").forEach((i) => (i.value = ""));
    }
  };
  function pintarVotaciones() {
    const ul = $("#vo-lista");
    const { votaciones } = J();
    if (!votaciones.length) return ul.replaceChildren(el("li", "card muted vacio-caja", "Aún no hay votaciones. Lanza una y anúnciala en tu live."));
    ul.replaceChildren(
      ...votaciones.map((v) => {
        const li = el("li", "card vo" + (v.cerrada ? " cerrada" : ""));
        const total = v.votos.reduce((a, b) => a + b, 0);
        const max = Math.max(...v.votos);
        const cab = el("div", "card-cab");
        cab.append(el("h3", "", v.texto || "Votación"), el("span", "vo-est", v.cerrada ? "Cerrada" : "Abierta"), el("span", "muted chico", `${total === 1 ? "1 voto" : `${fmt(total)} votos`} · ${hace(v.creado_en)}`));
        li.append(cab);
        v.opciones.forEach((o, i) => {
          const pct = total ? Math.round((v.votos[i] / total) * 100) : 0;
          const f = el("div", "vo-op" + (total && v.votos[i] === max ? " gana" : ""));
          const ba = el("i");
          ba.style.width = `${pct}%`;
          f.append(ba, el("span", "", o), el("b", "", `${pct}%`));
          li.append(f);
        });
        const gana = v.opciones.filter((_, i) => total && v.votos[i] === max);
        const pie = el("div", "fila fin");
        if (v.cerrada) pie.append(el("p", "chico vo-res", !total ? "Nadie votó." : gana.length > 1 ? `Empate: ${gana.join(" y ")}` : `🏆 Ganó: ${gana[0]}`));
        else {
          pie.append(boton("btn mini sec", "Copiar invitación", () => X.copiar(`📊 ${v.texto} Vota aquí: ${enlaceFans()}`).then(() => toast("Copiado. Pégalo en tu chat o tus historias."))));
          pie.append(boton("btn mini", "Cerrar votación", (ev) => hacer(ev.currentTarget, "votacion_cerrar", { id: v.id }, "Votación cerrada. ¡Anuncia al ganador!")));
        }
        li.append(pie);
        return li;
      }),
    );
  }

  // ---------- Guía de inicio ----------
  let abierto = null; // paso que la persona abrió a mano
  let forzar = false; // la abrió con «¿Cómo funciona?»
  const mensajeLive = () => `¡Únete gratis a mi comunidad! Entra a ${enlaceFans()}, conecta tu cuenta y suma puntos cada vez que comentes en el live. El top sale en pantalla y hay premios.`;
  const pasos = () => {
    const g = E.guia || {};
    return [
      {
        id: "enlace",
        t: "Pon tu enlace en tu descripción",
        gana: "Pon el enlace en tu descripción. Quien lo toca entra desde el celular, gratis y sin bajar nada.",
        ok: !!g.enlace,
        extra: () => {
          const d = el("div", "guia-msg");
          d.append(el("span", "muted chico", "Para decir o pegar en tu live:"), el("p", "", mensajeLive()));
          return d;
        },
        acc: [
          ["Copiar mi enlace", () => copiarGuia(enlaceFans(), "Enlace copiado. Pégalo en tu descripción.")],
          ["Copiar el mensaje", () => copiarGuia(mensajeLive(), "Mensaje copiado."), 1],
        ],
      },
      {
        id: "live",
        t: "Conecta tu live",
        gana: "Desde ahí cada comentario, regalo y minuto de tus fans suma puntos solo.",
        ok: !!E.panel?.canales?.length,
        acc: [["Conectar TikTok, Twitch o Kick", () => irA("vivo")]],
      },
      {
        id: "obs",
        t: "Pon tu primer overlay",
        gana: "Tus fans ven su nombre en tu pantalla, y eso los hace volver. Copia el enlace y pégalo en OBS como «Navegador».",
        ok: !!g.obs,
        acc: [
          ["Copiar el top de fans", () => X.copiar(`${E.overlay}/overlay/top`).then(() => toast("Enlace copiado. En OBS: Fuentes → ＋ → Navegador, y pégalo."))],
          ["Ver todos los overlays", () => irA("overlays"), 1],
          ["Ya lo puse", () => X.guia("obs", true).then(conGuia), 1],
        ],
      },
      {
        id: "premios",
        t: "Crea tus premios",
        gana: "Le dan a tu gente un motivo para juntar puntos. No cuestan dinero: un saludo o una partida contigo bastan.",
        ok: J().premios.some((p) => p.activa),
        extra: muestraPack,
        acc: [
          ["Crear estos 3 premios", crearPack],
          ["Hacer los míos", () => irA("gestionar", "g-premios"), 1],
        ],
      },
      {
        id: "voto",
        t: "Lanza una votación",
        gana: "Tus fans deciden qué juegas o qué reto haces. Quien vota quiere ver el resultado, y entra al siguiente live.",
        ok: J().votaciones.length > 0,
        acc: [["Preguntar «¿Qué jugamos?»", () => {
          irA("gestionar", "g-votaciones");
          $("#vo-ideas .chip-btn").click();
        }]],
      },
    ];
  };
  const conGuia = (g) => {
    E.guia = g;
    pintarGuia();
  };
  const copiarGuia = async (txt, aviso) => {
    await X.copiar(txt);
    toast(aviso);
    conGuia(await X.guia("enlace", true));
  };
  let firma = "";
  function pintarGuia() {
    const box = $("#guia");
    const ps = pasos();
    const hechos = ps.filter((p) => p.ok).length;
    const todo = hechos === ps.length;
    // Hasta que carguen los datos no se sabe qué falta: no se muestra nada para no parpadear.
    const listo = !!E.panel && !!E.juego;
    const ver = listo && (forzar || !E.guia?.oculta);
    $("#b-guia").hidden = !listo || ver;
    box.hidden = !ver;
    if (!ver) return;
    const actual = ps.find((p) => p.id === abierto) || ps.find((p) => !p.ok);
    const f = JSON.stringify([ps.map((p) => p.ok), actual?.id, enlaceFans(), E.overlay]);
    if (f === firma && box.children.length) return; // no redibuja cada 30 s
    firma = f;
    const cab = el("div", "guia-cab");
    const tt = el("div");
    tt.append(el("h3", "", todo ? "¡Tu comunidad está lista! 🎉" : "Empieza aquí"), el("p", "muted", todo ? "Ahora solo falta hacer live. Así funciona:" : "En 5 pasos, tu live se vuelve una comunidad que regresa."));
    const aro = el("div", "guia-aro");
    aro.style.setProperty("--p", `${(hechos / ps.length) * 100}%`);
    aro.append(el("b", "", `${hechos}/${ps.length}`));
    const cerrar = boton("icono-btn", "✕", async () => {
      forzar = false;
      abierto = null;
      conGuia(await X.guia("oculta", true));
    });
    cerrar.title = "Ocultar la guía";
    cerrar.setAttribute("aria-label", "Ocultar la guía");
    cab.append(aro, tt, cerrar);

    const ciclo = el("ol", "guia-ciclo");
    for (const [i, a, b] of [
      ["💬", "Tu fan participa", "Comenta, regala o mira tu live"],
      ["⭐", "Gana puntos", "Sube de nivel y de puesto"],
      ["📺", "Sale en tu live", "Todos ven su nombre"],
      ["🎁", "Pide su premio", "Y regresa por el siguiente"],
    ]) {
      const li = el("li");
      li.append(el("span", "ci", i), el("b", "", a), el("span", "muted chico", b));
      ciclo.append(li);
    }

    const ol = el("ol", "guia-pasos");
    ps.forEach((p, n) => {
      const on = p === actual;
      const li = el("li", (p.ok ? "ok" : "") + (on ? " on" : ""));
      const h = boton("gp-cab", null, () => {
        abierto = p.id;
        pintarGuia();
      });
      h.setAttribute("aria-expanded", String(on));
      h.append(el("span", "gp-n", p.ok ? "✓" : String(n + 1)), el("b", "", p.t));
      li.append(h);
      if (on) {
        const c = el("div", "gp-cuerpo");
        c.append(el("p", "", p.gana));
        if (p.extra && !(p.id === "premios" && p.ok)) c.append(p.extra());
        const fila = el("div", "fila");
        for (const [txt, fn, sec] of p.id === "premios" && p.ok ? [["Ver mis premios", () => irA("gestionar", "g-premios")]] : p.acc) fila.append(boton("btn mini" + (sec ? " sec" : ""), txt, fn));
        c.append(fila);
        li.append(c);
      }
      ol.append(li);
    });
    box.replaceChildren(cab, ciclo, ol);
  }
  $("#b-guia").onclick = () => {
    forzar = true;
    firma = "";
    pintarGuia();
    $("#guia").scrollIntoView({ behavior: "smooth", block: "start" });
  };

  function pintar() {
    pintarPremios();
    pintarVotaciones();
    pintarGuia();
  }
  X.on.juego((j) => {
    if (!E) return; // aún no carga: el estado inicial ya lo trae
    E.juego = j;
    pintar();
  });
  X.on.guia(conGuia);
  X.on.panel(() => E && pintarGuia());
  window.XyroJuego = { pintar };
  if (E?.vinculado) pintar();
})();
