// Lo que comparten cuerpo_glb.mjs y ropa_glb.mjs: leer las mallas que deja Blender (.bin + .json), ordenarlas para la
// placa y pasarlas a primitivas glTF cuantizadas. Las posiciones se guardan en enteros dentro de una caja FIJA (centro
// CENTRO, medio lado MEDIO metros), igual para todos los cuerpos y prendas.
import fs from 'fs';
import path from 'path';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

export const CENTRO = [0, 1, 0], MEDIO = 1.1;

export function leer(dir, nombre) {
  const info = JSON.parse(fs.readFileSync(path.join(dir, nombre + '.json'))), b = fs.readFileSync(path.join(dir, nombre + '.bin'));
  const T = { '<f4': Float32Array, '|u1': Uint8Array, '<u4': Uint32Array };
  const r = { huesos: info.huesos };
  for (const [k, a] of Object.entries(info.attrs)) {
    const n = a.forma.reduce((x, y) => x * y, 1), C = T[a.tipo];
    r[k] = new C(b.buffer.slice(b.byteOffset + a.desde, b.byteOffset + a.desde + n * C.BYTES_PER_ELEMENT));
  }
  return r;
}

// Saca los triángulos que no se notan: ninguno se aparta más de 'error' metros ni tuerce el sombreado. Se decide sobre el
// cuerpo 'm' y las complexiones usan los mismos triángulos. La cara, el pelo y las manos se cuidan más; las correas,
// hebillas y bolsillos (chicos y con mucho bisel) y lo que va tapado (la remera bajo el chaleco), menos.
export const NOMBRES = Object.fromEntries([...fs.readFileSync(new URL(process.env.PIEZAS || '../../public/js/piezas.js', import.meta.url), 'utf8').split('PIEZAS = {')[1].split('};')[0].matchAll(/(\w+): (\d+)/g)].map((x) => [x[2], x[1]]));
// 'Permissive' deja juntar vértices aunque ahí se corten la UV o las normales: sin eso las correas y hebillas, que son
// todo canto, no bajaban. En la cara, las manos, el pelo y la remera no va.
const TOPE = [                                             // error permitido (metros) por pieza: gana la primera que coincide
  [/^ojos/, 0.0004], [/^(iris|brillo_ojos)/, 0.0002], [/^cara/, 0.0009], [/^(cejas|pestanas)/, 0.0009], [/^manos/, 0.0021], [/^rapado/, 0.0014], [/^(pelo_|barba|coletero)/, 0.0015],
  [/^ribete/, 0.0035], [/^chaleco/, 0.0024], [/^cordones/, 0.0026], [/^(correas_|arnes|bolsillos|guantes)/, 0.0034], [/^(trabillas|hebilla|lentes|cinturon)/, 0.0018], [/^bufanda/, 0.0022], [/^(antiparras|panuelo|mangas$|dobladillos|bocamangas)/, 0.0020],
  [/^(camiseta_atras|brazo_alto)/, 0.0055], [/^pantalon/, 0.0036], [/^(botas|cargo|funda|radio|rodilleras|suelas|placa_b|prenda_metal)/, 0.0030],
];
const DELICADA = /^(cara|ojos|iris|cejas|pestanas|brillo_ojos|manos|rapado|pelo_|barba|coletero|bufanda|camiseta|mangas$|brazo|hombros|prenda_a)/;
const errorDe = (p) => TOPE.find(([r]) => r.test(NOMBRES[p] || ''))?.[1] ?? 0.0012;
// peso, uv: metros que cuenta torcer la normal o correr la textura (en la cara la normal pesa más: ahí los planos se notan)
export async function aligerar(m, error = errorDe, peso = 0.004, uv = 1.0) {
  await MeshoptSimplifier.ready;
  const n = m.pos.length / 3, A = new Float32Array(n * 5), P = Float32Array.from(m.pos), I = [], grupos = new Map();
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) A[i * 5 + k] = m.nor[i * 3 + k]; A[i * 5 + 3] = m.uv[i * 2]; A[i * 5 + 4] = m.uv[i * 2 + 1]; }
  for (let i = 0; i < m.idx.length; i += 3) { const p = m.pieza[m.idx[i]], e = (typeof error === 'function' ? error(p) : error) * (DELICADA.test(NOMBRES[p] || '') ? -1 : 1); if (!grupos.has(e)) grupos.set(e, []); grupos.get(e).push(m.idx[i], m.idx[i + 1], m.idx[i + 2]); }
  for (const [e, idx] of grupos) { const pn = peso * (NOMBRES[m.pieza[idx[0]]] === 'cara' ? 3 : 1); for (const v of MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(idx), P, 3, A, 5, [pn, pn, pn, uv, uv], null, 0, Math.abs(e), e < 0 ? ['ErrorAbsolute'] : ['ErrorAbsolute', 'Permissive', 'Prune'])[0]) I.push(v); }
  console.log('triángulos', m.idx.length / 3, '->', I.length / 3);
  return { ...m, idx: Uint32Array.from(I) };
}

// Orden bueno para la placa: caché de vértices, y los vértices en el orden en que se usan
export function ordenar(m, extras = []) {
  const n = m.pos.length / 3;
  // los triángulos quedan agrupados por pieza (esconder una pieza saca un tramo) y ordenados adentro de cada una
  const porPieza = new Map();
  for (let i = 0; i < m.idx.length; i += 3) { const p = m.pieza[m.idx[i]]; if (!porPieza.has(p)) porPieza.set(p, []); porPieza.get(p).push(m.idx[i], m.idx[i + 1], m.idx[i + 2]); }
  const I = [];
  for (const p of [...porPieza.keys()].sort((a, b) => a - b)) {
    // reorderMesh ordena en el lugar y numera de nuevo: se deshace con la tabla que devuelve (viejo -> nuevo)
    const J = new Uint32Array(porPieza.get(p)), [remap] = MeshoptEncoder.reorderMesh(J, true, true);
    const inv = new Map(); remap.forEach((v, viejo) => { if (v !== 0xffffffff && !inv.has(v)) inv.set(v, viejo); });
    for (const v of J) I.push(inv.get(v));
  }
  const nuevo = new Int32Array(n).fill(-1); let k = 0;
  const idx = new Uint32Array(I.length);
  for (let i = 0; i < I.length; i++) { if (nuevo[I[i]] < 0) nuevo[I[i]] = k++; idx[i] = nuevo[I[i]]; }
  const mover = (a, c) => { const r = new a.constructor(k * c); for (let i = 0; i < n; i++) if (nuevo[i] >= 0) for (let j = 0; j < c; j++) r[nuevo[i] * c + j] = a[i * c + j]; return r; };
  return { idx: k < 65536 ? Uint16Array.from(idx) : idx, pos: mover(m.pos, 3), nor: mover(m.nor, 3), uv: mover(m.uv, 2), joints: mover(m.joints, 4), pesos: mover(m.pesos, 4), pieza: mover(m.pieza, 1), ...(m.parpado && { parpado: mover(m.parpado, 1) }),
    extras: extras.map((e) => ({ pos: mover(e.pos, 3), nor: mover(e.nor, 3) })) };
}

const q16 = (p) => Int16Array.from(p, (v, i) => Math.round(Math.max(-1, Math.min(1, (v - CENTRO[i % 3]) / MEDIO)) * 32767));
// _PARPADO: lo que baja cada vértice al cerrar los ojos, en 0..1 de PARPADO metros (aspecto.js usa el mismo número)
export const PARPADO = 0.05;
const q8 = (n) => Int8Array.from(n, (v) => Math.round(v * 127));
function pesos8(w) {
  const r = new Uint8Array(w.length);
  for (let i = 0; i < w.length; i += 4) { let s = 0; for (let j = 0; j < 4; j++) { r[i + j] = Math.round(w[i + j] * 255); s += r[i + j]; } r[i] += 255 - s; }
  return r;
}

// solo: nada más que posiciones; comparte: primitiva de la que toma triángulos, UV y pesos
export function primitiva(doc, buf, m, mat, solo = false, comparte = null) {
  const acc = (tipo, arr, norm = false) => doc.createAccessor().setType(tipo).setArray(arr).setNormalized(norm).setBuffer(buf);
  const p = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', q16(m.pos), true));
  if (solo) return p;                                    // las complexiones usan las normales del 'm': no se nota y pesa la mitad
  p.setAttribute('NORMAL', acc('VEC3', q8(m.nor), true));
  if (mat) p.setMaterial(mat);
  if (comparte) {
    for (const s of ['TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0', '_PIEZA']) p.setAttribute(s, comparte.getAttribute(s));
    return p.setIndices(comparte.getIndices());
  }
  if (m.parpado) p.setAttribute('_PARPADO', acc('SCALAR', Uint8Array.from(m.parpado, (v) => Math.round(Math.min(1, v / PARPADO) * 255)), true));
  return p.setIndices(acc('SCALAR', m.idx)).setAttribute('TEXCOORD_0', acc('VEC2', Uint16Array.from(m.uv, (v) => Math.round(Math.max(0, Math.min(1, v)) * 65535)), true))
    .setAttribute('JOINTS_0', acc('VEC4', m.joints)).setAttribute('WEIGHTS_0', acc('VEC4', pesos8(m.pesos), true)).setAttribute('_PIEZA', acc('SCALAR', m.pieza));
}
export const inversa = (A) => { // inversa de una matriz afín 4x4 (columnas)
  const [a, b, c, , d, e, g, , h, i, j, , x, y, z] = A, D = a * (e * j - g * i) - d * (b * j - c * i) + h * (b * g - c * e);
  const r = [(e * j - g * i) / D, (c * i - b * j) / D, (b * g - c * e) / D, 0, (g * h - d * j) / D, (a * j - c * h) / D, (c * d - a * g) / D, 0, (d * i - e * h) / D, (b * h - a * i) / D, (a * e - b * d) / D, 0];
  return [...r, -(r[0] * x + r[4] * y + r[8] * z), -(r[1] * x + r[5] * y + r[9] * z), -(r[2] * x + r[6] * y + r[10] * z), 1];
};
