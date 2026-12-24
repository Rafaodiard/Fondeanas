// Puestos de los pueblos (la parte del servidor): qué arma ofrece cada canjeadora en esta partida, quién los puede usar y
// el cobro. Las reglas, los precios y los tiempos están en public/js/puestos.js.
import { PRECIO_CANJE, PUESTO, armaDe, cobrar, distanciaPuesto, mejoraDe, nuevaOferta } from '../public/js/puestos.js';
import { WEAPONS, randomAmmo } from '../public/js/items.js';

/** Al empezar la partida: una oferta por canjeadora. room.puestos va en el mismo orden que world.puestos. */
export function iniciar(room, rand = Math.random) {
  room.puestos = room.world.puestos.map((p) => (p.tipo === 'canjeadora' ? nuevaOferta(null, rand) : null));
}
/** Las ofertas para el que entra: [oferta o null, ...]. */
export const publico = (room) => room.puestos || [];

const listo = (p) => p.alive && !p.caido && p.state === 'ground';

/** Apretó la tecla al lado de un puesto. slot: lo que tiene en la mano (para el banco). */
export function empezar(room, p, id, slot, now) {
  const q = room.world.puestos[id];
  if (!q || !listo(p) || distanciaPuesto(q, ...p.pos, 0.6) === Infinity) return false;
  if (q.tipo === 'taller' && !mejoraDe(p.slots[slot])) return false;
  p.abriendo = { puesto: id, slot, w: p.slots[slot]?.w, t: now };
  return true;
}

/**
 * Terminó de mantenerla. ctx: { broadcast, enviar, inventario, agregar(p, item), soltar(room, items, pos) }.
 * Devuelve lo que se llevó, o null.
 */
export function terminar(room, p, id, slot, now, ctx) {
  const q = room.world.puestos[id], a = p.abriendo, seg = PUESTO.segundos[q?.tipo] * 1000;
  if (!q || a?.puesto !== id) return null;
  p.abriendo = null;
  const paso = now - a.t;
  if (!listo(p) || paso < seg - 250 || paso > seg + 5000 || distanciaPuesto(q, ...p.pos, 0.6) === Infinity) return null;
  return q.tipo === 'canjeadora' ? canjear(room, p, id, slot, ctx) : mejorar(room, p, id, a, ctx);
}

function canjear(room, p, id, slot, ctx) {
  const oferta = room.puestos[id], arma = armaDe(oferta), lugar = p.slots.includes(null);
  // con todo ocupado se cambia por lo que tiene en la mano; con el pico en la mano no se cobra nada
  if (!lugar && !p.slots[slot]) { ctx.enviar(p, { t: 'lleno' }); return null; }
  if (!cobrar(p.mats, PRECIO_CANJE[oferta.rarity])) { ctx.inventario(p); return null; }
  if (lugar) ctx.agregar(p, arma);
  else {
    const vieja = p.slots[slot];
    p.slots[slot] = arma;
    if (p.recarga?.slot === slot) p.recarga = null;
    p.use = null;
    ctx.soltar(room, [vieja], p.pos);
  }
  const balas = randomAmmo(Math.random, WEAPONS[arma.w].ammo);
  ctx.agregar(p, balas); // viene con un cargador de más
  room.puestos[id] = nuevaOferta(oferta);
  ctx.inventario(p, { picked: arma });
  ctx.broadcast(room, { t: 'puesto', id, por: p.id, o: room.puestos[id] });
  return arma;
}

function mejorar(room, p, id, a, ctx) {
  const it = p.slots[a.slot], m = mejoraDe(it);
  if (!m || it.w !== a.w || !cobrar(p.mats, m.precio)) { ctx.inventario(p); return null; }
  it.rarity = m.rarity;
  if (p.recarga?.slot === a.slot) p.recarga = null;
  ctx.inventario(p);
  ctx.broadcast(room, { t: 'puesto', id, por: p.id, arma: { w: it.w, rarity: it.rarity } });
  return it;
}
