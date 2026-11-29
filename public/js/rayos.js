// Rayos rápidos (three-mesh-bvh): los disparos, el pico y el brazo de la cámara tiran rayos contra las mallas de
// choque del mapa (trozos de 160 m con miles de triángulos), los árboles y las rocas. Three.js, sin ayuda, prueba
// todos los triángulos de cada malla cuya esfera toca la recta del rayo (aunque esté a 300 m y el rayo mida 10).
// Con un árbol de cajas (BVH) por geometría solo se prueban los triángulos cerca del rayo y se respeta near/far.
// El resultado es el mismo (mismos impactos, mismas distancias, mismo faceIndex: `indirect` no reordena los
// triángulos, así triPz sigue sirviendo para saber de qué pieza es cada uno).
import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast; // sin boundsTree hace lo de siempre

// Arma el BVH de las geometrías de estas mallas (una vez por geometría). Devuelve cuántas armó.
export function acelerar(mallas) {
  let n = 0;
  for (const m of mallas) {
    const g = m.geometry;
    if (!g || g.boundsTree || !g.attributes.position) continue;
    g.computeBoundsTree({ indirect: true, maxLeafSize: 8 });
    n++;
  }
  return n;
}

// La geometría cambió (se aplastaron los triángulos de una pieza rota): reacomodar las cajas.
export function reacomodar(geo) { geo.boundsTree?.refit(); }
