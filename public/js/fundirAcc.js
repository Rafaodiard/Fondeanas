// Funde los accesorios rígidos de un personaje (cabeza entera, sombrero, equipo, mochila) en UNA malla atada a los huesos del
// cuerpo: una llamada de dibujo en vez de una por color de cada pieza (un astronauta eran 22). Lo usa aspecto.js.
//
// Cada vértice trae todo lo que antes decía su material: `color` (el de la ranura por el pintado de COLOR_0), `_sup` =
// (rugosidad, metal, brillo propio / 4, efectos: 1 patrón + 2 brillo + 4 acabado) y su hueso (skinIndex, con peso 1).
import * as THREE from 'three';

const _v = new THREE.Vector3(), _col = new THREE.Color();
const suma = (c) => c.r + c.g + c.b, u16 = (x) => Math.round(Math.min(1, x) * 65535);

/**
 * partes: [{ obj, base, hueso }]. base: matriz que lleva de los ejes en que está colgado obj a los de la malla del cuerpo;
 * hueso: su número en el esqueleto. ef: { patron, brillo, acabado }, los efectos del material 'A' (aspecto.js).
 */
export function juntarPartes(partes, ef) {
  const L = [];
  for (const { obj, base, hueso } of partes) {
    obj.updateMatrixWorld(true);
    obj.traverse((o) => { if (o.isMesh) L.push({ g: o.geometry, mt: o.material, hueso, M: new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld) }); });
  }
  let nv = 0, ni = 0;
  for (const { g } of L) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), Q = new Int8Array(nv * 4), C = new Uint16Array(nv * 4), S = new Uint8Array(nv * 4), H = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4);
  const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), N = new THREE.Matrix3();
  const bits = (ef.patron ? 1 : 0) + (ef.brillo ? 2 : 0) + (ef.acabado ? 4 : 0);
  // un patrón, un acabado y algunos brillos tapan el color de la ranura: ahí el vértice lleva solo su pintado
  const tapa = !!(ef.patron || ef.acabado || ['holo', 'galaxia'].includes(ef.brillo?.tipo));
  let o = 0, k = 0;
  for (const { g, mt, hueso, M } of L) {
    const { position, normal, color } = g.attributes, idx = g.index, n = position.count, da = M.determinant() < 0, efectos = mt.name === 'A' ? bits : 0;
    N.getNormalMatrix(M);
    const luz = mt.emissive && suma(mt.emissive) > 0 ? (suma(mt.emissive) * mt.emissiveIntensity) / Math.max(1e-3, suma(mt.color)) : 0;
    for (let i = 0; i < n; i++) {
      const j = (o + i) * 4;
      _v.fromBufferAttribute(position, i).applyMatrix4(M).toArray(P, (o + i) * 3);
      _v.fromBufferAttribute(normal, i).applyMatrix3(N).normalize();
      Q[j] = Math.round(_v.x * 127); Q[j + 1] = Math.round(_v.y * 127); Q[j + 2] = Math.round(_v.z * 127);
      if (efectos && tapa) _col.setRGB(1, 1, 1); else _col.copy(mt.color);
      if (color && mt.vertexColors) { _col.r *= color.getX(i); _col.g *= color.getY(i); _col.b *= color.getZ(i); }
      C[j] = u16(_col.r); C[j + 1] = u16(_col.g); C[j + 2] = u16(_col.b); C[j + 3] = 65535;
      S[j] = mt.roughness * 255; S[j + 1] = mt.metalness * 255; S[j + 2] = Math.min(255, luz * 63.75); S[j + 3] = efectos;
      H[j] = hueso; W[j] = 255;
    }
    const c = idx ? idx.count : n;
    for (let i = 0; i < c; i++) { const q = da ? i - (i % 3) + [0, 2, 1][i % 3] : i; I[k++] = o + (idx ? idx.getX(q) : q); }   // espejada: los triángulos van al revés
    o += n;
  }
  const g = new THREE.BufferGeometry(), pone = (n, a, t, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, t, norm));
  pone('position', P, 3); pone('normal', Q, 4, true); pone('color', C, 4, true); pone('_sup', S, 4, true); pone('skinIndex', H, 4); pone('skinWeight', W, 4, true);
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
