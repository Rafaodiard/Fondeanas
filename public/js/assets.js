// Carga de los modelos GLB hechos en Blender (public/models). Si alguno falla, el juego usa los modelos procedurales.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const ASSETS = {};
export const ANIMS = {};
// Clips del héroe en archivos aparte: recargas y bombeo (heroe_recargas.py), caída, paracaídas y deslizarse
// (heroe_caida.py) y bailes de la tienda (heroe_bailes.py).
export const CLIPS_HEROE = ['animaciones_armas', 'animaciones_caida', 'animaciones_bailes'];
// cuerpos: el cuerpo femenino y las complexiones; ropa: prendas con piel (las viste aspecto.js)
const FILES = ['personaje', 'cuerpos', 'ropa', ...CLIPS_HEROE, 'bus', 'auto', 'paracaidas', 'cofre', 'armas', 'objetos', 'pino', 'arbol', 'roca', 'skins'];

export async function loadAssets(onProgress) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let done = 0;
  await Promise.all(FILES.map(async (name) => {
    try {
      const gltf = await loader.loadAsync(`models/${name}.glb`);
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      ASSETS[name] = gltf.scene;
      ANIMS[name] = gltf.animations || [];
    } catch (e) {
      console.warn(`No se pudo cargar ${name}.glb, uso el modelo procedural`, e);
    }
    onProgress?.(++done / FILES.length);
  }));
  // los clips del héroe que vienen aparte se suman a los suyos (las pistas se enganchan por nombre de hueso)
  if (ANIMS.personaje) for (const n of CLIPS_HEROE) if (ANIMS[n]?.length) ANIMS.personaje.push(...ANIMS[n]);
  return ASSETS;
}

// Copia profunda con materiales propios para los que se tiñen (por nombre de material).
export function cloneAsset(name, child, tints = {}) {
  let src = ASSETS[name];
  if (!src) return null;
  if (child) { src = src.getObjectByName(child); if (!src) return null; }
  const obj = src.clone(true);
  if (child) obj.position.set(0, 0, 0);
  const cache = {};
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const n = o.material.name;
    if (tints[n] !== undefined) {
      cache[n] ||= o.material.clone();
      cache[n].color.set(tints[n]);
      if (n === 'Rareza' || n === 'Tinte') { cache[n].emissive = new THREE.Color(tints[n]); cache[n].emissiveIntensity = 0.35; }
      o.material = cache[n];
    }
  });
  return obj;
}

// Geometrías "horneadas" (con la transformación del nodo aplicada) para InstancedMesh.
export function bakedParts(name) {
  const src = ASSETS[name];
  if (!src) return null;
  const parts = [];
  src.traverse((o) => {
    if (o.isMesh) parts.push({ name: o.name, geometry: o.geometry.clone().applyMatrix4(o.matrixWorld), material: o.material });
  });
  return parts;
}
