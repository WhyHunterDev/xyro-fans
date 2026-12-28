// Genera src/ui/especiales-catalogo.js desde src/overlays/especiales/catalogo.json
// (la ventana de la app no puede pedir JSON por fetch: su CSP solo deja cargar scripts propios).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const cat = JSON.parse(fs.readFileSync(path.join(raiz, "src/overlays/especiales/catalogo.json"), "utf8"));
export const texto = `// Generado por herramientas/catalogo.mjs desde overlays/especiales/catalogo.json. No editar a mano.\nwindow.XS_ESPECIALES = ${JSON.stringify(cat.overlays)};\nwindow.XS_PACKS = ${JSON.stringify({ packs: cat.packs, piezas: cat.piezas })};\n`;
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(raiz, "src/ui/especiales-catalogo.js"), texto);
  console.log("especiales-catalogo.js listo");
}
