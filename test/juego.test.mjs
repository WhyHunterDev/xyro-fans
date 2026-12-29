// Las reglas del juego viven en la base; la pantalla y el overlay llevan una copia que no debe desviarse.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const lee = (r) => fs.readFileSync(new URL(r, import.meta.url), "utf8");

// El instalador se compila en otro repositorio que no lleva la carpeta supabase.
const sql = new URL("../../supabase/fans-juego.sql", import.meta.url);
test("juego: mismas reglas en la base, la pantalla y el overlay", { skip: !fs.existsSync(sql) }, () => {
  const base = JSON.parse(fs.readFileSync(sql, "utf8").match(/select '(\{"costo".+\})'::jsonb/)[1]);
  const web = JSON.parse(lee("../src/overlays/especiales/juego.html").match(/^const R = (\{.+\});$/m)[1]);
  assert.deepEqual(web, base);
  const ov = JSON.parse(lee("../src/overlays/especiales/juego-alertas.html").match(/OBRAS = (\[[\d, ]+\])/)[1]);
  assert.deepEqual(ov, base.obras.map((o) => o[0]));
});
