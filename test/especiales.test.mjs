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
    for (const [f, tipo] of [["personaje", "text/html"], ["personaje-editor", "text/html"], ["pj_base.glb", "model/gltf-binary"], ["pj_torso_sudadera.webp", "image/webp"]]) {
      r = await get(`/overlay/x/${f}`);
      assert.equal(r.status, 200);
      assert.ok(r.headers.get("content-type").startsWith(tipo), f);
    }
    assert.equal((await get("/overlay/x/no-existe")).status, 404);
    assert.equal((await get("/overlay/x/..%2Fmain")).status, 404);
    assert.equal((await get("/overlay/top")).status, 200);
  } finally {
    srv.cerrar();
  }
});

test("personaje: cada prenda tiene modelo, miniatura, nombre en 3 idiomas y fila en el SQL", () => {
  const { prendas, parecidas } = JSON.parse(fs.readFileSync(path.join(dir, "../../herramientas/personaje-catalogo.json"), "utf8"));
  const editor = fs.readFileSync(path.join(dir, "especiales/personaje-editor.html"), "utf8");
  const rutas = ["fans-personaje", "fans-pro"].map((f) => path.join(dir, `../../../supabase/${f}.sql`));
  const sql = fs.existsSync(rutas[0]) ? rutas.map((r) => fs.readFileSync(r, "utf8")).join("\n") : null; // en xyro-fans solo está la app
  for (const p of prendas) {
    for (const e of ["glb", "webp"]) assert.ok(fs.existsSync(path.join(dir, `especiales/pj_${p.id}.${e}`)), `${p.id}.${e}`);
    assert.ok(editor.split(`${p.id}: "`).length - 1 >= 3, p.id);
    if (sql) assert.ok(sql.includes(`('${p.id}', '${p.ranura}'`), p.id);
  }
  // Las que solo existen en Xyro Royal: nombre en 3 idiomas y con qué dibujarlas.
  for (const [id, otra] of Object.entries(parecidas)) {
    assert.equal(editor.split(`${id}: "`).length - 1, 3, id);
    assert.ok(!otra || prendas.some((p) => p.id === otra), otra);
  }
});

test("la app tiene el catálogo al día (npm run catalogo)", async () => {
  const { texto } = await import("../herramientas/catalogo.mjs");
  // En Windows git puede bajar el archivo con \r\n
  assert.equal(fs.readFileSync(path.join(dir, "../ui/especiales-catalogo.js"), "utf8").replace(/\r\n/g, "\n"), texto);
});
