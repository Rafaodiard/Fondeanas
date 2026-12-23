// Las posiciones de los jugadores (y los tiros) en binario. Es lo que más se manda en una partida: en JSON cada posición
// ocupaba unos 90 bytes y con 50 jugadores salían 4 GB por hora; así son unos 15. Lo comparten el servidor (server.js arma
// los mensajes con reparto.js), el cliente (main.js los lee) y las pruebas. Sin Three.js.
//
// Un mensaje: [1][cuántos estados][estados…][tiros…]. Números de varios bytes de menor a mayor. `id` va en 1 a 4 bytes (varint).
// Estado: id · reloj del que lo mandó (ms, 2 bytes: da la vuelta cada 65 s) · posición y giro (8 bytes: x y z al centímetro,
//   giro en 4096 partes) · marcas · qué tiene en la mano · mirada arriba/abajo · qué hace (k) · y, si las marcas lo dicen:
//   baile (1), recarga (1) y parámetros de la caída (4).
// Tiro: id · arma (+ 128 si viaja) · desde (8 bytes) · hasta (8) · velocidad (6 bytes, solo si viaja).
import { WEAPONS, CONSUMABLES, RARITIES } from './items.js';
import { SKINS } from './skins.js';

const TIPO = 1;
const S = ['falling', 'glider', 'ground', 'auto'];
const F = { S: 3, APUNTA: 4, X: 8, BAILE: 16, RECARGA: 32, K: 64, MANO: 128 };
const BAILES = SKINS.filter((s) => s.tipo === 'baile').map((s) => s.id);
const ARMAS = Object.keys(WEAPONS);
// lo que se puede tener en la mano → un byte
const MANO = [[null], ['pico'], ...ARMAS.flatMap((w) => RARITIES.map((r) => [w, r.color])), ...Object.entries(CONSUMABLES).map(([c, d]) => [c, d.color])];
const NUM_MANO = new Map(MANO.map((h, i) => [h.join(), i]));
const LARGO_MAX = 32;

const medio = (v, lim) => Math.max(0, Math.min(lim, v));
const VUELTA = 4096 / (Math.PI * 2);

function ponerId(b, o, id) { while (id > 127) { b[o++] = (id & 127) | 128; id = Math.floor(id / 128); } b[o++] = id; return o; }
// x, z: 18 bits (±1310 m); y: 16 bits (-300 a 355 m); giro: 12 bits
function ponerPunto(b, o, p, giro = 0) {
  const x = medio(Math.round(p[0] * 100) + 131072, 262143), z = medio(Math.round(p[2] * 100) + 131072, 262143), y = medio(Math.round(p[1] * 100) + 30000, 65535);
  const r = Math.round(giro * VUELTA) & 4095;
  const a = (x | ((z & 16383) << 18)) >>> 0, c = ((z >>> 14) | (y << 4) | (r << 20)) >>> 0;
  b[o] = a; b[o + 1] = a >>> 8; b[o + 2] = a >>> 16; b[o + 3] = a >>> 24;
  b[o + 4] = c; b[o + 5] = c >>> 8; b[o + 6] = c >>> 16; b[o + 7] = c >>> 24;
  return o + 8;
}

/** Un estado ({ id, c, p, r, s, a, h, b, rl, x, i, k }) → sus bytes. */
export function escribirEstado(m) {
  const b = new Uint8Array(LARGO_MAX);
  let o = ponerId(b, 0, m.id);
  const c = Math.round(m.c || 0) % 65536;
  b[o++] = c; b[o++] = c >>> 8;
  o = ponerPunto(b, o, m.p, m.r);
  const x = m.x?.some((v) => v) ? m.x : null, baile = m.b ? BAILES.indexOf(m.b) : -1, mano = m.h ? NUM_MANO.get(m.h.join()) ?? 1 : -1;
  const s = S.indexOf(m.s);
  b[o++] = (s < 0 ? 2 : s) | (m.a ? F.APUNTA : 0) | (x ? F.X : 0) | (baile >= 0 ? F.BAILE : 0) | (m.rl ? F.RECARGA : 0) | (m.k !== undefined ? F.K : 0) | (mano >= 0 ? F.MANO : 0);
  if (mano >= 0) b[o++] = mano;
  b[o++] = Math.round((m.i || 0) / 1.6); // ±160 → un byte con signo
  if (m.k !== undefined) b[o++] = m.k;
  if (baile >= 0) b[o++] = baile;
  if (m.rl) b[o++] = Math.max(1, Math.min(255, Math.round(m.rl * 30)));
  if (x) for (let j = 0; j < 4; j++) b[o++] = x[j] || 0;
  return b.subarray(0, o);
}

/** Un tiro ({ id, w, from, to, v? }) → sus bytes. */
export function escribirTiro(m) {
  const b = new Uint8Array(LARGO_MAX);
  let o = ponerId(b, 0, m.id);
  b[o++] = ARMAS.indexOf(m.w) | (m.v ? 128 : 0);
  o = ponerPunto(b, o, m.from); o = ponerPunto(b, o, m.to);
  if (m.v) for (const c of m.v) { const n = Math.max(-32768, Math.min(32767, Math.round(c * 50))); b[o++] = n; b[o++] = n >> 8; }
  return b.subarray(0, o);
}

/** Junta los bytes de varios estados y tiros en un mensaje. */
export function juntar(estados, tiros = []) {
  let n = 2;
  for (const e of estados) n += e.length;
  for (const e of tiros) n += e.length;
  const b = new Uint8Array(n);
  b[0] = TIPO; b[1] = estados.length;
  let o = 2;
  for (const e of estados) { b.set(e, o); o += e.length; }
  for (const e of tiros) { b.set(e, o); o += e.length; }
  return b;
}
export const ESTADOS_POR_MENSAJE = 255;

/**
 * Lector de los mensajes binarios de una conexión (se acuerda del reloj de cada jugador para deshacer la vuelta de los
 * 65 s). lector(datos) → [{ t: 'S', l: [estados] }, { t: 'shot', … }…], igual que si hubieran llegado en JSON.
 */
export function crearLector() {
  const relojes = new Map(); // id → último reloj completo
  return (datos) => {
    const b = datos instanceof ArrayBuffer ? new Uint8Array(datos) : datos;
    if (b[0] !== TIPO) return [];
    const ahora = performance.now();
    let o = 2;
    const id = () => { let v = 0, m = 1, c; do { c = b[o++]; v += (c & 127) * m; m *= 128; } while (c & 128); return v; };
    const signo = () => (b[o++] << 24) >> 24;
    let giro = 0;
    const punto = () => {
      const a = (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0, c = (b[o + 4] | (b[o + 5] << 8) | (b[o + 6] << 16) | (b[o + 7] << 24)) >>> 0;
      o += 8;
      giro = (c >>> 20) / VUELTA;
      return [((a & 262143) - 131072) / 100, (((c >>> 4) & 65535) - 30000) / 100, (((a >>> 18) | ((c & 15) << 14)) - 131072) / 100];
    };
    const l = [];
    for (let n = b[1]; n > 0; n--) {
      const m = { id: id() }, c = b[o] | (b[o + 1] << 8);
      o += 2;
      // la vuelta que queda más cerca de lo que tendría que marcar su reloj ahora
      const antes = relojes.get(m.id), espero = antes ? Math.round(antes.c + ahora - antes.t) : c + 65536;
      m.c = espero + ((((c - espero) % 65536) + 98304) % 65536) - 32768;
      relojes.set(m.id, { c: m.c, t: ahora });
      m.p = punto(); m.r = giro;
      const f = b[o++];
      m.s = S[f & F.S];
      if (f & F.APUNTA) m.a = true;
      if (f & F.MANO) m.h = MANO[b[o++]] || ['pico'];
      const i = signo(); if (i) m.i = i * 1.6;
      if (f & F.K) m.k = b[o++];
      if (f & F.BAILE) m.b = BAILES[b[o++]];
      if (f & F.RECARGA) m.rl = b[o++] / 30;
      if (f & F.X) m.x = [signo(), signo(), signo(), signo()];
      l.push(m);
    }
    const out = [{ t: 'S', l }];
    while (o < b.length) {
      const m = { t: 'shot', id: id() }, w = b[o++];
      m.w = ARMAS[w & 127]; m.from = punto(); m.to = punto();
      if (w & 128) { m.v = [0, 2, 4].map((k) => ((b[o + k] | (b[o + k + 1] << 8)) << 16 >> 16) / 50); o += 6; }
      out.push(m);
    }
    return out;
  };
}
