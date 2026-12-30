// Motor 3D del personaje de Xyro Club. Se compila con `npm run personaje` (en la raíz del repo) a
// src/overlays/especiales/personaje.js, que usan OBS, la app y la web. No editar el compilado.
//   const p = await PERSONAJE.crear(canvas, { fps: 30, girar: true });
//   const q = await PERSONAJE.crear(canvas, { mundo: (m) => ({ camara(cam), tic(seg) }) }); // con escenario propio (juego-isla.js)
//   p.vestir({ piel, ojos, puesto: { torso: { id, c1 } } });  p.clip("saludo", 3); // y vuelve al reposo
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import catalogo from "./personaje-catalogo.json"; // viene con los modelos de Blender

// Lo que oculta cada prenda: partes del cuerpo (para que la piel no la atraviese) o «pelo».
const TAPA = Object.fromEntries(catalogo.prendas.map((p) => [p.id, p.tapa]));
// Las prendas que solo existen en Xyro Royal se dibujan con la más parecida de aquí. Una desconocida
// también: sin esto el personaje saldría sin pelo o sin ropa. "" = sin prenda (el cuerpo ya trae short).
const DE_RANURA = { pelo: "pelo_puntas", torso: "torso_sudadera", piernas: "piernas_jogger", pies: "pies_zapatillas" };
const conoce = (id) => Object.hasOwn(TAPA, id);
const parecida = (id, ranura) => (conoce(id) ? id : (catalogo.parecidas[id] ?? DE_RANURA[ranura] ?? ""));
// Piezas de three que usa el escenario del juego (juego-isla.js), para no cargar la librería dos veces.
const PIEZAS = {
  Group: THREE.Group, Mesh: THREE.Mesh, InstancedMesh: THREE.InstancedMesh, Object3D: THREE.Object3D, Color: THREE.Color,
  Box: THREE.BoxGeometry, Cilindro: THREE.CylinderGeometry, Esfera: THREE.SphereGeometry, Cono: THREE.ConeGeometry,
  Aro: THREE.TorusGeometry, Disco: THREE.CircleGeometry, Material: THREE.MeshStandardMaterial, Luz: THREE.MeshBasicMaterial,
};
const DEDO = /^Left(Thumb|Index|Middle|Ring|Little|Pinky)/;
const cargador = new GLTFLoader();
const mezcla = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);

async function crear(lienzo, { fps = 30, girar = false, nitidez = 1.5, mundo = null } = {}) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  r.toneMapping = THREE.NoToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  const escena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
  escena.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = 0.5;
  const luz = new THREE.DirectionalLight("#fff1dc", 1.75);
  luz.position.set(-2.2, 3.6, 3.4);
  luz.castShadow = true;
  luz.shadow.mapSize.set(1024, 1024);
  Object.assign(luz.shadow.camera, { left: -1.3, right: 1.3, top: 2.2, bottom: -1 });
  luz.shadow.bias = -0.0006;
  luz.shadow.normalBias = 0.012;
  const contra = new THREE.DirectionalLight("#bfe0ff", 1.5);
  contra.position.set(2.5, 2.4, -3);
  const grupo = new THREE.Group();
  grupo.visible = false; // no se ve hasta tener puesta la ropa
  escena.add(luz, contra, grupo);
  const m = mundo?.({ T: PIEZAS, escena, luz, grupo });

  const [base, anim] = await Promise.all([cargador.loadAsync("pj_base.glb"), cargador.loadAsync("pj_animaciones.glb")]);
  grupo.add(base.scene);
  const huesos = {}, cuerpo = [];
  const prepara = (m) => {
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
  };
  base.scene.traverse((o) => {
    if (o.isBone) huesos[o.name] = o;
    if (o.isMesh) {
      prepara(o);
      cuerpo.push(o);
    }
  });
  const parte = (o) => {
    for (let x = o; x; x = x.parent) if (/^(cuerpo|cara)_/.test(x.name)) return x.name.replace(/_\d+$/, "");
    return "";
  };
  const mezclador = new THREE.AnimationMixer(base.scene);
  const clips = {};
  for (const a of anim.animations) clips[a.name.split("_Esq")[0]] = mezclador.clipAction(a);
  // Con algo en la mano izquierda, los dedos se quedan cerrados mientras el resto del cuerpo se mueve.
  const agarre = [];
  for (const t of anim.animations.find((a) => a.name.startsWith("agarre_izq"))?.tracks || []) {
    const [hueso, prop] = t.name.split(".");
    if (DEDO.test(hueso) && prop === "quaternion" && huesos[hueso]) agarre.push([huesos[hueso], new THREE.Quaternion().fromArray(t.values)]);
  }
  let agarra = false;

  // Cada prenda se baja una vez y se cuelga del mismo esqueleto.
  const prendas = {};
  const prenda = (id) =>
    (prendas[id] ||= cargador.loadAsync(`pj_${id}.glb`).then((g) => {
      const mallas = [];
      g.scene.traverse((m) => m.isSkinnedMesh && mallas.push(m));
      for (const m of mallas) {
        m.bind(new THREE.Skeleton(m.skeleton.bones.map((b) => huesos[b.name]), m.skeleton.boneInverses), m.bindMatrix);
        m.visible = false;
        prepara(m);
        huesos.Hips.parent.add(m);
      }
      return mallas;
    }));
  const pinta = (mallas, material, color) => mallas.forEach((m) => m.material.name === material && m.material.color.set(color));

  let turno = 0, puestas = [];
  async function vestir(look) {
    const yo = ++turno;
    const lista = Object.entries(look.puesto || {}).map(([ran, x]) => [ran, { ...x, id: parecida(x?.id || "", ran) }]).filter(([, x]) => x.id);
    // Una prenda que no baja no rompe el personaje: queda sin ella.
    const cargadas = await Promise.all(lista.map(([ran, x]) => prenda(x.id).then((m) => [ran, x, m]).catch(() => null)));
    if (yo !== turno) return;
    puestas.forEach((m) => (m.visible = false));
    puestas = [];
    const pelo = look.puesto?.pelo?.c1 || "#4a2c1c";
    const tapadas = new Set(cargadas.flatMap((c) => (c && TAPA[c[1].id]) || []));
    agarra = false;
    for (const c of cargadas) {
      if (!c) continue;
      const [ran, x, mallas] = c;
      if (tapadas.has(ran)) continue; // el gorro oculta el peinado
      if (ran === "mano_objeto") agarra = true;
      pinta(mallas, "color_pelo", pelo);
      mallas.forEach((m) => (m.visible = true));
      puestas.push(...mallas);
      pinta(mallas, "color_1", x.c1);
    }
    cuerpo.forEach((m) => (m.visible = !tapadas.has(parte(m))));
    pinta(cuerpo, "piel", look.piel);
    pinta(cuerpo, "rubor", mezcla(look.piel, "#ee4b4b", 0.42));
    pinta(cuerpo, "ojos_iris", look.ojos);
    pinta(cuerpo, "color_pelo_cejas", new THREE.Color(pelo).multiplyScalar(0.8));
    grupo.visible = true;
  }

  let actual = null, fondo = "reposo", vuelve = 0;
  function pon(n) {
    const c = clips[n] || clips.reposo;
    if (c === actual) return;
    c.reset().play();
    if (actual) c.crossFadeFrom(actual, 0.3);
    actual = c;
  }
  /** Con segundos: hace el gesto y vuelve. Sin segundos: se queda así (reposo, dormir). */
  function clip(n, seg) {
    clearTimeout(vuelve);
    if (seg) vuelve = setTimeout(() => pon(fondo), seg * 1000);
    else fondo = n;
    pon(n);
  }
  pon("reposo");

  let giro = -0.25;
  if (girar) {
    let x0 = null;
    lienzo.style.touchAction = "pan-y";
    lienzo.addEventListener("pointerdown", (e) => {
      x0 = e.clientX;
      lienzo.setPointerCapture(e.pointerId);
    });
    lienzo.addEventListener("pointermove", (e) => {
      if (x0 === null) return;
      giro += (e.clientX - x0) * 0.01;
      x0 = e.clientX;
    });
    for (const f of ["pointerup", "pointercancel"]) lienzo.addEventListener(f, () => (x0 = null));
  }
  const medir = () => {
    const w = lienzo.clientWidth || 1, h = lienzo.clientHeight || 1;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, nitidez));
    r.setSize(w, h, false);
    cam.aspect = w / h;
    if (m) m.camara(cam);
    else {
      cam.position.set(0, 1.25, Math.max(5.1, 4.1 / cam.aspect));
      cam.lookAt(0, 0.86, 0);
    }
    cam.updateProjectionMatrix();
  };
  new ResizeObserver(medir).observe(lienzo);
  medir();
  let antes = 0;
  const paso = 1000 / fps - 2;
  (function dibuja(ms) {
    requestAnimationFrame(dibuja);
    if (!ms || ms - antes < paso) return;
    const seg = Math.min(0.1, (ms - antes) / 1000);
    mezclador.update(seg);
    m?.tic(seg);
    antes = ms;
    if (agarra) for (const [h, q] of agarre) h.quaternion.copy(q);
    grupo.rotation.y = giro;
    r.render(escena, cam);
  })();
  return { vestir, clip };
}

window.PERSONAJE = { crear, conoce, parecida };
