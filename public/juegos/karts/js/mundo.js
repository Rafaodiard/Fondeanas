// Dibuja una pista entera a partir de sus datos: calle, banquinas, cordones, paredes, puentes, túneles, terreno, agua,
// cielo y decorado. Todo queda quieto y en pocas mallas; la sombra del sol se calcula una sola vez.
import * as THREE from 'three';
import { BANDERAS as F, PISOS } from './pista.js';
import { TEMAS, montes, ruido } from './temas.js';
import { aliviar, cargar, material } from './modelos.js';
import * as TX from './texturas.js';

const C = (h) => new THREE.Color(h);
const lerp = (a, b, t) => a + (b - a) * t;
const LADO = 640, CELDA = 3.2, N = LADO / CELDA; // terreno

/** Arma geometrías con color por vértice de a cuadriláteros. */
class Malla {
  constructor(uv = false) { this.p = []; this.n = []; this.c = []; this.uv = uv ? [] : null; this.i = []; }
  v(x, y, z, nx, ny, nz, c, u = 0, w = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r, c.g, c.b); if (this.uv) this.uv.push(u, w); return this.p.length / 3 - 1; }
  cuad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** Cuadrilátero suelto con normal propia; los puntos en sentido antihorario visto desde afuera. */
  cara(A, B, Cc, D, col, uvs) {
    const ux = Cc[0] - A[0], uy = Cc[1] - A[1], uz = Cc[2] - A[2], vx = D[0] - B[0], vy = D[1] - B[1], vz = D[2] - B[2]; // con las diagonales sirve aunque dos puntas coincidan
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const q = [A, B, Cc, D].map((P, k) => this.v(P[0], P[1], P[2], nx, ny, nz, col, ...(uvs ? uvs[k] : [0, 0])));
    this.cuad(...q);
  }
  /** Caja entre dos puntos (barandas, postes): sección cuadrada de lado `g`. */
  barra(A, B, g, col, alto = g) {
    let dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let sx = -dz, sz = dx; const m = Math.hypot(sx, sz); if (m < 0.01) { sx = 1; sz = 0; } else { sx /= m; sz /= m; }
    const ux = dy * sz, uy = dz * sx - dx * sz, uz = -dy * sx, s = g / 2, h = alto / 2, sig = uy < 0 ? -1 : 1;
    const P = (O, a, b) => [O[0] + sx * a * s + ux * b * h * sig, O[1] + uy * b * h * sig, O[2] + sz * a * s + uz * b * h * sig];
    const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) { const [a, b] = K[k], [c, d] = K[(k + 1) % 4]; this.cara(P(A, a, b), P(B, a, b), P(B, c, d), P(A, c, d), col); }
    this.cara(P(A, -1, 1), P(A, 1, 1), P(A, 1, -1), P(A, -1, -1), col); this.cara(P(B, -1, -1), P(B, 1, -1), P(B, 1, 1), P(B, -1, 1), col);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

function azar(s) { return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Mundo {
  constructor(pista) {
    this.pista = pista; this.tema = TEMAS[pista.id]; this.grupo = new THREE.Group(); this.t = 0; this.giran = []; this.quitar = [];
    this.uTiempo = { value: 0 }; this.pads = null;
  }
  async armar(calidad) {
    this.calidad = calidad;
    const [dec, comun] = await Promise.all([cargar(`decorado_${this.pista.id}`), cargar('decorado_comun')]);
    this.dec = { ...dec, ...comun };
    // compus flojas: el decorado se simplifica al cargar (celdas de unos centímetros según el tamaño de cada cosa)
    if (calidad.simple) for (const n in this.dec) { const g = this.dec[n], b = g.boundingBox, t = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), l = aliviar(g, Math.max(0.05, Math.min(0.3, t * 0.018)) * (calidad.sombra ? 0.7 : 1)); l.boundingBox = b; this.dec[n] = l; this.quitar.push(l); }
    this.relieve(); this.calles(); this.paredes(); this.puentes(); this.tuneles(); this.detalles(); this.terreno(); if (this.tema.agua) this.agua(); this.cielo(); this.decorar(); this.luces();
    this.grupo.traverse((o) => { if (!o.userData.mueve) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
    return this;
  }
  mat(op = {}) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...op }); this.quitar.push(m); return m; }
  sumar(g, m, { sombra = true, tira = true } = {}) { const o = new THREE.Mesh(g, m); o.castShadow = tira; o.receiveShadow = sombra; this.grupo.add(o); this.quitar.push(g); return o; }

  // ---------- relieve: qué altura tiene el suelo en cada esquina de la grilla ----------
  relieve() {
    const M = N + 1, h = this.h = new Float32Array(M * M), dist = this.dist = new Float32Array(M * M).fill(1e9), { tema } = this;
    const yc = new Float32Array(M * M), alcance = 30;
    for (const c of this.pista.corredores) for (let i = 0; i < c.n; i++) {
      if (c.f[i] & (F.PUENTE | F.HUECO)) continue;
      const R = Math.max(c.mi[i], c.md[i]) + c.w[i] + alcance, i0 = Math.max(0, Math.floor((c.x[i] - R + LADO / 2) / CELDA)), i1 = Math.min(N, Math.ceil((c.x[i] + R + LADO / 2) / CELDA)), j0 = Math.max(0, Math.floor((c.z[i] - R + LADO / 2) / CELDA)), j1 = Math.min(N, Math.ceil((c.z[i] + R + LADO / 2) / CELDA));
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
        const x = k * CELDA - LADO / 2, z = j * CELDA - LADO / 2, dx = x - c.x[i], dz = z - c.z[i], d = dx * -c.tz[i] + dz * c.tx[i], a = Math.abs(dx * c.tx[i] + dz * c.tz[i]);
        const e = d < 0 ? c.w[i] + c.mi[i] : c.w[i] + c.md[i], afuera = Math.hypot(Math.max(0, Math.abs(d) - e), a > 2 ? a : 0), q = j * M + k;
        if (afuera < dist[q] || (afuera === 0 && dist[q] === 0 && c.y[i] < yc[q])) { dist[q] = afuera; yc[q] = c.y[i] + c.per[i] * Math.max(-e, Math.min(e, d)); }
      }
    }
    for (let j = 0; j <= N; j++) for (let k = 0; k <= N; k++) {
      const q = j * M + k, x = k * CELDA - LADO / 2, z = j * CELDA - LADO / 2, nat0 = tema.alto(x, z), nat = nat0 > 0 ? nat0 * (this.pista.def.escala ?? 1) : nat0;
      if (dist[q] > 1e8) { h[q] = nat; continue; }
      const t = Math.min(1, Math.max(0, (dist[q] - 1.2) / 24)), s = t * t * (3 - 2 * t);
      h[q] = dist[q] < CELDA * 1.05 ? yc[q] - 0.45 : lerp(yc[q] - 0.25, nat, s);
    }
    // debajo de los puentes el suelo nunca puede asomar
    for (const c of this.pista.corredores) for (let i = 0; i < c.n; i++) if (c.f[i] & (F.PUENTE | F.HUECO)) {
      const R = c.w[i] + 4, i0 = Math.max(0, Math.floor((c.x[i] - R + LADO / 2) / CELDA)), j0 = Math.max(0, Math.floor((c.z[i] - R + LADO / 2) / CELDA)), n = Math.ceil(2 * R / CELDA) + 1;
      for (let j = j0; j <= Math.min(N, j0 + n); j++) for (let k = i0; k <= Math.min(N, i0 + n); k++) { const q = j * M + k; if (dist[q] > CELDA * 1.05) h[q] = Math.min(h[q], c.y[i] - (c.f[i] & F.HUECO ? (this.pista.def.hondo ?? 7) + 3 : 1.3)); }
    }
  }
  altura(x, z) {
    const u = Math.max(0, Math.min(N - 0.001, (x + LADO / 2) / CELDA)), v = Math.max(0, Math.min(N - 0.001, (z + LADO / 2) / CELDA)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, M = N + 1, h = this.h;
    return a + b < 1 ? h[j * M + i] + (h[j * M + i + 1] - h[j * M + i]) * a + (h[(j + 1) * M + i] - h[j * M + i]) * b : h[(j + 1) * M + i + 1] + (h[(j + 1) * M + i] - h[(j + 1) * M + i + 1]) * (1 - a) + (h[j * M + i + 1] - h[(j + 1) * M + i + 1]) * (1 - b);
  }
  lejos(x, z) { const i = Math.round((x + LADO / 2) / CELDA), j = Math.round((z + LADO / 2) / CELDA); return i < 0 || j < 0 || i > N || j > N ? 0 : this.dist[j * (N + 1) + i]; }
  colorSuelo(x, z, y, ny, o) {
    const s = this.tema.suelo, k = montes(x * 0.045, z * 0.045);
    o.copy(this._a ||= C(s.a)).lerp(this._b ||= C(s.b), k);
    if (this.tema.pasto) o.lerp((this._t ||= new THREE.Color()).copy(this._c ||= C(s.c)).lerp(this._d ||= C(s.d), k), this.tema.pasto(x, z, y)); else o.lerp(this._c ||= C(s.c), Math.max(0, Math.min(1, (ruido(x * 0.02, z * 0.02) - 0.45) * 3)));
    if (this.tema.estratos && ny < 0.93) { const e = ['#b5533c', '#d9824e', '#e8b26a', '#a8475a', '#7d6a8f', '#d98f5a']; o.lerp((this._e ||= e.map(C))[((Math.floor(y / 1.8 + ruido(x * 0.05, z * 0.05)) % 6) + 6) % 6], Math.min(1, (0.93 - ny) * 6)); } else if (ny < 0.86) o.lerp(this._r ||= C(s.roca), Math.min(1, (0.86 - ny) * 6));
    return o;
  }

  // ---------- calle, banquinas y cordones ----------
  calles() {
    const { tema, pista } = this, porPiso = new Map(), ban = new Malla(true), cor = new Malla(), col = new THREE.Color(), blanco = C('#ffffff'), ca = tema.calle.cordon.map(C);
    for (const c of pista.corredores) {
      const n = c.cerrado ? c.n : c.n - 1, sube = c.id ? 0.05 : 0.02;
      const P = (i, d, y = 0) => [c.x[i] - c.tz[i] * d, c.y[i] + c.per[i] * d + sube + y, c.z[i] + c.tx[i] * d];
      const ultima = new Map();
      for (let i = 0; i < n; i++) {
        const j = c.vecino(i, 1);
        if (c.f[i] & F.HUECO || c.f[j] & F.HUECO) continue;
        if (c.id && this.dentroDe(pista.eje, ...P(i, 0), 0.5) && this.dentroDe(pista.eje, ...P(j, 0), 0.5)) continue; // el atajo no se dibuja encima de la calle
        const piso = PISOS[c.piso[i]];
        if (!porPiso.has(piso)) porPiso.set(piso, new Malla(true));
        const m = porPiso.get(piso);
        const fila = (k, s) => { const clave = `${piso}|${k}|${s}`; if (ultima.has(clave)) return ultima.get(clave); const r = []; for (let q = 0; q <= 6; q++) { const d = lerp(-c.w[k], c.w[k], q / 6), p = P(k, d), l = Math.hypot(c.per[k], 1, c.pend[k]); r.push(m.v(p[0], p[1], p[2], (-c.pend[k] * c.tx[k] + c.per[k] * c.tz[k]) / l, 1 / l, (-c.pend[k] * c.tz[k] - c.per[k] * c.tx[k]) / l, blanco, q / 6, s * c.paso / 12)); } ultima.set(clave, r); return r; };
        const a = fila(i, i), b = fila(j, i + 1); // (la costura de la vuelta usa su propio V)
        for (let q = 0; q < 6; q++) m.cuad(a[q], a[q + 1], b[q + 1], b[q]);
        // banquinas y cordón
        for (const l of [-1, 1]) {
          const ma = l < 0 ? c.mi : c.md, da = [c.w[i], c.w[i] + ma[i] + 0.25], db = [c.w[j], c.w[j] + ma[j] + 0.25];
          const cuad = (M, d0, d1, e0, e1, y0, y1, colr, uv) => { const A = P(i, l * d0, y0), B = P(i, l * d1, y1), D = P(j, l * e1, y1), E = P(j, l * e0, y0), U = uv ? [A, B, D, E].map((p) => [p[0] / 9, p[2] / 9]) : null; if (l > 0) M.cara(A, B, D, E, colr, U); else M.cara(E, D, B, A, colr, U && [U[3], U[2], U[1], U[0]]); };
          const med = P(i, l * (da[0] + da[1]) / 2);
          if (c.f[i] & F.PUENTE) col.set(tema.puente); else if (c.blando) this.colorSuelo(med[0], med[2], med[1], 1, col).multiplyScalar(0.92); else this.colorSuelo(med[0], med[2], med[1], 1, col).multiplyScalar(0.96);
          if (ma[i] > 0.05) cuad(ban, da[0], da[1], db[0], db[1], -0.01, -0.01, col, true);
          const fi = this.cordon(c, i), fj = this.cordon(c, j); // el cordón nace y muere de a poco
          if (!c.id && (fi > 0 || fj > 0)) { const cc = ca[Math.floor(i / 2) % 2], h = 0.13; for (const [d0, d1, y0, y1] of [[-0.55, 0.1, 0.02, h], [0.1, 0.45, h, -0.02]]) { const Q = (k, d, y, f) => P(k, l * (c.w[k] + 0.1 + (d - 0.1) * f), y * f + 0.012), A = Q(i, d0, y0, fi), B = Q(i, d1, y1, fi), D = Q(j, d1, y1, fj), E = Q(j, d0, y0, fj); if (l > 0) cor.cara(A, B, D, E, cc); else cor.cara(E, D, B, A, cc); } }
        }
      }
    }
    for (const [piso, m] of porPiso) {
      const base = piso === 'asfalto' || piso === 'tierra' ? tema.calle.base : tema.suelo.b;
      const mt = this.mat({ map: TX.calle(piso, base, tema.calle.linea) });
      if (piso === 'hielo' || piso === 'metal') { mt.emissive = C(piso === 'hielo' ? '#2a5f86' : '#241c50'); mt.emissiveIntensity = 0.35; }
      this.sumar(m.geo(), mt, { tira: false });
    }
    this.sumar(ban.geo(), this.mat({ map: TX.suelo(tema.suelo.textura) }), { tira: false });
    this.sumar(cor.geo(), this.mat(), { tira: false });
  }
  cordon(c, i) { return Math.max(0, Math.min(1, (Math.abs(c.curva[i]) - 0.0095) / 0.005)); }
  /** ¿El punto cae dentro de otro corredor (a la misma altura)? extra: metros que se achica. */
  dentroDe(c, x, y, z, extra = 0, conBanquina = false) {
    const o = c.ubicar(x, z, null, this._o ||= {});
    if (o.fuera || Math.abs(o.y - y) > 3) return false;
    return -o.d < o.w + (conBanquina ? o.mi : 0) - extra && o.d < o.w + (conBanquina ? o.md : 0) - extra;
  }

  // ---------- paredes y barandas ----------
  paredes() {
    const { tema, pista } = this, m = new Malla(), neon = new Malla(), T = tema.pared, col = T.colores.map(C), tapa = C(T.tapa), ne = (T.neon || []).map(C), palo = C(tema.baranda.palo), riel = C(tema.baranda.riel);
    for (const c of pista.corredores) {
      const n = c.cerrado ? c.n : c.n - 1;
      for (const l of [-1, 1]) for (let i = 0; i < n; i++) {
        const j = c.vecino(i, 1), ab = l < 0 ? F.ABIERTO_I : F.ABIERTO_D;
        if ((c.f[i] | c.f[j]) & F.HUECO || c.f[i] & ab) continue;
        const e = (k) => l * (c.w[k] + (l < 0 ? c.mi[k] : c.md[k]));
        const P = (k, d, y) => [c.x[k] - c.tz[k] * d, c.y[k] + c.per[k] * d + y, c.z[k] + c.tx[k] * d];
        const A = P(i, e(i), 0), B = P(j, e(j), 0);
        if (Math.hypot(A[0] - B[0], A[2] - B[2]) < 0.05) continue;
        let tapado = false;
        for (const o of pista.corredores) if (o !== c && this.dentroDe(o, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, 0.15, true)) tapado = true;
        if (tapado) continue;
        if (c.f[i] & F.PUENTE) { // baranda
          m.barra([A[0], A[1] + 0.95, A[2]], [B[0], B[1] + 0.95, B[2]], 0.16, riel); m.barra([A[0], A[1] + 0.5, A[2]], [B[0], B[1] + 0.5, B[2]], 0.12, riel);
          if (i % 2 === 0) m.barra([A[0], A[1] - 0.6, A[2]], [A[0], A[1] + 1.05, A[2]], 0.2, palo);
          if (tema.baranda.neon) neon.barra([A[0], A[1] + 1.1, A[2]], [B[0], B[1] + 1.1, B[2]], 0.12, ne[Math.floor(i / 6) % ne.length]);
          continue;
        }
        const hi = T.alto * (T.rustico ? 0.8 + 0.5 * ruido(i * 0.7, l * 9) : 1), hj = T.alto * (T.rustico ? 0.8 + 0.5 * ruido((c.cerrado && j === 0 ? c.n : j) * 0.7, l * 9) : 1), gr = T.grueso;
        const cc = col[Math.floor(i * c.paso / T.cada) % col.length], Q = (k, d, y) => P(k, e(k) + l * d, y);
        const cara = (a, b, d, f, q) => (l > 0 ? m.cara(a, b, d, f, q) : m.cara(f, d, b, a, q));
        cara(Q(j, 0, -0.3), Q(i, 0, -0.3), Q(i, 0.06, hi), Q(j, 0.06, hj), cc);          // de adentro
        cara(Q(j, 0.06, hi && hj), Q(i, 0.06, hi), Q(i, gr, hi), Q(j, gr, hj), tapa);    // arriba
        cara(Q(i, gr, -2.5), Q(j, gr, -2.5), Q(j, gr, hj), Q(i, gr, hi), cc);            // de afuera
        if (ne.length) neon.barra([...Q(i, -0.03, hi * 0.72)], [...Q(j, -0.03, hj * 0.72)], 0.13, ne[Math.floor(i / 8) % ne.length]);
      }
    }
    this.sumar(m.geo(), this.mat({ side: THREE.DoubleSide }));
    if (neon.i.length) { const mt = new THREE.MeshBasicMaterial({ vertexColors: true }); mt.color.setScalar(1.25); this.quitar.push(mt); this.sumar(neon.geo(), mt, { tira: false, sombra: false }); }
  }

  // ---------- puentes: costados, panza y columnas ----------
  puentes() {
    const { tema, pista } = this, m = new Malla(), a = C(tema.puente), b = C(tema.puente).multiplyScalar(0.75);
    for (const c of pista.corredores) {
      const n = c.cerrado ? c.n : c.n - 1;
      for (let i = 0; i < n; i++) {
        const j = c.vecino(i, 1);
        if (!(c.f[i] & F.PUENTE) || c.f[i] & F.HUECO || c.f[j] & F.HUECO) continue;
        const L = (k, l) => l * (c.w[k] + (l < 0 ? c.mi[k] : c.md[k]) + 0.3), P = (k, l, y) => { const d = L(k, l); return [c.x[k] - c.tz[k] * d, c.y[k] + c.per[k] * d + y, c.z[k] + c.tx[k] * d]; };
        m.cara(P(i, 1, -0.9), P(j, 1, -0.9), P(j, 1, 0.02), P(i, 1, 0.02), a); m.cara(P(j, -1, -0.9), P(i, -1, -0.9), P(i, -1, 0.02), P(j, -1, 0.02), a);
        m.cara(P(i, -1, -0.9), P(j, -1, -0.9), P(j, 1, -0.9), P(i, 1, -0.9), b);
        if (i % 7 === 3) for (const l of [-0.75, 0.75]) {
          const d = L(i, 1) * l, x = c.x[i] - c.tz[i] * d, z = c.z[i] + c.tx[i] * d, y = this.altura(x, z);
          if (!pista.corredores.some((o) => this.dentroDeBajo(o, c, x, z, c.y[i]))) m.barra([x, y - 1, z], [x, c.y[i] - 0.8, z], 0.7, a);
        }
      }
      // tapas donde el piso se corta (saltos)
      for (let i = 0; i < n; i++) { const j = c.vecino(i, 1), x = !!(c.f[i] & F.HUECO), y = !!(c.f[j] & F.HUECO); if (x === y) continue; const k = x ? j : i, w = c.w[k] + 1.2, P = (d, h) => [c.x[k] - c.tz[k] * d, c.y[k] + c.per[k] * d + h, c.z[k] + c.tx[k] * d]; if (y) m.cara(P(w, -1.4), P(-w, -1.4), P(-w, 0), P(w, 0), a); else m.cara(P(-w, -1.4), P(w, -1.4), P(w, 0), P(-w, 0), a); }
    }
    if (m.i.length) this.sumar(m.geo(), this.mat({ side: THREE.DoubleSide }));
  }
  dentroDeBajo(o, c, x, z, y) { const u = o.ubicar(x, z, null, this._o ||= {}); return !u.fuera && u.y < y - 3 && Math.abs(u.d) < u.w + 2; }

  // ---------- túnel de hielo ----------
  tuneles() {
    const m = new Malla(), a = [C('#8fd3f5'), C('#b8e6fb'), C('#7cc4ee')], b = C('#f4fcff'), S = 10;
    for (const c of this.pista.corredores) for (let i = 0; i < c.n; i++) {
      const j = c.vecino(i, 1); if (!(c.f[i] & F.TUNEL) || !(c.f[j] & F.TUNEL)) continue;
      const P = (k, q, R) => { const w = Math.PI * q / S, r = c.w[k] + 1.1 + R + (R ? 0.9 : 0.35) * ruido(k * 0.6, q * 1.3 + R), d = Math.cos(w) * r; return [c.x[k] - c.tz[k] * d, c.y[k] - 0.5 + Math.sin(w) * (r * 0.92), c.z[k] + c.tx[k] * d]; };
      for (let q = 0; q < S; q++) { m.cara(P(i, q, 0), P(i, q + 1, 0), P(j, q + 1, 0), P(j, q, 0), a[(q + Math.floor(i / 3)) % 3]); m.cara(P(j, q, 1.6), P(j, q + 1, 1.6), P(i, q + 1, 1.6), P(i, q, 1.6), b); }
      const pi = c.vecino(i, -1), pj = c.vecino(j, 1);
      for (const [k, v] of [[i, !(c.f[pi] & F.TUNEL)], [j, !(c.f[pj] & F.TUNEL)]]) if (v) for (let q = 0; q < S; q++) m.cara(P(k, q, 0), P(k, q, 1.6), P(k, q + 1, 1.6), P(k, q + 1, 0), b);
    }
    if (m.i.length) { const mt = this.mat({ side: THREE.DoubleSide }); mt.emissive = C('#2f86b8'); mt.emissiveIntensity = 0.55; this.sumar(m.geo(), mt); }
  }

  // ---------- meta, rampas y flechas ----------
  detalles() {
    const { pista, tema } = this, e = pista.eje, blanco = C('#ffffff');
    // meta a cuadros
    const m = new Malla(true), p = {}, w = e.w[e.corte(pista.sLargada)];
    const tira = (M, c, s0, s1, d0, d1, y0, y1, col, uv) => { const q = (s, d, y) => { c.punto(s, d, p); return [p.x, p.y + y, p.z]; }; M.cara(q(s0, d0, y0), q(s0, d1, y0), q(s1, d1, y1), q(s1, d0, y1), col, uv); };
    for (let k = 0; k < 3; k++) tira(m, e, pista.sLargada + k * 1.1 - 1.6, pista.sLargada + (k + 1) * 1.1 - 1.6, -w, w, 0.045, 0.045, blanco, [[0, k * 0.5], [w * 0.9, k * 0.5], [w * 0.9, k * 0.5 + 0.5], [0, k * 0.5 + 0.5]]);
    this.sumar(m.geo(), this.mat({ map: TX.cuadros() }), { tira: false });
    // cajones de largada
    const g = new Malla(), am = C('#fff2b0');
    for (let k = 0; k < 12; k++) { const d = (k % 2 ? 1 : -1) * Math.min(3.4, e.w[0] * 0.5), s = pista.sLargada - 6 - k * 3.4; tira(g, e, s + 1.5, s + 1.7, d - 1.1, d + 1.1, 0.04, 0.04, am); for (const x of [-1.1, 0.95]) tira(g, e, s - 0.2, s + 1.5, d + x, d + x + 0.15, 0.04, 0.04, am); }
    // rampas
    const ra = [C(tema.calle.cordon[0]), C('#ffffff')], os = C('#4a4a58');
    for (const r of pista.rampas) {
      const q = {}, alt = (t) => r.alto * t * t * (1.6 - 0.6 * t), Q = (t, d, y) => { r.c.punto(r.s + t * r.largo, r.d + d, q); return [q.x, q.y + 0.06 + y, q.z]; }, h = r.ancho / 2, K = 8;
      for (let k = 0; k < K; k++) {
        const a = k / K, b = (k + 1) / K; const cc = ra[k % 2];
        g.cara(Q(a, -h, alt(a)), Q(a, h, alt(a)), Q(b, h, alt(b)), Q(b, -h, alt(b)), cc);
        g.cara(Q(a, h, -0.1), Q(b, h, -0.1), Q(b, h, alt(b)), Q(a, h, alt(a)), os); g.cara(Q(b, -h, -0.1), Q(a, -h, -0.1), Q(a, -h, alt(a)), Q(b, -h, alt(b)), os);
      }
      g.cara(Q(1, h, -0.1), Q(1, -h, -0.1), Q(1, -h, alt(1)), Q(1, h, alt(1)), os);
    }
    this.sumar(g.geo(), this.mat({ side: THREE.DoubleSide }));
    // flechas de turbo: brillan y corren
    const f = new Malla(true);
    for (const t of pista.turbos) tira(f, t.c, t.s - t.largo / 2, t.s + t.largo / 2, t.d - t.ancho / 2, t.d + t.ancho / 2, 0.06, 0.06, blanco, [[0, 0], [1, 0], [1, 2], [0, 2]]);
    const tx = TX.flechas().clone(); tx.needsUpdate = true; this.pads = tx; this.quitar.push(tx);
    const mf = new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }); this.quitar.push(mf); this.sumar(f.geo(), mf, { tira: false, sombra: false });
    // arco de largada y carteles de curva
    this.poner('largada', [{ ...e.punto(pista.sLargada, 0), esc: [(w + 5) / 10.2, 1.05, 1], rot: e.punto(pista.sLargada).ang + Math.PI }], tema.calle.cordon[0]);
    const car = [];
    for (let i = 0, falta = 0; i < e.n; i++) { // en la entrada de las curvas cerradas, del lado de afuera
      falta -= 1; const cv = e.curva[i]; if (Math.abs(cv) < 0.028 || falta > 0 || e.f[i] & (F.PUENTE | F.TUNEL)) continue; falta = 9;
      const l = cv > 0 ? 1 : -1, d = l * (e.w[i] + (l < 0 ? e.mi[i] : e.md[i]) + 1.6), q = e.punto(i * e.paso, d);
      if (pista.corredores.some((o) => this.dentroDe(o, q.x, q.y, q.z, -1, true))) continue;
      car.push({ x: q.x, y: q.y + 0.2, z: q.z, rot: Math.atan2(-e.tx[i], -e.tz[i]) , esc: [l > 0 ? 1.1 : -1.1, 1.1, 1.1] });
    }
    if (car.length) this.poner('cartel', car);
  }

  // ---------- terreno ----------
  terreno() {
    const M = N + 1, h = this.h, col = new THREE.Color(), nor = new Float32Array(M * M * 3), cl = new Float32Array(M * M * 3);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const q = j * M + i, dx = (h[j * M + Math.min(N, i + 1)] - h[j * M + Math.max(0, i - 1)]) / (CELDA * 2), dz = (h[Math.min(N, j + 1) * M + i] - h[Math.max(0, j - 1) * M + i]) / (CELDA * 2), l = Math.hypot(dx, 1, dz);
      nor[q * 3] = -dx / l; nor[q * 3 + 1] = 1 / l; nor[q * 3 + 2] = -dz / l;
      this.colorSuelo(i * CELDA - LADO / 2, j * CELDA - LADO / 2, h[q], 1 / l, col);
      if (this.tema.agua && h[q] < 0.5) col.lerp(this._moj ||= C(this.tema.suelo.b).multiplyScalar(0.72), Math.min(1, (0.5 - h[q]) * 1.2));
      col.toArray(cl, q * 3);
    }
    const mt = this.mat({ map: TX.suelo(this.tema.suelo.textura) }), T = 40;
    for (let b = 0; b < N; b += T) for (let a = 0; a < N; a += T) {
      const w = Math.min(T, N - a), d = Math.min(T, N - b), pos = [], no = [], co = [], uv = [], ix = [];
      for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) { const q = (b + j) * M + a + i, x = (a + i) * CELDA - LADO / 2, z = (b + j) * CELDA - LADO / 2; pos.push(x, h[q], z); no.push(nor[q * 3], nor[q * 3 + 1], nor[q * 3 + 2]); co.push(cl[q * 3], cl[q * 3 + 1], cl[q * 3 + 2]); uv.push(x / 9, z / 9); }
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const q = j * (w + 1) + i; ix.push(q, q + w + 1, q + 1, q + 1, q + w + 1, q + w + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeBoundingSphere();
      this.sumar(g, mt, { tira: this.calidad.sombra > 0 });
    }
  }

  // ---------- agua: color por profundidad, brillos y espuma en la orilla ----------
  agua() {
    const a = this.tema.agua, n = 96, L = 1500, pos = [], ho = [], ix = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { // más fina cerca del centro
      const f = (t) => { const u = t * 2 - 1; return Math.sign(u) * (Math.abs(u) < 0.86 ? Math.abs(u) / 0.86 * 300 : 300 + (Math.abs(u) - 0.86) / 0.14 * (L / 2 - 300)); }, x = f(i / n), z = f(j / n);
      pos.push(x, 0, z); ho.push(Math.abs(x) > 318 || Math.abs(z) > 318 ? 6 : a.nivel - this.altura(x, z));
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('hondo', new THREE.Float32BufferAttribute(ho, 1)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({
      transparent: true, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: this.uTiempo, claro: { value: C(a.claro) }, prof: { value: C(a.hondo) }, espuma: { value: C(a.espuma) }, sol: { value: new THREE.Vector3(...this.tema.cielo.sol).normalize() }, cielo: { value: C(this.tema.cielo.medio) } },
      vertexShader: 'attribute float hondo; varying float vH; varying vec3 vP;\n#include <fog_pars_vertex>\nvoid main(){ vH=hondo; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `uniform float t; uniform vec3 claro,prof,espuma,sol,cielo; varying float vH; varying vec3 vP;
#include <fog_pars_fragment>
void main(){ vec2 p=vP.xz; float o1=sin(p.x*.35+t*1.1+sin(p.y*.21)*1.7), o2=sin(p.y*.42-t*.9+sin(p.x*.17)*2.), o3=sin((p.x+p.y)*.9+t*1.9+o1);
vec3 n=normalize(vec3(o1*.05+o3*.035,1.,o2*.05-o3*.03)); vec3 v=normalize(cameraPosition-vP);
float k=clamp(vH/4.5,0.,1.); vec3 c=mix(claro,prof,smoothstep(0.,1.,k)); float fr=pow(1.-max(dot(n,v),0.),4.); c=mix(c,cielo,fr*.55); c+=(o1*o2*.5+o3*.25)*.025;
vec3 h=normalize(v+sol); c+=vec3(1.,.97,.85)*pow(max(dot(n,h),0.),220.)*1.1;
float on=sin(vH*7.-t*1.6+o1*.6)*.5+.5; float e=smoothstep(.55,.0,vH)*.9+smoothstep(1.5,.2,vH)*smoothstep(.72,.95,on)*.65; c=mix(c,espuma,clamp(e,0.,1.));
gl_FragColor=vec4(c,clamp(.62+k*.5+e,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
    const o = new THREE.Mesh(g, m); o.position.y = a.nivel; o.renderOrder = 2; this.grupo.add(o); this.quitar.push(g, m);
  }
  cielo() {
    const s = this.tema.cielo, g = new THREE.SphereGeometry(900, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), tx = TX.cielo(s), m = new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false });
    const o = new THREE.Mesh(g, m); o.renderOrder = -10; o.frustumCulled = false; o.userData.mueve = true; this.domo = o; this.grupo.add(o);
    const d = new THREE.Vector3(...s.sol).normalize(), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.punto(this.tema.noche ? 0.5 : 0.18), color: C(s.colorSol).multiplyScalar(1.2), fog: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    sp.position.copy(d).multiplyScalar(860); sp.scale.setScalar(this.tema.noche ? 90 : 230); sp.renderOrder = -9; o.add(sp);
    this.quitar.push(g, tx, m, sp.material);
  }

  // ---------- decorado ----------
  /** Pone copias de un modelo. lugares: [{ x, y, z, rot, esc }]. Se reparten en zonas para no dibujar lo que está atrás. */
  poner(nombre, lugares, tinte = '#ffffff', { zonas = 150 } = {}) {
    const g = this.dec[nombre]; if (!g || !lugares.length) return;
    (this._mats ||= new Map()); const clave = tinte; if (!this._mats.has(clave)) { const m = material({ simple: true, tinte }); m.userData.luz.value = this.tema.noche ? 1.6 : 0.5; this._mats.set(clave, m); this.quitar.push(m); }
    const grupos = new Map(), q = new THREE.Quaternion(), arriba = new THREE.Vector3(0, 1, 0), e = new THREE.Vector3();
    for (const l of lugares) { const k = `${Math.floor(l.x / zonas)}|${Math.floor(l.z / zonas)}|${Array.isArray(l.esc) && l.esc[0] < 0 ? 1 : 0}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(l); }
    for (const [k, ls] of grupos) {
      let geo = g; if (k.endsWith('|1')) { geo = this.espejada(nombre, g); }
      const o = new THREE.InstancedMesh(geo, this._mats.get(clave), ls.length), M = new THREE.Matrix4();
      ls.forEach((l, i) => { if (Array.isArray(l.esc)) e.set(Math.abs(l.esc[0]), l.esc[1], l.esc[2]); else e.setScalar(l.esc ?? 1); q.setFromAxisAngle(arriba, l.rot || 0); o.setMatrixAt(i, M.compose(new THREE.Vector3(l.x, l.y, l.z), q, e)); });
      o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); this.grupo.add(o); this.quitar.push(o);
    }
  }
  espejada(n, g) { // copia en espejo (los carteles de curva apuntan para los dos lados)
    const k = `${n}|espejo`; if (this.dec[k]) return this.dec[k];
    const e = g.clone(); e.scale(-1, 1, 1); const ix = e.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } e.computeBoundingSphere(); this.quitar.push(e); return (this.dec[k] = e);
  }
  decorar() {
    const { pista, tema } = this, e = pista.eje, r = azar(77), ocup = [], por = new Map(), radio = {};
    for (const n in this.dec) { const b = this.dec[n].boundingBox; radio[n] = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z); }
    const libre = (x, z, R) => { for (const c of pista.corredores) { const o = c.ubicar(x, z, null, this._o ||= {}); if (!o.fuera && -o.d < o.w + o.mi + R + 0.7 && o.d < o.w + o.md + R + 0.7) return false; } for (const o of ocup) if (Math.hypot(o[0] - x, o[1] - z) < (o[2] + R) * 0.92) return false; return Math.abs(x) < 306 && Math.abs(z) < 306; };
    const anotar = (n, l) => { if (!por.has(n)) por.set(n, []); por.get(n).push(l); };
    for (const f of tema.fijos || []) {
      let { x, z } = f, rot = f.r || 0, y;
      if (f.s !== undefined) { const p = e.punto(e.metros(f.s), f.cruza ? 0 : Math.sign(f.d) * (e.w[e.corte(e.metros(f.s))] + 4 + Math.abs(f.d) - 9)); x = p.x; z = p.z; rot = f.cruza ? p.ang + Math.PI : Math.atan2(p.tz * Math.sign(f.d), -p.tx * Math.sign(f.d)); if (f.cruza) y = p.y; else if (!f.comun) y = this.altura(x, z); else y = p.y - 0.4; }
      const R = (radio[f.m] || 3) * (f.esc || 1);
      ocup.push([x, z, f.cruza ? 1 : R * 0.8]);
      if (R > 14 && f.y === undefined && !f.cruza && !f.gira) { y = this.altura(x, z); for (let a = 0; a < 6.28; a += 0.4) y = Math.min(y, this.altura(x + Math.cos(a) * R * 0.95, z + Math.sin(a) * R * 0.95)); y -= 1; } // los cerros se hunden hasta el punto más bajo de su base
      const l = { x, z, y: f.y ?? y ?? this.altura(x, z) - 0.15, rot, esc: f.esc || 1 };
      if (f.gira) this.girar(f, l); else anotar(f.m, l);
    }
    const factor = this.calidad.decorado ?? 1;
    for (const d of tema.decorado) {
      const paso = d.cada / (d.mira ? 1 : factor);
      const s0 = d.de === undefined ? 0 : e.metros(d.de), s1 = d.de === undefined ? pista.largo : e.metros(d.a), L = d.de === undefined ? pista.largo : ((s1 - s0) + pista.largo) % pista.largo;
      for (let s = 0; s < L; s += paso) for (const l of d.lado ? [d.lado] : [-1, 1]) {
        const n = d.m[Math.floor((d.mira ? s / paso + (l > 0 ? 1 : 0) : r() * d.m.length)) % d.m.length], esc = lerp(d.esc[0], d.esc[1], r()), R = (radio[n] || 1) * esc, Rc = n.startsWith('palmera') || n.startsWith('pino') || n === 'arbol' ? 1.1 : R;
        const ss = s0 + s + (d.mira ? 0 : (r() - 0.5) * paso), i = e.corte(ss), dd = l * (e.w[i] + (l < 0 ? e.mi[i] : e.md[i]) + 0.6 + (d.mira ? R * 0.75 - 1 : Rc) + lerp(d.dist[0], d.dist[1], r()) - (d.mira ? d.dist[0] - 1.6 : 0)), p = e.punto(ss, dd);
        if (e.f[i] & F.PUENTE && !(d.maxAlto < 0)) continue;
        if (!libre(p.x, p.z, d.mira ? R * 0.62 : Rc * 0.8)) continue;
        const y = this.altura(p.x, p.z);
        if (tema.agua && d.maxAlto === undefined && y < (d.minAlto ?? 0.35)) continue; if (d.minAlto !== undefined && y < d.minAlto) continue; if (d.maxAlto !== undefined && y > d.maxAlto) continue;
        ocup.push([p.x, p.z, d.mira ? R * 0.85 : Rc]);
        anotar(n, { x: p.x, z: p.z, y: d.y ?? y - 0.12, rot: d.mira ? Math.atan2(p.tz * l, -p.tx * l) : r() * 6.28, esc });
      }
    }
    if (tema.noche) this.lucecitas(por.get('farol') || []);
    for (const [n, l] of por) this.poner(n, l, ['#ff4b55', '#3fb4e0'][n.length % 2], { zonas: l.length > 14 ? 150 : 400 });
  }
  /** De noche: charcos de luz al pie de los faroles y guirnaldas de lamparitas que cruzan la calle. */
  lucecitas(faroles) {
    const e = this.pista.eje, m = new Malla(true), cs = ['#ffd9a0', '#ffb0e0', '#a0e8ff'].map(C), blanco = C('#ffffff'), q = {};
    faroles.forEach((f, k) => { const u = e.ubicar(f.x, f.z, null, this._o ||= {}); const s = u.s, d = Math.sign(u.d) * (u.w - 0.6), L = 5.5, P = (a, b) => { e.punto(s + a, Math.max(-u.w - u.mi, Math.min(u.w + u.md, d + b)), q); return [q.x, q.y + 0.055, q.z]; }; if (e.f[u.i] & F.PUENTE || Math.abs(u.d) > u.w + 8) return; m.cara(P(-L, -L * 0.8), P(-L, L * 0.8), P(L, L * 0.8), P(L, -L * 0.8), cs[k % 3], [[0, 0], [1, 0], [1, 1], [0, 1]]); });
    if (m.i.length) { const mt = new THREE.MeshBasicMaterial({ map: TX.punto(), vertexColors: true, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); this.quitar.push(mt); const o = this.sumar(m.geo(), mt, { tira: false, sombra: false }); o.renderOrder = 1; }
    const cable = new Malla(), foco = [], paleta = ['#ffe36b', '#ff5fb8', '#5fe0ff', '#8cff7a', '#ff9a4a'].map(C), n = 18, palo = C('#2a2450');
    for (let s = 20; s < this.pista.largo - 10; s += this.tema.guirnaldas) {
      const i = e.corte(s); if (e.f[i] & (F.PUENTE | F.HUECO | F.TUNEL)) continue;
      const wi = e.w[i] + e.mi[i] + 0.4, wd = e.w[i] + e.md[i] + 0.4, y0 = e.y[i];
      if ([wi, -wd].some((d) => { e.punto(s, -d, q); return this.pista.corredores.some((c) => { const u = c.ubicar(q.x, q.z, null, this._o); return !u.fuera && Math.abs(u.d) < u.w + 0.5; }); })) continue;
      if (this.pista.eje.f.some((f, k) => f & F.PUENTE && Math.hypot(e.x[k] - e.x[i], e.z[k] - e.z[i]) < 16)) continue;
      let ant = null;
      for (let k = 0; k <= n; k++) {
        const t = k / n, d = -wi + (wi + wd) * t; e.punto(s + Math.sin(s) * 3 * (t - 0.5), d, q);
        const y = y0 + 7.4 - Math.sin(t * Math.PI) * 1.5, A = [q.x, y, q.z];
        if (ant) cable.barra(ant, A, 0.05, palo); ant = A;
        if (k === 0 || k === n) cable.barra([q.x, y0 - 1, q.z], [q.x, y + 0.2, q.z], 0.22, palo); else foco.push([q.x, y - 0.2, q.z, k]);
      }
    }
    if (!foco.length) return;
    this.sumar(cable.geo(), this.mat(), { tira: false });
    const g = new THREE.IcosahedronGeometry(0.2, this.calidad.simple ? 0 : 1), mt = new THREE.MeshBasicMaterial({ toneMapped: false }), o = new THREE.InstancedMesh(g, mt, foco.length), M = new THREE.Matrix4();
    foco.forEach((f, i) => { o.setMatrixAt(i, M.makeTranslation(f[0], f[1], f[2])); o.setColorAt(i, paleta[f[3] % 5]); }); o.computeBoundingSphere(); this.grupo.add(o); this.quitar.push(g, mt, o);
  }
  /** Juegos de la feria que dan vueltas. */
  girar(f, l) {
    const m = material({ simple: true, tinte: '#ff5fb8' }); m.userData.luz.value = 1.6; this.quitar.push(m);
    const base = new THREE.Group(), o = new THREE.Mesh(this.dec[f.m], m); base.position.set(l.x, l.y + (f.alto || 0), l.z); base.rotation.y = l.rot; base.scale.setScalar(l.esc); base.add(o); o.castShadow = false; o.receiveShadow = true; o.userData.mueve = true; this.grupo.add(base);
    let cab = null; if (f.cabinas) { cab = new THREE.InstancedMesh(this.dec.cabina, material({ simple: true, tinte: '#ffffff' }), f.cabinas); cab.userData.mueve = true; cab.frustumCulled = false; const cs = ['#ff5fb8', '#5fe0ff', '#ffe36b', '#8cff7a', '#c77dff']; for (let i = 0; i < f.cabinas; i++) cab.setColorAt(i, C(cs[i % 5])); base.add(cab); this.quitar.push(cab, cab.material); }
    this.giran.push({ o, cab, eje: f.gira, v: f.v, a: 0 });
  }

  // ---------- luces y sombra (una sola vez) ----------
  luces() {
    const L = this.tema.luz, s = new THREE.Vector3(...this.tema.cielo.sol).normalize();
    this.grupo.add(new THREE.HemisphereLight(L.arriba, L.piso, L.ambiente));
    const d = this.sol = new THREE.DirectionalLight(L.sol, L.fuerza); d.position.copy(s).multiplyScalar(420); d.target.position.set(0, 0, 0); this.grupo.add(d, d.target);
    if (this.calidad.sombra) { d.castShadow = true; d.shadow.mapSize.setScalar(this.calidad.sombra); const c = d.shadow.camera; c.left = -215; c.right = 215; c.top = 200; c.bottom = -200; c.near = 60; c.far = 800; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.35; d.shadow.radius = 2.2; }
  }

  mover(dt, cam) {
    this.t += dt; this.uTiempo.value = this.t;
    if (this.pads) this.pads.offset.y = -(this.t * 1.6) % 1;
    if (this.domo) { this.domo.position.set(cam.position.x, 0, cam.position.z); }
    const M = this._M ||= new THREE.Matrix4();
    for (const g of this.giran) { g.a += g.v * dt; g.o.rotation[g.eje] = g.a; if (g.cab) { for (let i = 0; i < g.cab.count; i++) { const a = g.a + i * Math.PI * 2 / g.cab.count; g.cab.setMatrixAt(i, M.makeTranslation(Math.cos(a) * 13.5, Math.sin(a) * 13.5, 0)); } g.cab.instanceMatrix.needsUpdate = true; } }
  }
  soltar() { this.grupo.removeFromParent(); for (const x of this.quitar) x.dispose?.(); this.sol?.shadow?.map?.dispose(); }
}
