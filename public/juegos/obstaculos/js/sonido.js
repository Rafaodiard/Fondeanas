// Sonido y música de Gran Tropezón, todo sintetizado (sin archivos). Cada efecto se calcula una vez a un buffer y después
// se toca con posición (izquierda, derecha y distancia). La música son capas que se prenden y se apagan: con pocos
// segundos o en la final, se suman más.
import { herramientas, FRECUENCIA } from '/js/sonidos.js';
import { rendir } from '/js/sintetizador.js';

// ---------- efectos ----------
// nombre: [segundos, volumen, receta]
const boing = (K, f, f2, vol = 0.6, d = 0.35) => { K.tono(0, { onda: 'triangle', f, f2, tf: 0.12, vol, d }); K.tono(0.04, { onda: 'sine', f: f * 1.5, f2: f2 * 1.6, tf: 0.16, vol: vol * 0.6, d: d * 0.9 }); };
const RECETAS = {
  salto: [0.25, 0.6, (K) => { K.tono(0, { onda: 'triangle', f: 300, f2: 620, tf: 0.1, vol: 0.5, d: 0.16 }); K.ruido(0, { tipo: 'bandpass', f: 900, f2: 2200, tf: 0.1, vol: 0.12, d: 0.1 }); }],
  zambulle: [0.4, 0.85, (K) => { K.ruido(0, { tipo: 'bandpass', f: 500, f2: 2600, tf: 0.2, q: 1.2, vol: 0.5, a: 0.03, d: 0.28 }); K.tono(0, { onda: 'triangle', f: 520, f2: 240, tf: 0.25, vol: 0.28, d: 0.25 }); }],
  piso: [0.2, 0.4, (K) => { K.tono(0, { f: 170, f2: 80, tf: 0.05, vol: 0.7, d: 0.12 }); K.ruido(0, { f: 900, vol: 0.3, d: 0.06 }); }],
  paso: [0.1, 0.22, (K) => { K.tono(0, { f: 190 + K.azar() * 40, f2: 110, tf: 0.03, vol: 0.5, d: 0.05 }); K.ruido(0, { tipo: 'bandpass', f: 1400, vol: 0.25, d: 0.03 }); }, 3],
  golpe: [0.55, 0.8, (K) => { const s = K.saturar(2, 40); K.tono(0, { f: 210, f2: 60, tf: 0.09, vol: 0.9, d: 0.22 }, s); K.ruido(0, { f: 2600, f2: 500, tf: 0.1, vol: 0.6, d: 0.12 }, s); boing(K, 380, 140, 0.4, 0.4); }],
  rebote: [0.5, 0.65, (K) => boing(K, 210, 540, 0.7, 0.4)],
  trampolin: [0.7, 0.7, (K) => { boing(K, 160, 720, 0.8, 0.55); K.ruido(0, { tipo: 'bandpass', f: 700, f2: 3000, tf: 0.3, vol: 0.2, a: 0.05, d: 0.35 }); }],
  aplasta: [0.6, 0.8, (K) => { K.tono(0, { f: 120, f2: 38, tf: 0.12, vol: 1, d: 0.35 }); K.ruido(0, { f: 1200, f2: 200, tf: 0.2, vol: 0.6, d: 0.2 }); K.tono(0.06, { onda: 'square', f: 420, f2: 120, tf: 0.3, vol: 0.12, d: 0.34 }); }],
  puerta: [0.6, 0.75, (K) => { K.ruido(0, { tipo: 'bandpass', f: 1500, q: 0.7, vol: 0.8, d: 0.09 }); K.modos(0, [[190, 0.7, 0.16], [430, 0.45, 0.1], [720, 0.3, 0.07]]); for (let i = 0; i < 4; i++) K.ruido(0.08 + K.azar() * 0.25, { tipo: 'bandpass', f: 900 + K.azar() * 1800, q: 3, vol: 0.25, d: 0.05 }); }],
  tope: [0.25, 0.5, (K) => K.modos(0, [[150, 0.9, 0.14], [310, 0.5, 0.09], [540, 0.25, 0.06]])],
  crujido: [0.3, 0.8, (K) => { for (let i = 0; i < 5; i++) K.ruido(i * 0.022 + K.azar() * 0.02, { tipo: 'bandpass', f: 2200 + K.azar() * 2600, q: 2, vol: 0.5, d: 0.03 }); K.tono(0, { f: 260, f2: 170, tf: 0.05, vol: 0.3, d: 0.08 }); }, 3],
  cae: [0.9, 0.45, (K) => { K.tono(0, { onda: 'triangle', f: 900, f2: 180, tf: 0.75, vol: 0.5, a: 0.02, d: 0.8 }); K.tono(0, { f: 1350, f2: 270, tf: 0.75, vol: 0.12, a: 0.02, d: 0.8 }); }],
  vuelve: [0.5, 0.65, (K) => [523, 659, 784].forEach((f, i) => K.tono(i * 0.06, { onda: 'triangle', f, vol: 0.4, d: 0.22 }))],
  punto: [0.6, 0.65, (K) => [659, 880, 1319].forEach((f, i) => { K.tono(i * 0.07, { onda: 'triangle', f, vol: 0.45, d: 0.3 }); K.tono(i * 0.07, { f: f * 2, vol: 0.1, d: 0.2 }); })],
  cuenta: [0.4, 0.6, (K) => { K.tono(0, { onda: 'square', f: 440, vol: 0.18, a: 0.004, d: 0.22 }); K.tono(0, { onda: 'triangle', f: 440, vol: 0.55, a: 0.004, d: 0.28 }); }],
  ya: [1, 0.7, (K) => { for (const [f, v] of [[880, 0.5], [1108, 0.35], [1319, 0.35]]) { K.tono(0, { onda: 'square', f, vol: v * 0.25, a: 0.004, d: 0.6 }); K.tono(0, { onda: 'triangle', f, vol: v, a: 0.004, d: 0.7 }); } }],
  clasifica: [1.5, 0.75, (K) => { [523, 659, 784, 1047].forEach((f, i) => { const t = i * 0.1, d = i === 3 ? 0.9 : 0.25; K.tono(t, { onda: 'sawtooth', f, vol: 0.12, a: 0.01, d }); K.tono(t, { onda: 'triangle', f, vol: 0.5, a: 0.005, d }); K.tono(t, { onda: 'triangle', f: f * 1.26, vol: 0.25, a: 0.005, d }); }); for (let i = 0; i < 14; i++) K.ruido(0.35 + K.azar() * 0.9, { tipo: 'highpass', f: 5000, vol: 0.1, d: 0.03 }); }],
  afuera: [1.4, 0.65, (K) => [392, 370, 349, 262].forEach((f, i) => { const d = i === 3 ? 0.75 : 0.24; K.tono(i * 0.2, { onda: 'sawtooth', f, f2: i === 3 ? f * 0.86 : f, tf: 0.6, vol: 0.14, a: 0.02, d }); K.tono(i * 0.2, { onda: 'triangle', f, f2: i === 3 ? f * 0.86 : f, tf: 0.6, vol: 0.45, a: 0.02, d }); })],
  llega: [0.35, 0.5, (K) => [784, 1047].forEach((f, i) => K.tono(i * 0.06, { onda: 'triangle', f, vol: 0.5, d: 0.2 }))],
  gana: [3.2, 0.85, (K) => { [[0, 523], [0.16, 523], [0.32, 523], [0.48, 659], [0.8, 587], [0.96, 659], [1.12, 784], [1.5, 1047]].forEach(([t, f], i) => { const d = i === 7 ? 1.5 : 0.28; for (const k of [1, 1.26, 1.5]) K.tono(t, { onda: 'sawtooth', f: f * k * 0.5, vol: 0.1, a: 0.012, d }); K.tono(t, { onda: 'triangle', f, vol: 0.5, a: 0.006, d }); }); for (let i = 0; i < 40; i++) K.ruido(1.5 + K.azar() * 1.5, { tipo: 'highpass', f: 4500, vol: 0.09, d: 0.05 }); }],
  papelitos: [0.8, 0.6, (K) => { K.ruido(0, { f: 1800, f2: 300, tf: 0.12, vol: 1, d: 0.16 }); K.tono(0, { f: 160, f2: 50, tf: 0.08, vol: 0.8, d: 0.16 }); for (let i = 0; i < 16; i++) K.ruido(0.08 + K.azar() * 0.6, { tipo: 'highpass', f: 5200, vol: 0.12, d: 0.025 }); }],
  gente: [2.6, 1.6, (K) => { for (let i = 0; i < 26; i++) { const t = K.azar() * 1.3, f = 380 + K.azar() * 700; K.ruido(t, { tipo: 'bandpass', f, f2: f * 1.35, tf: 0.4, q: 5, vol: 0.3, a: 0.15, d: 0.9 }); } for (let i = 0; i < 46; i++) K.ruido(0.1 + K.azar() * 2.1, { tipo: 'bandpass', f: 1000 + K.azar() * 900, q: 1.4, vol: 0.14, d: 0.03 }); }],
  boton: [0.12, 0.4, (K) => { K.tono(0, { onda: 'triangle', f: 620, f2: 880, tf: 0.03, vol: 0.5, d: 0.07 }); }],
  pasar: [0.06, 0.16, (K) => K.tono(0, { onda: 'triangle', f: 900, vol: 0.5, d: 0.035 })],
  agarra: [0.18, 0.7, (K) => { K.ruido(0, { tipo: 'bandpass', f: 1100, f2: 700, tf: 0.08, vol: 0.5, d: 0.08 }); K.tono(0, { f: 280, f2: 200, tf: 0.05, vol: 0.4, d: 0.08 }); }],
  cortina: [0.7, 0.8, (K) => K.ruido(0, { tipo: 'bandpass', f: 400, f2: 3600, tf: 0.4, q: 0.8, vol: 0.6, a: 0.12, d: 0.4 })],
  prensa: [0.6, 0.6, (K) => { K.tono(0, { f: 95, f2: 40, tf: 0.1, vol: 1, d: 0.3 }); K.modos(0, [[310, 0.3, 0.12], [823, 0.2, 0.2], [1375, 0.12, 0.18]]); K.ruido(0.1, { tipo: 'highpass', f: 2600, vol: 0.18, a: 0.04, d: 0.35 }); }],
  piston: [0.35, 0.55, (K) => { K.ruido(0, { tipo: 'bandpass', f: 1800, f2: 500, tf: 0.12, vol: 0.6, d: 0.14 }); boing(K, 240, 420, 0.35, 0.25); }],
};

// ---------- música ----------
const T = {
  // Do mayor, saltarina
  menu: {
    bpm: 118, compases: 4, capas: {
      bajo: { vol: 0.75, notas: ['C2 . . C3 . . G2 . C2 . . C3 . . G2 .', 'A1 . . A2 . . E2 . A1 . . A2 . . E2 .', 'F2 . . F3 . . C3 . F2 . . F3 . . C3 .', 'G2 . . G3 . . D3 . G2 . . G2 A2 . B2 .'] },
      pluck: { vol: 1.2, pan: -0.25, eco: 0.25, notas: ['E4 . G4 . C5 . G4 . E5 . C5 . G4 . E4 .', 'E4 . A4 . C5 . A4 . E5 . C5 . A4 . E4 .', 'F4 . A4 . C5 . A4 . F5 . C5 . A4 . F4 .', 'G4 . B4 . D5 . B4 . F5 . D5 . B4 . G4 .'] },
      melodia: { vol: 0.65, pan: 0.15, eco: 0.25, notas: ['G4 - . G4 . A4 - . G4 - E4 - . . C4 .', 'A4 - . A4 . B4 - . A4 - E4 - - - . .', 'C5 - . C5 . B4 - . A4 - F4 - . . A4 .', 'G4 - . A4 . B4 - . D5 - - - . . . .'] },
      perc: { vol: 0.62, golpes: { bombo: 'x..x..x.x..x..x.', palmas: '....X.......X...', hat: 'x.x.x.x.x.x.x.xx' } },
    } },
  // Sol mayor, a las corridas
  carrera: {
    bpm: 150, compases: 4, capas: {
      bajo: { vol: 0.78, notas: ['G1 . G2 . G1 . G2 . G1 . G2 . D2 . D3 .', 'E1 . E2 . E1 . E2 . E1 . E2 . B1 . B2 .', 'C2 . C3 . C2 . C3 . C2 . C3 . G1 . G2 .', 'D2 . D3 . D2 . D3 . D2 . D3 . F#2 . A2 .'] },
      metales: { vol: 1.15, pan: -0.2, notas: ['. . G4+B4+D5 . . . G4+B4+D5 . . . G4+B4+D5 . . . G4+B4+D5 .', '. . G4+B4+E5 . . . G4+B4+E5 . . . G4+B4+E5 . . . G4+B4+E5 .', '. . G4+C5+E5 . . . G4+C5+E5 . . . G4+C5+E5 . . . G4+C5+E5 .', '. . F#4+A4+D5 . . . F#4+A4+D5 . . . F#4+A4+D5 . A4+D5+F#5 . . .'] },
      melodia: { vol: 0.62, pan: 0.15, eco: 0.2, notas: ['D5 - B4 . D5 - G5 - - - F#5 . E5 . D5 .', 'E5 - B4 . E5 - G5 - - - . . F#5 . E5 .', 'E5 - C5 . E5 - G5 - A5 - G5 . E5 . C5 .', 'D5 - . D5 . E5 F#5 - A5 - - - . . . .'] },
      melodia2: { vol: 0.58, pan: 0.15, eco: 0.2, inst: 'melodia', notas: ['G5 . . D5 . . B4 . D5 . . B4 . . G4 .', 'G5 . . E5 . . B4 . E5 . . B4 . . G4 .', 'A5 . . G5 . . E5 . G5 . . E5 . . C5 .', 'F#5 . . D5 . . A4 . D5 E5 F#5 A5 - - . .'] },
      perc: { vol: 0.6, golpes: { bombo: 'x...x...x...x...', caja: '....X.......X..x', hat: '..x...x...x...x.' } },
      perc2: { vol: 0.5, golpes: { tom: 'X..x..x.X..x..xx', hat: 'xxxxxxxxxxxxxxxx' } },
    } },
  // Mi menor: la final y los aguantes
  final: {
    bpm: 158, compases: 4, capas: {
      bajo: { vol: 0.8, notas: ['E2 E2 . E2 E2 . E2 . E2 E2 . E2 E2 . G2 .', 'C2 C2 . C2 C2 . C2 . C2 C2 . C2 C2 . E2 .', 'G1 G1 . G1 G1 . G1 . G1 G1 . G1 G1 . B1 .', 'D2 D2 . D2 D2 . D2 . D2 D2 . D2 D#2 . B1 .'] },
      metales: { vol: 1.2, pan: -0.2, notas: ['E4+G4+B4 - . . E4+G4+B4 . . . E4+G4+B4 - - . . . . .', 'E4+G4+C5 - . . E4+G4+C5 . . . E4+G4+C5 - - . . . . .', 'D4+G4+B4 - . . D4+G4+B4 . . . D4+G4+B4 - - . . . . .', 'D4+F#4+A4 - . . D4+F#4+A4 . . . D#4+F#4+B4 - - - . . . .'] },
      melodia: { vol: 0.66, pan: 0.15, eco: 0.25, notas: ['B4 - E5 - G5 - F#5 E5 - . B4 - . . . .', 'C5 - E5 - G5 - A5 G5 - . E5 - . . . .', 'B4 - D5 - G5 - B5 - A5 - G5 - D5 - . .', 'A5 - F#5 - D5 - F#5 - B5 - - - - - . .'] },
      perc: { vol: 0.62, golpes: { bombo: 'x..xx..xx..xx.x.', caja: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' } },
      perc2: { vol: 0.5, golpes: { tom: 'X.xx.xX.X.xx.xxx', hat: 'xxxxxxxxxxxxxxxx' } },
    } },
};
// qué capas suenan en cada vuelta
const ARREGLOS = {
  menu: ['pluck bajo', 'pluck bajo perc', 'pluck bajo perc melodia', 'pluck bajo perc melodia', 'pluck perc'],
  carrera: ['bajo perc metales', 'bajo perc metales melodia', 'bajo perc metales melodia', 'bajo perc perc2 melodia2', 'bajo perc metales melodia2'],
  final: ['bajo perc metales', 'bajo perc metales melodia', 'bajo perc perc2 metales melodia', 'bajo perc perc2'],
};
const vuelta = (t) => t.compases * 4 * 60 / t.bpm;

export function crearSonido(opciones) {
  let ctx = null, salida = null, efectos = null, musica = null, camara = null, quiere = null, suena = null;
  const banco = new Map(), temas = new Map(), ultimo = new Map(); let voces = 0;
  const gesto = () => navigator.userActivation?.hasBeenActive ?? true;
  function ac() {
    if (ctx || !gesto()) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return null; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 12; comp.attack.value = 0.004; comp.release.value = 0.2;
    salida = ctx.createGain(); salida.gain.value = 0.7; salida.connect(comp).connect(ctx.destination);
    efectos = ctx.createGain(); musica = ctx.createGain(); efectos.connect(salida); musica.connect(salida);
    volumen();
    return ctx;
  }
  function volumen() { if (!ctx) return; efectos.gain.setTargetAtTime(opciones.efectos, ctx.currentTime, 0.03); musica.gain.setTargetAtTime(opciones.musica * 0.42, ctx.currentTime, 0.05); }
  async function preparar() {
    for (const [n, [dur, , hacer, var_ = 1]] of Object.entries(RECETAS)) {
      const l = [];
      for (let v = 0; v < var_; v++) { const c = new OfflineAudioContext(1, Math.ceil(dur * FRECUENCIA), FRECUENCIA); hacer(herramientas(c, c.destination, v + 1)); l.push(await c.startRendering()); }
      banco.set(n, l);
      await new Promise((r) => setTimeout(r, 4));
    }
  }
  /** pos: {x, y, z} o nada (interfaz) */
  function tocar(n, { pos = null, vol = 1, vel = 1, max = 60, junto = 0.05 } = {}) {
    const c = ac(), l = banco.get(n); if (!c || !l || opciones.efectos <= 0 || document.hidden) return;
    const t = c.currentTime; if (t - (ultimo.get(n) ?? -9) < junto || voces > 22) return;
    let v = vol * RECETAS[n][1], pan = 0;
    if (pos && camara) {
      const dx = pos.x - camara.position.x, dy = pos.y - camara.position.y, dz = pos.z - camara.position.z, d = Math.hypot(dx, dy, dz);
      if (d > max) return;
      v *= Math.min(1, 1 / (1 + (Math.max(0, d - 6) / 12) ** 1.6)); const e = camara.matrixWorld.elements; pan = 0.8 * Math.min(1, d / 6) * (dx * e[0] + dz * e[2]) / (d || 1);
    }
    if (v < 0.01) return;
    ultimo.set(n, t);
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = vel * (0.96 + Math.random() * 0.08); g.gain.value = v;
    s.connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(efectos); } else g.connect(efectos);
    voces++; s.onended = () => { voces--; g.disconnect(); }; s.start();
  }

  // cada tema se calcula la primera vez que hace falta y queda guardado
  function prepararTema(id) {
    if (!temas.has(id)) temas.set(id, (async () => { const o = {}; for (const n of Object.keys(T[id].capas)) { o[n] = await rendir(T[id], n, id); await new Promise((r) => setTimeout(r, 12)); } return o; })());
    return temas.get(id);
  }
  /** id: 'menu' | 'carrera' | 'final' | null; vol: 0 a 1; rapido: apura el final de la ronda */
  function poner(id, { vol = 1 } = {}) { quiere = id ? { id, vol } : null; }
  function callar(seg = 0.6) { if (!suena) return; const a = suena, t = ctx.currentTime; suena = null; a.g.gain.setTargetAtTime(0, t, seg / 4); for (const s of a.src) s.stop(t + seg + 0.2); setTimeout(() => a.g.disconnect(), seg * 1000 + 500); }
  let apuro = false;
  async function revisar() {
    if (document.hidden) return;
    if (!quiere || opciones.musica <= 0) return callar();
    if (suena && suena.id !== quiere.id) callar(0.5);
    if (!ac()) return;
    const { id, vol } = quiere;
    if (!suena) {
      const b = await prepararTema(id);
      if (suena || quiere?.id !== id) return;
      const g = ctx.createGain(), t0 = ctx.currentTime + 0.05, capas = {}, src = []; g.gain.value = 0; g.connect(musica);
      for (const [n, buf] of Object.entries(b)) { const s = ctx.createBufferSource(), k = ctx.createGain(), X = T[id].capas[n]; s.buffer = buf; s.loop = true; k.gain.value = 0; s.connect(k); if (X.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = X.pan; k.connect(p).connect(g); } else k.connect(g); s.start(t0); capas[n] = { k, vol: X.vol, on: false }; src.push(s); }
      suena = { id, g, t0, capas, src, hecha: -1 };
    }
    const a = suena, t = ctx.currentTime, l = vuelta(T[id]), n = Math.max(0, Math.floor((t - a.t0 + 0.4) / l)), arr = ARREGLOS[id];
    a.g.gain.setTargetAtTime(vol, t, 0.15);
    for (const s of a.src) s.playbackRate.setTargetAtTime(1, t, 0.3);
    const cuales = (arr[n < arr.length ? n : 1 + (n - 1) % (arr.length - 1)] + (apuro && T[id].capas.perc2 ? ' perc2' : '')).split(' ');
    for (const [k, c] of Object.entries(a.capas)) { const on = cuales.includes(k); if (on !== c.on) { c.on = on; c.k.gain.setTargetAtTime(on ? c.vol : 0, Math.max(t, a.t0 + n * l), 0.02); } }
  }
  setInterval(() => revisar().catch(() => {}), 220);
  document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => { ac(); if (ctx?.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {}); }, true);
  return { preparar, tocar, poner, volumen, prepararTema, apurar: (si) => { apuro = si; }, oir: (c) => { camara = c; }, RECETAS, T, get estado() { return { ctx: ctx?.state, suena: suena?.id, voces, banco: banco.size }; } };
}
