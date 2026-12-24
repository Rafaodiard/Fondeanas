// Todas las texturas del casino, dibujadas por código en un canvas (no se baja ninguna imagen). Las que se repiten en varios
// lugares se piden por nombre con texturaDe(nombre) y se dibujan una sola vez.
import * as THREE from 'three';

const TAU = Math.PI * 2;
export const TITULO = 'Limelight, serif', TEXTO = '"Josefin Sans", sans-serif';
let anisotropia = 4;
export const ponerAnisotropia = (n) => { anisotropia = n; };

export function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function aTextura(c, { rep = false, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropia;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}
/** Dibuja un SVG en un canvas y avisa cuando está. */
export function svgEn(g, svg, x, y, w, h, listo) {
  const i = new Image(); i.onload = () => { g.drawImage(i, x, y, w, h); listo?.(); };
  const conTam = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w)}" height="${Math.ceil(h)}" `);
  i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(conTam)}`;
}
let semilla = 7; const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mezcla = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };
function grano(g, w, h, fuerza = 10) { const d = g.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (azar() - 0.5) * fuerza * 2; p[i] += n; p[i + 1] += n; p[i + 2] += n; } g.putImageData(d, 0, 0); }

// ---------- brillos ----------
const caps = new Map();
export function matcap(cual) {
  if (caps.has(cual)) return caps.get(cual);
  const [c, g] = lienzo(128, 128);
  const luz = (x, y, r, color, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${color},${a})`); q.addColorStop(1, `rgba(${color},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); };
  if (cual === 'metal') {
    const q = g.createLinearGradient(0, 0, 0, 128); [[0, '#ffffff'], [0.3, '#e8e8e8'], [0.48, '#8a8a8a'], [0.55, '#5c5c5c'], [0.7, '#b9b9b9'], [1, '#6a6a6a']].forEach(([k, x]) => q.addColorStop(k, x));
    g.fillStyle = q; g.fillRect(0, 0, 128, 128); luz(42, 30, 30, '255,255,255', 1); luz(96, 84, 26, '255,255,255', 0.5);
  } else if (cual === 'vidrio') { g.fillStyle = '#9db6c4'; g.fillRect(0, 0, 128, 128); luz(40, 34, 34, '255,255,255', 1); luz(64, 64, 90, '255,255,255', 0.15); } else {
    g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, 128, 128); luz(64, 20, 90, '255,255,255', 0.75); luz(44, 32, 18, '255,255,255', 0.95); luz(64, 130, 60, '40,40,40', 0.6);
  }
  const t = aTextura(c); caps.set(cual, t); return t;
}

// ---------- pisos y paredes ----------
const abanico = (g, x, y, r, colores) => colores.forEach((c, i) => { g.beginPath(); g.arc(x, y, r * (1 - i / colores.length), Math.PI, TAU); g.fillStyle = c; g.fill(); });
const DIBUJO = {
  // Salón Clásico: escamas art déco
  alfombra1: [512, 512, (g) => { g.fillStyle = '#4d0f1c'; g.fillRect(0, 0, 512, 512); for (let f = 0; f <= 9; f++) for (let c = -1; c <= 4; c++) abanico(g, c * 128 + (f % 2 ? 64 : 0), f * 64, 64, ['#a3763a', '#6f1828', '#7d2030', '#5a1220', '#7f1f30', '#96683a', '#661424']); grano(g, 512, 512, 7); }],
  // La Kermés: baldosas de feria con estrellas
  alfombra2: [512, 512, (g) => { const l = ['#c8392f', '#f2c14e', '#2f7f86', '#f3e3c3']; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = l[(x + y * 2 + (y >> 1)) % 4]; g.fillRect(x * 128, y * 128, 128, 128); g.save(); g.translate(x * 128 + 64, y * 128 + 64); g.fillStyle = l[(x + y * 2 + (y >> 1) + 2) % 4]; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, r = i % 2 ? 18 : 42; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore(); } g.strokeStyle = '#3a2016'; g.lineWidth = 5; for (let i = 0; i <= 4; i++) { g.strokeRect(i * 128, -9, 0, 530); g.strokeRect(-9, i * 128, 530, 0); } grano(g, 512, 512, 9); }],
  // Sala de los Nervios: electrocardiograma
  alfombra3: [512, 512, (g) => { g.fillStyle = '#12101f'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#1f1b38'; g.lineWidth = 2; for (let i = 0; i <= 16; i++) { g.strokeRect(i * 32, -4, 0, 520); g.strokeRect(-4, i * 32, 520, 0); } [['#ff3d6e', 96], ['#38d6e8', 224], ['#ff3d6e', 352], ['#38d6e8', 480]].forEach(([c, y], k) => { g.strokeStyle = c; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); for (let r = -1; r < 3; r++) { const x = r * 256 + (k % 2) * 128; [[0, 0], [70, 0], [90, -22], [106, 30], [124, -70], [146, 46], [160, 0], [256, 0]].forEach(([a, b]) => g.lineTo(x + a, y + b * 0.8)); } g.stroke(); }); grano(g, 512, 512, 6); }],
  // El Zoológico: pasto cortado y huellas
  alfombra4: [512, 512, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#2f6b3a' : '#286033'; g.fillRect(i * 128, 0, 128, 512); } for (let i = 0; i < 2600; i++) { g.strokeStyle = ['#3f8248', '#245a2f', '#4f9656'][i % 3]; g.lineWidth = 1.5; const x = azar() * 512, y = azar() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + azar() * 6 - 3, y - 5 - azar() * 5); g.stroke(); } g.fillStyle = '#b98a50'; [[110, 120, 0.5], [350, 60, 2.2], [250, 300, -0.4], [430, 400, 1.2], [70, 420, 3]].forEach(([x, y, a]) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 6, 15, 12, 0, 0, TAU); g.fill(); for (const d of [-15, -5, 5, 15]) { g.beginPath(); g.ellipse(d, -14 + Math.abs(d) * 0.5, 4.5, 7, d * 0.03, 0, TAU); g.fill(); } g.restore(); }); }],
  // La Terraza: piedra azul con constelaciones en bronce
  alfombra5: [512, 512, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = ['#232a52', '#27305c', '#1f264b'][(x * 3 + y * 5) % 3]; g.fillRect(x * 128, y * 128, 128, 128); } g.strokeStyle = '#161b38'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.strokeRect(i * 128, -9, 0, 530); g.strokeRect(-9, i * 128, 530, 0); } g.strokeStyle = '#8f7a45'; g.fillStyle = '#d9b765'; g.lineWidth = 2.5; for (const l of [[[60, 70], [130, 120], [190, 80], [250, 150]], [[330, 300], [390, 260], [440, 330], [380, 380], [330, 300]], [[80, 380], [140, 430], [210, 400]], [[400, 70], [450, 130], [410, 190]]]) { g.beginPath(); l.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); l.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }); } grano(g, 512, 512, 6); }],
  pared1: [512, 512, (g) => { g.fillStyle = '#15463b'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#1f5c4d'; g.lineWidth = 5; for (let y = -1; y < 5; y++) for (let x = -1; x < 5; x++) { const X = x * 128 + (y % 2 ? 64 : 0), Y = y * 128 + 64; for (const r of [20, 36, 52]) { g.beginPath(); g.moveTo(X, Y - r * 1.15); g.quadraticCurveTo(X + r, Y, X, Y + r * 1.15); g.quadraticCurveTo(X - r, Y, X, Y - r * 1.15); g.stroke(); } } g.fillStyle = '#b8903f'; for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { g.beginPath(); g.arc(x * 128 + (y % 2 ? 64 : 0), y * 128 + 64, 5, 0, TAU); g.fill(); } }],
  pared2: [256, 256, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f0dfbd' : '#b8322c'; g.fillRect(i * 64, 0, 64, 256); const q = g.createLinearGradient(i * 64, 0, i * 64 + 64, 0); q.addColorStop(0, 'rgba(60,10,0,.28)'); q.addColorStop(0.4, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(60,10,0,.18)'); g.fillStyle = q; g.fillRect(i * 64, 0, 64, 256); } }],
  pared3: [512, 512, (g) => { g.fillStyle = '#1b1830'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const X = x * 64, Y = y * 64; g.fillStyle = '#262142'; g.beginPath(); g.moveTo(X + 32, Y + 4); g.lineTo(X + 60, Y + 32); g.lineTo(X + 32, Y + 60); g.lineTo(X + 4, Y + 32); g.fill(); g.fillStyle = '#302a52'; g.beginPath(); g.moveTo(X + 32, Y + 4); g.lineTo(X + 32, Y + 32); g.lineTo(X + 4, Y + 32); g.fill(); } }],
  pared4: [512, 512, (g) => { g.fillStyle = '#123f33'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { const x = azar() * 512, y = azar() * 512, a = azar() * TAU, L = 60 + azar() * 80; for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.fillStyle = ['#1c5e42', '#2a7a4c', '#17503c', '#3c9159'][i % 4]; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.35, -L * 0.33, L, 0); g.quadraticCurveTo(L * 0.35, L * 0.33, 0, 0); g.fill(); g.strokeStyle = 'rgba(8,36,26,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke(); g.restore(); } } }],
  madera: [512, 256, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 4; i++) { g.fillStyle = ['#e2e2e2', '#d2d2d2', '#ececec', '#dadada'][i]; g.fillRect(0, i * 64, 512, 64); for (let k = 0; k < 18; k++) { g.strokeStyle = `rgba(80,60,50,${0.08 + azar() * 0.14})`; g.lineWidth = 1 + azar() * 2; const y = i * 64 + azar() * 64; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + azar() * 10 - 5, 340, y + azar() * 10 - 5, 512, y); g.stroke(); } g.fillStyle = 'rgba(30,18,12,.75)'; g.fillRect(0, i * 64, 512, 3); g.fillRect((i * 190) % 512, i * 64, 3, 64); } }],
  vereda: [512, 512, (g) => { g.fillStyle = '#8d8a86'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = 125 + ((x * 7 + y * 13) % 5) * 7; g.fillStyle = `rgb(${k},${k - 3},${k - 8})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); g.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x * 64 + 14 + i * 18, y * 64 + 14 + j * 18, 4, 0, TAU); g.fill(); } } grano(g, 512, 512, 10); }],
  asfalto: [512, 512, (g) => { g.fillStyle = '#4a4c52'; g.fillRect(0, 0, 512, 512); grano(g, 512, 512, 26); g.strokeStyle = 'rgba(20,20,24,.6)'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); let x = azar() * 512, y = azar() * 512; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += azar() * 60 - 30; y += azar() * 60 - 30; g.lineTo(x, y); } g.stroke(); } }],
  ladrillo: [512, 512, (g) => { g.fillStyle = '#6e6059'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const k = azar() * 26; g.fillStyle = `rgb(${168 + k},${150 + k},${140 + k})`; g.fillRect(x * 64 + (y % 2 ? 32 : 0) + 2, y * 32 + 2, 60, 28); } grano(g, 512, 512, 8); }],
  ventanas: [512, 512, (g) => { g.fillStyle = '#1a1c2c'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const p = azar(); g.fillStyle = p < 0.3 ? '#ffd489' : p < 0.38 ? '#a9d6ff' : p < 0.45 ? '#ffb35c' : '#0e1020'; g.fillRect(x * 64 + 14, y * 64 + 12, 36, 42); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x * 64 + 30, y * 64 + 12, 3, 42); if (p < 0.45 && azar() < 0.5) { g.fillStyle = 'rgba(60,25,10,.45)'; g.fillRect(x * 64 + 14, y * 64 + 12, 36, 10 + azar() * 22); } } }],
  techo1: [512, 512, (g) => { g.fillStyle = '#e8d6ae'; g.fillRect(0, 0, 512, 512); for (const [a, c] of [[0, '#b8903f'], [14, '#7d2434'], [30, '#b8903f'], [40, '#dcc798'], [120, '#b8903f'], [128, '#e8d6ae']]) { g.fillStyle = c; g.fillRect(a, a, 512 - a * 2, 512 - a * 2); } g.save(); g.translate(256, 256); for (let i = 0; i < 16; i++) { g.rotate(TAU / 16); g.fillStyle = i % 2 ? '#c89b45' : '#a93345'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-17, -100); g.lineTo(0, -118); g.lineTo(17, -100); g.fill(); } g.fillStyle = '#f2d27c'; g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill(); g.restore(); }],
  techo3: [256, 256, (g) => { g.fillStyle = '#0c0b17'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#2b2550'; g.lineWidth = 6; g.strokeRect(0, 0, 256, 256); g.fillStyle = '#1a1733'; g.fillRect(30, 30, 196, 196); }],
  techo4: [512, 512, (g) => { g.fillStyle = '#bfe3e0'; g.fillRect(0, 0, 512, 512); const q = g.createLinearGradient(0, 0, 512, 512); q.addColorStop(0, '#1b3f5c'); q.addColorStop(1, '#2b5b6e'); g.fillStyle = q; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) g.fillRect(x * 256 + 12, y * 256 + 12, 232, 232); g.strokeStyle = '#3f7a6a'; g.lineWidth = 14; g.strokeRect(0, 0, 512, 512); g.strokeRect(0, 256, 512, 0); g.strokeRect(256, 0, 0, 512); }],
};
const varias = new Map();
/** Registra una textura propia: textura('nombre', w, h, dibujar(g, w, h, refrescar), { alfa, doble, suma, rep }) */
export function textura(nombre, w, h, dibujar, op = {}) {
  if (varias.has(nombre)) return varias.get(nombre);
  const [c, g] = lienzo(w, h), t = aTextura(c, { rep: op.rep });
  dibujar(g, w, h, () => { t.needsUpdate = true; });
  const x = { t, c, g, ...op };
  varias.set(nombre, x);
  return x;
}
export function texturaDe(nombre) {
  if (varias.has(nombre)) return varias.get(nombre);
  if (nombre === 'sombra') return textura('sombra', 64, 64, (g) => { // el color del vértice (rojo) dice cuánto oscurece
    const q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.75)'); q.addColorStop(0.55, 'rgba(0,0,0,.45)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, { alfa: true });
  if (nombre === 'halo') return textura('halo', 64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(0.25, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, { alfa: true, suma: true, doble: true });
  if (nombre === 'cono') return textura('cono', 64, 128, (g) => { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,240,200,.26)'); q.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 128); }, { alfa: true, suma: true, doble: true });
  const d = DIBUJO[nombre];
  if (!d) throw new Error(`No existe la textura ${nombre}`);
  return textura(nombre, d[0], d[1], d[2], { rep: true });
}

// ---------- carteles ----------
/** Letras de neón sobre transparente. */
export function neon(nombre, t, color, { w = 1024, h = 192, letra = TITULO, tam = 0.62, marco = false } = {}) {
  return textura(`neon-${nombre}`, w, h, (g) => {
    const pinta = () => {
      g.clearRect(0, 0, w, h); let px = h * tam; g.font = `${px}px ${letra}`; const m = g.measureText(t).width; if (m > w * 0.92) { px *= w * 0.92 / m; g.font = `${px}px ${letra}`; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const [bl, c, lw] of [[h * 0.22, color, h * 0.05], [h * 0.1, color, h * 0.035]]) { g.shadowColor = c; g.shadowBlur = bl; g.strokeStyle = c; g.lineWidth = lw; g.strokeText(t, w / 2, h * 0.53); if (marco) g.strokeRect(h * 0.12, h * 0.12, w - h * 0.24, h - h * 0.24); }
      g.shadowBlur = 0; g.fillStyle = '#fffdf4'; g.fillText(t, w / 2, h * 0.53);
    };
    pinta();
  }, { alfa: true, doble: true });
}
/** Un texto en un plano, para poner donde sea. Devuelve una malla con .poner(texto, color). */
export function letrero(w, h, { px = 256, letra = TEXTO, peso = 700, fondo = null, borde = '#0b0f0d', color = '#fff6df', vert = false, suelto = false } = {}) {
  const W = Math.round(px * w / h), [c, g] = lienzo(W, px), t = aTextura(c, { mip: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: !suelto })); m.material.userData.propio = true;
  let antes = null;
  m.poner = (texto, col = color) => {
    if (antes === `${texto}|${col}`) return m;
    antes = `${texto}|${col}`;
    g.clearRect(0, 0, W, px);
    if (fondo && texto) { g.fillStyle = fondo; g.beginPath(); g.roundRect(px * 0.04, px * 0.04, W - px * 0.08, px * 0.92, px * 0.2); g.fill(); }
    const l = String(texto).split('\n'); let s = px * (l.length > 1 ? 0.8 / l.length : 0.62); g.font = `${peso} ${s}px ${letra}`;
    const mas = Math.max(...l.map((x) => g.measureText(x).width)); if (mas > W * 0.9) { s *= W * 0.9 / mas; g.font = `${peso} ${s}px ${letra}`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    l.forEach((x, i) => { const y = px / 2 + (i - (l.length - 1) / 2) * s * 1.12 + s * 0.06; if (!fondo) { g.strokeStyle = borde; g.lineWidth = s * 0.2; g.strokeText(x, W / 2, y); } g.fillStyle = col; g.fillText(x, W / 2, y); });
    t.needsUpdate = true; m.visible = !!texto;
    return m;
  };
  return m;
}
