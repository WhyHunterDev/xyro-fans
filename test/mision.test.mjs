import test from "node:test";
import assert from "node:assert/strict";
import { Mision } from "../src/lib/mision.mjs";
import { Twitch } from "../src/conectores/twitch.mjs";

const nueva = (tipo) => {
  const r = { t: 0 };
  r.m = new Mision({ ahora: () => r.t });
  r.m.poner({ id: "a", tipo });
  return r;
};
const like = (u, n, plataforma = "tiktok") => ({ plataforma, tipo: "like", usuario: u, cantidad: n });

test("taptaps: junta por persona y solo de TikTok", () => {
  const { m } = nueva("taps");
  m.entrada(like("@Ana", 15));
  m.entrada(like("ana", 10));
  m.entrada(like("leo", 5, "twitch"));
  m.entrada({ plataforma: "tiktok", tipo: "chat", usuario: "ana", texto: "hola" });
  assert.deepEqual(m.tomar(), [{ plataforma: "tiktok", usuario: "ana", n: 25 }]);
  assert.deepEqual(m.tomar(), []);
});

test("comentarios: el spam no suma", () => {
  const r = nueva("comentarios");
  const di = (texto) => r.m.entrada({ plataforma: "kick", tipo: "chat", usuario: "leo", texto });
  di("hola");
  di("otra cosa"); // muy seguido
  r.t = 11_000;
  di("HOLA "); // repetido
  di("vamos");
  assert.equal(r.m.tomar()[0].n, 2);
});

test("regalos: bits, kicks, monedas y subs", () => {
  const { m } = nueva("regalos");
  m.entrada({ plataforma: "twitch", tipo: "gift", usuario: "ana", cantidad: 50 });
  m.entrada({ plataforma: "twitch", tipo: "sub", usuario: "ana" });
  assert.equal(m.tomar()[0].n, 150);
});

test("sin red se guarda; sin cuenta espera un minuto; otra misión empieza de cero", () => {
  const r = nueva("taps");
  r.m.entrada(like("ana", 5));
  let lote = r.m.tomar();
  r.m.devolver(lote);
  r.m.entrada(like("ana", 5));
  lote = r.m.tomar();
  assert.equal(lote[0].n, 10);
  r.m.respuesta(lote, ["sin_cuenta"]);
  r.m.entrada(like("ana", 5));
  assert.equal(r.m.tomar().length, 0);
  r.t = 61_000;
  r.m.entrada(like("ana", 5));
  assert.equal(r.m.junta.size, 1);
  r.m.poner({ id: "b", tipo: "taps" });
  assert.equal(r.m.junta.size, 0);
  r.m.poner({ id: "b", tipo: "taps", cumplida: true });
  r.m.entrada(like("ana", 5));
  assert.equal(r.m.junta.size, 0);
});

test("minutos: uno por persona presente", () => {
  const { m } = nueva("minutos");
  m.minuto(["twitch:ana", "twitch:ana", "kick:leo"]);
  m.minuto(["twitch:ana"]);
  assert.deepEqual(m.tomar().map((x) => x.n), [2, 1]);
});

test("Twitch: lista de quienes están en el chat (entran y salen)", () => {
  const t = new Twitch();
  for (const l of [":x.tmi.twitch.tv 353 justinfan1 = #canal :ana leo justinfan1", ":mika!mika@mika.tmi.twitch.tv JOIN #canal", ":leo!leo@leo.tmi.twitch.tv PART #canal"]) t.presencia(l);
  assert.deepEqual([...t.presentes], ["ana", "mika"]);
});
