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
import { CENTRO, MEDIO, aligerar, leer, ordenar, primitiva, inversa } from './cuerpo_malla.mjs';

const [crudo, dir, salida] = process.argv.slice(2);
if (!salida) { console.log('uso: node cuerpo_glb.mjs personaje_crudo.glb carpeta_de_blender public/models'); process.exit(1); }
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const comprimir = (doc) => {
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
};

const M = leer(dir, 'cuerpo_m'), F = leer(dir, 'cuerpo_f');
const m = ordenar(await aligerar(M), ['robusto', 'fino'].map((n) => leer(dir, 'cuerpo_' + n))), f = ordenar(await aligerar(F));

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
