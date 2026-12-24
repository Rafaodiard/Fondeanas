// Trampas, trampolines y fogatas en el servidor: ponerlos, quién las pisa, el daño y lo que curan. Reglas compartidas: public/js/pinchos.js.
import { ALCANCE_TRAMPA, FOGATA, TRAMPA, TRAMPOLIN, distPieza, enZona, puedeLlevar } from '../public/js/pinchos.js';
import { motivoNoEncaja, normalizar } from '../public/js/construccion.js';
import { CONSUMABLES, GRID, SLOTS, structKey } from '../public/js/items.js';
import { gastar, indice } from './validar.js';

const pies = (p) => ({ x: p.pos[0], y: p.pos[1], z: p.pos[2] });

/** msg: { slot, key, cara } sobre una pieza que está, o { slot, piso: [i, j, y] } con un piso nuevo. Devuelve si se puso. */
export function colocar(room, p, msg, now, ctx) {
  const slot = indice(msg.slot, SLOTS), it = p.slots[slot], c = it?.kind === 'consumable' && CONSUMABLES[it.c].pone ? it.c : null;
  if (!c || !p.alive || p.caido || p.state !== 'ground' || room.phase !== 'playing' || !gastar(p.gatillo.pone ||= {}, now, 3, 2)) return false;
  let s = typeof msg.key === 'string' ? room.world.structs.get(msg.key) : null;
  const cara = msg.cara === -1 ? -1 : 1;
  if (!s && Array.isArray(msg.piso)) {
    const [i, j, y] = msg.piso;
    if (![i, j, y * 2].every(Number.isInteger)) return false;
    const n = normalizar({ type: 'piso', i, j, y, dir: 0, mat: 'madera', e: 0 });
    n.key = structKey(n);
    if (distPieza(n, pies(p)) > ALCANCE_TRAMPA + 2 || motivoNoEncaja(room.world, n)) return false;
    s = ctx.construir(room, p, n);
  }
  if (!s || !puedeLlevar(s, c, cara) || distPieza(s, pies(p)) > ALCANCE_TRAMPA + 2) return false;
  if (--it.count <= 0) p.slots[slot] = null;
  s.tr = { c, cara, own: p.id };
  s.trListo = now + (c === 'fogata' ? FOGATA.CADA : TRAMPA.ARMA); s.trSale = 0; s.trFin = now + FOGATA.DURA + 100;
  room.trampas.add(s);
  ctx.broadcast(room, { t: 'trampa', key: s.key, tr: s.tr });
  ctx.inventario(p);
  return true;
}

// La fogata cura de a poco a todos los que estén al lado (también a los rivales) y se apaga: la pieza queda libre.
function calentar(room, s, now, ctx) {
  if (now >= s.trFin) { s.tr = null; room.trampas.delete(s); ctx.broadcast(room, { t: 'trampaFuera', key: s.key }); return; }
  if (now < s.trListo) return;
  s.trListo += FOGATA.CADA;
  for (const p of room.players.values()) {
    if (!p.alive || p.caido || p.state !== 'ground' || p.hp >= 100 || !enZona(s, pies(p))) continue;
    p.hp = Math.min(100, p.hp + FOGATA.CURA);
    ctx.inventario(p);
  }
}

/** ctx: { broadcast, aliado(room, a, b), danar(room, quien, dmg, de, causa) } */
export function avanzar(room, now, ctx) {
  for (const s of room.trampas) {
    if (room.world.structs.get(s.key) !== s) { room.trampas.delete(s); continue; }
    if (s.tr.c === 'fogata') { calentar(room, s, now, ctx); continue; }
    if (s.tr.c !== 'trampa' || now < s.trListo) continue;
    const de = room.players.get(s.tr.own) || null;
    const puede = (p) => p.alive && p.state === 'ground' && p.id !== s.tr.own && !(de && ctx.aliado(room, de, p)) && enZona(s, pies(p));
    if (!s.trSale) {
      for (const p of room.players.values()) if (puede(p)) { s.trSale = now + TRAMPA.DEMORA; ctx.broadcast(room, { t: 'trampaSalta', key: s.key }); break; }
      continue;
    }
    if (now < s.trSale) continue;
    s.trSale = 0; s.trListo = now + TRAMPA.RECARGA;
    for (const p of [...room.players.values()]) if (puede(p)) { ctx.danar(room, p, TRAMPA.DMG, de, 'trampa'); if (room.phase !== 'playing') return; }
  }
}

/** El cliente avisa que pisó un trampolín: acá se revisa que esté ahí y se le perdona la velocidad y la caída. */
export function rebotar(room, p, key, now, ctx) {
  const s = typeof key === 'string' ? room.world.structs.get(key) : null;
  if (!s || s.tr?.c !== 'trampolin' || !p.alive || p.caido || p.state !== 'ground' || now - (p.tRebote || 0) < TRAMPOLIN.CADA) return false;
  if (Math.hypot(p.pos[0] - s.i * GRID - GRID / 2, p.pos[2] - s.j * GRID - GRID / 2) > 5 || Math.abs(p.pos[1] - s.y) > 4) return false;
  p.tRebote = now;
  ctx.planear(p);
  ctx.broadcast(room, { t: 'rebote', key, id: p.id });
  return true;
}
