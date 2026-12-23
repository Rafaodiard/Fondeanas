// Suministros que caen en globo (la parte del servidor): cuándo aparecen, por dónde van, el globo que se puede bajar a
// tiros y quién los abre. Lo que comparten con el cliente está en public/js/suministros.js.
import { alturaSuministro, chocarSuministro, enElPiso, planearSuministros, SUMINISTRO } from '../public/js/suministros.js';
import { lootSuministro } from '../public/js/items.js';

export const publico = (s) => ({ id: s.id, x: s.x, z: s.z, y0: +s.y0.toFixed(2), t0: s.t0, v: s.v, piso: +s.piso.toFixed(2), globo: s.globo > 0, ab: s.ab });

export function iniciar(room) {
  room.suministros = [];
  room.planSuministros = planearSuministros(room.world, room.storm.phases, room.mapa.entera);
}

/** ctx: { broadcast(room, m) } */
export function avanzar(room, now, ctx) {
  const w = room.world, t = (now - room.storm.start) / 1000;
  while (room.planSuministros[0]?.t <= t) {
    const { x, z } = room.planSuministros.shift();
    soltar(room, x, z, now, ctx);
  }
  for (const s of room.suministros) {
    const y = alturaSuministro(s, now), piso = w.groundHeight(s.x, s.z, y + 0.05);
    const cambio = Math.abs(piso - s.piso) > 0.05;
    if (cambio) {
      // se construyó o se rompió algo abajo: cae hasta lo nuevo (si estaba apoyado, sin globo)
      if (enElPiso(s, now)) { s.v = SUMINISTRO.cae; s.globo = 0; }
      s.y0 = y; s.t0 = now; s.piso = Math.min(piso, y);
      ctx.broadcast(room, { t: 'suministro', s: publico(s) });
    }
    if (cambio || s.apoyado !== enElPiso(s, now)) { s.apoyado = enElPiso(s, now); chocarSuministro(w, s, now); }
  }
}

export function soltar(room, x, z, now, ctx) {
  const h = room.world.groundHeight(x, z);
  const s = { id: (room.nSuministro = (room.nSuministro || 0) + 1), x, z, y0: h + SUMINISTRO.alto, t0: now, v: SUMINISTRO.baja, piso: h, globo: SUMINISTRO.globo, ab: false, apoyado: false };
  room.suministros.push(s);
  ctx.broadcast(room, { t: 'suministro', s: publico(s), nuevo: true });
  return s;
}

/** Un tiro al globo: cuando se le termina la vida, la caja cae de golpe. */
export function golpearGlobo(room, s, dano, now, ctx) {
  if (s.globo <= 0 || enElPiso(s, now)) return;
  s.globo -= dano;
  if (s.globo > 0) return;
  s.y0 = alturaSuministro(s, now); s.t0 = now; s.v = SUMINISTRO.cae;
  ctx.broadcast(room, { t: 'suministro', s: publico(s), pum: true });
}

export const buscar = (room, id) => (Number.isInteger(id) && room.suministros?.find((s) => s.id === id)) || null;
/** ¿Lo puede abrir este jugador? */
export function alcanza(p, s, now) {
  return !!s && !s.ab && enElPiso(s, now) && p.alive && p.state === 'ground' && Math.hypot(p.pos[0] - s.x, p.pos[1] - s.piso, p.pos[2] - s.z) <= SUMINISTRO.alcance + 0.6;
}
export function abrir(room, s, ctx) {
  s.ab = true;
  ctx.broadcast(room, { t: 'suministro', s: publico(s) });
  return lootSuministro();
}
