// Las colas de zorro de La Cola del Zorro: una sola malla para todas, colgada de la cintura de cada corredor que tiene una.
// Se hamacan solas y se levantan al correr.
import * as THREE from 'three';

const LARGO = 1.25, ANILLOS = 14, LADOS = 10;
function forma() {
  const pos = [], col = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= ANILLOS; i++) {
    const k = i / ANILLOS, r = 0.02 + 0.25 * Math.sin(Math.min(1, k * 1.02) ** 0.72 * Math.PI) ** 0.85, y = 0.62 * k * k, z = LARGO * k * (1 - 0.18 * k);
    c.set(k > 0.68 ? '#fff6e5' : k > 0.6 ? '#ffb46b' : '#ff7a1a');
    for (let l = 0; l <= LADOS; l++) { const a = (l / LADOS) * Math.PI * 2, g = r * (1 + 0.1 * Math.cos(a * 5 + k * 9)); pos.push(Math.cos(a) * g, y + Math.sin(a) * g * 0.95, z); col.push(c.r, c.g, c.b); }
  }
  for (let i = 0; i < ANILLOS; i++) for (let l = 0; l < LADOS; l++) { const a = i * (LADOS + 1) + l, b = a + LADOS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function crearColas(escena) {
  const malla = new THREE.InstancedMesh(forma(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), 24);
  malla.frustumCulled = false; malla.count = 0; malla.visible = false; malla.castShadow = true; escena.add(malla);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  /** corredores: los que tienen cola (corredores.js), ya acomodados en este cuadro */
  return function poner(corredores, t) {
    let n = 0;
    for (const v of corredores) {
      if (!v.g.visible || n >= 24) continue;
      const corre = Math.min(1, v.vel / 7), a = v.id * 1.7;
      e.set(-0.35 + corre * 0.5 + Math.sin(t * 9 + a) * 0.08 * corre + (v.aire ? -0.3 : 0), Math.sin(t * (3 + corre * 6) + a) * (0.38 - corre * 0.12), 0);
      v.t.updateWorldMatrix(true, false);
      malla.setMatrixAt(n++, m.compose(p.set(0, 0.02 + v.c.position.y + 0.9, 0.13), q.setFromEuler(e), s).premultiply(v.t.matrixWorld));
    }
    malla.count = n; malla.visible = n > 0;
    if (n) malla.instanceMatrix.needsUpdate = true;
  };
}
