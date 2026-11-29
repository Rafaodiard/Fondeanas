// Cuánto tarda armar las grillas de navegación de los bots (servidor/navegacion.js) y una huella del resultado:
// después de optimizar, la huella tiene que dar igual (mismas grillas, mismos vecinos, mismos costos).
// Uso: node tools/rendimiento/navegacion.mjs [cantidad=40]
import { createHash } from 'node:crypto';
import { World } from '../../public/js/world.js';
import { Navegacion } from '../../servidor/navegacion.js';

const N = Number(process.argv[2]) || 40;
const world = new World(1, 1200);
const nav = new Navegacion(world);
// lugares: centros de pueblos, cofres y puntos sueltos del terreno (siempre los mismos)
const lugares = [];
for (const p of world.pois) lugares.push([p.x, p.z]);
for (let k = 0; lugares.length < N; k++) { const c = world.chestSpots[(k * 7) % world.chestSpots.length]; lugares.push([c.x + (k % 3) * 5, c.z - (k % 2) * 7]); }
const hash = createHash('sha1');
let nodos = 0, vecinos = 0;
const t0 = performance.now();
for (const [x, z] of lugares.slice(0, N)) {
  const g = nav.grillaYa(x, z, 18);
  nodos += g.N; vecinos += g.vA.length;
  for (const k of ['X', 'Y', 'Z', 'afuera', 'inicio', 'vIni', 'vA', 'vC']) hash.update(Buffer.from(g[k].buffer, g[k].byteOffset, g[k].byteLength));
}
const ms = performance.now() - t0;
console.log(`${N} grillas en ${ms.toFixed(0)} ms (${(ms / N).toFixed(1)} ms cada una), ${nodos} lugares, ${vecinos} uniones`);
console.log('huella', hash.digest('hex'));
