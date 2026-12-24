// Carga el personaje y sus clips en Node (sin navegador ni dibujo) para probar rig.js con los GLB de verdad.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.self = globalThis;
// el cargador de GLB prueba si el navegador entiende WebP: acá no hace falta ninguna imagen
globalThis.Image = class { set src(v) { this.height = 1; setTimeout(() => this.onload?.()); } };
export const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const { ASSETS, ANIMS, CLIPS_HEROE, juntarArmas } = await import('../../public/js/assets.js');
export const rig = await import('../../public/js/rig.js');
export const { vestir } = await import('../../public/js/aspecto.js');

for (const n of ['personaje', 'armas', 'armas_nuevas', 'skins', 'cabezas', 'accesorios', 'ropa', 'cuerpos', ...CLIPS_HEROE]) {
  const l = new GLTFLoader();
  l.setMeshoptDecoder(MeshoptDecoder);
  l.register((p) => { p.loadTextureImage = () => Promise.resolve(new THREE.Texture()); return { name: 'sin_texturas' }; });
  const b = fs.readFileSync(path.join(RAIZ, 'public/models', `${n}.glb`));
  const g = await l.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  g.scene.updateMatrixWorld(true);
  ASSETS[n] = g.scene; ANIMS[n] = g.animations;
}
juntarArmas();
for (const n of CLIPS_HEROE) ANIMS.personaje.push(...ANIMS[n]);

export function personaje(enMano = null) {
  const c = rig.createRigCharacter('#ff0000');
  c.userData.heldKind = enMano;
  return c;
}
const _v = new THREE.Vector3();
export function lugar(c, hueso) {
  c.updateMatrixWorld(true);
  c.userData.model.getObjectByName(hueso).getWorldPosition(_v);
  return _v.clone();
}
