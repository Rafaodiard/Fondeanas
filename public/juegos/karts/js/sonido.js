// Todo el sonido de Kartazo hecho por código (Web Audio, sin archivos): motores, derrape, efectos y una canción por pista.
const guardado = () => { try { return JSON.parse(localStorage.getItem('kz-sonido')) || {}; } catch { return {}; } };
export const volumen = { efectos: 0.8, musica: 0.55, ...guardado() };
let ctx = null, salida, busE, busM, ruidoBuf;
const ahora = () => ctx.currentTime;

export function despertar() { // los navegadores piden un toque de la persona antes de sonar
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ctx = new A({ latencyHint: 'interactive' });
  salida = ctx.createDynamicsCompressor(); salida.threshold.value = -14; salida.ratio.value = 5; salida.connect(ctx.destination);
  busE = ctx.createGain(); busM = ctx.createGain(); busE.connect(salida); busM.connect(salida);
  ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  aplicar();
  if (pendiente) { const p = pendiente; pendiente = null; musica(p.cual, p.op); }
}
function aplicar() { if (!ctx) return; busE.gain.setTargetAtTime(volumen.efectos ** 1.6, ahora(), 0.03); busM.gain.setTargetAtTime(volumen.musica ** 1.6 * 0.75, ahora(), 0.05); }
export function ponerVolumen(q, v) { volumen[q] = v; try { localStorage.setItem('kz-sonido', JSON.stringify(volumen)); } catch { /* sin permiso para guardar */ } aplicar(); }
document.addEventListener('visibilitychange', () => { if (ctx) { if (document.hidden) ctx.suspend(); else ctx.resume(); } });

// ---------- piezas ----------
function env(g, t, a, d, v, s = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, s), t + a + d); }
function tono({ f = 440, f2 = null, tipo = 'sine', t = 0, a = 0.005, d = 0.2, v = 0.3, pan = 0, bus = busE, corte = 0 }) {
  if (!ctx) return; const T = ahora() + t, o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, T); if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + a + d);
  env(g, T, a, d, v); let n = o; if (corte) { const l = ctx.createBiquadFilter(); l.frequency.value = corte; o.connect(l); n = l; } n.connect(g); salir(g, pan, bus); o.start(T); o.stop(T + a + d + 0.05);
}
function soplo({ f = 1000, f2 = null, q = 1, tipo = 'bandpass', t = 0, a = 0.005, d = 0.2, v = 0.3, pan = 0, bus = busE }) {
  if (!ctx) return; const T = ahora() + t, s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruidoBuf; s.loop = true; l.type = tipo; l.Q.value = q; l.frequency.setValueAtTime(f, T); if (f2) l.frequency.exponentialRampToValueAtTime(f2, T + a + d);
  env(g, T, a, d, v); s.connect(l); l.connect(g); salir(g, pan, bus); s.start(T, Math.random()); s.stop(T + a + d + 0.05);
}
function salir(g, pan, bus) { if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(bus); } else g.connect(bus); }
const nota = (m) => 440 * 2 ** ((m - 69) / 12);

export const sfx = {
  boton() { tono({ f: 620, f2: 880, tipo: 'triangle', d: 0.07, v: 0.16 }); }, pasar() { tono({ f: 520, tipo: 'triangle', d: 0.03, v: 0.06 }); }, elegir() { [0, 4, 7].forEach((n, i) => tono({ f: nota(72 + n), tipo: 'triangle', t: i * 0.05, d: 0.14, v: 0.16 })); },
  cuenta() { tono({ f: 440, tipo: 'square', d: 0.22, v: 0.14, corte: 2400 }); tono({ f: 220, tipo: 'sine', d: 0.25, v: 0.25 }); }, larga() { [0, 7, 12].forEach((n) => tono({ f: nota(69 + n), tipo: 'square', d: 0.7, v: 0.1, corte: 3500 })); soplo({ f: 6000, d: 0.5, v: 0.1, tipo: 'highpass' }); },
  salto() { tono({ f: 260, f2: 520, tipo: 'triangle', d: 0.1, v: 0.16 }); }, aterriza(f = 0.5) { soplo({ f: 300, f2: 90, d: 0.16, v: 0.25 + f * 0.3, tipo: 'lowpass' }); tono({ f: 120, f2: 55, d: 0.14, v: 0.3 * f + 0.1 }); }, planea() { soplo({ f: 260, f2: 1500, q: 0.7, a: 0.05, d: 0.9, v: 0.4 }); [0, 4, 7, 11].forEach((n, i) => tono({ f: nota(67 + n), tipo: 'triangle', t: i * 0.07, a: 0.02, d: 0.35, v: 0.1 })); }, truco() { [0, 5, 9].forEach((n, i) => tono({ f: nota(79 + n), tipo: 'triangle', t: i * 0.045, d: 0.12, v: 0.15 })); },
  nivel(n) { tono({ f: 500 + n * 260, f2: 900 + n * 380, tipo: 'sawtooth', d: 0.12, v: 0.1, corte: 5000 }); soplo({ f: 5000, q: 3, d: 0.1, v: 0.12 }); },
  turbo(n = 1) { soplo({ f: 500, f2: 3800, q: 0.8, a: 0.03, d: 0.45 + n * 0.1, v: 0.42 }); tono({ f: 130, f2: 420, tipo: 'sawtooth', a: 0.02, d: 0.4, v: 0.14, corte: 1800 }); },
  choque(f = 0.5, pan = 0) { soplo({ f: 900, f2: 200, d: 0.14, v: 0.2 + f * 0.4, tipo: 'lowpass', pan }); tono({ f: 170, f2: 60, tipo: 'square', d: 0.12, v: 0.12 + f * 0.15, corte: 700, pan }); },
  caja() { [0, 4, 7, 12].forEach((n, i) => tono({ f: nota(76 + n), tipo: 'square', t: i * 0.035, d: 0.08, v: 0.07, corte: 5000 })); soplo({ f: 4000, d: 0.12, v: 0.15, tipo: 'highpass' }); }, tic() { tono({ f: 900 + Math.random() * 500, tipo: 'square', d: 0.025, v: 0.05, corte: 4000 }); }, listo() { tono({ f: nota(84), tipo: 'triangle', d: 0.25, v: 0.2 }); tono({ f: nota(91), tipo: 'triangle', t: 0.06, d: 0.3, v: 0.16 }); },
  alfajor() { tono({ f: nota(88), tipo: 'square', d: 0.05, v: 0.07, corte: 6000 }); tono({ f: nota(93), tipo: 'square', t: 0.05, d: 0.16, v: 0.07, corte: 6000 }); },
  tira(pan = 0, v = 1) { soplo({ f: 900, f2: 2600, d: 0.18, v: 0.3 * v, pan }); tono({ f: 300, f2: 700, d: 0.14, v: 0.15 * v, pan }); }, splash(pan = 0, v = 1) { soplo({ f: 2600, f2: 500, q: 0.6, d: 0.45, v: 0.5 * v, pan }); tono({ f: 500, f2: 120, d: 0.2, v: 0.25 * v, pan }); }, plop(pan = 0, v = 1) { tono({ f: 240, f2: 90, d: 0.18, v: 0.35 * v, pan }); soplo({ f: 500, d: 0.12, v: 0.2 * v, tipo: 'lowpass', pan }); },
  golpe() { [0, -3, -6, -10].forEach((n, i) => tono({ f: nota(74 + n), tipo: 'square', t: i * 0.08, d: 0.1, v: 0.1, corte: 2600 })); soplo({ f: 1400, f2: 300, d: 0.35, v: 0.4 }); }, burbuja() { tono({ f: 500, f2: 1500, d: 0.25, v: 0.18 }); tono({ f: 750, f2: 1900, t: 0.06, d: 0.25, v: 0.12 }); }, pop() { tono({ f: 1300, f2: 300, d: 0.09, v: 0.35 }); soplo({ f: 3000, d: 0.08, v: 0.25 }); },
  espuma() { soplo({ f: 6500, a: 0.05, d: 0.9, v: 0.3, tipo: 'highpass' }); }, alerta() { tono({ f: 880, tipo: 'square', d: 0.07, v: 0.09, corte: 3000 }); tono({ f: 880, tipo: 'square', t: 0.12, d: 0.07, v: 0.09, corte: 3000 }); }, cae() { tono({ f: 700, f2: 120, d: 0.8, v: 0.2 }); }, bocina() { for (const f of [277, 349]) tono({ f, tipo: 'sawtooth', a: 0.02, d: 0.45, v: 0.13, corte: 1700 }); },
  vuelta() { [0, 4, 7, 12].forEach((n, i) => tono({ f: nota(72 + n), tipo: 'square', t: i * 0.07, d: 0.18, v: 0.09, corte: 4500 })); }, ultima() { [0, 0, 0, 5, 9, 12].forEach((n, i) => tono({ f: nota(72 + n), tipo: 'square', t: i * 0.09, d: 0.2, v: 0.1, corte: 4500 })); },
  gana() { [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]].forEach((ac, i) => ac.forEach((n) => tono({ f: nota(67 + n), tipo: 'square', t: i * 0.17, d: i === 3 ? 0.9 : 0.16, v: 0.07, corte: 4200 }))); }, llega() { [0, 4, 7, 9].forEach((n, i) => tono({ f: nota(67 + n), tipo: 'triangle', t: i * 0.12, d: 0.35, v: 0.15 })); }, pasa(bien) { tono({ f: bien ? 660 : 440, f2: bien ? 990 : 300, tipo: 'triangle', d: 0.12, v: 0.12 }); }, pavos() { for (let i = 0; i < 6; i++) tono({ f: nota(84 + (i % 3) * 4), tipo: 'triangle', t: i * 0.06, d: 0.1, v: 0.1 }); },
};

// ---------- motores y derrape ----------
export class Motores {
  constructor(voces = 4) { this.v = []; this.n = voces; }
  crear() {
    for (let i = 0; i < this.n; i++) {
      const a = ctx.createOscillator(), b = ctx.createOscillator(), l = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner?.() || ctx.createGain(); a.type = 'sawtooth'; b.type = 'square'; l.frequency.value = 500; l.Q.value = 2; g.gain.value = 0;
      const gb = ctx.createGain(); gb.gain.value = 0.55; a.connect(l); b.connect(gb); gb.connect(l); l.connect(g); g.connect(p); p.connect(busE); a.start(); b.start(); this.v.push({ a, b, l, g, p });
    }
    const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.6; const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(busE); s.start(); this.roce = { s, f, g };
    const w = ctx.createBufferSource(); w.buffer = ruidoBuf; w.loop = true; const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 400; const wg = ctx.createGain(); wg.gain.value = 0; w.connect(wf); wf.connect(wg); wg.connect(busE); w.start(); this.viento = { s: w, f: wf, g: wg };
  }
  /** lista[0] = el propio; el resto, los más cercanos: { v 0..1.5, vol 0..1, pan, carga (acelera), turbo } */
  mover(lista, derrape, vel, blando) {
    if (!ctx || ctx.state !== 'running') return; if (!this.v.length) this.crear();
    const t = ahora();
    this.v.forEach((m, i) => {
      const k = lista[i]; if (!k) { m.g.gain.setTargetAtTime(0, t, 0.08); return; }
      // tres "cambios": la nota sube, cae y vuelve a subir
      const x = Math.min(1.45, Math.max(0, k.v)), c = x < 0.34 ? x / 0.34 : x < 0.68 ? (x - 0.34) / 0.34 : (x - 0.68) / 0.5, base = 58 + (x < 0.34 ? 0 : x < 0.68 ? 22 : 44) + c * 52 + (k.turbo ? 26 : 0);
      m.a.frequency.setTargetAtTime(base, t, 0.05); m.b.frequency.setTargetAtTime(base * 0.502, t, 0.05); m.l.frequency.setTargetAtTime(260 + x * 700 + (k.carga ? 420 : 0) + (k.turbo ? 700 : 0), t, 0.07);
      m.g.gain.setTargetAtTime((i ? 0.07 : 0.085) * k.vol * (k.carga ? 1 : 0.7), t, 0.07); if (m.p.pan) m.p.pan.setTargetAtTime(k.pan || 0, t, 0.08);
    });
    this.roce.g.gain.setTargetAtTime(derrape ? (blando ? 0.10 : 0.13) : 0, t, 0.05); this.roce.f.frequency.setTargetAtTime(blando ? 600 : 1500 + derrape * 320, t, 0.08);
    this.viento.g.gain.setTargetAtTime(Math.min(0.16, vel * vel * 0.07), t, 0.2); this.viento.f.frequency.setTargetAtTime(250 + vel * 500, t, 0.2);
  }
  callar() { if (!ctx) return; for (const m of this.v) m.g.gain.setTargetAtTime(0, ahora(), 0.1); this.roce?.g.gain.setTargetAtTime(0, ahora(), 0.05); this.viento?.g.gain.setTargetAtTime(0, ahora(), 0.1); }
  soltar() { for (const m of this.v) { m.a.stop(); m.b.stop(); m.p.disconnect(); } this.roce?.s.stop(); this.viento?.s.stop(); this.v = []; this.roce = this.viento = null; }
}

// ---------- música ----------
// Cada canción: tono (nota base), escala, acordes (un grado por compás), melodía (16 pasos por compás; . = silencio, - = sigue)
// y ritmo: b bombo, c caja, h platillo, g güiro/semilla.
const MAY = [0, 2, 4, 5, 7, 9, 11], MEN = [0, 2, 3, 5, 7, 8, 10];
const CANCIONES = {
  menu: { bpm: 112, base: 60, esc: MAY, ac: [0, 3, 4, 0, 5, 3, 4, 4], mel: ['4-..4.5.4-..2-..', '5-..5.6.5-..3-..', '6-..6.7.6.5.4.3.', '2---....4.3.2...', '7-..7.6.5-..4-..', '5-..5.4.3-..5-..', '4.4.5.6.8-..6-..', '4---....4.5.6...'], voz: 'triangle', b: 'b...b...b...b...', c: '....c.......c...', h: 'h.h.h.h.h.h.h.h.', g: '..g...g...g...g.', bajo: 'x..x..x.x..x..x.' },
  costanera: { bpm: 104, base: 57, esc: MEN, ac: [0, 0, 5, 6, 0, 0, 3, 4], mel: ['4-.4.3.2.4-..2..', '4-.4.5.6.7-..4..', '5-.5.4.3.5-..3..', '6-.5.4.3.4---...', '7-.7.6.5.7-..5..', '4-.4.5.6.7-..9..', '7-.6.5.4.5-..3..', '4.3.2.1.4---....'], voz: 'square', b: 'b.....b.b.....b.', c: '....c.......c...', h: '................', g: 'g.ggg.ggg.ggg.gg', bajo: 'x.....x.x...x...' },
  quebrada: { bpm: 126, base: 57, esc: [0, 3, 5, 7, 10], ac: [0, 0, 2, 0, 3, 3, 2, 0], mel: ['5-5.4.3.5-..7-..', '5-5.4.3.2-..0-..', '3-3.4.5.7-..5-..', '4.3.2.0.0---....', '7-7.8.7.5-..7-..', '8-7.5.4.5-..3-..', '5-5.4.3.2.3.4.3.', '2.0.2.0.0---....'], voz: 'flauta', b: 'b..bb...b..bb...', c: '................', h: '..h...h...h...h.', g: 'g...g.g.g...g.g.', bajo: 'x...x.x.x...x.x.', penta: true },
  glaciar: { bpm: 132, base: 62, esc: MAY, ac: [0, 4, 5, 3, 0, 4, 3, 4], mel: ['7...9...11..9...', '8...6...4...6...', '9...7...5...7...', '5..6..7.9-......', '11..9...7...9...', '8..9..8.6-......', '5...7...9...10..', '11--8...6-..8...'], voz: 'campana', b: 'b...b...b...b...', c: '....c.......c..c', h: '..h...h...h...h.', g: '................', bajo: 'x.xx..x.x.xx..x.' },
  feria: { bpm: 138, base: 57, esc: [0, 2, 3, 5, 7, 8, 11], ac: [0, 0, 3, 4, 0, 5, 4, 0], mel: ['4.4.5.4.3-4-....', '2.2.3.2.1-2-....', '3.3.4.3.5-3-....', '4.5.6.5.4-..1...', '7.7.8.7.6-7-....', '5.5.6.5.4-5-....', '6.5.4.3.6.5.4.3.', '7-..4-..0---....'], voz: 'square', b: 'b...b...b...b...', c: '....c.......c...', h: 'hh.hhh.hhh.hhh.h', g: '..g...g...g...g.', bajo: 'x.x.x.x.x.x.x.x.' },
};
let pista = null, pendiente = null;
const grado = (s, n) => { const L = s.esc.length, o = Math.floor(n / L); return s.base + o * 12 + s.esc[((n % L) + L) % L]; };
function tocar(s, bar, paso, T, dur, rapido) {
  const t = T - ahora(), ac = s.ac[bar % s.ac.length], k = paso;
  if (s.b[k] === 'b') { tono({ f: 135, f2: 42, d: 0.16, v: 0.55, t, bus: busM }); }
  if (s.c[k] === 'c') { soplo({ f: 1900, q: 0.7, d: 0.13, v: 0.3, t, bus: busM }); tono({ f: 210, f2: 130, d: 0.08, v: 0.2, t, bus: busM }); }
  if (s.h[k] === 'h') soplo({ f: 8500, tipo: 'highpass', d: k % 4 === 2 ? 0.07 : 0.03, v: 0.09, t, bus: busM, pan: 0.2 });
  if (s.g[k] === 'g') soplo({ f: 5200, q: 2.5, a: 0.012, d: k % 4 === 2 ? 0.08 : 0.035, v: 0.1, t, bus: busM, pan: -0.25 });
  const raiz = grado(s, ac);
  if (s.bajo[k] === 'x') tono({ f: nota((k % 8 >= 6 ? grado(s, ac + (s.penta ? 3 : 4)) : raiz) - 24), tipo: 'triangle', d: dur * 1.7, v: 0.4, t, bus: busM, corte: 900 });
  // acordes a contratiempo
  if (k % 8 === 4 || (rapido && k % 8 === 2)) for (const n of s.penta ? [0, 2, 3] : [0, 2, 4]) tono({ f: nota(grado(s, ac + n)), tipo: 'sawtooth', d: dur * 1.5, v: 0.045, t, bus: busM, corte: 1500, pan: (n - 2) * 0.15 });
  const m = s.notas[bar % s.mel.length][k];
  if (m) {
    const f = nota(grado(s, m.n) + (s.voz === 'campana' ? 0 : 12)), d = dur * m.l;
    if (s.voz === 'campana') { tono({ f, tipo: 'sine', d: d + 0.5, v: 0.2, t, bus: busM }); tono({ f: f * 2.76, tipo: 'sine', d: 0.25, v: 0.05, t, bus: busM }); tono({ f: f * 2, tipo: 'triangle', d: d + 0.15, v: 0.05, t, bus: busM }); } else if (s.voz === 'flauta') { tono({ f, f2: f * 1.004, tipo: 'triangle', a: 0.025, d: d + 0.08, v: 0.2, t, bus: busM }); tono({ f: f * 1.5, tipo: 'triangle', a: 0.03, d, v: 0.06, t, bus: busM }); soplo({ f: f * 2, q: 6, a: 0.02, d: d * 0.6, v: 0.05, t, bus: busM }); } else tono({ f, tipo: s.voz, d: d + 0.05, v: s.voz === 'square' ? 0.075 : 0.17, t, bus: busM, corte: 3600 });
  }
}
function preparar(s) { s.notas ||= s.mel.map((c) => { const r = new Array(16).fill(null); let i = 0; for (let k = 0; k < 16; k++) { let ch = c[i]; if (ch === undefined) break; if (ch === '1' && (c[i + 1] === '0' || c[i + 1] === '1') && s.voz === 'campana') { ch = c.slice(i, i + 2); i++; } i++; if (ch === '-' || ch === '.') continue; let l = 1; while (c[i + l - 1] === '-') l++; r[k] = { n: Number(ch), l: l + 0.6 }; } return r; }); return s; }
/** Pone una canción (o null). op.rapido: última vuelta. */
export function musica(cual, op = {}) {
  if (!ctx) { pendiente = cual ? { cual, op } : null; return; }
  if (pista?.cual === cual) { pista.rapido = !!op.rapido; return; }
  if (pista) { clearInterval(pista.reloj); pista = null; }
  if (!cual) return;
  const s = preparar(CANCIONES[cual] || CANCIONES.menu), p = pista = { cual, rapido: !!op.rapido, t: ahora() + 0.08, n: 0 };
  p.reloj = setInterval(() => {
    if (ctx.state !== 'running') return; if (p.t < ahora() - 0.3) p.t = ahora() + 0.05;
    while (p.t < ahora() + 0.18) { const d = 60 / (s.bpm * (p.rapido ? 1.14 : 1)) / 4; tocar(s, Math.floor(p.n / 16), p.n % 16, p.t, d, p.rapido); p.t += d; p.n++; }
  }, 60);
}
