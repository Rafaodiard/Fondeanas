// Junta en pocas mallas los modelos hechos de muchos pedacitos (auto, bus, armas del piso).
//
// Un auto de Blender viene partido en unas 50 mallas, una por color de cada parte: son 50 llamadas de dibujo por auto
// (y otras tantas en la sombra), que es lo que más frena a una compu floja. Acá todo lo que tiene un color liso y no se
// mueve por separado pasa a ser UNA malla: el color, la rugosidad, el metal y el brillo de cada pedazo se guardan en los
// vértices y los lee un solo material. Lo que tiene textura se junta con lo demás de la misma textura.
// La forma y los colores son los mismos; las mallas juntas se arman una sola vez por modelo y las comparten sus copias.
import * as THREE from 'three';

// Papel de cada pedazo en el material compartido (cuarto número del atributo `sup`)
export const PAPEL = { FIJO: 0, TINTE: 1, FRENO: 2 };

/**
 * Material para mallas juntadas: color por vértice y `sup` = (rugosidad, metal, brillo propio, papel).
 * uniforms (en userData.u): uTinte = color de los pedazos TINTE (pintura del auto, rareza del arma),
 * uFreno = cuánto brillan las luces de freno, uQuemado = 1 deja todo tiznado y apagado.
 */
export function materialFundido({ tinte = '#ffffff', envMap = null, envMapIntensity = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMap, envMapIntensity });
  m.name = 'Fundido';
  const u = { uTinte: { value: new THREE.Color(tinte) }, uFreno: { value: 1 }, uQuemado: { value: 0 } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 sup;\nvarying vec4 vSup;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSup = sup;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSup;\nuniform vec3 uTinte;\nuniform float uFreno, uQuemado;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vSup.w > 0.5 && vSup.w < 1.5) diffuseColor.rgb = uTinte;
        vec3 brilloPropio = diffuseColor.rgb * vSup.z * (vSup.w > 1.5 ? uFreno : 1.0) * (1.0 - uQuemado);
        diffuseColor.rgb *= mix(1.0, 0.12, uQuemado);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vSup.x, 0.95, uQuemado);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vSup.y, 0.2, uQuemado);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += brilloPropio;');
  };
  m.customProgramCacheKey = () => 'fundido';
  return m;
}

const lum = (c) => c.r + c.g + c.b;

// Junta mallas sueltas en una geometría, en coordenadas de `raiz`. lisa: con color y `sup`; si no, con uv.
function juntar(mallas, raiz, lisa, papeles) {
  const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
  let nv = 0, ni = 0;
  for (const m of mallas) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const C = lisa && new Float32Array(nv * 3), S = lisa && new Float32Array(nv * 4), U = !lisa && new Float32Array(nv * 2);
  let o = 0, k = 0;
  for (const m of mallas) {
    const { position, normal, uv } = m.geometry.attributes, idx = m.geometry.index, n = position.count, mt = m.material;
    M.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(M);
    const da = M.determinant() < 0; // espejada: los triángulos van al revés
    const papel = papeles?.[mt.name] ?? PAPEL.FIJO, brillo = lisa ? (mt.emissive ? (lum(mt.emissive) * mt.emissiveIntensity) / Math.max(1e-3, lum(mt.color)) : 0) : 0;
    for (let i = 0; i < n; i++) {
      const j = o + i;
      v.fromBufferAttribute(position, i).applyMatrix4(M).toArray(P, j * 3);
      v.fromBufferAttribute(normal, i).applyMatrix3(N).normalize().toArray(Q, j * 3);
      if (lisa) { mt.color.toArray(C, j * 3); S[j * 4] = mt.roughness; S[j * 4 + 1] = mt.metalness; S[j * 4 + 2] = brillo; S[j * 4 + 3] = papel; }
      else if (uv) { U[j * 2] = uv.getX(i); U[j * 2 + 1] = uv.getY(i); }
    }
    const c = idx ? idx.count : n;
    for (let i = 0; i < c; i++) {
      const q = da ? i - (i % 3) + [0, 2, 1][i % 3] : i;
      I[k++] = o + (idx ? idx.getX(q) : q);
    }
    o += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
  if (lisa) { g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('sup', new THREE.BufferAttribute(S, 4)); }
  else g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

const armadas = new Map(); // clave -> [{ geo, lisa, material }]

/**
 * Cambia las mallas de `raiz` por las juntadas. clave: identifica el modelo (las copias comparten las geometrías).
 * aparte: nombres de material que quedan sueltos (vidrio, luces que titilan). papeles: { nombre de material: PAPEL }.
 * material: el de materialFundido() para lo liso. Devuelve las mallas nuevas.
 */
export function fundir(raiz, clave, { aparte = [], papeles = null, material }) {
  const mallas = [];
  raiz.updateWorldMatrix(true, true);
  raiz.traverseVisible((o) => { if (o.isMesh && !o.isSkinnedMesh && !aparte.includes(o.material.name)) mallas.push(o); });
  let L = armadas.get(clave);
  if (!L) {
    const lisas = [], conTex = new Map();
    for (const m of mallas) {
      const mt = m.material;
      if (mt.map || mt.normalMap || mt.transparent) { if (!conTex.has(mt)) conTex.set(mt, []); conTex.get(mt).push(m); } else lisas.push(m);
    }
    L = [];
    if (lisas.length) L.push({ geo: juntar(lisas, raiz, true, papeles), lisa: true });
    for (const [mt, l] of conTex) L.push({ geo: juntar(l, raiz, false), material: mt });
    L.forEach((x, i) => { x.geo.name = `${clave}_${i}`; });
    armadas.set(clave, L);
  }
  for (const m of mallas) m.removeFromParent();
  return L.map((x) => {
    const m = new THREE.Mesh(x.geo, x.lisa ? material : x.material);
    m.castShadow = m.receiveShadow = true;
    raiz.add(m);
    return m;
  });
}
