// Cómo se siente disparar (solo el jugador propio): dispersión que crece con cada tiro y baja al parar, primer tiro
// perfecto, patada de la cámara que vuelve sola, dibujo fijo de los perdigones, demora al cambiar de arma y clics que no
// se pierden. Los números de cada arma están en items.js (spread, aimSpread, flor, retro, saca). main.js lo usa en cada
// cuadro y al tirar; la mira se abre con la misma dispersión que tienen las balas.
import * as THREE from 'three';
import { WEAPONS } from './items.js';

// Perdigones: uno en el medio y dos anillos, siempre iguales (radio de 0 a 1, ángulo). La escopeta no depende de la suerte.
export const PATRON = [[0, 0], ...[0, 1, 2].map((k) => [0.42, k * 2.0944 + 0.52]), ...[0, 1, 2, 3, 4, 5].map((k) => [0.95, k * 1.0472])];
const ESPERA_FLOR = 0.09;   // s sin tirar hasta que la dispersión empieza a bajar
const VUELVE = 0.62;        // cuánto de la patada vuelve sola
const T_VUELVE = 7.5;       // qué tan rápido (1/s)
const CLIC = 0.14;          // s que se recuerda un clic hecho mientras el arma no podía tirar

export function crearPunteria({ me }) {
  let flor = 0, arma = '', tUltimo = -9, patada = 0, clicHasta = -9;
  const listo = new Map();  // arma -> cuándo puede volver a tirar (cambiar de arma no salta la cadencia)
  let sacaHasta = 0;
  let raf = null;           // ráfaga en curso: { w, faltan, prox }

  /** Dispersión de ahora (rad). El primer tiro apuntando quieto va justo a la mira. */
  function dispersion(def) {
    const v = Math.hypot(me.vel.x, me.vel.z), apunta = me.aiming;
    if (def.pellets > 1) return (apunta ? def.aimSpread : def.spread) * (me.agachado ? 0.9 : 1);
    if (apunta && me.onGround && v < 0.6 && flor < 1e-4) return 0;
    const mueve = v > 1 ? (apunta ? 1.35 : v > 8 ? 1.7 : 1.35) : 1;
    return ((apunta ? def.aimSpread : def.spread) + flor) * (me.onGround ? 1 : 2) * mueve * (me.agachado && me.onGround ? 0.75 : 1);
  }

  /** Cambió a un arma: demora hasta poder tirar. Devuelve cuánto (s). */
  function sacar(w, t) {
    flor = 0; patada = 0; clicHasta = -9; raf = null;
    sacaHasta = w ? t + WEAPONS[w].saca : 0;
    return w ? WEAPONS[w].saca : 0;
  }
  const clic = (t) => { clicHasta = t + CLIC; };
  const olvidarClic = () => { clicHasta = -9; };
  const hayClic = (t) => t <= clicHasta;
  const puede = (w, t) => t >= sacaHasta && t >= (listo.get(w) || 0);

  /** Un tiro: suma dispersión y patea. La cadencia no depende de los FPS: lo que se pasó de un cuadro se descuenta del
   *  tiro siguiente. */
  function tiro(w, t, sigue = false) {
    const def = WEAPONS[w], antes = listo.get(w) || 0;
    if (!sigue) listo.set(w, (t - antes < 0.05 && def.auto ? antes : t) + def.cooldown);
    if (def.rafaga) {
      if (!sigue) raf = { w, faltan: def.rafaga[0] - 1, prox: t + def.rafaga[1] };
      else if (raf) { raf.faltan--; raf.prox += def.rafaga[1]; }
    }
    clicHasta = -9;
    arma = w; tUltimo = t;
    flor = Math.min(def.flor[1], flor + def.flor[0]);
    const k = me.aiming ? 0.85 : 1, sube = def.retro[0] * k * (0.85 + Math.random() * 0.3);
    me.pitch = Math.min(1.2, me.pitch + sube);
    me.yaw += def.retro[1] * k * (Math.random() * 2 - 1);
    patada += sube * VUELVE;
  }
  /** Quedan tiros de una ráfaga empezada con esta arma (si pasó mucho, por ejemplo por quedarse sin balas, se olvida). */
  const enRafaga = (w, t = tUltimo) => !!raf && raf.w === w && raf.faltan > 0 && t - raf.prox < 1.5;
  const tocaRafaga = (w, t) => enRafaga(w, t) && t >= raf.prox;
  /** El jugador baja la mira con el mouse: lo que ya corrigió a mano no vuelve solo. */
  function mouse(dPitch) { if (dPitch < 0 && patada > 0) patada = Math.max(0, patada + dPitch); }

  function update(dt, t) {
    if (flor > 0 && t - tUltimo > ESPERA_FLOR) flor = Math.max(0, flor - (WEAPONS[arma]?.flor[2] || 1) * dt);
    if (patada > 1e-5) {
      const d = patada * (1 - Math.exp(-T_VUELVE * dt));
      patada -= d; me.pitch -= d;
    }
  }

  const _x = new THREE.Vector3(), _y = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0);
  /** Dirección del perdigón i (o de la bala) alrededor de `dir`, en el plano de la pantalla. */
  function direccion(def, dir, i, out) {
    const s = dispersion(def);
    let r, a;
    if (def.pellets > 1) { [r, a] = PATRON[i % PATRON.length]; r *= s; } else { r = s * Math.random() ** 0.7; a = Math.random() * Math.PI * 2; }
    _x.crossVectors(dir, ARRIBA).normalize(); _y.crossVectors(_x, dir);
    return out.copy(dir).addScaledVector(_x, Math.cos(a) * r).addScaledVector(_y, Math.sin(a) * r).normalize();
  }

  const reiniciar = () => { flor = 0; patada = 0; sacaHasta = 0; clicHasta = -9; raf = null; listo.clear(); };
  return { dispersion, sacar, enRafaga, tocaRafaga, clic, olvidarClic, hayClic, puede, tiro, mouse, update, direccion, reiniciar, get flor() { return flor; }, get sacando() { return sacaHasta; } };
}
