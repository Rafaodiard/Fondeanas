// Carga de los modelos GLB hechos en Blender (public/models). Si alguno falla, el juego usa los modelos procedurales.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

import { cdnListo, traerModelo } from '../juegos/comun/cdn.js';

export const ASSETS = {};
export const ANIMS = {};
// Clips del héroe en archivos aparte: recargas y bombeo (heroe_recargas.py), caída, paracaídas y deslizarse
// (heroe_caida.py), bailes de la tienda (heroe_bailes.py), recarga del revólver (heroe_recargas_nuevas.py),
// agacharse, trepar, nadar y correr con cada arma (heroe_movimiento.py) y lo que se hace con las manos, la eliminación y la
// victoria (heroe_acciones.py).
export const CLIPS_HEROE = ['animaciones_armas', 'animaciones_caida', 'animaciones_bailes', 'animaciones_revolver', 'animaciones_movimiento', 'animaciones_acciones'];
// cabezas: las cabezas enteras; skins: colas, capas y picos; accesorios: sombreros, mochilas rígidas y el equipo de cada traje (accesorios.py)
// cuerpos: el cuerpo femenino y las complexiones; ropa: prendas con piel (las viste aspecto.js)
const FILES = ['personaje', 'cuerpos', 'ropa', ...CLIPS_HEROE, 'bus', 'auto', 'paracaidas', 'cofre', 'armas', 'armas_nuevas', 'objetos', 'granadas', 'suministro', 'skins', 'cabezas', 'accesorios'];

// La segunda tanda de armas (armas_nuevas.py) va a la misma bolsa que la primera: el resto del juego las busca en 'armas'.
export function juntarArmas() {
  if (!ASSETS.armas_nuevas) return;
  if (ASSETS.armas) ASSETS.armas.add(...ASSETS.armas_nuevas.children); else ASSETS.armas = ASSETS.armas_nuevas;
  ANIMS.armas = [...(ANIMS.armas || []), ...ANIMS.armas_nuevas];
  delete ASSETS.armas_nuevas;
}

// Las granadas (granadas_modelos.py) van con el resto de los objetos del piso.
function juntarObjetos() {
  if (!ASSETS.granadas) return;
  if (ASSETS.objetos) ASSETS.objetos.add(...ASSETS.granadas.children); else ASSETS.objetos = ASSETS.granadas;
  delete ASSETS.granadas;
}

// Texturas a la mitad de lado (un cuarto de la memoria): se achican apenas se leen, antes de que lleguen a la placa. Las de
// 512 o menos quedan igual.
class TexturasChicas {
  constructor(parser) {
    this.name = 'SF_texturas_chicas';
    const L = parser.textureLoader, cargar = L.load;
    if (!L.isImageBitmapLoader) return; // navegador sin createImageBitmap: quedan como vienen
    L.load = (url, listo, progreso, error) => cargar.call(L, url, async (img) => {
      if (img.width <= 512) { listo(img); return; }
      let chica = null;
      try {
        chica = await createImageBitmap(img, { resizeWidth: img.width >> 1, resizeHeight: img.height >> 1, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        img.close();
      } catch { /* sin achicar */ }
      listo(chica || img);
    }, progreso, error);
  }
}

export async function loadAssets(onProgress, { mitad = false } = {}) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  if (mitad) loader.register((parser) => new TexturasChicas(parser));
  let done = 0;
  await cdnListo; // si se llega a jsDelivr, los modelos salen de ahí
  // si uno no llegó, se pide de nuevo al servidor del juego
  const traer = (name) => traerModelo(loader, `models/${name}.glb`);
  await Promise.all(FILES.map(async (name) => {
    try {
      const gltf = await traer(name);
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      ASSETS[name] = gltf.scene;
      ANIMS[name] = gltf.animations || [];
    } catch (e) {
      console.warn(`No se pudo cargar ${name}.glb, uso el modelo procedural`, e);
    }
    onProgress?.(++done / FILES.length);
  }));
  juntarArmas();
  juntarObjetos();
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
