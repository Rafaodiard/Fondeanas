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
  sube() { nota(500, 0, 0.09, { v: 0.09, hasta: 760 }); },
};
export const sonido = {
  /** v: volumen de 0 a 1, para lo que suena lejos. */
  tocar(k, v = 1) { if (!ctx || !prendido || ctx.state !== 'running' || v <= 0.02) return; lejos = v; try { SONIDOS[k]?.(); } catch { /* sin audio se juega igual */ } },
  get prendido() { return prendido; },
  cambiar() { prendido = !prendido; guardado.poner('sonido', prendido); if (salida) salida.gain.value = prendido ? 0.5 : 0; return prendido; },
};
