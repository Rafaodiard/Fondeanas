// Carga de los GLB del juego y el material común: un solo material por vértice (color, metal, aspereza y si se tiñe con el
// color del jugador), así cada modelo se dibuja de una vez.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { cdnListo, sinCdn } from '../../comun/cdn.js';

const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const base = new URL('../modelos/', import.meta.url).href;
const pedidos = new Map();

/** Baja un GLB (de jsDelivr si se llega); si falla, lo pide otra vez al servidor del juego. */
const bajar = (url) => cdnListo.then(() => cargador.loadAsync(url)).catch(() => { sinCdn(); return cargador.loadAsync(`${url}?local`); });

/** { nombre: BufferGeometry } de un GLB, ya en medidas reales (se deshace la compresión a enteros). */
export function cargar(nombre) {
  if (!pedidos.has(nombre)) {
    pedidos.set(nombre, bajar(`${base}${nombre}.glb`).then((g) => {
      const sale = {};
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => { if (o.isMesh) sale[o.name] = abrir(o); });
      return sale;
    }));
  }
  return pedidos.get(nombre);
}
function abrir(o) {
  const g = new THREE.BufferGeometry(), a = o.geometry.attributes, n = a.position.count, v = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), col = new Uint8Array(n * 3), mat = new Uint8Array(n * 3);
  const m = a._mat || a._MAT;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3);
    v.fromBufferAttribute(a.normal, i).applyMatrix3(N).normalize();
    nor[i * 3] = Math.round(v.x * 127); nor[i * 3 + 1] = Math.round(v.y * 127); nor[i * 3 + 2] = Math.round(v.z * 127);
    for (let k = 0; k < 3; k++) { col[i * 3 + k] = Math.round(a.color.getComponent(i, k) * 255); mat[i * 3 + k] = m ? Math.round(Math.max(0, Math.min(1, m.getComponent(i, k))) * 255) : k === 2 ? 200 : 0; }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  g.setAttribute('mat', new THREE.BufferAttribute(mat, 3, true));
  g.setIndex(o.geometry.index.clone());
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

/** Une geometrías con los mismos atributos. partes: [{ g, m (Matrix4), hueso, espejo }]. */
export function unir(partes, conHueso = false) {
  let nv = 0, ni = 0;
  for (const p of partes) { nv += p.g.attributes.position.count; ni += p.g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 3), col = new Uint8Array(nv * 3), mat = new Uint8Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), hu = conHueso ? new Uint8Array(nv * 4) : null, pe = conHueso ? new Uint8Array(nv * 4) : null;
  const v = new THREE.Vector3(), N = new THREE.Matrix3();
  let b = 0, k = 0;
  for (const p of partes) {
    const a = p.g.attributes, n = a.position.count, m = p.m;
    if (m) N.getNormalMatrix(m);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(a.position, i); if (m) v.applyMatrix4(m); v.toArray(pos, (b + i) * 3);
      v.fromBufferAttribute(a.normal, i); if (m) v.applyMatrix3(N).normalize();
      nor[(b + i) * 3] = v.x * 127; nor[(b + i) * 3 + 1] = v.y * 127; nor[(b + i) * 3 + 2] = v.z * 127;
      if (hu) { hu[(b + i) * 4] = p.hueso || 0; pe[(b + i) * 4] = 255; }
    }
    col.set(a.color.array.subarray(0, n * 3), b * 3); mat.set(a.mat.array.subarray(0, n * 3), b * 3);
    const ix = p.g.index.array, inv = m && m.determinant() < 0;
    for (let i = 0; i < ix.length; i += 3) { idx[k + i] = ix[i] + b; idx[k + i + 1] = ix[i + (inv ? 2 : 1)] + b; idx[k + i + 2] = ix[i + (inv ? 1 : 2)] + b; }
    b += n; k += ix.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  g.setAttribute('mat', new THREE.BufferAttribute(mat, 3, true));
  if (hu) { g.setAttribute('skinIndex', new THREE.BufferAttribute(hu, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(pe, 4, true)); }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Versión liviana de una geometría para verla de lejos: junta los vértices que caen en la misma celda (en metros) y saca los
 * triángulos que quedan aplastados. No mezcla huesos ni colores, así las partes que se mueven y los dibujos se mantienen.
 */
export function aliviar(g, celda) {
  const a = g.attributes, n = a.position.count, P = a.position.array, N = a.normal.array, C = a.color.array, M = a.mat.array, H = a.skinIndex?.array, ix = g.index.array;
  const celdas = new Map(), suma = [], vertices = new Map(), viejo = [], celdaDe = [], nuevo = new Uint32Array(n), q = (v) => Math.floor(v / celda) + 512;
  for (let i = 0; i < n; i++) {
    const h = H ? H[i * 4] : 0, k = ((q(P[i * 3]) * 1024 + q(P[i * 3 + 1])) * 1024 + q(P[i * 3 + 2])) * 16 + h;
    let c = celdas.get(k); if (c === undefined) { celdas.set(k, c = suma.length); suma.push([0, 0, 0, 0]); }
    const S = suma[c]; S[0] += P[i * 3]; S[1] += P[i * 3 + 1]; S[2] += P[i * 3 + 2]; S[3]++;
    const kv = `${c},${Math.round(N[i * 3] / 90)},${Math.round(N[i * 3 + 1] / 90)},${Math.round(N[i * 3 + 2] / 90)},${C[i * 3] >> 5},${C[i * 3 + 1] >> 5},${C[i * 3 + 2] >> 5},${M[i * 3] >> 7}`;
    let v = vertices.get(kv); if (v === undefined) { vertices.set(kv, v = viejo.length); viejo.push(i); celdaDe.push(c); } nuevo[i] = v;
  }
  const idx = [], vistos = new Set();
  for (let i = 0; i < ix.length; i += 3) {
    const x = nuevo[ix[i]], y = nuevo[ix[i + 1]], z = nuevo[ix[i + 2]], A = celdaDe[x], B = celdaDe[y], D = celdaDe[z]; if (A === B || B === D || A === D) continue;
    const m = Math.min(A, B, D), k = m === A ? `${A},${B},${D}` : m === B ? `${B},${D},${A}` : `${D},${A},${B}`; if (vistos.has(k)) continue; vistos.add(k); idx.push(x, y, z);
  }
  const s = new THREE.BufferGeometry(), nv = viejo.length;
  for (const [k, at] of Object.entries(a)) { const d = new at.array.constructor(nv * at.itemSize); viejo.forEach((o, i) => { for (let j = 0; j < at.itemSize; j++) d[i * at.itemSize + j] = k === 'position' ? suma[celdaDe[i]][j] / suma[celdaDe[i]][3] : at.array[o * at.itemSize + j]; }); s.setAttribute(k, new THREE.BufferAttribute(d, at.itemSize, at.normalized)); }
  s.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); s.boundingSphere = g.boundingSphere; return s;
}

/** Material por vértice. tinte: color del jugador. simple = sin brillo ni reflejos (decorados y calidad mínima). */
export function material({ tinte = '#ffffff', simple = false, ...op } = {}) {
  const m = simple ? new THREE.MeshLambertMaterial({ vertexColors: true, ...op }) : new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1, ...op });
  m.userData.tinte = { value: new THREE.Color(tinte) };
  m.userData.brillo = { value: new THREE.Color(0, 0, 0) };
  m.userData.luz = { value: 0.6 }; // cuánto brillan las partes con luz propia (aspereza 0 en Blender)
  m.onBeforeCompile = (s) => {
    s.uniforms.tinte = m.userData.tinte; s.uniforms.brilloExtra = m.userData.brillo; s.uniforms.luzPropia = m.userData.luz;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mat; varying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = mat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 tinte, brilloExtra; uniform float luzPropia; varying vec3 vMat;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.), tinte, vMat.x);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(.06, vMat.z);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += brilloExtra * (.35 + diffuseColor.rgb) + diffuseColor.rgb * luzPropia * step(vMat.z, .01);');
  };
  m.customProgramCacheKey = () => (simple ? 'kz-simple' : 'kz-pbr');
  return m;
}
