// Música de fondo propia, sintetizada (sin archivos): el menú y la sala, el bus y los últimos en pie.
// Cada tema son capas (bajo, cuerdas, melodía, percusión…) que se calculan una sola vez a un buffer que se repite sin
// corte. Tocarlas cuesta lo mismo que reproducir un sonido: nada de osciladores en vivo, por las compus flojas.
//
//   const m = crearMusicaFondo({ momento, callada })
//     momento()  → 'menu' | 'sala' | 'bus' | 'final' | null   qué está pasando (se pregunta 4 veces por segundo)
//     callada()  → true mientras suena un baile
//   m.pelea()    hubo tiros o daño cerca: la música se calla y vuelve sola a los 7 s sin pelea
//   m.estado()   para pruebas
//
// El arreglo dice qué capas suenan en cada vuelta, así el mismo tema va creciendo y no cansa. El volumen es el canal
// 'musica' de audio.js (opción "Música"). Notación de las notas: la misma de musica.js.
import { salidaMusica } from './audio.js';
import { opcion } from './controles.js';
import { herramientas, FRECUENCIA } from './sonidos.js';

export const TEMAS = {
  // Re mixolidio, tranquilo pero con ganas
  menu: {
    bpm: 96, compases: 4,
    capas: {
      bajo: { vol: 0.8, notas: ['D2 - - . . . D2 - . . D2 - A1 - - .', 'C2 - - . . . C2 - . . C2 - G1 - - .', 'B1 - - . . . B1 - . . B1 - D2 - - .', 'G1 - - . . . G1 - A1 - - - A1 - C2 .'] },
      cuerdas: { vol: 1.2, notas: ['D4+F#4+A4 - - - - - - - - - - - - - - -', 'C4+E4+G4 - - - - - - - - - - - - - - -', 'D4+G4+B4 - - - - - - - - - - - - - - -', 'B3+D4+G4 - - - - - - - C#4+E4+A4 - - - - - - -'] },
      pluck: { vol: 1.25, pan: -0.3, eco: 0.3, notas: ['D4 . A4 . D5 . A4 . F#5 . D5 . A4 . F#4 .', 'C4 . G4 . C5 . G4 . E5 . C5 . G4 . E4 .', 'B3 . G4 . B4 . G4 . D5 . B4 . G4 . D4 .', 'G3 . D4 . G4 . B4 . A4 . C#5 . E5 . C#5 .'] },
      melodia: { vol: 0.62, pan: 0.12, eco: 0.3, notas: ['D4 - A4 - D5 - - - - - . . C5 - A4 -', 'G4 - - - - - . . E4 - G4 - C5 - - -', 'B4 - - - A4 - G4 - D5 - - - - - . .', 'B4 - A4 - G4 - - - A4 - - - - - . .'] },
      melodia2: { vol: 0.58, pan: 0.12, eco: 0.3, inst: 'melodia', notas: ['F#5 - - - E5 - D5 - A4 - - - - - . .', 'E5 - - - D5 - C5 - G4 - - - - - . .', 'D5 - - - B4 - D5 - G5 - - - F#5 - D5 -', 'D5 - - - B4 - D5 - C#5 - - - E5 - - -'] },
      perc: { vol: 0.7, golpes: { tom: 'X..x..X...x.x...X..x..X...x.x.x.', hat: '..x...x...x...x.', palmas: '............X...' } },
    },
  },
  // Re menor, para saltar
  bus: {
    bpm: 124, compases: 4,
    capas: {
      bajo: { vol: 0.75, notas: ['D2 . D2 D2 . D2 . D2 D2 . D2 D2 . D2 F2 .', 'Bb1 . Bb1 Bb1 . Bb1 . Bb1 Bb1 . Bb1 Bb1 . Bb1 D2 .', 'F2 . F2 F2 . F2 . F2 F2 . F2 F2 . F2 G2 .', 'C2 . C2 C2 . C2 . C2 C2 . C2 C2 . E2 C2 .'] },
      metales: { vol: 1.3, pan: -0.2, eco: 0.2, notas: ['. . . . . . . . D4+F4+A4 - - . D4+F4+A4 . . .', '. . . . . . . . D4+F4+Bb4 - - . D4+F4+Bb4 . . .', '. . . . . . . . C4+F4+A4 - - . C4+F4+A4 . . .', '. . . . . . . . C4+E4+G4 - - . E4+G4+C5 - - -'] },
      melodia: { vol: 0.68, pan: 0.12, eco: 0.25, notas: ['D4 - A4 - D5 - - - . . C5 - A4 - - -', 'Bb4 - - - A4 - F4 - - - - - . . . .', 'C5 - A4 - F4 - A4 - C5 - - - D5 - - -', 'E5 - - - D5 - C5 - G4 - - - - - . .'] },
      perc: { vol: 0.7, golpes: { bombo: 'x...x...x...x...', caja: '....x.......x.xx', hat: '..x...x...x...x.' } },
    },
  },
  // Re frigio, tensa y baja: los pasos se tienen que seguir oyendo
  final: {
    bpm: 132, compases: 4,
    capas: {
      bajo: { vol: 0.7, notas: ['D2 D2 . D2 D2 . D2 . D2 D2 . D2 D2 . D2 .', 'C2 C2 . C2 C2 . C2 . C2 C2 . C2 C2 . C2 .', 'Bb1 Bb1 . Bb1 Bb1 . Bb1 . Bb1 Bb1 . Bb1 Bb1 . Bb1 .', 'A1 A1 . A1 A1 . A1 . A1 A1 . A1 C#2 . E2 .'] },
      pluck: { vol: 1.3, pan: 0.25, eco: 0.35, notas: ['D4 . . Eb4 . . D4 . A4 . . Bb4 . . A4 .', 'D4 . . Eb4 . . D4 . G4 . . A4 . . G4 .', 'D4 . . Eb4 . . D4 . F4 . . G4 . . F4 .', 'C#4 . . D4 . . E4 . G4 . . E4 . . C#4 .'] },
      cuerdas: { vol: 0.9, notas: ['D3+A3+D4 - - - - - - - - - - - - - - -', 'C3+G3+D4 - - - - - - - - - - - - - - -', 'Bb2+F3+D4 - - - - - - - - - - - - - - -', 'A2+E3+C#4+G4 - - - - - - - - - - - - - - -'] },
      perc: { vol: 0.55, golpes: { tom: 'X.xx..X.X.xx.x.x', bombo: 'x.......x.......', hat: 'xxxxxxxxxxxxxxxx' } },
    },
  },
};

// Qué tema va en cada momento, qué tan fuerte y qué capas suenan en cada vuelta (después de la última, vuelve a `desde`).
// El menú y la sala comparten tema: al entrar a una sala la música sigue de largo y solo cambia el arreglo.
export const MOMENTOS = {
  menu: { tema: 'menu', vol: 0.8, entra: 1.2, desde: 0, arreglo: ['cuerdas pluck', 'cuerdas pluck bajo', 'cuerdas pluck bajo perc melodia', 'cuerdas pluck bajo perc melodia', 'cuerdas bajo perc melodia2', 'cuerdas pluck bajo perc melodia2', 'cuerdas pluck', 'cuerdas pluck bajo perc'] },
  sala: { tema: 'menu', vol: 0.85, entra: 1, desde: 0, arreglo: ['cuerdas pluck bajo perc', 'cuerdas pluck bajo perc melodia', 'cuerdas pluck bajo perc melodia2', 'pluck bajo perc'] },
  bus: { tema: 'bus', vol: 1, entra: 0.1, desde: 1, arreglo: ['bajo perc metales', 'bajo perc metales melodia', 'bajo perc metales melodia', 'bajo perc'] },
  final: { tema: 'final', vol: 0.5, entra: 2.5, desde: 2, arreglo: ['bajo perc', 'bajo perc pluck', 'bajo perc cuerdas', 'bajo perc pluck cuerdas'] },
};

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

/** Segundos que dura una vuelta del tema. */
export const vuelta = (id) => TEMAS[id].compases * 4 * 60 / TEMAS[id].bpm;

/** Calcula una capa a un buffer que se repite sin corte: lo que queda sonando al final se suma al principio. */
export async function rendirCapa(id, nombre) {
  const T = TEMAS[id], X = T.capas[nombre], paso = 60 / T.bpm / 4, pasos = 16 * T.compases;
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

// ---------- Reproductor ----------
const SIN_PELEA = 7000; // ms sin tiros ni daño para que vuelva
export function crearMusicaFondo({ momento, callada = () => false }) {
  const buffers = new Map();  // tema → { capa: AudioBuffer } (o la promesa, mientras se calcula)
  let actual = null;          // { tema, momento, t0, largo, capas: { nombre: { src, g } }, g, hecha, desde }
  let ultimaPelea = -Infinity, nivel = 0;

  // las capas de un tema se calculan de a una, dejando respirar al juego en el medio
  function preparar(tema) {
    if (buffers.has(tema)) return;
    buffers.set(tema, null);
    (async () => {
      const capas = {};
      for (const n of Object.keys(TEMAS[tema].capas)) { capas[n] = await rendirCapa(tema, n); await new Promise((r) => setTimeout(r, 15)); }
      buffers.set(tema, capas);
    })().catch((e) => console.warn('No se pudo preparar la música', tema, e));
  }
  function soltar(seg) {
    if (!actual) return;
    const a = actual, t = a.ctx.currentTime;
    actual = null; nivel = 0;
    a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, seg / 4);
    for (const { src } of Object.values(a.capas)) src.stop(t + seg + 0.1);
    setTimeout(() => a.g.disconnect(), (seg + 0.5) * 1000);
    buffers.delete(a.tema); // no guardar memoria de lo que ya pasó
  }
  function arrancar(tema, M, sal) {
    const { ctx, salida } = sal, g = ctx.createGain(), t0 = ctx.currentTime + 0.06, capas = {};
    g.gain.value = 0; g.connect(salida);
    for (const [n, b] of Object.entries(buffers.get(tema))) {
      const X = TEMAS[tema].capas[n], src = ctx.createBufferSource(), gc = ctx.createGain();
      src.buffer = b; src.loop = true; gc.gain.value = 0;
      src.connect(gc);
      if (X.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = X.pan; gc.connect(p); p.connect(g); } else gc.connect(g);
      src.start(t0);
      capas[n] = { src, g: gc, vol: X.vol, on: false };
    }
    actual = { ctx, tema, M: null, g, t0, largo: vuelta(tema), capas, inicio: 0, hecha: -1 };
    arreglar(M);
  }
  // Prende y apaga capas justo al empezar cada vuelta. Al cambiar de momento con el mismo tema espera a la próxima.
  function arreglar(M) {
    const a = actual, t = a.ctx.currentTime;
    const ahora = Math.max(0, Math.floor((t - a.t0) / a.largo));
    if (a.M !== M) { a.inicio = a.M ? ahora + 1 : 0; a.M = M; if (a.hecha >= a.inicio) a.hecha = a.inicio - 1; }
    const sig = a.hecha < ahora ? ahora : ahora + 1; // la vuelta que falta programar: esta (si recién empieza) o la próxima
    if (sig <= a.hecha || sig < a.inicio || (sig > ahora && a.t0 + sig * a.largo - t > 0.6)) return;
    a.hecha = sig;
    let i = sig - a.inicio;
    const n = M.arreglo.length;
    if (i >= n) i = M.desde + (i - M.desde) % (n - M.desde);
    const prendidas = M.arreglo[i].split(' '), cuando = Math.max(t, a.t0 + sig * a.largo);
    for (const [nombre, k] of Object.entries(a.capas)) {
      const on = prendidas.includes(nombre);
      if (on === k.on) continue;
      k.on = on;
      k.g.gain.setTargetAtTime(on ? k.vol : 0, cuando, on ? 0.01 : 0.12);
    }
    a.suenan = prendidas;
  }
  function revisar() {
    if (document.hidden) return;
    const cual = opcion('volMusica') > 0 ? momento() : null, M = MOMENTOS[cual];
    if (!M) { soltar(cual === null && opcion('volMusica') > 0 ? 2 : 0.4); return; }
    if (actual && actual.tema !== M.tema) soltar(1.2);
    const sal = salidaMusica();
    if (!sal) return; // todavía no hubo un clic: el navegador no deja sonar
    if (!actual) {
      preparar(M.tema);
      if (!buffers.get(M.tema)) return;
      arrancar(M.tema, M, sal);
    } else arreglar(M);
    const pelea = cual === 'final' && performance.now() - ultimaPelea < SIN_PELEA;
    const v = pelea || callada() ? 0 : M.vol;
    if (v !== nivel) { actual.g.gain.cancelScheduledValues(actual.ctx.currentTime); actual.g.gain.setTargetAtTime(v, actual.ctx.currentTime, v ? (nivel === 0 ? M.entra : 0.5) / 2 : 0.15); nivel = v; }
  }
  const reloj = setInterval(revisar, 250);
  return {
    pelea() { ultimaPelea = performance.now(); },
    revisar,
    parar() { clearInterval(reloj); soltar(0.2); },
    estado: () => ({ tema: actual?.tema || null, nivel, capas: actual?.suenan || [], arreglo: actual ? Object.keys(MOMENTOS).find((k) => MOMENTOS[k] === actual.M) : null, enMemoria: [...buffers.keys()] }),
  };
}
