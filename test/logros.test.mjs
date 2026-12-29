import assert from "node:assert/strict";
import test from "node:test";
import { conLaPropia, limpiarAvisos } from "../src/lib/logros.mjs";

test("avisos del juego: solo tipos conocidos, con texto y recortados", () => {
  const r = limpiarAvisos([{ id: 1, tipo: "victoria", jugador: "Mika", texto: "x".repeat(200) }, { id: 2, tipo: "otro", jugador: "a", texto: "b" }, { id: 3, tipo: "jefe", jugador: "Leo" }, null]);
  assert.equal(r.length, 1);
  assert.equal(r[0].texto.length, 90);
  assert.deepEqual(limpiarAvisos(null), []);
});

test("la comunidad propia sale primera y una sola vez", () => {
  const c = { slug: "luna", nombre: "Luna", foto_url: null };
  assert.deepEqual(conLaPropia([{ slug: "rafa" }], c).map((x) => [x.slug, !!x.mia]), [["luna", true], ["rafa", false]]);
  assert.equal(conLaPropia([{ slug: "rafa" }, { slug: "luna", puntos: 5 }], c)[0].puntos, 5);
  assert.equal(conLaPropia([{ slug: "rafa" }, { slug: "luna" }], c).length, 2);
  assert.equal(conLaPropia(null, null), null);
  assert.equal(conLaPropia(null, c).length, 1);
});
