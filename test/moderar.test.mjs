import test from "node:test";
import assert from "node:assert/strict";
import { Moderador, limpiarMod } from "../src/lib/moderar.mjs";

const msg = (texto, rol = {}, usuario = "ana") => ({ tipo: "chat", plataforma: "twitch", usuario, texto, rol });

test("apagado no modera", () => {
  assert.equal(new Moderador({}).revisar(msg("www.spam.com")), null);
});

test("reglas básicas", () => {
  const M = new Moderador({ activo: true, reglas: { palabras: { lista: "tonto" }, mayus: { on: true } } });
  assert.equal(M.revisar(msg("hola")), null);
  assert.equal(M.revisar(msg("mira www.spam.com")).regla, "enlaces");
  assert.equal(M.revisar(msg("eres un t0nt0")).regla, "palabras");
  assert.equal(M.revisar(msg("HOLA A TODOS EN EL CHAT")).regla, "mayus");
});

test("exentos y dueño", () => {
  const M = new Moderador({ activo: true });
  assert.equal(M.revisar(msg("www.x.com", { mod: true })), null);
  assert.equal(M.revisar(msg("www.x.com", { dueno: true })), null);
  assert.equal(M.revisar(msg("www.x.com", { sub: true })).regla, "enlaces");
});

test("spam y bloqueados", () => {
  const M = new Moderador({ activo: true, reglas: { bloqueados: { lista: "@troll" } } });
  assert.equal(M.revisar(msg("hola", {}, "troll")).regla, "bloqueados");
  M.revisar(msg("compren"));
  M.revisar(msg("compren"));
  assert.equal(M.revisar(msg("compren")).regla, "spam");
});

test("comandos con espera y limpieza", () => {
  const M = new Moderador({ activo: true, comandos: [{ c: "Redes", r: "mis redes" }, { c: "!x", r: "" }] });
  assert.deepEqual(M.cfg.comandos, [{ c: "!redes", r: "mis redes" }]);
  assert.equal(M.comando(msg("!redes")), "mis redes");
  assert.equal(M.comando(msg("!redes")), null);
  assert.equal(limpiarMod({ reglas: { spam: { accion: "explotar", seg: 999999 } } }).reglas.spam.accion, "timeout");
  assert.equal(limpiarMod({ reglas: { spam: { seg: 999999 } } }).reglas.spam.seg, 86400);
});
