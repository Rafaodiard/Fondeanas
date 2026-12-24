// Sonidos del casino, hechos por código (sin archivos). El audio arranca con el primer toque, como pide el navegador.
import { guardado } from './util.js';

let ctx = null, salida = null, ruido = null, lejos = 1, prendido = guardado.leer('sonido', true);
function arrancar() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  salida = ctx.createGain(); salida.gain.value = prendido ? 0.5 : 0;
  salida.connect(ctx.destination);
  ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
addEventListener('pointerdown', arrancar, { passive: true });
addEventListener('keydown', arrancar);

function nota(f, t, dura, { tipo = 'triangle', v = 0.2, hasta = f } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), a = ctx.currentTime + t;
  o.type = tipo; o.frequency.setValueAtTime(f, a); if (hasta !== f) o.frequency.exponentialRampToValueAtTime(hasta, a + dura);
  g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * lejos), a + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, a + dura);
  o.connect(g).connect(salida); o.start(a); o.stop(a + dura + 0.02);
}
function soplo(t, dura, { f = 2000, q = 1, v = 0.2, tipo = 'bandpass' } = {}) {
  const b = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(), a = ctx.currentTime + t;
  b.buffer = ruido; k.type = tipo; k.frequency.value = f; k.Q.value = q;
  g.gain.setValueAtTime(Math.max(0.0002, v * lejos), a); g.gain.exponentialRampToValueAtTime(0.0001, a + dura);
  b.connect(k).connect(g).connect(salida); b.start(a, Math.random() * 0.5); b.stop(a + dura + 0.02);
}
const SONIDOS = {
  ficha() { nota(2100, 0, 0.06, { v: 0.09 }); nota(3200, 0.025, 0.05, { v: 0.06 }); soplo(0, 0.03, { f: 4000, v: 0.1 }); },
  carta() { soplo(0, 0.09, { f: 2600, q: 0.7, v: 0.22 }); },
  tic() { nota(1500, 0, 0.025, { tipo: 'square', v: 0.035 }); },
  para() { nota(180, 0, 0.12, { tipo: 'square', v: 0.09, hasta: 90 }); soplo(0, 0.05, { f: 900, v: 0.16 }); },
  dado() { for (let i = 0; i < 4; i++) soplo(i * 0.07 + Math.random() * 0.03, 0.04, { f: 1300 + Math.random() * 900, q: 3, v: 0.3 }); },
  boton() { nota(660, 0, 0.05, { v: 0.06 }); },
  gana() { [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.08, 0.28, { v: 0.14 })); },
  golpe() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { nota(f, i * 0.09, 0.5, { v: 0.15 }); nota(f * 2, i * 0.09 + 0.02, 0.3, { tipo: 'sine', v: 0.06 }); }); for (let i = 0; i < 14; i++) nota(2000 + Math.random() * 1600, 0.4 + i * 0.05, 0.07, { v: 0.05 }); },
  pierde() { nota(220, 0, 0.22, { v: 0.1, hasta: 165 }); },
  objetivo() { [392, 523, 659, 784].forEach((f, i) => nota(f, i * 0.12, 0.6, { v: 0.13 })); nota(1047, 0.5, 0.9, { v: 0.14 }); },
  derrota() { [330, 294, 262, 196].forEach((f, i) => nota(f, i * 0.26, 0.5, { tipo: 'sawtooth', v: 0.06 })); },
  explota() { soplo(0, 0.7, { f: 300, q: 0.4, v: 0.6, tipo: 'lowpass' }); nota(120, 0, 0.5, { v: 0.3, hasta: 35 }); },
  dormir() { [523, 440, 349, 262].forEach((f, i) => nota(f, i * 0.35, 0.9, { tipo: 'sine', v: 0.1 })); },
  trote() { soplo(0, 0.04, { f: 260, q: 2, v: 0.28 }); },
  largada() { nota(392, 0, 0.12, { tipo: 'square', v: 0.05 }); nota(523, 0.13, 0.12, { tipo: 'square', v: 0.05 }); nota(784, 0.26, 0.3, { tipo: 'square', v: 0.05 }); },
  clavo() { nota(1200 + Math.random() * 900, 0, 0.05, { v: 0.07 }); },
  mu() { nota(150, 0, 0.9, { tipo: 'sawtooth', v: 0.1, hasta: 105 }); nota(302, 0.03, 0.8, { v: 0.05, hasta: 212 }); },
  plop() { nota(420, 0, 0.12, { tipo: 'sine', v: 0.25, hasta: 110 }); },
  coco() { nota(900, 0, 0.05, { tipo: 'square', v: 0.04, hasta: 700 }); nota(1000, 0.08, 0.09, { tipo: 'square', v: 0.045, hasta: 620 }); },
  bocina() { nota(392, 0, 0.45, { tipo: 'square', v: 0.07 }); nota(494, 0, 0.45, { tipo: 'square', v: 0.07 }); },
  campana() { [220, 441, 607].forEach((f, i) => nota(f, 0, 1.6 - i * 0.4, { tipo: 'sine', v: 0.14 / (i + 1) })); },
  piedra() { soplo(0, 0.06, { f: 700, q: 2, v: 0.3 }); nota(620, 0.02, 0.1, { v: 0.08, hasta: 800 }); },
  paso() { soplo(0, 0.05, { f: 240 + Math.random() * 90, q: 1.2, v: 0.16 }); },
  puertas() { soplo(0, 0.75, { f: 420, q: 0.8, v: 0.13 }); nota(95, 0.6, 0.12, { v: 0.12, hasta: 60 }); },
  ding() { nota(1319, 0, 0.9, { tipo: 'sine', v: 0.12 }); nota(1047, 0.22, 1.1, { tipo: 'sine', v: 0.11 }); },
  motor() { nota(62, 0, 1.3, { tipo: 'triangle', v: 0.16, hasta: 84 }); soplo(0, 1.2, { f: 150, q: 0.6, v: 0.12, tipo: 'lowpass' }); },
  puerta() { nota(140, 0, 0.12, { v: 0.12, hasta: 70 }); soplo(0.02, 0.18, { f: 500, q: 0.7, v: 0.16 }); },
  coche() { soplo(0, 1.6, { f: 190, q: 0.5, v: 0.3, tipo: 'lowpass' }); nota(70, 0, 1.5, { tipo: 'sawtooth', v: 0.05, hasta: 120 }); },
  sube() { nota(500, 0, 0.09, { v: 0.09, hasta: 760 }); },
};

// ---------- la música de cada lugar ----------
// Un trío chiquito que improvisa sobre cuatro acordes, más el murmullo de la gente. Se toca de a un compás.
const MUSICA = {
  calle: { bpm: 66, raiz: 41, acordes: [[0, 3, 7, 10], [5, 8, 12, 15]], v: 0.4, murmullo: 0.012, f: 300 },
  piso1: { bpm: 104, raiz: 43, acordes: [[2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 11], [9, 12, 16, 19]], v: 1, murmullo: 0.03, f: 520, camina: true },
  piso2: { bpm: 122, raiz: 48, acordes: [[0, 4, 7], [7, 11, 14], [5, 9, 12], [7, 11, 14]], v: 0.85, murmullo: 0.034, f: 640, feria: true },
  piso3: { bpm: 92, raiz: 38, acordes: [[0, 3, 7, 10], [0, 3, 6, 10], [-2, 2, 5, 8], [1, 5, 8, 11]], v: 0.85, murmullo: 0.02, f: 380, camina: true },
  piso4: { bpm: 112, raiz: 45, acordes: [[0, 4, 7, 9], [2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 9]], v: 0.85, murmullo: 0.028, f: 700, bossa: true },
  piso5: { bpm: 72, raiz: 40, acordes: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [2, 5, 9, 12]], v: 0.8, murmullo: 0.012, f: 340 },
};
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
let lugar = null, compas = 0, proximo = 0, gente = null, reloj = 0;
function tocarCompas() {
  const M = MUSICA[lugar]; if (!M || !ctx || !prendido || ctx.state !== 'running' || document.hidden) { proximo = 0; return; }
  if (!proximo || proximo < ctx.currentTime) proximo = ctx.currentTime + 0.1;
  const negra = 60 / M.bpm;
  while (proximo < ctx.currentTime + 1.2) {
    const a = M.acordes[Math.floor(compas / 1) % M.acordes.length], t = proximo - ctx.currentTime, r = M.raiz, antes = lejos; lejos = M.v;
    if (M.camina) [a[0], a[1], a[2], a[1] + (Math.random() < 0.5 ? 1 : -1)].forEach((n, i) => nota(hz(r + n - 12), t + i * negra, negra * 0.9, { v: 0.085 }));
    else if (M.feria) for (let i = 0; i < 4; i++) nota(hz(r + (i % 2 ? a[1 + (i >> 1) % 2] : a[0] - 12)), t + i * negra, negra * 0.4, { tipo: 'square', v: 0.016 });
    else if (M.bossa) for (const [i, n] of [[0, 0], [1.5, 2], [2, 2], [3.5, 0]]) nota(hz(r + a[n] - 12), t + i * negra, negra * 0.8, { v: 0.08 });
    else nota(hz(r + a[0] - 12), t, negra * 3.8, { v: 0.07 });
    const golpes = M.camina ? [1.66, 3] : M.bossa ? [0, 1.5, 3] : M.feria ? [] : [0.5];
    for (const g of golpes) for (const n of a.slice(1)) nota(hz(r + n + 12), t + g * negra, negra * (M.camina ? 0.35 : 1.6), { tipo: 'sine', v: 0.02 });
    if (M.camina || M.bossa) for (let i = 0; i < 4; i++) { soplo(t + i * negra, 0.05, { f: 7000, q: 0.8, v: 0.012 }); if (i % 2) soplo(t + (i + 0.66) * negra, 0.03, { f: 8000, q: 0.8, v: 0.009 }); }
    if (Math.random() < 0.62) for (let i = 0, d = Math.random() * 2; i < 3 + Math.random() * 3 && d < 3.7; i++, d += [0.5, 0.66, 1][Math.floor(Math.random() * 3)]) nota(hz(r + 24 + a[Math.floor(Math.random() * a.length)] - (Math.random() < 0.3 ? 12 : 0)), t + d * negra, negra * 0.7, { tipo: M.feria ? 'square' : 'sine', v: M.feria ? 0.012 : 0.03 });
    lejos = antes; compas++; proximo += negra * 4;
  }
}
function murmurar() {
  const M = MUSICA[lugar]; if (!ctx) return;
  if (!gente) { const b = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = ruido; b.loop = true; k.type = 'bandpass'; k.Q.value = 0.7; g.gain.value = 0; b.connect(k).connect(g).connect(salida); b.start(); gente = { k, g }; }
  gente.g.gain.setTargetAtTime(M?.murmullo || 0, ctx.currentTime, 0.6); gente.k.frequency.setTargetAtTime(M?.f || 400, ctx.currentTime, 0.6);
}
export const sonido = {
  /** Pone la música y el murmullo de un lugar (null: silencio). */
  ambiente(l) { if (lugar === l) return; lugar = l; compas = 0; proximo = 0; murmurar(); clearInterval(reloj); if (l && MUSICA[l]) reloj = setInterval(() => { if (ctx && !gente) murmurar(); tocarCompas(); }, 400); },
  /** v: volumen de 0 a 1, para lo que suena lejos. */
  tocar(k, v = 1) { if (!ctx || !prendido || ctx.state !== 'running' || v <= 0.02) return; lejos = v; try { SONIDOS[k]?.(); } catch { /* sin audio se juega igual */ } },
  get prendido() { return prendido; },
  cambiar() { prendido = !prendido; guardado.poner('sonido', prendido); if (salida) salida.gain.value = prendido ? 0.5 : 0; return prendido; },
};
