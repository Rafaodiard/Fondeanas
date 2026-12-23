// Pasto, flores y juncos alrededor de la cámara. Todo se resuelve en la placa: hay una grilla fija de matas que acompaña
// a la cámara (cada mata salta de a una vuelta entera, así siempre cae en los mismos lugares del mapa) y el shader la
// apoya en el terreno, la tiñe con el color del suelo y la saca de donde no va. No choca ni tapa disparos.
//
// Dos texturas chicas con datos del mapa:
//   uSuelo (una muestra por vértice del terreno, flotantes): altura
//   uMapa  (1 píxel por metro): rgb = color del pasto, a = cuánto pasto crece (0 en calles, casas, arena, roca y agua)
import * as THREE from 'three';
import { RELOJ } from './ambiente.js';
import { texturaRuido } from './terreno.js';

const LADO_MAPA = 1200;

// Mata: hojas finas de dos caras que nacen juntas y se abren. x,z = lugar en la mata; y = altura (0 a 1).
function geoMata(hojas, ancho, abre, pisos) {
  const p = [], q = [];
  for (let i = 0; i < hojas; i++) {
    const a = i * 2.4, r = 0.10 + (i % 3) * 0.09, bx = Math.cos(a) * r, bz = Math.sin(a) * r, giro = a * 1.7, ux = Math.cos(giro) * ancho, uz = Math.sin(giro) * ancho, h = 0.72 + ((i * 7) % 5) * 0.09;
    const en = (t) => [bx + Math.cos(a) * abre * t * t, h * t, bz + Math.sin(a) * abre * t * t];
    for (let k = 0; k < pisos; k++) {
      const t0 = k / pisos, t1 = (k + 1) / pisos, A = en(t0), B = en(t1), w0 = 1 - t0 * t0, w1 = 1 - t1 * t1;
      const a0 = [A[0] - ux * w0, A[1], A[2] - uz * w0], a1 = [A[0] + ux * w0, A[1], A[2] + uz * w0], b0 = [B[0] - ux * w1, B[1], B[2] - uz * w1], b1 = [B[0] + ux * w1, B[1], B[2] + uz * w1];
      p.push(...a0, ...a1, ...b1); q.push(0, 0, 0);
      if (k < pisos - 1) { p.push(...a0, ...b1, ...b0); q.push(0, 0, 0); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('petalo', new THREE.Float32BufferAttribute(q, 1));
  return g;
}
// Flor: tallo y cinco pétalos; petalo = 1 en los pétalos y 2 en el centro.
function geoFlor() {
  const p = [], q = [];
  for (const [ox, oz, h, s] of [[0, 0, 0.95, 0.115], [0.24, 0.12, 0.7, 0.095], [-0.14, 0.22, 0.8, 0.1]]) {
    p.push(ox - 0.012, 0, oz, ox + 0.012, 0, oz, ox, h, oz); q.push(0, 0, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283, d = 0.57, P = (b, r, y) => [ox + Math.cos(b) * r, h + y, oz + Math.sin(b) * r];
      const c = P(a, s * 0.1, 0), u = P(a - d, s * 1.15, 0.05), w = P(a + d, s * 1.15, 0.05);
      p.push(...c, ...w, ...u); q.push(1, 1, 1);
    }
    for (let i = 0; i < 3; i++) { const a = i * 2.094; p.push(ox, h + 0.05, oz, ox + Math.cos(a + 2.094) * s * 0.55, h + 0.025, oz + Math.sin(a + 2.094) * s * 0.55, ox + Math.cos(a) * s * 0.55, h + 0.025, oz + Math.sin(a) * s * 0.55); q.push(2, 2, 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('petalo', new THREE.Float32BufferAttribute(q, 1));
  return g;
}

// tipo 0 = pasto, 1 = flores, 2 = juncos (orillas de la ciénaga y del río). radio = fracción del radio pedido: cerca hay
// matas chicas y tupidas; más allá
// (desde), menos matas pero más anchas, de una cara por hoja. Con el radio de Alta (60 m) son
// unos 150 mil triángulos en total (180 mil con juncos), en 4 o 5 llamadas.
const CAPAS = [
  { tipo: 0, geo: () => geoMata(6, 0.026, 0.22, 2), paso: 0.58, alto: 0.36, radio: 0.27, ancho: 1 },
  { tipo: 0, geo: () => geoMata(7, 0.04, 0.34, 1), paso: 0.95, alto: 0.36, radio: 0.55, ancho: 1.2, desde: 0.14 },
  { tipo: 0, geo: () => geoMata(6, 0.075, 0.5, 1), paso: 1.6, alto: 0.38, radio: 1, ancho: 1.7, desde: 0.34 },
  { tipo: 1, geo: geoFlor, paso: 1.4, alto: 0.46, radio: 0.36, ancho: 1 },
  { tipo: 2, geo: () => geoMata(5, 0.032, 0.16, 2), paso: 1.7, alto: 1.4, radio: 0.65, ancho: 1 },
];
const CELDA_JUNCO = 40; // m: grilla gruesa para no mandar los juncos donde no hay ninguno cerca

export class Pasto {
  constructor(scene, world) {
    this.jugador = { value: new THREE.Vector3(0, -99, 0) };
    this.suelo = new THREE.DataTexture(world.heights, world.N, world.N, THREE.RedFormat, THREE.FloatType);
    this.suelo.minFilter = this.suelo.magFilter = THREE.NearestFilter; this.suelo.needsUpdate = true;
    this.mapa = mapaPasto(world);
    this.juncos = this.mapa.userData.juncos;
    this.capas = [];
    this.r = -1;
    for (const c of CAPAS) {
      const U = {
        uTime: RELOJ, uSuelo: { value: this.suelo }, uMapa: { value: this.mapa }, uRuido: { value: texturaRuido() }, uJug: this.jugador,
        uCam: { value: new THREE.Vector3() }, uRadio: { value: 1 }, uLado: { value: 1 },
      };
      const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
          attribute float petalo; attribute vec2 lugar;
          uniform sampler2D uSuelo, uMapa, uRuido; uniform vec3 uCam, uJug; uniform float uTime, uRadio, uLado;
          varying vec3 vCol;
          float az(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          // la misma altura que los triángulos del terreno (world.js, terrainHeight)
          float altura(vec2 w) {
            vec2 g = clamp((w + ${(world.size / 2).toFixed(1)}) / ${world.cell.toFixed(4)}, 0.0, ${(world.N - 1.001).toFixed(3)}); ivec2 i = ivec2(floor(g)); vec2 f = g - floor(g);
            float b = texelFetch(uSuelo, i + ivec2(1, 0), 0).r, d = texelFetch(uSuelo, i + ivec2(0, 1), 0).r;
            if (f.x + f.y <= 1.0) { float a = texelFetch(uSuelo, i, 0).r; return a + (b - a) * f.x + (d - a) * f.y; }
            float e = texelFetch(uSuelo, i + ivec2(1, 1), 0).r; return e + (d - e) * (1.0 - f.x) + (b - e) * (1.0 - f.y);
          }`)
          .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
          .replace('#include <begin_vertex>', `
          vec2 celda = lugar + floor((uCam.xz - lugar) / uLado + 0.5) * uLado; // el lugar fijo del mapa más cercano a la cámara
          float r1 = az(celda), r2 = az(celda + 17.3), r3 = az(celda - 41.7);
          vec2 w = celda + (vec2(r1, r2) - 0.5) * ${(c.paso * 0.95).toFixed(3)};
          vec4 m = textureLod(uMapa, w / ${world.size.toFixed(1)} + 0.5, 0.0);
          vec4 n1 = textureLod(uRuido, w * 0.0115, 0.0), n2 = textureLod(uRuido, w * 0.093 + n1.rg * 0.05, 0.0);
          float d = distance(w, uCam.xz), lejos = 1.0 - smoothstep(uRadio * 0.62, uRadio, d);
          ${c.desde ? `lejos *= smoothstep(uRadio * ${(c.desde / c.radio * 0.8).toFixed(3)}, uRadio * ${(c.desde / c.radio * 1.4).toFixed(3)}, d); // más cerca alcanza con las matas chicas` : ''}
          ${c.tipo === 0 ? `float hay = step(r3 * 0.85 + 0.06, m.a); float esc = ${c.alto} * (0.6 + 0.6 * n2.r + 0.3 * r2) * (0.6 + 0.4 * m.a);`
      : c.tipo === 1 ? `float mancha = textureLod(uRuido, w * 0.0063 + 0.31, 0.0).r; float hay = step(0.62, m.a) * step(r3, smoothstep(0.5, 0.64, mancha) * 0.8); float esc = ${c.alto} * (0.75 + 0.5 * r2);`
        : `float hay = step(0.02, m.a) * (1.0 - step(0.055, m.a)) * step(r3, smoothstep(0.42, 0.58, n1.r)); float esc = ${c.alto} * (0.6 + 0.7 * r2);`}
          esc *= hay * lejos;
          float ca = cos(r1 * 6.283), sa = sin(r1 * 6.283);
          vec3 transformed = position; transformed.xz = mat2(ca, sa, -sa, ca) * transformed.xz;
          float ab = ${c.tipo === 2 ? '0.75' : `(${(0.9 * c.ancho).toFixed(2)} + ${(0.4 * c.ancho).toFixed(2)} * r3)`} * step(0.001, esc);
          transformed *= vec3(ab, esc, ab);
          float t = position.y, viento = 0.6 + 0.4 * sin(uTime * 0.45 + w.x * 0.02 + w.y * 0.013);
          transformed.xz += (vec2(sin(uTime * 1.7 + w.x * 0.55 + w.y * 0.2), cos(uTime * 1.4 + w.y * 0.5)) * 0.13 + 0.06) * viento * t * t * esc * 1.4;
          vec2 dj = w - uJug.xz; float pisa = (1.0 - smoothstep(0.25, 1.05, length(dj))) * step(abs(uJug.y - altura(w)), 1.2);
          transformed.xz += normalize(dj + 0.001) * pisa * t * 0.35; transformed.y *= 1.0 - pisa * 0.6;
          transformed += vec3(w.x, altura(w) - 0.03, w.y);
          // el pie toma el color del suelo (misma cuenta que terreno.js) y la punta va más clara
          vec3 suelo = m.rgb * m.rgb * (0.80 + 0.36 * n1.r);
          suelo = mix(suelo, suelo * vec3(1.22, 1.08, 0.74), smoothstep(0.52, 0.72, n1.r * 0.55 + n2.r * 0.45) * 0.75);
          vCol = suelo * mix(0.80, 1.42 + 0.25 * (r2 - 0.5), t);
          ${c.tipo === 1 ? `if (petalo > 0.5) { float k = az(floor(w / 14.0)); vCol = petalo > 1.5 ? vec3(0.95, 0.62, 0.08) : k < 0.25 ? vec3(0.95, 0.93, 0.86) : k < 0.5 ? vec3(0.95, 0.68, 0.10) : k < 0.75 ? vec3(0.52, 0.30, 0.86) : vec3(0.92, 0.24, 0.30); }` : ''}
          ${c.tipo === 2 ? 'vCol = mix(vec3(0.10, 0.20, 0.06), vec3(0.42, 0.50, 0.16), t);' : ''}`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;')
          .replace('#include <color_fragment>', 'diffuseColor.rgb = vCol;')
          .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;');
      };
      mat.customProgramCacheKey = () => `sf-pasto-${c.tipo}-${c.paso}`;
      const geo = c.geo(), ig = new THREE.InstancedBufferGeometry();
      for (const a in geo.attributes) ig.setAttribute(a, geo.attributes[a]);
      const malla = new THREE.Mesh(ig, mat);
      malla.frustumCulled = false; malla.receiveShadow = true; malla.castShadow = false; malla.visible = false;
      malla.userData.dinamica = true; malla.raycast = () => {}; malla.name = 'pasto';
      scene.add(malla);
      this.capas.push({ ...c, malla, U });
    }
  }

  // Grilla de matas para un radio (0 = sin pasto).
  medir(radio) {
    this.r = radio;
    for (const c of this.capas) {
      const R = radio * c.radio, n = Math.ceil((R * 2) / c.paso), lado = n * c.paso, l = [];
      c.malla.visible = radio > 0;
      if (!radio) continue;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) l.push(i * c.paso, j * c.paso);
      const viejo = c.malla.geometry, g = new THREE.InstancedBufferGeometry();
      for (const a of ['position', 'petalo']) g.setAttribute(a, viejo.attributes[a]);
      g.setAttribute('lugar', new THREE.InstancedBufferAttribute(new Float32Array(l), 2));
      g.instanceCount = l.length / 2;
      c.malla.geometry = g; viejo.dispose();
      c.U.uRadio.value = R; c.U.uLado.value = lado;
    }
  }

  actualizar(cam, radio, jugador) {
    if (radio !== this.r) this.medir(radio);
    if (!radio) return;
    for (const c of this.capas) {
      c.U.uCam.value.copy(cam);
      if (c.tipo === 2) c.malla.visible = this.hayJuncos(cam.x, cam.z, c.U.uRadio.value);
    }
    if (jugador) this.jugador.value.copy(jugador);
  }

  hayJuncos(x, z, r) {
    const I = (v) => Math.floor((v + LADO_MAPA / 2) / CELDA_JUNCO);
    for (let j = I(z - r); j <= I(z + r); j++) for (let i = I(x - r); i <= I(x + r); i++) if (this.juncos.has(j * 1000 + i)) return true;
    return false;
  }

  /** Triángulos que se mandan a la placa por cuadro. */
  get triangulos() { return this.capas.reduce((n, c) => n + (c.malla.visible ? (c.malla.geometry.attributes.position.count / 3) * c.malla.geometry.instanceCount : 0), 0); }

  liberar() { this.suelo.dispose(); this.mapa.dispose(); for (const c of this.capas) { c.malla.geometry.dispose(); c.malla.material.dispose(); } }
}

// Color del pasto (raíz cuadrada, para no perder tonos en 8 bits) y cuánto crece en cada metro del mapa.
function mapaPasto(world) {
  const L = LADO_MAPA, half = world.size / 2, esc = world.size / L, px = new Uint8Array(L * L * 4), { N, cell } = world;
  const V = new Float32Array(N * N * 4), c = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = -half + i * cell, z = -half + j * cell, y = world.heights[k], pend = world.slopeAt(x, z);
    const [arena, tierra, roca, nieve] = world.capasSuelo(x, z, y, 0, c), pant = world.swamp(x, z);
    V[k * 4] = Math.sqrt(c.r); V[k * 4 + 1] = Math.sqrt(c.g); V[k * 4 + 2] = Math.sqrt(c.b);
    const seco = Math.min(1, Math.max(0, (y - 0.35) / 0.5));
    V[k * 4 + 3] = Math.max(0, 1 - 1.9 * Math.max(arena, tierra, nieve, roca, Math.min(1, pend * 0.75))) * seco;
    // junco: 0,04 en la orilla de la ciénaga y del río
    const d = world.gridVal(world.riverDist, x, z);
    if ((pant > 0.25 && y > -0.9 && y < 0.3) || (d > 5 && d < 7.5 && y > 0.4 && y < 16 && pend < 0.3 && roca < 0.3)) V[k * 4 + 3] = -1;
  }
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const u = Math.min(N - 1.001, ((i + 0.5) * esc) / cell), v = Math.min(N - 1.001, ((j + 0.5) * esc) / cell), a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, k = (b * N + a) * 4, o = (j * L + i) * 4;
    const mez = (q) => (V[k + q] * (1 - f) + V[k + 4 + q] * f) * (1 - g) + (V[k + N * 4 + q] * (1 - f) + V[k + N * 4 + 4 + q] * f) * g;
    for (let q = 0; q < 3; q++) px[o + q] = Math.round(mez(q) * 255);
    const w = mez(3), cerca = V[((g > 0.5 ? b + 1 : b) * N + (f > 0.5 ? a + 1 : a)) * 4 + 3];
    px[o + 3] = cerca < 0 ? 10 : Math.round(Math.min(1, Math.max(0, w)) * 255);
  }
  // sin pasto: calles, plazoletas y lo que ocupa cada estructura cerca del piso
  const borrar = (x0, z0, x1, z1, dentro) => {
    const I = (v) => Math.floor((v + half) / esc);
    for (let j = Math.max(0, I(z0)); j <= Math.min(L - 1, I(z1)); j++) for (let i = Math.max(0, I(x0)); i <= Math.min(L - 1, I(x1)); i++) if (!dentro || dentro((i + 0.5) * esc - half, (j + 0.5) * esc - half)) px[(j * L + i) * 4 + 3] = 0;
  };
  const disco = (x, z, r) => borrar(x - r, z - r, x + r, z + r, (a, b) => (a - x) ** 2 + (b - z) ** 2 < r * r);
  for (const rb of world.ribbons) for (let i = 0; i < rb.pts.length - 1; i++) {
    const [ax, az] = rb.pts[i], [bx, bz] = rb.pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let k = 0; k <= n; k++) disco(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, rb.w / 2 + 0.45);
  }
  for (const p of world.plazas) disco(p.x, p.z, p.r + 0.6);
  for (const s of world.sol.list) {
    const y = world.terrainHeight((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2);
    if (s.y0 < y + 0.7 && s.y1 > y - 0.3) borrar(s.x0 - 0.3, s.z0 - 0.3, s.x1 + 0.3, s.z1 + 0.3);
  }
  for (const c of world.circles) if (c.res === 'rock') disco(c.x, c.z, c.r * 0.8);
  const juncos = new Set();
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (px[(j * L + i) * 4 + 3] === 10) juncos.add(Math.floor((j * esc) / CELDA_JUNCO) * 1000 + Math.floor((i * esc) / CELDA_JUNCO));
  const t = new THREE.DataTexture(px, L, L, THREE.RGBAFormat);
  t.userData = { juncos };
  t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}
