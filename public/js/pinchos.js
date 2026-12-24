// Trampas de pinchos, trampolines y fogatas: se ponen sobre una construcción (o sobre un piso nuevo, que sale gratis con ellos).
// Sin Three.js: lo usan el cliente (vista previa, saltar) y el servidor (validar, lastimar).
//
// Van en la pieza: s.tr = { c: 'trampa' | 'trampolin' | 'fogata', cara, own }. cara: 1 arriba (piso) o hacia +z / +x (pared);
// -1 abajo (techo de la celda de abajo) o hacia el otro lado. Una por pieza, y se rompe con ella.
import { GRID, structKey } from './items.js';
import { cajaPieza, motivoNoEncaja, objetivoPieza, rayoEdicion } from './construccion.js';

export const TRAMPA = {
  DMG: 150, ARMA: 700,   // ms desde que se pone hasta que sirve
  DEMORA: 320,           // ms entre que alguien entra y salen los pinchos: se alcanza a escapar corriendo
  RECARGA: 5000, FONDO: 1.7,
};
export const TRAMPOLIN = { VEL: 37, RADIO: 1.55, CADA: 700, GRAVEDAD: 25 };
export const FOGATA = { DURA: 25000, CADA: 1000, CURA: 2, RADIO: 3.6 }; // ms, ms, vida por vez y metros
export const ALCANCE_TRAMPA = 7; // m del jugador al centro de la pieza

/** ¿Va esa cosa en esa cara de esa pieza? */
export function puedeLlevar(s, c, cara) {
  if (!s || s.tr || s.e) return false; // solo en piezas enteras: con un hueco quedaría en el aire
  return c !== 'trampa' ? s.type === 'piso' && cara === 1 : s.type === 'piso' || s.type === 'pared';
}
export const distPieza = (s, p) => { const b = cajaPieza(s); return Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.y0 + b.y1) / 2 - p.y - 1, (b.z0 + b.z1) / 2 - p.z); };

/**
 * Dónde iría lo que se tiene en la mano. yo: { pos, yaw, pitch, mat }; o, d: rayo de la cámara; desde: dónde empieza a contar.
 * Devuelve { s, cara, nueva } (nueva: el piso todavía no está) o { motivo }.
 */
export function objetivoTrampa(world, yo, c, o, d, desde = 0, tope = Infinity) {
  let mejor = null;
  for (const s of world.structs.values()) {
    if (distPieza(s, yo.pos) > ALCANCE_TRAMPA) continue;
    const h = rayoEdicion(s, o, d);
    if (h && h.dist > desde && h.dist < Math.min(tope, mejor ? mejor.dist : Infinity)) mejor = { dist: h.dist, s };
  }
  if (mejor) {
    const { s } = mejor;
    const cara = s.type === 'piso' ? (o.y > s.y ? 1 : -1) : (s.dir === 0 ? o.z - s.j * GRID : o.x - s.i * GRID) > 0 ? 1 : -1;
    if (puedeLlevar(s, c, cara)) return { s, cara };
    if (s.tr) return { motivo: 'Esa pieza ya tiene una' };
    if (c === 'trampa' || s.type !== 'piso') return { motivo: c === 'trampa' ? 'Va en paredes, pisos y techos planos enteros' : 'Va arriba de un piso entero' };
  }
  // mirando al terreno: en el piso de adelante; si no está, se pone uno
  const p = objetivoPieza(world, { ...yo, mat: 'madera', pitch: Math.min(yo.pitch, 0) }, 'piso');
  const hay = world.structs.get(p.key);
  if (hay) return puedeLlevar(hay, c, 1) ? { s: hay, cara: 1 } : { motivo: hay.tr ? 'Ese piso ya tiene una' : 'Va sobre un piso entero' };
  const alto = pisoAlRas(world, p, yo.pos.y);
  if (alto) return { s: alto, cara: 1, nueva: true };
  return motivoNoEncaja(world, p) ? { motivo: 'Acá no entra un piso' } : { s: p, cara: 1, nueva: true };
}

// En campo abierto, el piso va por encima del punto más alto del terreno de la celda: así no queda enterrado.
function pisoAlRas(world, p, y) {
  let max = -Infinity;
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) max = Math.max(max, world.terrainHeight(p.i * GRID + a, p.j * GRID + b));
  const s = { ...p, y: Math.ceil(max * 2 - 0.1) / 2 };
  s.key = structKey(s); s.caja = null;
  return Math.abs(s.y - y) < 1.6 && !motivoNoEncaja(world, s) ? s : null;
}

/** ¿Los pies en p están donde llegan los pinchos (arriba del trampolín, al lado de la fogata)? */
export function enZona(s, p) {
  const x0 = s.i * GRID, z0 = s.j * GRID, { c, cara } = s.tr;
  if (c === 'trampolin') return Math.hypot(p.x - x0 - GRID / 2, p.z - z0 - GRID / 2) < TRAMPOLIN.RADIO && Math.abs(p.y - s.y) < 0.45;
  if (c === 'fogata') return Math.hypot(p.x - x0 - GRID / 2, p.z - z0 - GRID / 2) < FOGATA.RADIO && p.y > s.y - 1.2 && p.y < s.y + 1.6;
  const enX = p.x > x0 && p.x < x0 + GRID, enZ = p.z > z0 && p.z < z0 + GRID;
  if (s.type === 'piso') return enX && enZ && (cara > 0 ? p.y > s.y - 0.3 && p.y < s.y + 1.3 : p.y > s.y - GRID - 0.3 && p.y < s.y - 1);
  const fondo = (s.dir === 0 ? p.z - z0 : p.x - x0) * cara;
  return (s.dir === 0 ? enX : enZ) && fondo > 0 && fondo < TRAMPA.FONDO && p.y > s.y - 0.5 && p.y < s.y + GRID - 1;
}
