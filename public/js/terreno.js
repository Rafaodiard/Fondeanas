// Materiales del suelo (terreno y calles) y del agua. Los usa world.js al armar la escena (solo en el cliente).
//
// Todo el detalle sale de UNA textura de ruido repetible armada al cargar (sin archivos que bajar):
//   R = manchas suaves · G = grano fino · B = pinceladas de pasto · A = grietas y piedras
// Cada material mezcla capas (tierra, arena, roca, nieve) según pesos por vértice; el ruido corre el borde de cada capa,
// así una playa o un camino termina en un borde irregular en vez de en triángulos de 4 m.
import * as THREE from 'three';
import { RELOJ } from './ambiente.js';

const TAM = 256;
let _ruido = null;
export function texturaRuido() {
  if (_ruido) return _ruido;
  let s = 9173;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const capa = (n) => { // ruido de valores con n celdas por lado, repetible
    const g = Float32Array.from({ length: n * n }, rnd), out = new Float32Array(TAM * TAM), f = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) {
      const u = (x / TAM) * n, v = (y / TAM) * n, i = Math.floor(u), j = Math.floor(v), a = f(u - i), b = f(v - j), i1 = (i + 1) % n, j1 = (j + 1) % n;
      out[y * TAM + x] = (g[j * n + i] * (1 - a) + g[j * n + i1] * a) * (1 - b) + (g[j1 * n + i] * (1 - a) + g[j1 * n + i1] * a) * b;
    }
    return out;
  };
  const c4 = capa(4), c8 = capa(8), c16 = capa(16), c32 = capa(32), c64 = capa(64), c128 = capa(128);
  // pinceladas: trazos cortos que se afinan, casi todos para el mismo lado
  const pasto = new Float32Array(TAM * TAM).fill(0.5);
  for (let n = 0; n < 3400; n++) {
    let x = rnd() * TAM, y = rnd() * TAM;
    const a = Math.PI / 2 + (rnd() - 0.5) * 1.5, L = 6 + rnd() * 9, tono = (rnd() - 0.45) * 0.75, dx = Math.cos(a), dy = Math.sin(a);
    for (let i = 0; i < L; i++, x += dx, y += dy) {
      const w = 1 - i / L;
      for (const [ox, p] of [[0, 1], [1, w * 0.8]]) {
        const k = ((Math.floor(y) % TAM + TAM) % TAM) * TAM + ((Math.floor(x + ox) % TAM + TAM) % TAM);
        pasto[k] += (0.5 + tono - pasto[k]) * 0.75 * p;
      }
    }
  }
  // grietas: distancia entre los dos puntos más cercanos de una grilla movida
  const G = 9, pts = Array.from({ length: G * G }, () => [rnd(), rnd()]), px = new Uint8Array(TAM * TAM * 4);
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) {
    const u = (x / TAM) * G, v = (y / TAM) * G, i = Math.floor(u), j = Math.floor(v);
    let d1 = 9, d2 = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const q = pts[((j + b + G) % G) * G + ((i + a + G) % G)], d = Math.hypot(i + a + q[0] - u, j + b + q[1] - v);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const k = y * TAM + x;
    px[k * 4] = 255 * Math.min(1, Math.max(0, (c4[k] * 0.45 + c8[k] * 0.3 + c16[k] * 0.17 + c32[k] * 0.08 - 0.5) * 1.6 + 0.5));
    px[k * 4 + 1] = 255 * (c64[k] * 0.6 + c128[k] * 0.4);
    px[k * 4 + 2] = 255 * Math.min(1, Math.max(0, pasto[k]));
    px[k * 4 + 3] = 255 * Math.min(1, (d2 - d1) * 2.6);
  }
  _ruido = new THREE.DataTexture(px, TAM, TAM, THREE.RGBAFormat);
  Object.assign(_ruido, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return _ruido;
}

const v3 = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

// Los defines SF_DETALLE (0, 1 o 2) cambian con la calidad: ver calidadSuelo().
const suelos = new Set();
const NIVEL = { suelo: 2, agua: 2 };
function registrar(mat, cual) {
  mat.defines = { ...(mat.defines || {}), SF_DETALLE: NIVEL[cual] };
  mat.userData.sfCual = cual;
  suelos.add(mat);
  return mat;
}
/** El mismo material sin brillos (Lambert): cuesta más o menos la mitad por píxel y el suelo, que es mate, se ve casi igual.
 *  Comparte el dibujo de las capas. Lo usan las calidades sin sombras (world.materialesSuelo). */
export function matMate(mat) {
  if (mat.userData.mate) return mat.userData.mate;
  const m = new THREE.MeshLambertMaterial({ color: mat.color, vertexColors: mat.vertexColors, transparent: mat.transparent, side: mat.side,
    polygonOffset: mat.polygonOffset, polygonOffsetFactor: mat.polygonOffsetFactor, polygonOffsetUnits: mat.polygonOffsetUnits });
  registrar(m, mat.userData.sfCual);
  m.onBeforeCompile = mat.onBeforeCompile;
  const clave = mat.customProgramCacheKey();
  m.customProgramCacheKey = () => clave + '-mate';
  return (mat.userData.mate = m);
}
/** Cambia el detalle del suelo y del agua (0 a 2). Solo recompila si cambió. */
export function calidadSuelo(suelo, agua) {
  NIVEL.suelo = suelo; NIVEL.agua = agua;
  for (const m of suelos) {
    const n = NIVEL[m.userData.sfCual];
    if (m.defines.SF_DETALLE !== n) { m.defines.SF_DETALLE = n; m.needsUpdate = true; }
  }
}
export function olvidarSuelos() { for (const m of suelos) m.dispose(); suelos.clear(); }

const VERT = (extra) => (sh) => {
  sh.uniforms.uRuido = { value: texturaRuido() };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNor;\n${extra.decl}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNor = normal;\n${extra.main}`);
};
// Relieve a partir de una altura calculada por píxel (solo detalle 2 y cerca).
const RELIEVE = `
#if SF_DETALLE > 1
  {
    vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition);
    float hx = dFdx(sfAlto), hy = dFdy(sfAlto);
    vec3 r1 = cross(py, normal), r2 = cross(normal, px);
    float det = dot(px, r1);
    vec3 gr = sign(det) * (hx * r1 + hy * r2);
    float cerca = 1.0 - smoothstep(18.0, 55.0, length(vViewPosition));
    if (cerca > 0.0) normal = normalize(mix(normal, normalize(abs(det) * normal + gr), cerca * 0.8));
  }
#endif`;

/** Terreno: color de base por vértice + capas de tierra, arena, roca y nieve (atributo `peso`). */
export function materialTerreno() {
  const mat = registrar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), 'suelo');
  mat.onBeforeCompile = (sh) => {
    VERT({ decl: 'attribute vec4 peso;\nvarying vec4 vPeso;', main: 'vPeso = peso;' })(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNor;\nvarying vec4 vPeso;\nuniform sampler2D uRuido;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 sp = vWPos.xz;
      vec4 n1 = texture2D(uRuido, sp * 0.0115), n2 = texture2D(uRuido, sp * 0.093 + n1.rg * 0.05);
      vec3 base = diffuseColor.rgb;
      float sfAlto = 0.0;
      // pasto: manchas grandes claras y oscuras, y pinceladas cerca
      base *= 0.80 + 0.36 * n1.r;
      base = mix(base, base * vec3(1.22, 1.08, 0.74), smoothstep(0.52, 0.72, n1.r * 0.55 + n2.r * 0.45) * 0.75);
      float traz = n2.b;
      #if SF_DETALLE > 0
        vec4 n3 = texture2D(uRuido, sp * 0.31);
        traz = mix(n3.b, n2.b, 0.35);
      #else
        vec4 n3 = n2;
      #endif
      base *= 0.76 + 0.48 * traz;
      sfAlto = traz * 0.05;
      float corre = (n2.r - 0.5) * 0.62 + (n3.g - 0.5) * 0.34;
      // tierra
      float w = smoothstep(0.38, 0.62, vPeso.y + corre * step(0.01, vPeso.y));
      vec3 tierra = mix(${v3('#a77f52')}, ${v3('#c39a66')}, n1.r * 0.5 + n3.g * 0.5) * (0.84 + 0.2 * smoothstep(0.0, 0.35, n3.a));
      base = mix(base, tierra, w); sfAlto = mix(sfAlto, n3.a * 0.03, w);
      // arena: ondas del viento
      w = smoothstep(0.36, 0.64, vPeso.x + corre * step(0.01, vPeso.x));
      float onda = sin(sp.x * 1.35 + sp.y * 2.3 + n1.r * 26.0 + n2.r * 5.0);
      vec3 arena = mix(${v3('#efd59a')}, ${v3('#fbeabd')}, n1.r * 0.6 + n3.g * 0.4) * (0.965 + 0.045 * onda);
      base = mix(base, arena, w); sfAlto = mix(sfAlto, onda * 0.012 + n3.g * 0.01, w);
      // roca en lo empinado: capas de colores según la altura, con grietas
      float pend = 1.0 - normalize(vWNor).y;
      w = smoothstep(0.40, 0.60, vPeso.z + corre * 0.55 * step(0.01, vPeso.z) + smoothstep(0.20, 0.42, pend) * 0.75);
      if (w > 0.001) {
        float lado = abs(vWNor.x) > abs(vWNor.z) ? vWPos.z : vWPos.x;
        vec4 r1 = texture2D(uRuido, vec2(lado * 0.055, vWPos.y * 0.11));
        float capa = fract((vWPos.y + n1.r * 7.0 + r1.r * 2.2) * 0.22);
        vec3 roca = mix(${v3('#7f8088')}, ${v3('#aba79f')}, smoothstep(0.0, 0.18, capa) * (1.0 - smoothstep(0.72, 1.0, capa)) * 0.7 + r1.r * 0.3);
        roca *= 0.66 + 0.40 * smoothstep(0.02, 0.30, r1.a);
        // la roca toma el tono del lugar (roja en la cantera)
        float rojo = smoothstep(1.7, 2.6, diffuseColor.r / max(diffuseColor.g, 0.01));
        roca = mix(roca, roca * vec3(1.30, 0.50, 0.32), rojo);
        base = mix(base, roca, w); sfAlto = mix(sfAlto, r1.a * 0.12 + smoothstep(0.0, 0.2, capa) * 0.1, w);
      }
      // nieve: no se queda en las paredes
      w = smoothstep(0.38, 0.62, vPeso.w + corre * step(0.01, vPeso.w) - smoothstep(0.26, 0.44, pend) * 0.7);
      vec3 nieve = mix(${v3('#c3d8ee')}, ${v3('#f7fbff')}, smoothstep(0.25, 0.6, n1.r * 0.6 + n2.r * 0.4));
      base = mix(base, nieve, w); sfAlto = mix(sfAlto, n2.r * 0.10, w);
      // arena mojada en la orilla
      base *= mix(0.72, 1.0, smoothstep(0.05, 0.75, vWPos.y + (n2.r - 0.5) * 0.5));
      diffuseColor.rgb = base;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + RELIEVE);
  };
  mat.customProgramCacheKey = () => 'sf-terreno-2';
  return mat;
}

// Tipos de calle (atributo `via`: x = de lado a lado -1..1, y = metros a lo largo, z = tipo, w = medio ancho en metros)
export const VIA = { asfalto: 0, vereda: 1, tierra: 2, arena: 3, nieve: 4, linea: 5 };
/** Calles: asfalto gastado, veredas de baldosas con cordón y huellas en la tierra, con el borde comido por el pasto. */
export function materialCalles() {
  const mat = registrar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }), 'suelo');
  mat.onBeforeCompile = (sh) => {
    VERT({ decl: 'attribute vec4 via;\nvarying vec4 vVia;', main: 'vVia = via;' })(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNor;\nvarying vec4 vVia;\nuniform sampler2D uRuido;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 sp = vWPos.xz;
      vec4 n1 = texture2D(uRuido, sp * 0.021), n2 = texture2D(uRuido, sp * 0.17);
      #if SF_DETALLE > 0
        vec4 n3 = texture2D(uRuido, sp * 0.62);
      #else
        vec4 n3 = n2;
      #endif
      vec3 base = diffuseColor.rgb;
      float tipo = floor(vVia.z + 0.5), lado = abs(vVia.x), borde = (1.0 - lado) * vVia.w; // metros hasta el borde
      float sfAlto = n3.g * 0.008;
      if (tipo < 0.5) { // asfalto: huellas de las ruedas, parches, grietas y borde claro
        base *= 0.86 + 0.20 * n1.r + 0.14 * (n3.g - 0.5);
        float huella = smoothstep(0.24, 0.0, abs(lado - 0.42));
        base *= 1.0 - 0.10 * huella;
        base = mix(base, base * 0.74, step(0.70, n1.r) * 0.8);
        float gr = texture2D(uRuido, sp * 0.043 + 0.37).a;
        base *= mix(0.68, 1.0, smoothstep(0.0, 0.05, gr + smoothstep(0.42, 0.6, n1.g) * 0.05));
        base = mix(base, ${v3('#8f8a80')}, smoothstep(0.35, 0.05, borde + (n2.r - 0.5) * 0.4) * 0.65);
      } else if (tipo < 1.5) { // vereda
        vec2 q = sp / 1.25, f = abs(fract(q) - 0.5);
        float junta = smoothstep(0.5, 0.475, max(f.x, f.y));
        float baldosa = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453);
        base *= (0.90 + 0.12 * baldosa + 0.08 * (n2.r - 0.5)) * mix(0.72, 1.0, junta);
        base = mix(base, ${v3('#efe8da')}, smoothstep(0.36, 0.30, borde) * 0.8);   // cordón
        base *= mix(0.72, 1.0, smoothstep(0.0, 0.05, abs(borde - 0.36)));
        sfAlto = junta * 0.02;
      } else if (tipo > 4.5) { // pintura gastada
        if (n3.g + n2.r * 0.5 < 0.44) discard;
      } else { // tierra, arena y nieve pisada: dos huellas y borde comido
        if (borde < (n2.r - 0.30) * 1.5 + (n3.b - 0.5) * 0.5) discard;
        float huella = smoothstep(0.20, 0.05, abs(lado - 0.40));
        base *= 0.84 + 0.24 * n1.r + 0.12 * (n3.g - 0.5);
        base *= 1.0 - 0.13 * huella;
        base *= mix(0.80, 1.0, smoothstep(0.0, 0.22, n3.a + (tipo > 2.5 ? 0.3 : 0.0)));
        sfAlto = n3.a * 0.02 - huella * 0.02;
      }
      diffuseColor.rgb = base;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + RELIEVE);
  };
  mat.customProgramCacheKey = () => 'sf-calles-2';
  return mat;
}

// ---------- Agua ----------
const CIELO_AGUA = v3('#a9d8f2');
/** Mar: turquesa en la orilla y azul hondo, bandas de espuma que llegan a la playa, reflejo del cielo y destellos. */
export function materialMar({ htex, half, cell, N }) {
  const mat = registrar(new THREE.MeshStandardMaterial({ color: '#2a9fd6', transparent: true, roughness: 0.22, metalness: 0 }), 'agua');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: RELOJ, uRuido: { value: texturaRuido() }, uHeight: { value: htex }, uHalf: { value: half }, uCell: { value: cell }, uN: { value: N } });
    agua(sh, `
      vec2 wuv = ((vAgW.xz + uHalf) / uCell + 0.5) / uN;
      float inside = step(0.0, wuv.x) * step(wuv.x, 1.0) * step(0.0, wuv.y) * step(wuv.y, 1.0);
      vec4 hs = texture2D(uHeight, clamp(wuv, 0.0, 1.0));
      float depth = mix(20.0, hs.r * 24.0 - 4.0, inside), swampW = hs.g * inside;`, `
      vec3 wc = mix(${v3('#5fe0d2')}, ${v3('#1fa6cf')}, smoothstep(0.0, 3.2, depth));
      wc = mix(wc, ${v3('#0f63ad')}, smoothstep(2.5, 13.0, depth));
      wc = mix(wc, ${v3('#5f7440')}, swampW * 0.85);
      wc *= 0.90 + 0.20 * a1.r;
      float corre = (a2.r - 0.5) * 0.7;
      // dos bandas que avanzan hacia la orilla y la línea fija del borde
      float ola = fract(depth * 0.55 + uTime * 0.11 + a1.r * 0.5);
      float banda = smoothstep(0.80, 0.90, ola) * smoothstep(1.0, 0.95, ola) * (1.0 - smoothstep(0.8, 2.6, depth)) * smoothstep(0.32, 0.5, a2.r + 0.12);
      float foam = max(1.0 - smoothstep(0.10, 0.34 + 0.12 * sin(uTime * 0.9 + vAgW.x * 0.07), depth + corre * 0.45), banda * 0.85);
      foam *= 1.0 - swampW;
      alfa = mix(0.50, 0.94, smoothstep(0.0, 5.0, depth));
      alfa = max(alfa, swampW * 0.86);`, 'uniform sampler2D uHeight; uniform float uHalf, uCell, uN;\n');
  };
  mat.customProgramCacheKey = () => 'sf-mar-2';
  return mat;
}
/** Río: la profundidad viene por vértice (`hondo`), con espuma contra las orillas y la corriente a lo largo. */
export function materialRio() {
  const mat = registrar(new THREE.MeshStandardMaterial({ color: '#45b6e3', transparent: true, roughness: 0.2, metalness: 0 }), 'agua');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: RELOJ, uRuido: { value: texturaRuido() } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 rio;\nvarying vec4 vRio;').replace('#include <project_vertex>', '#include <project_vertex>\nvRio = rio;');
    agua(sh, 'float depth = vRio.x;', `
      vec4 co = texture2D(uRuido, vec2(vRio.z * 0.16, vRio.y * 0.035 - uTime * 0.045));
      vec3 wc = mix(${v3('#6fdcd6')}, ${v3('#2490c4')}, smoothstep(0.0, 1.3, depth));
      wc *= 0.88 + 0.24 * co.r;
      float foam = 1.0 - smoothstep(0.05, 0.22, depth + (a2.r - 0.5) * 0.25);
      foam = max(foam, smoothstep(0.66, 0.74, co.b * 0.6 + co.r * 0.4) * 0.55 * (0.35 + vRio.w));
      alfa = mix(0.45, 0.88, smoothstep(0.0, 1.0, depth));
      ver = smoothstep(0.0, 0.6, vRio.w); // se apaga al llegar a la ciénaga
      wc = mix(${v3('#5f7440')}, wc, ver);`, 'varying vec4 vRio;\n');
  };
  mat.customProgramCacheKey = () => 'sf-rio-2';
  return mat;
}
function agua(sh, antes, color, decl) {
  sh.vertexShader = 'varying vec3 vAgW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vAgW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = `varying vec3 vAgW;\nuniform float uTime;\nuniform sampler2D uRuido;\nfloat gEspuma = 0.0;\n${decl}` + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      ${antes}
      vec4 a1 = texture2D(uRuido, vAgW.xz * 0.006 + uTime * 0.0012), a2 = texture2D(uRuido, vAgW.xz * 0.085 + vec2(uTime * 0.011, -uTime * 0.008));
      float alfa = 1.0, ver = 1.0;
      ${color}
      gEspuma = clamp(foam, 0.0, 1.0);
      #if SF_DETALLE > 0
        // de costado se ve el cielo reflejado; de arriba, el fondo
        float fr = pow(1.0 - clamp(normalize(cameraPosition - vAgW).y, 0.0, 1.0), 4.0);
        wc = mix(wc, ${CIELO_AGUA}, fr * 0.42);
        alfa = max(alfa, fr * 0.9);
      #endif
      diffuseColor.rgb = mix(wc, vec3(0.93, 0.98, 1.0), gEspuma);
      diffuseColor.a = clamp(alfa + gEspuma * 0.5, 0.0, 1.0) * ver;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.95, gEspuma);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float dv = length(vViewPosition), fade = 1.0 - smoothstep(60.0, 420.0, dv);
        vec2 g = vec2(0.31, 0.12) * cos(dot(vAgW.xz, vec2(0.31, 0.12)) + uTime * 1.5) * 0.10 + vec2(-0.11, 0.38) * cos(dot(vAgW.xz, vec2(-0.11, 0.38)) + uTime * 1.8) * 0.08;
        #if SF_DETALLE > 0
          vec4 o1 = texture2D(uRuido, vAgW.xz * 0.045 + vec2(uTime * 0.012, uTime * 0.007)), o2 = texture2D(uRuido, vAgW.zx * 0.062 - vec2(uTime * 0.010, -uTime * 0.013));
          g += (vec2(o1.r + o2.g, o1.g + o2.r) - 1.0) * 0.34;
        #endif
        g *= fade * (1.0 - gEspuma * 0.6);
        normal = normalize((viewMatrix * vec4(normalize(vec3(-g.x, 1.0, -g.y)), 0.0)).xyz);
      }`);
}
