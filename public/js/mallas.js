// Convierte las piezas de un Plano en triángulos (posición, normal, color) agrupados por tipo de material.
// Todo se acumula en "lotes" que después se vuelven una sola malla por zona y material (pocas llamadas de dibujo).
import * as THREE from 'three';
import { PALETA, STOREY } from './planos.js';

const KINDS = ['s', 'm', 'v', 'e'];
const UP = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();
const colorCache = {};
function colorOf(m) {
  if (!colorCache[m]) {
    const p = PALETA[m] || ['#ff00ff', 's'];
    colorCache[m] = { c: new THREE.Color(p[0]), k: p[1], pat: p[2] || 0 };
  }
  return colorCache[m];
}

// Tamaño aparente de una parte (m): la raíz del largo por el grosor. Un caño largo y fino se pierde de lejos antes que
// un cajón del mismo largo.
export function tamanoParte(q) {
  let d;
  if (q.t === 'tube') { const g = 2 * q.r; d = [g, g, Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]) + g]; }
  else if (q.t === 'cyl') { const g = 2 * Math.max(q.r, q.r2 ?? 0); d = [g, g, q.h]; }
  else if (q.t === 'sph') d = [2 * q.r, 2 * q.r, 2 * q.r];
  else if (q.t === 'arc' || q.t === 'slope') return Infinity;
  else d = [q.a[3] - q.a[0], q.a[4] - q.a[1], q.a[5] - q.a[2]];
  d.sort((a, b) => a - b);
  return Math.sqrt(d[1] * d[2]);
}
// Tandas de detalle: cada malla guarda primero lo grande, después lo mediano y al final lo chico, y de lejos se dibuja
// solo el principio (setDrawRange: ni una llamada más). Ver World.detalleFino.
export const TANDAS = [Infinity, 0.9, 0.4]; // tamaño máximo (m) de cada tanda

// Vértices que se van juntando, ya en el tamaño chico con el que van a la placa: posición en 3 flotantes, normal en 4
// bytes, color en 4 enteros de 16 bits y [aoY, pat] en 2 flotantes de 16 bits (28 bytes por vértice en vez de 44). Con
// listas comunes de JavaScript, armar la isla ocupaba más de 230 MB que además quedaban guardados toda la partida.
// solo: solo posiciones (mallas de choque, que no se ven).
class Vertices {
  constructor(solo = false) { this.solo = solo; this.n = 0; this.cap = 0; this.p = new Float32Array(0); }
  lugar(k) {
    if (this.n + k <= this.cap) return;
    this.cap = Math.max(this.n + k, Math.ceil(this.cap * 1.6), 96);
    const crecer = (a, T, por) => { const b = new T(this.cap * por); if (a) b.set(a.subarray(0, this.n * por)); return b; };
    this.p = crecer(this.p, Float32Array, 3);
    if (this.solo) return;
    this.nor = crecer(this.nor, Int8Array, 4);
    this.c = crecer(this.c, Uint16Array, 4);
    this.f = crecer(this.f, Uint16Array, 2);
  }
  pasar(o) {
    this.lugar(o.n);
    this.p.set(o.p.subarray(0, o.n * 3), this.n * 3);
    if (!this.solo) for (const [k, por] of [['nor', 4], ['c', 4], ['f', 2]]) if (o.n) this[k].set(o[k].subarray(0, o.n * por), this.n * por);
    this.n += o.n;
  }
  // Geometría con índice: dos triángulos seguidos (una cara de cuatro lados) comparten sus dos vértices repetidos. El
  // lugar i del índice es el vértice i de cuando se agregó: los rangos de piezas y las tandas siguen valiendo.
  geometria() {
    const { n, p, nor, c, f } = this, I = new Uint32Array(n), de = new Uint32Array(n);
    let m = 0;
    for (let i = 0; i < n; i++) {
      const t = i - (i % 3);
      let igual = -1;
      for (let j = t - 3; j >= 0 && j < t; j++) {
        if (p[i * 3] !== p[j * 3] || p[i * 3 + 1] !== p[j * 3 + 1] || p[i * 3 + 2] !== p[j * 3 + 2]) continue;
        if (Math.abs(nor[i * 4] - nor[j * 4]) > 1 || Math.abs(nor[i * 4 + 1] - nor[j * 4 + 1]) > 1 || Math.abs(nor[i * 4 + 2] - nor[j * 4 + 2]) > 1) continue;
        if (c[i * 4] !== c[j * 4] || c[i * 4 + 1] !== c[j * 4 + 1] || c[i * 4 + 2] !== c[j * 4 + 2] || f[i * 2] !== f[j * 2] || f[i * 2 + 1] !== f[j * 2 + 1]) continue;
        igual = j; break;
      }
      if (igual >= 0) I[i] = I[igual]; else { de[m] = i; I[i] = m++; }
    }
    const P = new Float32Array(m * 3), N = new Int8Array(m * 4), C = new Uint16Array(m * 4), F = new Uint16Array(m * 2);
    for (let k = 0; k < m; k++) {
      const i = de[k];
      for (let q = 0; q < 3; q++) { P[k * 3 + q] = p[i * 3 + q]; N[k * 4 + q] = nor[i * 4 + q]; C[k * 4 + q] = c[i * 4 + q]; }
      C[k * 4 + 3] = 65535;
      F[k * 2] = f[i * 2]; F[k * 2 + 1] = f[i * 2 + 1];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
    const par = new THREE.InterleavedBuffer(F, 2);
    par.isFloat16BufferAttribute = true; // así three.js lo manda como flotantes de 16 bits
    g.setAttribute('aoY', new THREE.InterleavedBufferAttribute(par, 1, 0));
    g.setAttribute('pat', new THREE.InterleavedBufferAttribute(par, 1, 1));
    g.setIndex(new THREE.BufferAttribute(m > 65535 ? I : Uint16Array.from(I), 1));
    return g;
  }
}
const _v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], _n = new THREE.Vector3(), _q = new THREE.Vector3();
const u16 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 65535);

export class Lote {
  // tandas: separar lo chico al final de cada malla (TANDAS) para no dibujarlo de lejos
  constructor({ porTri = false, tandas = false } = {}) {
    this.conTandas = tandas;
    const bufs = () => Object.fromEntries(KINDS.map((k) => [k, Object.assign(new Vertices(porTri), { tp: [] })]));
    this.b = bufs();
    this.finos = [bufs(), bufs()]; // lo mediano y lo chico: van al final de cada malla (TANDAS)
    this.tanda = 0;
    this.curPat = 0; this.useAo = true;
    this.piso = 0; // altura del piso donde nace lo que se está agregando
    // Piezas rompibles: qué vértices de cada malla son de cada pieza (para sacarlos cuando se rompe).
    this.marca = -1; // pieza de lo que se está agregando (-1 = ninguna)
    this.rangos = new Map(); // pieza -> [[tipo, desde, hasta], ...] en lugares del índice (o vértices, si la malla no tiene)
    this.porTri = porTri; // guardar la pieza de cada triángulo (mallas de choque, para los disparos)
    this.mallas = {};
  }

  // Agrega un triángulo en coordenadas locales, con la matriz del objeto.
  tri(buf, a, b, c, col, M, shade) {
    const v = _v, n = _n, P = [a, b, c];
    for (let i = 0; i < 3; i++) v[i].set(P[i][0], P[i][1], P[i][2]).applyMatrix4(M);
    n.subVectors(v[1], v[0]).cross(_q.subVectors(v[2], v[0]));
    const len = n.length();
    if (len < 1e-9) return;
    n.divideScalar(len);
    if (this.porTri) buf.tp.push(this.marca);
    buf.lugar(3);
    // Sombra de contacto: en caras verticales se guarda la altura desde el piso donde nacen (el shader oscurece abajo).
    const vertical = shade && Math.abs(n.dot(UP)) < 0.5;
    for (let i = 0; i < 3; i++) {
      const k = buf.n++;
      buf.p[k * 3] = v[i].x; buf.p[k * 3 + 1] = v[i].y; buf.p[k * 3 + 2] = v[i].z;
      if (buf.solo) continue;
      buf.nor[k * 4] = Math.round(n.x * 127); buf.nor[k * 4 + 1] = Math.round(n.y * 127); buf.nor[k * 4 + 2] = Math.round(n.z * 127);
      buf.c[k * 4] = u16(col.r); buf.c[k * 4 + 1] = u16(col.g); buf.c[k * 4 + 2] = u16(col.b);
      buf.f[k * 2] = THREE.DataUtils.toHalfFloat(vertical && this.useAo ? Math.max(0, P[i][1] - this.piso) : -1);
      buf.f[k * 2 + 1] = THREE.DataUtils.toHalfFloat(this.curPat);
    }
  }

  quad(buf, a, b, c, d, col, M, shade) { this.tri(buf, a, b, c, col, M, shade); this.tri(buf, a, c, d, col, M, shade); }

  // Hexaedro a partir de 8 esquinas: abajo (0..3) y arriba (4..7), en orden antihorario visto de arriba.
  // caras: material propio para alguna cara (planos.js, box).
  hexa(buf, P, col, M, shade, caras = null, jitter = 0) {
    const [a, b, c, d, e, f, g, h] = P;
    const cara = (id, p, q, r, s) => {
      const m = caras?.[id];
      if (!m) { this.quad(buf, p, q, r, s, col, M, shade); return; }
      const o = colorOf(m), pat = this.curPat, propio = o.c.clone();
      if (jitter) propio.offsetHSL(0, 0, jitter * 0.5);
      this.curPat = o.pat; this.quad(buf, p, q, r, s, propio, M, shade); this.curPat = pat;
    };
    cara('-y', a, b, c, d); // abajo (mirando hacia abajo)
    cara('+y', e, h, g, f); // arriba
    // caras.corte: cantos pegados a otro pedazo de la misma pared, 1 cm metidos (planos.js, wall)
    const me = (id, p, q, r, s) => {
      if (!caras?.corte || id[1] !== caras.corte || !(id[0] === '-' ? caras.c0 : caras.c1)) { cara(id, p, q, r, s); return; }
      const i = caras.corte === 'x' ? 2 : 0, w = (p[i] + s[i]) / 2, m = (v) => v.map((n, k) => (k === i ? n + Math.sign(w - n) * 0.01 : n));
      cara(id, m(p), m(q), m(r), m(s));
    };
    me('-z', a, e, f, b);
    me('+x', b, f, g, c);
    me('+z', c, g, h, d);
    me('-x', d, h, e, a);
  }

  // Agrega todas las partes de un plano con la matriz M. jitter: variación de color por objeto.
  // piezaDe: Map(grupo -> id de pieza rompible) para poder sacar cada pieza cuando se rompe.
  plano(P, M, { jitter = 0, piezaDe = null } = {}) {
    const niveles = [...P.niveles].sort((a, b) => b - a);
    for (const part of P.parts) {
      const y0 = part.t === 'tube' ? Math.min(part.a[1], part.b[1]) : part.t === 'slope' ? part.ylo : part.a ? part.a[1] : part.y;
      this.piso = niveles.find((n) => n <= y0 + 0.12) ?? Math.min(0, y0);
      this.marca = piezaDe?.get(part.g) ?? -1; this.part(part, M, jitter);
    }
    this.marca = -1; this.piso = 0;
  }

  part(q, M, jitter) {
    if (this.conTandas) { const t = tamanoParte(q); this.tanda = t < TANDAS[2] ? 2 : t < TANDAS[1] ? 1 : 0; }
    const { c: base, k, pat } = colorOf(q.m);
    this.curPat = pat;
    const col = _c.copy(base);
    if (jitter) col.offsetHSL(0, 0, jitter);
    const buf = this.tanda ? this.finos[this.tanda - 1][k] : this.b[k];
    const v0 = buf.n;
    this.dibujar(q, buf, col, M, jitter);
    this.anotar(k, v0, buf.n);
  }

  anotar(k, v0, v1) {
    if (this.marca < 0 || v1 <= v0) return;
    let r = this.rangos.get(this.marca);
    if (!r) this.rangos.set(this.marca, (r = []));
    const u = r[r.length - 1];
    if (u && u[0] === k && u[2] === v0 && u[3] === this.tanda) u[2] = v1; else r.push([k, v0, v1, this.tanda]);
  }

  // Saca de las mallas los triángulos de una pieza (quedan aplastados en un punto).
  ocultar(id) {
    const r = this.rangos.get(id);
    if (!r) return false;
    const tocadas = new Set();
    for (const [k, v0, v1] of r) {
      const m = this.mallas[k];
      if (!m) continue;
      const idx = m.geometry.index;
      tocadas.add(m.geometry);
      if (idx) { // todos los triángulos de la pieza apuntan al mismo vértice: no se dibuja nada
        idx.array.fill(idx.array[v0], v0, v1);
        idx.addUpdateRange(v0, v1 - v0);
        idx.needsUpdate = true;
        continue;
      }
      const pos = m.geometry.attributes.position, a = pos.array;
      for (let i = v0 * 3 + 3; i < v1 * 3; i += 3) { a[i] = a[v0 * 3]; a[i + 1] = a[v0 * 3 + 1]; a[i + 2] = a[v0 * 3 + 2]; }
      pos.addUpdateRange(v0 * 3, (v1 - v0) * 3);
      pos.needsUpdate = true;
    }
    for (const g of tocadas) g.boundsTree?.refit(); // rayos.js: las cajas del BVH siguen a los triángulos aplastados
    this.rangos.delete(id);
    return true;
  }

  dibujar(q, buf, col, M, jitter = 0) {
    // Sombreado de contacto: las caras verticales se oscurecen cerca del piso de cada nivel.
    const shade = [this.b, ...this.finos].some((b) => buf === b.s || buf === b.m) ? aoShade : null;
    switch (q.t) {
      case 'box': {
        const [x0, y0, z0, x1, y1, z1] = q.a;
        // abajo: a(x0,z1) b(x1,z1) c(x1,z0) d(x0,z0) -> antihorario visto desde abajo para que la normal apunte -Y
        this.hexa(buf, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], col, M, shade, q.caras, jitter);
        break;
      }
      case 'ramp': {
        const [x0, y0, z0, x1, y1, z1] = q.a;
        const lo = q.lo ?? y0;
        const top = (x, z) => {
          let t;
          if (q.up === '+x') t = x === x1 ? 1 : 0; else if (q.up === '-x') t = x === x0 ? 1 : 0;
          else if (q.up === '+z') t = z === z1 ? 1 : 0; else t = z === z0 ? 1 : 0;
          return lo + (y1 - lo) * t;
        };
        this.hexa(buf, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, top(x0, z0), z0], [x1, top(x1, z0), z0], [x1, top(x1, z1), z1], [x0, top(x0, z1), z1]], col, M, shade);
        break;
      }
      case 'tri': {
        const [x0, y0, z0, x1, y1, z1] = q.a;
        if (q.axis === 'z') {
          const zm = (z0 + z1) / 2;
          this.hexa(buf, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, zm], [x1, y1, zm], [x1, y1, zm], [x0, y1, zm]], col, M, shade);
        } else {
          const xm = (x0 + x1) / 2;
          this.hexa(buf, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [xm, y1, z0], [xm, y1, z0], [xm, y1, z1], [xm, y1, z1]], col, M, shade);
        }
        break;
      }
      case 'slope': {
        const [x0, z0, x1, z1] = q.a;
        const th = q.th;
        const yAt = (x, z) => {
          let t;
          if (q.up === '+x') t = (x - x0) / (x1 - x0); else if (q.up === '-x') t = (x1 - x) / (x1 - x0);
          else if (q.up === '+z') t = (z - z0) / (z1 - z0); else t = (z1 - z) / (z1 - z0);
          return q.ylo + (q.yhi - q.ylo) * t;
        };
        const C = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
        this.hexa(buf, [...C.map(([x, z]) => [x, yAt(x, z) - th, z]), ...C.map(([x, z]) => [x, yAt(x, z), z])], col, M, null);
        break;
      }
      case 'cyl': this.cyl(buf, q, col, M); break;
      case 'tube': this.tube(buf, q, col, M); break;
      case 'sph': this.sph(buf, q, col, M); break;
      case 'arc': this.arc(buf, q, col, M); break;
    }
  }

  // Sector de anillo grueso (pared curva): caras de afuera, de adentro, arriba, abajo y las dos puntas.
  arc(buf, q, col, M) {
    const { x, y, z, r0, r1, h, a0, a1 } = q;
    const n = Math.max(1, Math.ceil(((a1 - a0) / (Math.PI * 2)) * (q.seg || 8) * 6));
    const p = (a, rr, yy) => [x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr];
    for (let i = 0; i < n; i++) {
      const b0 = a0 + ((a1 - a0) * i) / n, b1 = a0 + ((a1 - a0) * (i + 1)) / n;
      this.quad(buf, p(b0, r1, y), p(b0, r1, y + h), p(b1, r1, y + h), p(b1, r1, y), col, M, aoShade);
      this.quad(buf, p(b1, r0, y), p(b1, r0, y + h), p(b0, r0, y + h), p(b0, r0, y), col, M, aoShade);
      this.quad(buf, p(b0, r0, y + h), p(b1, r0, y + h), p(b1, r1, y + h), p(b0, r1, y + h), col, M);
      this.quad(buf, p(b0, r1, y), p(b1, r1, y), p(b1, r0, y), p(b0, r0, y), col, M);
    }
    if (a1 - a0 < Math.PI * 2 - 1e-6) {
      this.quad(buf, p(a0, r0, y), p(a0, r0, y + h), p(a0, r1, y + h), p(a0, r1, y), col, M, aoShade);
      this.quad(buf, p(a1, r1, y), p(a1, r1, y + h), p(a1, r0, y + h), p(a1, r0, y), col, M, aoShade);
    }
  }

  cyl(buf, q, col, M) {
    const { x, y, z, r, r2, h, seg, open } = q;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = (a, rr, yy) => [x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr];
      this.quad(buf, p(a0, r, y), p(a0, r2, y + h), p(a1, r2, y + h), p(a1, r, y), col, M, aoShade);
      if (!open) {
        if (r2 > 0.01) this.tri(buf, [x, y + h, z], p(a1, r2, y + h), p(a0, r2, y + h), col, M);
        this.tri(buf, [x, y, z], p(a0, r, y), p(a1, r, y), col, M);
      }
    }
  }

  tube(buf, q, col, M) {
    const a = new THREE.Vector3(...q.a), b = new THREE.Vector3(...q.b);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);
    const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(dir, up).normalize();
    const w = new THREE.Vector3().crossVectors(u, dir).normalize();
    const pt = (base, ang) => { const o = base.clone().addScaledVector(u, Math.cos(ang) * q.r).addScaledVector(w, Math.sin(ang) * q.r); return [o.x, o.y, o.z]; };
    for (let i = 0; i < q.seg; i++) {
      const a0 = (i / q.seg) * Math.PI * 2, a1 = ((i + 1) / q.seg) * Math.PI * 2;
      this.quad(buf, pt(a, a0), pt(b, a0), pt(b, a1), pt(a, a1), col, M);
      this.tri(buf, q.a, pt(a, a0), pt(a, a1), col, M);
      this.tri(buf, q.b, pt(b, a1), pt(b, a0), col, M);
    }
  }

  sph(buf, q, col, M) {
    const { x, y, z, r, seg, half, sy } = q;
    const rows = Math.max(3, Math.round(seg / 2));
    const p = (i, j) => {
      const th = (j / seg) * Math.PI * 2, ph = half ? (i / rows) * (Math.PI / 2) : (i / rows) * Math.PI - Math.PI / 2;
      return [x + Math.cos(ph) * Math.cos(th) * r, y + Math.sin(ph) * r * sy, z + Math.cos(ph) * Math.sin(th) * r];
    };
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) {
      this.quad(buf, p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), col, M);
    }
    if (q.grosor > 0) {
      // cara de adentro (se ve desde abajo de la cúpula) y, si es un casquete, el anillo de la base
      const ri = r - q.grosor, k = ri / r;
      const pi = (i, j) => { const o = p(i, j); return [x + (o[0] - x) * k, y + (o[1] - y) * k, z + (o[2] - z) * k]; };
      for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) this.quad(buf, pi(i, j), pi(i, j + 1), pi(i + 1, j + 1), pi(i + 1, j), col, M);
      if (half) for (let j = 0; j < seg; j++) this.quad(buf, p(0, j), p(0, j + 1), pi(0, j + 1), pi(0, j), col, M);
    }
  }

  // Convierte el lote en mallas (una por tipo de material).
  meshes(mats) {
    const out = [], desde = {}; // desde: en qué vértice arranca cada tanda de cada malla
    for (const k of KINDS) {
      const b = this.b[k], fin = [b.n];
      for (const f of this.finos) { b.pasar(f[k]); fin.push(b.n); f[k] = null; }
      desde[k] = [0, fin[0], fin[1]];
      if (!b.n) continue;
      let g;
      if (this.porTri) { // malla de choque: no se ve, alcanza con las posiciones
        g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(b.p.slice(0, b.n * 3), 3));
      } else g = b.geometria();
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mats[k]);
      m.castShadow = k !== 'v' && k !== 'e';
      m.receiveShadow = true;
      if (this.porTri) m.userData.triPz = Int32Array.from(b.tp);
      m.userData.tandas = fin;
      this.mallas[k] = m;
      out.push(m);
    }
    for (const r of this.rangos.values()) for (const u of r) { const o = desde[u[0]][u[3]]; u[1] += o; u[2] += o; u[3] = 0; }
    this.b = this.finos = null; // ya está todo en las mallas
    return out;
  }
}

function aoShade() { return 1; }

// Shader de los edificios: pinta ladrillos, tablas, tejas, chapa, etc. según el dibujo de cada material,
// y oscurece la base de las paredes (sombra de contacto). Todo procedural: no hay texturas que cargar.
const PATTERN_GLSL = /* glsl */`
varying float vAoY;
varying float vPat;
varying vec3 vWPos;
varying vec3 vWNrm;
float sfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(sfHash(i), sfHash(i + vec2(1.0, 0.0)), u.x), mix(sfHash(i + vec2(0.0, 1.0)), sfHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float sfLine(float t, float w) { float f = fract(t); return smoothstep(0.0, w, f) * smoothstep(1.0, 1.0 - w, f); }
// relieve pintado: claro en el borde de arriba de cada pieza y oscuro en el de abajo
float sfRel(float t) { float f = fract(t); return 0.13 * smoothstep(0.62, 0.92, f) - 0.16 * smoothstep(0.30, 0.04, f); }
float sfCerca = 1.0; // 1 cerca de la cámara, 0 lejos: de lejos el dibujo se borra en vez de titilar
float sfPattern(float pat, vec3 P, vec3 N) {
  vec3 n = normalize(N);
  bool flat_ = abs(n.y) > 0.75;
  float h = abs(n.z) > abs(n.x) ? P.x : P.z;
  float v = P.y;
  vec2 uv = flat_ ? P.xz : vec2(h, v);
  float f = 1.0, media = 0.93;
  // de lejos el dibujo ya se borró: se devuelve el promedio de cada patrón (el mismo valor) sin hacer la cuenta
  if (sfCerca <= 0.0 && pat > 0.5 && (pat < 12.5 || (pat > 13.5 && pat < 15.5)))
    return pat > 2.5 && pat < 3.5 ? 0.88 : pat > 3.5 && pat < 4.5 ? 0.90 : pat > 5.5 && pat < 6.5 ? 0.86 : (pat > 8.5 && pat < 9.5) || pat > 13.5 && pat < 14.5 ? 0.88 : 0.93;
  float grain = sfNoise(uv * 3.1) * 0.5 + sfNoise(uv * 11.0) * 0.5;
  if (pat < 0.5) return 0.97 + 0.03 * grain;
  if (pat < 1.5) { // ladrillo
    float row = floor(uv.y / 0.26);
    float u = uv.x / 0.58 + mod(row, 2.0) * 0.5, k = sfHash(vec2(floor(u), row));
    f = mix(0.66, 1.0, sfLine(u, 0.05) * sfLine(uv.y / 0.26, 0.11));
    f *= 0.92 + sfRel(uv.y / 0.26) * 0.8 + 0.16 * (k - 0.5) + 0.22 * step(0.90, k);
  } else if (pat < 2.5) { // tablas horizontales
    float row = floor(uv.y / 0.3), k = sfHash(vec2(row, floor(uv.x / 2.3 + row * 0.37)));
    f = mix(0.60, 1.0, sfLine(uv.y / 0.3, 0.07)) * mix(0.72, 1.0, sfLine(uv.x / 2.3 + row * 0.37, 0.008));
    f *= 0.93 + sfRel(uv.y / 0.3) * 0.8 + 0.14 * (k - 0.5) + 0.10 * (sfNoise(vec2(uv.x * 0.9, uv.y * 26.0)) - 0.5);
  } else if (pat < 3.5) { // tejas: filas por altura, juntas alternadas, puntas redondeadas
    float t = v / 0.34, row = floor(t), u = h / 0.5 + mod(row, 2.0) * 0.5, x = fract(u) - 0.5;
    float punta = smoothstep(0.0, 0.10, fract(t) - 0.55 * x * x);
    f = mix(0.52, 1.0, punta) * mix(0.78, 1.0, sfLine(u, 0.05));
    f *= 0.90 + 0.14 * smoothstep(0.2, 0.9, fract(t)) + 0.20 * (sfHash(vec2(floor(u), row)) - 0.5);
    media = 0.88;
  } else if (pat < 4.5) { // chapa acanalada
    float c = flat_ ? P.x : h;
    f = 0.82 + 0.18 * (0.5 + 0.5 * sin(c * 21.0)) + 0.05 * (grain - 0.5) - 0.10 * smoothstep(0.62, 0.8, sfNoise(vec2(c * 1.7, v * 0.5)));
    media = 0.90;
  } else if (pat < 5.5) { // hormigón con juntas de paneles
    f = mix(0.80, 1.0, sfLine(uv.x / 2.0, 0.012) * sfLine(uv.y / 1.0, 0.02)) * (0.90 + 0.10 * grain + 0.06 * sfNoise(uv * 0.7));
  } else if (pat < 6.5) { // piedra
    float row = floor(uv.y / 0.42), u = uv.x / (0.62 + 0.3 * sfHash(vec2(row, 7.0))) + sfHash(vec2(row, 3.0)), k = sfHash(vec2(floor(u), row));
    f = mix(0.56, 1.0, sfLine(u, 0.05) * sfLine(uv.y / 0.42, 0.09));
    f *= 0.88 + sfRel(uv.y / 0.42) * 0.9 + 0.24 * (k - 0.5) + 0.06 * grain;
    media = 0.86;
  } else if (pat < 7.5) { // baldosas
    f = mix(0.78, 1.0, sfLine(uv.x / 0.6, 0.04) * sfLine(uv.y / 0.6, 0.04)) * (0.92 + 0.10 * sfHash(floor(uv / 0.6)));
  } else if (pat < 8.5) { // piso de madera
    vec2 q = flat_ ? P.xz : uv;
    float row = floor(q.y / 0.24), k = sfHash(vec2(row, floor(q.x / 1.8 + row * 0.5)));
    f = mix(0.68, 1.0, sfLine(q.y / 0.24, 0.05)) * mix(0.75, 1.0, sfLine(q.x / 1.8 + row * 0.5, 0.01)) * (0.86 + 0.18 * k + 0.08 * (sfNoise(vec2(q.x * 1.2, q.y * 24.0)) - 0.5));
  } else if (pat < 9.5) { // troncos
    float t = fract(uv.y / 0.45);
    f = 0.62 + 0.42 * sin(t * 3.14159) + 0.10 * (sfNoise(vec2(uv.x * 0.6, uv.y * 20.0)) - 0.5);
    media = 0.88;
  } else if (pat < 10.5) { // revoque, con manchones apenas más oscuros
    f = 0.95 + 0.05 * grain - 0.05 * smoothstep(0.55, 0.7, sfNoise(uv * 0.55));
  } else if (pat < 11.5) { // adobe
    f = 0.86 + 0.16 * sfNoise(uv * 1.3) + 0.05 * grain - 0.10 * smoothstep(0.66, 0.72, sfNoise(uv * 0.8 + 9.0));
  } else if (pat < 12.5) { // heno
    f = 0.80 + 0.28 * sfNoise(vec2(uv.x * 2.0, uv.y * 25.0));
  } else if (pat < 13.5) { return 1.28; // pared de adentro: se pinta aparte (más clara: adentro casi no entra luz)
  } else if (pat < 14.5) { // persiana: tablillas
    f = 0.80 + 0.22 * smoothstep(0.0, 0.7, fract(uv.y / 0.13)) - 0.25 * smoothstep(0.86, 0.95, fract(uv.y / 0.13));
    media = 0.88;
  } else if (pat > 15.5) { return 1.5 + 0.04 * grain; // cielorraso: ídem
  } else { // tablas verticales
    float row = floor(uv.x / 0.3), k = sfHash(vec2(row, 5.0));
    f = mix(0.58, 1.0, sfLine(uv.x / 0.3, 0.06)) * (0.92 + 0.14 * (k - 0.5) + 0.10 * (sfNoise(vec2(uv.x * 26.0, uv.y * 0.9)) - 0.5));
  }
  return mix(media, f, sfCerca);
}
`;

function patchMaterial(mat, { ao = true, pattern = true } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aoY;\nattribute float pat;\nvarying float vAoY;\nvarying float vPat;\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAoY = aoY; vPat = pat;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + PATTERN_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${pattern ? 'sfCerca = 1.0 - smoothstep(60.0, 170.0, length(vViewPosition));\n      diffuseColor.rgb *= sfPattern(vPat, vWPos, vWNrm);' : ''}
      ${pattern ? `if (vPat > 12.5 && vPat < 13.5) { // friso de madera clara abajo, listón y pintura con rayas suaves arriba
        float hi = vAoY, u = abs(vWNrm.z) > abs(vWNrm.x) ? vWPos.x : vWPos.z;
        float friso = 1.0 - step(0.98, hi);
        vec3 pintura = diffuseColor.rgb * (0.97 + 0.045 * smoothstep(0.45, 0.55, abs(fract(u / 0.7) - 0.5) * 2.0) * sfCerca);
        vec3 tabla = mix(diffuseColor.rgb, vec3(0.90, 0.86, 0.78), 0.62) * mix(1.0, mix(0.80, 1.0, sfLine(u / 0.32, 0.06)), sfCerca);
        diffuseColor.rgb = mix(pintura, tabla, friso);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.90, 0.84), max(step(hi, 0.16), step(0.95, hi) * step(hi, 1.04)));
      }` : ''}
      ${ao ? `if (vAoY > -0.5) { // sombra de contacto abajo y un degradé suave: la pared aclara hacia arriba
        diffuseColor.rgb *= mix(0.68, 1.0, smoothstep(0.0, 0.9, vAoY)) * mix(0.96, 1.05, clamp(vAoY / 6.0, 0.0, 1.0));
      }` : ''}`);
  };
  mat.customProgramCacheKey = () => `sf-pat-${ao}-${pattern}`;
  return mat;
}

export function materialesMapa() {
  return {
    // paredes, techos y muebles: Lambert (sin brillos), que en las compus sin placa cuesta mucho menos que Standard
    s: patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
    m: patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.12, flatShading: true })),
    v: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.6, depthWrite: false }),
    e: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
}
