// Moverse a pie: correr, sprint con energía, agacharse, saltar, trepar bordes y el paso por el piso. Es la física del
// jugador propio, sin Three.js ni teclado (main.js le pasa lo que se está apretando), así que también se prueba en Node.
// Se calcula en pasos de a lo sumo 1/60 s: el salto llega a la misma altura y se corre a la misma velocidad con
// cualquier cantidad de FPS.
import { DERRIBADO } from './equipos.js';

export const MOV = {
  PASO: 1 / 60,
  GRAVEDAD: 25,
  CORRER: 7, SPRINT: 9.5, AGACHADO: 3.5, APUNTANDO: 3.5, NADAR: 4,
  COSTADO: 0.9, ATRAS: 0.8,       // de costado y para atrás se va un poco más lento
  SALTO: 8.5,
  RESP_PISO: 14, RESP_AIRE: 3,    // qué tan rápido se llega a la velocidad que se pide (1/s)
  COYOTE: 0.1,                    // s después de salir de un borde en que todavía se puede saltar
  BUFFER: 0.13,                   // s que se guarda un salto apretado antes de tocar el piso
  PEGADO: 0.45,                   // m que se baja pegado al piso (escalones y bajadas) sin quedar en el aire
  ALTO: 1.8, ALTO_AGACHADO: 1.25, RADIO: 0.45,
  AGUA: -1.3,
};
export const ENERGIA = { MAX: 100, GASTA: 12, SUBE: 22, ESPERA: 0.8, MINIMO: 25 }; // por segundo; MINIMO: para volver a arrancar si se vació
export const TREPAR = {
  MIN: 0.7, MAX: 2.15,            // m desde los pies hasta el borde
  ALCANCE: 1.0,                   // m hacia adelante donde se busca el borde
  T: 0.24, POR_METRO: 0.14,       // cuánto tarda
  LUGAR: 1.8,                     // alto libre arriba del borde
};

export const estadoPie = () => ({ empujado: false, caido: false, energia: ENERGIA.MAX, cansado: false, tEnergia: 0, sprint: false, agachado: false, tSalto: 0, tAire: 0, salto: false, trepa: null, suaviza: 0, tTrepa: 0 });

/** Alto del cuerpo para chocar la cabeza. */
export const altoDe = (me) => (me.agachado || me.desliz || me.caido ? MOV.ALTO_AGACHADO : MOV.ALTO);

const techo = (world, x, z, y) => Math.min(world.ceilingHeight(x, z, y), world.structs.size ? world.techoConstruido(x, z, y + 0.6) : Infinity);

/** ¿Entra parado donde está? */
export const puedePararse = (world, me) => techo(world, me.pos.x, me.pos.z, me.pos.y) >= me.pos.y + MOV.ALTO;

export function agacharse(world, me, si) {
  if (si === me.agachado) return true;
  if (!si && !puedePararse(world, me)) return false;
  me.agachado = si;
  return true;
}

// Un borde para trepar hacia (dx, dz): { x, y, z } donde se queda parado, o null.
export function buscarBorde(world, me, dx, dz) {
  const p = me.pos, y0 = p.y + TREPAR.MIN, y1 = p.y + TREPAR.MAX;
  for (let d = 0.5; d <= TREPAR.ALCANCE + 1e-6; d += 0.1) {
    const x = p.x + dx * d, z = p.z + dz * d, y = world.bordeEntre(x, z, y0, y1);
    if (y === null) continue;
    // si justo antes el piso ya está a esa altura es una rampa o una escalera: se sube caminando
    if (world.groundHeight(x - dx * 0.2, z - dz * 0.2, y) > y - 0.4) return null;
    if (techo(world, x, z, y) < y + TREPAR.LUGAR || techo(world, p.x, p.z, p.y) < y + 1) return null;
    // parado ahí no se tiene que chocar con nada (otra pared, un vidrio)
    const q = { x: x + dx * 0.12, y: y + 0.02, z: z + dz * 0.12 }, qx = q.x, qz = q.z;
    world.collide(q, MOV.RADIO * 0.8, MOV.ALTO);
    if (Math.hypot(q.x - qx, q.z - qz) > 0.25) return null;
    return { x: q.x, y, z: q.z };
  }
  return null;
}

/** Empieza a trepar si hay un borde adelante. */
export function intentarTrepar(world, me, dx, dz) {
  if (me.trepa || me.desliz || me.use || me.aiming || me.tTrepa > 0) return false;
  const b = buscarBorde(world, me, dx, dz);
  if (!b) return false;
  const h = b.y - me.pos.y;
  me.trepa = { t: 0, dur: TREPAR.T + TREPAR.POR_METRO * h, de: { x: me.pos.x, y: me.pos.y, z: me.pos.z }, a: b, dx, dz, v: Math.max(3.5, Math.hypot(me.vel.x, me.vel.z) * 0.75) };
  me.vel.x = 0; me.vel.y = 0; me.vel.z = 0;
  me.agachado = false; me.salto = true; me.tSalto = 0; me.minVy = 0; me.onGround = false;
  return true;
}
const suave = (k) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
function pasoTrepar(me, h) {
  const m = me.trepa;
  m.t += h;
  const k = Math.min(1, m.t / m.dur), sube = suave(k / 0.72), va = suave((k - 0.4) / 0.6);
  me.pos.x = m.de.x + (m.a.x - m.de.x) * va; me.pos.z = m.de.z + (m.a.z - m.de.z) * va;
  me.pos.y = m.de.y + (m.a.y - m.de.y) * sube;
  if (k < 1) return;
  me.trepa = null; me.tTrepa = 0.15;
  me.onGround = true; me.salto = false; me.tAire = 0;
  me.vel.x = m.dx * m.v; me.vel.z = m.dz * m.v; me.vel.y = 0;
}

/** Algo lo manda a volar a `v` ([x, y, z] en m/s): sale del piso y conserva el envión hasta tocar algo. */
export function empujar(me, v) {
  me.vel.x = v[0]; me.vel.y = v[1]; me.vel.z = v[2];
  me.trepa = null; me.desliz = null; me.agachado = false;
  me.onGround = false; me.salto = true; me.empujado = true; me.tSalto = 0; me.minVy = 0;
}

/** Velocidad que se busca según lo que se está haciendo. fw, lat: -1 a 1 (adelante y derecha del cuerpo). */
export function velocidadPie(me, ent, nada) {
  if (me.caido) return DERRIBADO.vel; // arrastrándose hasta que lo levanten (equipos.js)
  if (nada) return MOV.NADAR * (me.use ? 0.5 : 1);
  let v = me.agachado ? MOV.AGACHADO : me.aiming ? MOV.APUNTANDO : me.sprint ? MOV.SPRINT : MOV.CORRER;
  if (ent.fw < 0) v *= MOV.ATRAS; else if (!ent.fw && ent.lat) v *= MOV.COSTADO;
  return v * (me.use ? 0.5 : 1);
}

function energia(me, ent, nada, h) {
  const quiere = ent.corre && !me.caido && ent.fw > 0 && !me.aiming && !me.use && !ent.tira && !nada && !me.agachado;
  if (me.cansado && me.energia >= ENERGIA.MINIMO) me.cansado = false;
  me.sprint = quiere && !me.cansado && (me.onGround || me.sprint || me.salto);
  if (me.sprint && Math.hypot(me.vel.x, me.vel.z) > 2) {
    me.energia = Math.max(0, me.energia - ENERGIA.GASTA * h); me.tEnergia = ENERGIA.ESPERA;
    if (me.energia <= 0) { me.cansado = true; me.sprint = false; }
  } else if ((me.tEnergia -= h) <= 0) me.energia = Math.min(ENERGIA.MAX, me.energia + ENERGIA.SUBE * h);
}

/** Un cuadro a pie (dt cualquiera).
 *  ent: { x, z: hacia dónde se quiere ir (en el mundo, largo 0 o 1), fw, lat: lo mismo respecto del cuerpo, corre: quiere
 *  sprint, tira: está disparando, saltando: tecla de salto apretada }. desliza(h): física del deslizamiento de caida.js.
 *  Devuelve lo que pasó: { salto, trepa, cayo (velocidad con la que tocó el piso) }. */
export function moverPie(world, me, ent, dt, desliza = null) {
  const n = Math.max(1, Math.min(30, Math.ceil(dt / MOV.PASO - 1e-6))), h = Math.min(dt, 0.5) / n;
  const ev = { salto: false, trepa: false, cayo: 0 };
  let buscado = false; // el borde se busca una vez por cuadro
  for (let k = 0; k < n; k++) {
    me.tTrepa = Math.max(0, me.tTrepa - h);
    if (me.trepa) { pasoTrepar(me, h); continue; }
    const piso = world.groundHeight(me.pos.x, me.pos.z, me.pos.y), nada = piso < MOV.AGUA && me.pos.y < MOV.AGUA + 0.4;
    me.tAire = me.onGround ? 0 : me.tAire + h;
    // salto: se acuerda de uno apretado un poco antes de caer y perdona uno apretado un poco después del borde
    if (me.caido) me.tSalto = 0;
    if (me.tSalto > 0) {
      me.tSalto -= h;
      if (me.onGround || (!me.salto && me.tAire < MOV.COYOTE)) {
        // contra algo más alto que el salto, o a la carrera contra algo bajo, se trepa
        if (!buscado && (ent.x || ent.z)) { buscado = true; if (intentarTrepar(world, me, ent.x, ent.z)) { ev.trepa = true; continue; } }
        if (!me.agachado || agacharse(world, me, false)) {
          if (me.desliz) me.desliz = null;
          me.vel.y = MOV.SALTO; me.onGround = false; me.salto = true; me.tSalto = 0; me.tAire = 1; ev.salto = true;
        } else me.tSalto = 0;
      }
    }
    // en el aire, yendo contra un borde a mano: se agarra solo
    if (!me.onGround && !buscado && !me.caido && me.vel.y < 4 && me.vel.y > -10 && (ent.fw > 0 || (ent.saltando && (ent.x || ent.z)))) {
      buscado = true;
      if (intentarTrepar(world, me, ent.x, ent.z)) { ev.trepa = true; continue; }
    }
    energia(me, ent, nada, h);
    if (me.desliz) {
      desliza?.(h);
      if (!me.desliz && !puedePararse(world, me)) me.agachado = true; // terminó debajo de algo bajo
    }
    else {
      const v = velocidadPie(me, ent, nada), hay = ent.x || ent.z;
      if (me.onGround || nada) {
        const a = 1 - Math.exp(-MOV.RESP_PISO * h);
        me.vel.x += (ent.x * v - me.vel.x) * a; me.vel.z += (ent.z * v - me.vel.z) * a;
      } else {
        // en el aire se conserva el envión: se puede doblar, y sin tocar nada casi no frena
        // (volando por una granada de impulso no hay tope, y se dobla menos)
        const lleva = Math.hypot(me.vel.x, me.vel.z), va = me.empujado ? Math.max(v, lleva) : Math.max(v, Math.min(MOV.SPRINT, lleva));
        const a = 1 - Math.exp(-(me.empujado ? (hay ? 1.2 : 0.1) : hay ? MOV.RESP_AIRE : 0.4) * h);
        me.vel.x += (ent.x * va - me.vel.x) * a; me.vel.z += (ent.z * va - me.vel.z) * a;
      }
    }
    // media gravedad antes y media después: la altura del salto no depende del paso
    const antes = me.vel.y, y0 = me.pos.y, sobrePiso = me.onGround;
    me.vel.y -= MOV.GRAVEDAD * h / 2;
    const media = me.vel.y;
    world.moveBody(me.pos, me.vel, h, MOV.RADIO, altoDe(me));
    if (me.vel.y === media) me.vel.y -= MOV.GRAVEDAD * h / 2; // si no, el techo la frenó
    me.minVy = Math.min(me.minVy, me.vel.y);
    const g = Math.max(world.groundHeight(me.pos.x, me.pos.z, me.pos.y), MOV.AGUA);
    if (me.pos.y <= g || (sobrePiso && antes <= 0 && me.pos.y - g < MOV.PEGADO)) {
      if (!sobrePiso) ev.cayo = Math.min(ev.cayo, me.minVy);
      me.pos.y = g;
      if (me.vel.y < 0) me.vel.y = 0;
      me.onGround = true; me.salto = false; me.empujado = false; me.minVy = 0;
      // escalones, rampas y bordes: el cuerpo y la cámara los suben de a poco
      if (sobrePiso && Math.abs(g - y0) > 0.12) me.suaviza = Math.max(-1.2, Math.min(1.2, me.suaviza - (g - y0)));
    } else me.onGround = false;
    me.suaviza *= Math.exp(-14 * h);
  }
  return ev;
}

// ---------- Daño por caída ----------
// Metros que se cayó -> daño (GRID = 4 m por piso construido): tres pisos no lastiman, seis matan.
const TABLA = [[13, 0], [14, 11], [16, 19], [18, 34], [20, 49], [22, 74], [24, 100]];
export function danioCaida(m) {
  if (m <= TABLA[0][0]) return 0;
  for (let i = 1; i < TABLA.length; i++) {
    const [m0, d0] = TABLA[i - 1], [m1, d1] = TABLA[i];
    if (m <= m1) return Math.round(d0 + (d1 - d0) * (m - m0) / (m1 - m0));
  }
  return 100;
}
