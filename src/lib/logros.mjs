// Lo que logran los fans jugando, y las comunidades donde está una persona.
const TIPOS = new Set(["victoria", "racha", "jefe", "isla", "nivel_pase", "logro"]);

/** Los avisos del juego, listos para mostrarse: solo los conocidos y con textos cortos. */
export const limpiarAvisos = (avisos) =>
  (Array.isArray(avisos) ? avisos : [])
    .filter((v) => v && TIPOS.has(v.tipo) && v.jugador && v.texto)
    .slice(-10)
    .map((v) => ({ id: String(v.id ?? ""), tipo: v.tipo, jugador: String(v.jugador).slice(0, 40), texto: String(v.texto).slice(0, 90) }));

/** El dueño no figura como miembro de su comunidad: se agrega primera. null = no se pudieron cargar. */
export function conLaPropia(lista, c) {
  if (!c?.slug) return lista ?? null;
  const propia = lista?.find((x) => x.slug === c.slug) || { slug: c.slug, nombre: c.nombre, foto: c.foto_url || null, puntos: 0, puesto: null };
  return [{ ...propia, mia: true }, ...(lista || []).filter((x) => x.slug !== c.slug)];
}
