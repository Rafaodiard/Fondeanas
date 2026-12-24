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
import { rendir } from './sintetizador.js';
export { frecuencia } from './sintetizador.js';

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

/** Segundos que dura una vuelta del tema. */
export const vuelta = (id) => TEMAS[id].compases * 4 * 60 / TEMAS[id].bpm;

/** Calcula una capa de un tema (ver sintetizador.js). */
export const rendirCapa = (id, nombre) => rendir(TEMAS[id], nombre, id);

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
