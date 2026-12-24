// Los dibujos del Memotest: ocho figuras, cada una con su color (se distinguen por la forma y no solo por el color), en el
// orden de DIBUJOS (recorridos.js). Se dibujan una vez cada una.
//   dibujo(k) → canvas nuevo de 256×256 · tapado() → la cara de atrás
const FONDO = ['#2f6bff', '#ff4d7d', '#6b2fd6', '#14306b', '#ffd23f', '#e8304a', '#1fb36b', '#ff8a1f'], TINTA = '#1b1f4b';
const FIGURAS = [
  (x) => { x.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 38 : 88; x.lineTo(Math.cos(a) * r, Math.sin(a) * r + 6); } x.closePath(); pinta(x, '#ffd23f'); },
  (x) => { x.beginPath(); x.moveTo(0, 80); x.bezierCurveTo(-120, 0, -78, -92, 0, -38); x.bezierCurveTo(78, -92, 120, 0, 0, 80); pinta(x, '#ffffff'); },
  (x) => { x.beginPath(); for (const [a, b] of [[22, -92], [-58, 14], [-10, 14], [-26, 92], [60, -20], [10, -20]]) x.lineTo(a, b); x.closePath(); pinta(x, '#ffe14d'); },
  (x) => { x.beginPath(); x.arc(-4, 0, 82, 0.72, Math.PI * 2 - 0.72); x.bezierCurveTo(-2, -44, -2, 44, 57, 54); pinta(x, '#f4f0ff'); },
  (x) => { x.beginPath(); x.moveTo(0, -92); x.bezierCurveTo(26, -44, 66, -6, 66, 30); x.arc(0, 30, 66, 0, Math.PI); x.bezierCurveTo(-66, -6, -26, -44, 0, -92); pinta(x, '#1d9bf0'); },
  (x) => {
    for (const [a, b, r] of [[-40, -30, 32], [40, -30, 32], [0, -56, 36], [-14, -26, 30], [20, -24, 30]]) { x.beginPath(); x.arc(a, b, r, 0, 7); pinta(x, '#fff3c9'); }
    x.beginPath(); x.moveTo(-58, -8); x.lineTo(58, -8); x.lineTo(42, 86); x.lineTo(-42, 86); x.closePath(); pinta(x, '#ffffff');
    x.fillStyle = '#ffb000'; for (const s of [-1, 0, 1]) { x.beginPath(); x.moveTo(s * 34 - 8, -2); x.lineTo(s * 34 + 8, -2); x.lineTo(s * 25 + 6, 80); x.lineTo(s * 25 - 6, 80); x.fill(); }
  },
  (x) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; x.beginPath(); x.arc(Math.cos(a) * 50, Math.sin(a) * 50, 34, 0, 7); pinta(x, '#ffffff'); } x.beginPath(); x.arc(0, 0, 32, 0, 7); pinta(x, '#ffd23f'); },
  (x) => { x.beginPath(); for (const [a, b] of [[-82, 62], [-88, -48], [-42, 2], [0, -78], [42, 2], [88, -48], [82, 62]]) x.lineTo(a, b); x.closePath(); pinta(x, '#fff06b'); },
];
function pinta(x, c) { x.lineWidth = 13; x.lineJoin = 'round'; x.strokeStyle = TINTA; x.stroke(); x.fillStyle = c; x.fill(); }
function hoja(color) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#ffffff'; x.lineWidth = 10; x.strokeRect(9, 9, 238, 238); x.translate(128, 128); return [c, x]; }
export function dibujo(k) { const [c, x] = hoja(FONDO[k]); FIGURAS[k](x); return c; }
export function tapado() { const [c, x] = hoja('#2a2560'); x.font = '170px Anton, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 14; x.lineJoin = 'round'; x.strokeStyle = TINTA; x.strokeText('?', 0, 10); x.fillStyle = '#8f7dff'; x.fillText('?', 0, 10); return c; }
