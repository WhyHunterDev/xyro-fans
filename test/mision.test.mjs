import test from "node:test";
import assert from "node:assert/strict";
import { Mision } from "../src/lib/mision.mjs";
import { Twitch } from "../src/conectores/twitch.mjs";

const nueva = (...tipos) => {
  const r = { t: 0 };
  r.m = new Mision({ ahora: () => r.t });
  r.m.poner(tipos.map((tipo) => ({ id: tipo, tipo })));
  return r;
};
const like = (u, n, plataforma = "tiktok") => ({ plataforma, tipo: "like", usuario: u, cantidad: n });
const chat = (u, texto, plataforma = "tiktok") => ({ plataforma, tipo: "chat", usuario: u, texto });

test("taptaps: junta por persona; en Twitch y Kick cuentan los comentarios", () => {
  const { m } = nueva("taps");
  m.entrada(like("@Ana", 15));
  m.entrada(like("ana", 10));
  m.entrada(like("leo", 5, "twitch"));
  m.entrada(chat("ana", "hola"));
  m.entrada(chat("leo", "hola", "twitch"));
  assert.deepEqual(m.tomar(), [{ plataforma: "tiktok", usuario: "ana", taps: 25 }, { plataforma: "twitch", usuario: "leo", comentarios: 1 }]);
  assert.deepEqual(m.tomar(), []);
});

test("varias misiones a la vez: cada acción va a lo suyo", () => {
  const { m } = nueva("taps", "comentarios", "minutos");
  m.entrada(like("ana", 5));
  m.entrada(chat("ana", "hola"));
  m.minuto(["tiktok:ana", "tiktok:ana"]);
  m.entrada({ plataforma: "tiktok", tipo: "gift", usuario: "ana", cantidad: 5 }); // no hay misión de regalos
  assert.deepEqual(m.tomar(), [{ plataforma: "tiktok", usuario: "ana", taps: 5, comentarios: 1, minutos: 1 }]);
});

test("comentarios: el spam no suma", () => {
  const r = nueva("comentarios");
  const di = (texto) => r.m.entrada(chat("leo", texto, "kick"));
  di("hola");
  di("otra cosa"); // muy seguido
  r.t = 11_000;
  di("HOLA "); // repetido
  di("vamos");
  assert.equal(r.m.tomar()[0].comentarios, 2);
});

test("regalos: bits, kicks, monedas y subs", () => {
  const { m } = nueva("regalos");
  m.entrada({ plataforma: "twitch", tipo: "gift", usuario: "ana", cantidad: 50 });
  m.entrada({ plataforma: "twitch", tipo: "sub", usuario: "ana" });
  assert.equal(m.tomar()[0].regalos, 150);
});

test("sin red se guarda; sin cuenta espera un minuto; lo cumplido ya no se junta", () => {
  const r = nueva("taps");
  r.m.entrada(like("ana", 5));
  let lote = r.m.tomar();
  r.m.devolver(lote);
  r.m.entrada(like("ana", 5));
  lote = r.m.tomar();
  assert.equal(lote[0].taps, 10);
  r.m.respuesta(lote, ["sin_cuenta"]);
  r.m.entrada(like("ana", 5));
  assert.equal(r.m.tomar().length, 0);
  r.t = 61_000;
  r.m.entrada(like("ana", 5));
  assert.equal(r.m.junta.size, 1);
  r.m.poner([{ id: "a", tipo: "taps", cumplida: true }]);
  assert.equal(r.m.junta.size, 0);
  r.m.entrada(like("ana", 5));
  assert.equal(r.m.junta.size, 0);
});

test("Twitch: lista de quienes están en el chat (entran y salen)", () => {
  const t = new Twitch();
  for (const l of [":x.tmi.twitch.tv 353 justinfan1 = #canal :ana leo justinfan1", ":mika!mika@mika.tmi.twitch.tv JOIN #canal", ":leo!leo@leo.tmi.twitch.tv PART #canal"]) t.presencia(l);
  assert.deepEqual([...t.presentes], ["ana", "mika"]);
});
