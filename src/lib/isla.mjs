// Los juegos (Xyro Royal y Expedición Xyro) se bajan aparte de la app, solo si alguien los quiere jugar.
// El release público de cada uno lleva su ficha .json { version, archivo, bytes, instalado, sha256 } y el .zip.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

const RELEASES = "https://github.com/WhyHunterDev/xyro-fans/releases/download";
export const JUEGOS = {
  royal: { carpeta: "Xyro Royal", base: `${RELEASES}/xyro-royal`, exe: "XyroRoyal.exe", json: "xyro-royal.json" },
  expedicion: { carpeta: "Expedicion Xyro", base: `${RELEASES}/expedicion-xyro`, exe: "ExpedicionXyro.exe", json: "expedicion-xyro.json" },
};
const MAX = 2 * 1024 ** 3;
const VERSION_RE = /^\d+\.\d+\.\d+$/;

export function limpiarFicha(f) {
  const bien =
    f && VERSION_RE.test(f.version) && /^[\w.-]+\.zip$/.test(f.archivo) && /^[0-9a-f]{64}$/.test(f.sha256) &&
    Number.isSafeInteger(f.bytes) && f.bytes > 0 && f.bytes < MAX;
  if (!bien) throw new Error("La información del juego llegó mal. Prueba más tarde.");
  const instalado = Number.isSafeInteger(f.instalado) && f.instalado > 0 ? f.instalado : f.bytes * 3;
  return { version: f.version, archivo: f.archivo, sha256: f.sha256, bytes: f.bytes, instalado };
}

export const masNueva = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

/** Código de una partida privada: 6 caracteres, sin I, L, O, 0 ni 1 (los que usa el juego). */
export const SALA_RE = /^[A-HJKMNP-Z2-9]{6}$/;
export const entraConSala = (v) => !!v && !masNueva("0.9.0", v);

const correr = (exe, args) =>
  new Promise((ok, mal) => {
    const p = spawn(exe, args, { windowsHide: true, stdio: "ignore" });
    p.once("error", mal);
    p.once("exit", (c) => (c === 0 ? ok() : mal(new Error(`${path.basename(exe)} salió con ${c}`))));
  });

// tar.exe viene con Windows 10 y 11 y sabe abrir .zip
const descomprimir = (zip, dir) =>
  correr(path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe"), ["-xf", zip, "-C", dir]);

const abrirExe = (exe, args = [], env = {}) =>
  new Promise((ok, mal) => {
    const p = spawn(exe, args, { cwd: path.dirname(exe), detached: true, stdio: "ignore", env: { ...process.env, ...env } });
    p.once("error", mal);
    p.once("spawn", () => {
      p.unref();
      ok(p);
    });
  });

export class Isla {
  constructor({ dir, juego = JUEGOS.royal, base = juego.base, fetch, avisar = () => {}, extraer = descomprimir, abrir = abrirExe, args = () => [], pase = async () => ({}) }) {
    // pase(): variables con la cuenta del jugador; si no hay cuenta, lanza el motivo y el juego no se abre
    Object.assign(this, { dir, juego, base, fetch, avisar, extraer, abrir, args, pase });
    this.fase = "nada"; // nada | bajando | instalando
    this.pct = 0;
    this.ficha = null;
    this.corte = null;
    this.jugando = false;
  }

  instalada() {
    let vs = [];
    try {
      vs = fs.readdirSync(this.dir).filter((v) => VERSION_RE.test(v) && fs.existsSync(path.join(this.dir, v, this.juego.exe)));
    } catch {}
    return vs.reduce((a, b) => (!a || masNueva(b, a) ? b : a), null);
  }

  estado() {
    const v = this.instalada();
    return {
      fase: this.fase, pct: this.pct, version: v, publicada: this.ficha?.version ?? null, jugando: this.jugando,
      nueva: this.ficha && (!v || masNueva(this.ficha.version, v)) ? this.ficha.version : null,
      megas: this.ficha ? Math.round(this.ficha.bytes / 1e6) : null,
    };
  }

  emitir() {
    this.avisar(this.estado());
  }

  async consultar() {
    const r = await this.fetch(`${this.base}/${this.juego.json}`, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (r.status === 404) throw new Error("El juego todavía no está disponible.");
    if (!r.ok) throw new Error("No se pudo consultar el juego. Prueba más tarde.");
    this.ficha = limpiarFicha(await r.json());
    return this.estado();
  }

  async instalar() {
    if (this.fase === "nada") await this.preparar();
    return this.estado();
  }

  async preparar() {
    this.fase = "bajando";
    this.pct = 0;
    const corte = (this.corte = new AbortController());
    this.emitir();
    const tmp = path.join(this.dir, "tmp");
    try {
      await this.consultar();
      const f = this.ficha;
      if (this.instalada() === f.version) return;
      await fsp.rm(tmp, { recursive: true, force: true });
      await fsp.mkdir(path.join(tmp, "juego"), { recursive: true });
      const disco = await fsp.statfs(tmp);
      if (disco.bavail * disco.bsize < f.bytes + f.instalado)
        throw new Error(`Falta espacio en el disco: el juego necesita ${Math.ceil((f.bytes + f.instalado) / 1e6)} MB libres.`);
      const zip = path.join(tmp, "juego.zip");
      await this.bajar(f, zip, corte);
      this.fase = "instalando";
      this.emitir();
      await this.extraer(zip, path.join(tmp, "juego"));
      if (!fs.existsSync(path.join(tmp, "juego", this.juego.exe))) throw new Error("La descarga vino incompleta. Prueba otra vez.");
      const final = path.join(this.dir, f.version);
      await fsp.rm(final, { recursive: true, force: true });
      await this.mover(path.join(tmp, "juego"), final);
      // Las versiones viejas se van; si una está abierta, se borra la próxima vez.
      for (const v of await fsp.readdir(this.dir))
        if (VERSION_RE.test(v) && v !== f.version) await fsp.rm(path.join(this.dir, v), { recursive: true, force: true }).catch(() => {});
    } catch (e) {
      if (corte.signal.aborted && corte.signal.reason === "usuario") return;
      throw e;
    } finally {
      await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
      this.fase = "nada";
      this.corte = null;
      this.emitir();
    }
  }

  async bajar(f, zip, corte) {
    const cortado = () => new Error("Se cortó la descarga. Revisa tu internet y prueba otra vez.");
    // Si pasan 30 s sin recibir nada, se da por cortada.
    let reloj;
    const latido = () => {
      clearTimeout(reloj);
      reloj = setTimeout(() => corte.abort("espera"), 30000);
    };
    const hash = createHash("sha256");
    const salida = await fsp.open(zip, "w");
    let n = 0;
    try {
      latido();
      const r = await this.fetch(`${this.base}/${f.archivo}`, { signal: corte.signal });
      if (!r.ok || !r.body) throw cortado();
      for await (const trozo of r.body) {
        latido();
        n += trozo.length;
        if (n > f.bytes) break;
        hash.update(trozo);
        await salida.writeFile(trozo);
        const pct = Math.floor((n / f.bytes) * 100);
        if (pct !== this.pct) {
          this.pct = pct;
          this.emitir();
        }
      }
    } catch (e) {
      throw e.code === "ENOSPC" ? new Error("Se llenó el disco mientras bajaba el juego.") : cortado();
    } finally {
      clearTimeout(reloj);
      await salida.close();
    }
    if (corte.signal.aborted) throw cortado();
    if (n !== f.bytes || hash.digest("hex") !== f.sha256) throw new Error("La descarga llegó dañada. Prueba otra vez.");
  }

  // El antivirus a veces retiene un momento los archivos recién escritos.
  async mover(de, a) {
    for (let i = 0; ; i++) {
      try {
        return await fsp.rename(de, a);
      } catch (e) {
        if (i >= 9 || !["EPERM", "EACCES", "EBUSY"].includes(e.code)) throw e;
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  }

  cancelar() {
    if (this.fase === "bajando") this.corte?.abort("usuario");
  }

  // sala: código de una partida privada. Solo lo entiende Xyro Royal desde la 0.9.0.
  async jugar(sala) {
    const v = this.instalada();
    if (!v) throw new Error("Primero descarga el juego.");
    if (this.jugando) return this.estado();
    this.jugando = true;
    let env;
    try {
      env = await this.pase();
    } catch (e) {
      this.jugando = false;
      throw e;
    }
    try {
      const p = await this.abrir(path.join(this.dir, v, this.juego.exe), [...this.args(), ...(entraConSala(v) && SALA_RE.test(sala || "") ? ["-sala", sala] : [])], env);
      p.once("exit", () => {
        this.jugando = false;
        this.emitir();
      });
    } catch {
      this.jugando = false;
      throw new Error("Windows no dejó abrir el juego. Revisa si tu antivirus lo bloqueó.");
    }
    this.emitir();
    return this.estado();
  }

  async quitar() {
    if (this.jugando) throw new Error("Cierra el juego antes de quitarlo.");
    if (this.fase !== "nada") throw new Error("Espera a que termine la descarga.");
    for (const v of await fsp.readdir(this.dir).catch(() => []))
      if (VERSION_RE.test(v)) await fsp.rm(path.join(this.dir, v), { recursive: true, force: true });
    this.emitir();
    return this.estado();
  }
}
