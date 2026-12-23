// Banco de sonidos del juego: cada sonido es una receta sintetizada (capas de ruido filtrado y osciladores), sin
// archivos para descargar. Se calculan una sola vez con OfflineAudioContext mientras se está en el menú y después se
// reproducen como un buffer común, así que en la partida no gastan CPU en sintetizar (audio.js los toca).
//
//   prepararBanco({ alCargar })  calcula todo, de a poco, en orden de importancia → Promise
//   variantes(nombre)            los buffers listos de ese sonido ([] si todavía no están)
//   RECETAS                      { nombre: { dur, pico, n, hacer(K) } }: segundos, volumen máximo, variantes y capas
//   BUCLES                       los que se repiten sin corte (zumbido del cofre, hélices del bus, vela)
//
// K (la caja de herramientas de una receta), con tiempos en segundos y d = caída hasta el silencio:
//   K.ruido(t, { tipo, f, f2, tf, q, vol, a, d })   ruido por un filtro que puede barrer de f a f2 en tf
//   K.tono(t, { onda, f, f2, tf, vol, a, d })       oscilador que puede barrer de f a f2 en tf
//   K.modos(t, [[f, vol, d], …], k)                 varios senos a la vez: cómo resuena un material (k los afina)
//   K.saturar(g, corte)                             entrada a una saturación suave (el "golpe" de los tiros)
//   K.azar()                                        0 a 1, repetible para cada variante

export const FRECUENCIA = 32000; // muestras por segundo de los buffers: alcanza para efectos y pesa un tercio menos

let ruidoBase = null;
function bufferRuido(c) {
  if (!ruidoBase) {
    ruidoBase = new Float32Array(FRECUENCIA * 2);
    let s = 1234567;
    for (let i = 0; i < ruidoBase.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; ruidoBase[i] = s / 2147483648 - 1; }
  }
  const b = c.createBuffer(1, ruidoBase.length, FRECUENCIA);
  b.copyToChannel(ruidoBase, 0);
  return b;
}

/** Caja de herramientas para una receta (también la usa musicaFondo.js para sus instrumentos). */
export function herramientas(c, salida, semilla = 1) {
  const ruido = bufferRuido(c);
  let s = semilla * 7919;
  const azar = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const envolvente = (t, vol, a, d) => {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  };
  const K = {
    c, salida, azar,
    ruido(t, { tipo = 'lowpass', f, f2 = f, tf = 0.1, q = 0.7, vol = 1, a = 0.001, d = 0.1 }, destino = salida) {
      const n = c.createBufferSource(); n.buffer = ruido; n.loop = true;
      const b = c.createBiquadFilter(); b.type = tipo; b.Q.value = q;
      b.frequency.setValueAtTime(f, t);
      if (f2 !== f) b.frequency.exponentialRampToValueAtTime(f2, t + tf);
      n.connect(b).connect(envolvente(t, vol, a, d)).connect(destino);
      n.start(t, azar() * 1.5); n.stop(t + a + d + 0.01);
    },
    tono(t, { onda = 'sine', f, f2 = f, tf = 0.05, vol = 1, a = 0.001, d = 0.1 }, destino = salida) {
      const o = c.createOscillator(); o.type = onda;
      o.frequency.setValueAtTime(f, t);
      if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + tf);
      o.connect(envolvente(t, vol, a, d)).connect(destino);
      o.start(t); o.stop(t + a + d + 0.01);
    },
    modos(t, lista, k = 1, destino = salida) { for (const [f, vol, d] of lista) K.tono(t, { f: f * k, vol, d }, destino); },
    saturar(g = 2, corte = 40) {
      const entrada = c.createGain(); entrada.gain.value = g;
      const w = c.createWaveShaper(), curva = new Float32Array(513);
      for (let j = 0; j < 513; j++) curva[j] = Math.tanh(j / 256 - 1);
      w.curve = curva;
      const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = corte;
      entrada.connect(w).connect(h).connect(salida);
      return entrada;
    },
  };
  return K;
}

// ---------- Piezas que se repiten entre recetas ----------
// Un tiro: chasquido, cuerpo, medio y grave por la saturación; cola y mecánica limpias.
const tiro = (p) => (K) => {
  const s = K.saturar(p.sat, 45);
  K.ruido(0, { tipo: 'highpass', f: p.chasquido[0], vol: p.chasquido[1], a: 0.0005, d: p.chasquido[2] }, s);
  K.ruido(0, { f: p.cuerpo[0], f2: p.cuerpo[1], tf: p.cuerpo[2], vol: 1, a: 0.0008, d: p.cuerpo[3] }, s);
  K.tono(0, { f: p.grave[0], f2: p.grave[1], tf: p.barrido, vol: p.grave[2], d: p.grave[3] }, s);
  K.tono(0, { onda: 'triangle', f: p.medio[0], f2: p.medio[1], tf: p.barrido, vol: p.medio[2], a: 0.0008, d: p.medio[3] }, s);
  const [c1, c2, cv, cd] = p.cola;
  K.ruido(0.012, { tipo: 'bandpass', f: c1, f2: c2, tf: cd, q: 0.5, vol: cv, a: 0.015, d: cd });
  for (const [t, f, vol, d] of p.mecanica || []) K.ruido(t, { tipo: 'bandpass', f, q: 5, vol, a: 0.0008, d });
};
// Un clic metálico (cargadores, cerrojos, trabas)
function clic(K, t, f, vol, d = 0.018, golpe = 0) {
  K.ruido(t, { tipo: 'bandpass', f, q: 4, vol, a: 0.0006, d });
  K.modos(t, [[f * 0.62, vol * 0.35, d * 2.2], [f * 1.31, vol * 0.2, d * 1.6]]);
  if (golpe) K.tono(t, { f: golpe, f2: golpe * 0.6, tf: 0.03, vol: vol * 0.8, d: 0.05 });
}
// Cómo resuena cada material al pegarle
const MODOS = {
  madera: [[185, 1, 0.10], [410, 0.6, 0.07], [690, 0.35, 0.05], [1130, 0.18, 0.03]],
  piedra: [[240, 0.6, 0.05], [1720, 0.4, 0.07], [2930, 0.35, 0.09], [4610, 0.2, 0.06]],
  metal: [[310, 0.5, 0.06], [823, 0.5, 0.35], [1375, 0.45, 0.5], [2117, 0.35, 0.4], [3290, 0.3, 0.28], [4870, 0.15, 0.16]],
};
function golpeMaterial(K, m, t = 0, vol = 1, k = 1) {
  const modos = MODOS[m].map(([f, v, d]) => [f, v * vol, d]);
  if (m === 'madera') {
    K.ruido(t, { tipo: 'bandpass', f: 1900, q: 1, vol: 0.8 * vol, a: 0.0005, d: 0.012 });
    K.modos(t, modos, k);
    K.ruido(t + 0.015, { tipo: 'bandpass', f: 2600, q: 0.8, vol: 0.12 * vol, d: 0.09 });
  } else if (m === 'piedra') {
    K.ruido(t, { tipo: 'highpass', f: 2200, vol: 0.9 * vol, a: 0.0004, d: 0.014 });
    K.modos(t, modos, k);
    for (let i = 0; i < 5; i++) K.ruido(t + 0.03 + K.azar() * 0.16, { tipo: 'bandpass', f: 1800 + K.azar() * 3000, q: 4, vol: (0.18 * K.azar() + 0.05) * vol, d: 0.012 });
  } else {
    K.ruido(t, { tipo: 'highpass', f: 3000, vol: 0.7 * vol, a: 0.0004, d: 0.008 });
    K.modos(t, modos, k);
  }
}
// Pieza que se coloca: un roce corto y dos golpes, el segundo más firme
const poner = (m) => (K) => {
  K.ruido(0, { tipo: 'bandpass', f: 900, f2: 1700, tf: 0.05, q: 0.9, vol: 0.22, a: 0.03, d: 0.04 });
  golpeMaterial(K, m, 0.05, 0.6, 0.95);
  golpeMaterial(K, m, 0.135, 1, 0.78);
};
// Algo que se rompe: tres golpes, un derrumbe de ruido y pedazos que caen
const romper = (m, trozos) => (K) => {
  golpeMaterial(K, m, 0, 1, 0.8); golpeMaterial(K, m, 0.05, 0.7, 0.65); golpeMaterial(K, m, 0.12, 0.6, 0.9);
  K.ruido(0, { f: 900, f2: 250, tf: 0.4, vol: 0.9, a: 0.002, d: 0.5 });
  for (let i = 0; i < trozos; i++) golpeMaterial(K, m, 0.16 + K.azar() ** 0.8 * 0.55, 0.12 + K.azar() * 0.16, 0.9 + K.azar() * 0.9);
};
// Nota con armónicos (avisos y fanfarrias)
function nota(K, t, f, vol, d, armonicos = [[1, 1], [2, 0.42], [3.01, 0.16]], onda = 'triangle', a = 0.004) {
  for (const [k, v] of armonicos) K.tono(t, { onda, f: f * k, vol: vol * v, a, d: d / k ** 0.35 });
}
const METAL = [[1, 1], [2, 0.5], [3, 0.28], [4, 0.12]];

// ---------- Recetas ----------
const R = (dur, pico, hacer, n = 1) => ({ dur, pico, hacer, n });
export const RECETAS = {
  // --- armas
  rifle: R(0.6, 0.9, tiro({ sat: 1.9, chasquido: [2600, 1, 0.03], cuerpo: [5200, 800, 0.1, 0.22], barrido: 0.05, grave: [165, 55, 0.45, 0.16], medio: [520, 210, 0.55, 0.13], cola: [1200, 380, 0.42, 0.55], mecanica: [[0.034, 3300, 0.3, 0.05]] }), 3),
  subfusil: R(0.34, 0.75, tiro({ sat: 1.7, chasquido: [3400, 0.9, 0.02], cuerpo: [6500, 1200, 0.06, 0.12], barrido: 0.03, grave: [210, 90, 0.3, 0.09], medio: [680, 300, 0.45, 0.08], cola: [1600, 600, 0.25, 0.3], mecanica: [[0.026, 4200, 0.3, 0.035]] }), 3),
  pistola: R(0.45, 0.8, tiro({ sat: 1.8, chasquido: [3000, 1, 0.025], cuerpo: [5800, 1000, 0.07, 0.15], barrido: 0.035, grave: [220, 80, 0.4, 0.11], medio: [760, 280, 0.6, 0.1], cola: [1500, 500, 0.32, 0.4], mecanica: [[0.045, 3800, 0.35, 0.04], [0.085, 2900, 0.25, 0.04]] }), 2),
  escopeta: R(1.1, 1, tiro({ sat: 2.4, chasquido: [1800, 0.9, 0.05], cuerpo: [3600, 380, 0.2, 0.45], barrido: 0.09, grave: [125, 40, 0.7, 0.32], medio: [360, 130, 0.8, 0.24], cola: [800, 230, 0.55, 1] }), 2),
  francotirador: R(1.8, 1, tiro({ sat: 2.6, chasquido: [2200, 1.3, 0.06], cuerpo: [6000, 420, 0.18, 0.4], barrido: 0.08, grave: [140, 38, 0.7, 0.36], medio: [430, 140, 0.8, 0.22], cola: [1000, 220, 0.65, 1.7] })),
  lanzacohetes: R(0.9, 0.95, (K) => {
    const s = K.saturar(1.8, 35);
    K.tono(0, { f: 110, f2: 38, tf: 0.12, vol: 0.6, a: 0.004, d: 0.3 }, s);
    K.tono(0, { onda: 'triangle', f: 330, f2: 120, tf: 0.1, vol: 0.6, a: 0.003, d: 0.2 }, s);
    K.ruido(0, { f: 2400, f2: 400, tf: 0.15, vol: 1, a: 0.003, d: 0.35 }, s);
    K.ruido(0.04, { tipo: 'bandpass', f: 500, f2: 1900, tf: 0.5, q: 0.8, vol: 0.45, a: 0.08, d: 0.6 });
  }),
  tactica: R(0.9, 0.95, tiro({ sat: 2.2, chasquido: [2100, 0.9, 0.04], cuerpo: [4200, 480, 0.15, 0.34], barrido: 0.07, grave: [140, 46, 0.6, 0.26], medio: [410, 150, 0.75, 0.19], cola: [950, 280, 0.45, 0.8] }), 2),
  revolver: R(0.8, 0.95, tiro({ sat: 2.2, chasquido: [2500, 1.1, 0.04], cuerpo: [5200, 600, 0.12, 0.26], barrido: 0.05, grave: [180, 52, 0.6, 0.22], medio: [560, 180, 0.75, 0.16], cola: [1200, 300, 0.45, 0.75], mecanica: [[0.09, 2600, 0.3, 0.04]] }), 2),
  rafaga: R(0.5, 0.85, tiro({ sat: 1.8, chasquido: [3000, 1, 0.025], cuerpo: [5800, 950, 0.08, 0.17], barrido: 0.04, grave: [180, 64, 0.4, 0.13], medio: [600, 240, 0.55, 0.1], cola: [1400, 460, 0.34, 0.45], mecanica: [[0.03, 3600, 0.3, 0.04]] }), 3),
  // granadas y cajas de suministros
  lanzar: R(0.3, 0.5, (K) => K.ruido(0, { tipo: 'bandpass', f: 450, f2: 1700, tf: 0.14, q: 1, vol: 1, a: 0.09, d: 0.15 })),
  pinGranada: R(0.3, 0.5, (K) => { clic(K, 0, 3600, 0.6, 0.012); K.modos(0.03, [[3900, 0.4, 0.2], [5700, 0.25, 0.14]]); }),
  impulso: R(1, 0.95, (K) => { const s = K.saturar(2, 30); K.tono(0, { f: 420, f2: 45, tf: 0.22, vol: 1, a: 0.002, d: 0.5 }, s); K.ruido(0, { tipo: 'bandpass', f: 3000, f2: 300, tf: 0.35, q: 0.7, vol: 0.8, a: 0.002, d: 0.5 }, s); K.tono(0.02, { onda: 'triangle', f: 880, f2: 220, tf: 0.3, vol: 0.4, a: 0.01, d: 0.4 }); }),
  suministro: R(1.6, 0.6, (K) => { for (const t of [0, 0.5]) { nota(K, t, 587.33, 0.35, 0.3, METAL, 'sine', 0.01); nota(K, t + 0.16, 880, 0.35, 0.5, METAL, 'sine', 0.01); } K.ruido(0, { tipo: 'bandpass', f: 400, f2: 1400, tf: 1, q: 0.8, vol: 0.2, a: 0.4, d: 0.9 }); }),
  // el mismo tiro oído de lejos: solo la cola y los ecos
  tiroLejos: R(1.3, 0.9, (K) => {
    K.ruido(0, { tipo: 'bandpass', f: 620, f2: 260, tf: 0.5, q: 0.6, vol: 1, a: 0.008, d: 1.1 });
    K.tono(0, { f: 110, f2: 55, tf: 0.12, vol: 0.18, a: 0.006, d: 0.35 });
    K.ruido(0.11, { tipo: 'bandpass', f: 480, vol: 0.5, a: 0.03, d: 0.5 });
    K.ruido(0.27, { tipo: 'bandpass', f: 380, vol: 0.3, a: 0.05, d: 0.6 });
  }, 2),
  balaCerca: R(0.22, 0.8, (K) => {
    K.ruido(0, { tipo: 'highpass', f: 3500, vol: 1, a: 0.0004, d: 0.008 });
    K.ruido(0.004, { tipo: 'bandpass', f: 3200, f2: 900, tf: 0.14, q: 3, vol: 0.6, a: 0.015, d: 0.15 });
  }, 3),
  explosion: R(2.2, 1, (K) => {
    const s = K.saturar(3, 28);
    K.ruido(0, { tipo: 'highpass', f: 1500, vol: 0.9, a: 0.0006, d: 0.03 }, s);
    K.ruido(0, { f: 2600, f2: 120, tf: 0.5, vol: 1.6, a: 0.003, d: 1.3 }, s);
    K.tono(0, { onda: 'triangle', f: 260, f2: 70, tf: 0.2, vol: 0.7, a: 0.003, d: 0.4 }, s);
    K.tono(0, { f: 95, f2: 28, tf: 0.25, vol: 0.8, a: 0.003, d: 0.7 }, s);
    K.ruido(0.05, { tipo: 'bandpass', f: 650, f2: 200, tf: 1.6, q: 0.5, vol: 0.7, a: 0.05, d: 2.1 });
    for (let i = 0; i < 14; i++) K.ruido(0.18 + K.azar() * 0.9, { tipo: 'bandpass', f: 700 + K.azar() * 2600, q: 3, vol: 0.1 * K.azar() + 0.03, d: 0.02 + K.azar() * 0.04 });
  }),
  // la vaina de bronce y el cartucho de plástico, rebotando en el piso
  vaina: R(0.5, 0.5, (K) => { let t = 0; for (const [v, k] of [[1, 1], [0.5, 1.04], [0.28, 0.98], [0.14, 1.07]]) { K.modos(t, [[3850, 0.5 * v, 0.07], [6120, 0.35 * v, 0.05], [8900, 0.15 * v, 0.03]], k * (0.95 + K.azar() * 0.1)); K.ruido(t, { tipo: 'highpass', f: 5000, vol: 0.25 * v, a: 0.0004, d: 0.006 }); t += 0.07 + 0.09 * v * (0.8 + K.azar() * 0.4); } }, 3),
  vainaCartucho: R(0.4, 0.5, (K) => { let t = 0; for (const v of [1, 0.45, 0.2]) { K.ruido(t, { tipo: 'bandpass', f: 1500, q: 2, vol: 0.6 * v, a: 0.0008, d: 0.02 }); K.modos(t, [[620, 0.5 * v, 0.04], [1340, 0.35 * v, 0.03]], 0.95 + K.azar() * 0.1); t += 0.08 + 0.07 * v; } }, 2),
  ultimas: R(0.09, 0.45, (K) => { K.modos(0, [[1720, 0.6, 0.03], [2580, 0.4, 0.045]]); K.ruido(0, { tipo: 'bandpass', f: 3200, q: 3, vol: 0.4, a: 0.0005, d: 0.01 }); }),
  vacio: R(0.09, 0.45, (K) => clic(K, 0, 2600, 0.8, 0.012)),
  sacarArma: R(0.26, 0.5, (K) => {
    K.ruido(0, { tipo: 'bandpass', f: 700, f2: 2200, tf: 0.1, q: 0.8, vol: 0.4, a: 0.05, d: 0.08 });
    clic(K, 0.11, 2300, 0.7, 0.016, 170);
  }, 2),
  sacarPico: R(0.3, 0.5, (K) => {
    K.ruido(0, { tipo: 'bandpass', f: 600, f2: 1600, tf: 0.1, q: 0.8, vol: 0.45, a: 0.05, d: 0.1 });
    K.modos(0.1, MODOS.metal.map(([f, v, d]) => [f * 1.25, v * 0.35, d * 0.4]));
  }),
  sacarObjeto: R(0.2, 0.45, (K) => {
    K.ruido(0, { tipo: 'bandpass', f: 500, f2: 1300, tf: 0.08, q: 0.9, vol: 0.5, a: 0.04, d: 0.07 });
    K.tono(0.08, { f: 520, f2: 760, tf: 0.05, vol: 0.3, d: 0.06 });
  }),
  mira: R(0.12, 0.35, (K) => { clic(K, 0, 3100, 0.5, 0.012); K.ruido(0.01, { tipo: 'bandpass', f: 1500, f2: 2600, tf: 0.05, q: 1.4, vol: 0.3, a: 0.02, d: 0.05 }); }),
  // --- recargas por etapas (audio.js las agenda según el arma)
  cargadorSaca: R(0.12, 0.5, (K) => { clic(K, 0, 2400, 0.7); K.ruido(0.012, { tipo: 'bandpass', f: 1300, f2: 800, tf: 0.05, q: 1.5, vol: 0.3, a: 0.01, d: 0.06 }); }),
  cargadorMete: R(0.16, 0.65, (K) => { K.ruido(0, { tipo: 'bandpass', f: 1000, f2: 1700, tf: 0.03, q: 1.5, vol: 0.25, a: 0.012, d: 0.02 }); clic(K, 0.035, 1700, 0.9, 0.022, 190); }),
  cerrojoAtras: R(0.12, 0.55, (K) => { clic(K, 0, 2700, 0.6, 0.015); K.ruido(0.01, { tipo: 'bandpass', f: 1900, f2: 2900, tf: 0.07, q: 1.6, vol: 0.25, a: 0.02, d: 0.05 }); }),
  cerrojoSuelta: R(0.14, 0.65, (K) => clic(K, 0, 2100, 0.9, 0.024, 160)),
  cartucho: R(0.13, 0.55, (K) => { K.ruido(0, { tipo: 'bandpass', f: 900, f2: 1500, tf: 0.05, q: 2, vol: 0.35, a: 0.02, d: 0.03 }); clic(K, 0.05, 1500, 0.8, 0.018, 220); }, 2),
  bomba: R(0.36, 0.7, (K) => {
    K.ruido(0, { tipo: 'bandpass', f: 1300, f2: 800, tf: 0.1, q: 1.3, vol: 0.4, a: 0.02, d: 0.08 }); clic(K, 0.1, 1700, 0.8, 0.022, 170);
    K.ruido(0.16, { tipo: 'bandpass', f: 900, f2: 1600, tf: 0.08, q: 1.3, vol: 0.4, a: 0.02, d: 0.07 }); clic(K, 0.25, 2200, 1, 0.024, 200);
  }),
  // --- pico, construir y romper por material
  picoMadera: R(0.3, 0.8, (K) => golpeMaterial(K, 'madera', 0, 1, 0.96 + K.azar() * 0.1), 3),
  picoPiedra: R(0.35, 0.8, (K) => golpeMaterial(K, 'piedra', 0, 1, 0.95 + K.azar() * 0.12), 3),
  picoMetal: R(0.75, 0.7, (K) => golpeMaterial(K, 'metal', 0, 1, 0.96 + K.azar() * 0.09), 3),
  picoCarne: R(0.2, 0.75, (K) => { K.ruido(0, { f: 900, f2: 300, tf: 0.05, vol: 1, d: 0.09 }); K.tono(0, { onda: 'triangle', f: 210, f2: 85, tf: 0.05, vol: 0.8, d: 0.12 }); }),
  picoAire: R(0.24, 0.4, (K) => K.ruido(0, { tipo: 'bandpass', f: 500, f2: 1900, tf: 0.1, q: 1.1, vol: 1, a: 0.07, d: 0.12 }), 2),
  critico: R(0.5, 0.75, (K) => { K.ruido(0, { tipo: 'bandpass', f: 4200, q: 3, vol: 0.6, a: 0.0006, d: 0.07 }); K.modos(0, [[1568, 0.6, 0.2], [2349, 0.45, 0.32], [4710, 0.2, 0.18]]); K.tono(0, { f: 260, f2: 120, tf: 0.04, vol: 0.5, d: 0.07 }); }),
  ponerMadera: R(0.36, 0.7, poner('madera'), 2),
  ponerPiedra: R(0.42, 0.7, poner('piedra'), 2),
  ponerMetal: R(0.7, 0.62, poner('metal'), 2),
  romperMadera: R(0.95, 0.9, romper('madera', 11), 2),
  romperPiedra: R(1, 0.9, romper('piedra', 9), 2),
  romperMetal: R(1.3, 0.8, romper('metal', 6), 2),
  noEncaja: R(0.2, 0.4, (K) => { K.tono(0, { onda: 'square', f: 190, vol: 0.4, a: 0.004, d: 0.07 }); K.tono(0.08, { onda: 'square', f: 150, vol: 0.4, a: 0.004, d: 0.09 }); }),
  marcarPieza: R(0.07, 0.35, (K) => K.modos(0, [[1250, 0.6, 0.04], [2500, 0.25, 0.025]])),
  // --- pasos y cuerpo
  pasoPasto: R(0.16, 0.5, (K) => { K.ruido(0, { f: 260, vol: 0.9, a: 0.004, d: 0.045 }); K.ruido(0.008, { tipo: 'bandpass', f: 2600, f2: 1700, tf: 0.08, vol: 0.35, a: 0.012, d: 0.09 }); }, 3),
  pasoArena: R(0.2, 0.45, (K) => { K.ruido(0, { f: 200, vol: 0.7, a: 0.006, d: 0.05 }); K.ruido(0.004, { tipo: 'bandpass', f: 1500, f2: 850, tf: 0.12, q: 0.6, vol: 0.6, a: 0.025, d: 0.13 }); }, 3),
  pasoNieve: R(0.24, 0.5, (K) => { K.ruido(0, { f: 320, vol: 0.5, a: 0.006, d: 0.05 }); for (let i = 0; i < 9; i++) K.ruido(0.006 + i * 0.013 + K.azar() * 0.005, { tipo: 'bandpass', f: 1300 + K.azar() * 1500, q: 2.5, vol: 0.55 - i * 0.045, a: 0.002, d: 0.018 }); }, 3),
  pasoPiedra: R(0.14, 0.5, (K) => { K.ruido(0, { tipo: 'bandpass', f: 1500, q: 1.2, vol: 0.9, a: 0.0008, d: 0.04 }); K.tono(0, { f: 330, f2: 180, tf: 0.03, vol: 0.45, d: 0.06 }); K.ruido(0.05, { tipo: 'bandpass', f: 2800, q: 1, vol: 0.16, a: 0.006, d: 0.04 }); }, 3),
  pasoMadera: R(0.2, 0.55, (K) => { K.ruido(0, { tipo: 'bandpass', f: 1100, q: 1.2, vol: 0.4, d: 0.014 }); K.modos(0, [[128, 0.6, 0.16], [262, 0.7, 0.13], [431, 0.45, 0.09], [702, 0.15, 0.06]], 0.95 + K.azar() * 0.12); K.tono(0.055, { f: 150, f2: 110, vol: 0.25, d: 0.04 }); }, 3),
  pasoMetal: R(0.35, 0.5, (K) => { K.ruido(0, { tipo: 'bandpass', f: 2400, q: 1.5, vol: 0.4, a: 0.0008, d: 0.01 }); K.modos(0, [[142, 0.7, 0.07], [487, 0.45, 0.16], [911, 0.3, 0.2], [1623, 0.16, 0.14]], 0.95 + K.azar() * 0.1); }, 3),
  pasoAgua: R(0.35, 0.55, (K) => { K.ruido(0, { tipo: 'bandpass', f: 900, f2: 2400, tf: 0.12, q: 0.8, vol: 0.7, a: 0.012, d: 0.16 }); for (let i = 0; i < 6; i++) { const f = 500 + K.azar() * 900; K.tono(0.05 + K.azar() * 0.2, { f, f2: f * 1.8, tf: 0.035, vol: 0.16, a: 0.003, d: 0.035 }); } }, 3),
  salto: R(0.2, 0.4, (K) => { K.ruido(0, { tipo: 'bandpass', f: 500, f2: 1300, tf: 0.1, q: 0.8, vol: 0.8, a: 0.03, d: 0.12 }); K.ruido(0, { f: 260, vol: 0.6, a: 0.003, d: 0.05 }); }, 2),
  aterrizar: R(0.35, 0.8, (K) => { K.tono(0, { onda: 'triangle', f: 240, f2: 80, tf: 0.07, vol: 0.7, a: 0.002, d: 0.18 }); K.ruido(0, { f: 1100, f2: 350, tf: 0.1, vol: 1, a: 0.002, d: 0.22 }); K.ruido(0.02, { tipo: 'bandpass', f: 2200, vol: 0.18, a: 0.01, d: 0.14 }); }, 2),
  chapuzon: R(0.9, 0.8, (K) => { K.ruido(0, { f: 1800, f2: 500, tf: 0.3, vol: 1, a: 0.004, d: 0.45 }); K.ruido(0.05, { tipo: 'bandpass', f: 1200, f2: 3200, tf: 0.4, q: 0.7, vol: 0.5, a: 0.06, d: 0.6 }); for (let i = 0; i < 14; i++) { const f = 380 + K.azar() * 900; K.tono(0.12 + K.azar() * 0.6, { f, f2: f * 1.8, tf: 0.04, vol: 0.14, a: 0.003, d: 0.045 }); } }),
  deslizar: R(0.4, 0.6, (K) => K.ruido(0, { tipo: 'bandpass', f: 1500, f2: 600, tf: 0.3, q: 0.8, vol: 1, a: 0.02, d: 0.36 })),
  velaAbre: R(0.7, 0.8, (K) => { K.ruido(0, { tipo: 'bandpass', f: 900, f2: 2400, tf: 0.1, q: 0.7, vol: 0.5, a: 0.07, d: 0.1 }); K.ruido(0.11, { f: 1500, f2: 260, tf: 0.12, vol: 1, a: 0.002, d: 0.22 }); K.tono(0.11, { onda: 'triangle', f: 190, f2: 70, tf: 0.08, vol: 0.7, d: 0.18 }); for (let i = 0; i < 4; i++) K.ruido(0.24 + i * 0.075, { tipo: 'bandpass', f: 1100, q: 1, vol: 0.32 - i * 0.07, a: 0.01, d: 0.05 }); }),
  velaCierra: R(0.35, 0.55, (K) => { K.ruido(0, { tipo: 'bandpass', f: 2600, f2: 700, tf: 0.2, q: 0.7, vol: 0.8, a: 0.02, d: 0.22 }); clic(K, 0.02, 1800, 0.4); }),
  // --- confirmaciones del combate
  golpeCuerpo: R(0.1, 0.65, (K) => { K.ruido(0, { tipo: 'bandpass', f: 2300, q: 1.2, vol: 0.7, a: 0.0004, d: 0.012 }); K.tono(0, { onda: 'triangle', f: 950, f2: 620, tf: 0.03, vol: 0.7, d: 0.05 }); }),
  golpeCabeza: R(0.4, 0.75, (K) => { K.ruido(0, { tipo: 'highpass', f: 4000, vol: 0.6, a: 0.0004, d: 0.012 }); K.modos(0, [[1568, 0.7, 0.14], [2349, 0.6, 0.22], [4710, 0.25, 0.12]]); K.tono(0, { f: 320, f2: 160, tf: 0.03, vol: 0.5, d: 0.05 }); }),
  golpeEscudo: R(0.18, 0.6, (K) => { K.modos(0, [[1320, 0.5, 0.09], [1980, 0.4, 0.07], [3170, 0.25, 0.05]]); K.ruido(0, { tipo: 'bandpass', f: 5200, q: 2, vol: 0.4, a: 0.0005, d: 0.02 }); }),
  escudoRoto: R(0.9, 0.9, (K) => { K.tono(0, { f: 210, f2: 60, tf: 0.09, vol: 0.8, d: 0.14 }); K.ruido(0, { tipo: 'highpass', f: 2800, vol: 0.9, a: 0.0005, d: 0.05 }); K.tono(0, { onda: 'triangle', f: 1760, f2: 440, tf: 0.22, vol: 0.4, d: 0.24 }); for (let i = 0; i < 22; i++) { const t = 0.02 + K.azar() ** 1.8 * 0.55; K.tono(t, { f: 2200 + K.azar() * 4800, vol: 0.2 * (1 - t) * (0.4 + K.azar()), a: 0.0008, d: 0.03 + K.azar() * 0.1 }); } }),
  eliminacion: R(1.1, 0.85, (K) => { K.tono(0, { onda: 'triangle', f: 240, f2: 80, tf: 0.08, vol: 0.5, d: 0.16 }); K.ruido(0, { tipo: 'bandpass', f: 1800, vol: 0.4, d: 0.03 }); nota(K, 0.03, 440, 0.5, 0.22); nota(K, 0.11, 659.26, 0.5, 0.22); nota(K, 0.19, 987.77, 0.5, 0.75); K.ruido(0.19, { tipo: 'bandpass', f: 5000, f2: 9000, tf: 0.4, q: 1.5, vol: 0.08, a: 0.05, d: 0.45 }); }),
  eliminacionLejos: R(0.5, 0.5, (K) => { K.ruido(0, { tipo: 'bandpass', f: 2400, f2: 900, tf: 0.3, q: 1.2, vol: 0.4, a: 0.02, d: 0.4 }); for (let i = 0; i < 8; i++) K.tono(K.azar() * 0.3, { f: 1800 + K.azar() * 2600, vol: 0.12, d: 0.08 }); }),
  // dron de rescate (eliminacion.js): llega a los 0,4 s, prende el haz, deshace al eliminado de 0,9 a 1,5 y se va subiendo
  dron: R(2.2, 0.55, (K) => {
    for (const [f, v] of [[196, 0.3], [294, 0.16], [588, 0.07]]) { // hélices: el tono baja al frenar y sube al irse
      K.tono(0, { onda: 'triangle', f: f * 1.7, f2: f, tf: 0.4, vol: v, a: 0.12, d: 1.5 });
      K.tono(1.45, { onda: 'triangle', f, f2: f * 2.2, tf: 0.6, vol: v * 1.1, a: 0.08, d: 0.65 });
    }
    for (let t = 0; t < 1.95; t += 0.045) K.ruido(t, { tipo: 'bandpass', f: 1500 + (t > 1.5 ? (t - 1.5) * 2600 : 0), q: 1.6, vol: 0.13 * Math.min(1, t * 5) * Math.min(1, (2 - t) * 2.5), a: 0.008, d: 0.03 });
    K.tono(0.44, { f: 520, f2: 1040, tf: 0.12, vol: 0.34, a: 0.01, d: 0.3 }); // prende el haz
    K.ruido(0.44, { tipo: 'bandpass', f: 900, f2: 3600, tf: 0.9, q: 2.5, vol: 0.2, a: 0.25, d: 0.85 });
    for (let i = 0; i < 20; i++) { const k = i / 20; K.tono(0.9 + k * 0.6 + K.azar() * 0.03, { f: [1174.66, 1396.91, 1760, 2349.32, 2793.83][i % 5] * (k > 0.6 ? 1.5 : 1), vol: 0.1, a: 0.002, d: 0.16 }); }
  }),
  meDuele: R(0.22, 0.75, (K) => { K.ruido(0, { f: 1400, f2: 300, tf: 0.06, vol: 1, a: 0.001, d: 0.1 }); K.tono(0, { onda: 'triangle', f: 230, f2: 80, tf: 0.07, vol: 0.9, a: 0.001, d: 0.15 }); }, 2),
  meDueleEscudo: R(0.24, 0.65, (K) => { K.modos(0, [[880, 0.5, 0.1], [1320, 0.4, 0.08], [2640, 0.2, 0.06]]); K.ruido(0, { tipo: 'bandpass', f: 3400, q: 1.5, vol: 0.5, a: 0.0006, d: 0.03 }); K.tono(0, { f: 160, f2: 80, tf: 0.05, vol: 0.5, d: 0.1 }); }, 2),
  latido: R(0.5, 0.7, (K) => { K.tono(0, { f: 82, f2: 48, tf: 0.08, vol: 1, a: 0.006, d: 0.18 }); K.ruido(0, { f: 160, vol: 0.4, a: 0.004, d: 0.08 }); K.tono(0.2, { f: 74, f2: 44, tf: 0.08, vol: 0.75, a: 0.006, d: 0.2 }); }),
  // --- objetos, cofres y curaciones
  recogerArma: R(0.34, 0.6, (K) => { clic(K, 0, 1900, 0.7, 0.02, 180); K.ruido(0.03, { tipo: 'bandpass', f: 900, f2: 2100, tf: 0.08, q: 1, vol: 0.3, a: 0.03, d: 0.08 }); clic(K, 0.11, 2500, 0.6, 0.016); K.tono(0.1, { onda: 'triangle', f: 587, f2: 880, tf: 0.06, vol: 0.3, d: 0.16 }); }),
  recogerObjeto: R(0.26, 0.5, (K) => { nota(K, 0, 659.26, 0.4, 0.12); nota(K, 0.07, 987.77, 0.4, 0.2); }),
  recogerBalas: R(0.24, 0.5, (K) => { for (let i = 0; i < 6; i++) K.modos(i * 0.018 + K.azar() * 0.01, [[2300 + K.azar() * 1400, 0.35, 0.05], [4100 + K.azar() * 900, 0.15, 0.03]]); K.ruido(0, { tipo: 'bandpass', f: 2600, q: 2, vol: 0.25, d: 0.07 }); }, 2),
  recogerMadera: R(0.2, 0.5, (K) => { golpeMaterial(K, 'madera', 0, 0.8, 1.5); golpeMaterial(K, 'madera', 0.06, 0.6, 1.8); }, 2),
  recogerPiedra: R(0.24, 0.45, (K) => { golpeMaterial(K, 'piedra', 0, 0.7, 1.15); golpeMaterial(K, 'piedra', 0.06, 0.5, 1.35); }, 2),
  recogerMetal: R(0.34, 0.4, (K) => { golpeMaterial(K, 'metal', 0, 0.6, 1.4); golpeMaterial(K, 'metal', 0.06, 0.4, 1.7); }, 2),
  tirar: R(0.25, 0.5, (K) => { K.ruido(0, { tipo: 'bandpass', f: 1600, f2: 600, tf: 0.12, q: 0.8, vol: 0.5, a: 0.02, d: 0.12 }); K.tono(0.13, { onda: 'triangle', f: 200, f2: 90, tf: 0.05, vol: 0.6, d: 0.08 }); }),
  cofreForcejeo: R(1.05, 0.5, (K) => { K.ruido(0, { tipo: 'bandpass', f: 400, f2: 2500, tf: 1, q: 1.6, vol: 0.5, a: 0.8, d: 0.22 }); K.tono(0, { onda: 'triangle', f: 220, f2: 587, tf: 1, vol: 0.22, a: 0.85, d: 0.15 }); for (let i = 0; i < 7; i++) clic(K, 0.08 + i * 0.13 + K.azar() * 0.03, 1500 + i * 130, 0.22 + i * 0.03, 0.014); }),
  cofreAbre: R(1.9, 0.85, (K) => {
    clic(K, 0, 1900, 0.6, 0.02, 180);
    K.tono(0.05, { onda: 'sawtooth', f: 95, f2: 160, tf: 0.25, vol: 0.12, a: 0.05, d: 0.25 });
    K.ruido(0.05, { tipo: 'bandpass', f: 1200, f2: 7000, tf: 0.5, q: 1.4, vol: 0.28, a: 0.3, d: 0.5 });
    [[0.22, 587.33], [0.3, 739.99], [0.38, 880], [0.48, 1108.73], [0.6, 1479.98]].forEach(([t, f], i) => { for (const [k, v, d] of [[1, 0.34, 0.5], [2, 0.14, 0.35], [3.99, 0.07, 0.2]]) K.tono(t, { f: f * k, vol: v, a: 0.004, d: d * (i === 4 ? 2.2 : 1) }); });
    for (const f of [146.83, 293.66, 440]) K.tono(0.6, { onda: 'triangle', f, vol: 0.2, a: 0.02, d: 1.1 });
  }),
  vendaje: R(0.42, 0.4, (K) => { for (let i = 0; i < 5; i++) K.ruido(i * 0.06, { tipo: 'bandpass', f: 1800 + K.azar() * 1600, q: 1.6, vol: 0.4 + K.azar() * 0.3, a: 0.02, d: 0.05 }); }, 2),
  trago: R(0.36, 0.45, (K) => { for (let i = 0; i < 3; i++) { const f = 260 + i * 60 + K.azar() * 40; K.tono(i * 0.1, { f, f2: f * 1.9, tf: 0.06, vol: 0.7, a: 0.006, d: 0.07 }); } K.ruido(0, { tipo: 'bandpass', f: 700, q: 1.4, vol: 0.2, a: 0.03, d: 0.25 }); }, 2),
  curado: R(0.8, 0.6, (K) => { [523.25, 659.26, 783.99].forEach((f, i) => nota(K, i * 0.07, f, 0.4, i === 2 ? 0.55 : 0.2, [[1, 1], [2, 0.3]], 'sine')); K.ruido(0.1, { tipo: 'bandpass', f: 3000, f2: 7000, tf: 0.4, q: 1.4, vol: 0.08, a: 0.1, d: 0.4 }); }),
  conEscudo: R(0.9, 0.6, (K) => { [440, 659.26, 880, 1318.51].forEach((f, i) => nota(K, i * 0.06, f, 0.36, i === 3 ? 0.6 : 0.2, [[1, 1], [2, 0.35], [3, 0.15]], 'sine')); K.ruido(0, { tipo: 'bandpass', f: 1200, f2: 6500, tf: 0.35, q: 2, vol: 0.16, a: 0.2, d: 0.35 }); }),
  // --- autos
  // manija, bisagra que cruje y (al cerrar) el golpe contra el marco
  puertaAbre: R(0.5, 0.75, (K) => { clic(K, 0, 1500, 0.5, 0.02, 220); K.ruido(0.03, { tipo: 'bandpass', f: 500, f2: 1100, tf: 0.2, q: 1.2, vol: 0.35, a: 0.05, d: 0.2 }); for (let i = 0; i < 6; i++) K.tono(0.05 + i * 0.035 + K.azar() * 0.012, { onda: 'sawtooth', f: 260 + i * 38 + K.azar() * 60, vol: 0.07, a: 0.004, d: 0.03 }); golpeMaterial(K, 'madera', 0.27, 0.35, 0.8); }, 3),
  puertaCierra: R(0.45, 0.8, (K) => { K.ruido(0, { tipo: 'bandpass', f: 900, f2: 420, tf: 0.14, q: 1.1, vol: 0.3, a: 0.05, d: 0.12 }); golpeMaterial(K, 'madera', 0.15, 0.9, 0.7); K.tono(0.15, { onda: 'triangle', f: 130, f2: 62, tf: 0.05, vol: 0.8, d: 0.12 }); clic(K, 0.2, 1700, 0.45, 0.02, 260); }, 3),
  trampaPone: R(0.6, 0.75, (K) => { golpeMaterial(K, 'metal', 0, 0.8, 0.7); for (let i = 0; i < 4; i++) clic(K, 0.14 + i * 0.07, 1100 + i * 160, 0.4, 0.015); golpeMaterial(K, 'metal', 0.44, 0.5, 1.1); }, 2),
  // aviso (dos clics), los pinchos salen de golpe y al rato se guardan
  trampaSalta: R(1.2, 0.9, (K) => { clic(K, 0, 2300, 0.7, 0.02); clic(K, 0.12, 2600, 0.7, 0.02); K.ruido(0.31, { tipo: 'bandpass', f: 5200, f2: 1700, tf: 0.12, q: 1.5, vol: 0.9, a: 0.002, d: 0.16 }); golpeMaterial(K, 'metal', 0.32, 1, 1.25); golpeMaterial(K, 'metal', 0.35, 0.7, 0.8); for (const f of [1870, 2790]) K.tono(0.33, { f, vol: 0.09, a: 0.002, d: 0.5 }); }, 2),
  trampolin: R(0.9, 0.9, (K) => { K.tono(0, { onda: 'triangle', f: 95, f2: 520, tf: 0.22, vol: 0.9, a: 0.004, d: 0.3 }); K.tono(0.02, { onda: 'sine', f: 190, f2: 1040, tf: 0.24, vol: 0.35, a: 0.01, d: 0.26 }); K.ruido(0, { f: 700, f2: 180, tf: 0.08, vol: 0.9, d: 0.12 }); K.ruido(0.08, { tipo: 'bandpass', f: 700, f2: 3600, tf: 0.4, q: 0.8, vol: 0.55, a: 0.12, d: 0.4 }); }, 2),
  puertaAuto: R(0.3, 0.7, (K) => { clic(K, 0, 1400, 0.5, 0.02); K.ruido(0.05, { f: 900, f2: 260, tf: 0.06, vol: 1, d: 0.12 }); K.tono(0.05, { onda: 'triangle', f: 170, f2: 80, tf: 0.05, vol: 0.8, d: 0.14 }); }),
  choque: R(0.9, 0.9, (K) => { const s = K.saturar(2, 40); K.ruido(0, { f: 2600, f2: 400, tf: 0.15, vol: 1, a: 0.001, d: 0.35 }, s); K.tono(0, { onda: 'triangle', f: 180, f2: 60, tf: 0.08, vol: 0.8, d: 0.2 }, s); golpeMaterial(K, 'metal', 0, 0.6, 0.7); golpeMaterial(K, 'metal', 0.06, 0.4, 0.55); for (let i = 0; i < 9; i++) K.ruido(0.08 + K.azar() * 0.5, { tipo: 'bandpass', f: 2500 + K.azar() * 3500, q: 3, vol: 0.14 * K.azar() + 0.03, d: 0.03 }); }),
  turbo: R(0.9, 0.6, (K) => { K.ruido(0, { tipo: 'bandpass', f: 500, f2: 3200, tf: 0.35, q: 1.1, vol: 0.9, a: 0.12, d: 0.7 }); K.tono(0, { onda: 'sawtooth', f: 120, f2: 380, tf: 0.4, vol: 0.18, a: 0.1, d: 0.5 }); }),
  bocina: R(0.5, 0.6, (K) => { for (const f of [415.3, 523.25]) for (const [k, v] of [[1, 0.5], [2, 0.4], [3, 0.3], [5, 0.14]]) K.tono(0, { f: f * k, vol: v, a: 0.015, d: 1.4 }); }),
  bocinaBus: R(1.5, 0.7, (K) => { for (const [t, d] of [[0, 1.1], [0.36, 2.6]]) for (const f of [233.08, 293.66, 349.23]) for (const [k, v] of [[1, 0.4], [2, 0.34], [3, 0.2], [4, 0.08]]) K.tono(t, { f: f * k, vol: v, a: 0.02, d }); }),
  // --- partida
  cuenta: R(0.2, 0.55, (K) => nota(K, 0, 587.33, 0.6, 0.16)),
  cuentaYa: R(0.6, 0.7, (K) => { nota(K, 0, 880, 0.6, 0.5); nota(K, 0, 1174.66, 0.3, 0.45); }),
  avisoTormenta: R(1.3, 0.6, (K) => { for (const t of [0, 0.36]) for (const f of [220, 277.18]) nota(K, t, f, 0.35, 0.34, METAL, 'sawtooth', 0.03); K.ruido(0, { f: 300, vol: 0.4, a: 0.2, d: 0.9 }); }),
  // cierre propio: "el salto" (re, la, re) y tres acordes hasta re mayor
  victoria: R(4.2, 0.85, (K) => {
    const n = (t, f, d, vol) => nota(K, t, f, vol, d, METAL, 'sine', 0.02);
    [[0, 293.66], [0.25, 369.99], [0.5, 440], [1, 587.33]].forEach(([t, f]) => n(t, f, 0.5, 0.3));
    [[1.5, [196, 293.66, 392, 493.88]], [2, [220, 329.63, 440, 554.37]], [2.5, [146.83, 293.66, 440, 587.33, 739.99]]].forEach(([t, ac]) => ac.forEach((f) => n(t, f, t === 2.5 ? 1.6 : 0.45, 0.17)));
    for (const t of [0, 0.5, 1, 1.5, 2]) K.tono(t, { f: 120, f2: 60, tf: 0.08, vol: 0.5, d: 0.25 });
    K.tono(2.5, { f: 110, f2: 40, tf: 0.12, vol: 0.9, d: 0.4 });
    K.ruido(2.5, { tipo: 'highpass', f: 4500, vol: 0.25, a: 0.002, d: 1.4 });
  }),
  derrota: R(3, 0.6, (K) => {
    const n = (t, f, d, vol) => nota(K, t, f, vol, d, [[1, 1], [2, 0.25], [3, 0.08]], 'triangle', 0.03);
    [[0, 440], [0.4, 349.23], [0.8, 293.66]].forEach(([t, f]) => n(t, f, t === 0.8 ? 1.9 : 0.6, 0.32));
    for (const f of [116.54, 174.61, 233.08]) n(0, f, 1, 0.14);
    for (const f of [146.83, 220, 349.23]) n(0.8, f, 2, 0.14);
    K.tono(0.8, { f: 90, f2: 45, tf: 0.15, vol: 0.5, d: 0.5 });
  }),
  // --- tormenta
  trueno: R(2.8, 0.95, (K) => { K.ruido(0, { tipo: 'highpass', f: 1400, vol: 0.5, a: 0.002, d: 0.12 }); for (const [t, vol, d] of [[0, 1, 0.7], [0.13, 0.8, 0.8], [0.4, 0.7, 1.2], [0.9, 0.45, 1.7]]) K.ruido(t, { f: 700, f2: 110, tf: d * 0.6, vol, a: 0.01, d }); K.tono(0, { f: 70, f2: 28, tf: 0.8, vol: 0.5, a: 0.01, d: 1.4 }); }, 2),
  tormentaGolpe: R(0.4, 0.6, (K) => { K.tono(0, { onda: 'sawtooth', f: 240, f2: 70, tf: 0.2, vol: 0.4, a: 0.002, d: 0.26 }); K.tono(0, { f: 95, f2: 55, tf: 0.15, vol: 0.7, a: 0.002, d: 0.24 }); for (let i = 0; i < 5; i++) K.ruido(i * 0.028 + K.azar() * 0.012, { tipo: 'bandpass', f: 2200 + K.azar() * 2600, q: 2, vol: 0.5, a: 0.0006, d: 0.018 }); }, 2),
  // --- interfaz
  uiPasar: R(0.05, 0.22, (K) => K.modos(0, [[1480, 0.5, 0.03], [2960, 0.15, 0.02]])),
  uiClic: R(0.12, 0.45, (K) => { K.ruido(0, { tipo: 'bandpass', f: 2400, q: 1.4, vol: 0.4, a: 0.0006, d: 0.012 }); K.tono(0, { onda: 'triangle', f: 740, f2: 990, tf: 0.03, vol: 0.6, d: 0.08 }); }),
  uiVolver: R(0.14, 0.4, (K) => K.tono(0, { onda: 'triangle', f: 760, f2: 480, tf: 0.05, vol: 0.6, d: 0.1 })),
  uiError: R(0.26, 0.45, (K) => { nota(K, 0, 233.08, 0.5, 0.1); nota(K, 0.09, 196, 0.5, 0.14); }),
  uiEquipar: R(0.35, 0.5, (K) => { K.ruido(0, { tipo: 'bandpass', f: 800, f2: 2400, tf: 0.1, q: 1, vol: 0.4, a: 0.05, d: 0.08 }); nota(K, 0.09, 587.33, 0.4, 0.12); nota(K, 0.15, 880, 0.4, 0.2); }),
  uiCompra: R(1.1, 0.65, (K) => { clic(K, 0, 2200, 0.6, 0.02, 200); [587.33, 739.99, 880, 1174.66].forEach((f, i) => nota(K, 0.04 + i * 0.07, f, 0.36, i === 3 ? 0.8 : 0.2)); for (let i = 0; i < 8; i++) K.tono(0.3 + K.azar() * 0.4, { f: 2600 + K.azar() * 2600, vol: 0.08, d: 0.16 }); }),
  uiJugar: R(0.9, 0.7, (K) => { K.tono(0, { f: 130, f2: 50, tf: 0.1, vol: 0.9, d: 0.24 }); K.ruido(0, { tipo: 'bandpass', f: 600, f2: 4500, tf: 0.3, q: 0.9, vol: 0.4, a: 0.12, d: 0.35 }); [293.66, 440, 587.33].forEach((f, i) => nota(K, i * 0.08, f, 0.35, i === 2 ? 0.6 : 0.2, METAL, 'sine', 0.01)); }),
  uiAbre: R(0.3, 0.4, (K) => { K.ruido(0, { tipo: 'bandpass', f: 700, f2: 3200, tf: 0.12, q: 0.9, vol: 0.6, a: 0.06, d: 0.14 }); K.tono(0.06, { onda: 'triangle', f: 440, f2: 660, tf: 0.06, vol: 0.35, d: 0.14 }); }),
  uiCierra: R(0.26, 0.38, (K) => { K.ruido(0, { tipo: 'bandpass', f: 2600, f2: 600, tf: 0.12, q: 0.9, vol: 0.6, a: 0.02, d: 0.15 }); K.tono(0, { onda: 'triangle', f: 600, f2: 400, tf: 0.06, vol: 0.3, d: 0.1 }); }),
  uiTic: R(0.05, 0.4, (K) => K.modos(0, [[980, 0.6, 0.03], [1960, 0.3, 0.02]])),
  uiMoneda: R(0.6, 0.5, (K) => K.modos(0, [[2093, 0.5, 0.4], [3322, 0.35, 0.3], [5274, 0.18, 0.2]])),
  entraJugador: R(0.4, 0.5, (K) => { nota(K, 0, 440, 0.4, 0.14); nota(K, 0.09, 659.26, 0.4, 0.26); }),
  saleJugador: R(0.4, 0.45, (K) => { nota(K, 0, 587.33, 0.4, 0.14); nota(K, 0.09, 392, 0.4, 0.26); }),
  mensaje: R(0.2, 0.35, (K) => { K.tono(0, { f: 880, vol: 0.5, a: 0.003, d: 0.08 }); K.tono(0.06, { f: 1174.66, vol: 0.4, a: 0.003, d: 0.12 }); }),
  // premio por rareza (cajas, contrato y compras): más notas y más brillo cuanto más raro
  premio1: R(0.9, 0.6, (K) => premio(K, 1)), premio2: R(1.2, 0.68, (K) => premio(K, 2)), premio3: R(1.7, 0.75, (K) => premio(K, 3)), premio4: R(2.4, 0.85, (K) => premio(K, 4)),
  // --- ambiente
  pajaro: R(0.7, 0.4, (K) => { const f = 2600 + K.azar() * 1500, n = 2 + Math.floor(K.azar() * 4); for (let i = 0; i < n; i++) K.tono(i * 0.11 + K.azar() * 0.02, { f: f * (0.9 + K.azar() * 0.25), f2: f * (1.05 + K.azar() * 0.4), tf: 0.05, vol: 0.5, a: 0.012, d: 0.06 }); }, 4),
  gaviota: R(1, 0.4, (K) => { for (let i = 0; i < 3; i++) for (const [k, v] of [[1, 0.5], [2, 0.3], [3, 0.12]]) K.tono(i * 0.28, { f: 1150 * k, f2: 760 * k, tf: 0.2, vol: v * (1 - i * 0.22), a: 0.03, d: 0.22 }); }, 2),
  // una ola que rompe y se retira, una ráfaga y las campanitas de una galería
  ola: R(3, 0.45, (K) => { K.ruido(0, { f: 300, f2: 1400, tf: 0.9, vol: 0.9, a: 0.9, d: 0.9 }); K.ruido(0.7, { tipo: 'bandpass', f: 2200, f2: 700, tf: 1.6, q: 0.5, vol: 0.55, a: 0.25, d: 1.9 }); }, 2),
  soplo: R(2.6, 0.4, (K) => { K.ruido(0, { tipo: 'bandpass', f: 260, f2: 620, tf: 1.1, q: 1.6, vol: 1, a: 1.1, d: 1.4 }); K.ruido(0.2, { tipo: 'bandpass', f: 900, f2: 1500, tf: 0.9, q: 3, vol: 0.25, a: 0.9, d: 1.2 }); }, 2),
  campanitas: R(2, 0.35, (K) => { for (let i = 0; i < 5; i++) { const f = [1174.66, 1318.51, 1567.98, 1760, 2093][Math.floor(K.azar() * 5)]; K.modos(i * 0.16 + K.azar() * 0.09, [[f, 0.3, 0.8], [f * 2.76, 0.1, 0.3], [f * 5.4, 0.04, 0.12]]); } }, 2),
  grillo: R(0.5, 0.3, (K) => { for (let i = 0; i < 7; i++) K.tono(i * 0.05, { f: 4300, vol: 0.4, a: 0.006, d: 0.028 }); }),
};
function premio(K, n) {
  K.tono(0, { f: 140, f2: 46, tf: 0.12, vol: 0.7, d: 0.3 });
  const escala = [440, 587.33, 739.99, 880, 1174.66, 1479.98].slice(0, 2 + n);
  escala.forEach((f, i) => nota(K, 0.04 + i * 0.085, f, 0.34, i === escala.length - 1 ? 0.3 + n * 0.32 : 0.2));
  if (n >= 3) for (const f of [146.83, 220, 293.66, 440]) nota(K, 0.04 + escala.length * 0.085, f, 0.16, n * 0.4, METAL, 'sine', 0.02);
  if (n >= 2) K.ruido(0.1, { tipo: 'bandpass', f: 3000, f2: 9000, tf: 0.4 + n * 0.15, q: 1.8, vol: 0.05 * n, a: 0.15, d: 0.3 + n * 0.25 });
  for (let i = 0; i < n * 5; i++) K.tono(0.25 + K.azar() * n * 0.35, { f: 2300 + K.azar() * 3600, vol: 0.05 + K.azar() * 0.06, d: 0.12 + K.azar() * 0.2 });
}

// ---------- Bucles (se escriben muestra por muestra: como todo entra justo en la vuelta, no hay corte) ----------
// Ruido pasabajos de un polo con dos vueltas de arranque, para que el final coincida con el principio.
function ruidoSuave(n, a) {
  const o = new Float32Array(n);
  let y = 0;
  for (let v = 0; v < 2; v++) for (let i = 0; i < n; i++) { y += a * (ruidoBase[i] - y); o[i] = y; }
  return o;
}
const TAU = Math.PI * 2;
export const BUCLES = {
  // cofre cerrado cerca: tres notas con un temblor de una vez por vuelta y campanitas que se pierden
  zumbidoCofre: { dur: 2, pico: 0.6, hacer(t, i, d) {
    const lat = 0.68 + 0.32 * Math.sin(TAU * 0.5 * t);
    const camp = [[0.2, 2349.5], [0.75, 2960], [1.35, 3520]].reduce((s, [t0, f]) => { const x = (t - t0 + 2) % 2; return s + Math.sin(TAU * f * x) * Math.exp(-x * 7) * 0.22; }, 0);
    return (Math.sin(TAU * 293.5 * t) * 0.5 + Math.sin(TAU * 440 * t) * 0.4 + Math.sin(TAU * 659.5 * t) * 0.3 + Math.sin(TAU * 880.5 * t) * 0.12) * lat * 0.5 + camp;
  } },
  // bus volador: motor grave y las palas de las hélices cortando el aire
  motorBus: { dur: 2, pico: 0.7, hacer(t, i, d) {
    const pala = Math.max(0, Math.sin(TAU * 11 * t)) ** 2;
    return d.grave[i] * (0.8 + pala * 3.2) + (Math.sin(TAU * 55 * t) * 0.5 + Math.sin(TAU * 110.5 * t) * 0.32 + Math.sin(TAU * 165 * t) * 0.2 + Math.sin(TAU * 221 * t) * 0.12) * (0.55 + 0.45 * pala) * 0.5;
  } },
  // vela del paracaídas flameando
  vela: { dur: 2, pico: 0.5, hacer(t, i, d) { return d.medio[i] * (0.45 + 0.55 * Math.max(0, Math.sin(TAU * 4.5 * t + Math.sin(TAU * t) * 1.5)) ** 3); } },
};

// ---------- Cálculo ----------
const listos = new Map(); // nombre → [AudioBuffer]
export const variantes = (nombre) => listos.get(nombre) || [];

function normalizar(d, pico, corte = true) {
  let m = 0;
  for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > m) m = v; }
  const g = pico / (m || 1), fin = corte ? Math.floor(FRECUENCIA * 0.008) : 0;
  for (let i = 0; i < d.length; i++) d[i] *= g * (i > d.length - fin ? (d.length - i) / fin : 1);
}
async function rendir(nombre, v) {
  const { dur, pico, hacer } = RECETAS[nombre];
  const c = new OfflineAudioContext(1, Math.ceil(FRECUENCIA * dur), FRECUENCIA);
  hacer(herramientas(c, c.destination, v + 1));
  const b = await c.startRendering();
  normalizar(b.getChannelData(0), pico);
  return b;
}
async function rendirBucle(nombre) {
  const { dur, pico, hacer } = BUCLES[nombre];
  const n = Math.round(FRECUENCIA * dur), b = new AudioBuffer({ length: n, sampleRate: FRECUENCIA, numberOfChannels: 1 });
  const o = b.getChannelData(0), d = { grave: ruidoSuave(n, 0.05), medio: ruidoSuave(n, 0.22) };
  // de a pedazos, para no frenar el menú en una compu lenta
  for (let i = 0; i < n; i++) { o[i] = hacer(i / FRECUENCIA, i, d); if (i % 8000 === 7999) await new Promise((r) => setTimeout(r)); }
  normalizar(o, pico, false);
  return b;
}

let preparando = null;
export function prepararBanco() {
  if (preparando) return preparando;
  if (typeof OfflineAudioContext === 'undefined') return (preparando = Promise.resolve(false));
  // primero los de la interfaz (se usan ya, en el menú); los de la partida después
  const orden = Object.keys(RECETAS).sort((a, b) => b.startsWith('ui') - a.startsWith('ui'));
  preparando = (async () => {
    for (let i = 0; i < orden.length; i += 4) {
      await Promise.all(orden.slice(i, i + 4).map(async (nombre) => {
        const lista = [];
        for (let v = 0; v < RECETAS[nombre].n; v++) lista.push(await rendir(nombre, v));
        listos.set(nombre, lista);
      }));
      await new Promise((r) => setTimeout(r)); // que el menú siga respondiendo mientras tanto
    }
    for (const nombre of Object.keys(BUCLES)) { listos.set(nombre, [await rendirBucle(nombre)]); }
    return true;
  })().catch((e) => { console.warn('No se pudieron preparar los sonidos', e); return false; });
  return preparando;
}
