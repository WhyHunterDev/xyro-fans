// La isla del juego de la comunidad: escenario 3D para PERSONAJE.crear(canvas, { mundo: ISLA.mundo }).
// Todo son formas simples de juguete; no baja modelos. ISLA.poner(estado) enseña lo que ya se construyó.
window.ISLA = (() => {
  let T, pieza = {}, mov = [], pendiente = null, reloj = 0, vuelo = 0, golpe = 0;
  const C = { pasto: "#58c472", pasto2: "#7ddb8c", tierra: "#8a5a3c", roca: "#6d5668", madera: "#a8703f", blanco: "#f6f1ea", tinta: "#2a2d42", oro: "#ffc53d", rosa: "#ff4d8d", lila: "#8b5cf6", cian: "#22d3ee", rojo: "#ef4444", agua: "#38bdf8" };
  const mats = {};
  const mat = (c, o = {}) => (mats[c + JSON.stringify(o)] ||= new T.Material({ color: c, roughness: o.r ?? 0.62, metalness: o.m ?? 0, emissive: o.e ? c : "#000000", emissiveIntensity: o.e ?? 0, transparent: !!o.a, opacity: o.a ?? 1 }));
  const G = {};
  const geo = (k, f) => (G[k] ||= f());
  const caja = (x, y, z) => geo("b" + [x, y, z], () => new T.Box(x, y, z));
  const cil = (a, b, h, n = 20) => geo("c" + [a, b, h, n], () => new T.Cilindro(a, b, h, n));
  const esf = (r, n = 16) => geo("s" + [r, n], () => new T.Esfera(r, n, Math.ceil(n * 0.7)));
  const cono = (r, h, n = 20) => geo("k" + [r, h, n], () => new T.Cono(r, h, n));
  const aro = (r, g, arco = 6.2832) => geo("t" + [r, g, arco], () => new T.Aro(r, g, 10, 32, arco));
  function m(padre, g, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const o = new T.Mesh(g, material);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.castShadow = o.receiveShadow = true;
    padre.add(o);
    return o;
  }
  // Cada pieza entra creciendo con rebote; las que se mueven registran su función en «mov».
  function lugar(escena, id, x, z, giro, hacer, escala = 1) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = giro;
    g.visible = false;
    hacer(g);
    escena.add(g);
    pieza[id] = { g, k: 0, on: false, escala };
  }

  const OBRAS = [
    ["fogata", -2.2, 1.35, 0, (g) => {
      for (let i = 0; i < 7; i++) m(g, esf(0.11, 10), mat(C.roca), Math.cos(i * 0.9) * 0.36, 0.06, Math.sin(i * 0.9) * 0.36);
      for (let i = 0; i < 3; i++) m(g, cil(0.05, 0.05, 0.5, 8), mat(C.madera), 0, 0.12, 0, Math.PI / 2 - 0.25, 0, i * 2.1).rotation.set(1.35, i * 2.1, 0);
      const f = [m(g, cono(0.2, 0.55, 10), mat("#ff7a1a", { e: 0.9 }), 0, 0.4, 0), m(g, cono(0.12, 0.38, 10), mat(C.oro, { e: 1 }), 0.03, 0.36, 0.09)];
      mov.push((t) => f.forEach((x, i) => x.scale.set(1 + Math.sin(t * 9 + i) * 0.1, 1 + Math.sin(t * 11 + i * 2) * 0.18, 1)));
    }],
    ["banderas", 0, -3.15, 0, (g) => {
      for (const s of [-1, 1]) {
        m(g, cil(0.045, 0.055, 1.9, 10), mat(C.blanco), s * 1.45, 0.95, 0);
        m(g, esf(0.09, 12), mat(C.oro, { m: 0.5, r: 0.3 }), s * 1.45, 1.95, 0);
      }
      const col = [C.rosa, C.oro, C.cian, C.lila, C.pasto2, C.rosa, C.oro, C.cian, C.lila], v = [];
      col.forEach((c, i) => { const u = (i + 0.5) / col.length; v.push(m(g, cono(0.13, 0.26, 3), mat(c), -1.45 + u * 2.9, 1.76 - Math.sin(u * Math.PI) * 0.35, 0, Math.PI, 0, 0)); });
      mov.push((t) => v.forEach((x, i) => (x.rotation.z = Math.sin(t * 3 + i * 0.8) * 0.22)));
    }],
    ["jardin", 2.35, 1.35, 0, (g) => {
      const petalos = [C.rosa, C.oro, C.lila, "#ff8a1f", C.cian, C.blanco];
      const p = [];
      for (let i = 0; i < 6; i++) {
        const f = new T.Group();
        f.position.set(((i % 3) - 1) * 0.32, 0, (i > 2 ? 0.28 : 0) - 0.1);
        m(f, cil(0.02, 0.025, 0.3, 6), mat("#2f9e5b"), 0, 0.15, 0);
        for (let j = 0; j < 5; j++) m(f, esf(0.065, 8), mat(petalos[i]), Math.cos(j * 1.257) * 0.085, 0.33, Math.sin(j * 1.257) * 0.085);
        m(f, esf(0.055, 8), mat(C.oro, { e: 0.5 }), 0, 0.35, 0);
        g.add(f);
        p.push(f);
      }
      mov.push((t) => p.forEach((x, i) => (x.rotation.z = Math.sin(t * 1.6 + i) * 0.12)));
    }],
    ["estatua", -2.75, -1.1, 0.6, (g) => {
      const o = mat("#f0b429", { m: 0.75, r: 0.28 });
      m(g, cil(0.5, 0.58, 0.28, 8), mat(C.blanco), 0, 0.14, 0);
      m(g, cil(0.38, 0.42, 0.22, 8), mat("#d9d0c4"), 0, 0.39, 0);
      m(g, cono(0.26, 0.66, 14), o, 0, 0.83, 0);
      m(g, esf(0.21), o, 0, 1.25, 0);
      m(g, cil(0.05, 0.05, 0.5, 8), o, 0.24, 1.2, 0, 0, 0, -0.6);
      m(g, cil(0.05, 0.05, 0.4, 8), o, -0.2, 0.9, 0, 0, 0, 0.7);
      const e = m(g, geo("octo", () => new T.Esfera(0.13, 4, 2)), mat(C.rosa, { e: 0.8 }), 0.42, 1.55, 0);
      mov.push((t) => { e.rotation.y = t * 1.6; e.position.y = 1.58 + Math.sin(t * 2) * 0.05; });
    }],
    ["fuente", 2.75, -1.1, 0, (g) => {
      m(g, cil(0.66, 0.72, 0.26, 24), mat(C.blanco), 0, 0.13, 0);
      m(g, cil(0.56, 0.56, 0.06, 24), mat(C.agua, { r: 0.12 }), 0, 0.26, 0);
      m(g, cil(0.08, 0.13, 0.6, 12), mat(C.blanco), 0, 0.5, 0);
      m(g, cil(0.32, 0.14, 0.14, 20), mat(C.blanco), 0, 0.82, 0);
      m(g, cil(0.27, 0.27, 0.03, 20), mat(C.agua, { r: 0.12 }), 0, 0.89, 0);
      const w = [];
      for (let i = 0; i < 12; i++) w.push(m(g, esf(0.05, 8), mat("#a5e4ff", { r: 0.1, e: 0.25 })));
      mov.push((t) => w.forEach((x, i) => { const u = (t * 0.7 + i / 12) % 1, a = i * 2.4; x.position.set(Math.cos(a) * u * 0.5, 0.95 + u * 1.1 - u * u * 1.8, Math.sin(a) * u * 0.5); }));
    }],
    ["antena", -1.75, -2.6, 0.3, (g) => {
      for (let i = 0; i < 3; i++) m(g, cil(0.035, 0.05, 2.1, 8), mat(C.rojo), Math.cos(i * 2.094) * 0.2, 1.05, Math.sin(i * 2.094) * 0.2).rotation.set(-Math.sin(i * 2.094) * 0.08, 0, Math.cos(i * 2.094) * 0.08);
      for (let i = 0; i < 4; i++) m(g, aro(0.2 - i * 0.025, 0.02), mat(C.blanco), 0, 0.4 + i * 0.45, 0, Math.PI / 2);
      const b = m(g, esf(0.11, 12), mat(C.rojo, { e: 1 }), 0, 2.2, 0);
      const o = [0, 1, 2].map(() => m(g, aro(0.3, 0.018), mat(C.cian, { e: 1 }), 0, 2.2, 0));
      mov.push((t) => { b.scale.setScalar(1 + Math.max(0, Math.sin(t * 4)) * 0.35); o.forEach((x, i) => { const u = (t * 0.5 + i / 3) % 1; x.scale.setScalar(0.3 + u * 1.7); x.visible = u < 0.85; }); });
    }],
    ["escenario", 0, -2.15, 0, (g) => {
      m(g, caja(2.3, 0.26, 0.95), mat("#33264d"), 0, 0.13, 0);
      m(g, caja(2.34, 0.05, 0.99), mat(C.rosa, { e: 0.6 }), 0, 0.27, 0);
      for (const s of [-1, 1]) m(g, caja(0.1, 1.65, 0.1), mat(C.tinta), s * 1.08, 1.08, -0.38);
      m(g, caja(2.3, 0.12, 0.12), mat(C.tinta), 0, 1.92, -0.38);
      m(g, caja(1.75, 0.95, 0.05), mat("#1b1140"), 0, 1.13, -0.4);
      const v = [];
      for (let i = 0; i < 9; i++) v.push(m(g, caja(0.12, 1, 0.04), mat([C.cian, C.lila, C.rosa][i % 3], { e: 1 }), -0.68 + i * 0.17, 1.1, -0.36));
      const l = [-0.8, -0.27, 0.27, 0.8].map((x, i) => m(g, esf(0.09, 12), mat([C.oro, C.rosa, C.cian, C.oro][i], { e: 1 }), x, 1.8, -0.3));
      mov.push((t) => { v.forEach((x, i) => (x.scale.y = 0.18 + Math.abs(Math.sin(t * 3.2 + i * 1.3)) * 0.6)); l.forEach((x, i) => x.scale.setScalar(0.8 + Math.max(0, Math.sin(t * 5 + i * 1.6)) * 0.7)); });
    }],
    ["portal", -3.0, 0.25, 0.9, (g) => {
      m(g, cil(0.62, 0.7, 0.16, 6), mat("#33264d"), 0, 0.08, 0);
      m(g, aro(0.68, 0.11), mat("#5b3fa0", { m: 0.4, r: 0.35 }), 0, 0.95, 0);
      const d = m(g, geo("disco", () => new T.Disco(0.62, 32)), mat(C.lila, { e: 0.9 }), 0, 0.95, 0.01);
      const e = [0, 1, 2].map((i) => m(g, aro(0.52 - i * 0.16, 0.025, 4.4), mat([C.cian, C.rosa, "#ffffff"][i], { e: 1 }), 0, 0.95, 0.05));
      mov.push((t) => { e.forEach((x, i) => (x.rotation.z = t * (1.4 + i * 0.7) * (i % 2 ? -1 : 1))); d.scale.setScalar(1 + Math.sin(t * 2) * 0.02); });
    }],
  ];

  // Las máquinas son de cada fan y van delante, alrededor del personaje.
  const MAQUINAS = [
    ["m1", -1.05, 1.55, 0.25, (g) => {
      m(g, cil(0.2, 0.22, 0.05, 18), mat(C.tinta), 0, 0.03, 0);
      m(g, cil(0.025, 0.025, 0.62, 8), mat("#9aa0b5", { m: 0.6, r: 0.3 }), 0, 0.34, 0);
      m(g, cil(0.09, 0.075, 0.18, 14), mat(C.rosa), 0, 0.68, 0);
      m(g, esf(0.115, 14), mat("#c9cede", { m: 0.6, r: 0.35 }), 0, 0.82, 0);
    }],
    ["m2", 1.05, 1.55, -0.35, (g) => {
      for (let i = 0; i < 3; i++) m(g, cil(0.022, 0.022, 0.6, 6), mat(C.tinta), Math.cos(i * 2.1) * 0.12, 0.28, Math.sin(i * 2.1) * 0.12).rotation.set(-Math.sin(i * 2.1) * 0.35, 0, Math.cos(i * 2.1) * 0.35);
      m(g, caja(0.36, 0.25, 0.24), mat(C.lila), 0, 0.68, 0);
      m(g, cil(0.085, 0.1, 0.16, 16), mat(C.tinta), 0, 0.68, 0.18, Math.PI / 2);
      m(g, cil(0.06, 0.06, 0.02, 16), mat(C.cian, { e: 0.7 }), 0, 0.68, 0.265, Math.PI / 2);
      const l = m(g, esf(0.03, 8), mat(C.rojo, { e: 1 }), 0.13, 0.83, 0.05);
      mov.push((t) => (l.visible = t % 1.2 < 0.7));
    }],
    ["m3", -1.55, 0.35, 0.7, (g) => {
      m(g, cil(0.2, 0.22, 0.05, 18), mat(C.tinta), 0, 0.03, 0);
      m(g, cil(0.025, 0.025, 0.95, 8), mat(C.tinta), 0, 0.5, 0);
      const a = m(g, aro(0.27, 0.05), mat("#fff3d1", { e: 1 }), 0, 1.22, 0);
      mov.push((t) => a.scale.setScalar(1 + Math.sin(t * 2.5) * 0.04));
    }],
    ["m4", 1.6, 0.3, -0.75, (g) => {
      m(g, caja(0.85, 0.06, 0.42), mat(C.madera), 0, 0.42, 0);
      for (const s of [-1, 1]) m(g, caja(0.05, 0.42, 0.36), mat(C.tinta), s * 0.37, 0.21, 0);
      m(g, caja(0.52, 0.34, 0.04), mat(C.tinta), -0.08, 0.68, -0.08);
      const p = m(g, caja(0.46, 0.28, 0.02), mat(C.cian, { e: 0.8 }), -0.08, 0.68, -0.055);
      m(g, caja(0.16, 0.36, 0.3), mat("#1b1140"), 0.32, 0.63, 0);
      const f = m(g, aro(0.055, 0.015), mat(C.rosa, { e: 1 }), 0.32, 0.68, 0.155);
      mov.push((t) => { f.rotation.z = t * 5; p.scale.x = 1 + Math.sin(t * 8) * 0.008; });
    }],
    ["m5", -0.75, -1.05, 0.2, (g) => {
      const c = new T.Group();
      m(c, caja(0.42, 0.34, 0.3), mat(C.blanco), 0, 0.42, 0);
      m(c, caja(0.34, 0.26, 0.26), mat("#dfe4f2"), 0, 0.74, 0);
      m(c, caja(0.27, 0.13, 0.02), mat("#14101f"), 0, 0.75, 0.135);
      for (const s of [-1, 1]) {
        m(c, esf(0.032, 8), mat(C.cian, { e: 1 }), s * 0.065, 0.75, 0.15);
        m(c, cil(0.04, 0.04, 0.26, 8), mat(C.lila), s * 0.27, 0.42, 0.06, 0.6);
        m(c, cil(0.09, 0.09, 0.08, 14), mat(C.tinta), s * 0.14, 0.1, 0, 0, 0, Math.PI / 2);
      }
      m(c, cil(0.012, 0.012, 0.16, 6), mat(C.tinta), 0, 0.93, 0);
      m(c, esf(0.045, 8), mat(C.oro, { e: 0.9 }), 0, 1.03, 0);
      g.add(c);
      mov.push((t) => { c.position.x = Math.sin(t * 0.9) * 0.18; c.rotation.y = Math.cos(t * 0.9) * 0.45; c.position.y = Math.abs(Math.sin(t * 5)) * 0.025; });
    }, 1.05],
    ["m6", 1.15, -0.95, -0.2, (g) => {
      m(g, cil(0.22, 0.28, 0.2, 12), mat(C.blanco), 0, 0.1, 0);
      m(g, cil(0.05, 0.07, 0.45, 10), mat("#9aa0b5", { m: 0.5, r: 0.3 }), 0, 0.4, 0);
      const p = new T.Group();
      p.position.y = 0.75;
      m(p, geo("plato", () => new T.Esfera(0.42, 24, 10, 0, 6.2832, 0, 1.05)), mat(C.blanco), 0, -0.36, 0).rotation.x = 0;
      m(p, cil(0.38, 0.05, 0.16, 24), mat("#dfe4f2"), 0, 0.02, 0);
      m(p, cil(0.012, 0.012, 0.34, 6), mat(C.tinta), 0, 0.2, 0);
      m(p, esf(0.05, 10), mat(C.rosa, { e: 1 }), 0, 0.38, 0);
      p.children[0].visible = false;
      g.add(p);
      mov.push((t) => { p.rotation.set(0.75, Math.sin(t * 0.5) * 0.7, 0, "YXZ"); });
    }, 1.1],
  ];

  function cohete(g) {
    m(g, cil(0.62, 0.7, 0.12, 20), mat("#4b4f68"), 0, 0.06, 0);
    m(g, aro(0.56, 0.03), mat(C.oro, { e: 0.7 }), 0, 0.13, 0, Math.PI / 2);
    const n = new T.Group();
    n.position.y = 0.14;
    // Seis anillos que se van poniendo con los ladrillos de la semana; al final, la punta.
    const partes = [];
    const r = [0.24, 0.28, 0.3, 0.3, 0.28, 0.24], c = [C.rojo, C.blanco, C.blanco, C.blanco, C.blanco, C.rojo];
    for (let i = 0; i < 6; i++) partes.push(m(n, cil(r[Math.min(5, i + 1)], r[i], 0.22, 22), mat(c[i]), 0, 0.3 + i * 0.22, 0));
    const p = new T.Group();
    m(p, cono(0.24, 0.42, 22), mat(C.rojo), 0, 1.72, 0);
    m(p, esf(0.12), mat(C.cian, { e: 0.5 }), 0, 0.98, 0.22);
    m(p, aro(0.13, 0.03), mat(C.oro, { m: 0.5, r: 0.3 }), 0, 0.98, 0.27);
    n.add(p);
    partes.push(p);
    for (let i = 0; i < 3; i++) m(n, caja(0.05, 0.42, 0.26), mat(C.lila), Math.sin(i * 2.094) * 0.32, 0.24, Math.cos(i * 2.094) * 0.32, 0, i * 2.094);
    const f = m(n, cono(0.2, 0.7, 12), mat("#ff9a1f", { e: 1 }), 0, -0.2, 0, Math.PI);
    f.visible = false;
    g.add(n);
    pieza.nave = { n, partes, f, van: 0, lanzado: false };
  }

  const rebote = (u) => (u < 1 ? 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2) : 1);

  function mundo(x) {
    T = x.T;
    const { escena, luz, grupo } = x;
    Object.assign(luz.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 0.5, far: 20 });
    luz.position.set(-4, 8, 6);
    luz.shadow.normalBias = 0.03;
    luz.shadow.camera.updateProjectionMatrix();
    grupo.scale.setScalar(1.02);

    const isla = new T.Group();
    m(isla, cil(3.9, 3.7, 0.34, 48), mat(C.pasto), 0, -0.17, 0);
    m(isla, cil(3.7, 2.7, 0.8, 24), mat(C.tierra), 0, -0.74, 0);
    m(isla, cono(2.7, 1.7, 14), mat(C.roca), 0, -1.98, 0, Math.PI);
    m(isla, cil(1.0, 1.0, 0.03, 40), mat("#f2d7a0"), 0, 0.005, 0);
    m(isla, aro(1.0, 0.035), mat(C.oro, { e: 0.35 }), 0, 0.02, 0, Math.PI / 2);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, d = 1.6 + ((i * 37) % 20) / 10;
      m(isla, cono(0.045, 0.13, 5), mat(C.pasto2), Math.cos(a) * d, 0.05, Math.sin(a) * d).castShadow = false;
    }
    const nube = (px, py, pz, s) => {
      const g = new T.Group();
      [[0, 0, 0.34], [0.34, -0.05, 0.25], [-0.34, -0.06, 0.24], [0.1, 0.14, 0.24]].forEach(([a, b, r]) => (m(g, esf(r), mat("#cfc4f5", { r: 1 }), a, b, 0).castShadow = false));
      g.position.set(px, py, pz);
      g.scale.setScalar(s);
      escena.add(g);
      mov.push((t) => { g.position.x = px + Math.sin(t * 0.18 + px) * 0.5; });
    };
    nube(-4.3, -1.3, 0.6, 1.1);
    nube(4.2, -1.7, 0.2, 1.3);
    nube(-2.6, 3.3, -5.5, 1.2);
    nube(3.5, 3.0, -5, 0.9);
    escena.add(isla);

    for (const [id, px, pz, giro, hacer, k] of [...OBRAS, ...MAQUINAS]) lugar(escena, id, px, pz, giro, hacer, k);
    lugar(escena, "cohete", 2.1, -2.35, 0, cohete, 1);
    pieza.cohete.on = true;

    if (pendiente) poner(pendiente);
    return {
      camara(cam) {
        cam.fov = 30;
        // En pantallas angostas se aleja hasta que entra el ancho de la isla.
        const d = Math.max(13.6, 13.2 / cam.aspect + 1.2);
        cam.position.set(0, d * 0.5, d * 0.92);
        cam.lookAt(0, cam.aspect < 1.4 ? 0.1 : 0.25, 0);
        cam.updateProjectionMatrix();
      },
      tic(seg) {
        reloj += seg;
        for (const f of mov) f(reloj);
        for (const id in pieza) {
          const p = pieza[id];
          if (!p.g) continue;
          if (p.on && p.k < 1) p.k = Math.min(1, p.k + seg * 1.6);
          if (!p.on && p.k > 0) p.k = Math.max(0, p.k - seg * 3);
          p.g.visible = p.k > 0;
          p.g.scale.setScalar(Math.max(0.001, rebote(p.k) * p.escala));
        }
        golpe = Math.max(0, golpe - seg * 7);
        grupo.scale.set(1.02 + golpe * 0.06, 1.02 - golpe * 0.07, 1.02 + golpe * 0.06);
        const n = pieza.nave;
        if (vuelo) {
          vuelo += seg;
          n.f.visible = true;
          n.f.scale.y = 1 + Math.sin(reloj * 40) * 0.25;
          const u = Math.max(0, vuelo - 0.9);
          n.n.position.set(vuelo < 0.9 ? Math.sin(reloj * 60) * 0.02 : 0, 0.14 + u * u * 1.6, 0);
          if (vuelo > 5) { vuelo = 0; n.f.visible = false; n.n.visible = false; }
        }
      },
    };
  }

  /** { obras, maquinas: [6], cohete: 0..1, lanzado } */
  function poner(e) {
    pendiente = e;
    if (!pieza.nave) return;
    OBRAS.forEach(([id], i) => (pieza[id].on = i < e.obras));
    MAQUINAS.forEach(([id], i) => (pieza[id].on = (e.maquinas?.[i] || 0) > 0));
    const n = pieza.nave;
    const k = Math.min(1, e.cohete || 0);
    n.partes.forEach((p, i) => (p.visible = e.lanzado || k >= (i + 1) / 7));
    if (!vuelo) { n.n.visible = !e.lanzado; n.n.position.set(0, 0.14, 0); }
  }
  return { mundo, poner, golpe: () => (golpe = 1), despegar: () => { if (pieza.nave) { pieza.nave.n.visible = true; pieza.nave.partes.forEach((p) => (p.visible = true)); vuelo = 0.01; } } };
})();
