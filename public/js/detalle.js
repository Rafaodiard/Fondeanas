// Detalle según la distancia (LOD) para los modelos de Blender: loot del piso, cofres, autos, personajes y el bus.
//
// Los modelos tienen mucho detalle (un rifle del piso son 22 mil triángulos, un cofre 23 mil, un personaje 50 mil) y
// eso se dibuja dos veces por cuadro (pantalla y sombra) aunque esté a 80 m y ocupe 15 píxeles. Al cargar, cada malla
// se simplifica con meshoptimizer en varios niveles que comparten los mismos vértices (solo cambia la lista de
// triángulos, no hay más memoria de vértices) y se guarda cuánto se aparta cada nivel del original.
// En cada cuadro, cada malla usa el nivel más simple cuyo error, visto desde la cámara, mide menos de UMBRAL_PX
// píxeles en pantalla: el aspecto no cambia (el error queda por debajo de un píxel), solo se dibujan menos triángulos.
// La cuenta usa el alto real de la imagen y el campo de visión, así que con la mira del francotirador (zoom) los
// objetos lejanos vuelven a tener todo su detalle.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/meshopt_simplifier.js';
import { derivacion } from './derivadas.js';

export const DETALLE = {
  UMBRAL_PX: 0.5,                         // error máximo en pantalla (en píxeles) que se acepta
  ERRORES: [0.004, 0.01, 0.025, 0.06],    // errores pedidos al simplificar (relativos al tamaño de la malla)
  MIN_TRIS: 300,                          // mallas más chicas no se simplifican
  GANANCIA: 0.8,                          // un nivel tiene que tener menos del 80 % de los triángulos del anterior
  REVISAR: 45,                            // cada cuántos cuadros se vuelve a mirar qué mallas tiene un objeto
  activo: true,                           // false: todo con el detalle completo (para comparar en las pruebas)
};

let listo = false;
export const preparado = MeshoptSimplifier.ready.then(() => { listo = true; }).catch((e) => console.warn('Sin LOD (meshoptimizer no cargó)', e));

const niveles = new WeakMap(); // geometría original -> [{ geo, err (relativo), tris }] (vacío = no se simplifica)
const original = new WeakMap(); // geometría simplificada -> geometría original

function conIndices(geo, J, nombre) {
  const g = new THREE.BufferGeometry();
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); // mismos vértices (mismo búfer en la GPU)
  g.setIndex(new THREE.BufferAttribute(J, 1));
  if (geo.groups[0]) g.addGroup(0, J.length, geo.groups[0].materialIndex);
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  if (!geo.boundingBox) geo.computeBoundingBox();
  g.boundingSphere = geo.boundingSphere.clone();
  g.boundingBox = geo.boundingBox.clone();
  g.name = nombre;
  g.userData = geo.userData;
  original.set(g, geo);
  return g;
}

// Posiciones como Float32 (los GLB vienen cuantizados con meshopt: enteros normalizados).
function posiciones(attr) {
  const n = attr.count, P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { P[i * 3] = attr.getX(i); P[i * 3 + 1] = attr.getY(i); P[i * 3 + 2] = attr.getZ(i); }
  return P;
}

export function nivelesDe(geo) {
  let L = niveles.get(geo);
  if (L) return L;
  L = [];
  if (!listo) return L; // todavía no cargó el simplificador: se vuelve a intentar después
  const der = derivacion(geo);
  if (der) {
    let antes = geo.index.count / 3;
    for (const n of nivelesDe(der.base)) {
      const J = der.filtrar(n.geo.index.array), t = J.length / 3;
      if (t === 0 || t > antes * 0.9) continue;
      L.push({ geo: conIndices(geo, J, `${geo.name || 'malla'}_lod${L.length + 1}`), err: n.err, tris: t });
      antes = t;
    }
    niveles.set(geo, L);
    return L;
  }
  niveles.set(geo, L);
  const idx = geo.index, pos = geo.attributes.position;
  if (!idx || !pos || geo.groups.length > 1 || Object.keys(geo.morphAttributes).length) return L;
  const tris = idx.count / 3;
  if (tris < DETALLE.MIN_TRIS) return L;
  const P = posiciones(pos);
  const I = new Uint32Array(idx.count);
  for (let i = 0; i < idx.count; i++) I[i] = idx.getX(i);
  const uv = geo.attributes._pieza && geo.attributes.uv; let UV = null;
  if (uv) { UV = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { UV[i * 2] = uv.getX(i); UV[i * 2 + 1] = uv.getY(i); } }
  let antes = tris;
  for (const pedido of DETALLE.ERRORES) {
    // 'Prune' saca piezas sueltas más chicas que el error (tornillos, remaches que a esa distancia no se ven)
    // El cuerpo del héroe y su ropa son casi todo costura (correas, hebillas, ribetes): se deja juntar vértices aunque ahí se
    // corte la UV ('Permissive'), midiendo cuánto se corre la textura para que no se mezclen colores.
    const [J, err] = UV ? MeshoptSimplifier.simplifyWithAttributes(I, P, 3, UV, 2, [0.6, 0.6], null, 0, pedido, ['Prune', 'Permissive'])
      : MeshoptSimplifier.simplify(I, P, 3, 0, pedido, ['Prune']);
    const t = J.length / 3;
    if (t === 0 || t > antes * DETALLE.GANANCIA) continue;
    const g = conIndices(geo, pos.count > 65535 ? J : Uint16Array.from(J), `${geo.name || 'malla'}_lod${L.length + 1}`);
    L.push({ geo: g, err: Math.max(err, 1e-5), tris: t });
    antes = t;
  }
  return L;
}

// Mallas de un objeto que tienen niveles (se guarda en el objeto y se vuelve a revisar cada tanto: skins, armas en mano).
function mallasDe(raiz, cuadro) {
  const u = raiz.userData;
  if (u.lodMallas && cuadro - u.lodCuadro < DETALLE.REVISAR) return u.lodMallas;
  const out = [];
  raiz.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    const g0 = original.get(o.geometry) || o.geometry;
    const L = nivelesDe(g0);
    if (L.length) out.push({ m: o, g0, L, r: 0 });
  });
  u.lodMallas = out;
  // repartir las revisiones entre cuadros
  u.lodCuadro = cuadro - Math.floor(Math.random() * DETALLE.REVISAR);
  return out;
}

const _c = new THREE.Vector3(), _s = new THREE.Vector3();
let cuadro = 0;
export const estadisticas = { mallas: 0, simplificadas: 0, trisAntes: 0, trisAhora: 0 };

// raices: objetos a revisar (cofres, loot, personajes, autos). Llamar después de mover todo y antes de dibujar.
export function actualizarDetalle(camera, renderer, raices) {
  if (!listo) return;
  if (!DETALLE.activo) { sinDetalle(raices); return; }
  cuadro++;
  const alto = renderer.getDrawingBufferSize(_s).y;
  // píxeles por metro a 1 m de distancia
  const K = (alto / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (camera.zoom || 1);
  const cam = camera.position;
  const e = estadisticas;
  e.mallas = e.simplificadas = e.trisAntes = e.trisAhora = 0;
  for (const raiz of raices) {
    if (!raiz || !raiz.visible || !raiz.parent) continue;
    const lista = mallasDe(raiz, cuadro);
    for (const x of lista) {
      const m = x.m;
      // si otro código le cambió la geometría (skins), esa pasa a ser la original
      const g = m.geometry;
      if (g !== x.g0 && original.get(g) !== x.g0) { raiz.userData.lodMallas = null; break; }
      // radio en el mundo (la esfera de una malla con huesos se calcula ya posada)
      if (!x.r) {
        if (m.isSkinnedMesh) { if (!m.boundingSphere) m.computeBoundingSphere(); x.r = m.boundingSphere.radius; } else x.r = x.g0.boundingSphere?.radius || (x.g0.computeBoundingSphere(), x.g0.boundingSphere.radius);
      }
      const esc = m.matrixWorld.getMaxScaleOnAxis();
      const radio = x.r * esc;
      _c.copy((m.isSkinnedMesh ? m.boundingSphere : x.g0.boundingSphere).center).applyMatrix4(m.matrixWorld);
      const d = Math.max(0.05, _c.distanceTo(cam) - radio);
      // error de cada nivel en metros: relativo × tamaño (2 radios es más que el tamaño, así que se queda corto)
      const tope = DETALLE.UMBRAL_PX * d / K / (2 * radio);
      let elegido = x.g0;
      for (let i = x.L.length - 1; i >= 0; i--) if (x.L[i].err <= tope) { elegido = x.L[i].geo; break; }
      if (m.geometry !== elegido) m.geometry = elegido;
      e.mallas++;
      const t0 = x.g0.index.count / 3;
      e.trisAntes += t0;
      e.trisAhora += elegido === x.g0 ? t0 : elegido.index.count / 3;
      if (elegido !== x.g0) e.simplificadas++;
    }
  }
}

// Al terminar (pruebas): todas las mallas vuelven al original.
export function sinDetalle(raices) {
  for (const raiz of raices) for (const x of raiz?.userData.lodMallas || []) x.m.geometry = x.g0;
}

// Prepara los niveles de las mallas de estos objetos de a poco (ms por tanda), mientras se está en el menú, para no
// hacerlo en los primeros cuadros de la partida. Lo que no llegó a prepararse se calcula cuando aparece.
export function precalcularDeAPoco(objs, ms = 8) {
  return preparado.then(() => new Promise((fin) => {
    const geos = [];
    for (const o of objs) o?.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) geos.push(m.geometry); });
    let i = 0;
    const paso = () => {
      const t0 = performance.now();
      while (i < geos.length && performance.now() - t0 < ms) nivelesDe(geos[i++]);
      if (i < geos.length) setTimeout(paso, 0); else fin(geos.length);
    };
    paso();
  }));
}
