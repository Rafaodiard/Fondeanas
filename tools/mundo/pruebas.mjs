// Pruebas de lo que se ve del mundo (sin navegador): node tools/mundo/pruebas.mjs
// - la malla del terreno tiene exactamente las alturas con las que se choca, sin rendijas entre trozos;
// - el agua del río nunca queda colgando por arriba de la orilla ni sube río abajo;
// - las calles quedan repartidas en trozos, con todas las caras para arriba;
// - armar la escena no cambia nada de lo que comparten el servidor y los clientes.
import * as THREE from 'three';
import { World } from '../../public/js/world.js';

let mal = 0;
const ok = (c, t) => { console.log(`${c ? 'ok  ' : 'MAL '} ${t}`); if (!c) mal++; };
const w = new World(1, 1200);
const foto = () => JSON.stringify([w.trees.map((t) => [t.x, t.z, t.y, t.s, t.pine]), w.rocks.map((r) => [r.x, r.z, r.s]), w.lootSpots, w.chestSpots, w.piezas.length, w.circles.length, Array.from(w.heights.slice(0, 5000))]);
const antes = foto();
const escena = new THREE.Scene();
w.build(escena);
ok(foto() === antes, 'armar la escena no cambia árboles, rocas, loot, cofres, piezas ni alturas');

let peor = 0, verts = 0, bajoNormal = 1;
for (const m of w.terrenoTrozos) {
  const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
  for (let i = 0; i < p.count; i++) { peor = Math.max(peor, Math.abs(p.getY(i) - w.terrainHeight(p.getX(i), p.getZ(i)))); bajoNormal = Math.min(bajoNormal, n.getY(i)); verts++; }
}
ok(peor < 0.02, `terreno: ${verts} vértices a la altura con la que se choca (peor ${(peor * 100).toFixed(2)} cm)`);
ok(bajoNormal > 0, 'terreno: todas las normales miran para arriba');
ok(w.terrainColors.length === w.res * w.res * 18 && w.terrainColors.every(Number.isFinite), 'terreno: los colores para el mapa están completos');

const { nivel } = w.cintaRio(), camino = w.river.path;
let cuelga = 0, sube = 0, seco = 0;
nivel.forEach((y, i) => {
  if (i && y > nivel[i - 1] + 1e-6) sube++;
  if (i < 3) return; // el nacimiento sale de adentro de la ladera
  const [ax, az] = camino[Math.max(0, i - 2)], [bx, bz] = camino[Math.min(camino.length - 1, i + 2)], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
  if (y <= w.terrainHeight(...camino[i])) seco++;
  if (y < 0.1) return; // a nivel del mar el borde es el mar
  for (const l of [-1, 1]) { let tope = -1e9; for (let s = 1; s <= 16; s += 0.5) tope = Math.max(tope, w.terrainHeight(camino[i][0] + nx * s * l, camino[i][1] + nz * s * l)); if (tope < y - 0.03) { cuelga++; console.log('     borde bajo en', i, camino[i].map(Math.round), (y - tope).toFixed(2)); } }
});
ok(cuelga === 0, `río: el agua queda contenida por las dos orillas (${cuelga} bordes colgando de ${nivel.length * 2})`);
ok(sube === 0, `río: el agua no sube río abajo (${sube})`);
ok(seco === 0, `río: hay agua en todo el cauce (${seco} puntos secos)`);

let abajo = 0;
for (const m of w.callesTrozos) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { const e1x = p.getX(i + 1) - p.getX(i), e1z = p.getZ(i + 1) - p.getZ(i), e2x = p.getX(i + 2) - p.getX(i), e2z = p.getZ(i + 2) - p.getZ(i); if (e1z * e2x - e1x * e2z < -1e-6) abajo++; } }
ok(w.callesTrozos.length > 8 && abajo === 0, `calles: ${w.callesTrozos.length} trozos, ${abajo} caras para abajo`);
console.log(mal ? `${mal} fallas` : 'todo OK');
process.exit(mal ? 1 : 0);
