// La gente del casino: carpinchos de chaleco que atienden las mesas y animales que pasean. Son piezas simples con la luz ya
// pintada; la cabeza y el brazo van aparte para que miren a quien se acerca y repartan.
import * as THREE from 'three';
import { movil } from './obra.js';

const OJO = '#15100c';
const CABEZA = {
  carpincho(o) {
    o.caja(0.3, 0.29, 0.34, 0, 0.12, -0.02, '#8a5a32', { redondo: 0.1, lados: 3 }).caja(0.25, 0.22, 0.3, 0, 0.07, 0.22, '#7a4d2a', { redondo: 0.09, lados: 3 }).caja(0.2, 0.09, 0.05, 0, 0.12, 0.355, '#4a2c18', { redondo: 0.02 });
    for (const s of [-1, 1]) { o.bola(0.05, s * 0.12, 0.27, -0.1, '#5e3a1f', { escala: [1, 1, 0.6] }).bola(0.026, s * 0.135, 0.18, 0.11, OJO).bola(0.03, s * 0.137, 0.2, 0.105, '#6d4424', { escala: [1, 0.55, 1] }).bola(0.016, s * 0.045, 0.13, 0.38, '#1c100a'); }
  },
  zorro(o) {
    o.bola(0.19, 0, 0.13, 0, '#d9702b', { escala: [1, 0.95, 0.95] }).geo(new THREE.ConeGeometry(0.1, 0.26, 10), 0, 0.08, 0.24, '#f6ead6', { rx: Math.PI / 2 }).bola(0.03, 0, 0.085, 0.37, OJO);
    for (const s of [-1, 1]) o.geo(new THREE.ConeGeometry(0.07, 0.18, 4), s * 0.11, 0.35, -0.02, '#b85a1f', { rz: -s * 0.2 }).bola(0.022, s * 0.09, 0.17, 0.165, OJO);
  },
  gato(o) {
    o.bola(0.2, 0, 0.13, 0, '#6b7079', { escala: [1.05, 0.92, 0.95] }).bola(0.08, 0, 0.07, 0.15, '#e9e4da', { escala: [1.2, 0.8, 0.8] }).bola(0.02, 0, 0.1, 0.22, '#d98a86');
    for (const s of [-1, 1]) o.geo(new THREE.ConeGeometry(0.07, 0.13, 4), s * 0.12, 0.32, 0, '#585d66', { rz: -s * 0.25 }).bola(0.034, s * 0.08, 0.17, 0.16, '#cfe06a').bola(0.016, s * 0.08, 0.17, 0.188, OJO);
  },
  pinguino(o) {
    o.bola(0.18, 0, 0.13, 0, '#20242e').bola(0.15, 0, 0.11, 0.05, '#f6f1e6', { escala: [1, 0.95, 0.95] }).geo(new THREE.ConeGeometry(0.05, 0.16, 8), 0, 0.1, 0.24, '#f0a22e', { rx: Math.PI / 2 });
    for (const s of [-1, 1]) o.bola(0.022, s * 0.07, 0.17, 0.175, OJO);
  },
  rana(o) {
    o.bola(0.2, 0, 0.1, 0, '#5a9a4a', { escala: [1.15, 0.75, 1] }).caja(0.24, 0.012, 0.02, 0, 0.055, 0.19, '#2f5a2a');
    for (const s of [-1, 1]) o.bola(0.068, s * 0.11, 0.24, 0.06, '#6bb058').bola(0.04, s * 0.11, 0.25, 0.1, '#fff8e2').bola(0.02, s * 0.11, 0.25, 0.132, OJO);
  },
  conejo(o) {
    o.bola(0.18, 0, 0.13, 0, '#efe6da').bola(0.02, 0, 0.12, 0.18, '#e08f94');
    for (const s of [-1, 1]) o.capsula(0.045, 0.24, s * 0.08, 0.42, -0.02, '#efe6da', { rz: -s * 0.14 }).capsula(0.022, 0.2, s * 0.083, 0.42, 0.022, '#eeb1b0', { rz: -s * 0.14 }).bola(0.024, s * 0.08, 0.17, 0.155, OJO);
  },
};
export const ESPECIES = Object.keys(CABEZA);

/** Un animal parado, de 1,6 m. Mira a +z. Devuelve { g, cabeza, brazos: [izq, der], altura }. */
export function animal({ especie = 'carpincho', chaleco = '#7a1a2b', camisa = '#f3ead6', pantalon = '#1d2026', piel = null, mono = '#101010', gorro = null } = {}) {
  const g = new THREE.Group(), mano = piel || { carpincho: '#7a4d2a', zorro: '#3a241a', gato: '#6b7079', pinguino: '#20242e', rana: '#5a9a4a', conejo: '#efe6da' }[especie];
  g.add(movil((o) => {
    for (const s of [-1, 1]) o.tubo(0.1, 0.085, 0.62, s * 0.115, 0.37, 0, pantalon).caja(0.14, 0.08, 0.27, s * 0.115, 0.04, 0.045, '#14100e', { mat: 'laca', redondo: 0.03 });
    o.capsula(0.225, 0.34, 0, 0.93, 0, camisa, { escala: [1, 1, 0.82], lados: 16 });
    o.geo(new THREE.CylinderGeometry(0.236, 0.243, 0.42, 20, 1, true, 0.42, Math.PI * 2 - 0.84), 0, 0.91, 0, chaleco, { escala: [1, 1, 0.84] });
    for (const y of [0.8, 0.9, 1.0]) o.bola(0.014, 0, y, 0.2, '#e3b554');
    for (const s of [-1, 1]) o.geo(new THREE.ConeGeometry(0.045, 0.09, 8), s * 0.045, 1.2, 0.185, mono, { rz: s * Math.PI / 2 });
  }));
  const cabeza = movil((o) => {
    CABEZA[especie](o);
    if (gorro) o.tubo(0.15, 0.15, 0.13, 0, 0.36, -0.03, gorro).tubo(0.23, 0.23, 0.02, 0, 0.295, -0.03, gorro);
  });
  cabeza.position.y = 1.27; cabeza.scale.setScalar(1.18); g.add(cabeza);
  const brazos = [-1, 1].map((s) => {
    const b = movil((o) => { o.capsula(0.068, 0.3, 0, -0.17, 0, camisa).capsula(0.056, 0.2, 0, -0.4, 0.09, camisa, { rx: -1.0 }).bola(0.072, 0, -0.47, 0.22, mano); });
    b.position.set(s * 0.29, 1.12, 0); b.rotation.set(-0.35, 0, s * 0.12); g.add(b);
    return b;
  });
  return { g, cabeza, brazos };
}
/** Un carpincho en cuatro patas (el de las carreras). patas: dos grupos que se mueven al revés. */
export function carpinchoAndando(color, n = 0, etiqueta = null) {
  const g = new THREE.Group();
  g.add(movil((o) => {
    o.capsula(0.25, 0.5, 0, 0.52, 0, '#8a5a32', { rx: Math.PI / 2, escala: [1, 1, 1.02], lados: 16 });
    if (color) o.geo(new THREE.CylinderGeometry(0.262, 0.262, 0.36, 20, 1, true, Math.PI * 0.42, Math.PI * 1.16), 0, 0.53, -0.03, color, { rx: Math.PI / 2, ry: 0 });
    o.en(0, 0.58, 0.44, 0, () => { o.en(0, 0, 0, 0, () => CABEZA.carpincho(o)); });
  }));
  const patas = [0, 1].map((k) => { const p = movil((o) => { for (const [x, z] of k ? [[-0.13, 0.27], [0.13, -0.27]] : [[0.13, 0.27], [-0.13, -0.27]]) o.tubo(0.06, 0.045, 0.34, x, -0.15, z, '#6d4424').bola(0.055, x, -0.31, z + 0.02, '#4a2c18', { escala: [1, 0.6, 1.3] }); }); p.position.y = 0.35; g.add(p); return p; });
  if (etiqueta) for (const s of [-1, 1]) { const e = etiqueta(); e.position.set(s * 0.268, 0.56, -0.03); e.rotation.y = s * Math.PI / 2; g.add(e); }
  return { g, patas };
}

/** Alguien del casino que anda por ahí: pasea entre puntos o se queda en su lugar, y mira a quien tiene cerca. */
export class Paseante {
  constructor(bicho, puntos, { vel = 0.9, quieto = false } = {}) { Object.assign(this, { b: bicho, puntos, vel, quieto, k: 0, para: Math.random() * 6, t: Math.random() * 9 }); const p = puntos[0]; bicho.g.position.set(p[0], 0, p[1]); bicho.g.rotation.y = p[2] ?? 0; this.base = p[2] ?? 0; }
  cuadro(dt, ojo) {
    const { g, cabeza, brazos } = this.b, dx = ojo.x - g.position.x, dz = ojo.z - g.position.z, d = Math.hypot(dx, dz);
    this.t += dt;
    let anda = false;
    if (this.quieto || this.puntos.length < 2) g.rotation.y += giro(this.base - g.rotation.y) * Math.min(1, dt * 4);
    else if (this.para > 0 || d < 1.1) this.para -= dt;
    else {
      const [x, z] = this.puntos[(this.k + 1) % this.puntos.length], ex = x - g.position.x, ez = z - g.position.z, l = Math.hypot(ex, ez);
      if (l < 0.1) { this.k = (this.k + 1) % this.puntos.length; this.para = Math.random() < 0.5 ? 2 + Math.random() * 5 : 0; } else { anda = true; g.position.x += ex / l * this.vel * dt; g.position.z += ez / l * this.vel * dt; g.rotation.y += giro(Math.atan2(ex, ez) - g.rotation.y) * Math.min(1, dt * 5); }
    }
    g.position.y = anda ? Math.abs(Math.sin(this.t * 7)) * 0.045 : Math.sin(this.t * 1.7) * 0.004;
    g.rotation.z = anda ? Math.sin(this.t * 7) * 0.035 : 0;
    if (anda) { brazos[0].rotation.x = Math.sin(this.t * 7) * 0.5; brazos[1].rotation.x = -Math.sin(this.t * 7) * 0.5; }
    const a = d < 6 ? giro(Math.atan2(dx, dz) - g.rotation.y) : 0;
    cabeza.rotation.y += ((Math.abs(a) < 1.5 ? Math.max(-1, Math.min(1, a)) : 0) - cabeza.rotation.y) * Math.min(1, dt * 5);
    cabeza.rotation.x = Math.sin(this.t * 0.9) * 0.03;
  }
}
export const giro = (a) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
