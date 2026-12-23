// Suministros: lo que comparten el servidor y el cliente (sin Three.js). Cada uno es
// { id, x, z, y0, t0, v, piso, globo, ab }: en t0 (reloj del servidor, ms) estaba a la altura y0 y baja a v m/s hasta el piso.
import { SUMINISTRO } from './items.js';

export const alturaSuministro = (s, ahora) => Math.max(s.piso, s.y0 - s.v * Math.max(0, ahora - s.t0) / 1000);
export const enElPiso = (s, ahora) => alturaSuministro(s, ahora) <= s.piso;

/** La caja apoyada es un obstáculo redondo más del mundo; mientras cae no choca con nadie. */
export function chocarSuministro(world, s, ahora) {
  let c = world.circles.find((o) => o.sum === s.id);
  if (!c) world.circles.push(c = { x: s.x, z: s.z, r: 0.85, bottom: 0, top: 0, sum: s.id });
  const apoyada = enElPiso(s, ahora);
  c.bottom = apoyada ? s.piso - 0.3 : -1e4;
  c.top = apoyada ? s.piso + 0.95 : -1e4;
}

/**
 * Cuándo y dónde caen en una partida: [{ t (segundos desde que arranca la tormenta), x, z }]. Salen al empezar cada
 * achique, adentro del círculo que sigue, en tierra despejada (sin techos, árboles ni agua).
 */
export function planearSuministros(world, fases, entera, rand = Math.random) {
  const out = [], avances = [];
  for (let i = 1; i < fases.length; i++) if (fases[i].r < fases[i - 1].r) avances.push(i);
  (entera ? [3, 2, 1] : [2, 1, 1]).forEach((n, k) => {
    const i = avances[k], f = fases[i];
    if (!f) return;
    for (let j = 0; j < n; j++) {
      const p = lugar(world, f, out, rand);
      if (p) out.push({ t: fases[i - 1].t + 2 + j * 9, ...p });
    }
  });
  return out;
}
function lugar(world, f, otros, rand) {
  for (let k = 0; k < 60; k++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * f.r * 0.85;
    const x = Math.round((f.x + Math.cos(a) * d) * 10) / 10, z = Math.round((f.z + Math.sin(a) * d) * 10) / 10, h = world.terrainHeight(x, z);
    if (h < 0.5 || world.slopeAt(x, z) > 0.25) continue;
    if ([[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([i, j]) => world.groundHeight(x + i, z + j) > world.terrainHeight(x + i, z + j) + 0.35)) continue;
    if (world.circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2.2)) continue;
    if (otros.some((o) => Math.hypot(o.x - x, o.z - z) < Math.min(40, f.r * 0.4))) continue;
    return { x, z };
  }
  return null;
}
export { SUMINISTRO };
