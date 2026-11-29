// Música de los bailes, sintetizada con WebAudio (sin archivos), al mismo tempo que la animación de cada baile.
// Cada baile de skins.js tiene su tema en TEMAS: percusión (cadenas de 16 pasos por compás) y pistas con notas.
//   musica.tocar(id, { clave, vol })  arranca el tema del baile (si ya suena con esa clave, solo cambia el volumen)
//   musica.volumen(v)                 0 a 1 (por ejemplo, más bajo cuando baila otro jugador lejos)
//   musica.parar(prefijo?)            corta (si se da un prefijo, solo si la clave actual empieza con él)
//   musica.sonando                    la clave de lo que suena (o null)
// El volumen sale de la opción "Música de los bailes" (controles.js) y del volumen general (audio.js).
//
// Notación: percusión 'x' golpe, 'X' acentuado, 'o' platillo abierto (en hat), '.' nada. Notas: 16 lugares por
// compás separados por espacios: 'C4' arranca una nota, 'C4+E4+G4' un acorde, '-' la sostiene, '.' silencio.
import { salidaAudio } from './audio.js';
import { opcion } from './controles.js';

const rep = (s, n) => Array(n).fill(s).join(' ');
// rasguido del malambo: golpe, silencio, dos golpes (4 lugares)
const MI = 'E3+G3+B3+E4 . E3+G3+B3+E4 E3+G3+B3+E4', SI7 = 'B2+D#3+F#3+B3 . B2+D#3+F#3+B3 B2+D#3+F#3+B3';
const LAm = 'A2+E3+A3+C4 . A2+E3+A3+C4 A2+E3+A3+C4';
export const TEMAS = {
  paso_basico: {
    bpm: 96, compases: 2,
    bombo: 'x.....x.x.......', caja: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    pistas: [
      { inst: 'bajo', tipo: 'sawtooth', notas: ['C2 - - . . . C2 - E2 - - . G1 - - .', 'A1 - - . . . A1 - G1 - - . G1 - B1 .'] },
      { inst: 'acordes', tipo: 'triangle', notas: ['. . . . C4+E4+G4 - . . . . . . C4+E4+G4 - . .', '. . . . A3+C4+E4 - . . . . . . G3+B3+D4 - . .'] },
      { inst: 'melodia', tipo: 'square', notas: ['E5 - G5 - . . E5 . D5 - C5 - . . . .', 'C5 - D5 - . . E5 . D5 - - - . . . .'] },
    ],
  },
  palmas: {
    bpm: 120, compases: 2,
    bombo: 'x...x...x...x...', palmas: '....X.......X...', hat: '..x...x...x...x.',
    pistas: [
      { inst: 'bajo', tipo: 'sawtooth', notas: ['E2 . E3 . E2 . E3 . E2 . E3 . E2 . E3 .', 'A1 . A2 . A1 . A2 . B1 . B2 . B1 . B2 .'] },
      { inst: 'melodia', tipo: 'square', notas: ['B4 - . B4 . . G#4 - . . E4 - . . . .', 'A4 - . A4 . . B4 - . . C#5 - B4 - . .'] },
    ],
  },
  modo_robot: {
    bpm: 120, compases: 2,
    bombo: 'x.....x...x.....', caja: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    pistas: [
      { inst: 'bajo', tipo: 'square', notas: ['C2 C3 G2 C3 Eb2 C3 G2 Bb2 C2 C3 G2 C3 Eb2 C3 G2 Bb2', 'Ab1 Ab2 Eb2 Ab2 C2 Ab2 Eb2 G2 Bb1 Bb2 F2 Bb2 D2 Bb2 F2 Ab2'] },
      { inst: 'pluck', tipo: 'square', notas: ['C5 . . C5 . . G5 . . . Eb5 . . . . .', 'Ab4 . . Ab4 . . Eb5 . . . D5 . C5 . . .'] },
    ],
  },
  cumbia: {
    bpm: 90, compases: 2,
    guiro: 'X.xxX.xxX.xxX.xx', bombo: 'x.......x.......', tom: '....x.......x.x.',
    pistas: [
      { inst: 'bajo', tipo: 'triangle', notas: ['A1 - . . E2 - . . A1 - . . E2 - . .', 'D2 - . . A1 - . . E2 - . . B1 - . .'] },
      { inst: 'acordeon', tipo: 'square', notas: ['E5 - C5 - A4 - C5 - E5 - D5 C5 B4 - . .', 'D5 - F5 - A5 - F5 - E5 - D5 C5 B4 - G#4 -'] },
    ],
  },
  twist: {
    bpm: 131, compases: 2,
    bombo: 'x.....x.x.....x.', caja: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    pistas: [
      { inst: 'bajo', tipo: 'sawtooth', notas: ['C2 - E2 - G2 - A2 - Bb2 - A2 - G2 - E2 -', 'F2 - A2 - C3 - D3 - Eb3 - D3 - C3 - A2 -'] },
      { inst: 'saxo', tipo: 'sawtooth', notas: ['. . G4 - Bb4 - C5 - - - Bb4 G4 - - . .', '. . C5 - Eb5 - F5 - - - Eb5 C5 - - . .'] },
    ],
  },
  disco: {
    bpm: 120, compases: 2,
    bombo: 'x...x...x...x...', palmas: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.',
    pistas: [
      { inst: 'bajo', tipo: 'sawtooth', notas: ['F2 . F3 . F2 . F3 . F2 . F3 . F2 . F3 .', 'G2 . G3 . G2 . G3 . A2 . A3 . A2 . C3 .'] },
      { inst: 'cuerdas', tipo: 'sawtooth', notas: ['F4+A4+C5 - - - - - - - . . F4+A4+C5 - . . . .', 'G4+Bb4+D5 - - - - - - - A4+C5+E5 - - - - - - -'] },
      { inst: 'pluck', tipo: 'triangle', notas: ['C6 . A5 . C6 - . . . . . . . . . .', 'D6 . Bb5 . D6 - . . E6 . C6 . E6 - . .'] },
    ],
  },
  ola: {
    bpm: 120, compases: 2,
    bombo: 'x.......x.......', palmas: '....x.......x...', hat: '..x...x...x...x.',
    pistas: [
      { inst: 'bajo', tipo: 'sine', notas: ['D2 - - - - - - - D2 - - - - - - -', 'Bb1 - - - - - - - C2 - - - - - - -'] },
      { inst: 'cuerdas', tipo: 'triangle', notas: ['D4+F4+A4 - - - - - - - - - - - - - - -', 'Bb3+D4+F4 - - - - - - - C4+E4+G4 - - - - - - -'] },
      { inst: 'pluck', tipo: 'triangle', notas: ['D5 . A4 . F5 . A4 . D5 . A4 . F5 . E5 .', 'D5 . Bb4 . F5 . Bb4 . E5 . C5 . G5 . E5 .'] },
    ],
  },
  rockero: {
    bpm: 144, compases: 2,
    bombo: 'x.......x.x.....', caja: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', platillo: 'x' + '.'.repeat(31),
    pistas: [
      { inst: 'guitarra', notas: ['E2+B2+E3 . E2+B2+E3 . E2+B2+E3 . G2+D3+G3 - . . A2+E3+A3 - . . E2+B2+E3 .', 'E2+B2+E3 . E2+B2+E3 . E2+B2+E3 . D3+A3+D4 - . . C3+G3+C4 - B2+F#3+B3 - - -'] },
      { inst: 'bajo', tipo: 'sawtooth', notas: ['E1 . E1 . E1 . G1 - . . A1 - . . E1 .', 'E1 . E1 . E1 . D2 - . . C2 - B1 - - -'] },
    ],
  },
  malambo: {
    bpm: 120, compases: 2,
    tom: 'X..x..X.x..x..x.', caja: '..x..x....x..x..',
    pistas: [
      { inst: 'rasguido', tipo: 'triangle', notas: [`${rep(MI, 2)} ${rep(SI7, 2)}`, `${rep(LAm, 2)} ${SI7} E3+G3+B3+E4 - - -`] },
      { inst: 'bajo', tipo: 'triangle', notas: ['E2 - . . . . B1 - . . . . E2 - . .', 'A1 - . . . . B1 - . . . . E2 - - -'] },
    ],
  },
  trompo: {
    bpm: 120, compases: 2,
    bombo: 'x...x...x...x...X.......x...x...', hat: 'xxxxxxxxxxxxxxxx..x...x...x...x.', palmas: '.'.repeat(16) + '....x.......x...',
    platillo: '.'.repeat(16) + 'x' + '.'.repeat(15),
    pistas: [
      { inst: 'pluck', tipo: 'sawtooth', notas: ['C4 E4 G4 C5 D4 F4 A4 D5 E4 G4 B4 E5 F4 A4 C5 F5', '. . . . . . . . . . . . . . . .'] },
      { inst: 'cuerdas', tipo: 'sawtooth', notas: ['. . . . . . . . . . . . . . . .', 'C4+E4+G4+C5 - - - - - - - G3+C4+E4+G4 - - - - - - -'] },
      { inst: 'bajo', tipo: 'sawtooth', notas: ['C2 - - - D2 - - - E2 - - - F2 - - -', 'C2 - - - - - - - G1 - - - - - - -'] },
    ],
  },
  campeon: {
    bpm: 120, compases: 2,
    bombo: 'x.......x.......x...x...x...x...', caja: '....x.......x.......x.......xxxx', platillo: 'x' + '.'.repeat(31),
    pistas: [
      { inst: 'metales', tipo: 'sawtooth', notas: ['C4+E4+G4 - - . G4+C5+E5 - - . C5+E5+G5 - - - - - - -', 'A4+C5+F5 - - . A4+C5+F5 - - . G4+B4+D5 - - - - - - -'] },
      { inst: 'melodia', tipo: 'square', notas: ['G4 . G4 . C5 - - - E5 - - . G5 - - -', 'F5 - E5 - D5 - C5 - D5 - - - G5 - - -'] },
      { inst: 'bajo', tipo: 'sawtooth', notas: ['C2 - - - - - - - C2 - - - - - - -', 'F2 - - - - - - - G2 - - - - - - -'] },
    ],
  },
};
const PERCUSION = ['bombo', 'caja', 'palmas', 'hat', 'platillo', 'tom', 'guiro'];

// ---------- notas ----------
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function frecuencia(n) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) return null;
  const midi = 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

// Pasa un tema a una lista de eventos por paso (16 por compás). Se calcula una vez por tema.
const cache = new Map();
export function eventos(id) {
  if (cache.has(id)) return cache.get(id);
  const T = TEMAS[id];
  if (!T) return null;
  const pasos = 16 * T.compases;
  const ev = Array.from({ length: pasos }, () => []);
  for (const inst of PERCUSION) {
    const s = T[inst];
    if (!s) continue;
    for (let i = 0; i < pasos; i++) {
      const c = s[i % s.length];
      if (c && c !== '.') ev[i].push({ inst, acento: c === 'X', abierto: c === 'o' });
    }
  }
  for (const p of T.pistas || []) {
    const fichas = p.notas.join(' ').trim().split(/\s+/);
    for (let i = 0; i < fichas.length && i < pasos; i++) {
      const f = fichas[i];
      if (f === '-' || f === '.') continue;
      let largo = 1;
      while (i + largo < fichas.length && fichas[i + largo] === '-') largo++;
      const fr = f.split('+').map(frecuencia).filter(Boolean);
      if (fr.length) ev[i].push({ inst: p.inst, tipo: p.tipo, fr, largo });
    }
  }
  const out = { bpm: T.bpm, pasos, ev };
  cache.set(id, out);
  return out;
}

// ---------- instrumentos ----------
let ruido = null;
function bufferRuido(c) {
  if (ruido && ruido.sampleRate === c.sampleRate) return ruido;
  ruido = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ruido;
}
function env(c, t, pico, caida, ataque = 0.002) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(pico, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + caida);
  return g;
}
function ruidoFiltrado(c, dest, t, { tipo = 'bandpass', f = 1000, q = 1, pico = 0.3, caida = 0.1 }) {
  const s = c.createBufferSource();
  s.buffer = bufferRuido(c);
  const fi = c.createBiquadFilter(); fi.type = tipo; fi.frequency.value = f; fi.Q.value = q;
  const g = env(c, t, pico, caida);
  s.connect(fi); fi.connect(g); g.connect(dest);
  s.start(t, Math.random() * 0.5); s.stop(t + caida + 0.05);
}
function golpeTono(c, dest, t, { f1, f2, pico, caida, tipo = 'sine' }) {
  const o = c.createOscillator(); o.type = tipo;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + caida * 0.4);
  const g = env(c, t, pico, caida);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + caida + 0.05);
}
let curvaDist = null;
function distorsion() {
  if (curvaDist) return curvaDist;
  curvaDist = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curvaDist[i] = Math.tanh(x * 6); }
  return curvaDist;
}

const BAT = {
  bombo: (c, d, t, a) => golpeTono(c, d, t, { f1: 140, f2: 42, pico: a ? 1 : 0.85, caida: 0.32 }),
  caja: (c, d, t, a) => { ruidoFiltrado(c, d, t, { f: 1800, q: 0.7, pico: a ? 0.45 : 0.32, caida: 0.15 }); golpeTono(c, d, t, { f1: 200, f2: 160, pico: 0.25, caida: 0.08, tipo: 'triangle' }); },
  palmas: (c, d, t, a) => { for (const k of [0, 0.011, 0.022]) ruidoFiltrado(c, d, t + k, { f: 1150, q: 1.3, pico: a ? 0.5 : 0.38, caida: k < 0.02 ? 0.02 : 0.13 }); },
  hat: (c, d, t, a, ab) => ruidoFiltrado(c, d, t, { tipo: 'highpass', f: 7000, q: 0.6, pico: ab ? 0.12 : 0.08, caida: ab ? 0.22 : 0.035 }),
  platillo: (c, d, t) => ruidoFiltrado(c, d, t, { tipo: 'highpass', f: 4500, q: 0.4, pico: 0.22, caida: 1.3 }),
  tom: (c, d, t, a) => { golpeTono(c, d, t, { f1: a ? 105 : 120, f2: 68, pico: a ? 0.9 : 0.6, caida: 0.34 }); ruidoFiltrado(c, d, t, { tipo: 'lowpass', f: 500, q: 0.7, pico: 0.25, caida: 0.05 }); },
  guiro: (c, d, t, a) => { const n = a ? 7 : 3; for (let i = 0; i < n; i++) ruidoFiltrado(c, d, t + i * 0.016, { f: 3800, q: 2.5, pico: 0.14, caida: 0.014 }); },
};

// voz: osciladores → filtro → envolvente
function voz(c, dest, t, dur, fr, { tipo = 'sawtooth', corte = 1500, q = 0.8, pico = 0.1, ataque = 0.006, suelta = 0.08, vibrato = 0, dist = false, barrido = 0, detune = 0 }) {
  const fi = c.createBiquadFilter(); fi.type = 'lowpass'; fi.Q.value = q;
  fi.frequency.setValueAtTime(barrido ? corte * 0.35 : corte, t);
  if (barrido) fi.frequency.exponentialRampToValueAtTime(corte, t + barrido);
  const g = c.createGain();
  const fin = t + Math.max(0.03, dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(pico, t + ataque);
  g.gain.setValueAtTime(pico * 0.8, Math.max(t + ataque, fin - 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, fin + suelta);
  let entrada = fi;
  if (dist) {
    const w = c.createWaveShaper(); w.curve = distorsion(); w.oversample = '2x';
    const pre = c.createGain(); pre.gain.value = 0.6;
    pre.connect(w); w.connect(fi);
    entrada = pre;
  }
  fi.connect(g); g.connect(dest);
  const lfo = vibrato ? c.createOscillator() : null;
  let lfoG = null;
  if (lfo) { lfo.frequency.value = 5.5; lfoG = c.createGain(); lfoG.gain.value = vibrato; lfo.connect(lfoG); lfo.start(t); lfo.stop(fin + suelta + 0.05); }
  for (const f of fr) {
    for (const dt of detune ? [-detune, detune] : [0]) {
      const o = c.createOscillator(); o.type = tipo; o.frequency.value = f; o.detune.value = dt;
      if (lfoG) lfoG.connect(o.detune);
      o.connect(entrada);
      o.start(t); o.stop(fin + suelta + 0.05);
    }
  }
}
const INST = {
  bajo: (c, d, t, dur, e) => voz(c, d, t, dur, e.fr, { tipo: e.tipo, corte: 520, q: 2, pico: 0.3, suelta: 0.05 }),
  melodia: (c, d, t, dur, e) => voz(c, d, t, dur, e.fr, { tipo: e.tipo, corte: 2600, pico: 0.07 }),
  pluck: (c, d, t, dur, e) => voz(c, d, t, Math.min(dur, 0.09), e.fr, { tipo: e.tipo, corte: 3000, pico: 0.09, suelta: 0.18 }),
  acordes: (c, d, t, dur, e) => voz(c, d, t, dur, e.fr, { tipo: e.tipo, corte: 1800, pico: 0.05, suelta: 0.12 }),
  cuerdas: (c, d, t, dur, e) => voz(c, d, t, dur, e.fr, { tipo: e.tipo, corte: 1600, pico: 0.04, ataque: 0.06, suelta: 0.3, detune: 9 }),
  acordeon: (c, d, t, dur, e) => voz(c, d, t, dur, e.fr, { tipo: 'square', corte: 2200, pico: 0.05, vibrato: 14, detune: 6 }),
  saxo: (c, d, t, dur, e) => voz(c, d, t, dur, e.fr, { tipo: 'sawtooth', corte: 1700, q: 3, pico: 0.07, ataque: 0.03, vibrato: 10, barrido: 0.08 }),
  metales: (c, d, t, dur, e) => voz(c, d, t, dur, e.fr, { tipo: 'sawtooth', corte: 2600, q: 1.5, pico: 0.045, ataque: 0.02, barrido: 0.12, detune: 7 }),
  guitarra: (c, d, t, dur, e) => voz(c, d, t, dur, e.fr, { tipo: 'sawtooth', corte: 2800, pico: 0.12, suelta: 0.06, dist: true }),
  rasguido: (c, d, t, dur, e) => e.fr.forEach((f, i) => voz(c, d, t + i * 0.012, Math.min(dur, 0.12), [f], { tipo: 'triangle', corte: 2600, pico: 0.06, suelta: 0.2 })),
};

// ---------- reproductor ----------
const ADELANTO = 0.12;     // s que se agenda por adelantado
let actual = null;         // { clave, id, ev, t0, n, bus, timer, vol }

function nivel(v) {
  return Math.max(0, Math.min(1, v)) * (Number(opcion('musicaBailes')) || 0) * 0.9;
}
function agendar() {
  const a = actual;
  if (!a) return;
  const c = a.ctx;
  const paso = 60 / a.ev.bpm / 4;
  while (a.t0 + a.n * paso < c.currentTime + ADELANTO) {
    const t = a.t0 + a.n * paso;
    if (t >= c.currentTime - 0.02) {
      for (const e of a.ev.ev[a.n % a.ev.pasos]) {
        if (BAT[e.inst]) BAT[e.inst](c, a.bus, t, e.acento, e.abierto);
        else INST[e.inst]?.(c, a.bus, t, e.largo * paso, e);
      }
    }
    a.n++;
  }
}

export const musica = {
  get sonando() { return actual?.clave || null; },
  tocar(id, { clave = id, vol = 1 } = {}) {
    if (actual && actual.clave === clave) { if (Math.abs(vol - actual.vol) > 0.02) this.volumen(vol); return; }
    this.parar();
    const ev = eventos(id);
    const sal = salidaAudio();
    if (!ev || !sal) return;
    const { ctx, master } = sal;
    const bus = ctx.createGain();
    bus.gain.value = nivel(vol);
    bus.connect(master);
    actual = { clave, id, ev, ctx, t0: ctx.currentTime + 0.05, n: 0, bus, vol };
    agendar();
    actual.timer = setInterval(agendar, 25);
  },
  volumen(v) {
    if (!actual) return;
    actual.vol = v;
    actual.bus.gain.setTargetAtTime(nivel(v), actual.ctx.currentTime, 0.08);
  },
  parar(prefijo) {
    if (!actual || (prefijo && !actual.clave.startsWith(prefijo))) return;
    const a = actual;
    actual = null;
    clearInterval(a.timer);
    a.bus.gain.setTargetAtTime(0, a.ctx.currentTime, 0.05);
    setTimeout(() => a.bus.disconnect(), 400);
  },
};
