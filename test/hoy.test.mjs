import test from "node:test";
import assert from "node:assert/strict";
import { resumenHoy } from "../src/lib/hoy.mjs";

const HOY = { misiones: [{ id: "jugar2", meta: 2, xp: 150, avance: 5 }, { id: "nueva", meta: 1, avance: 0 }], evento: "equipos", clan: "luna" };
const CLAN = { slug: "luna", nombre: "Luna", puesto: 1, clanes: 3, puntos: 1700, listos: 2, minimo: 3, aporte: 200, metas: [{ n: 1, puntos: 1500, monedas: 50, fragmentos: 1, lista: true }, { n: 2, puntos: 5000, monedas: 100, fragmentos: 2, lista: false }] };

test("junta misiones, evento y la meta que sigue", () => {
  const r = resumenHoy(HOY, CLAN);
  assert.equal(r.misiones.length, 1); // la que no conoce no sale
  assert.equal(r.misiones[0].avance, 2); // nunca pasa de la meta
  assert.equal(r.evento, "Dúos y Escuadrones");
  assert.deepEqual(r.clan.meta, { puntos: 5000, monedas: 100, fragmentos: 2 });
  assert.equal(r.clan.faltan, 1);
});
test("sin datos o sin clan no falla", () => {
  assert.equal(resumenHoy(null, null), null);
  assert.equal(resumenHoy({ ok: false }, null), null);
  assert.equal(resumenHoy({ misiones: [], evento: "otro" }, null).clan, null);
  assert.equal(resumenHoy(HOY, { ...CLAN, metas: CLAN.metas.map((m) => ({ ...m, lista: true })) }).clan.meta, null);
});
