// Motor de sonido. Los efectos salen del banco de sonidos.js (sintetizados una vez, sin archivos) y se tocan acá con
// posición en el mundo, distancia y prioridad.
//
//   Canales (una ganancia por opción del panel): efectos, ambiente, musica e interfaz → volumen general → compresor → parlantes
//   tocar(nombre, { pos, vol, vel, demora, dist, prio, canal, grupo, max, sordo })  → voz con parar(), o null
//   oyente({ camara, oido, max })   una vez por cuadro: desde dónde se escucha y cuántas voces a la vez
//   sfx.*                           lo que usa el resto del juego (nombres por evento)
//   ecoLugar({ cuarto, calle, campo }) cuánto eco de cada lugar hay donde está el jugador (0 a 1)
//   sfx.callar()                    apaga los sonidos continuos (viento, motores, vela…) al morir, terminar o volver a la sala
//
// Con pos ({x,y,z}) el sonido se corre a la izquierda o a la derecha según la cámara, baja con la distancia y pierde
// agudos (más todavía si viene de atrás o hay una pared en el medio: sordo).
import { prepararBanco, variantes, RECETAS } from './sonidos.js';
import { WEAPONS, CARTUCHO_ANTES, CARTUCHO_DESPUES } from './items.js';

let ctx = null;
let maestro = null;               // volumen general
const canales = {};               // nombre → GainNode de la opción
const agache = {};                // nombre → GainNode que baja un momento (explosión, victoria)
const NIVEL = { efectos: 0.85, ambiente: 0.5, musica: 0.5, interfaz: 0.5, bailes: 0.6 };
const vols = { general: 1, efectos: 1, ambiente: 1, musica: 1, interfaz: 1, bailes: 1 };

const limitar = (v) => Math.max(0, Math.min(1, Number(v) || 0));
/** Volumen general de 0 a 1 (opción del panel de configuración). */
export function setVolumen(v) {
  vols.general = limitar(v);
  if (maestro) maestro.gain.setTargetAtTime(vols.general, ctx.currentTime, 0.02);
}
/** Volumen de un canal ('efectos', 'ambiente', 'musica', 'interfaz') de 0 a 1. */
export function setCanal(nombre, v) {
  if (!(nombre in NIVEL)) return;
  vols[nombre] = limitar(v);
  if (canales[nombre]) canales[nombre].gain.setTargetAtTime(NIVEL[nombre] * vols[nombre], ctx.currentTime, 0.02);
}

// El navegador no deja sonar nada hasta el primer clic o tecla: antes de eso no se crea el contexto.
const huboGesto = () => navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
function ac() {
  if (!ctx) {
    if (!huboGesto()) return null;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    } catch { return null; }
    maestro = ctx.createGain(); maestro.gain.value = vols.general;
    // compresor de salida: muchos tiros juntos no saturan. 0,6 compensa lo que Chrome le sube solo.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 20; comp.knee.value = 6; comp.attack.value = 0.003; comp.release.value = 0.18;
    const salida = ctx.createGain(); salida.gain.value = 0.6;
    maestro.connect(comp); comp.connect(salida); salida.connect(ctx.destination);
    for (const n of Object.keys(NIVEL)) {
      canales[n] = ctx.createGain(); canales[n].gain.value = NIVEL[n] * vols[n];
      agache[n] = ctx.createGain();
      canales[n].connect(agache[n]); agache[n].connect(maestro);
    }
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  return ctx;
}
if (typeof document !== 'undefined') {
  prepararBanco();
  // con la pestaña tapada el juego está quieto: el sonido también
  document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
  // primer gesto: prende el sonido y avisa (la música del menú espera esto)
  const primero = () => { if (!ac()) return; for (const e of ['pointerdown', 'keydown']) document.removeEventListener(e, primero, true); for (const f of alPrender) f(); alPrender.length = 0; };
  for (const e of ['pointerdown', 'keydown']) document.addEventListener(e, primero, true);
}
const alPrender = [];
/** Llama a fn cuando el sonido ya se puede usar (enseguida, si ya hubo un clic o una tecla). */
export function cuandoSuene(fn) { if (ctx) fn(); else alPrender.push(fn); }

/** El contexto y la salida para la música de los bailes (musica.js), que tiene su propio volumen. */
export function salidaAudio() {
  const c = ac();
  return c ? { ctx: c, master: canales.bailes } : null;
}
/** El contexto y el canal de la música de fondo (musicaFondo.js). */
export function salidaMusica() {
  const c = ac();
  return c ? { ctx: c, salida: canales.musica } : null;
}

// Baja un canal un momento y lo devuelve (para que se escuche lo importante).
function agachar(nombres, nivel, vuelve) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const n of nombres) {
    const g = agache[n].gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(nivel, t, 0.02); g.setTargetAtTime(1, t + 0.08, vuelve);
  }
}

// ---------- Eco del lugar ----------
// Tres ecos: el de un cuarto (corto y brillante), el de una calle entre edificios (rebotes sueltos) y el del campo
// abierto (llega tarde y opaco). Los sonidos fuertes mandan una copia y se mezclan según dónde está el jugador. Cada eco es una
// convolución corta en mono; en las calidades más bajas se apaga (setEco).
const ECOS = {
  cuarto: { dur: 0.42, cae: 11, opaco: 0.45, golpes: [[0.007, 0.9], [0.013, 0.7], [0.021, 0.6], [0.034, 0.4]], nivel: 0.9 },
  calle: { dur: 1.1, cae: 5, opaco: 0.25, golpes: [[0.045, 0.7], [0.09, 0.9], [0.17, 0.6], [0.29, 0.4], [0.46, 0.22]], nivel: 0.6 },
  campo: { dur: 1.9, cae: 3, opaco: 0.09, golpes: [[0.2, 0.5], [0.38, 0.7], [0.61, 0.4]], nivel: 0.42 },
};
// cuánto se manda de cada tipo de sonido; los pasos solo resuenan adentro
const AL_ECO = { tiro: 0.8, franco: 1, explosion: 0.9, obra: 0.35, pico: 0.35, cofre: 0.25, auto: 0.25, paso: 0.4 };
let eco = null, conEco = true;
const lugarEco = { cuarto: 0, calle: 0, campo: 0 };
function armarEco(c) {
  eco = { fuerte: c.createGain(), pasos: c.createGain(), lados: {} };
  for (const [n, E] of Object.entries(ECOS)) {
    const largo = Math.floor(c.sampleRate * E.dur), b = c.createBuffer(1, largo, c.sampleRate), d = b.getChannelData(0);
    let y = 0;
    for (let i = 0; i < largo; i++) { // cola de ruido cada vez más opaca, más los primeros rebotes
      const t = i / c.sampleRate;
      y += E.opaco * (Math.random() * 2 - 1 - y);
      d[i] = y * Math.exp(-E.cae * t) * Math.min(1, t / (E.golpes[0][0] * 1.5));
    }
    for (const [t, v] of E.golpes) for (let i = 0, k = Math.floor(t * c.sampleRate); i < 90 && k + i < largo; i++) d[k + i] += v * E.opaco * 1.6 * (Math.random() * 2 - 1) * (1 - i / 90);
    const cv = c.createConvolver();
    cv.channelCount = 1; cv.channelCountMode = 'explicit'; cv.buffer = b;
    const g = c.createGain(); g.gain.value = lugarEco[n] * E.nivel;
    eco.fuerte.connect(g);
    if (n === 'cuarto') eco.pasos.connect(g);
    g.connect(cv); cv.connect(canales.efectos);
    eco.lados[n] = g;
  }
}
/** Prende o apaga el eco (según la calidad: calidad.js). */
export function setEco(si) { conEco = !!si; }
export function ecoLugar(l) {
  for (const n of Object.keys(ECOS)) {
    const v = Math.max(0, Math.min(1, l[n] || 0));
    if (Math.abs(v - lugarEco[n]) < 0.04 && (v > 0 || lugarEco[n] === 0)) continue;
    lugarEco[n] = v;
    if (eco) eco.lados[n].gain.setTargetAtTime(v * ECOS[n].nivel, ctx.currentTime, 0.12);
  }
}

// ---------- Oyente ----------
const oido = { x: 0, y: 0, z: 0, cx: 0, cy: 0, cz: 0, dx: 1, dz: 0, fx: 0, fz: -1, max: 24 };
export function oyente({ camara, donde, max }) {
  const e = camara.matrixWorld.elements;
  oido.dx = e[0]; oido.dz = e[2]; oido.fx = -e[8]; oido.fz = -e[10];
  oido.cx = camara.position.x; oido.cy = camara.position.y; oido.cz = camara.position.z;
  const p = donde || camara.position;
  oido.x = p.x; oido.y = p.y; oido.z = p.z;
  if (max) oido.max = max;
}
export const distanciaOido = (p) => Math.hypot(p.x - oido.x, p.y - oido.y, p.z - oido.z);

// Cómo se pierde cada tipo de sonido: ref = metros a los que baja a la mitad, max = hasta dónde se oye, k = agudos
const DIST = {
  tiro: { ref: 14, max: 350, k: 90 }, franco: { ref: 20, max: 500, k: 110 }, explosion: { ref: 20, max: 400, k: 110 },
  paso: { ref: 5, max: 32, k: 28 }, obra: { ref: 8, max: 70, k: 40 }, pico: { ref: 6, max: 45, k: 35 }, cofre: { ref: 4, max: 30, k: 30 },
  zumbido: { ref: 3, max: 14, k: 20 }, auto: { ref: 9, max: 80, k: 45 }, bus: { ref: 45, max: 420, k: 160 }, ambiente: { ref: 22, max: 90, k: 60 },
};
// Dónde cae un sonido para el oyente: { vol, pan, corte } o null si no se llega a oír
function ubicar(pos, tipo, sordo) {
  const D = DIST[tipo] || DIST.obra;
  const d = distanciaOido(pos);
  if (d >= D.max) return null;
  let vol = 1 / (1 + (d / D.ref) ** 1.5) * Math.min(1, (D.max - d) / (D.max * 0.15));
  let corte = Math.max(350, 18000 * Math.exp(-d / D.k));
  const rx = pos.x - oido.cx, rz = pos.z - oido.cz, l = Math.hypot(rx, rz) || 1;
  const cerca = Math.min(1, d / 2.5); // pegado al jugador no se corre para ningún lado
  const pan = 0.85 * cerca * (rx * oido.dx + rz * oido.dz) / l;
  if (d > 3 && (rx * oido.fx + rz * oido.fz) / l < -0.2) { corte *= 0.6; vol *= 0.8; }
  if (pos.y - oido.y < -2.5 && d > 3) corte *= 0.55; // en el piso de abajo se oye apagado
  if (sordo) { corte = Math.min(corte, 900); vol *= 0.5; }
  return { vol, pan, corte, d };
}

// ---------- Voces ----------
const voces = [];                 // las que suenan: { src, g, fin, peso, grupo, nombre }
const ultima = new Map();         // nombre → { t, v }: para no repetir la variante ni apilar el mismo sonido
function limpiar(t) { for (let i = voces.length - 1; i >= 0; i--) if (voces[i].fin <= t) voces.splice(i, 1); }
function cortar(v, seg = 0.015) {
  const i = voces.indexOf(v);
  if (i >= 0) voces.splice(i, 1);
  const t = ctx.currentTime;
  try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, seg / 3); v.src.stop(t + seg + 0.03); } catch { /* ya terminó */ }
}

/**
 * Toca un sonido del banco. dist: tipo de DIST; prio: 0 a 10 (al llenarse las voces se corta la que menos importa);
 * grupo y max: cuántas de ese grupo a la vez; vel: velocidad (tono); demora: segundos.
 */
export function tocar(nombre, { pos = null, vol = 1, vel = 1, demora = 0, dist = 'obra', prio = 5, canal = 'efectos', grupo = nombre, max = 4, sordo = false, junto = 0.03, varia = 0.04, eco: alEco = pos ? dist : null } = {}) {
  const c = ac(); if (!c) return null;
  const lista = variantes(nombre);
  if (!lista.length) return null;
  const t = c.currentTime;
  const u = ultima.get(nombre) || { t: -1, v: -1 };
  if (demora === 0 && t - u.t < junto) return null;
  let lugar = null;
  if (pos) { lugar = ubicar(pos, dist, sordo); if (!lugar) return null; vol *= lugar.vol; }
  if (vol < 0.004) return null;
  limpiar(t);
  const peso = prio + Math.min(1, vol);
  let delGrupo = 0, peor = null, peorG = null;
  for (const v of voces) {
    if (v.grupo === grupo) { delGrupo++; if (!peorG || v.peso < peorG.peso) peorG = v; }
    if (!peor || v.peso < peor.peso) peor = v;
  }
  if (delGrupo >= max) { if (peorG.peso > peso) return null; cortar(peorG); }
  else if (voces.length >= oido.max) { if (peor.peso > peso) return null; cortar(peor); }
  let v = Math.floor(Math.random() * lista.length);
  if (lista.length > 1 && v === u.v) v = (v + 1) % lista.length;
  ultima.set(nombre, { t: demora === 0 ? t : u.t, v });

  const src = c.createBufferSource();
  src.buffer = lista[v];
  src.playbackRate.value = vel * (1 + (Math.random() * 2 - 1) * varia);
  const g = c.createGain(); g.gain.value = vol * (0.88 + Math.random() * 0.24 * (varia ? 1 : 0.5));
  let n = src;
  if (lugar && lugar.corte < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lugar.corte; f.Q.value = 0.3; n.connect(f); n = f; }
  n.connect(g); n = g;
  // la copia que va al eco: de lejos se oye más el lugar que el sonido directo
  if (conEco && canal === 'efectos' && AL_ECO[alEco]) {
    if (!eco) armarEco(c);
    const e = c.createGain(); e.gain.value = AL_ECO[alEco] * (lugar ? 1 + Math.min(1, lugar.d / 90) : 1);
    g.connect(e); e.connect(alEco === 'paso' ? eco.pasos : eco.fuerte);
  }
  if (lugar && Math.abs(lugar.pan) > 0.03 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, lugar.pan)); n.connect(p); n = p; }
  n.connect(canales[canal]);
  src.start(t + demora);
  const voz = { src, g, nombre, grupo, peso, fin: t + demora + lista[v].duration / src.playbackRate.value, parar: (seg) => cortar(voz, seg) };
  voces.push(voz);
  src.onended = () => { const i = voces.indexOf(voz); if (i >= 0) voces.splice(i, 1); };
  return voz;
}

// ---------- Sonidos continuos ----------
// Se crean al usarlos y se frenan solos un segundo después de quedar en cero.
const bucles = new Map();
let ruidoLargo = null;
function fuenteRuido(c) {
  if (!ruidoLargo) {
    ruidoLargo = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = ruidoLargo.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource(); s.buffer = ruidoLargo; s.loop = true;
  return s;
}
// def: { ruido: [tipo, q] } o { muestra: nombre del banco }; nivel 0 a 1; f = corte del filtro; vel, pan opcionales
function continuo(id, nivel, { canal = 'efectos', vol = 1, ruido = null, muestra = null, f = 18000, vel = 1, pan = 0, suave = 0.12 }) {
  let B = bucles.get(id);
  nivel = Math.max(0, Math.min(1, nivel || 0));
  if (!B) {
    if (nivel <= 0.003) return;
    const c = ac(); if (!c) return;
    const src = muestra ? c.createBufferSource() : fuenteRuido(c);
    if (muestra) { const b = variantes(muestra)[0]; if (!b) return; src.buffer = b; src.loop = true; }
    const fi = c.createBiquadFilter(); fi.type = ruido ? ruido[0] : 'lowpass'; fi.Q.value = ruido ? ruido[1] : 0.3; fi.frequency.value = f;
    const g = c.createGain(); g.gain.value = 0;
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    src.connect(fi); fi.connect(g);
    if (p) { g.connect(p); p.connect(canales[canal]); } else g.connect(canales[canal]);
    src.start(0, Math.random());
    B = { src, fi, g, p, nivel: -1, f, vel: 1, pan: 0, cero: 0 };
    bucles.set(id, B);
  }
  const t = ctx.currentTime;
  if (nivel <= 0.003) {
    if (B.nivel !== 0) {
      B.nivel = 0; B.cero = performance.now(); B.g.gain.setTargetAtTime(0, t, suave);
      setTimeout(() => { if (B.nivel === 0 && performance.now() - B.cero > 1900 && bucles.get(id) === B) { B.src.stop(); B.g.disconnect(); bucles.delete(id); } }, 2000);
    }
    return;
  }
  if (Math.abs(nivel - B.nivel) > 0.01) { B.nivel = nivel; B.g.gain.setTargetAtTime(nivel * vol, t, suave); }
  if (Math.abs(f - B.f) > B.f * 0.03) { B.f = f; B.fi.frequency.setTargetAtTime(f, t, suave); }
  if (Math.abs(vel - B.vel) > 0.01) { B.vel = vel; B.src.playbackRate.setTargetAtTime(vel, t, suave); }
  if (B.p && Math.abs(pan - B.pan) > 0.03) { B.pan = pan; B.p.pan.setTargetAtTime(pan, t, 0.05); }
}
// uno que está en un lugar del mundo
function continuoEn(id, nivel, pos, dist, def) {
  const l = nivel > 0 && pos ? ubicar(pos, dist, false) : null;
  continuo(id, l ? nivel * l.vol : 0, { ...def, f: l ? Math.min(def.f || 18000, l.corte) : 18000, pan: l ? l.pan : 0 });
}

// Motor del auto: dos osciladores (ronroneo y armónico) más el ruido del escape, por un pasabajos.
let motorN = null;
function motorNodos() {
  if (motorN) return motorN;
  const c = ac(); if (!c) return null;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 3;
  const g = c.createGain(); g.gain.value = 0;
  const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 38;
  const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 76;
  const g2 = c.createGain(); g2.gain.value = 0.3;
  // el escape: ruido que late con el motor (el oscilador le mueve la ganancia)
  const r = fuenteRuido(c), rf = c.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 500; rf.Q.value = 0.7;
  const rg = c.createGain(); rg.gain.value = 0.25;
  const am = c.createGain(); am.gain.value = 0.35;
  o1.connect(am); am.connect(rg.gain);
  r.connect(rf); rf.connect(rg); rg.connect(f);
  const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
  o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(p); p.connect(canales.efectos);
  o1.start(); o2.start(); r.start();
  motorN = { o1, o2, r, rf, f, g, p, pan: 0, v: -1, rpm: -1, cero: 0 };
  return motorN;
}
function apagarMotor() {
  if (!motorN) return;
  const M = motorN; motorN = null;
  M.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  for (const s of [M.o1, M.o2, M.r]) s.stop(ctx.currentTime + 0.4);
}

// ---------- Recargas por etapas ----------
// Momentos (de 0 a 1 de la recarga) en que la mano hace cada cosa: salen de los cuadros de tools/blender/heroe_recargas.py.
const RECARGA = {
  rifle: [[0.13, 'cargadorSaca'], [0.57, 'cargadorMete'], [0.72, 'cerrojoAtras'], [0.79, 'cerrojoSuelta']],
  pistola: [[0.06, 'cargadorSaca'], [0.61, 'cargadorMete'], [0.77, 'cerrojoAtras'], [0.87, 'cerrojoSuelta']],
  francotirador: [[0.14, 'cargadorSaca'], [0.26, 'cerrojoAtras'], [0.57, 'cartucho'], [0.71, 'cerrojoSuelta'], [0.76, 'cargadorMete']],
  lanzacohetes: [[0.24, 'cargadorSaca'], [0.45, 'cartucho'], [0.6, 'cargadorMete']],
};
RECARGA.subfusil = RECARGA.rafaga = RECARGA.rifle; RECARGA.tactica = RECARGA.escopeta;
RECARGA.revolver = [[0.17, 'cerrojoAtras'], [0.29, 'cargadorSaca'], [0.67, 'cargadorMete'], [0.83, 'cerrojoSuelta']];

// Las que cargan de a un cartucho (items.js) suenan tantas veces como cartuchos entran en lo que dura.
function pasosRecarga(w, dur) {
  const c = WEAPONS[w]?.cartucho;
  if (!c) return RECARGA[w] || RECARGA.rifle;
  const medio = dur - CARTUCHO_ANTES - CARTUCHO_DESPUES, n = Math.max(1, Math.round(medio / (c * 0.9)));
  return [...Array.from({ length: n }, (_, i) => [(CARTUCHO_ANTES + (i + 0.6) * medio / n) / dur, 'cartucho']), [(dur - CARTUCHO_DESPUES * 0.8) / dur, 'bomba']];
}

const MAT = { madera: 'Madera', piedra: 'Piedra', metal: 'Metal' };
const CLASE = { tree: 'Madera', rock: 'Piedra', house: 'Piedra', struct: 'Madera', ...MAT };
const TIRO = { rifle: 0.8, subfusil: 0.62, pistola: 0.75, escopeta: 1, tactica: 0.95, francotirador: 1, lanzacohetes: 0.95, revolver: 0.95, rafaga: 0.75 };
const VAINA = { rifle: ['vaina', 0.42], subfusil: ['vaina', 0.4], pistola: ['vaina', 0.42], rafaga: ['vaina', 0.42], escopeta: ['vainaCartucho', 0.62], tactica: ['vainaCartucho', 0.55] };
let vozCofre = null, tPasoAjeno = 0, tViento = 0;

export const sfx = {
  unlock: () => ac(),
  tocar,
  // --- continuos
  // viento de la caída (0 nada, 1 en picada a fondo), con ráfagas
  viento(v) {
    tViento += 0.016;
    const r = 1 + Math.sin(tViento * 2.1) * 0.12 + Math.sin(tViento * 5.3) * 0.08;
    continuo('viento', v * r, { ruido: ['bandpass', 0.7], vol: 0.6, f: 300 + 1000 * v * r });
    continuo('vientoAgudo', Math.max(0, v - 0.35) * r, { ruido: ['bandpass', 3], vol: 0.35, f: 1500 + 1500 * v });
  },
  vela(v) { continuo('vela', v, { muestra: 'vela', vol: 0.4 }); },
  deslizar(v) { continuo('roce', v, { ruido: ['bandpass', 1.2], vol: 0.45, f: 500 + 900 * v }); },
  // tormenta: k = adentro (0 a 1), cerca = llegando al borde desde la zona segura (0 a 1)
  tormenta(k, cerca = 0) {
    continuo('tormenta', k, { canal: 'ambiente', ruido: ['lowpass', 0.8], vol: 1.5, f: 110 + 150 * k });
    const v = Math.max(k * 0.8, cerca * 0.45);
    continuo('tormentaViento', v, { canal: 'ambiente', ruido: ['bandpass', 0.9], vol: 0.7, f: 380 + 570 * v });
  },
  // ambiente de la zona (sonidoJuego.js): cada uno de 0 a 1
  ambiente({ mar = 0, viento = 0, hojas = 0 }) {
    const t = performance.now() / 1000;
    const ola = 0.55 + 0.45 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
    continuo('mar', mar * ola, { canal: 'ambiente', ruido: ['lowpass', 0.4], vol: 0.5, f: 480 + 500 * ola, suave: 0.5 });
    continuo('brisa', viento * (0.7 + 0.3 * Math.sin(t * 0.41)), { canal: 'ambiente', ruido: ['bandpass', 0.6], vol: 0.4, f: 330 + 160 * Math.sin(t * 0.3), suave: 0.5 });
    continuo('hojas', hojas * (0.6 + 0.4 * Math.sin(t * 0.57)), { canal: 'ambiente', ruido: ['bandpass', 0.5], vol: 0.09, f: 3600, suave: 0.6 });
  },
  zumbidoCofre(pos) { continuoEn('zumbido', pos ? 1 : 0, pos, 'zumbido', { muestra: 'zumbidoCofre', vol: 0.6 }); },
  motorBus(v, pos = null, vel = 1) {
    if (pos) continuoEn('bus', v, pos, 'bus', { muestra: 'motorBus', vol: 0.7, vel });
    else continuo('bus', v, { muestra: 'motorBus', vol: 0.4, vel });
  },
  // pos: el auto de otro (sin pos, el propio)
  motor(v = 0, rpm = 0, pos = null) {
    const l = v > 0 && pos ? ubicar(pos, 'auto', false) : null;
    if (pos) v = l ? v * l.vol : 0;
    if (!(v > 0.003)) {
      if (motorN && motorN.v !== 0) {
        const M = motorN;
        M.v = 0; M.cero = performance.now(); M.g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        setTimeout(() => { if (motorN === M && M.v === 0 && performance.now() - M.cero > 1900) apagarMotor(); }, 2000);
      }
      return;
    }
    const M = motorNodos(); if (!M) return;
    const pan = l ? l.pan : 0;
    if (M.p.pan && Math.abs(pan - M.pan) > 0.03) { M.pan = pan; M.p.pan.setTargetAtTime(pan, ctx.currentTime, 0.08); }
    if (Math.abs(v - M.v) < 0.01 && Math.abs(rpm - M.rpm) < 0.01) return;
    M.v = v; M.rpm = rpm;
    // cuatro marchas: el tono sube dentro de cada una y cae al cambiar
    const m = Math.min(3, Math.floor(rpm * 4)), dentro = Math.min(1, rpm * 4 - m);
    const t = ctx.currentTime, hz = 36 + m * 9 + dentro * (40 + m * 5);
    M.g.gain.setTargetAtTime(v * (0.13 + rpm * 0.1), t, 0.08);
    M.o1.frequency.setTargetAtTime(hz, t, 0.05);
    M.o2.frequency.setTargetAtTime(hz * 2.01, t, 0.05);
    M.f.frequency.setTargetAtTime(Math.min(300 + rpm * 1400, l ? l.corte : 9000), t, 0.08);
    M.rf.frequency.setTargetAtTime(400 + rpm * 900, t, 0.08);
  },
  derrape(v) { continuo('derrape', v, { ruido: ['bandpass', 2.5], vol: 0.4, f: 1100 + 1000 * v }); },
  callar() {
    for (const id of [...bucles.keys()]) continuo(id, 0, {});
    this.motor(0); this.cofreSuelta(); vozCofre = null;
  },

  // --- armas. o: { pos } para los de los demás; sin pos es el propio ({ queda }: qué parte del cargador queda, de 0 a 1)
  shot(w, o = {}) {
    if (typeof o === 'number') o = o > 0 ? { lejos: o } : {};
    const nombre = RECETAS[w] ? w : 'rifle', base = TIRO[nombre] ?? 0.8;
    if (!o.pos) {
      agachar(['ambiente'], 0.6, 0.12);
      tocar(nombre, { vol: base * (o.lejos ? Math.max(0.05, 1 - o.lejos / 250) : 1), prio: 9, grupo: 'mio' + nombre, max: 4, junto: 0.02, eco: nombre === 'francotirador' ? 'franco' : 'tiro' });
      // la vaina que cae al piso, y un tic que sube cuando se está por vaciar el cargador
      const vaina = VAINA[nombre];
      if (vaina) tocar(vaina[0], { vol: 0.2, demora: vaina[1] + Math.random() * 0.12, prio: 1, grupo: 'vaina', max: 3, varia: 0.12 });
      if (o.queda < 0.26 && WEAPONS[nombre]?.mag > 6) tocar('ultimas', { vol: 0.5, vel: 1 + (0.26 - o.queda) * 2.2, prio: 7, max: 2, varia: 0, junto: 0.02 });
      if (nombre === 'escopeta' || nombre === 'tactica') tocar('bomba', { vol: 0.5, demora: nombre === 'tactica' ? 0.18 : 0.24, prio: 7, grupo: 'bombaMia', max: 1 });
      return;
    }
    // de lejos se funde con el tiro lejano (cola y ecos) y llega un poco después
    const d = distanciaOido(o.pos), tipo = nombre === 'francotirador' ? 'franco' : 'tiro';
    const lejos = Math.max(0, Math.min(1, (d - 60) / 70)), demora = d > 30 ? Math.min(0.35, d / 343) : 0;
    const prio = d < 50 ? 8 : 6;
    if (lejos < 1) tocar(nombre, { pos: o.pos, vol: base * (1 - lejos), dist: tipo, prio, demora, grupo: 'tiro' + nombre, max: 4 });
    if (lejos > 0) tocar('tiroLejos', { pos: o.pos, vol: base * lejos * 1.6, dist: tipo, prio, demora, grupo: 'tiroLejos', max: 3, vel: nombre === 'francotirador' || nombre === 'escopeta' || nombre === 'tactica' ? 0.85 : 1.1 });
  },
  tactica(o) { this.shot('tactica', o); },
  balaCerca(pos) { tocar('balaCerca', { pos, vol: 0.9, dist: 'obra', prio: 8, max: 2 }); },
  impacto(clase, pos) { tocar('pico' + (CLASE[clase] || 'Piedra'), { pos, vol: 0.3, vel: 1.35, dist: 'pico', prio: 3, grupo: 'impacto', max: 3 }); },
  vacio() { tocar('vacio', { vol: 0.8, max: 1, junto: 0.18 }); },
  cartucho() { tocar('cartucho', { vol: 0.8 }); },
  sacar(que = 'arma') { tocar(que === 'pico' ? 'sacarPico' : que === 'objeto' ? 'sacarObjeto' : 'sacarArma', { vol: 0.7, grupo: 'sacar', max: 1 }); },
  mira() { tocar('mira', { vol: 0.7, max: 1 }); },
  // agenda la recarga entera; devuelve una función que la corta (cambio de arma, muerte)
  reload(w = 'rifle', dur = 2, o = {}) {
    const vs = pasosRecarga(w, dur).map(([k, n]) => tocar(n, { ...o, dist: 'paso', vol: o.pos ? 0.7 : 0.85, demora: Math.max(0.001, k * dur), prio: o.pos ? 4 : 8, grupo: 'recarga' + (o.quien ?? 'yo'), max: 10, junto: 0 }));
    return () => vs.forEach((v) => v?.parar());
  },
  lanzar(pos) { tocar('lanzar', { pos, vol: 0.8 }); },
  pinGranada(pos) { tocar('pinGranada', { pos, vol: 0.8 }); },
  impulso(pos) { tocar('impulso', { pos, dist: 'explosion', prio: 8 }); },
  suministro(pos) { tocar('suministro', { pos, vol: 0.9, dist: 'bus', prio: 7 }); },

  // --- confirmaciones
  hit(head, escudo = false) {
    if (escudo) tocar('golpeEscudo', { vol: head ? 0.55 : 0.8, prio: 9, max: 3 });
    if (head) tocar('golpeCabeza', { vol: 0.85, prio: 9, max: 3 }); else if (!escudo) tocar('golpeCuerpo', { vol: 0.8, prio: 9, max: 3 });
  },
  shieldHit() { this.hit(false, true); },
  escudoRoto(pos = null) { tocar('escudoRoto', { pos, vol: 0.9, dist: 'tiro', prio: 9, max: 2 }); },
  hurt(escudo = false) { tocar(escudo ? 'meDueleEscudo' : 'meDuele', { vol: 0.9, prio: 9, grupo: 'meDuele', max: 2 }); },
  latido() { tocar('latido', { vol: 0.75, prio: 7, max: 1 }); },
  // racha: cuántas seguidas van; cada una suena un tono más arriba
  elim(racha = 1) { tocar('eliminacion', { vol: 0.9, prio: 10, demora: 0.05, vel: 2 ** (Math.min(racha - 1, 5) * 2 / 12), varia: 0 }); },
  elimLejos(pos) { tocar('eliminacionLejos', { pos, vol: 0.8, dist: 'pico', prio: 6 }); },

  /** El dron que se lleva al eliminado (dura lo que eliminacion.js). */
  dron(pos) { tocar('dron', { pos, vol: 0.8, dist: 'obra', prio: 5, max: 2, varia: 0 }); },

  // --- pico, construir, romper. kind: 'madera' | 'piedra' | 'metal' (o tree, rock, house, struct)
  pickaxe(kind, pos = null) { tocar('pico' + (CLASE[kind] || 'Piedra'), { pos, vol: 0.75, dist: 'pico', prio: pos ? 4 : 8, grupo: pos ? 'picoOtro' : 'pico', max: 3 }); },
  picoCarne(pos = null) { tocar('picoCarne', { pos, vol: 0.8, dist: 'pico', prio: 8 }); },
  whiff(pos = null) { tocar('picoAire', { pos, vol: 0.6, dist: 'paso', prio: pos ? 3 : 6, max: 3 }); },
  critico() { tocar('critico', { vol: 0.75, prio: 8 }); },
  build(mat = 'madera', pos = null) { tocar('poner' + (MAT[mat] || 'Madera'), { pos, vol: 0.7, dist: 'obra', prio: pos ? 5 : 7, grupo: 'poner', max: 3 }); },
  marcarPieza() { tocar('marcarPieza', { vol: 0.7, canal: 'interfaz' }); },
  noEncaja() { tocar('noEncaja', { vol: 0.7, canal: 'interfaz', max: 1, junto: 0.3 }); },
  structBreak(mat = 'madera', pos = null) { tocar('romper' + (CLASE[mat] || 'Madera'), { pos, vol: 0.85, dist: 'obra', prio: 6, grupo: 'romper', max: 3 }); },
  boom(distance = 0, pos = null) {
    if (!pos && distance > 0) pos = { x: oido.x + distance, y: oido.y, z: oido.z };
    const d = pos ? distanciaOido(pos) : 0;
    if (d < 25) agachar(['ambiente', 'musica', 'bailes'], 0.35, 0.35);
    tocar('explosion', { pos, vol: 1, dist: 'explosion', prio: 9, max: 3, demora: d > 40 ? Math.min(0.35, d / 343) : 0 });
  },

  // --- cuerpo. superficie: Pasto, Arena, Nieve, Piedra, Madera, Metal, Agua
  paso(superficie, { pos = null, fuerza = 1, sordo = false } = {}) {
    // un rival cerca: el ambiente y la música se corren para que se escuche por dónde viene
    if (pos && fuerza > 0.8 && ctx && ctx.currentTime - tPasoAjeno > 0.25 && distanciaOido(pos) < 18) { tPasoAjeno = ctx.currentTime; agachar(['ambiente', 'musica'], 0.45, 0.6); }
    tocar('paso' + superficie, { pos, vol: (pos ? 1.5 : 0.42) * fuerza, vel: 1, varia: 0.08, dist: 'paso', prio: pos ? 7 : 3, grupo: pos ? 'pasoOtro' : 'paso', max: pos ? 6 : 3, sordo, eco: 'paso' });
  },
  salto(pos = null) { tocar('salto', { pos, vol: pos ? 0.8 : 0.45, dist: 'paso', prio: 4, max: 3 }); },
  aterrizar(fuerza = 0.5, agua = false, pos = null) { tocar(agua ? 'chapuzon' : 'aterrizar', { pos, vol: Math.min(1, 0.3 + fuerza * 0.6), vel: 1.12 - Math.min(0.3, fuerza * 0.15), dist: 'paso', prio: 6, max: 3 }); },
  deslizarInicio() { tocar('deslizar', { vol: 0.7 }); },
  glider(pos = null) { tocar('velaAbre', { pos, vol: 0.8, dist: 'pico', prio: 6 }); },
  paracaidasCierra() { tocar('velaCierra', { vol: 0.7 }); },

  // --- objetos
  // it: lo que se juntó (items.js); sin nada, el sonido general
  pickup(it = null) {
    const n = it?.kind === 'weapon' ? 'recogerArma' : it?.kind === 'ammo' ? 'recogerBalas' : it?.kind === 'mat' ? 'recoger' + (MAT[it.m] || 'Madera') : 'recogerObjeto';
    tocar(n, { vol: 0.65, grupo: 'recoger', max: 3 });
  },
  tirar() { tocar('tirar', { vol: 0.7 }); },
  cofreForcejeo(dur = 1) { this.cofreSuelta(); vozCofre = tocar('cofreForcejeo', { vol: 0.75, vel: 1 / dur, varia: 0, prio: 7 }); },
  cofreSuelta() { vozCofre?.parar(0.08); vozCofre = null; },
  chest(pos = null) { vozCofre = null; tocar('cofreAbre', { pos, vol: 0.9, dist: 'cofre', prio: 7, max: 2 }); },
  usando(cual) { tocar(cual === 'escudo' ? 'trago' : 'vendaje', { vol: 0.6, max: 1 }); },
  heal() { tocar('curado', { vol: 0.7, prio: 7, max: 1 }); },
  shield() { tocar('conEscudo', { vol: 0.7, prio: 7, max: 1 }); },

  // --- autos
  bocina(distance = 0, pos = null) { tocar('bocina', { pos, vol: 0.55 * (pos ? 1.4 : Math.max(0.05, 1 - distance / 120)), dist: 'auto', prio: 6, max: 2 }); },
  choque(fuerza = 1, distance = 0, pos = null) { tocar('choque', { pos, vol: Math.min(1, 0.25 + fuerza * 0.06) * (pos ? 1 : Math.max(0.05, 1 - distance / 120)), dist: 'auto', prio: 7, max: 2, junto: 0.12 }); },
  /** Puerta de una casa o de una construcción. fuerte: abierta de un empujón, corriendo. */
  puertaCasa(abre, fuerte = false, mat = 'madera', pos = null) {
    tocar(abre ? 'puertaAbre' : 'puertaCierra', { pos, vol: fuerte ? 1 : 0.75, vel: mat === 'metal' ? 1.25 : mat === 'piedra' ? 0.85 : 1, dist: 'cofre', prio: 7, max: 3 });
    if (fuerte) tocar('poner' + (MAT[mat] || 'Madera'), { pos, vol: 0.7, dist: 'obra', prio: 6 });
  },
  trampaPone(pos = null) { tocar('trampaPone', { pos, vol: 0.8, dist: 'obra', prio: 7, max: 2 }); },
  trampaSalta(pos) { tocar('trampaSalta', { pos, vol: 1, dist: 'pico', prio: 8, max: 3 }); },
  trampolin(pos = null) { tocar('trampolin', { pos, vol: 0.95, dist: 'pico', prio: 8, max: 3 }); },
  puerta() { tocar('puertaAuto', { vol: 0.7 }); },
  turbo() { tocar('turbo', { vol: 0.7 }); },

  // --- partida
  bocinaBus() { tocar('bocinaBus', { vol: 0.8, prio: 9 }); },
  cuenta(ya = false) { tocar(ya ? 'cuentaYa' : 'cuenta', { vol: 0.8, canal: 'interfaz', prio: 9, varia: 0 }); },
  victoria() { agachar(['efectos', 'ambiente'], 0.25, 2.5); tocar('victoria', { vol: 1, canal: 'interfaz', prio: 10, varia: 0 }); },
  derrota() { agachar(['efectos', 'ambiente'], 0.35, 1.6); tocar('derrota', { vol: 0.9, canal: 'interfaz', prio: 10, varia: 0 }); },
  // golpe de daño de la tormenta (una vez por segundo)
  tormentaGolpe() { tocar('tormentaGolpe', { vol: 0.75, prio: 8, max: 1 }); },
  trueno(lejos = 0.5) { tocar('trueno', { vol: Math.max(0.3, 1 - lejos * 0.5), vel: 1.05 - lejos * 0.15, canal: 'ambiente', prio: 6, max: 2 }); },
  entrarTormenta() { tocar('velaCierra', { vol: 0.7, vel: 0.6 }); },
  salirTormenta() { tocar('curado', { vol: 0.35, vel: 1.2, varia: 0 }); },
  tormentaAvanza() { tocar('avisoTormenta', { vol: 0.8, canal: 'interfaz', prio: 9, varia: 0 }); },
  // --- ambiente suelto
  bicho(cual, pos) { tocar(cual, { pos, vol: 0.5, canal: 'ambiente', dist: 'ambiente', prio: 1, max: 2, varia: 0.1 }); },

  // --- interfaz y mapa
  abre() { ui('uiAbre', 0.6); },
  cierra() { ui('uiCierra', 0.55); },
  click() { ui('uiClic', 0.7); },
  pasar() { ui('uiPasar', 0.6, 0.04); },
  volver() { ui('uiVolver', 0.7); },
  error() { ui('uiError', 0.8); },
  equipar() { ui('uiEquipar', 0.8); },
  compra() { ui('uiCompra', 0.9); },
  jugar() { ui('uiJugar', 0.9); },
  tic() { ui('uiTic', 0.7, 0.025); },
  moneda() { ui('uiMoneda', 0.8); },
  desafio() { ui('premio2', 0.75); },
  premio(rareza = 1) { ui('premio' + Math.max(1, Math.min(4, rareza)), 1); },
  entraJugador() { ui('entraJugador', 0.8); },
  saleJugador() { ui('saleJugador', 0.7); },
  mensaje() { ui('mensaje', 0.7); },
  marca() { ui('entraJugador', 0.75, 0.03, 1.5); },
  quitarMarca() { ui('uiVolver', 0.7); },
  // tienda pirata: encontraste el acceso / lo reclamaste (lluvia de monedas)
  pirata() { ui('premio4', 1); for (let i = 0; i < 6; i++) tocar('uiMoneda', { vol: 0.3, demora: 0.9 + i * 0.14, vel: 0.8 + Math.random() * 0.6, canal: 'interfaz', max: 8, junto: 0 }); tocar('explosion', { vol: 0.35, vel: 0.9 }); },
  pirataReclamar() { ui('uiCompra', 0.9); for (let i = 0; i < 14; i++) tocar('uiMoneda', { vol: 0.35, demora: 0.05 + i * 0.07, vel: 0.8 + Math.random() * 0.7, canal: 'interfaz', max: 14, junto: 0 }); },
};
function ui(nombre, vol, junto = 0.03, vel = 1) { tocar(nombre, { vol, vel, canal: 'interfaz', prio: 8, max: 2, junto, varia: 0 }); }

/** Para pruebas: qué está sonando. */
export const estadoAudio = () => ({ hay: !!ctx, voces: voces.map((v) => v.nombre), bucles: [...bucles.entries()].filter(([, b]) => b.nivel > 0).map(([k]) => k), motor: motorN ? motorN.v : 0, motorPan: motorN ? motorN.pan : 0, eco: { ...lugarEco } });
