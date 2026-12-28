// Pestaña «Moderación»: reglas del bot, cuentas de Twitch/Kick, comandos y registro.
"use strict";
(() => {
  const REGLAS = [
    { k: "enlaces", ico: "🔗", t: "Enlaces", d: "Mensajes con links (puedes dejar algunos sitios permitidos)." },
    { k: "palabras", ico: "🚫", t: "Palabras prohibidas", d: "Insultos o palabras que no quieres en tu chat. Detecta trucos como «t0nt0»." },
    { k: "spam", ico: "🔁", t: "Spam", d: "La misma persona repite el mismo mensaje varias veces seguidas." },
    { k: "mayus", ico: "🔠", t: "Muchas mayúsculas", d: "Mensajes casi todos en MAYÚSCULAS." },
    { k: "emojis", ico: "😵", t: "Muchos emojis", d: "Mensajes llenos de emojis." },
    { k: "largo", ico: "📜", t: "Mensajes muy largos", d: "Textos enormes que tapan el chat." },
    { k: "bloqueados", ico: "⛔", t: "Usuarios bloqueados", d: "Gente que no quieres ver nunca en tu chat." },
  ];
  const ACC = [
    ["ocultar", "Ocultar en Xyro"],
    ["borrar", "Borrar mensaje"],
    ["timeout", "Silenciar"],
  ];
  const DURS = [
    [30, "30 s"],
    [60, "1 min"],
    [300, "5 min"],
    [600, "10 min"],
    [3600, "1 hora"],
    [86400, "1 día"],
  ];
  const PLAT = { twitch: "Twitch", kick: "Kick" };
  const QUE = { ocultar: "ocultó", borrar: "borró", timeout: "silenció", error: "falló" };
  let B = null; // { cuentas, cfg, registro }

  let tG;
  function guardar(cambios) {
    Object.assign(B.cfg, cambios);
    clearTimeout(tG);
    tG = setTimeout(async () => {
      try {
        B = await X.modCfg(B.cfg);
        pintarEstado();
      } catch (e) {
        toast(errTxt(e));
      }
    }, 300);
  }
  const regla = (k, c) => {
    B.cfg.reglas[k] = { ...B.cfg.reglas[k], ...c };
    guardar({ reglas: B.cfg.reglas });
  };

  function campo(etq, input) {
    const l = el("label", "bm-campo");
    l.append(el("span", "", etq), input);
    return l;
  }
  function num(v, min, max, fn) {
    const i = el("input", "al-num");
    i.type = "number";
    i.min = min;
    i.max = max;
    i.value = v;
    i.onchange = () => fn(Math.max(min, Math.min(max, Number(i.value) || min)));
    return i;
  }
  function texto(v, ph, fn, area) {
    const i = el(area ? "textarea" : "input");
    i.value = v || "";
    i.placeholder = ph;
    if (area) i.rows = 2;
    i.maxLength = area ? 3000 : 200;
    i.oninput = () => fn(i.value);
    return i;
  }

  function tarjeta(r) {
    const c = B.cfg.reglas[r.k];
    const card = el("section", "al-card bm-regla" + (c.on ? "" : " apagada") + " cerrada");
    const cab = el("div", "al-cab");
    const tt = el("div", "al-tt");
    tt.append(el("h3", "", r.t), el("p", "muted chico", r.d));
    const sw = el("span", "ove-sw");
    const chk = el("input");
    chk.type = "checkbox";
    chk.checked = c.on;
    chk.onchange = () => {
      card.classList.toggle("apagada", !chk.checked);
      regla(r.k, { on: chk.checked });
    };
    sw.append(chk, el("i"));
    const resumen = el("span", "bm-resumen");
    const pintarResumen = () => {
      const x = B.cfg.reglas[r.k];
      resumen.textContent = x.accion === "timeout" ? `Silenciar ${DURS.find((d) => d[0] === x.seg)?.[1] || x.seg + " s"}` : ACC.find((a) => a[0] === x.accion)[1];
    };
    pintarResumen();
    const pl = el("button", "al-plegar", "⌃");
    pl.type = "button";
    pl.onclick = () => card.classList.toggle("cerrada");
    cab.append(el("span", "al-ico", r.ico), tt, resumen, sw, pl);
    cab.addEventListener("click", (ev) => {
      if (!ev.target.closest(".ove-sw") && ev.target !== pl) card.classList.toggle("cerrada");
    });

    const body = el("div", "al-body");
    body.append(el("p", "al-lbl", "Qué hace el bot"));
    const seg = el("div", "al-seg");
    const dur = el("select", "bm-dur");
    for (const [s, n] of DURS) {
      const o = el("option", "", n);
      o.value = s;
      dur.append(o);
    }
    if (!DURS.some((d) => d[0] === c.seg)) {
      const o = el("option", "", `${c.seg} s`);
      o.value = c.seg;
      dur.append(o);
    }
    dur.value = c.seg;
    dur.hidden = c.accion !== "timeout";
    dur.onchange = () => {
      regla(r.k, { seg: Number(dur.value) });
      pintarResumen();
    };
    for (const [a, n] of ACC) {
      const b = el("button", c.accion === a ? "on" : "", n);
      b.type = "button";
      b.onclick = () => {
        $$("button", seg).forEach((x) => x.classList.toggle("on", x === b));
        dur.hidden = a !== "timeout";
        regla(r.k, { accion: a });
        pintarResumen();
      };
      seg.append(b);
    }
    const fila = el("div", "al-fila");
    fila.append(seg, dur);
    body.append(fila);
    if (r.k === "palabras") body.append(campo("Palabras o frases (separa con coma)", texto(c.lista, "tonto, feo, compra seguidores", (v) => regla(r.k, { lista: v }), true)));
    if (r.k === "bloqueados") body.append(campo("Usuarios (separa con coma)", texto(c.lista, "usuario1, usuario2", (v) => regla(r.k, { lista: v }), true)));
    if (r.k === "enlaces") body.append(campo("Sitios permitidos (separa con coma)", texto(c.permitidos, "youtube.com, xyrostudio.net", (v) => regla(r.k, { permitidos: v }))));
    if (r.k === "spam") {
      const f = el("div", "bm-nums");
      f.append(campo("Veces", num(c.veces, 2, 20, (v) => regla(r.k, { veces: v }))), campo("En segundos", num(c.ventana, 5, 600, (v) => regla(r.k, { ventana: v }))));
      body.append(f);
    }
    if (r.k === "mayus") {
      const f = el("div", "bm-nums");
      f.append(campo("% de mayúsculas", num(c.pct, 30, 100, (v) => regla(r.k, { pct: v }))), campo("Desde (letras)", num(c.min, 4, 200, (v) => regla(r.k, { min: v }))));
      body.append(f);
    }
    if (r.k === "emojis") body.append(campo("Máximo de emojis", num(c.max, 1, 200, (v) => regla(r.k, { max: v }))));
    if (r.k === "largo") body.append(campo("Máximo de letras", num(c.max, 20, 2000, (v) => regla(r.k, { max: v }))));
    if (r.k !== "bloqueados") body.append(campo("Aviso en el chat (vacío = sin aviso). Usa {usuario}.", texto(c.aviso, "@{usuario} sin enlaces, porfa 🙏", (v) => regla(r.k, { aviso: v }))));
    card.append(cab, body);
    return card;
  }

  function pintarCmds() {
    const caja = $("#bm-cmds");
    caja.replaceChildren(
      ...B.cfg.comandos.map((c, i) => {
        const f = el("div", "bm-cmd");
        const a = el("input");
        a.value = c.c;
        a.maxLength = 30;
        a.placeholder = "!comando";
        const b = el("input");
        b.value = c.r;
        b.maxLength = 400;
        b.placeholder = "Lo que responde el bot";
        const q = el("button", "al-quitar", "✕");
        q.type = "button";
        q.title = "Quitar";
        const upd = () => {
          B.cfg.comandos[i] = { c: a.value, r: b.value };
          guardar({ comandos: B.cfg.comandos.filter((x) => x.c && x.r) });
        };
        a.onchange = upd;
        b.oninput = upd;
        q.onclick = () => {
          B.cfg.comandos.splice(i, 1);
          guardar({ comandos: B.cfg.comandos });
          pintarCmds();
        };
        f.append(a, b, q);
        return f;
      }),
    );
    if (!B.cfg.comandos.length) caja.append(el("p", "muted chico", "Sin comandos todavía."));
  }

  function pintarCuentas() {
    $("#bm-cuentas").replaceChildren(
      ...["twitch", "kick"].map((p) => {
        const c = B.cuentas[p];
        const f = el("div", "bm-cuenta");
        const info = el("div", "");
        info.append(el("b", "", PLAT[p]), el("span", "muted chico", c ? `Conectado como ${c.usuario}` : "Sin conectar"));
        f.append(el("span", `tag ${p}`, PLAT[p].slice(0, 1)), info);
        if (c) {
          const pr = el("button", "btn mini sec", "Probar");
          pr.type = "button";
          pr.onclick = async () => {
            try {
              await X.botProbar(p);
              toast("Mensaje de prueba enviado a tu chat.");
            } catch (e) {
              toast(errTxt(e));
            }
          };
          const q = el("button", "btn mini sec", "Quitar");
          q.type = "button";
          q.onclick = async () => {
            B = await X.botQuitar(p);
            pintarCuentas();
          };
          f.append(pr, q);
        } else {
          const b = el("button", "btn mini", "Conectar");
          b.type = "button";
          b.onclick = async () => {
            try {
              await X.botConectar(p);
              toast(`Se abrió ${PLAT[p]} en tu navegador. Acepta los permisos y vuelve aquí.`);
            } catch (e) {
              toast(errTxt(e));
            }
          };
          f.append(b);
        }
        return f;
      }),
    );
  }

  function pintarRegistro() {
    const ul = $("#bm-registro");
    const rs = B.registro || [];
    if (!rs.length) return ul.replaceChildren(el("li", "vacio", "Todavía nada. Aquí verás cada mensaje que el bot ocultó, borró o silenció."));
    ul.replaceChildren(
      ...rs.slice(0, 40).map((r) => {
        const li = el("li", r.error ? "error" : "");
        const cab = el("div", "bm-r-cab");
        cab.append(el("span", `tag ${r.p}`, r.p), el("b", "", r.usuario || ""), el("span", "muted chico", `${QUE[r.accion] || r.accion} · ${r.regla}`), el("span", "muted chico bm-h", new Date(r.en).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit", hour12: true })));
        li.append(cab);
        if (r.texto) li.append(el("p", "bm-r-t", r.texto));
        if (r.error) li.append(el("p", "bm-r-e", `No se pudo: ${r.error}`));
        return li;
      }),
    );
  }

  function pintarEstado() {
    const on = !!B.cfg.activo;
    $("#bm-activo").checked = on;
    $("#bm-estado").textContent = on ? "Activo" : "Apagado";
    $("#dot-bot").classList.toggle("live", on);
    $$("#bm-exentos button").forEach((b) => b.classList.toggle("on", !!B.cfg.exentos[b.dataset.x]));
    $("#bm-espera").value = B.cfg.esperaCmd;
  }
  function pintar() {
    pintarEstado();
    $("#bm-reglas").replaceChildren(...REGLAS.map(tarjeta));
    pintarCmds();
    pintarCuentas();
    pintarRegistro();
  }

  $("#bm-activo").addEventListener("change", (e) => {
    guardar({ activo: e.target.checked });
    $("#bm-estado").textContent = e.target.checked ? "Activo" : "Apagado";
    $("#dot-bot").classList.toggle("live", e.target.checked);
    toast(e.target.checked ? "🛡 Bot de moderación activo" : "Bot de moderación apagado");
  });
  $$("#bm-exentos button").forEach(
    (b) =>
      (b.onclick = () => {
        b.classList.toggle("on");
        guardar({ exentos: { ...B.cfg.exentos, [b.dataset.x]: b.classList.contains("on") } });
      }),
  );
  $("#bm-espera").onchange = (e) => guardar({ esperaCmd: Math.max(0, Math.min(300, Number(e.target.value) || 0)) });
  $("#bm-cmd-mas").onclick = () => {
    if (B.cfg.comandos.length >= 30) return toast("Máximo 30 comandos.");
    B.cfg.comandos.push({ c: "!", r: "" });
    pintarCmds();
    $("#bm-cmds .bm-cmd:last-child input")?.focus();
  };
  X.on.bot((b) => {
    const cfg = B?.cfg;
    B = { ...b, cfg: cfg || b.cfg };
    pintarCuentas();
    pintarRegistro();
  });

  (async () => {
    const st = await X.estado();
    B = st.bot;
    pintar();
  })();
})();
