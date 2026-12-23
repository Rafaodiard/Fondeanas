// Árboles, arbustos, cactus y rocas de la isla: modelos propios hechos por código (sin archivos que bajar) y cómo se
// dibujan. Lo usa world.js al armar la escena, solo en el cliente.
//
// - Especies: roble, pino, álamo, ceibo, jacarandá, lapacho, abedul, sauce y palmera. La especie de cada árbol sale del
//   lugar donde está (especieDe): no cambia nada de lo que comparten el servidor y los clientes.
// - Cada especie tiene dos detalles. Los árboles cerca de la cámara se dibujan con el modelo completo y el resto con el
//   simple, en mallas instanciadas por zona (Bosque.actualizar reparte cuando la cámara se movió unos metros).
// - Para disparos y pico hay una malla de choque aparte, simple e invisible.
// - Las hojas se hamacan con el viento en el shader: menos de 10 cm y nada abajo de los 2 m.
import * as THREE from 'three';
import { RELOJ } from './ambiente.js';

function azar(s) {
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const mezcla = (a, b, t) => a + (b - a) * t;
const lim = (v) => Math.min(1, Math.max(0, v));

// ---------- Armador de geometría ----------
// Vértices sueltos: posición, normal, color y flexión (cuánto lo mueve el viento, 0 a 1; -1 = tronco: no se mueve ni
// toma el color de la instancia).
class Molde {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; }
  v(p, n, c, f = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.f.push(f); }
  tri(a, b, c, col, f = 0, nor = null) {
    let n = nor;
    if (!n) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = uni([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); }
    this.v(a, n, col, f); this.v(b, n, col, f); this.v(c, n, col, f);
  }
  // Con índice: los vértices repetidos se mandan una sola vez (en una compu sin placa, cada vértice cuesta).
  geo() {
    const P = [], N = [], C = [], F = [], ind = [], vistos = new Map(), r = (v) => Math.round(v * 1000);
    for (let i = 0; i < this.f.length; i++) {
      const p = this.p.slice(i * 3, i * 3 + 3), n = this.n.slice(i * 3, i * 3 + 3), c = this.c.slice(i * 3, i * 3 + 3), k = `${p.map(r)},${n.map(r)},${c.map(r)},${r(this.f[i])}`;
      if (!vistos.has(k)) { vistos.set(k, F.length); P.push(...p); N.push(...n); C.push(...c); F.push(this.f[i]); }
      ind.push(vistos.get(k));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('flex', new THREE.Float32BufferAttribute(F, 1));
    g.setIndex(ind);
    g.computeBoundingSphere();
    return g;
  }
}
const uni = (v) => { const L = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / L, v[1] / L, v[2] / L]; };
const flexDe = (y) => lim((y - 2) / 5);
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const por = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Caño que sigue unos puntos [x, y, z, radio], con normales suaves.
function rama(M, pts, lados, col, { raiz = 0 } = {}) {
  const aros = pts.map(([x, y, z, r], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = uni([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const u = uni(Math.abs(d[1]) > 0.9 ? [d[1], -d[0], 0] : [-d[2], 0, d[0]]), w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    return Array.from({ length: lados }, (_, k) => {
      const t = (k / lados) * Math.PI * 2, n = [0, 1, 2].map((q) => u[q] * Math.cos(t) + w[q] * Math.sin(t));
      const rr = i === 0 && raiz ? r * (1 + raiz * (k % 2 ? 0.1 : 1)) : r;
      return { p: [x + n[0] * rr, y + n[1] * rr, z + n[2] * rr], n, k: k % 2 ? 0.86 : 1.06 };
    });
  });
  for (let i = 0; i < aros.length - 1; i++) for (let k = 0; k < lados; k++) {
    const a = aros[i][k], b = aros[i][(k + 1) % lados], c = aros[i + 1][(k + 1) % lados], d = aros[i + 1][k];
    // se mira para qué lado queda la cara y se la pone siempre hacia afuera
    const u = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], w = [d.p[0] - a.p[0], d.p[1] - a.p[1], d.p[2] - a.p[2]];
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const fuera = cr[0] * a.n[0] + cr[1] * a.n[1] + cr[2] * a.n[2] > 0;
    for (const q of fuera ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) M.v(q.p, q.n, por(col, q.k), 0);
  }
}

const icos = {};
function icosfera(det) {
  if (!icos[det]) { const g = new THREE.IcosahedronGeometry(1, det).attributes.position; icos[det] = Array.from({ length: g.count }, (_, i) => uni([g.getX(i), g.getY(i), g.getZ(i)])); }
  return icos[det];
}
// ruido suave por dirección, para que el bollo no sea una bola
const bulto = (d, s) => Math.sin(d[0] * 3.1 + s) * Math.sin(d[1] * 2.7 + s * 1.7) * Math.sin(d[2] * 3.3 + s * 2.3);

// Copa hecha de bollos [x, y, z, radio, aplastado]. Las normales salen mitad del bollo y mitad del centro de la copa: la
// copa entera se sombrea como un volumen. Encima van hojas sueltas que rompen el borde.
function copa(M, bollos, { det = 1, hojas = 0, tam = 0.5, simple = det === 0, semilla = 1, claro = 1.3, oscuro = 0.5, largo = 1.15 } = {}) {
  const rnd = azar(semilla), n = bollos.length;
  const c = [0, 1, 2].map((q) => bollos.reduce((s, b) => s + b[q], 0) / n);
  const y0 = Math.min(...bollos.map((b) => b[1] - b[3])), y1 = Math.max(...bollos.map((b) => b[1] + b[3]));
  const luz = (p, nor) => { const h = lim((p[1] - y0) / (y1 - y0)); return mezcla(oscuro, claro, lim(h * 0.62 + (nor[1] * 0.5 + 0.5) * 0.38)); };
  const punto = (b, i, d) => { const r = b[3] * (1 + 0.16 * bulto(d, i * 2.1 + semilla)); return [b[0] + d[0] * r, b[1] + d[1] * r * (b[4] || 0.86), b[2] + d[2] * r]; };
  const adentro = (p, i) => bollos.some((b, j) => j !== i && Math.hypot(p[0] - b[0], (p[1] - b[1]) / (b[4] || 0.86), p[2] - b[2]) < b[3] * 0.8);
  const dirs = icosfera(det);
  bollos.forEach((b, i) => {
    for (let t = 0; t < dirs.length; t += 3) {
      const ps = [0, 1, 2].map((k) => punto(b, i, dirs[t + k]));
      if (ps.every((p) => adentro(p, i))) continue; // escondido adentro de otro bollo
      ps.forEach((p, k) => { const nor = uni([0, 1, 2].map((q) => dirs[t + k][q] * 0.6 + uni([p[0] - c[0], p[1] - c[1], p[2] - c[2]])[q] * 0.5)); M.v(p, nor, [1, 1, 1].map((v) => v * luz(p, nor)), flexDe(p[1])); });
    }
  });
  for (let h = 0, vueltas = 0; h < hojas && vueltas < hojas * 6; vueltas++) {
    const i = Math.floor(rnd() * n), b = bollos[i], z = rnd() * 1.7 - 0.7, a = rnd() * 6.283, r = Math.sqrt(Math.max(0, 1 - z * z)), d = [Math.cos(a) * r, z, Math.sin(a) * r];
    const p = punto(b, i, d);
    if (adentro(p, i)) continue;
    h++;
    // hoja en punta de flecha, medio parada sobre la superficie
    const lado = uni([d[2] + (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.7, -d[0] + (rnd() - 0.5) * 0.8]), s = tam * (0.7 + rnd() * 0.6);
    const punta = uni([d[0] + (rnd() - 0.5) * 1.1, d[1] - 0.25 + (rnd() - 0.5) * 0.9, d[2] + (rnd() - 0.5) * 1.1]);
    const nor = uni([d[0] * 0.6 + (p[0] - c[0]) * 0.12, d[1] * 0.6 + 0.35, d[2] * 0.6 + (p[2] - c[2]) * 0.12]);
    const base = [0, 1, 2].map((q) => p[q] - d[q] * s * 0.35), f = flexDe(p[1]), k = luz(p, nor) * (0.92 + rnd() * 0.3), col = [k, k, k];
    const A = [0, 1, 2].map((q) => base[q] + lado[q] * s * 0.5), B = [0, 1, 2].map((q) => base[q] - lado[q] * s * 0.5), C = [0, 1, 2].map((q) => base[q] + punta[q] * s * largo);
    const D = [0, 1, 2].map((q) => base[q] + punta[q] * s * largo * 0.42), E = (P) => [0, 1, 2].map((q) => D[q] + (P[q] - base[q]) * 1.15);
    // rombo: se ensancha en el medio y termina en punta
    M.tri(base, E(A), C, col, f, nor); M.tri(base, C, E(B), simple ? col : por(col, 0.93), f, nor);
  }
}

// ---------- Especies ----------
const CORTEZA = rgb('#8a5f3f'), CORTEZA_GRIS = rgb('#8d8177'), CORTEZA_PINO = rgb('#7a4a33'), BLANCO = rgb('#ece6da');
const anillo = (n, r, y, R, giro = 0, sube = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + giro; return [Math.cos(a) * r, y + (i % 2 ? sube : -sube), Math.sin(a) * r, R]; });

function pisos(M, { capas, puntas, y0, alto, radio, semilla, caida = 0.42 }) {
  const rnd = azar(semilla);
  for (let c = 0; c < capas; c++) {
    const t = c / (capas - 1 || 1), y = y0 + (alto - y0) * (t * 0.8), r = radio * (1 - t * 0.78), h = (alto - y0) / capas * 1.75, giro = rnd() * 6.283, cima = [0, y + h, 0];
    const borde = [];
    for (let i = 0; i < puntas * 2; i++) {
      const a = giro + (i / (puntas * 2)) * 6.283, fuera = i % 2 === 0, rr = r * (fuera ? 1 + rnd() * 0.12 : 0.7);
      borde.push([Math.cos(a) * rr, y - (fuera ? r * caida * (0.75 + rnd() * 0.4) : 0.05), Math.sin(a) * rr]);
    }
    const luzA = mezcla(1.0, 1.2, t), luzB = mezcla(0.62, 0.86, t);
    for (let i = 0; i < borde.length; i++) {
      const a = borde[i], b = borde[(i + 1) % borde.length], hondo = [0, y + h * 0.12, 0];
      const na = uni([a[0], r * 0.75, a[2]]), nb = uni([b[0], r * 0.75, b[2]]);
      M.v(cima, [0, 1, 0], por([1, 1, 1], luzA), flexDe(cima[1]));
      M.v(b, nb, por([1, 1, 1], i % 2 ? luzB * 1.32 : luzB), flexDe(b[1])); M.v(a, na, por([1, 1, 1], i % 2 ? luzB : luzB * 1.32), flexDe(a[1]));
      M.tri(hondo, a, b, por([1, 1, 1], 0.42), flexDe(y), uni([a[0], -r * 1.2, a[2]])); // panza
    }
  }
}

// Cada especie: { tronco(M, lejos), hojas(M, lejos), colores }. Tronco de 0,25-0,42 m de radio y copa desde los 2,5 m,
// como el choque del juego (world.js: radio 0,45·s, alto 7·s).
export const ESPECIES = {
  roble: {
    colores: ['#6fb53c', '#5da53a', '#83bd45'],
    tronco(M, lejos) {
      rama(M, [[0, -0.4, 0, 0.44], [0.02, 0.5, 0, 0.33], [0.1, 1.9, 0.04, 0.28], [0, 3.6, 0, 0.24]], lejos ? 5 : 9, CORTEZA, { raiz: 0.55 });
      if (!lejos) for (const [a, L] of [[0.4, 1.7], [2.6, 1.9], [4.5, 1.6]]) rama(M, [[0.05, 2.3, 0, 0.17], [Math.cos(a) * L * 0.55, 3.1, Math.sin(a) * L * 0.55, 0.13], [Math.cos(a) * L, 4.1, Math.sin(a) * L, 0.07]], 5, CORTEZA);
    },
    hojas(M, lejos) { copa(M, [[0, 5.9, 0, 1.75], ...anillo(5, 1.55, 4.5, 1.35, 0.3, 0.22)], { det: lejos ? 0 : 2, hojas: lejos ? 14 : 190, tam: lejos ? 1 : 0.42, semilla: 3 }); },
  },
  ceibo: {
    colores: ['#d8452f', '#e2572e', '#c93a35'],
    tronco(M, lejos) { rama(M, [[0, -0.4, 0, 0.42], [-0.12, 1.1, 0.06, 0.32], [0.16, 2.3, 0, 0.27], [0, 3.9, 0, 0.2]], lejos ? 5 : 8, CORTEZA_GRIS, { raiz: 0.5 }); },
    hojas(M, lejos) { copa(M, [[0.2, 5.7, 0, 1.45], [-1.35, 4.5, 0.4, 1.3], [1.4, 4.7, 0.5, 1.25], [0.1, 4.6, -1.4, 1.3], [0, 4.2, 1.4, 1.0]], { det: lejos ? 0 : 2, hojas: lejos ? 14 : 170, tam: lejos ? 0.9 : 0.46, semilla: 11, oscuro: 0.5 }); },
  },
  jacaranda: { // copa ancha y chata, violeta
    colores: ['#9a79dc', '#8b6bd2', '#ab8ae4'],
    tronco(M, lejos) {
      rama(M, [[0, -0.4, 0, 0.4], [0.08, 1.2, 0, 0.3], [0, 2.6, 0.05, 0.25]], lejos ? 5 : 8, CORTEZA, { raiz: 0.45 });
      for (const a of lejos ? [0.5, 3.4] : [0.5, 1.9, 3.4, 5.0]) rama(M, [[0, 2.3, 0, 0.19], [Math.cos(a) * 0.8, 3.4, Math.sin(a) * 0.8, 0.13], [Math.cos(a) * 1.7, 4.4, Math.sin(a) * 1.7, 0.07]], lejos ? 3 : 5, CORTEZA);
    },
    hojas(M, lejos) { copa(M, [[0, 5.5, 0, 1.6, 0.62], ...anillo(6, 1.75, 4.8, 1.15, 0.2, 0.16).map((b) => [...b, 0.66])], { det: lejos ? 0 : 2, hojas: lejos ? 14 : 180, tam: lejos ? 0.9 : 0.4, semilla: 21, oscuro: 0.6 }); },
  },
  lapacho: { // rosado
    colores: ['#ee7fb0', '#e56aa2', '#f596c0'],
    tronco(M, lejos) { rama(M, [[0, -0.4, 0, 0.38], [0, 1.4, 0, 0.27], [0.05, 3.9, 0, 0.2]], lejos ? 5 : 8, CORTEZA_GRIS, { raiz: 0.4 }); },
    hojas(M, lejos) { copa(M, [[0, 6.3, 0, 1.3], [0.9, 5.2, 0.3, 1.25], [-0.85, 5.1, 0.45, 1.25], [0, 5.0, -0.95, 1.25], [0.1, 4.2, 0.6, 1.15]], { det: lejos ? 0 : 2, hojas: lejos ? 14 : 170, tam: lejos ? 0.9 : 0.42, semilla: 31, oscuro: 0.62 }); },
  },
  abedul: {
    colores: ['#a9cc4e', '#c3cf49', '#93c04a'],
    tronco(M, lejos) {
      rama(M, [[0, -0.4, 0, 0.27], [0.05, 1.5, 0, 0.22], [-0.05, 3.4, 0, 0.17], [0, 5.4, 0, 0.09]], lejos ? 5 : 8, BLANCO, { raiz: 0.3 });
      if (!lejos) for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.5 + i * 0.36, r = 0.255 - i * 0.012, A = (d) => [Math.cos(a + d) * r, Math.sin(a + d) * r]; const [x0, z0] = A(-0.5), [x1, z1] = A(0.5), n = [Math.cos(a), 0, Math.sin(a)]; M.tri([x0, y, z0], [x0, y + 0.1, z0], [x1, y + 0.05, z1], rgb('#4a443f'), 0, n); }
    },
    hojas(M, lejos) { copa(M, [[0, 6.5, 0, 0.95, 1.1], [0.5, 5.4, 0.25, 1.05, 1.0], [-0.5, 5.2, -0.2, 1.05, 1.0], [0.05, 4.2, 0.45, 1.0, 0.95], [0.1, 4.1, -0.55, 0.95, 0.95]], { det: lejos ? 0 : 2, hojas: lejos ? 14 : 170, tam: lejos ? 0.8 : 0.36, semilla: 41 }); },
  },
  sauce: { // ramas que caen: ciénaga y orillas
    colores: ['#8fae4a', '#7fa247', '#9db653'],
    tronco(M, lejos) { rama(M, [[0, -0.5, 0, 0.5], [0.15, 1.0, 0, 0.36], [-0.1, 2.4, 0.1, 0.3], [0, 4.2, 0, 0.2]], lejos ? 5 : 9, CORTEZA_GRIS, { raiz: 0.8 }); },
    hojas(M, lejos) {
      copa(M, [[0, 5.4, 0, 1.55, 0.7], ...anillo(5, 1.3, 4.8, 1.05, 0, 0.12).map((b) => [...b, 0.75])], { det: lejos ? 0 : 1, hojas: lejos ? 8 : 60, tam: lejos ? 0.9 : 0.45, semilla: 51 });
      const rnd = azar(52), N = lejos ? 14 : 46;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * 6.283 + rnd() * 0.2, r = 1.5 + rnd() * 0.95, y = 4.75 + rnd() * 0.5, L = 1.5 + rnd() * 1.3, an = lejos ? 0.42 : 0.17, n = uni([Math.cos(a), 0.35, Math.sin(a)]);
        const p = (dr, dy, s) => [Math.cos(a) * (r + dr) - Math.sin(a) * s, y + dy, Math.sin(a) * (r + dr) + Math.cos(a) * s];
        const c1 = por([1, 1, 1], 1.05), c2 = por([1, 1, 1], 0.8);
        M.tri(p(0, 0, an), p(0.28, -L * 0.55, -an), p(0, 0, -an), c1, 0.7, n); M.tri(p(0, 0, an), p(0.28, -L * 0.55, an), p(0.28, -L * 0.55, -an), c1, 0.8, n);
        M.tri(p(0.28, -L * 0.55, an), p(0.2, -L, 0), p(0.28, -L * 0.55, -an), c2, 1, n);
      }
    },
  },
  pino: {
    colores: ['#2f8a56', '#2b7d55', '#3a9455'],
    tronco(M, lejos) { rama(M, [[0, -0.4, 0, 0.4], [0, 0.9, 0, 0.28], [0, 3.2, 0, 0.2]], lejos ? 5 : 8, CORTEZA_PINO, { raiz: 0.4 }); },
    hojas(M, lejos) { pisos(M, { capas: lejos ? 3 : 6, puntas: lejos ? 5 : 9, y0: 1.9, alto: 8.0, radio: 2.35, semilla: 61 }); },
  },
  alamo: { // world.js lo estira 1,9 a lo alto y lo afina a 0,62: acá va compensado
    colores: ['#7fae3f', '#92b844', '#6ea03e'],
    tronco(M, lejos) { rama(M, [[0, -0.2, 0, 0.42], [0, 0.6, 0, 0.34], [0, 2.4, 0, 0.24]], lejos ? 5 : 8, CORTEZA_GRIS, { raiz: 0.3 }); },
    hojas(M, lejos) { copa(M, [[0, 1.75, 0, 1.15, 0.55], [0.15, 2.7, 0.1, 1.45, 0.55], [-0.1, 3.7, 0, 1.4, 0.58], [0.05, 4.6, 0.05, 1.1, 0.6], [0, 5.3, 0, 0.7, 0.7]], { det: lejos ? 0 : 2, hojas: lejos ? 12 : 130, tam: lejos ? 0.8 : 0.42, semilla: 71, largo: 0.9 }); },
  },
  palmera: {
    colores: ['#5fb04a', '#6cb84c', '#54a34c'],
    tronco(M, lejos) {
      const N = lejos ? 3 : 8, p = [];
      for (let i = 0; i <= N; i++) { const t = i / N; p.push([Math.sin(t * 1.3) * 0.75 - 0.0, -0.4 + t * 6.1, t * t * 0.25, mezcla(0.34, 0.18, t) * (lejos ? 1 : i % 2 ? 1.0 : 1.16)]); }
      rama(M, p, lejos ? 5 : 8, rgb('#a98a62'), { raiz: 0.25 });
      if (!lejos) for (let i = 0; i < 4; i++) { const a = i * 1.7; rama(M, [[0.72 + Math.cos(a) * 0.2, 5.5, 0.24 + Math.sin(a) * 0.2, 0.05], [0.72 + Math.cos(a) * 0.24, 5.38, 0.24 + Math.sin(a) * 0.24, 0.16], [0.72 + Math.cos(a) * 0.25, 5.18, 0.24 + Math.sin(a) * 0.25, 0.04]], 5, rgb('#7b4f2c')); }
    },
    hojas(M, lejos) {
      const rnd = azar(81), N = lejos ? 7 : 11, T = lejos ? 2 : 6, o = [0.72, 5.65, 0.24];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * 6.283 + rnd() * 0.25, L = 2.5 + rnd() * 0.5, sube = 0.55 + rnd() * 0.5, u = [Math.cos(a), Math.sin(a)];
        const eje = (t) => [o[0] + u[0] * L * t, o[1] + sube * Math.sin(t * 2.2) * 1.1 - t * t * 2.1, o[2] + u[1] * L * t];
        for (let k = 0; k < T; k++) {
          const t0 = k / T, t1 = (k + 1) / T, A = eje(t0), B = eje(t1), w0 = Math.sin(Math.PI * Math.min(1, t0 * 0.85 + 0.12)) * 0.58, luz = mezcla(0.78, 1.16, t0);
          for (const s of [1, -1]) { // gajos a los dos lados, caídos desde el nervio
            const q = [mezcla(A[0], B[0], 0.75) - u[1] * w0 * s, mezcla(A[1], B[1], 0.75) - w0 * 0.5, mezcla(A[2], B[2], 0.75) + u[0] * w0 * s];
            const n = uni([u[0] * 0.25 - u[1] * s * 0.45, 1, u[1] * 0.25 + u[0] * s * 0.45]), col = por([1, 1, 1], luz * (s > 0 ? 1.06 : 0.92));
            if (s > 0) M.tri(A, q, B, col, 0.4 + t0 * 0.6, n); else M.tri(A, B, q, col, 0.4 + t0 * 0.6, n);
          }
        }
      }
    },
  },
};

// Arbustos: bollo bajo con hojas; `flor` agrega florcitas de color propio.
function arbusto(M, lejos, semilla, flor) {
  copa(M, [[0, 0.5, 0, 0.72, 0.8], [0.6, 0.36, 0.22, 0.52, 0.8], [-0.52, 0.38, 0.3, 0.55, 0.8], [0.02, 0.34, -0.55, 0.55, 0.8]], { det: lejos ? 0 : 1, hojas: lejos ? 8 : 150, tam: lejos ? 0.42 : 0.27, semilla, oscuro: 0.5 });
  if (!flor || lejos) return;
  const rnd = azar(semilla + 5), col = rgb(flor);
  for (let i = 0; i < 16; i++) {
    const a = rnd() * 6.283, z = 0.25 + rnd() * 0.7, r = Math.sqrt(1 - z * z), n = [Math.cos(a) * r, z, Math.sin(a) * r], c = [n[0] * 0.95, 0.42 + n[1] * 0.66, n[2] * 0.95], s = 0.09;
    const u = uni([n[2], 0, -n[0]]), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const p = (x, y) => [0, 1, 2].map((q) => c[q] + u[q] * x * s + w[q] * y * s);
    M.tri(p(-1, -0.6), p(1, -0.6), p(0, 1.1), col, 0, n); M.tri(p(-1, 0.6), p(0, -1.1), p(1, 0.6), col, 0, n);
  }
}

// Roca tallada: esfera cortada por planos (caras grandes y nítidas), clara arriba y oscura abajo.
export function geoRoca(variante, lejos) {
  const M = new Molde(), rnd = azar(900 + variante * 17), dirs = icosfera(lejos ? 1 : 2);
  const planos = Array.from({ length: 11 }, () => { const z = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - z * z); return { n: [Math.cos(a) * r, z, Math.sin(a) * r], d: 0.62 + rnd() * 0.3 }; });
  planos.push({ n: [0, 1, 0], d: 0.62 }, { n: [0, -1, 0], d: 0.6 });
  const pt = (d) => { let r = 1.02; for (const p of planos) { const k = d[0] * p.n[0] + d[1] * p.n[1] + d[2] * p.n[2]; if (k > 0.05) r = Math.min(r, p.d / k); } return [d[0] * r * 1.28, d[1] * r * 0.98, d[2] * r * 1.06]; };
  for (let t = 0; t < dirs.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => pt(dirs[t + k]));
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = uni([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
    M.tri(a, b, c, por([1, 1, 1], 0.86 + 0.14 * n[1] + (rnd() - 0.5) * 0.06), 0, n);
  }
  return M.geo();
}

/** Cactus de costillas con brazos y flores en las puntas. */
export function geoCactus(variante) {
  const M = new Molde(), V = rgb('#4f9a55'), C = rgb('#3c7d49');
  const cuerpo = (pts, costillas) => { // cada costilla sobresale: un caño con el radio alternado
    const L = costillas * 2;
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < L; k++) {
      const q = ([x, y, z, r], j) => { const a = (j / L) * 6.283, rr = r * (j % 2 ? 0.76 : 1.08); return { p: [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr], n: uni([Math.cos(a), 0.12, Math.sin(a)]), c: j % 2 ? C : V }; };
      const a = q(pts[i], k), b = q(pts[i], (k + 1) % L), c = q(pts[i + 1], (k + 1) % L), d = q(pts[i + 1], k);
      for (const v of [a, c, b, a, d, c]) M.v(v.p, v.n, v.c);
    }
  };
  cuerpo([[0, -0.2, 0, 0.32], [0, 0.6, 0, 0.38], [0, 2.4, 0, 0.36], [0, 2.95, 0, 0.27], [0, 3.2, 0, 0.02]], 7);
  const brazos = variante ? [[1, 0.9, 1.1, 1.2]] : [[1, 1.1, 0.95, 1.25], [-1, 1.7, 0.8, 0.95]];
  const flor = (x, y, z) => { for (let i = 0; i < 6; i++) { const a = i * 1.047, b = a + 0.9; M.tri([x, y, z], [x + Math.cos(b) * 0.17, y + 0.15, z + Math.sin(b) * 0.17], [x + Math.cos(a) * 0.17, y + 0.15, z + Math.sin(a) * 0.17], rgb('#ff6fa3'), 0, [0, 1, 0]); } };
  for (const [s, y, L, h] of brazos) {
    rama(M, [[0.2 * s, y, 0, 0.17], [L * 0.7 * s, y + 0.04, 0, 0.19], [L * s, y + 0.25, 0, 0.2]], 8, V);
    cuerpo([[L * s, y + 0.12, 0, 0.19], [L * s, y + h * 0.8, 0, 0.2], [L * s, y + h, 0, 0.12], [L * s, y + h + 0.1, 0, 0.01]], 5);
    flor(L * s, y + h + 0.05, 0);
  }
  flor(0, 3.15, 0);
  return M.geo();
}

// Malla de choque de un árbol (disparos y pico): tronco y copa simples. Las medidas son las que valida el servidor.
export function geoChoque(especie) {
  const M = new Molde(), c = [1, 1, 1];
  rama(M, [[0, -0.3, 0, 0.42], [0, 4, 0, 0.3]], 7, c);
  if (especie === 'pino') { rama(M, [[0, 1.5, 0, 2.2], [0, 4.4, 0, 1.4], [0, 8.6, 0, 0.05]], 8, c); }
  else if (especie === 'palmera') { rama(M, [[0.3, 2, 0.1, 0.35], [0.72, 5.8, 0.24, 0.25]], 6, c); copa(M, [[0.72, 5.7, 0.24, 1.5, 0.35]], { det: 0 }); }
  else if (especie === 'alamo') copa(M, [[0, 2.3, 0, 1.4, 0.7], [0, 4.1, 0, 1.4, 0.85]], { det: 0 });
  else copa(M, [[0, 4.9, 0, 2.35, 0.8]], { det: 1 });
  return M.geo();
}

/** Qué especie se ve en cada lugar. t: árbol de world.js; bio: su bioma. Sale solo del lugar: siempre la misma. */
export function especieDe(t, bio, ruido) {
  if (t.sy > 1) return 'alamo';
  const zona = ruido(t.x / 75 + 31, t.z / 75 - 17), azarDe = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453) % 1;
  if (bio.sw > 0.12) return 'sauce';
  if (t.pine) return 'pino';
  if ((t.y < 6.5 && Math.hypot(t.x, t.z) > 380) || bio.des > 0.12) return 'palmera';
  if (t.town) return azarDe < 0.55 ? 'jacaranda' : azarDe < 0.8 ? 'lapacho' : 'roble';
  if (zona > 0.2 && azarDe < 0.75) return 'jacaranda';
  if (zona < -0.22 && azarDe < 0.7) return 'abedul';
  if (azarDe > 0.965) return 'ceibo';
  if (azarDe > 0.94) return 'lapacho';
  return 'roble';
}

// ---------- Material ----------
const VIENTO = { value: 1 };
const materiales = new Set();
/** viento: hamacar las hojas (0 o 1). */
export function calidadVegetacion(viento) { VIENTO.value = viento; }
// punteado: lo que está pegado a la cámara se dibuja salteado y no la tapa (ver Bosque.despejar).
export function materialPlanta({ hojas = false, viento = false, punteado = false } = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: hojas ? THREE.DoubleSide : THREE.FrontSide });
  if (viento) mat.defines = { CON_VIENTO: 1 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = RELOJ; sh.uniforms.uViento = VIENTO;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float flex;\nattribute float nieve;\nuniform float uTime, uViento;\nvarying float vNieve;\nvarying float vArriba;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nif (flex < 0.0) vColor = color;\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vNieve = flex < 0.0 ? 0.0 : nieve; vArriba = normal.y;
        #if defined(USE_INSTANCING) && defined(CON_VIENTO)
          vec2 lug = instanceMatrix[3].xz;
          float rafaga = 0.6 + 0.4 * sin(uTime * 0.45 + lug.x * 0.02 + lug.y * 0.013);
          vec2 mov = vec2(sin(uTime * 1.25 + lug.x * 0.35 + position.y * 0.35), cos(uTime * 1.05 + lug.y * 0.31)) * 0.075
            + vec2(sin(uTime * 3.4 + position.x * 2.6 + lug.y), sin(uTime * 3.9 + position.z * 2.9 + lug.x)) * 0.022;
          transformed.xz += mov * max(flex, 0.0) * rafaga * uViento;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vNieve;\nvarying float vArriba;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 1.0), smoothstep(0.62, 0.9, vArriba) * vNieve);`);
    if (hojas) sh.fragmentShader = sh.fragmentShader
      // la copa es un volumen: las dos caras de cada hoja usan la misma normal, y la luz pasa un poco de lado a lado
      .replace('#include <normal_fragment_begin>', `vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float pasa = pow(clamp(dot(-normalize(vViewPosition), -directionalLights[0].direction) * 0.5 + 0.5, 0.0, 1.0), 3.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * (0.05 + 0.10 * pasa);
        #endif`);
    if (punteado) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTronco;').replace('#include <begin_vertex>', 'vTronco = flex < 0.0 ? 1.0 : 0.0;\n#include <begin_vertex>');
      // las hojas desaparecen de 6 a 1,5 m y el tronco de 3,4 a 1,6 (puede ser cobertura)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTronco;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float seVe = vTronco > 0.5 ? smoothstep(1.6, 3.4, length(vViewPosition)) : smoothstep(1.5, 6.0, length(vViewPosition));
        if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= seVe) discard;`);
    }
  };
  mat.customProgramCacheKey = () => `sf-planta-${hojas}-${viento}-${punteado}`;
  materiales.add(mat);
  return mat;
}
export function olvidarVegetacion() { for (const m of materiales) m.dispose(); materiales.clear(); modelos.clear(); }

const modelos = new Map(); // 'especie|lejos' -> geometría
export function modelo(esp, lejos) {
  const k = `${esp}|${lejos}`;
  if (!modelos.has(k) && esp.startsWith('roca')) modelos.set(k, geoRoca(+esp[4], lejos));
  if (!modelos.has(k)) {
    const M = new Molde();
    if (esp === 'arbusto' || esp === 'florido') arbusto(M, lejos, esp === 'arbusto' ? 7 : 19, esp === 'florido' ? '#fff1a8' : null);
    else { ESPECIES[esp].tronco(M, lejos); M.f.fill(-1); ESPECIES[esp].hojas(M, lejos); }
    modelos.set(k, M.geo());
  }
  return modelos.get(k);
}

// ---------- Plantas repartidas ----------
/**
 * Plantas instanciadas con dos detalles. lista: [{ x, z, esp, matriz, color, nieve, vivo }]. hasta = campo de
 * NIVELES (calidad.js) con la distancia máxima a la que se dibujan. Por zona van las de
 * lejos; las de cerca, en una sola malla por especie que se vuelve a llenar cuando la cámara se mueve.
 */
export class Bosque {
  constructor(scene, lista, { zona = 200, sombra = true, tope = 90, hasta = '', hojas = true } = {}) {
    this.lista = lista; this.cerca = 60; this.x = this.z = 1e9; this.r = 0;
    this.mallas = []; this.zonas = new Map(); this.deCerca = new Map();
    this.sucias = new Set();
    lista.forEach((o, i) => {
      const k = `${Math.floor(o.x / zona)},${Math.floor(o.z / zona)}|${o.esp}`;
      if (!this.zonas.has(k)) this.zonas.set(k, { esp: o.esp, ids: [], malla: null, habia: false });
      const zz = this.zonas.get(k);
      zz.ids.push(i); o.zona = zz;
    });
    // de lejos el viento no se nota: ese shader no lo calcula
    this.mats = [materialPlanta({ hojas, viento: hojas }), materialPlanta({ hojas })];
    this.punteados = hojas && sombra ? [materialPlanta({ hojas, viento: hojas, punteado: true }), materialPlanta({ hojas, punteado: true })] : null;
    const nueva = (esp, lejos, n, fija) => {
      const base = modelo(esp, lejos), geo = new THREE.BufferGeometry();
      geo.setIndex(base.index);
      for (const a in base.attributes) geo.setAttribute(a, base.attributes[a]);
      geo.boundingSphere = base.boundingSphere;
      geo.setAttribute('nieve', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
      const im = new THREE.InstancedMesh(geo, this.mats[+lejos], n);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      im.castShadow = sombra; im.receiveShadow = true; im.count = 0;
      if (!fija) { im.frustumCulled = false; im.userData.dinamica = true; } else if (hasta) im.userData.hasta = hasta;
      im.raycast = () => {}; // el choque es otra malla
      scene.add(im); this.mallas.push(im);
      return im;
    };
    for (const zz of this.zonas.values()) {
      zz.malla = nueva(zz.esp, true, zz.ids.length, true);
      const X = zz.ids.map((i) => lista[i].x), Z = zz.ids.map((i) => lista[i].z);
      zz.caja = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
      if (!this.deCerca.has(zz.esp)) this.deCerca.set(zz.esp, { ids: [], malla: nueva(zz.esp, false, tope, false) });
    }
    this.tope = tope;
    for (const zz of this.zonas.values()) { this.llenar(zz.malla, zz.ids.filter((i) => lista[i].vivo)); zz.malla.computeBoundingSphere(); }
  }

  llenar(m, ids) {
    const n = m.geometry.attributes.nieve;
    ids.forEach((i, k) => {
      const o = this.lista[i];
      m.setMatrixAt(k, o.matriz);
      m.instanceColor.setXYZ(k, o.color.r, o.color.g, o.color.b);
      n.setX(k, o.nieve);
    });
    m.count = ids.length;
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; n.needsUpdate = true;
  }

  // cerca: metros hasta donde va el modelo completo (0 = nunca).
  actualizar(cam, cerca = this.cerca) {
    const movio = Math.hypot(cam.x - this.x, cam.z - this.z) > 5 || cerca !== this.r;
    if (!movio && !this.sucias.size) return;
    if (movio) { this.x = cam.x; this.z = cam.z; this.r = cerca; }
    const porEsp = new Map();
    for (const zz of this.zonas.values()) {
      const [x0, z0, x1, z1] = zz.caja, d = Math.hypot(Math.max(x0 - this.x, 0, this.x - x1), Math.max(z0 - this.z, 0, this.z - z1));
      const toca = cerca > 0 && d < cerca;
      if (toca) {
        const E = porEsp.get(zz.esp) || porEsp.set(zz.esp, []).get(zz.esp);
        for (const i of zz.ids) { const o = this.lista[i]; if (o.vivo) { const q = Math.hypot(o.x - this.x, o.z - this.z); if (q < cerca) E.push([q, i]); } }
      }
    }
    const cercanos = new Set();
    for (const [esp, c] of this.deCerca) {
      const E = (porEsp.get(esp) || []).sort((a, b) => a[0] - b[0]).slice(0, this.tope).map((e) => e[1]);
      const igual = E.length === c.ids.length && E.every((i, k) => i === c.ids[k]);
      for (const i of E) cercanos.add(i);
      if (!igual || E.some((i) => this.sucias.has(i))) this.llenar(c.malla, E);
      c.ids = E;
      c.malla.visible = E.length > 0;
    }
    for (const zz of this.zonas.values()) {
      const hay = zz.ids.some((i) => cercanos.has(i));
      if (hay || zz.habia || zz.ids.some((i) => this.sucias.has(i))) this.llenar(zz.malla, zz.ids.filter((i) => this.lista[i].vivo && !cercanos.has(i)));
      zz.habia = hay;
    }
    this.sucias.clear();
  }

  // Los árboles pegados a la cámara no tapan la pantalla. `discard` les sale caro a las placas chicas, así que solo usa
  // ese material la malla que tiene un árbol a menos de 9 m de la cámara. Una vez por cuadro.
  despejar(cam) {
    if (!this.punteados) return;
    const pegado = (i) => { const o = this.lista[i]; return o.vivo && (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 < 81; };
    for (const c of this.deCerca.values()) c.malla.material = c.ids.some(pegado) ? this.punteados[0] : this.mats[0];
    for (const zz of this.zonas.values()) {
      const [x0, z0, x1, z1] = zz.caja;
      const puede = cam.x > x0 - 9 && cam.x < x1 + 9 && cam.z > z0 - 9 && cam.z < z1 + 9;
      zz.malla.material = puede && zz.ids.some(pegado) ? this.punteados[1] : this.mats[1];
    }
  }

  tocar(i) { this.sucias.add(i); }
}
