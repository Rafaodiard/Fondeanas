// Un kart con su piloto en 3D. Todo (chasis, ruedas, volante, cabeza, brazos y cola) es una sola malla con un hueso rígido
// por parte: se dibuja de una vez y se mueve cambiando 10 matrices.
import * as THREE from 'three';
import { ANCLAJES } from './anclajes.js';
import { aliviar, cargar, material, unir } from './modelos.js';

// de los ejes de Blender (modelos_pilotos.py) a los del juego
const CUELLO = [0, 0.98, -0.30], HOMBRO = [0.215, 0.86, -0.30], MANO = [0.155, 0.845, 0.215], COLA = [0, 0.42, -0.56];
const EJE_VOLANTE = new THREE.Vector3(0, Math.cos(62 * Math.PI / 180), -Math.sin(62 * Math.PI / 180)).normalize();
const H = { CHASIS: 0, R0: 1, VOLANTE: 5, CABEZA: 6, BRAZO_I: 7, BRAZO_D: 8, COLA: 9 };
const armadas = new Map();
let piezasK = null, piezasP = null;

export async function prepararKarts() { [piezasK, piezasP] = await Promise.all([cargar('karts'), cargar('pilotos')]); }

const mt = (x, y, z, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), typeof s === 'number' ? new THREE.Vector3(s, s, s) : s);
function geometria(piloto, kart) {
  const clave = `${piloto}|${kart}`;
  if (armadas.has(clave)) return armadas.get(clave);
  const A = ANCLAJES[kart], partes = [{ g: piezasK[kart], hueso: 0 }, { g: piezasP[`${piloto}_cuerpo`], hueso: 0 }];
  // las ruedas y lo que gira van con su origen en cero: el hueso las pone en su lugar
  A.ruedas.forEach(([, , , r, a], i) => { for (const l of [1, -1]) partes.push({ g: piezasK.rueda, m: mt(0, 0, 0, new THREE.Vector3(a * l, r, r)), hueso: H.R0 + i * 2 + (l > 0 ? 0 : 1) }); });
  partes.push({ g: piezasK.volante, hueso: H.VOLANTE }, { g: piezasP[`${piloto}_cabeza`], hueso: H.CABEZA });
  partes.push({ g: piezasP[`${piloto}_brazo`], hueso: H.BRAZO_I }, { g: piezasP[`${piloto}_brazo`], m: mt(0, 0, 0, new THREE.Vector3(-1, 1, 1)), hueso: H.BRAZO_D });
  partes.push({ g: piezasP[`${piloto}_cola`], hueso: H.COLA });
  const g = unir(partes, true);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 2.2);
  const l = [g, aliviar(g, 0.045), aliviar(g, 0.12)]; // entera, de media distancia y de lejos
  armadas.set(clave, l);
  return l;
}

const q0 = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), eu = new THREE.Euler();
export class Kart3D {
  constructor({ piloto = 'carpincho', kart = 'clasico', color = '#ff5a5f', simple = false } = {}) {
    this.raiz = new THREE.Group(); // posición y rumbo
    this.cuerpo = new THREE.Group(); this.raiz.add(this.cuerpo); // inclinaciones, saltitos y trompos
    this.mat = material(simple ? { tinte: color, simple } : { tinte: color, envMapIntensity: 0.9 });
    this.huesos = Array.from({ length: 10 }, () => new THREE.Bone());
    this.vueltaRueda = 0; this.t = Math.random() * 10; this.mira = 0; this.dirVis = 0; this.susto = 0; this.festejo = 0;
    this.vestir(piloto, kart, color);
  }
  vestir(piloto, kart, color) {
    if (color) { this.mat.userData.tinte.value.set(color); this.color = color; }
    if (piloto === this.piloto && kart === this.kart) return;
    this.piloto = piloto; this.kart = kart; this.A = ANCLAJES[kart];
    if (this.malla) { this.cuerpo.remove(this.malla); this.malla.skeleton.dispose(); }
    this.versiones = geometria(piloto, kart);
    const m = this.malla = new THREE.SkinnedMesh(this.versiones[0], this.mat);
    m.boundingSphere = m.geometry.boundingSphere;
    for (const h of this.huesos) m.add(h);
    // los modelos ya vienen en pose: la inversa de cada hueso es la identidad
    m.bind(new THREE.Skeleton(this.huesos, this.huesos.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    m.bindMode = THREE.AttachedBindMode;
    this.cuerpo.add(m);
    this.posar(0, {});
  }
  /** 0 = entero, 1 = de media distancia, 2 = de lejos: mismo esqueleto, menos triángulos. */
  detalle(n) { if (this.malla.geometry !== this.versiones[n]) this.malla.geometry = this.versiones[n]; }
  /** Punto del chasis (coordenadas del kart) en el mundo. */
  aMundo(p, o = new THREE.Vector3()) { return o.set(p[0], p[1], p[2]).applyMatrix4(this.cuerpo.matrixWorld); }

  /**
   * Mueve las partes. e = { v, dir (volante -1..1), derrape, aire, golpe, tipoGolpe, turbo, mira (a dónde mira la cabeza),
   * festejo, sentado (menú: respira y mira alrededor) }
   */
  posar(dt, e) {
    const h = this.huesos, A = this.A, k = Math.min(1, dt * 12);
    this.t += dt;
    this.dirVis += ((e.dir || 0) - this.dirVis) * k;
    this.mira += ((e.mira || 0) - this.mira) * Math.min(1, dt * 7);
    this.festejo += ((e.festejo ? 1 : 0) - this.festejo) * Math.min(1, dt * 8);
    const v = e.v || 0, vib = Math.min(1, Math.abs(v) / 20);
    this.vueltaRueda = (this.vueltaRueda + v * dt) % 100;
    for (let i = 0; i < 4; i++) {
      const [x, y, z, r] = A.ruedas[i >> 1], b = h[H.R0 + i];
      b.position.set(i % 2 ? -x : x, y + (e.aire ? -0.05 : Math.sin(this.t * 31 + i * 1.7) * 0.006 * vib), z);
      eu.set(this.vueltaRueda / r, i < 2 ? -this.dirVis * 0.42 : 0, 0, 'YXZ'); b.quaternion.setFromEuler(eu);
    }
    const giro = this.dirVis * 1.15; // vuelta del volante
    h[H.VOLANTE].position.fromArray(A.volante); h[H.VOLANTE].quaternion.setFromAxisAngle(EJE_VOLANTE, -giro);
    // cabeza: mira hacia donde dobla, se bambolea con el andar y se sacude con los golpes
    const c = h[H.CABEZA], s = e.sentado ? Math.sin(this.t * 1.7) * 0.02 : 0, trompo = e.golpe > 0 ? 1 : 0;
    c.position.set(CUELLO[0] - this.dirVis * 0.03, CUELLO[1] + Math.sin(this.t * 13) * 0.006 * vib + s * 0.4, CUELLO[2] + (e.turbo ? -0.03 : 0));
    eu.set((e.turbo ? -0.13 : 0) + s + trompo * Math.sin(this.t * 22) * 0.14 - this.festejo * 0.12, -this.dirVis * 0.34 + this.mira + (e.sentado ? Math.sin(this.t * 0.6) * 0.22 : 0), this.dirVis * 0.16 + trompo * Math.sin(this.t * 17) * 0.3 + (e.sentado ? Math.sin(this.t * 0.9) * 0.05 : 0) + this.festejo * Math.sin(this.t * 9) * 0.12, 'YXZ');
    c.quaternion.setFromEuler(eu);
    // brazos: cada mano sigue su lugar del volante
    for (const l of [1, -1]) {
      const b = h[l > 0 ? H.BRAZO_I : H.BRAZO_D];
      b.position.set(HOMBRO[0] * l, HOMBRO[1] + s * 0.2, HOMBRO[2]);
      va.set(MANO[0] * l, MANO[1], MANO[2]).sub(vb.fromArray(A.volante)).applyAxisAngle(EJE_VOLANTE, -giro).add(vb).sub(b.position);
      vb.set((MANO[0] - HOMBRO[0]) * l, MANO[1] - HOMBRO[1], MANO[2] - HOMBRO[2]);
      if (this.festejo > 0.01) { // brazo arriba, a los saltitos
        va.lerp(q0v.set(0.16 * l, 0.42 + Math.sin(this.t * 10 + l) * 0.05, 0.12), this.festejo);
      }
      const L = va.length() / vb.length();
      b.quaternion.setFromUnitVectors(vb.normalize(), va.normalize()); b.scale.setScalar(Math.max(0.8, Math.min(1.15, L)));
    }
    const co = h[H.COLA];
    co.position.fromArray(COLA); eu.set(Math.sin(this.t * 5) * 0.06 + vib * 0.12, this.dirVis * 0.5 + Math.sin(this.t * 3.1) * 0.16, 0); co.quaternion.setFromEuler(eu);
  }
  destello(r, g, b) { this.mat.userData.brillo.value.setRGB(r, g, b); }
  soltar() { this.malla.skeleton.dispose(); this.mat.dispose(); this.raiz.removeFromParent(); }
}
const q0v = new THREE.Vector3();
