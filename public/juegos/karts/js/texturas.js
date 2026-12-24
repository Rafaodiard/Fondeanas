// Texturas hechas por código (sin archivos): calle, suelos, cielo, flechas de turbo y puntos de luz.
import * as THREE from 'three';

function azar(s) { return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function textura(c, { rep = true, aniso = 8, color = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const memo = new Map();
const una = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };

// manchas que cierran en los bordes: se dibujan también corridas una vuelta
function manchas(g, W, H, n, r, col, rnd, alfa = [0.05, 0.2]) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * H, q = r[0] + rnd() * (r[1] - r[0]);
    g.globalAlpha = alfa[0] + rnd() * (alfa[1] - alfa[0]); g.fillStyle = Array.isArray(col) ? col[Math.floor(rnd() * col.length)] : col;
    for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) if (x + dx > -q && x + dx < W + q && y + dy > -q && y + dy < H + q) { g.beginPath(); g.ellipse(x + dx, y + dy, q, q * (0.6 + 0.4 * ((i * 7) % 5) / 5), i, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
}

// lo mismo pero difuso, sin borde: para que de cerca no se vean los círculos
function nubarrones(g, W, H, n, r, col, rnd, alfa) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * H, q = r[0] + rnd() * (r[1] - r[0]), c = col[i % col.length], a = alfa * (0.4 + rnd() * 0.6);
    for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) if (x + dx > -q && x + dx < W + q && y + dy > -q && y + dy < H + q) { const e = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); e.addColorStop(0, `rgba(${c},${a})`); e.addColorStop(1, `rgba(${c},0)`); g.fillStyle = e; g.fillRect(x + dx - q, y + dy - q, q * 2, q * 2); }
  }
}

/** Calle: U cruza la calle entera, V avanza 12 m por repetición. */
export const calle = (piso, base, linea) => una(`calle ${piso} ${base} ${linea}`, () => {
  const W = 512, H = 512, [c, g] = lienzo(W, H), r = azar(11);
  if (piso === 'madera') {
    for (let k = 0; k < 16; k++) {
      const y = k * 32, t = r();
      g.fillStyle = `hsl(${28 + t * 6} ${42 + t * 10}% ${50 + r() * 10}%)`; g.fillRect(0, y, W, 32);
      for (let i = 0; i < 26; i++) { g.globalAlpha = 0.10 + r() * 0.12; g.fillStyle = r() < 0.5 ? '#5a351a' : '#ffe0b0'; g.fillRect(0, y + r() * 32, W, 1 + r()); }
      g.globalAlpha = 0.6; g.fillStyle = '#4a2c16'; g.fillRect(0, y, W, 3); g.globalAlpha = 0.25; g.fillStyle = '#fff'; g.fillRect(0, y + 3, W, 2); g.globalAlpha = 0.7; g.fillStyle = '#3a2412';
      for (const x of [20, 170, 340, 490]) { g.beginPath(); g.arc(x, y + 17, 2.6, 0, 7); g.fill(); } g.globalAlpha = 1;
    }
  } else if (piso === 'hielo') {
    g.fillStyle = '#a5dcf4'; g.fillRect(0, 0, W, H); manchas(g, W, H, 70, [30, 120], ['#ffffff', '#7cc6ec', '#c8eefc'], r, [0.08, 0.22]);
    g.strokeStyle = '#ffffff'; for (let i = 0; i < 34; i++) { let x = r() * W, y = r() * H; g.globalAlpha = 0.25 + r() * 0.4; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 90; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1;
  } else if (piso === 'metal') {
    g.fillStyle = '#5b5394'; g.fillRect(0, 0, W, H); g.globalAlpha = 0.5;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#7a70bb' : '#4b4482'; g.save(); g.translate(x * 32 + 16, y * 32 + 16); g.rotate((x + y) % 2 ? 0.78 : -0.78); g.fillRect(-11, -2.5, 22, 5); g.restore(); }
    g.globalAlpha = 1; g.fillStyle = '#2f2a5c'; g.fillRect(0, 0, W, 5); g.fillRect(0, 256, W, 5);
    g.fillStyle = '#5fe0ff'; g.fillRect(14, 0, 9, H); g.fillStyle = '#ff5fb8'; g.fillRect(W - 23, 0, 9, H);
  } else {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const tierra = piso === 'tierra' || piso === 'arena' || piso === 'nieve' || piso === 'pasto';
    nubarrones(g, W, H, 46, [50, 130], ['0,0,0', '255,255,255'], r, tierra ? 0.10 : 0.07);
    manchas(g, W, H, tierra ? 2200 : 5200, [0.7, tierra ? 2.6 : 1.5], ['#000000', '#ffffff'], r, [0.05, tierra ? 0.16 : 0.13]);
    // huellas: dos franjas más oscuras por donde pasan todos
    for (const x of [0.3, 0.7]) { const q = g.createLinearGradient((x - 0.13) * W, 0, (x + 0.13) * W, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, tierra ? 'rgba(90,40,10,.20)' : 'rgba(0,0,0,.15)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    if (piso === 'asfalto') { g.fillStyle = linea; g.globalAlpha = 0.92; g.fillRect(12, 0, 9, H); g.fillRect(W - 21, 0, 9, H); g.globalAlpha = 0.75; g.fillRect(W / 2 - 4, 40, 8, 190); g.globalAlpha = 1; } else if (piso === 'tierra') { g.strokeStyle = '#5a2f16'; for (let i = 0; i < 16; i++) { g.globalAlpha = 0.06; g.lineWidth = 5; const x = W * (i % 2 ? 0.3 : 0.7) + (r() - 0.5) * 70; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } g.globalAlpha = 0.5; g.fillStyle = linea; for (let y = 0; y < H; y += 64) { g.fillRect(8, y + 10, 9, 34); g.fillRect(W - 17, y + 10, 9, 34); } g.globalAlpha = 1; }
  }
  return textura(c);
});

/** Suelo claro que multiplica al color del vértice. */
export const suelo = (tipo) => una(`suelo ${tipo}`, () => {
  const W = 512, [c, g] = lienzo(W, W), r = azar(tipo.length * 7);
  g.fillStyle = '#ececec'; g.fillRect(0, 0, W, W);
  nubarrones(g, W, W, 60, [50, 130], ['255,255,255', '190,190,190'], r, 0.35);
  if (tipo === 'pasto') { for (let i = 0; i < 5200; i++) { const x = r() * W, y = r() * W, h = 5 + r() * 9; g.globalAlpha = 0.16 + r() * 0.2; g.strokeStyle = r() < 0.55 ? '#ffffff' : '#7d8a7a'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - h); g.stroke(); } g.globalAlpha = 1; } else if (tipo === 'arena') {
    g.lineWidth = 3; for (let k = 0; k < 26; k++) { g.globalAlpha = 0.14; g.strokeStyle = k % 2 ? '#ffffff' : '#a8a8a8'; g.beginPath(); for (let x = 0; x <= W; x += 16) { const y = k * W / 26 + Math.sin((x / W) * Math.PI * 4 + k) * 6; if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
    manchas(g, W, W, 2600, [0.6, 1.8], ['#777777', '#ffffff'], r, [0.1, 0.3]);
  } else manchas(g, W, W, 1500, [0.6, 2], ['#a8bcd8', '#ffffff'], r, [0.15, 0.4]);
  return textura(c);
});

/** Cielo pintado: degradé, nubes gordas y, de noche, estrellas. Vuelta entera × de abajo del horizonte al cenit. */
export function cielo({ arriba, medio, abajo, nubes, estrellas, panza = 'rgba(120,160,205,.20)' }) {
  const W = 2048, H = 768, [c, g] = lienzo(W, H), r = azar(5), d = g.createLinearGradient(0, 0, 0, H);
  d.addColorStop(0, arriba); d.addColorStop(0.62, medio); d.addColorStop(0.88, abajo); d.addColorStop(1, abajo); g.fillStyle = d; g.fillRect(0, 0, W, H);
  if (estrellas) for (let i = 0; i < 700; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.fillStyle = ['#ffffff', '#ffe9c0', '#c0d8ff'][i % 3]; const q = 0.6 + r() * r() * 2; g.beginPath(); g.arc(r() * W, r() * H * 0.72, q, 0, 7); g.fill(); }
  const bollo = (x, y, q, a) => { for (const dx of [-W, 0, W]) { if (x + dx < -q || x + dx > W + q) continue; const e = g.createRadialGradient(x + dx - q * 0.25, y - q * 0.35, q * 0.1, x + dx, y, q); const col = estrellas ? '190,140,230' : '255,255,255'; e.addColorStop(0, `rgba(${col},${a})`); e.addColorStop(0.72, `rgba(${col},${a * 0.85})`); e.addColorStop(1, `rgba(${col},0)`); g.fillStyle = e; g.beginPath(); g.arc(x + dx, y, q, 0, 7); g.fill(); } };
  g.globalAlpha = 1;
  for (let n = 0; n < 24 * nubes; n++) {
    const cx = (n + r() * 0.8) * W / (24 * nubes), base = H * (0.42 + 0.36 * r()), an = 70 + r() * 130, e = 0.5 + 0.5 * (1 - base / H) * 2;
    // sombra de la panza
    for (let i = 0; i < 16; i++) { const u = r() * 2 - 1; const q = (1 - u * u) * 44 * e + 12; const x = cx + u * an; const y = base - (1 - u * u) * 24 * e * r(); for (const dx of [-W, 0, W]) { if (x + dx < -q || x + dx > W + q) continue; const s = g.createRadialGradient(x + dx, y + 10, 1, x + dx, y + 10, q); s.addColorStop(0, estrellas ? 'rgba(60,40,120,.25)' : panza); s.addColorStop(1, estrellas ? 'rgba(60,40,120,0)' : panza.replace(/[\d.]+\)$/, '0)')); g.fillStyle = s; g.beginPath(); g.arc(x + dx, y + 10, q, 0, 7); g.fill(); } }
    for (let i = 0; i < 26; i++) { const u = r() * 2 - 1, j = 1 - u * u; bollo(cx + u * an, base - j * 40 * e * r() - 4, (j * 34 + 9) * e, estrellas ? 0.16 : 0.62); }
  }
  const t = textura(c, { rep: false }); t.wrapS = THREE.RepeatWrapping; return t;
}

/** Flechas de turbo (se desplazan en V). */
export const flechas = () => una('flechas', () => {
  const [c, g] = lienzo(128, 128); g.fillStyle = '#ff7a00'; g.fillRect(0, 0, 128, 128);
  const q = g.createLinearGradient(0, 0, 128, 0); q.addColorStop(0, '#ff3d7a'); q.addColorStop(0.5, '#ff9a1f'); q.addColorStop(1, '#ff3d7a'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff6b0'; g.beginPath(); g.moveTo(10, 88); g.lineTo(64, 28); g.lineTo(118, 88); g.lineTo(118, 118); g.lineTo(64, 60); g.lineTo(10, 118); g.fill();
  return textura(c);
});
export const cuadros = () => una('cuadros', () => { const [c, g] = lienzo(64, 64); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#14161d'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); const t = textura(c); t.magFilter = THREE.NearestFilter; return t; });
/** Mancha suave: sombras de los karts, humo y brillos. */
export const punto = (dura = 0.0) => una(`punto ${dura}`, () => { const [c, g] = lienzo(128, 128), q = g.createRadialGradient(64, 64, 64 * dura, 64, 64, 63); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.5, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return textura(c, { rep: false, color: false }); });
export const sombraKart = () => una('sombra', () => { const [c, g] = lienzo(128, 160); g.filter = 'blur(11px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(28, 24, 72, 112, 22); g.fill(); g.fillRect(18, 34, 92, 24); g.fillRect(14, 100, 100, 28); return textura(c, { rep: false, color: false }); });
export const estrella = () => una('estrella', () => { const [c, g] = lienzo(64, 64); g.translate(32, 32); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 12 : 29; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); return textura(c, { rep: false, color: false }); });
