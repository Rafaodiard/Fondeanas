// Reflejos del ambiente para los karts: un cielo chiquito armado por código (sin archivos).
import * as THREE from 'three';

/** Textura de entorno a partir de tres colores (arriba, horizonte, piso) y un sol. */
export function entorno(renderer, { arriba = '#5aa9ee', horizonte = '#fff4dc', piso = '#8c7a62', sol = '#fff6df', fuerza = 14 } = {}) {
  const e = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), p = g.attributes.position, c = new Float32Array(p.count * 3);
  const A = new THREE.Color(arriba), H = new THREE.Color(horizonte), P = new THREE.Color(piso), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; t.copy(H); if (y > 0) t.lerp(A, Math.min(1, y * 1.8)); else t.lerp(P, Math.min(1, -y * 6)); t.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  e.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const luz = (x, y, z, s, col, f) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(f) })); m.position.set(x, y, z); e.add(m); };
  luz(4, 6, 4, 1.1, sol, fuerza); luz(-6, 4, -3, 1.6, '#ffffff', 2.2);
  const gen = new THREE.PMREMGenerator(renderer), rt = gen.fromScene(e, 0.03);
  gen.dispose(); g.dispose();
  return rt.texture;
}
