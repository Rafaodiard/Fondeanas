// Junta en ropa.glb las prendas que dejó ropa.py. Los nodos ropa_<nombre>, _f, _robusto y _fino comparten triángulos, UV,
// pesos e ids de pieza: cada variante solo suma posiciones y normales. Las posiciones van en la misma caja que las del
// personaje (cuerpo_glb.mjs) y el esqueleto trae las mismas inversas, así el juego usa los huesos ya calculados.
//
// Uso:  node ropa_glb.mjs carpeta_de_ropa.py personaje_crudo.glb public/models      (personaje_crudo: para el esqueleto)
import fs from 'fs';
import path from 'path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { CENTRO, MEDIO, aligerar, leer, ordenar, primitiva, inversa } from './cuerpo_malla.mjs';

const [dir, crudo, salida] = process.argv.slice(2);
if (!salida) { console.log('uso: node ropa_glb.mjs carpeta personaje_crudo.glb public/models'); process.exit(1); }
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const VAR = ['m', 'f', 'robusto', 'fino'];
const doc = new Document(), buf = doc.createBuffer(), esc = doc.createScene('ropa');

// esqueleto: solo los nodos (sin clips), con los nombres del personaje
const viejo = new Map((await io.read(crudo)).getRoot().listNodes().map((n) => [n.getName(), n])), nuevo = new Map();
const copiar = (n, padre) => {
  const c = doc.createNode(n.getName()).setTranslation(n.getTranslation()).setRotation(n.getRotation()).setScale(n.getScale());
  nuevo.set(n.getName(), c); padre.addChild(c);
  for (const h of n.listChildren()) if (!h.getMesh()) copiar(h, c);
};
const nombres = JSON.parse(fs.readFileSync(path.join(dir, 'lista.json')));
const primero = leer(dir, `${nombres[0]}_m`);
let raiz = viejo.get(primero.huesos[0]); while (raiz.getParentNode()) raiz = raiz.getParentNode();
copiar(raiz, esc);
const huesos = primero.huesos.map((n) => nuevo.get(n) || nuevo.get(n.replace('.', '')));
const I = new Float32Array(huesos.length * 16);
huesos.forEach((h, k) => {
  const v = inversa(h.getWorldMatrix());
  for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) I[k * 16 + c * 4 + r] = v[c * 4 + r] * MEDIO;
  for (let r = 0; r < 4; r++) I[k * 16 + 12 + r] = v[r] * CENTRO[0] + v[4 + r] * CENTRO[1] + v[8 + r] * CENTRO[2] + v[12 + r];
});
const piel = doc.createSkin('Esqueleto').setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(I).setBuffer(buf));
huesos.forEach((h) => piel.addJoint(h));

doc.createExtension(EXTTextureWebP).setRequired(true);
const tex = async (n, op) => doc.createTexture('Ropa_' + n).setMimeType('image/webp').setImage(await sharp(path.join(dir, n + '.png')).webp(op).toBuffer());
const orm = await tex('orm', { quality: 70, effort: 6 });
const mat = doc.createMaterial('Prenda').setBaseColorTexture(await tex('color', { quality: 82, effort: 6 })).setNormalTexture(await tex('normal', { quality: 80, effort: 6, smartSubsample: true }))
  .setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setRoughnessFactor(1).setMetallicFactor(1).setDoubleSided(true);

for (const n of nombres) {
  const m = ordenar(await aligerar(leer(dir, `${n}_m`)), VAR.slice(1).map((v) => leer(dir, `${n}_${v}`)));
  const p = primitiva(doc, buf, m, mat);
  esc.addChild(doc.createNode(`ropa_${n}`).setMesh(doc.createMesh(`ropa_${n}`).addPrimitive(p)).setSkin(piel));
  m.extras.forEach((e, i) => {
    const q = primitiva(doc, buf, { ...e, idx: null }, mat, false, p);
    esc.addChild(doc.createNode(`ropa_${n}_${VAR[i + 1]}`).setMesh(doc.createMesh(`ropa_${n}_${VAR[i + 1]}`).addPrimitive(q)).setSkin(piel));
  });
  console.log(n, 'triángulos', m.idx.length / 3, 'vértices', m.pos.length / 3);
}
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(path.join(salida, 'ropa.glb'), doc);
console.log('ropa.glb', Math.round(fs.statSync(path.join(salida, 'ropa.glb')).size / 1024) + ' KB');
