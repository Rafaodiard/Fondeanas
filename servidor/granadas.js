// Granadas en el servidor: valida la que se tira, la hace volar y rebotar con las mismas cuentas que el cliente
// (lanzables.js) y decide dónde explota. La de impulso manda a volar a los que están cerca, sin lastimarlos.
import { BOLA, cruce, nuevaBola, pasoBola, tapado } from '../public/js/lanzables.js';
import { CONSUMABLES, SLOTS } from '../public/js/items.js';
import { gastar, indice, punto } from './validar.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** msg: { slot, from: [x, y, z], v: [x, y, z] }. Devuelve si salió. ctx: { broadcast }. */
export function tirar(room, p, msg, now, ctx) {
  const slot = indice(msg.slot, SLOTS), it = p.slots[slot], def = it?.kind === 'consumable' ? CONSUMABLES[it.c].tira : null;
  const from = punto(msg.from), v = punto(msg.v, BOLA.VEL * 1.1);
  if (!def || !p.alive || p.state !== 'ground' || room.phase !== 'playing' || !from || !v) return false;
  if (dist(from, p.pos) > 5 || Math.hypot(...v) > BOLA.VEL * 1.05) return false;
  if (!gastar(p.gatillo.tira || (p.gatillo.tira = {}), now, 1 / BOLA.CADA, 1.4)) return false;
  p.recarga = null; p.use = null;
  if (--it.count <= 0) p.slots[slot] = null;
  // que no nazca del otro lado de una pared
  const ojos = { x: p.pos[0], y: p.pos[1] + 1.5, z: p.pos[2] }, c = cruce(room.world, ojos, { x: from[0], y: from[1], z: from[2] }, BOLA.RADIO);
  const sale = c ? [ojos.x, ojos.y, ojos.z] : from;
  const g = { id: (room.nGranada = (room.nGranada || 0) + 1), c: it.c, def, by: p, t0: now, b: nuevaBola(sale, v, def) };
  room.granadas.push(g);
  ctx.broadcast(room, { t: 'granada', id: g.id, by: p.id, c: it.c, from: sale, v });
  return true;
}

/** ctx: { broadcast, explode(room, quien, at, def, base, causa, id), empujar(room, p, v) } */
export function avanzar(room, now, ctx) {
  for (let i = room.granadas.length - 1; i >= 0; i--) {
    const g = room.granadas[i], b = g.b, hasta = Math.min(1e3, (now - g.t0) / 1000);
    while (b.t < hasta && b.t < b.fin) pasoBola(room.world, b);
    if (b.t < b.fin) continue;
    room.granadas.splice(i, 1);
    const at = [b.x, b.y + 0.1, b.z].map((n) => +n.toFixed(2));
    if (g.def.empuja) impulso(room, g, at, ctx);
    else ctx.explode(room, g.by, at, g.def, g.def.dmg, g.c, g.id);
    if (room.phase !== 'playing') return;
  }
}

/** ¿La explosión en `at` le llega a esta persona? Si lo tapa algo macizo de pies a cabeza, no. */
export function llega(room, at, pos) {
  const a = { x: at[0], y: at[1] + 0.15, z: at[2] };
  return [1, 1.7, 0.3].some((h) => !tapado(room.world, a, { x: pos[0], y: pos[1] + h, z: pos[2] }));
}

function impulso(room, g, at, ctx) {
  ctx.broadcast(room, { t: 'impulso', at, g: g.id });
  for (const p of room.players.values()) {
    if (!p.alive || p.state !== 'ground' || p.auto) continue;
    const d = [p.pos[0] - at[0], p.pos[1] + 0.9 - at[1], p.pos[2] - at[2]], L = Math.hypot(...d);
    if (L > g.def.splash || !llega(room, at, p.pos)) continue;
    // hacia afuera, y siempre un poco para arriba; en el borde empuja algo menos
    const x = d[0] / (L || 1), z = d[2] / (L || 1), y = Math.max(0.5, d[1] / (L || 1)), n = Math.hypot(x, y, z), k = g.def.empuja * (1 - 0.35 * L / g.def.splash) / n;
    ctx.empujar(room, p, [x * k, y * k, z * k].map((c) => +c.toFixed(2)));
  }
}
