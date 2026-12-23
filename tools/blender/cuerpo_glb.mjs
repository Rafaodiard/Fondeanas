// Arma los GLB del personaje con lo que dejó heroe_cuerpo.py: mallas (.bin + .json) y texturas (.png).
//   personaje.glb  cuerpo 'm' con sus texturas, el esqueleto y TODOS los clips que ya tenía (no se tocan)
//   cuerpos.glb    cuerpo 'f' (malla aparte, misma hoja de texturas) y las formas 'robusto' y 'fino' del 'm' como
//                  atributos de posición y normal con los mismos vértices (mallas robusto y fino, sin índices propios)
//
// Uso:  node cuerpo_glb.mjs personaje_crudo.glb carpeta_salida_de_blender public/models
//   personaje_crudo.glb = gltf-transform copy public/models/personaje.glb (sin meshopt)
//
// Las posiciones se guardan en enteros dentro de una caja FIJA (centro CENTRO, medio lado MEDIO metros), igual para todos
// los cuerpos: así un solo esqueleto (con esa escala adentro de sus inversas) sirve para cualquiera de las mallas.
import fs from 'fs';
import path from 'path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [crudo, dir, salida] = process.argv.slice(2);
if (!salida) { console.log('uso: node cuerpo_glb.mjs personaje_crudo.glb carpeta_de_blender public/models'); process.exit(1); }
export const CENTRO = [0, 1, 0], MEDIO = 1.1;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

function leer(nombre) {
  const info = JSON.parse(fs.readFileSync(path.join(dir, nombre + '.json'))), b = fs.readFileSync(path.join(dir, nombre + '.bin'));
  const T = { '<f4': Float32Array, '|u1': Uint8Array, '<u4': Uint32Array };
  const r = { huesos: info.huesos };
  for (const [k, a] of Object.entries(info.attrs)) {
    const n = a.forma.reduce((x, y) => x * y, 1), C = T[a.tipo];
    r[k] = new C(b.buffer.slice(b.byteOffset + a.desde, b.byteOffset + a.desde + n * C.BYTES_PER_ELEMENT));
  }
  return r;
}

// Orden bueno para la placa: caché de vértices, y los vértices en el orden en que se usan
function ordenar(m, extras = []) {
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
  return { idx: k < 65536 ? Uint16Array.from(idx) : idx, pos: mover(m.pos, 3), nor: mover(m.nor, 3), uv: mover(m.uv, 2), joints: mover(m.joints, 4), pesos: mover(m.pesos, 4), pieza: mover(m.pieza, 1),
    extras: extras.map((e) => ({ pos: mover(e.pos, 3), nor: mover(e.nor, 3) })) };
}

const q16 = (p) => Int16Array.from(p, (v, i) => Math.round(Math.max(-1, Math.min(1, (v - CENTRO[i % 3]) / MEDIO)) * 32767));
const q8 = (n) => Int8Array.from(n, (v) => Math.round(v * 127));
function pesos8(w) {
  const r = new Uint8Array(w.length);
  for (let i = 0; i < w.length; i += 4) { let s = 0; for (let j = 0; j < 4; j++) { r[i + j] = Math.round(w[i + j] * 255); s += r[i + j]; } r[i] += 255 - s; }
  return r;
}

function primitiva(doc, buf, m, mat, solo = false) {
  const acc = (tipo, arr, norm = false) => doc.createAccessor().setType(tipo).setArray(arr).setNormalized(norm).setBuffer(buf);
  const p = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', q16(m.pos), true));
  if (solo) return p;                                    // las complexiones usan las normales del 'm': no se nota y pesa la mitad
  p.setAttribute('NORMAL', acc('VEC3', q8(m.nor), true));
  if (mat) p.setMaterial(mat);
  return p.setIndices(acc('SCALAR', m.idx)).setAttribute('TEXCOORD_0', acc('VEC2', Uint16Array.from(m.uv, (v) => Math.round(Math.max(0, Math.min(1, v)) * 65535)), true))
    .setAttribute('JOINTS_0', acc('VEC4', m.joints)).setAttribute('WEIGHTS_0', acc('VEC4', pesos8(m.pesos), true)).setAttribute('_PIEZA', acc('SCALAR', m.pieza));
}
const comprimir = (doc) => {
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
};

const M = leer('cuerpo_m'), F = leer('cuerpo_f');
const m = ordenar(M, ['robusto', 'fino'].map((n) => leer('cuerpo_' + n))), f = ordenar(F);

// ---- personaje.glb
const doc = await io.read(crudo), R = doc.getRoot(), buf = R.listBuffers()[0];
const nodo = R.listNodes().find((n) => n.getMesh());
const huesoPorNombre = new Map(R.listNodes().map((n) => [n.getName(), n]));
for (const s of R.listSkins()) s.dispose();
for (const x of R.listMeshes()) { for (const p of x.listPrimitives()) p.dispose(); x.dispose(); }
for (const x of [...R.listMaterials(), ...R.listTextures()]) x.dispose();
doc.createExtension(EXTTextureWebP).setRequired(true);
const tex = async (n, op) => doc.createTexture('Heroe_' + n).setMimeType('image/webp').setImage(await sharp(path.join(dir, n + '.png')).webp(op).toBuffer());
const [color, normal, orm] = [await tex('color', { quality: 86, effort: 6 }), await tex('normal', { quality: 82, effort: 6, smartSubsample: true }), await tex('orm', { quality: 74, effort: 6 })];
const mat = doc.createMaterial('Heroe').setBaseColorTexture(color).setNormalTexture(normal).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setRoughnessFactor(1).setMetallicFactor(1).setDoubleSided(true);

const inversa = (A) => { // inversa de una matriz afín 4x4 (columnas)
  const [a, b, c, , d, e, g, , h, i, j, , x, y, z] = A, D = a * (e * j - g * i) - d * (b * j - c * i) + h * (b * g - c * e);
  const r = [(e * j - g * i) / D, (c * i - b * j) / D, (b * g - c * e) / D, 0, (g * h - d * j) / D, (a * j - c * h) / D, (c * d - a * g) / D, 0, (d * i - e * h) / D, (b * h - a * i) / D, (a * e - b * d) / D, 0];
  return [...r, -(r[0] * x + r[4] * y + r[8] * z), -(r[1] * x + r[5] * y + r[9] * z), -(r[2] * x + r[6] * y + r[10] * z), 1];
};
function piel(d, b, huesos) {
  const s = d.createSkin('Esqueleto'), I = new Float32Array(huesos.length * 16);
  huesos.forEach((h, k) => {
    s.addJoint(h); const v = inversa(h.getWorldMatrix());
    for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) I[k * 16 + c * 4 + r] = v[c * 4 + r] * MEDIO;                   // · T(centro) · S(medio)
    for (let r = 0; r < 4; r++) I[k * 16 + 12 + r] = v[r] * CENTRO[0] + v[4 + r] * CENTRO[1] + v[8 + r] * CENTRO[2] + v[12 + r];
  });
  return s.setInverseBindMatrices(d.createAccessor().setType('MAT4').setArray(I).setBuffer(b));
}
const huesos = M.huesos.map((n) => huesoPorNombre.get(n) || huesoPorNombre.get(n.replace('.', '')) || (() => { throw new Error('falta el hueso ' + n); })());
nodo.setMesh(doc.createMesh('HeroeJuego').addPrimitive(primitiva(doc, buf, m, mat))).setSkin(piel(doc, buf, huesos));
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }));
comprimir(doc);
await io.write(path.join(salida, 'personaje.glb'), doc);

// ---- cuerpos.glb: 'f' entero; 'robusto' y 'fino' solo posición (mismos vértices que el 'm')
const d2 = new Document(), b2 = d2.createBuffer(), esc = d2.createScene('cuerpos');
const agregar = (n, p) => esc.addChild(d2.createNode(n).setMesh(d2.createMesh(n).addPrimitive(p)));
agregar('cuerpo_f', primitiva(d2, b2, f));
m.extras.forEach((e, i) => agregar('forma_' + ['robusto', 'fino'][i], primitiva(d2, b2, e, null, true)));
comprimir(d2);
await io.write(path.join(salida, 'cuerpos.glb'), d2);
const kb = (x) => Math.round(fs.statSync(path.join(salida, x)).size / 1024) + ' KB';
console.log('personaje.glb', kb('personaje.glb'), 'triángulos', m.idx.length / 3, 'vértices', m.pos.length / 3, 'clips', R.listAnimations().length,
  '| texturas KB', [color, normal, orm].map((t) => Math.round(t.getImage().length / 1024)).join(' '));
console.log('cuerpos.glb', kb('cuerpos.glb'), 'triángulos f', f.idx.length / 3, 'vértices', f.pos.length / 3);
