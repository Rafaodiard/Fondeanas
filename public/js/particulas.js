// Motor de partículas de los tres juegos (Fortnine, Kartazo y Gran Tropezón).
//
// - Cada partícula se escribe UNA vez, al nacer: el movimiento (velocidad, roce, gravedad), el tamaño, el color, el giro y
//   cómo se deshace los calcula la placa de video a partir de la hora de nacimiento. En el procesador no hay nada por
//   cuadro, y a la placa solo se suben las que nacieron desde el cuadro anterior.
// - Todas las de un sistema son una sola llamada de dibujo, con tope: si se llena, la nueva pisa a la más vieja.
// - Las formas (humo con volumen, fuego, chispas, estrellas, anillos, esquirlas, hojas…) salen de una sola textura que se
//   arma acá al cargar, sin archivos.
// - `suma` va de 0 (tapa, como el humo) a 1 (suma luz, como una chispa): se mezclan las dos cosas en el mismo dibujo.
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Formas. En cada casilla: rojo = cuánto hay (y en qué orden se deshace), verde y azul = hacia dónde mira la superficie
// (para darle luz al humo), alfa = claridad (en las que suman, qué tan blanco es el centro).
// El largo de las que se estiran va en vertical, con la punta para arriba.
export const NOMBRES = ['brillo', 'punto', 'humo', 'humo2', 'fuego', 'chispa', 'estrella', 'anillo', 'boca', 'flor', 'esquirla', 'trozo', 'hoja', 'papel', 'gota', 'mas',
  'hexa', 'quemado', 'agujero', 'raya', 'onda', 'pasto', 'cuadro', 'astilla', 'estrella5', 'burbuja', 'electrico', 'bruma', 'fuego2', 'corona', 'haz', 'golpe'];
export const F = Object.fromEntries(NOMBRES.map((n, i) => [n, i]));
const COLS = 8, FILAS = 4;

const pinza = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const paso = (a, b, v) => { const t = pinza((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const azarFijo = (s) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function ruido(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const nube = (x, y) => ruido(x, y) * 0.55 + ruido(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + ruido(x * 4.3 + 1, y * 4.3 + 9) * 0.15;

// Montón de bollos: en cada punto gana el que más sobresale, y su curva da la luz (como las nubes de ambiente.js).
function bollos(semilla, n, abre, r0, r1) {
  const rnd = azarFijo(semilla), l = [[0, 0, r1]];
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rnd() * 0.7, d = abre * (0.7 + rnd() * 0.3); l.push([Math.cos(a) * d, Math.sin(a) * d, r0 + (r1 - r0) * rnd() * 0.7]); }
  return l;
}
function humo(semilla, n, abre, r0, r1, aspero) {
  const l = bollos(semilla, n, abre, r0, r1);
  return (x, y) => {
    const dx = (nube(x * 3 + semilla, y * 3) - 0.5) * aspero, dy = (nube(x * 3, y * 3 + semilla) - 0.5) * aspero, px = x + dx, py = y + dy;
    let h = 0, nx = 0, ny = 0;
    for (const [cx, cy, r] of l) { const a = (px - cx) / r, b = (py - cy) / r, d = a * a + b * b; if (d < 1) { const z = Math.sqrt(1 - d) * r; if (z > h) { h = z; nx = a; ny = b; } } }
    if (h <= 0) return [0, 0, 0, 1];
    // primero se deshace por los bordes y por los huecos del ruido
    return [pinza(h / r1 * 0.72 + (nube(x * 4.5 + 20, y * 4.5 + semilla) - 0.42) * 0.75, 0.04), nx, ny, 1];
  };
}
const poligono = (x, y, r, ps) => { let d = 1e9; for (let i = 0; i < ps.length; i++) { const [ax, ay] = ps[i], [bx, by] = ps[(i + 1) % ps.length], l = Math.hypot(bx - ax, by - ay); d = Math.min(d, ((bx - ax) * (y - ay * r) - (by - ay) * (x - ax * r)) / l); } return d; }; // distancia al borde (adentro > 0)
const puntas = (x, y, n, hondo, giro = 0) => { const a = Math.atan2(y, x) + giro, k = Math.abs(((a / 6.28319 * n) % 1 + 1) % 1 - 0.5) * 2; return 1 - hondo * (1 - k); };

const FORMAS = {
  brillo: (x, y, r) => { const d = Math.max(0, 1 - r); return [d * d * (1.6 - 0.6 * d), 0, 0, paso(0.55, 1, d)]; },
  punto: (x, y, r) => [paso(0.92, 0.6, r), 0, 0, paso(0.7, 0.1, r)],
  humo: humo(11, 8, 0.44, 0.3, 0.5, 0.22),
  humo2: humo(37, 6, 0.4, 0.34, 0.54, 0.28),
  fuego: humo(5, 9, 0.42, 0.24, 0.5, 0.6),
  fuego2: humo(71, 7, 0.4, 0.26, 0.52, 0.75),
  bruma: (x, y, r) => { const d = Math.max(0, 1 - r); return [d * d * (0.5 + nube(x * 2 + 4, y * 2)), 0, 0, 1]; },
  chispa: (x, y) => { const k = (y + 1) / 2, w = 0.62 * Math.pow(k, 0.8) * Math.sqrt(pinza((1 - k) * 5)) + 0.02, d = pinza(1 - Math.abs(x) / w) * paso(0, 0.25, k); return [d, 0, 0, d * k]; },
  raya: (x, y) => { const d = Math.exp(-x * x * 9) * paso(1, 0.35, Math.abs(y)) * paso(1, 0.75, Math.abs(x)); return [d, 0, 0, d * d]; },
  estrella: (x, y, r) => { const k = Math.sqrt(Math.abs(x)) + Math.sqrt(Math.abs(y)), d = pinza((1 - k) * 2.6), g = Math.max(0, 1 - r * 1.7); return [Math.max(d, g * g * 0.8), 0, 0, pinza(d * 1.4)]; },
  estrella5: (x, y, r) => { const a = Math.atan2(x, y) / 6.28319 * 5, k = Math.abs(((a % 1) + 1) % 1 - 0.5) * 2, R = 0.42 + 0.46 * k * k * (1.6 - 0.6 * k); return [paso(R + 0.02, R - 0.05, r), 0, 0, 0.72 + 0.28 * paso(R * 0.95, R * 0.7, r)]; },
  anillo: (x, y, r) => { const b = Math.exp(-(((r - 0.84) / 0.06) ** 2)), i = r < 0.84 ? (r / 0.84) ** 5 * 0.45 : 0; return [pinza(b + i), 0, 0, b]; },
  onda: (x, y, r) => { const f = r + (nube(x * 3, y * 3) - 0.5) * 0.12, b = Math.exp(-(((f - 0.78) / 0.09) ** 2)), c = 0.5 * Math.exp(-(((f - 0.5) / 0.06) ** 2)); return [pinza(b + c) * paso(1, 0.93, r), 0, 0, 1]; },
  corona: (x, y, r) => { const f = r + (nube(x * 4 + 9, y * 4) - 0.5) * 0.3, d = paso(0.42, 0.72, f) * paso(0.98, 0.8, f); return [d * (0.45 + 0.75 * nube(x * 6, y * 6 + 5)), x, y, 1]; },
  boca: (x, y) => { const k = (y + 1) / 2, w = (0.16 + 0.62 * Math.sin(Math.pow(k, 0.62) * 3.0)) * (0.8 + 0.4 * ruido(k * 7, 3)), d = pinza((1 - Math.abs(x) / Math.max(0.02, w)) * 1.8) * paso(1, 0.72, k); return [d, 0, 0, d * paso(0.95, 0.2, k)]; },
  flor: (x, y, r) => { const R = 0.94 * Math.max(puntas(x, y, 5, 0.68, 0.3), puntas(x, y, 3, 0.62, 1.1) * 0.8), d = pinza((1 - r / R) * 2.2); return [d, 0, 0, pinza(d * 1.2 - 0.1)]; },
  golpe: (x, y, r) => { const R = 0.95 * puntas(x, y, 9, 0.42, 0.2) * (0.86 + 0.14 * Math.sin(Math.atan2(y, x) * 4 + 1)); return [paso(R + 0.02, R - 0.05, r), 0, 0, r < R * 0.68 ? 1 : 0.55]; },
  esquirla: (x, y) => { const d = poligono(x, y, 1, [[-0.5, -0.75], [0.55, -0.45], [0.1, 0.9]]); return [paso(0, 0.05, d), 0, 0, 0.55 + 0.45 * paso(0.16, 0.04, d) + (x > y * 0.3 ? 0.2 : 0)]; },
  trozo: (x, y) => { const d = poligono(x, y, 1, [[-0.7, -0.4], [-0.1, -0.78], [0.72, -0.35], [0.6, 0.42], [-0.05, 0.75], [-0.75, 0.3]]); return [paso(0, 0.06, d), 0, 0, y > 0.15 + x * 0.35 ? 1 : x > 0.05 ? 0.72 : 0.5]; },
  astilla: (x, y) => { const w = 0.24 * (1 - Math.abs(y) ** 3) * (0.8 + 0.4 * ruido(y * 5, 2)); return [paso(w + 0.03, w - 0.03, Math.abs(x)) * paso(0.97, 0.9, Math.abs(y)), 0, 0, x > 0 ? 0.7 : 1]; },
  hoja: (x, y) => { const w = 0.5 * Math.cos(y * 1.62) * (1 - 0.18 * y), d = w - Math.abs(x); return [Math.abs(y) < 0.94 ? paso(0, 0.06, d) : 0, 0, 0, Math.abs(x) < 0.045 ? 0.6 : x > 0 ? 0.82 : 1]; },
  papel: (x, y) => [paso(0.62, 0.56, Math.abs(x)) * paso(0.92, 0.86, Math.abs(y)), 0, 0, 0.85 + 0.15 * y],
  cuadro: (x, y) => { const m = Math.max(Math.abs(x), Math.abs(y)); return [paso(0.86, 0.8, m), 0, 0, m > 0.58 ? 1 : 0.5]; },
  gota: (x, y) => { const k = (y + 1) / 2, w = 0.66 * Math.sqrt(pinza(k * 1.9)) * Math.sqrt(pinza((1 - k) * 2.6)) * (0.45 + 0.55 * k) * 1.5, d = w - Math.abs(x); return [paso(0, 0.08, d), 0, 0, Math.hypot(x + 0.16, y - 0.42) < 0.16 ? 1 : 0.72 + 0.12 * k]; },
  mas: (x, y) => { const a = Math.abs(x), b = Math.abs(y), d = Math.max(Math.min(0.27 - a, 0.82 - b), Math.min(0.27 - b, 0.82 - a)); return [paso(-0.06, 0.02, d), 0, 0, paso(0.02, 0.12, d)]; },
  hexa: (x, y) => { const a = Math.abs(x), b = Math.abs(y), h = Math.max(a * 0.866 + b * 0.5, b); return [h < 0.78 ? 0.22 + 0.78 * paso(0.5, 0.72, h) : paso(0.85, 0.78, h), 0, 0, paso(0.6, 0.74, h) * 0.8]; },
  quemado: (x, y, r) => { const a = Math.atan2(y, x), R = 0.62 + 0.34 * ruido(a * 5 + 40, 1) * ruido(a * 13 + 90, 4) * 1.6; return [paso(R, R * 0.25, r) * (0.62 + 0.5 * nube(x * 5, y * 5)), 0, 0, 0.6 + 0.6 * nube(x * 6 + 3, y * 6)]; },
  agujero: (x, y, r) => { const a = Math.atan2(y, x), g = Math.pow(ruido(a * 4 + 30, 7), 3) * 0.75, R = 0.34 + g; return [r < 0.3 ? 1 : paso(R + 0.06, R * 0.55, r) * 0.75, 0, 0, r < 0.24 ? 0.12 : r < 0.36 ? 1.0 : 0.5]; },
  pasto: (x, y) => { let d = 0; for (const [cx, inc, alto] of [[-0.3, -0.5, 0.75], [0, 0.1, 0.98], [0.28, 0.55, 0.7]]) { const k = (y + 0.9) / 1.8 / alto; if (k < 0 || k > 1) continue; const c = cx + inc * k * k; d = Math.max(d, paso(0.15 * (1 - k) + 0.02, 0.1 * (1 - k), Math.abs(x - c))); } return [d, 0, 0, 0.6 + 0.4 * (y + 1) / 2]; },
  burbuja: (x, y, r) => [r < 0.94 ? 0.14 + 0.75 * paso(0.62, 0.9, r) : 0, 0, 0, Math.hypot(x + 0.35, y - 0.4) < 0.17 ? 1 : 0.35],
  electrico: (x, y) => { const c = (ruido(y * 3.2 + 8, 5) - 0.5) * 1.1 + (ruido(y * 8 + 2, 9) - 0.5) * 0.45, d = Math.abs(x - c); return [pinza(Math.exp(-d * 9) * 1.15) * paso(1, 0.8, Math.abs(y)), 0, 0, Math.exp(-d * 22)]; },
  haz: (x) => { const d = Math.exp(-x * x * 7) * paso(1, 0.7, Math.abs(x)); return [d, 0, 0, Math.exp(-x * x * 45)]; }, // pareja a lo largo: para los tramos
};

const _texturas = new Map();
/** Textura con todas las formas (lado = puntos por casilla). Se arma una vez por tamaño. */
export function texturaFormas(lado = 96) {
  if (_texturas.has(lado)) return _texturas.get(lado);
  const W = lado * COLS, H = lado * FILAS, px = new Uint8Array(W * H * 4);
  NOMBRES.forEach((n, k) => {
    const f = FORMAS[n], x0 = (k % COLS) * lado, y0 = Math.floor(k / COLS) * lado;
    for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) {
      // un poco de aire alrededor, para que al achicarse no se mezclen las casillas
      const x = ((i + 0.5) / lado * 2 - 1) * 1.06, y = ((j + 0.5) / lado * 2 - 1) * 1.06, r = Math.hypot(x, y), o = ((y0 + j) * W + x0 + i) * 4;
      const [d, nx, ny, l] = Math.abs(x) < 1 && (Math.abs(y) < 1 || n === 'haz') ? f(x, y, r) : [0, 0, 0, 1];
      px[o] = pinza(d) * 255; px[o + 1] = 127.5 + pinza(nx, -1) * 127; px[o + 2] = 127.5 + pinza(ny, -1) * 127; px[o + 3] = pinza(l) * 255;
    }
  });
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  _texturas.set(lado, t);
  return t;
}

// ---------------------------------------------------------------------------
const VERT = /* glsl */`
attribute vec4 aPos;   // dónde nace, a qué hora
attribute vec4 aVel;   // velocidad (acostada: hacia dónde mira; tramo: hasta dónde llega), cuánto vive
attribute vec4 aFis;   // tamaño al nacer y al final (m), gravedad (m/s²), roce (1/s)
attribute vec4 aCol;   // color al nacer, opacidad
attribute vec4 aFin;   // color al final, forma
attribute vec4 aDat;   // ángulo, giro (rad/s), cuánto se estira con la velocidad (s), suma
attribute vec4 aExt;   // cuánto se deshace, luz, modo (0 de frente, 1 acostada, 2 tramo), brillo del centro
uniform float uT, uPix, uSesgo;
uniform vec3 uNieblaD; // cerca, lejos, hay
varying vec2 vUv, vGiro;
varying vec4 vCol, vEst; // vEst: umbral con el que se deshace, suma, luz, brillo
varying float vNiebla;
varying vec4 vBorde;
void main() {
  float t = uT - aPos.w, vida = aVel.w;
  if (t < 0.0 || t >= vida) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float p = t / vida, crece = aFis.y >= aFis.x ? 1.0 - pow(1.0 - p, 2.5) : p * p;
  float tam = mix(aFis.x, aFis.y, crece), ang = aDat.x + aDat.y * t, modo = aExt.z;
  vec2 q = position.xy, g = vec2(cos(ang), sin(ang));
  vec4 mv;
  if (modo < 0.5) {
    float k = aFis.w, e = exp(-k * t), s = k > 0.01 ? (1.0 - e) / k : t;
    vec3 v = aVel.xyz * e; v.y -= aFis.z * s;
    vec3 c = aPos.xyz + aVel.xyz * s; c.y -= aFis.z * (k > 0.01 ? (t - s) / k : 0.5 * t * t);
    mv = viewMatrix * vec4(c, 1.0);
    tam = max(tam, -mv.z * uPix * step(0.0001, tam)); // de lejos nunca menos de un punto y pico
    if (aDat.z > 0.0) {
      vec2 d = (viewMatrix * vec4(v, 0.0)).xy; float l = length(d);
      g = l > 0.001 ? d / l : vec2(0.0, 1.0);
      mv.xy += g * q.y * (tam + l * aDat.z) + vec2(g.y, -g.x) * q.x * tam;
      g = vec2(g.y, -g.x);
    } else mv.xy += (g * q.x + vec2(-g.y, g.x) * q.y) * tam;
  } else if (modo < 1.5) {
    vec3 n = normalize(aVel.xyz), a = normalize(abs(n.y) > 0.9 ? cross(n, vec3(0.0, 0.0, 1.0)) : cross(vec3(0.0, 1.0, 0.0), n)), b = cross(n, a);
    vec2 r = (g * q.x + vec2(-g.y, g.x) * q.y) * tam;
    mv = viewMatrix * vec4(aPos.xyz + a * r.x + b * r.y, 1.0);
  } else {
    vec3 a = (viewMatrix * vec4(aPos.xyz, 1.0)).xyz, b = (viewMatrix * vec4(aPos.xyz + aVel.xyz, 1.0)).xyz, m = mix(a, b, q.y + 0.5);
    vec3 l = normalize(cross(b - a, m) + vec3(0.0, 1e-5, 0.0));
    mv = vec4(m + l * q.x * max(tam, -m.z * uPix), 1.0);
    mv.y -= aFis.z * t; // en los tramos la gravedad es m/s: el humo de la estela sube parejo
  }
  gl_Position = projectionMatrix * mv;
  // lo acostado se compara como si estuviera un poco más cerca: no lo corta el pasto ni un piso desparejo
  // y las luces grandes de frente también, para que ni el piso ni el cuerpo que está en el medio las corten en seco
  float acerca = modo > 0.5 ? (modo < 1.5 ? uSesgo : 0.0) : aDat.w > 0.4 && aDat.z == 0.0 ? min(1.2, tam * 0.4) : 0.0;
  if (acerca > 0.0) { vec4 c = projectionMatrix * vec4(mv.xyz * (1.0 - min(0.5, acerca / max(0.1, -mv.z))), 1.0); gl_Position.z = c.z / c.w * gl_Position.w; }
  float forma = aFin.w;
  vUv = (vec2(mod(forma, ${COLS}.0), floor(forma / ${COLS}.0)) + q + 0.5) / vec2(${COLS}.0, ${FILAS}.0);
  vGiro = g;
  float ero = aExt.x, suma = aDat.w;
  float entra = suma > 0.5 || modo > 0.5 ? 1.0 : min(1.0, p * 16.0), sale = 1.0 - smoothstep(ero > 0.0 ? 0.8 : 0.55, 1.0, p);
  // pegado a la cámara se apaga: ni tapa la pantalla ni hace dibujar de más
  float cerca = modo > 0.5 ? 1.0 : smoothstep(0.15, 0.35 + tam * 0.45, -mv.z);
  vCol = vec4(mix(aCol.rgb, aFin.rgb, smoothstep(0.0, 0.75, p)), aCol.a * entra * sale * cerca);
  vBorde = vec4(aFin.rgb, ero > 0.0 && suma > 0.0 ? 1.0 : 0.0); // el fuego: claro adentro y del color final en los bordes
  vEst = vec4(ero > 0.0 ? 0.03 + ero * p * p * 0.85 + ero * p * 0.1 : -1.0, suma, aExt.y, aExt.w);
  vNiebla = modo > 1.5 && aDat.z > 0.0 ? 0.0 : uNieblaD.z * smoothstep(uNieblaD.x, uNieblaD.y, -mv.z); // un tramo con estira = 1 no se apaga con la niebla
}`;
const FRAG = /* glsl */`
uniform sampler2D uTex;
uniform vec3 uNiebla;
varying vec2 vUv, vGiro;
varying vec4 vCol, vEst;
varying float vNiebla;
varying vec4 vBorde;
void main() {
  vec4 f = texture2D(uTex, vUv);
  float a = (vEst.x < 0.0 ? f.r : smoothstep(vEst.x, vEst.x + 0.16, f.r)) * vCol.a;
  if (a < 0.004) discard;
  vec3 c = mix(vCol.rgb, vBorde.rgb, vBorde.a * (1.0 - smoothstep(vEst.x + 0.05, vEst.x + 0.5, f.r)));
  // luz de arriba a la izquierda, siempre del mismo lado aunque la partícula gire
  vec2 n = (f.gb * 2.0 - 1.0);
  float l = 0.5 + 0.5 * dot(n.x * vGiro + n.y * vec2(-vGiro.y, vGiro.x), vec2(-0.45, 0.89));
  c *= mix(1.0, mix(0.55, 1.18, smoothstep(0.12, 0.85, l)) * f.a, vEst.z);
  c += vEst.w * (vBorde.a > 0.5 ? smoothstep(vEst.x + 0.3, vEst.x + 0.8, f.r) : f.a) * (1.0 - vEst.z);
  c = mix(c, uNiebla, vNiebla * (1.0 - vEst.y));
  a *= 1.0 - vNiebla * vEst.y;
  gl_FragColor = vec4(c * a, a * (1.0 - vEst.y));
}`;

const POR = 28; // números por partícula

// Colores: el shader escribe directo en la pantalla, así que van en sRGB (como el CSS).
const _colores = new Map();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  if (c && c.isColor) { const k = c.clone().convertLinearToSRGB(); return [k.r, k.g, k.b]; }
  let v = _colores.get(c);
  if (!v) { const k = new THREE.Color(c || '#ffffff').convertLinearToSRGB(); _colores.set(c, v = [k.r, k.g, k.b]); }
  return v;
}
/** Mezcla dos colores (k = 0 el primero, 1 el segundo). */
export const mezcla = (a, b, k) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
export const azar = (a, b) => a + Math.random() * (b - a);
const entre = (v) => (typeof v === 'number' ? v : v[0] + Math.random() * (v[1] - v[0]));

/**
 * Estilo de partícula. Los números que varían pueden ser [mínimo, máximo].
 *   forma: una de F o una lista (se elige al azar) · tam: m · crece: tamaño final / inicial · vida: s · g: m/s² (negativa
 *   sube) · roce: 1/s · alfa · suma: 0 tapa, 1 suma luz · estira: s de velocidad que se alarga · ero: 0 se apaga, 1 se
 *   deshace en jirones · luz: cuánto la sombrea la luz (0 a 1) · nucleo: brillo del centro · giro: rad/s
 *   modo: 'plana' (acostada; la velocidad es hacia dónde mira) o 'tramo' (de un punto a otro; la velocidad es la diferencia; con
 *   estira: 1 no lo apaga la niebla)
 */
export function estilo(o) {
  const e = { forma: F.brillo, tam: 1, crece: 1, vida: 0.5, g: 0, roce: 0, alfa: 1, suma: 0, estira: 0, ero: 0, luz: 0, nucleo: 0, giro: 0, rot: [0, 6.283], modo: 0, ...o };
  e.modo = e.modo === 'plana' ? 1 : e.modo === 'tramo' ? 2 : 0;
  if (o.nucleo === undefined && e.suma > 0) e.nucleo = 0.55;
  e.formas = Array.isArray(e.forma) ? e.forma : [e.forma];
  return e;
}

export class Particulas {
  /** max: tope. lado: puntos por forma de la textura. orden: renderOrder. sesgo: m que se acercan las acostadas al comparar. */
  constructor({ max = 1500, lado = 96, orden = 3, sesgo = 0.35 } = {}) {
    this.max = max; this.t = 0; this.i = 0; this.usadas = 0; this.hasta = -1; this.desde = -1; this.nuevas = 0;
    this.dat = new Float32Array(max * POR);
    this.muere = new Float32Array(max).fill(-1);
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = new THREE.InstancedInterleavedBuffer(this.dat, POR).setUsage(THREE.DynamicDrawUsage);
    ['aPos', 'aVel', 'aFis', 'aCol', 'aFin', 'aDat', 'aExt'].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, k * 4)));
    g.instanceCount = 0;
    this.uni = { uT: { value: 0 }, uPix: { value: 0.002 }, uSesgo: { value: sesgo }, uTex: { value: texturaFormas(lado) }, uNiebla: { value: new THREE.Color() }, uNieblaD: { value: new THREE.Vector3(1, 2, 0) } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.obj = new THREE.Mesh(g, this.mat);
    Object.assign(this.obj, { frustumCulled: false, renderOrder: orden, visible: false, name: 'particulas' });
    this.obj.raycast = () => {};
    this.obj.userData.keep = true;
  }
  /** Una partícula del estilo e en (x, y, z) con velocidad (vx, vy, vz). c → cf: color al nacer y al final. */
  tirar(e, x, y, z, vx, vy, vz, c, cf = c, escala = 1, demora = 0, alfa = 1) {
    const i = this.i, o = i * POR, d = this.dat, vida = entre(e.vida), tam = entre(e.tam) * escala, giro = entre(e.giro);
    const nace = this.t + demora, muere = nace + vida;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = nace;
    d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = vida;
    d[o + 8] = tam; d[o + 9] = tam * entre(e.crece); d[o + 10] = entre(e.g); d[o + 11] = e.roce;
    d[o + 12] = c[0]; d[o + 13] = c[1]; d[o + 14] = c[2]; d[o + 15] = e.alfa * alfa;
    d[o + 16] = cf[0]; d[o + 17] = cf[1]; d[o + 18] = cf[2]; d[o + 19] = e.formas.length > 1 ? e.formas[(Math.random() * e.formas.length) | 0] : e.formas[0];
    d[o + 20] = entre(e.rot); d[o + 21] = giro && Math.random() < 0.5 ? -giro : giro; d[o + 22] = e.estira; d[o + 23] = e.suma;
    d[o + 24] = e.ero; d[o + 25] = e.luz; d[o + 26] = e.modo; d[o + 27] = e.nucleo;
    this.muere[i] = muere;
    if (muere > this.hasta) this.hasta = muere;
    if (this.desde < 0) this.desde = i;
    this.nuevas++;
    this.i = (i + 1) % this.max;
    if (this.usadas < this.max) this.usadas = Math.max(this.usadas, i + 1);
    return i;
  }
  /** Una vez por cuadro. alto: puntos de alto del dibujo. niebla: scene.fog (o nada). */
  update(dt, camara, alto, niebla) {
    this.t += dt;
    const vive = this.hasta > this.t;
    this.obj.visible = vive;
    if (!vive) { if (this.usadas) this.vaciar(); return; }
    this.uni.uT.value = this.t;
    this.uni.uPix.value = 2.6 / (alto * camara.projectionMatrix.elements[5]);
    if (niebla) { niebla.color.getRGB(this.uni.uNiebla.value, THREE.SRGBColorSpace); this.uni.uNieblaD.value.set(niebla.near, niebla.far, 1); }
    if (this.nuevas) {
      const b = this.buf;
      if (b.updateRanges.length > 6 || this.nuevas >= this.max) { b.clearUpdateRanges(); b.addUpdateRange(0, this.usadas * POR); } // hace rato que no se dibuja
      else {
        const fin = this.desde + this.nuevas, a = Math.min(fin, this.max);
        b.addUpdateRange(this.desde * POR, (a - this.desde) * POR);
        if (fin > this.max) b.addUpdateRange(0, (fin - this.max) * POR);
      }
      b.needsUpdate = true;
      this.nuevas = 0; this.desde = -1;
    }
    this.geo.instanceCount = this.usadas;
  }
  /** Apaga las que cumplen cond(x, y, z) (por ejemplo las marcas de una pared que se rompió). */
  borrar(cond) {
    let n = 0;
    for (let i = 0; i < this.usadas; i++) {
      const o = i * POR;
      if (this.muere[i] <= this.t || !cond(this.dat[o], this.dat[o + 1], this.dat[o + 2])) continue;
      this.muere[i] = -1; this.dat[o + 7] = 0; n++;
    }
    if (n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.usadas * POR); this.buf.needsUpdate = true; }
    return n;
  }
  get vivas() { let n = 0; for (let i = 0; i < this.usadas; i++) if (this.muere[i] > this.t) n++; return n; }
  vaciar() {
    this.t = 0; this.i = 0; this.usadas = 0; this.hasta = -1; this.desde = -1; this.nuevas = 0; this.muere.fill(-1);
    this.geo.instanceCount = 0; this.obj.visible = false; this.buf.clearUpdateRanges();
  }
  soltar() { this.obj.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
