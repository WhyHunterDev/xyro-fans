// Overlays especiales: el servidor local los sirve y el catálogo está completo.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OverlayServer } from "../src/lib/overlay.mjs";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/overlays");

test("catálogo: cada overlay tiene su archivo y campos", () => {
  const cat = JSON.parse(fs.readFileSync(path.join(dir, "especiales/catalogo.json"), "utf8"));
  assert.ok(cat.overlays.length >= 12);
  for (const o of cat.overlays) {
    assert.ok(fs.existsSync(path.join(dir, "especiales", o.id + ".html")), o.id);
    assert.ok(o.w > 0 && o.h > 0 && Array.isArray(o.campos), o.id);
  }
  assert.ok(cat.packs.length >= 4);
  for (const z of cat.piezas) assert.ok(fs.existsSync(path.join(dir, "especiales", z.archivo + ".html")), z.clave);
});

test("servidor: /overlay/x/<id>, archivos comunes y nada fuera de la carpeta", async () => {
  const srv = new OverlayServer(dir, null);
  const p = await srv.iniciar([4797, 4798]);
  const get = (u) => fetch(`http://127.0.0.1:${p}${u}`);
  try {
    let r = await get("/overlay/x/inicio");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /text\/html/);
    assert.equal((await get("/overlay/x/xo.js")).status, 200);
    assert.equal((await get("/overlay/x/catalogo.json")).status, 200);
    assert.equal((await get("/overlay/x/xyrito")).status, 200);
    for (let i = 1; i <= 5; i++) {
      r = await get(`/overlay/x/xyrito-${i}.webp`);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get("content-type"), "image/webp");
    }
    assert.equal((await get("/overlay/x/no-existe")).status, 404);
    assert.equal((await get("/overlay/x/..%2Fmain")).status, 404);
    assert.equal((await get("/overlay/top")).status, 200);
  } finally {
    srv.cerrar();
  }
});

test("la app tiene el catálogo al día (npm run catalogo)", async () => {
  const { texto } = await import("../herramientas/catalogo.mjs");
  // En Windows git puede bajar el archivo con \r\n
  assert.equal(fs.readFileSync(path.join(dir, "../ui/especiales-catalogo.js"), "utf8").replace(/\r\n/g, "\n"), texto);
});
