// Misiones de comunidad: las pone Xyro Club, iguales para todos, y avanzan solas durante el live.
// La meta, los topes y los premios los decide la base (supabase/fans-misiones-club.sql).
"use strict";
(() => {
  const TIPOS = {
    comentarios: { ico: "💬", n: "Llenen el chat", d: "Comentarios de tus fans (el spam no cuenta)", u: "comentarios", plats: ["tiktok", "twitch", "kick"] },
    minutos: { ico: "⏱️", n: "Quédense en el live", d: "Minutos participando o en tu chat de Twitch", u: "minutos", plats: ["tiktok", "twitch", "kick"] },
    taps: { ico: "❤️", n: "Den taptaps", d: "En Twitch y Kick, cada comentario vale 20", u: "taptaps", plats: ["tiktok", "twitch", "kick"] },
    regalos: { ico: "🎁", n: "Apoyen en equipo", d: "Monedas, bits, Kicks y subs", u: "en regalos", plats: ["tiktok", "twitch", "kick"] },
  };
  const gema = '<svg viewBox="0 0 100 110" aria-hidden="true"><path fill="#7de8ff" d="M50 4 20 36 50 106z"/><path fill="#a24bff" d="M50 4 80 36 50 106z"/><path fill="#fff" opacity=".6" d="M50 4 36 38 50 46z"/><path fill="#ff7ab0" opacity=".7" d="M50 4 64 38 50 46z"/><path fill="#fff" opacity=".18" d="M20 36 36 38 50 106z"/></svg>';
  let desfase = 0;
  const D = () => E?.misiones;
  const frs = (n) => (n === 1 ? "1 fragmento" : `${fmt(n)} fragmentos`);
  const dia = (iso) => new Date(iso).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "short" });
  function falta(iso) {
    const s = Math.max(0, Math.round((Date.parse(iso) - Date.now() - desfase) / 1000));
    const h = Math.floor(s / 3600);
    return h >= 48 ? `${Math.floor(h / 24)} días` : h ? `${h} h ${Math.floor((s % 3600) / 60)} min` : `${Math.ceil(s / 60)} min`;
  }

  function tarjeta(m) {
    const t = TIPOS[m.tipo];
    const c = el("article", "mi-m" + (m.evento ? " ev" : "") + (m.cumplida ? " ok" : ""));
    const tit = el("div");
    if (m.evento) tit.append(el("span", "mi-ev", `Evento de Xyro Club · quedan ${falta(m.vence_en)}`));
    tit.append(el("h4", "", m.titulo || t.n));
    const que = el("div", "mi-que");
    const lg = el("span", "mi-plats");
    lg.innerHTML = t.plats.map((p) => `<svg class="mi-lg"><use href="#lg-${p}"/></svg>`).join("");
    que.append(lg, el("span", "muted chico", t.d));
    const gana = el("div", "mi-gana");
    const g = el("span", "mi-gemas");
    g.innerHTML = gema.repeat(m.fragmentos);
    gana.append(g, el("span", "muted chico", m.cumplida ? "Ganados" : frs(m.fragmentos)));
    const barra = el("div", "mi-barra");
    const i = el("i");
    i.style.width = `${Math.min(100, (m.progreso / m.objetivo) * 100)}%`;
    barra.append(i);
    const pie = el("div", "mi-pie");
    const caras = el("span", "mi-caras muted");
    if (m.top.length) caras.append(...m.top.slice(0, 3).map((x) => avatar(x.alias, x.foto)), el("span", "", m.fans === 1 ? "1 fan sumando" : `${fmt(m.fans)} fans sumando`));
    else caras.append("Aún nadie suma");
    pie.append(el("b", "", m.cumplida ? "✅ ¡Cumplida!" : `${fmt(m.progreso)} / ${fmt(m.objetivo)} ${t.u}`), caras);
    c.append(el("span", "mi-ico", t.ico), tit, gana, que, barra, pie);
    return c;
  }

  function pintar() {
    const d = D();
    if (d?.ahora && d.ahora !== pintar.ahora) {
      pintar.ahora = d.ahora;
      desfase = Date.parse(d.ahora) - Date.now();
    }
    const lista = d?.misiones || [];
    const hoy = lista.filter((m) => !m.evento);
    $("#mi-eventos").replaceChildren(...lista.filter((m) => m.evento).map(tarjeta));
    $("#mi-dia").replaceChildren(...hoy.map(tarjeta));
    $("#mi-reloj").textContent = hoy.length ? `Cambian en ${falta(hoy[0].vence_en)}` : "Cargando…";
    $("#dot-mision").classList.toggle("hay", lista.some((m) => m.evento && !m.cumplida));
    $("#mi-sin").hidden = !d?.sinCuenta;
    $("#mi-sin").textContent = d?.sinCuenta === 1 ? "1 persona participa sin cuenta conectada y no suma. Dile que entre a tu comunidad." : `${fmt(d?.sinCuenta || 0)} personas participan sin cuenta conectada y no suman. Diles que entren a tu comunidad.`;
    $("#mi-nota").textContent = !d ? "" : d.conectados < 3 ? `Hacen falta 3 fans con su cuenta conectada; tienes ${d.conectados}.` : `${fmt(d.conectados)} fans conectados pueden sumar.`;
    // Fragmentos e impulsos
    const n = d?.fragmentos || 0;
    $("#mi-frag").innerHTML = Array.from({ length: 10 }, (_, i) => `<span class="${i < Math.min(10, n) ? "si" : ""}">${gema}</span>`).join("");
    $("#mi-frag-n").textContent = `${fmt(n)} de 10`;
    const act = d?.impulsos || [];
    $("#mi-impulso").disabled = n < 10 || act.length >= 3;
    $("#mi-frag-t").textContent = act.length >= 3 ? "Ya tienes los 3 impulsos que se pueden tener a la vez." : n >= 10 ? "¡Listo! Úsalo cuando quieras subir." : `Faltan ${frs(10 - n)} para tu próximo impulso.`;
    $("#mi-activos").replaceChildren(...act.map((h) => el("li", "", `🚀 +10 de Poder hasta el ${dia(h)}`)));
  }

  $("#mi-impulso").onclick = async (ev) => {
    ev.currentTarget.disabled = true;
    $("#mi-error").textContent = "";
    try {
      E.misiones = await X.mision("impulso", {});
      toast("🚀 ¡Impulso activado! Tu comunidad tiene +10 de Poder por 7 días.");
    } catch (e) {
      $("#mi-error").textContent = errTxt(e);
    }
    pintar();
  };
  $("#mi-obs").onclick = () => X.copiar(`${E.overlay}/overlay/x/mision`).then(() => toast("Enlace copiado. En OBS: Fuente → Navegador, 1000×260."));
  $("#mi-avisar").onclick = () => X.copiar(`🎯 ¡Tenemos misiones de comunidad! Entra a ${webUrl().replace("//creators.xyrostudio.net", "//fans.xyrostudio.net")}, conecta tu cuenta y ayúdanos a cumplirlas.`).then(() => toast("Mensaje copiado. Pégalo en tu chat."));
  X.on.mision((d) => {
    if (!E) return;
    E.misiones = d;
    pintar();
  });
  setInterval(() => $("#t-misiones").hidden || pintar(), 30_000);
  window.XyroMisiones = { pintar };
  if (E?.vinculado) pintar();
})();
