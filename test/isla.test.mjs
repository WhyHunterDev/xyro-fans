// El juego se baja, se comprueba y se instala; una descarga dañada nunca llega a instalarse.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Isla, limpiarFicha, masNueva } from "../src/lib/isla.mjs";

const ZIP = Buffer.alloc(300000, 7);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const ficha = (o = {}) => ({ version: "0.1.0", archivo: "XyroRoyal-0.1.0.zip", bytes: ZIP.length, instalado: 1000, sha256: sha(ZIP), ...o });

function armar(t, { f = ficha(), cuerpo = () => new Response(ZIP), extraer } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "isla-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const s = { f, avisos: [] };
  s.isla = new Isla({
    dir, base: "https://x.test",
    fetch: async (u, o) => (u.endsWith(".json") ? Response.json(s.f) : cuerpo(o)),
    avisar: (e) => s.avisos.push(e),
    extraer: extraer || (async (_z, d) => fs.writeFileSync(path.join(d, "XyroRoyal.exe"), "x")),
    abrir: async (_exe, args, env) => ((s.args = args), (s.env = env), (s.p = new EventEmitter())),
    pase: async () => {
      if (s.sinCuenta) throw new Error("Entra con tu cuenta de Xyro Club para jugar.");
      return { XYRO_JUGADOR: "xj_prueba" };
    },
    args: () => ["-xyro", "4777"],
  });
  s.dir = dir;
  return s;
}

test("isla: baja, instala y juega", async (t) => {
  const s = armar(t);
  assert.equal(s.isla.estado().version, null);
  const e = await s.isla.instalar();
  assert.equal(e.version, "0.1.0");
  assert.equal(e.nueva, null);
  assert.ok(s.avisos.some((a) => a.fase === "bajando" && a.pct === 100));
  assert.deepEqual(fs.readdirSync(s.dir), ["0.1.0"]);
  assert.equal((await s.isla.jugar()).jugando, true);
  assert.deepEqual(s.args, ["-xyro", "4777"]);
  await assert.rejects(s.isla.quitar(), /Cierra el juego/);
  s.p.emit("exit");
  assert.equal(s.isla.estado().jugando, false);
  assert.equal((await s.isla.quitar()).version, null);
});

test("isla: una versión nueva reemplaza a la vieja", async (t) => {
  const s = armar(t);
  await s.isla.instalar();
  s.f = ficha({ version: "0.10.0" });
  assert.equal((await s.isla.consultar()).nueva, "0.10.0");
  await s.isla.instalar();
  assert.deepEqual(fs.readdirSync(s.dir), ["0.10.0"]);
});

test("isla: descarga dañada, corta o sin el juego no se instala", async (t) => {
  const mala = Buffer.from(ZIP);
  mala[5] = 1;
  for (const o of [
    { cuerpo: () => new Response(mala) },
    { cuerpo: () => new Response(ZIP.subarray(0, 1000)) },
    { cuerpo: () => new Response(Buffer.concat([ZIP, ZIP])) },
    { cuerpo: () => new Response("", { status: 404 }) },
    { extraer: async () => {} },
  ]) {
    const s = armar(t, o);
    await assert.rejects(s.isla.instalar());
    assert.equal(s.isla.estado().version, null);
    assert.equal(s.isla.estado().fase, "nada");
    assert.deepEqual(fs.readdirSync(s.dir), []);
  }
});

test("isla: cancelar no es un error", async (t) => {
  const s = armar(t, {
    cuerpo: (o) =>
      new Response(new ReadableStream({
        start(c) {
          c.enqueue(ZIP.subarray(0, 100000));
          o.signal.addEventListener("abort", () => c.error(new Error("abort")));
          setTimeout(() => s.isla.cancelar(), 20);
        },
      })),
  });
  const e = await s.isla.instalar();
  assert.equal(e.fase, "nada");
  assert.equal(e.version, null);
});

test("isla: ficha y versiones", () => {
  assert.throws(() => limpiarFicha(ficha({ archivo: "../x.zip" })));
  assert.throws(() => limpiarFicha(ficha({ version: ".." })));
  assert.throws(() => limpiarFicha(ficha({ bytes: 1e12 })));
  assert.throws(() => limpiarFicha(null));
  assert.ok(masNueva("0.10.0", "0.9.9"));
  assert.ok(!masNueva("1.0.0", "1.0.0"));
});

test("isla: sin cuenta no se abre, y con cuenta recibe el pase", async (t) => {
  const s = armar(t);
  await s.isla.instalar();
  s.sinCuenta = true;
  await assert.rejects(s.isla.jugar(), /Entra con tu cuenta/);
  assert.equal(s.p, undefined);
  s.sinCuenta = false;
  assert.equal((await s.isla.jugar()).jugando, true);
  assert.equal(s.env.XYRO_JUGADOR, "xj_prueba");
  assert.ok(!s.args.join(" ").includes("xj_"));
});
