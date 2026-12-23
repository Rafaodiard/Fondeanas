// Geometría y materiales de los recorridos. Todas las piezas (cajas, cilindros, esferas y cápsulas con el canto redondeado)
// van en pocas mallas con un solo material: el color sale de cada vértice y los dibujos (damero, flechas, anillos…) los
// hace el shader, sin una sola textura para descargar.
//
//   const g = new Molde(); g.parte(parte, paleta); g.listo()   → BufferGeometry
//   materialPista({ alta }) · materialAdorno({ alta })          comparten los uniforms U (hora, brillo)
import * as THREE from 'three';
import { matrizDe } from './fisica.js';

export const U = { uT: { value: 0 }, uBrilla: { value: 0 }, uFiesta: { value: 0 } };
const PAT = { damero: 1, rayas: 2, girasol: 3, anillos: 4, anillosV: 5, tablas: 6, vela: 7, flechas: 8, flechasLado: 9, lunares: 10, ruleta: 11, cinta: 12, peligro: 13, canaleta: 14, bocha: 15, marco: 16, cama: 17, olas: 18, puerta: 19 };
const _c = new THREE.Color();

/** Junta piezas en una sola malla. */
export class Molde {
  constructor() { this.p = []; this.n = []; this.c = []; this.c2 = []; this.uv = []; this.d = []; this.i = []; this.cuantos = 0; }
  // un vértice en el espacio de la parte
  v(x, y, z, nx, ny, nz, u, v, pat) {
    const M = this.M, L = this.L;
    this.p.push(M[0] * x + M[1] * y + M[2] * z + L[0], M[3] * x + M[4] * y + M[5] * z + L[1], M[6] * x + M[7] * y + M[8] * z + L[2]);
    this.n.push(M[0] * nx + M[1] * ny + M[2] * nz, M[3] * nx + M[4] * ny + M[5] * nz, M[6] * nx + M[7] * ny + M[8] * nz);
    const c = pat < 0 ? this.canto : this.col, s = pat < 0 ? 0 : pat;
    this.c.push(c[0], c[1], c[2]); this.c2.push(this.col2[0], this.col2[1], this.col2[2]);
    this.uv.push(u, v); this.d.push(s, this.hu, this.hv, this.extra);
    return this.cuantos++;
  }
  /** parte: la de recorridos.js; pal: paleta del tema; lugar: dónde está el cuerpo ([x,y,z]) si es fijo */
  parte(q, pal, lugar = [0, 0, 0]) {
    this.M = matrizDe(q.r); this.L = [q.p[0] + lugar[0], q.p[1] + lugar[1], q.p[2] + lugar[2]];
    const color = (k) => { _c.set(pal[k] || k || '#ffffff'); return [_c.r, _c.g, _c.b]; };
    this.col = color(q.c || 'piso'); this.col2 = color(q.c2 || 'blanco');
    this.canto = this.col.map((v) => v + (1 - v) * 0.12);
    this.extra = q.cinta ? q.cinta[1] : 0;
    const pat = PAT[q.pat] || 0;
    if (q.f === 'caja') this.caja(q, pat); else if (q.f === 'esfera') this.giro(perfilEsfera(q.d[0]), 28, pat, q.d[0], true);
    else if (q.f === 'capsula') this.giro(perfilCapsula(q.d[0], q.d[1] / 2), 14, pat, q.d[0]);
    else this.giro(perfilCilindro(q.d[0], q.d[1] / 2, Math.min(q.b ?? 0.06, q.d[1] / 2 - 0.01, q.d[0] / 2)), q.hex ? 6 : q.d[0] > 3 ? 48 : q.d[0] > 1.2 ? 30 : q.d[0] > 0.5 ? 20 : 10, pat, q.d[0]);
    return this;
  }
  caja(q, pat) {
    const h = [q.d[0] / 2, q.d[1] / 2, q.d[2] / 2], b = Math.min(q.b ?? 0.1, h[0] * 0.8, h[1] * 0.8, h[2] * 0.8);
    // el dibujo va en la cara que manda: la de arriba en los pisos, las de los costados en las paredes
    const plano = h[1] < Math.min(h[0], h[2]) * 1.01 && pat !== PAT.puerta && pat !== PAT.vela;
    for (let e = 0; e < 3; e++) for (const s of [-1, 1]) {
      const a = (e + 1) % 3, c = (e + 2) % 3, N = [0, 0, 0]; N[e] = s;
      // u y v de cada cara: arriba (x, z); frente (x, y); costado (z, y)
      const U0 = e === 1 ? 0 : e === 2 ? 0 : 2, V0 = e === 1 ? 2 : 1;
      this.hu = h[U0]; this.hv = h[V0];
      const ver = (sa, sc) => { const P = [0, 0, 0]; P[e] = s * h[e]; P[a] = sa * (h[a] - b); P[c] = sc * (h[c] - b); return P; };
      const suyo = plano ? (e === 1 && s > 0 ? pat : 0) : e === 1 && (pat === PAT.puerta || pat === PAT.vela) ? 0 : pat;
      const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const P = ver(x, y); return this.v(P[0], P[1], P[2], N[0], N[1], N[2], P[U0], P[V0], suyo); });
      if (s > 0) this.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); else this.i.push(id[0], id[2], id[1], id[0], id[3], id[2]);
    }
    if (b < 0.005) return;
    // cantos: doce tiras y ocho esquinas, con las normales de las caras vecinas (se ven redondos)
    const R = Math.SQRT1_2;
    for (let e = 0; e < 3; e++) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
      const a = (e + 1) % 3, c = (e + 2) % 3, id = [];
      for (const k of [-1, 1]) for (const w of [0, 0.5, 1]) {
        const P = [0, 0, 0], N = [0, 0, 0];
        P[e] = k * (h[e] - b);
        const na = w === 0 ? 1 : w === 1 ? 0 : R, nc = w === 0 ? 0 : w === 1 ? 1 : R;
        P[a] = s1 * (h[a] - b + na * b); P[c] = s2 * (h[c] - b + nc * b); N[a] = s1 * na; N[c] = s2 * nc;
        id.push(this.v(P[0], P[1], P[2], N[0], N[1], N[2], 0, 0, -1));
      }
      const da = s1 * s2 > 0;
      for (const w of [0, 1]) { const [p, q2, r, t] = [id[w], id[w + 1], id[w + 4], id[w + 3]]; if (da) this.i.push(p, q2, r, p, r, t); else this.i.push(p, r, q2, p, t, r); }
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const C = [sx * (h[0] - b), sy * (h[1] - b), sz * (h[2] - b)], S = [sx, sy, sz], pun = (n) => { const l = Math.hypot(...n), m = n.map((v, k) => (v / l) * S[k]); return this.v(C[0] + m[0] * b, C[1] + m[1] * b, C[2] + m[2] * b, m[0], m[1], m[2], 0, 0, -1); };
      const v = [pun([1, 0, 0]), pun([0, 1, 0]), pun([0, 0, 1]), pun([1, 1, 0]), pun([0, 1, 1]), pun([1, 0, 1])], t = [[0, 3, 5], [3, 1, 4], [5, 4, 2], [3, 4, 5]];
      for (const [p, q2, r] of t) if (sx * sy * sz > 0) this.i.push(v[p], v[q2], v[r]); else this.i.push(v[p], v[r], v[q2]);
    }
  }
  /** Un gajo de torta: [ángulo desde, hasta, radio de adentro, de afuera], con la cara de arriba en y = 0. */
  sector([a0, a1, r0, r1], alto, pal, c) {
    this.M = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.L = [0, 0, 0]; this.extra = 0; this.hu = r1; this.hv = r1;
    const color = (k) => { _c.set(pal[k]); return [_c.r, _c.g, _c.b]; };
    this.col = color(c); this.col2 = color('blanco'); this.canto = this.col.map((v) => v * 0.72);
    const n = 8, radios = [r0, r1 - 1.1, r1 - 0.55, r1], hueco = 0.012;
    for (let q = 0; q < 3; q++) {
      const antes = this.col; if (q === 1) this.col = color('blanco');
      const id = [];
      for (let k = 0; k <= n; k++) { const a = a0 + hueco + (k / n) * (a1 - a0 - hueco * 2); for (const r of [radios[q], radios[q + 1]]) id.push(this.v(Math.cos(a) * r, 0, Math.sin(a) * r, 0, 1, 0, 0, 0, 0)); }
      for (let k = 0; k < n; k++) { const [p, p2, t, t2] = [id[k * 2], id[k * 2 + 1], id[k * 2 + 2], id[k * 2 + 3]]; this.i.push(p, t, t2, p, t2, p2); }
      this.col = antes;
    }
    const borde = (P, N) => { const id = P.map(([x, y, z]) => this.v(x, y, z, N[0], N[1], N[2], 0, 0, -1)); this.i.push(id[0], id[1], id[2], id[0], id[2], id[3], id[0], id[2], id[1], id[0], id[3], id[2]); };
    for (let k = 0; k < n; k++) { const a = a0 + (k / n) * (a1 - a0), b = a0 + ((k + 1) / n) * (a1 - a0), m = (a + b) / 2; borde([[Math.cos(a) * r1, 0, Math.sin(a) * r1], [Math.cos(b) * r1, 0, Math.sin(b) * r1], [Math.cos(b) * r1, -alto, Math.sin(b) * r1], [Math.cos(a) * r1, -alto, Math.sin(a) * r1]], [Math.cos(m), 0, Math.sin(m)]); }
    for (const [a, s] of [[a0, 1], [a1, -1]]) borde([[Math.cos(a) * r0, 0, Math.sin(a) * r0], [Math.cos(a) * r1, 0, Math.sin(a) * r1], [Math.cos(a) * r1, -alto, Math.sin(a) * r1], [Math.cos(a) * r0, -alto, Math.sin(a) * r0]], [Math.sin(a) * s, 0, -Math.cos(a) * s]);
    return this;
  }
  // cuerpo de revolución sobre Y: perfil [[radio, y, nr, ny, cara]…] (cara: 1 tapa de arriba, -1 de abajo, 0 costado, 2 canto)
  giro(perfil, n, pat, r, esfera = false) {
    let antes = null;
    for (const [q, y, nr, ny, cara] of perfil) {
      const fila = [];
      if (cara === 0) { this.hu = Math.PI * r; this.hv = Math.max(...perfil.map((x) => Math.abs(x[1]))); } else { this.hu = this.hv = r; }
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const tapa = Math.abs(cara) === 1;
        fila.push(this.v(c * q, y, s * q, c * nr, ny, s * nr, tapa ? c * q : esfera ? k / n : (a - Math.PI) * r, tapa ? s * q : esfera ? y / r : y, cara === 2 ? -1 : pat));
      }
      if (antes && antes.cara === cara) for (let k = 0; k < n; k++) { const [p, p2] = [antes.fila[k], antes.fila[k + 1]], [t, t2] = [fila[k], fila[k + 1]]; this.i.push(p, t2, t, p, p2, t2); }
      antes = { fila, cara };
    }
  }
  listo() {
    const g = new THREE.BufferGeometry(), f = (l, n) => new THREE.BufferAttribute(new Float32Array(l), n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, (x) => Math.round(x * 127)), 3, true));
    const b = (l) => new THREE.BufferAttribute(Uint8Array.from(l, (x) => Math.round(Math.min(1, Math.sqrt(Math.max(0, x))) * 255)), 3, true); // en raíz: los oscuros no se escalonan
    g.setAttribute('color', b(this.c)); g.setAttribute('aC2', b(this.c2));
    g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('aD', f(this.d, 4));
    g.setIndex(this.cuantos > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}
const perfilCilindro = (r, h, b) => {
  const R = Math.SQRT1_2;
  const l = [[0, h, 0, 1, 1], [r - b, h, 0, 1, 1]];
  if (b > 0.004) l.push([r - b, h, 0, 1, 2], [r - b + b * R, h - b + b * R, R, R, 2], [r, h - b, 1, 0, 2]);
  l.push([r, h - b, 1, 0, 0], [r, b - h, 1, 0, 0]);
  if (b > 0.004) l.push([r, b - h, 1, 0, 2], [r - b + b * R, b - b * R - h, R, -R, 2], [r - b, -h, 0, -1, 2]);
  l.push([r - b, -h, 0, -1, -1], [0, -h, 0, -1, -1]);
  // la tapa cambia de perfil: el centro y el canto comparten cara, pero las filas de caras distintas no se unen
  return l;
};
const perfilEsfera = (r) => Array.from({ length: 15 }, (_, k) => { const a = Math.PI / 2 - (k / 14) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a), 0]; });
const perfilCapsula = (r, h) => {
  const l = [];
  for (let k = 0; k <= 5; k++) { const a = Math.PI / 2 - (k / 5) * (Math.PI / 2); l.push([Math.cos(a) * r, h + Math.sin(a) * r, Math.cos(a), Math.sin(a), 0]); }
  for (let k = 0; k <= 5; k++) { const a = -(k / 5) * (Math.PI / 2); l.push([Math.cos(a) * r, -h + Math.sin(a) * r, Math.cos(a), Math.sin(a), 0]); }
  return l;
};

// ---------- shader ----------
const VERT_DEF = /* glsl */`
attribute vec3 aC2; attribute vec4 aD;
varying vec3 vC2; varying vec4 vDat; varying vec2 vUvP;
`;
const FRAG_DEF = /* glsl */`
varying vec3 vC2; varying vec4 vDat; varying vec2 vUvP;
uniform float uT, uBrilla;
float gtBrillo = 0.0;
float bor(float d) { float w = fwidth(d) + 1e-5; return clamp(d / w + 0.5, 0.0, 1.0); }       // 0 afuera, 1 adentro, sin escalones
float raya(float x, float ancho) { float q = fract(x), w = fwidth(x) + 1e-5; return clamp((ancho * 0.5 - abs(q - 0.5)) / w + 0.5, 0.0, 1.0); }
float dibujo(int p, vec2 u, vec2 h, float extra) {
  if (p == 1) { vec2 q = u / 2.4; vec2 w = fwidth(q) + 1e-5; vec2 i = 2.0 * (abs(fract((q - 0.5 * w) * 0.5) - 0.5) - abs(fract((q + 0.5 * w) * 0.5) - 0.5)) / w; return 0.5 - 0.5 * i.x * i.y; }
  if (p == 2) return raya((u.x + u.y) / 1.9, 0.5);
  if (p == 3) { float r = length(u), a = atan(u.y, u.x); float s = raya(a / 6.2831853 * 14.0, 0.5) * bor(8.6 - r) * bor(r - 2.1); return max(s, bor(0.22 - abs(r - 8.75))); }
  if (p == 4) return raya(u.y / 1.7, 0.5);
  if (p == 5) return raya(u.y / 0.95, 0.42);
  if (p == 6) { float f = u.y / 1.05; float t = fract(sin(floor(f) * 91.7) * 43758.5), q = min(fract(f), 1.0 - fract(f)); return max(0.6 * t, bor(0.035 - q)); }
  if (p == 7) { vec2 q = h - abs(u); float m = bor(0.16 - min(q.x, q.y)); return max(m, max(raya(u.x / 0.62, 0.14), raya(u.y / 0.62, 0.14)) * 0.55); }
  if (p == 8) { float x = abs(u.x); float f = (u.y + x * 0.75) / 3.4; return raya(f, 0.36) * bor(min(h.x * 0.55, 2.4) - x); }
  if (p == 9) { float y = abs(u.y); float s = sign(u.x); float f = (abs(u.x) - y * 0.8) / 1.0; return raya(f - 0.2, 0.42) * bor(1.25 - y) * bor(h.x - 0.55 - abs(u.x)); }
  if (p == 10) { vec2 q = u / 1.7; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q) - 0.5; return bor(0.27 - length(f)); }
  if (p == 11) { float r = length(u), a = atan(u.y, u.x); float s = raya(a / 6.2831853 * 8.0, 0.5) * bor(h.x - 0.75 - r); return max(s, bor(0.18 - abs(r - h.x + 0.5))); }
  if (p == 12) { float x = abs(u.x); float f = (u.y - extra * uT + (extra > 0.0 ? -x : x) * 0.6) / 2.2; return raya(f, 0.34) * bor(h.x * 0.72 - x); }
  if (p == 13) { float x = h.x - abs(u.x); return raya((u.x + u.y) / 1.3, 0.5) * bor(1.0 - x); }
  if (p == 14) return raya(u.x / 1.335, 0.36);
  if (p == 15) { float a = abs(u.y); return max(raya(u.x * 6.0, 0.5) * bor(0.72 - a), bor(0.06 - abs(a - 0.78))); }
  if (p == 16) { vec2 q = h - abs(u); return max(bor(0.22 - abs(min(q.x, q.y) - 0.38)), bor(0.55 - length(u)) ); }
  if (p == 17) { float r = length(u); return max(bor(0.13 - abs(r - h.x * 0.76)), bor(h.x * 0.24 - r)); }
  if (p == 18) return raya((u.y + 0.45 * sin(u.x * 1.6)) / 2.6, 0.32) * 0.8;
  if (p == 19) { vec2 q = h - abs(u); float m = bor(0.2 - min(q.x, q.y)); vec2 c = u - vec2(0.0, 0.25); float a = atan(c.y, c.x) + 1.5708, r = length(c); float s = 0.62 + 0.2 * cos(a * 5.0 + 3.14159); m = max(m, bor(s - r)); return m; }
  return 0.0;
}
`;
const COLOR = /* glsl */`
#ifdef USE_COLOR
  vec3 gtA = vColor * vColor, gtB = vC2 * vC2;
#endif
  int gtP = int(vDat.x + 0.5);
  float gtM = gtP == 0 ? 0.0 : dibujo(gtP, vUvP, vDat.yz, vDat.w);
  diffuseColor.rgb *= mix(gtA, gtB, gtM);
`;
// Un borde de luz suave alrededor de todo: le da el aspecto de juguete de goma
const LUZ_BORDE = /* glsl */`
  { float gtR = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0); outgoingLight += diffuseColor.rgb * (gtR * gtR * gtR * 0.32); outgoingLight += diffuseColor.rgb * uBrilla * BRILLO; }
`;
const nuevo = (alta, x) => (alta ? new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0, envMapIntensity: 0.55, vertexColors: true, ...x }) : new THREE.MeshLambertMaterial({ vertexColors: true, ...x }));

/** Material de las piezas del recorrido (atributos de Molde). */
export function materialPista({ alta = true } = {}) {
  const m = nuevo(alta, {});
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = U.uT; s.uniforms.uBrilla = U.uBrilla;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_DEF).replace('#include <begin_vertex>', '#include <begin_vertex>\n vC2 = aC2; vDat = aD; vUvP = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_DEF).replace('#include <color_fragment>', COLOR)
      // en el tema de noche brillan los dibujos y los cantos
      .replace('#include <opaque_fragment>', LUZ_BORDE.replace('BRILLO', '(0.12 + 0.9 * gtM)') + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'pista' + alta;
  return m;
}
/** Material de los modelos de Blender (color por vértice). `salta`: las tribunas se mueven con la gente. */
export function materialAdorno({ alta = true, salta = false } = {}) {
  const m = nuevo(alta, {});
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = U.uT; s.uniforms.uBrilla = U.uBrilla; s.uniforms.uFiesta = U.uFiesta;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n uniform float uT, uFiesta;');
    if (salta) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float gtF = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
        transformed.y += abs(sin(uT * (3.2 + uFiesta * 3.0) + gtF)) * (0.12 + uFiesta * 0.5);
        transformed.x += sin(uT * 2.1 + gtF) * 0.06 * position.y;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform float uBrilla;')
      .replace('#include <opaque_fragment>', LUZ_BORDE.replace('BRILLO', '0.35') + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'adorno' + alta + salta;
  return m;
}
