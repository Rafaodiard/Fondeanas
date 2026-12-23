// Loot en el juego: objetos del piso (objetos.glb y armas.glb), cofres (cofre.glb) y sus efectos.
// - Objetos del piso: flotan y giran despacio sobre un brillo del color del objeto; las armas suman un haz de luz
//   que crece con la rareza y chispas que suben (más chispas cuanto más rara).
// - Cofres: aura dorada que late y motas que suben mientras está cerrado; al abrirse la tapa salta con rebote,
//   sale una ráfaga de chispas, el fondo brilla y se apaga de a poco, y el loot sale volando del cofre.
// Todo se anima en animarLoot(), que main.js llama una vez por cuadro.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ASSETS, cloneAsset } from './assets.js';
import { createWeaponModel, createAuto, createBus } from './models.js';
import { fundir, materialFundido, PAPEL } from './fusion.js';
import { objetoTrampa } from './trampas3d.js';
import { crearLucesLoot, MODO } from './lucesLoot.js';
import { CONSUMABLES, RARITIES, WEAPONS } from './items.js';
import { pisoLoot, techoLoot } from './lugarLoot.js';

const ALTURA = 0.5;          // altura del centro del objeto sobre el piso
const LEJOS_FX = 45;         // más lejos que esto no se animan chispas ni aura
const LEJOS_VER = 160;       // más lejos que esto el objeto no se dibuja
const TAPA_ABIERTA = 1.95;   // giro de la tapa abierta (radianes, sobre X)
const DORADO = new THREE.Color('#ffc552');

// ---------------------------------------------------------------------------
// Texturas compartidas (se hacen una vez, con canvas)
let _tex = null;
function texturas() {
  if (_tex) return _tex;
  const radial = document.createElement('canvas');
  radial.width = radial.height = 128;
  let c = radial.getContext('2d');
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  // haz: fuerte abajo y en el medio, se apaga hacia arriba y hacia los bordes
  const haz = document.createElement('canvas');
  haz.width = 64; haz.height = 256;
  c = haz.getContext('2d');
  const img = c.createImageData(64, 256);
  for (let y = 0; y < 256; y++) {
    const v = Math.pow(1 - y / 255, 1.6);
    for (let x = 0; x < 64; x++) {
      const u = Math.abs(x - 31.5) / 32;
      const h = Math.pow(Math.max(0, 1 - u * u), 2.2) * (0.35 + 0.65 * Math.exp(-u * u * 18));
      const a = Math.round(255 * v * h);
      const k = (y * 64 + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = a;
    }
  }
  c.putImageData(img, 0, 0);
  // anillo del piso: borde marcado con un halo hacia adentro
  const anillo = document.createElement('canvas');
  anillo.width = anillo.height = 128;
  c = anillo.getContext('2d');
  g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.32)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.86, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const mk = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  _tex = { radial: mk(radial), haz: mk(haz), anillo: mk(anillo), formas: { radial, haz, anillo } };
  return _tex;
}

// Reflejos de ambiente para el cofre y los objetos (como setRigEnv hace con el héroe y las armas): sin esto el
// dorado y el metal horneados se ven casi negros. Llamar una vez después de loadAssets, antes de clonar.
export function luzLoot(renderer, intensity = 0.7) {
  const tex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  for (const name of ['cofre', 'objetos', 'suministro']) {
    ASSETS[name]?.traverse((o) => {
      if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
      o.material.envMap = tex;
      o.material.envMapIntensity = intensity;
      o.material.needsUpdate = true;
    });
  }
}

export { texturas as texturasLoot };
/** Otros lugares de donde acaba de saltar loot (un suministro que se abre): { position, t }. */
export const SALTOS = [];
export const aditivo = (map, color, opacity = 1) => new THREE.MeshBasicMaterial({
  map, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
  // suma de luz: dibujar las dos caras juntas da lo mismo que en dos pasadas (atrás y adelante) y cuesta la mitad
  forceSinglePass: true,
});

// Chispas: puntos que suben en espiral alrededor de un eje y vuelven a empezar abajo.
function chispas(n, color, radio, alto, tam) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const semilla = Array.from({ length: n }, () => [Math.random(), Math.random() * Math.PI * 2, 0.6 + Math.random() * 0.8, 0.55 + Math.random() * 0.45]);
  const mat = new THREE.PointsMaterial({ map: texturas().radial, color, size: tam, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  p.userData = { semilla, radio, alto };
  return p;
}

// Semillas de unas chispas que se dibujan todas juntas (lucesLoot.js) y su escritura en cada cuadro.
const semillas = (n) => Array.from({ length: n }, () => [Math.random(), Math.random() * Math.PI * 2, 0.6 + Math.random() * 0.8, 0.55 + Math.random() * 0.45]);
function escribirChispas(luces, { semilla, radio, alto, tam }, color, s, x, y, z) {
  const op = 0.75 + 0.25 * Math.sin(s * 3.1);
  for (const [f, ang, vel, r] of semilla) {
    const k = (f + s * 0.18 * vel) % 1, giro = ang + s * 0.6 * vel, rr = radio * r * (1 - k * 0.35);
    luces.chispa(x + Math.cos(giro) * rr, y + k * alto, z + Math.sin(giro) * rr, tam, color, op);
  }
}

function moverChispas(p, s) {
  const { semilla, radio, alto } = p.userData;
  const a = p.geometry.attributes.position.array;
  for (let i = 0; i < semilla.length; i++) {
    const [f, ang, vel, r] = semilla[i];
    const k = (f + s * 0.18 * vel) % 1;
    const giro = ang + s * 0.6 * vel;
    const rr = radio * r * (1 - k * 0.35);
    a[i * 3] = Math.cos(giro) * rr;
    a[i * 3 + 1] = k * alto;
    a[i * 3 + 2] = Math.sin(giro) * rr;
  }
  p.geometry.attributes.position.needsUpdate = true;
  // las que están arriba se apagan: el material entero late un poco para que no se vea fijo
  p.material.opacity = 0.75 + 0.25 * Math.sin(s * 3.1);
}

// ---------------------------------------------------------------------------
// Objetos del piso
const NOMBRE_OBJETO = (it) =>
  it.kind === 'ammo' ? `municion_${it.a}` : it.kind === 'mat' ? `material_${it.m}` : it.kind === 'consumable' ? it.c : null;

// Ajustes de los materiales que no se hornean: vidrio transparente, líquido de escudo que brilla.
function materialesObjeto(obj) {
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const n = o.material.name;
    if (n === 'Vidrio') {
      o.material = o.material.clone();
      Object.assign(o.material, { transparent: true, opacity: 0.32, depthWrite: false, roughness: 0.05, metalness: 0, transmission: 0 });
      o.renderOrder = 2;
      o.castShadow = false;
    } else if (n === 'Escudo') {
      o.material = o.material.clone();
      o.material.emissive = new THREE.Color('#2f8cff');
      o.material.emissiveIntensity = 1.6;
    }
  });
  return obj;
}

// Modelo de un objeto que no es arma (munición, material, curación o escudo): el de objetos.glb o, si no cargó, uno simple.
// También lo usa iconos.js para la foto de la barra de items.
export function modeloObjeto(item, color) {
  const nombre = NOMBRE_OBJETO(item);
  const glb = nombre && cloneAsset('objetos', `objetos_${nombre}`, { Tinte: color });
  return glb ? materialesObjeto(glb) : objetoProcedural(item, color);
}

function objetoProcedural(item, color) {
  if (CONSUMABLES[item.c]?.pone) return objetoTrampa(item.c); // estos se hacen por código (trampas3d.js)
  // por si objetos.glb no cargó: formas simples
  const g = new THREE.Group();
  const std = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.7, ...extra });
  const box = (w, h, d, m, y = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.y = y; b.castShadow = true; g.add(b); };
  if (item.kind === 'ammo') { box(0.3, 0.18, 0.18, std('#4b5320')); box(0.31, 0.05, 0.19, std(color, { emissive: color, emissiveIntensity: 0.4 }), 0.03); }
  else if (item.kind === 'mat') { for (let k = 0; k < 3; k++) box(0.42, 0.08, 0.16, std(color), k * 0.09 - 0.09); }
  else if (item.c === 'frasco' || item.c === 'bidon') {
    const big = item.c === 'bidon';
    const b = new THREE.Mesh(new THREE.CylinderGeometry(big ? 0.12 : 0.09, big ? 0.14 : 0.1, big ? 0.36 : 0.22, 12), std(color, { emissive: color, emissiveIntensity: 0.6 }));
    b.castShadow = true; g.add(b);
  } else { box(0.36, 0.24, 0.12, std('#ffffff')); box(0.12, 0.04, 0.13, std('#d12b2b')); box(0.04, 0.12, 0.13, std('#d12b2b')); }
  return g;
}

const _rarezas = new Map();
function materialRareza(w, color) {
  if (!_rarezas.has(color)) {
    let ref = null;
    w.traverse((o) => { if (o.isMesh) ref ||= o.material; });
    _rarezas.set(color, materialFundido({ tinte: color, envMap: ref?.envMap || null, envMapIntensity: ref?.envMapIntensity ?? 1 }));
  }
  return _rarezas.get(color);
}

/** Los modelos juntados (fusion.js) armados una vez, para preparar su detalle (detalle.js) mientras se está en el menú. */
export function modelosJuntos() {
  const armas = ASSETS.armas ? Object.keys(WEAPONS).map((k) => juntarArma(createWeaponModel(k, '#ffffff', true), k, undefined)) : [];
  return [createAuto('#ffffff'), createBus(), ...armas];
}
// En el piso no se le mueven piezas: va en dos mallas (la de la textura y la de los colores lisos) y no en siete.
function juntarArma(w, tipo, material) {
  if (w.userData.glb) fundir(w, `piso_${tipo}`, { papeles: { Rareza: PAPEL.TINTE }, material });
  return w;
}

export function createItemMesh(item, color) {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  spin.position.y = ALTURA;
  g.add(spin);
  const T = texturas();
  const esArma = item.kind === 'weapon';
  const rareza = esArma ? item.rarity : 0;
  if (esArma) {
    const w = createWeaponModel(item.w, color, true);
    if (!w.userData.glb) w.rotation.z = Math.PI / 2;
    else {
      // centrado sobre el haz: el origen del modelo es el puño, no el medio del arma
      const b = new THREE.Box3().setFromObject(w);
      juntarArma(w, item.w, materialRareza(w, color));
      w.position.set(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
    }
    // un poco más grande que en la mano para leerse de lejos, y apenas inclinada
    const marco = new THREE.Group();
    marco.scale.setScalar(1.2);
    marco.rotation.z = 0.12;
    marco.add(w);
    spin.add(marco);
  } else {
    spin.add(modeloObjeto(item, color));
    spin.scale.setScalar(1.15);
  }
  // luces (se dibujan todas juntas en lucesLoot.js): anillo en el piso y halo; las armas suman un haz que mira a la
  // cámara (más alto y más ancho cuanto más rara) y chispas
  const alto = esArma ? 2.6 + rareza * 1.1 : 0;
  g.userData.spin = spin;
  g.userData.loot = {
    esArma, fase: Math.random() * Math.PI * 2, color: new THREE.Color(color),
    anillo: esArma ? 1.25 + rareza * 0.12 : 0.95, haz: alto, anchoHaz: 0.5 + rareza * 0.08, opHaz: 0.3 + rareza * 0.05,
    motas: esArma ? { semilla: semillas(4 + rareza * 4), radio: 0.55, alto: 1.8 + rareza * 0.4, tam: 0.07 + rareza * 0.01 } : null,
  };
  return g;
}

// ---------------------------------------------------------------------------
// Cofres
function cofreProcedural() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5a2b', flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 0.6, roughness: 0.3, emissive: '#5a3c00' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.7), wood);
  body.position.y = 0.25;
  g.add(body);
  for (const x of [-0.45, 0.45]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.72), trim); b.position.set(x, 0.25, 0); g.add(b); }
  const lidG = new THREE.Group();
  lidG.name = 'cofre_tapa';
  lidG.position.set(0, 0.5, 0.35);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 10, 1, false, 0, Math.PI), wood);
  lid.rotation.z = Math.PI / 2; lid.position.z = -0.35;
  lidG.add(lid);
  g.add(lidG);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// Cofre listo para poner en la escena (el grupo raíz está en el piso, frente hacia -Z).
export function createChest() {
  const T = texturas();
  const g = new THREE.Group();
  const modelo = cloneAsset('cofre', null, { BrilloCofre: '#ffb347' }) || cofreProcedural();
  g.add(modelo);
  const lid = modelo.getObjectByName('cofre_tapa') || modelo.getObjectByName('Tapa');
  let brillo = null;
  modelo.traverse((o) => {
    if (o.isMesh && o.material.name === 'BrilloCofre') {
      brillo = o.material;
      brillo.emissive = new THREE.Color('#ffb347');
      brillo.emissiveIntensity = 2.5;
    }
  });
  // aura, brillo del piso y chispas: lucesLoot.js
  g.userData = { lid, brillo, motas: { semilla: semillas(14), radio: 0.85, alto: 1.7, tam: 0.08 }, open: false, abriendo: 0, fase: Math.random() * Math.PI * 2 };
  return g;
}

// Abre el cofre: con animación (alguien lo acaba de abrir) o de golpe (ya estaba abierto al entrar a la sala).
export function abrirCofre(g, animar) {
  const u = g.userData;
  u.open = true;
  if (!animar) {
    if (u.lid) u.lid.rotation.x = TAPA_ABIERTA;
    if (u.brillo) u.brillo.emissiveIntensity = 0.6;
    return;
  }
  u.abriendo = performance.now();
  // ráfaga de chispas que salen del cofre y caen
  const n = 36;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const vel = Array.from({ length: n }, () => {
    const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 1.6;
    return [Math.cos(a) * r, 3.2 + Math.random() * 3, Math.sin(a) * r * 0.7];
  });
  const rafaga = new THREE.Points(geo, new THREE.PointsMaterial({ map: texturas().radial, color: DORADO, size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  rafaga.frustumCulled = false;
  rafaga.position.y = 0.5;
  rafaga.userData.vel = vel;
  g.add(rafaga);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturas().radial, color: '#ffe2a0', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
  flash.position.y = 0.7;
  g.add(flash);
  u.fx = { rafaga, flash };
}

// El cofre tenía el acceso a la tienda pirata: un haz dorado enorme sube al cielo (se ve de lejos), anillo en el piso
// y una columna de chispas grandes. Dura unos 9 s y se apaga.
const PIRATA_DUR = 9;
let _texPirata = null;
function texturaHazPirata() {
  if (_texPirata) return _texPirata;
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 256;
  const c = cv.getContext('2d');
  const img = c.createImageData(64, 256);
  for (let y = 0; y < 256; y++) {
    const v = Math.pow(y / 255, 1.3); // la fila de abajo del lienzo queda abajo del plano
    for (let x = 0; x < 64; x++) {
      const u = (x - 31.5) / 32;
      const a = Math.round(255 * v * Math.exp(-u * u * 3) * (1 - u * u));
      const k = (y * 64 + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.max(0, a);
    }
  }
  c.putImageData(img, 0, 0);
  _texPirata = new THREE.CanvasTexture(cv);
  _texPirata.colorSpace = THREE.SRGBColorSpace;
  return _texPirata;
}
export function cofrePirata(g, dur = PIRATA_DUR) {
  const T = texturas();
  const u = g.userData;
  if (u.pirata) return;
  const oro = new THREE.Color('#ffa51f');
  const haz = new THREE.Group();
  // un plano ancho y otro medio (el resplandor) y uno angosto y más claro (el núcleo); el grupo mira a la cámara
  // textura propia: ancha y suave de costado, fuerte abajo (en el cofre) y se apaga hacia el cielo. El resplandor va con
  // mezcla normal para que se vea dorado contra el cielo (sumando luz quedaba blanco).
  const tex = texturaHazPirata();
  for (const [r, ancho, alto, op] of [[0, 24, 70, 0.6], [0, 9, 64, 0.85]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), aditivo(tex, oro, 0));
    m.material.blending = THREE.NormalBlending;
    m.material.fog = false; // con bruma el dorado se pierde en el color del cielo
    m.material.side = THREE.DoubleSide;
    m.position.y = alto / 2;
    m.rotation.y = r;
    m.userData.op = op;
    haz.add(m);
  }
  const nucleo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 54), aditivo(tex, new THREE.Color('#fff2c0'), 0));
  nucleo.material.side = THREE.DoubleSide;
  nucleo.material.fog = false;
  nucleo.position.y = 27;
  nucleo.userData.op = 1;
  haz.add(nucleo);
  const anillo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), aditivo(T.anillo, oro, 0));
  anillo.rotation.x = -Math.PI / 2;
  anillo.position.y = 0.05;
  const columna = chispas(70, oro, 1.5, 9, 0.28);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.radial, color: '#fff0c0', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
  flash.position.y = 1;
  for (const o of [haz, anillo, columna, flash]) { o.frustumCulled = false; g.add(o); }
  for (const m of haz.children) m.frustumCulled = false;
  u.pirata = { t0: performance.now(), dur, haz, anillo, columna, flash };
}
function animarPirata(g, ahora, cam) {
  const u = g.userData;
  const P = u.pirata;
  const e = (ahora - P.t0) / 1000;
  if (e > P.dur) {
    for (const o of [P.haz, P.anillo, P.columna, P.flash]) { g.remove(o); o.traverse?.((k) => k.geometry?.dispose()); }
    u.pirata = null;
    return;
  }
  const sube = Math.min(1, e / 0.6), apaga = Math.min(1, (P.dur - e) / 2.5);
  const late = 0.85 + 0.15 * Math.sin(e * 6);
  P.haz.scale.set(1 + 0.5 * Math.exp(-e * 3), sube, 1);
  P.haz.rotation.y = Math.atan2(cam.x - g.position.x, cam.z - g.position.z) - g.rotation.y; // el haz mira a la cámara
  P.haz.children.forEach((m) => { m.material.opacity = m.userData.op * sube * apaga * late; });
  P.anillo.material.opacity = 0.8 * apaga * late;
  P.anillo.scale.setScalar(0.6 + Math.min(1, e / 0.5) * 0.6 + 0.08 * Math.sin(e * 4));
  P.columna.material.opacity = apaga;
  moverChispas(P.columna, e * 2.2);
  P.flash.material.opacity = Math.max(0, 1 - e / 0.6);
  P.flash.scale.setScalar(2 + e * 16);
}

const easeOutBack = (p) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };

function animarCofre(g, ahora, cam) {
  const u = g.userData;
  if (!u.motas) return;
  if (u.pirata) animarPirata(g, ahora, cam);
  if (!u.open) return;
  if (!u.abriendo) return;
  const e = (ahora - u.abriendo) / 1000;
  if (u.lid) u.lid.rotation.x = TAPA_ABIERTA * easeOutBack(Math.min(1, e / 0.5));
  if (u.brillo) u.brillo.emissiveIntensity = 0.6 + 5 * Math.exp(-e * 1.2);
  const { rafaga, flash } = u.fx || {};
  if (rafaga) {
    const a = rafaga.geometry.attributes.position.array;
    rafaga.userData.vel.forEach(([vx, vy, vz], i) => {
      a[i * 3] = vx * e;
      a[i * 3 + 1] = Math.max(-0.45, vy * e - 4.9 * e * e);
      a[i * 3 + 2] = vz * e;
    });
    rafaga.geometry.attributes.position.needsUpdate = true;
    rafaga.material.opacity = Math.max(0, 1 - e / 1.4);
    flash.material.opacity = Math.max(0, 1 - e / 0.35);
    flash.scale.setScalar(1.2 + e * 7);
  }
  if (e > 1.5) {
    if (rafaga) { g.remove(rafaga, flash); rafaga.geometry.dispose(); u.fx = null; }
    if (e > 4) { u.abriendo = 0; if (u.lid) u.lid.rotation.x = TAPA_ABIERTA; if (u.brillo) u.brillo.emissiveIntensity = 0.6; }
  }
}

// ---------------------------------------------------------------------------
// Un cuadro: objetos del piso (flotan, giran, haz mirando a la cámara, chispas, salto desde el cofre) y cofres.
const _a = new THREE.Vector3();
// world (opcional): con él, el salto desde el cofre no corta pisos ni techos (el lugar final ya lo eligió el servidor
// sin pasar paredes, ver lugarLoot.js).
export function animarLoot(items, cofres, t, camera, world = null) {
  const ahora = performance.now();
  const cam = camera.position;
  if (cofres) for (const c of cofres) {
    animarCofre(c, ahora, cam);
    // lejos y quieto (sin abrirse) no cambia nada de su forma: no se le recalculan las ~12 matrices por cuadro.
    // world.moveChest/openChest lo recalculan a mano cuando cambia.
    const quieto = !c.userData.abriendo && !c.userData.pirata && c.position.distanceToSquared(cam) > LEJOS_FX * LEJOS_FX;
    if (quieto && c.matrixWorldAutoUpdate) c.updateMatrixWorld(true); // el último cuadro con todo al día
    c.matrixWorldAutoUpdate = !quieto;
  }
  for (const { mesh } of items.values()) {
    const u = mesh.userData;
    const L = u.loot;
    if (L && u.nacio === undefined) {
      // recién llegado: si hay un cofre que se abrió hace un momento al lado, sale volando de ahí
      u.nacio = ahora;
      u.destino = mesh.position.clone();
      const c = cofres?.find((k) => k.userData.abriendo && ahora - k.userData.abriendo < 1500 && k.position.distanceToSquared(u.destino) < 3.5 * 3.5)
        || SALTOS.find((k) => ahora - k.t < 1500 && k.position.distanceToSquared(u.destino) < 3.5 * 3.5);
      if (c) u.arco = { desde: c.position.clone().add(_a.set(0, 0.35, 0)), t0: ahora, f: c.position.y, alto: alturaArco(world, c.position, u.destino) };
    }
    const d2 = (u.destino || mesh.position).distanceToSquared(cam);
    // lejos no se dibuja y tampoco se le recalculan las matrices (son unas 10 por objeto y hay cientos en la isla)
    if (d2 > LEJOS_VER * LEJOS_VER) { mesh.visible = false; mesh.matrixWorldAutoUpdate = false; continue; }
    mesh.visible = true; mesh.matrixWorldAutoUpdate = true;
    u.spin.rotation.y = t / 1300 + (L?.fase || 0);
    u.spin.position.y = ALTURA + Math.sin(t / 450 + (L?.fase || 0)) * 0.07;
    if (!L) continue;
    if (u.arco) {
      const p = Math.min(1, (ahora - u.arco.t0) / 600);
      mesh.position.lerpVectors(u.arco.desde, u.destino, p);
      mesh.position.y += Math.sin(Math.PI * p) * u.arco.alto;
      if (world) {
        // sigue el piso por el que pasa (balcón, escalón): si el destino está más abajo, cae recién al pasar el borde
        u.arco.f = pisoLoot(world, mesh.position.x, mesh.position.z, u.arco.f);
        if (mesh.position.y < u.arco.f) mesh.position.y = u.arco.f;
      }
      const s = 0.35 + 0.65 * p;
      mesh.scale.setScalar(s);
      u.spin.rotation.y += (1 - p) * 8;
      if (p >= 1) { mesh.position.copy(u.destino); mesh.scale.setScalar(1); u.arco = null; }
    } else if (!mesh.position.equals(u.destino)) {
      // el server lo movió (se rompió el piso de abajo, etc.): el nuevo lugar manda
      u.destino.copy(mesh.position);
    }
  }
}

// Luces de lo que quedó visible en este cuadro: llamar después del recorte (calidad.js) y antes de dibujar.
let _luces = null, _escenaLuces = null;
export function dibujarLucesLoot(scene, items, cofres, t, camera) {
  if (_escenaLuces !== scene) { _luces = crearLucesLoot(scene, texturas().formas); _escenaLuces = scene; }
  const L = _luces, cam = camera.position, FX2 = LEJOS_FX * LEJOS_FX, ahora = performance.now() / 1000;
  L.empezar();
  if (cofres) for (const c of cofres) {
    const u = c.userData, { x, y, z } = c.position;
    if (!c.visible || u.open || !u.motas) continue;
    const cerca = c.position.distanceToSquared(cam) < FX2, s = ahora + u.fase, late = cerca ? 0.5 + 0.5 * Math.sin(s * 2.4) : 0.5;
    const r = 2.2 + 0.25 * late;
    L.luz(MODO.PISO, 'radial', x, y + 0.03, z, 2.2, 2.2, DORADO, 0.25 + 0.15 * late);
    L.luz(MODO.HALO, 'radial', x, y + 0.55, z, r, r, DORADO, 0.28 + 0.2 * late);
    if (cerca) escribirChispas(L, u.motas, DORADO, s, x, y, z);
  }
  for (const { mesh } of items.values()) {
    const D = mesh.userData.loot;
    if (!D || !mesh.visible) continue;
    const { x, y, z } = mesh.position, k = mesh.scale.x, h = (D.esArma ? 1.5 : 1) * k;
    L.luz(MODO.PISO, 'anillo', x, y + 0.04 * k, z, D.anillo * k, D.anillo * k, D.color, D.esArma ? 0.9 : 0.7, 0);
    L.luz(MODO.HALO, 'radial', x, y + ALTURA * k, z, h, h, D.color, (D.esArma ? 0.24 : 0.16) + Math.sin(t / 380 + D.fase) * 0.05);
    if (D.haz) L.luz(MODO.HAZ, 'haz', x, y + 0.05 * k, z, D.anchoHaz * k, D.haz * k, D.color, D.opHaz);
    if (D.motas && mesh.position.distanceToSquared(cam) < FX2) escribirChispas(L, D.motas, D.color, t / 1000 + D.fase, x, y, z);
  }
  L.terminar();
}

// Qué tan alto puede saltar el loot del cofre al destino sin tocar el techo (1,4 m si hay lugar).
function alturaArco(world, desde, hasta) {
  if (!world) return 1.4;
  let techo = Infinity, f = desde.y;
  for (let k = 0; k <= 8; k++) {
    const x = desde.x + (hasta.x - desde.x) * (k / 8), z = desde.z + (hasta.z - desde.z) * (k / 8);
    f = pisoLoot(world, x, z, f);
    techo = Math.min(techo, techoLoot(world, x, z, f));
  }
  return Math.max(0, Math.min(1.4, techo - Math.max(desde.y + 0.35, hasta.y) - 0.9));
}

export { RARITIES };
