// Dibujo de las trampas de pinchos, los trampolines y las fogatas (pinchos.js), solo en el cliente. Modelos hechos por código: dos
// mallas cada uno (la base quieta y lo que se mueve), las mismas en el piso, en la mano, en el loot y en la barra.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRID } from './items.js';
import { ESPESOR } from './construccion.js';
import { TRAMPA } from './pinchos.js';

const L = 3.5; // lado de la base
const _c = new THREE.Color();
let MAT = null;
const material = () => (MAT ||= new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0.15 }));

function pintar(g, color, punta = null) {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, c = new Float32Array(n * 3);
  q.computeBoundingBox();
  const { min, max } = q.boundingBox;
  for (let i = 0; i < n; i++) {
    _c.set(punta && q.attributes.position.getY(i) > min.y + (max.y - min.y) * 0.6 ? punta : color);
    c.set([_c.r, _c.g, _c.b], i * 3);
  }
  q.setAttribute('color', new THREE.BufferAttribute(c, 3));
  q.deleteAttribute('uv');
  return q;
}
const caja = (w, h, d, x, y, z, color, giro = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (giro) g.rotateY(giro); return pintar(g.translate(x, y, z), color); };
const cil = (r1, r2, h, seg, y, color, punta) => pintar(new THREE.CylinderGeometry(r1, r2, h, seg).translate(0, y, 0), color, punta);

const GEO = {};
function geometrias(c) {
  if (GEO[c]) return GEO[c];
  const base = [], mueve = [], m = L / 2;
  if (c === 'trampa') {
    base.push(caja(L, 0.1, L, 0, 0.05, 0, '#39404d'));
    for (const s of [-1, 1]) { // marco con franjas de aviso
      for (let k = 0; k < 8; k++) {
        const u = -m + (k + 0.5) * (L / 8), col = k % 2 ? '#20242c' : '#ffb21e';
        base.push(caja(L / 8, 0.17, 0.22, u, 0.085, s * (m - 0.11), col), caja(0.22, 0.17, L / 8, s * (m - 0.11), 0.085, u, col));
      }
    }
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) {
      const x = (a - 2) * 0.6, z = (b - 2) * 0.6;
      base.push(cil(0.17, 0.19, 0.05, 8, 0.12, '#14171d').translate(x, 0, z));
      mueve.push(pintar(new THREE.ConeGeometry(0.115, 0.95, 6).translate(x, -0.475, z), '#8f9baa', '#eef4fa'));
    }
  } else if (c === 'fogata') {
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; base.push(pintar(new THREE.DodecahedronGeometry(0.24, 0).rotateY(k * 1.7).scale(1, 0.75, 1).translate(Math.cos(a) * 0.92, 0.13, Math.sin(a) * 0.92), k % 3 ? '#8a8f99' : '#6e737d')); }
    base.push(cil(0.8, 0.86, 0.06, 12, 0.03, '#2a2320'));
    for (let k = 0; k < 5; k++) { // leños apoyados entre sí
      const a = k / 5 * Math.PI * 2;
      base.push(pintar(new THREE.CylinderGeometry(0.09, 0.11, 1.15, 6).rotateZ(0.75).translate(-0.36, 0.42, 0).rotateY(a), k % 2 ? '#7a4a26' : '#8f5a30'));
    }
    for (const [x, z, r, h, col, punta] of [[0, 0, 0.42, 1.35, '#ff7a1e', '#ffd23f'], [0.3, 0.12, 0.26, 0.85, '#ff5a1a', '#ffb02e'], [-0.24, 0.2, 0.24, 0.75, '#ff5a1a', '#ffb02e'], [-0.04, -0.3, 0.25, 0.9, '#ff6a1c', '#ffc53a'], [0, 0, 0.2, 0.8, '#ffe98a', '#fff7d0']]) mueve.push(pintar(new THREE.ConeGeometry(r, h, 6, 3).translate(x, h / 2, z), col, punta));
  } else {
    base.push(cil(m, m * 1.04, 0.16, 24, 0.08, '#2b3654'), cil(m * 0.92, m * 0.96, 0.1, 24, 0.2, '#f3f6fb'));
    for (let k = 0; k < 4; k++) { const a = (k + 0.5) * Math.PI / 2; base.push(caja(0.5, 0.3, 0.34, Math.cos(a) * m * 0.93, 0.15, Math.sin(a) * m * 0.93, '#ff7a2f', -a)); }
    mueve.push(cil(m * 0.8, m * 0.84, 0.14, 24, 0.24, '#16c7b7'), cil(m * 0.52, m * 0.54, 0.04, 24, 0.33, '#0c8f8a'));
    for (let k = 0; k < 2; k++) for (const s of [-1, 1]) mueve.push(caja(0.72, 0.05, 0.17, s * 0.24, 0.37, -0.28 + k * 0.42, '#ffe14d', s * -0.62)); // flechas para arriba
  }
  const unir = (l) => { const g = mergeGeometries(l); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
  return (GEO[c] = { base: unir(base), mueve: unir(mueve) });
}

let FUEGO = null; // el fuego brilla parejo, sin luz de verdad (sería cara)
const fuego = () => (FUEGO ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92 }));

/** Modelo completo. afuera: cuánto salen los pinchos (0 a 1). */
export function modeloTrampa(c, afuera = 0, mat = material()) {
  const { base, mueve } = geometrias(c), g = new THREE.Group(), a = new THREE.Mesh(base, mat), b = new THREE.Mesh(mueve, c === 'fogata' && mat === MAT ? fuego() : mat);
  for (const o of [a, b]) { o.castShadow = o.receiveShadow = true; g.add(o); }
  g.userData.mueve = b;
  if (c === 'fogata') { b.position.y = 0.12; b.castShadow = false; }
  if (c === 'trampa') b.position.y = 0.16 + 0.86 * afuera;
  return g;
}
/** El objeto del piso, la mano y la barra: el mismo modelo, chiquito. */
export function objetoTrampa(c) {
  const g = new THREE.Group(), m = modeloTrampa(c, 0.45);
  m.scale.setScalar(c === 'fogata' ? 0.2 : 0.125);
  m.position.y = -0.04;
  g.add(m);
  return g;
}

// Ubica el modelo en la cara de la pieza (en los ejes de su grupo: la esquina i, y, j).
function ubicar(m, s, cara) {
  const h = GRID / 2, e = ESPESOR / 2;
  if (s.type === 'piso') { m.position.set(h, cara > 0 ? 0 : -ESPESOR, h); m.rotation.set(cara > 0 ? 0 : Math.PI, 0, 0); }
  else if (s.dir === 0) { m.position.set(h, h, cara * e); m.rotation.set(cara * Math.PI / 2, 0, 0); }
  else { m.position.set(cara * e, h, h); m.rotation.set(0, 0, -cara * Math.PI / 2); }
}

const HOLO = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false });

export function crearTrampas3d({ scene, getWorld }) {
  const vivas = new Map(); // clave -> { s, m, t: ms desde que saltó, o null }
  const libre = HOLO('#59b8ff'), piso = new THREE.Mesh(new THREE.BoxGeometry(GRID, ESPESOR, GRID).translate(GRID / 2, -ESPESOR / 2, GRID / 2), HOLO('#59b8ff'));
  const vista = new THREE.Group(), modelos = {};
  piso.material.opacity = 0.25;
  vista.add(piso); vista.visible = false; vista.userData.keep = true;
  scene.add(vista);

  /** Muestra dónde iría (t: lo que da objetivoTrampa), o lo esconde. */
  function apuntar(c, t) {
    vista.visible = !!t?.s;
    if (!vista.visible) return;
    if (!modelos[c]) vista.add(modelos[c] = modeloTrampa(c, 0.6, libre));
    for (const k in modelos) modelos[k].visible = k === c;
    vista.position.set(t.s.i * GRID, t.s.y, t.s.j * GRID);
    piso.visible = !!t.nueva;
    ubicar(modelos[c], t.s, t.cara);
  }
  /** La pieza s tiene s.tr: cuelga el modelo de su malla (de nuevo si la malla cambió). */
  function colgar(s) {
    if (!s.tr || !s.mesh) return;
    const v = vivas.get(s.key);
    const m = v?.m || modeloTrampa(s.tr.c);
    ubicar(m, s, s.tr.cara);
    s.mesh.add(m);
    if (!v) vivas.set(s.key, { s, m, t: null, puesta: performance.now() });
  }
  /** Se apagó la fogata */
  function quitar(key) { const v = vivas.get(key); if (v) { v.m.removeFromParent(); vivas.delete(key); } }
  const accionar = (key) => { const v = vivas.get(key); if (v) v.t = performance.now(); return v; };

  function update() {
    if (!vivas.size) return;
    const w = getWorld(), ahora = performance.now();
    for (const [k, v] of vivas) {
      if (w.structs.get(k) !== v.s) { vivas.delete(k); continue; }
      if (v.m.parent !== v.s.mesh) colgar(v.s);
      const b = v.m.userData.mueve, aparece = Math.min(1, (ahora - v.puesta) / 220);
      v.m.scale.setScalar(0.6 + 0.4 * aparece * (2 - aparece));
      const t = v.t === null ? Infinity : ahora - v.t;
      if (v.s.tr.c === 'trampa') {
        // tiembla mientras avisa, salen de golpe y se guardan de a poco
        const d = TRAMPA.DEMORA;
        const x = t < d ? 0.06 * Math.abs(Math.sin(t * 0.06)) : t < d + 60 ? (t - d) / 60 : t < d + 900 ? 1 : t < d + 2100 ? 1 - (t - d - 900) / 1200 : 0;
        b.position.y = 0.16 + 0.86 * x;
      } else if (v.s.tr?.c === 'fogata') {
        const q = (ahora + v.puesta % 1000) / 1000; // llamas que laten y giran
        b.scale.set(1 + 0.07 * Math.sin(q * 9), 1 + 0.16 * Math.sin(q * 11) + 0.08 * Math.sin(q * 23), 1 + 0.07 * Math.cos(q * 8));
        b.rotation.y = q * 1.3;
      } else {
        const r = t < 900 ? Math.exp(-t / 190) * Math.cos(t / 45) : 0; // se hunde y rebota
        b.position.y = -0.14 * r; b.scale.y = 1 - 0.35 * r;
      }
      if (t > 4000) v.t = null;
    }
  }
  const reiniciar = () => { vivas.clear(); vista.visible = false; };
  return { apuntar, colgar, quitar, accionar, update, reiniciar, vivas, vista };
}
