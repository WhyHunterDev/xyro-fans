// Servidor local para los overlays de OBS (solo 127.0.0.1, no sale a internet).
//   /overlay/top       tops de la comunidad (vertical u horizontal)
//   /overlay/alertas   alertas en vivo (puntos, regalos, nuevos vínculos)
//   /overlay/codigo    cartel "escribe tu código en el chat"
//   /overlay/x/<id>    overlays especiales 3D (inicio, pausa, final, marco, redes…)
//   /datos             datos actuales en JSON   ·   /eventos  stream SSE
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

export class OverlayServer {
  constructor(dir, medios) {
    this.dir = dir;
    this.medios = medios;
    this.clientes = new Set();
    this.datos = {};
    this.estilo = {};
    this.puerto = null;
  }
  publicar(tipo, payload) {
    const msg = `data: ${JSON.stringify({ ...payload, canal: tipo })}\n\n`;
    for (const res of this.clientes) res.write(msg);
  }
  setEstilo(e) {
    this.estilo = e || {};
    this.publicar("estilo", this.estilo);
  }
  setDatos(d) {
    this.datos = d;
    this.publicar("datos", {});
  }
  async iniciar(puertos = [4777, 4778, 4779, 4780]) {
    for (const p of puertos) {
      try {
        await this.escuchar(p);
        this.puerto = p;
        return p;
      } catch {
        /* probar el siguiente */
      }
    }
    return null;
  }
  escuchar(p) {
    return new Promise((resolve, reject) => {
      const srv = http.createServer((req, res) => this.atender(req, res));
      srv.once("error", reject);
      srv.listen(p, "127.0.0.1", () => {
        this.srv = srv;
        resolve();
      });
    });
  }
  atender(req, res) {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/login") return this.login(req, res);
    if (url.pathname === "/bot") return this.vueltaBot(req, res);
    if (url.pathname === "/canal") return this.vueltaBot(req, res, "canal");
    if (url.pathname === "/eventos") {
      if (/\bOBS\//.test(req.headers["user-agent"] || "")) this.onObs?.();
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
      res.write("retry: 2000\n\n");
      this.clientes.add(res);
      const ping = setInterval(() => res.write(": ping\n\n"), 20000);
      req.on("close", () => {
        clearInterval(ping);
        this.clientes.delete(res);
      });
      return;
    }
    if (url.pathname === "/datos") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      return res.end(JSON.stringify({ ...this.datos, estilo: this.estilo }));
    }
    const med = /^\/medios\/([a-z0-9_-]+\.(png|jpe?g|webp|gif|mp3|wav|ogg))$/i.exec(url.pathname);
    if (med && this.medios) {
      const f = path.join(this.medios, med[1]);
      if (!fs.existsSync(f)) {
        res.writeHead(404);
        return res.end();
      }
      const ext = med[2].toLowerCase();
      const TIPO_MED = { png: "image/png", gif: "image/gif", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg" };
      res.writeHead(200, { "content-type": TIPO_MED[ext], "cache-control": "max-age=86400" });
      return fs.createReadStream(f).pipe(res);
    }
    // Overlays especiales 3D (los mismos de la galería web): /overlay/x/<id> y sus archivos comunes
    const esp = /^\/overlay\/x\/([a-z0-9_-]+)(\.html|\.js|\.css|\.json|\.webp|\.glb)?$/.exec(url.pathname);
    if (esp) {
      const ext = esp[2] || ".html";
      const f = path.join(this.dir, "especiales", esp[1] + ext);
      if (!fs.existsSync(f)) {
        res.writeHead(404);
        return res.end("No existe");
      }
      if (ext === ".webp" || ext === ".glb") {
        res.writeHead(200, { "content-type": ext === ".glb" ? "model/gltf-binary" : "image/webp", "cache-control": "max-age=86400" });
        return fs.createReadStream(f).pipe(res);
      }
      const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
      res.writeHead(200, { "content-type": `${tipos[ext]}; charset=utf-8`, "cache-control": "no-store" });
      return fs.createReadStream(f).pipe(res);
    }
    const mapa = {
      "/overlay/top": "top.html",
      "/overlay/alertas": "alertas.html",
      "/overlay/codigo": "codigo.html",
      "/overlay/meta": "meta.html",
      "/overlay/escena": "escena.html",
      "/overlay/comun.css": "comun.css",
      "/overlay/comun.js": "comun.js",
    };
    const f = mapa[url.pathname];
    if (!f) {
      res.writeHead(404);
      return res.end("No existe");
    }
    const tipo = f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "text/javascript" : "text/html";
    res.writeHead(200, { "content-type": `${tipo}; charset=utf-8`, "cache-control": "no-store" });
    fs.createReadStream(path.join(this.dir, f)).pipe(res);
  }
  // Vuelta del «Entrar con Google» de la web: la web abre /login#s=<estado>&at=<token>.
  // El token viaja en el # (no llega al servidor ni a registros); esta página lo manda
  // por POST al mismo 127.0.0.1 y la app lo usa una sola vez (onLogin valida el estado).
  login(req, res) {
    if (req.method === "GET") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" });
      return res.end(PAGINA_LOGIN);
    }
    const origen = req.headers.origin;
    if (req.method !== "POST" || (origen && origen !== `http://127.0.0.1:${this.puerto}`)) {
      res.writeHead(403);
      return res.end();
    }
    let cuerpo = "";
    req.on("data", (c) => {
      cuerpo += c;
      if (cuerpo.length > 20000) req.destroy();
    });
    req.on("end", () => {
      let ok = false;
      try {
        const { s, at } = JSON.parse(cuerpo);
        ok = !!this.onLogin?.(String(s || ""), String(at || ""));
      } catch {
        ok = false;
      }
      res.writeHead(ok ? 200 : 400, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok }));
    });
  }
  // Vuelta de «Conectar bot» (Twitch/Kick): la web abre /bot#s=&p=&at=&rt=&exp=&id=&u=
  // Vuelta de «Iniciar sesión con…» (conectar el LIVE): /canal#s=&p=&u=&id=
  vueltaBot(req, res, tipo = "bot") {
    if (req.method === "GET") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" });
      return res.end(tipo === "canal" ? PAGINA_CANAL : PAGINA_BOT);
    }
    const origen = req.headers.origin;
    if (req.method !== "POST" || (origen && origen !== `http://127.0.0.1:${this.puerto}`)) {
      res.writeHead(403);
      return res.end();
    }
    let cuerpo = "";
    req.on("data", (c) => {
      cuerpo += c;
      if (cuerpo.length > 20000) req.destroy();
    });
    req.on("end", () => {
      let ok = false;
      try {
        const d = JSON.parse(cuerpo);
        const limpio = Object.fromEntries(["s", "p", "at", "rt", "exp", "id", "u", "error"].map((k) => [k, String(d[k] ?? "").slice(0, 4000)]));
        ok = !!(tipo === "canal" ? this.onCanal : this.onBot)?.(limpio);
      } catch {
        ok = false;
      }
      res.writeHead(ok ? 200 : 400, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok }));
    });
  }
  cerrar() {
    for (const r of this.clientes) r.end();
    this.srv?.close();
  }
}

const PAGINA_LOGIN = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Xyro Club</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(60% 50% at 50% 0%,#3b0d5c 0%,#09090b 70%);color:#f4f4f5;font:16px system-ui,Segoe UI,sans-serif}
.c{text-align:center;padding:40px 48px;border:1px solid #ffffff1a;border-radius:24px;background:#18181bcc;max-width:420px}
.i{width:64px;height:64px;border-radius:50%;margin:0 auto 18px;display:grid;place-items:center;font-size:30px;background:linear-gradient(135deg,#c04bff,#ff4fa3)}
h1{font-size:22px;margin:0 0 8px}p{color:#a1a1aa;margin:0}</style></head>
<body><div class="c"><div class="i" id="i">…</div><h1 id="t">Conectando con Xyro Club…</h1><p id="p">Un momento.</p></div>
<script>(async()=>{const q=new URLSearchParams(location.hash.slice(1));history.replaceState(null,"",location.pathname);
const set=(i,t,p)=>{document.getElementById("i").textContent=i;document.getElementById("t").textContent=t;document.getElementById("p").textContent=p};
try{const r=await fetch("/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({s:q.get("s"),at:q.get("at")})});
if(!r.ok)throw 0;set("✓","¡Listo! Ya entraste","Vuelve a la app Xyro Club. Puedes cerrar esta pestaña.")}
catch(e){set("!","No se pudo conectar","Vuelve a la app y toca «Entrar con Google» otra vez.")}})()</script></body></html>`;

const PAGINA_BOT = PAGINA_LOGIN.replace('fetch("/login"', 'fetch("/bot"')
  .replace('body:JSON.stringify({s:q.get("s"),at:q.get("at")})', "body:JSON.stringify(Object.fromEntries(q))")
  .replace("¡Listo! Ya entraste", "¡Listo! Bot conectado")
  .replace("toca «Entrar con Google» otra vez", "toca «Conectar» otra vez");
const PAGINA_CANAL = PAGINA_BOT.replace('fetch("/bot"', 'fetch("/canal"').replace("¡Listo! Bot conectado", "¡Listo! Tu LIVE quedó conectado");
