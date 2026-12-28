// Misiones de comunidad: toda la comunidad suma a una meta durante el live y gana fragmentos.
// La meta, los topes y los premios los pone la base (supabase/fans-misiones.sql).
"use strict";
(() => {
  const TIPOS = {
    taps: { ico: "❤️", n: "Taptaps", d: "Dan taps en tu live de TikTok", u: "taptaps", plats: ["tiktok"] },
    comentarios: { ico: "💬", n: "Comentarios", d: "Escriben en el chat (el spam no cuenta)", u: "comentarios", plats: ["tiktok", "twitch", "kick"] },
    regalos: { ico: "🎁", n: "Regalos", d: "Monedas, bits, Kicks y subs", u: "de valor", plats: ["tiktok", "twitch", "kick"] },
    minutos: { ico: "⏱️", n: "Ver el live", d: "Minutos participando o en tu chat de Twitch", u: "minutos", plats: ["tiktok", "twitch", "kick"] },
  };
  const NIVEL = ["Corta", "Media", "Épica"];
  const FRAG = [1, 2, 4];
  const gema = '<svg viewBox="0 0 100 110" aria-hidden="true"><path fill="#7de8ff" d="M50 4 20 36 50 106z"/><path fill="#a24bff" d="M50 4 80 36 50 106z"/><path fill="#fff" opacity=".6" d="M50 4 36 38 50 46z"/><path fill="#ff7ab0" opacity=".7" d="M50 4 64 38 50 46z"/><path fill="#fff" opacity=".18" d="M20 36 36 38 50 106z"/></svg>';
  let tipo = "comentarios";
  let nivel = 1;
  let horas = 2;
  let tocado = false;
  let desfase = 0;
  const D = () => E?.misiones;
  const viva = () => (D()?.mision && !D().mision.cumplida && Date.parse(D().mision.vence_en) > Date.now() + desfase ? D().mision : null);
  const frs = (n) => (n === 1 ? "1 fragmento" : `${fmt(n)} fragmentos`);
  const dia = (iso) => new Date(iso).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "short" });

  function logos(ps) {
    const s = el("span", "mi-plats");
    s.innerHTML = ps.map((p) => `<svg class="mi-lg"><use href="#lg-${p}"/></svg>`).join("");
    return s;
  }
  async function hacer(btn, a, d, ok) {
    btn.disabled = true;
    $("#mi-error").textContent = "";
    try {
      E.misiones = await X.mision(a, d);
      pintar();
      if (ok) toast(ok);
    } catch (e) {
      $("#mi-error").textContent = errTxt(e);
    } finally {
      btn.disabled = false;
      pintar(); // el botón queda apagado si ya no se puede usar
    }
  }

  function pintarElegir(d) {
    if (!tocado && E.panel?.canales?.some((k) => k.plataforma === "tiktok")) tipo = "taps";
    $("#mi-tipos").replaceChildren(
      ...Object.entries(TIPOS).map(([id, t]) => {
        const b = el("button", "mi-tipo" + (id === tipo ? " on" : ""));
        b.type = "button";
        b.setAttribute("aria-pressed", String(id === tipo));
        b.append(el("span", "mi-ico", t.ico), el("b", "", t.n), el("span", "muted chico", t.d), logos(t.plats));
        b.onclick = () => ((tipo = id), (tocado = true), pintar());
        return b;
      }),
    );
    $("#mi-niveles").replaceChildren(
      ...NIVEL.map((n, i) => {
        const b = el("button", "mi-nivel" + (i + 1 === nivel ? " on" : ""));
        b.type = "button";
        b.setAttribute("aria-pressed", String(i + 1 === nivel));
        const g = el("span", "mi-gemas");
        g.innerHTML = gema.repeat(FRAG[i]);
        b.append(el("b", "", n), el("span", "mi-meta", d ? `${fmt(d.metas[tipo][i])} ${TIPOS[tipo].u}` : "…"), g, el("span", "muted chico", `Gana ${frs(FRAG[i])}`));
        b.onclick = () => ((nivel = i + 1), pintar());
        return b;
      }),
    );
    $$("#mi-horas button").forEach((b) => b.classList.toggle("on", Number(b.dataset.h) === horas));
    const lleno = d && d.hoy >= d.max_hoy;
    $("#mi-activar").disabled = !d || lleno;
    $("#mi-nota").textContent = lleno
      ? "Ya cumplieron las 3 misiones de hoy. Mañana hay más."
      : d && d.conectados < 3
        ? `Hacen falta 3 fans con su cuenta conectada; tienes ${d.conectados}. Invítalos: en tu comunidad tocan «Conectar».`
        : d
          ? `${fmt(d.conectados)} fans conectados pueden sumar. Hoy: ${d.hoy} de ${d.max_hoy} misiones.`
          : "Cargando…";
    $("#mi-invitar").hidden = !d || lleno || d.conectados >= 3;
  }

  function pintarViva(m, d) {
    const t = TIPOS[m.tipo];
    $("#mi-v-ico").textContent = t.ico;
    $("#mi-v-t").textContent = m.cumplida ? "¡Misión cumplida!" : `${t.n} · ${NIVEL[m.nivel - 1]}`;
    $("#mi-v-n").textContent = `${fmt(m.progreso)} / ${fmt(m.objetivo)} ${t.u}`;
    $("#mi-v-b").style.width = `${Math.min(100, (m.progreso / m.objetivo) * 100)}%`;
    $("#mi-v-f").textContent = `${m.fans === 1 ? "1 fan sumando" : `${fmt(m.fans)} fans sumando`} · gana ${frs(m.fragmentos)}`;
    $("#mi-v-sin").hidden = !d.sinCuenta;
    $("#mi-v-sin").textContent = d.sinCuenta === 1 ? "1 persona participa sin cuenta conectada y no suma. Dile que entre a tu comunidad." : `${fmt(d.sinCuenta || 0)} personas participan sin cuenta conectada y no suman. Diles que entren a tu comunidad.`;
    $("#mi-v-top").replaceChildren(
      ...(m.top.length ? m.top.map((x, i) => {
        const li = el("li");
        li.append(el("span", "mi-pos", String(i + 1)), avatar(x.alias, x.foto), el("b", "", x.alias || "Fan"), el("span", "mi-n", fmt(x.n)));
        return li;
      }) : [el("li", "muted", "Aún nadie suma. ¡Anúnciala en tu live!")]),
    );
    reloj();
  }
  function reloj() {
    const m = viva();
    if (!m) return;
    const s = Math.max(0, Math.round((Date.parse(m.vence_en) - Date.now() - desfase) / 1000));
    const h = Math.floor(s / 3600);
    $("#mi-v-r").textContent = h ? `Quedan ${h} h ${Math.floor((s % 3600) / 60)} min` : `Quedan ${Math.floor(s / 60)} min ${s % 60} s`;
  }

  function pintar() {
    const d = D();
    if (d?.ahora) desfase = Date.parse(d.ahora) - Date.now();
    const m = viva();
    $("#mi-elegir").hidden = !!m;
    $("#mi-viva").hidden = !m;
    $("#dot-mision").classList.toggle("hay", !!m);
    if (m) pintarViva(m, d);
    else pintarElegir(d);
    // Fragmentos e impulsos
    const n = d?.fragmentos || 0;
    $("#mi-frag").innerHTML = Array.from({ length: 10 }, (_, i) => `<span class="${i < Math.min(10, n) ? "si" : ""}">${gema}</span>`).join("");
    $("#mi-frag-n").textContent = `${fmt(n)} de 10`;
    const act = d?.impulsos || [];
    const puede = n >= 10 && act.length < 3;
    $("#mi-impulso").disabled = !puede;
    $("#mi-frag-t").textContent = act.length >= 3 ? "Ya tienes los 3 impulsos que se pueden tener a la vez." : n >= 10 ? "¡Listo! Úsalo cuando quieras subir." : `Faltan ${frs(10 - n)} para tu próximo impulso.`;
    $("#mi-activos").replaceChildren(...act.map((h) => el("li", "", `🚀 +10 de Poder hasta el ${dia(h)}`)));
  }

  $$("#mi-horas button").forEach((b) => (b.onclick = () => ((horas = Number(b.dataset.h)), pintar())));
  $("#mi-activar").onclick = (ev) => hacer(ev.currentTarget, "iniciar", { tipo, nivel, horas }, "🎯 ¡Misión en marcha! Anúnciala en tu live.");
  let seguro = 0;
  $("#mi-terminar").onclick = (ev) => {
    const b = ev.currentTarget;
    if (Date.now() - seguro > 4000) {
      seguro = Date.now();
      b.textContent = "¿Seguro? Se pierde el avance";
      return setTimeout(() => (b.textContent = "Terminar misión"), 4000);
    }
    hacer(b, "terminar", {}, "Misión terminada.");
  };
  $("#mi-impulso").onclick = (ev) => hacer(ev.currentTarget, "impulso", {}, "🚀 ¡Impulso activado! Tu comunidad tiene +10 de Poder por 7 días.");
  $("#mi-obs").onclick = () => X.copiar(`${E.overlay}/overlay/x/mision`).then(() => toast("Enlace copiado. En OBS: Fuente → Navegador, 1000×260."));
  const invita = () => X.copiar(`🎯 ¡Misión de comunidad en mi live! Entra a ${webUrl().replace("//creators.xyrostudio.net", "//fans.xyrostudio.net")}, conecta tu cuenta y ayúdanos a llegar a la meta.`).then(() => toast("Mensaje copiado. Pégalo en tu chat."));
  $("#mi-invitar").onclick = $("#mi-avisar").onclick = invita;
  X.on.mision((d) => {
    if (!E) return;
    E.misiones = d;
    pintar();
  });
  setInterval(() => {
    if ($("#t-misiones").hidden || $("#mi-viva").hidden) return;
    if (viva()) reloj();
    else pintar(); // se acabó el tiempo
  }, 1000);
  window.XyroMisiones = { pintar };
  if (E?.vinculado) pintar();
})();
