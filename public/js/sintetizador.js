// Los instrumentos de la música de fondo, sintetizados (sin archivos): los usan musicaFondo.js (battle royale) y los demás
// juegos con sus propios temas. Un tema es { bpm, compases, capas: { nombre: { vol, notas | golpes, inst, pan, eco } } }
// con la notación de musicaFondo.js. No toca nada al importarse.
//
//   await rendir(tema, 'bajo')   → AudioBuffer con esa capa, listo para repetirse sin corte
import { herramientas, FRECUENCIA } from './sonidos.js';

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function frecuencia(nota) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(nota);
  if (!m) throw new Error('nota ' + nota);
  return 440 * 2 ** ((12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) - 69) / 12);
}

// ---------- Instrumentos (sobre las herramientas de sonidos.js) ----------
// un oscilador con entrada, cuerpo y salida, opcionalmente por un filtro
function sostenida({ c, salida }, t, dur, { onda, f, vol, ataque, cuerpo = 1, suelta, desafina = 0, filtro = null }) {
  const o = c.createOscillator(); o.type = onda; o.frequency.value = f; o.detune.value = desafina;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + ataque);
  if (cuerpo < 1) g.gain.setTargetAtTime(vol * cuerpo, t + ataque + 0.03, 0.15);
  g.gain.setTargetAtTime(0, Math.max(t + ataque + 0.03, t + dur * 0.93), suelta);
  let n = o;
  if (filtro) { const b = c.createBiquadFilter(); b.type = 'lowpass'; filtro(b); n.connect(b); n = b; }
  n.connect(g).connect(salida);
  o.start(t); o.stop(t + dur + suelta * 7);
}
const INST = {
  bajo(K, t, d, f) { K.tono(t, { f, vol: 0.5, a: 0.006, d: d * 2.2 }); K.tono(t, { onda: 'triangle', f: f * 2, vol: 0.28, a: 0.004, d: d * 1.6 }); },
  pluck(K, t, d, f) { K.tono(t, { onda: 'triangle', f, vol: 0.22, a: 0.002, d: 0.42 }); K.tono(t, { f: f * 2, vol: 0.07, a: 0.002, d: 0.25 }); },
  cuerdas(K, t, d, f) { for (const x of [-7, 7]) sostenida(K, t, d, { onda: 'sawtooth', f, vol: 0.055, ataque: 0.35, suelta: 0.13, desafina: x, filtro: (b) => { b.frequency.value = 1100; } }); },
  melodia(K, t, d, f) { for (const [onda, m, vol] of [['triangle', 1, 0.24], ['square', 1, 0.045], ['sine', 2, 0.05]]) sostenida(K, t, d, { onda, f: f * m, vol, ataque: 0.015, cuerpo: 0.6, suelta: 0.05 }); },
  metales(K, t, d, f) {
    for (const x of [-6, 6]) sostenida(K, t, d, { onda: 'sawtooth', f, vol: 0.07, ataque: 0.02, suelta: 0.06, desafina: x, filtro: (b) => { b.Q.value = 1.2; b.frequency.setValueAtTime(500, t); b.frequency.exponentialRampToValueAtTime(2600, t + 0.07); b.frequency.setTargetAtTime(1400, t + 0.1, 0.2); } });
  },
};
const GOLPES = {
  bombo(K, t) { K.tono(t, { f: 140, f2: 46, tf: 0.06, vol: 0.9, d: 0.3 }); K.ruido(t, { tipo: 'bandpass', f: 2500, vol: 0.15, d: 0.02 }); },
  caja(K, t) { K.ruido(t, { tipo: 'bandpass', f: 1900, q: 0.6, vol: 0.5, d: 0.2 }); K.tono(t, { onda: 'triangle', f: 210, f2: 165, vol: 0.35, d: 0.12 }); },
  palmas(K, t) { for (const k of [0, 0.011, 0.023]) K.ruido(t + k, { tipo: 'bandpass', f: 1200, q: 1.2, vol: 0.4, d: k > 0.02 ? 0.2 : 0.03 }); },
  hat(K, t) { K.ruido(t, { tipo: 'highpass', f: 7000, vol: 0.12, d: 0.06 }); },
  tom(K, t, fuerte) { K.tono(t, { f: fuerte ? 120 : 165, f2: fuerte ? 68 : 110, tf: 0.08, vol: fuerte ? 0.8 : 0.45, d: 0.4 }); K.ruido(t, { tipo: 'bandpass', f: fuerte ? 450 : 1500, q: 0.8, vol: 0.25, d: 0.05 }); },
};

/** Calcula una capa a un buffer que se repite sin corte: lo que queda sonando al final se suma al principio. */
export async function rendir(T, nombre, id = '') {
  const X = T.capas[nombre], paso = 60 / T.bpm / 4, pasos = 16 * T.compases;
  const largo = Math.round(pasos * paso * FRECUENCIA), cola = Math.round(FRECUENCIA * (X.eco ? 2.6 : 0.9));
  const c = new OfflineAudioContext(1, largo + cola, FRECUENCIA), mezcla = c.createGain(), K = herramientas(c, mezcla, 3);
  mezcla.connect(c.destination);
  if (X.eco) { // eco a tres semicorcheas, cada vez más opaco: le da aire sin gastar nada al tocarla
    const d = c.createDelay(1), v = c.createGain(), o = c.createBiquadFilter();
    d.delayTime.value = paso * 3; v.gain.value = X.eco; o.type = 'lowpass'; o.frequency.value = 2400;
    mezcla.connect(d); d.connect(o).connect(v); v.connect(c.destination); v.connect(d);
  }
  if (X.notas) {
    const f = X.notas.join(' ').split(/\s+/);
    if (f.length !== pasos) throw new Error(`${id}.${nombre}: ${f.length} lugares, van ${pasos}`);
    for (let i = 0; i < pasos; i++) {
      if (f[i] === '-' || f[i] === '.') continue;
      let l = 1; while (f[i + l] === '-') l++;
      for (const n of f[i].split('+')) INST[X.inst || nombre](K, i * paso, l * paso, frecuencia(n));
    }
  } else for (const [g, s] of Object.entries(X.golpes)) for (let i = 0; i < pasos; i++) { const k = s[i % s.length]; if (k !== '.') GOLPES[g](K, i * paso, k === 'X'); }
  const r = (await c.startRendering()).getChannelData(0);
  const b = new AudioBuffer({ length: largo, sampleRate: FRECUENCIA, numberOfChannels: 1 }), o = b.getChannelData(0);
  o.set(r.subarray(0, largo));
  for (let i = 0; i < cola; i++) o[i] += r[largo + i];
  return b;
}
