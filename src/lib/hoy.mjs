// Lo de hoy en Xyro Royal para la pantalla Juegos: misiones, evento de la semana y la meta del clan.
const MISIONES = {
  jugar2: "Juega 2 partidas", sacar5: "Elimina a 5 rivales", sacar10: "Elimina a 10 rivales", cofres4: "Abre 4 cofres", nidos3: "Supera 3 niveles en Expedición",
  minutos12: "Juega 12 minutos", ganar1: "Gana una partida", rodar10: "Rueda 10 veces", rotos40: "Derrota a 40 demonios en Expedición",
};
const EVENTOS = { expedicion: "Expedición", equipos: "Dúos y Escuadrones", relampago: "Relámpago", solo: "Solo" };
const num = (x) => (Number.isFinite(Number(x)) ? Math.max(0, Math.floor(Number(x))) : 0);

/** hoy = fans_juego_progreso('leer'), clan = fans_clan(slug). Devuelve null si el servidor no lo dio. */
export function resumenHoy(hoy, clan) {
  if (!hoy || hoy.ok === false || !Array.isArray(hoy.misiones)) return null;
  const metas = Array.isArray(clan?.metas) ? clan.metas : [];
  const meta = metas.find((m) => !m.lista);
  return {
    evento: EVENTOS[hoy.evento] || null,
    // Una misión nueva del juego que esta versión no conoce no se muestra
    misiones: hoy.misiones.filter((m) => MISIONES[m?.id]).map((m) => ({ texto: MISIONES[m.id], meta: num(m.meta) || 1, avance: Math.min(num(m.avance), num(m.meta) || 1), xp: num(m.xp) })),
    clan: clan?.slug
      ? {
          nombre: String(clan.nombre || ""),
          puesto: num(clan.puesto) || null,
          clanes: num(clan.clanes),
          puntos: num(clan.puntos),
          faltan: Math.max(0, num(clan.minimo) - num(clan.listos)),
          aporte: num(clan.aporte),
          n: meta ? num(meta.n) : metas.length,
          de: metas.length,
          meta: meta ? { puntos: num(meta.puntos), monedas: num(meta.monedas), fragmentos: num(meta.fragmentos) } : null,
        }
      : null,
  };
}
