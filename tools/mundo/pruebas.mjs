// Pruebas de lo que se ve del mundo (sin navegador): node tools/mundo/pruebas.mjs
// - la malla del terreno tiene exactamente las alturas con las que se choca, sin rendijas entre trozos;
// - el agua del río nunca queda colgando por arriba de la orilla ni sube río abajo;
// - las calles quedan repartidas en trozos, con todas las caras para arriba;
// - los árboles que se ven están donde se choca con ellos, uno cortado desaparece de cerca y de lejos, y el pasto no
//   crece en calles ni casas y no pasa del tope de triángulos;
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
// ---------- Vegetación ----------
const M = new THREE.Matrix4();
let corridos = 0, sinChoque = 0;
for (const [lista, tipo] of [[w.trees, 'tree'], [w.rocks, 'rock']]) lista.forEach((r, i) => {
  if (!r.hit) { sinChoque++; return; }
  const [im, k] = r.hit; im.getMatrixAt(k, M);
  if (im.userData.harvest.kind !== tipo || im.userData.harvest.map[k] !== i || M.elements.some((v, q) => Math.abs(v - r.matrix.elements[q]) > 1e-4)) corridos++;
  if (Math.hypot(r.matrix.elements[12] - r.x, r.matrix.elements[14] - r.z) > 0.01) corridos++;
});
ok(!sinChoque && !corridos, `vegetación: ${w.trees.length} árboles y ${w.rocks.length} rocas con su malla de choque en el mismo lugar`);

// cuántas veces se dibuja el árbol i (mallas de cerca + de lejos)
const veces = (i) => { let n = 0; const o = w.bosque.lista[i]; for (const m of w.bosque.mallas) for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, M); if (Math.abs(M.elements[12] - o.x) < 1e-3 && Math.abs(M.elements[14] - o.z) < 1e-3) n++; } return n; };
const total = () => w.bosque.mallas.reduce((n, m) => n + m.count, 0), t0 = w.trees[40], cam = new THREE.Vector3(t0.x + 5, t0.y + 3, t0.z);
w.actualizarVista(cam, { arboles: 60, pasto: 60 });
const deCerca = [...w.bosque.deCerca.values()].reduce((n, c) => n + c.malla.count, 0);
ok(total() === w.trees.length && deCerca > 0 && veces(40) === 1, `vegetación: cada árbol se dibuja una sola vez (${deCerca} con el modelo completo)`);
w.shakeResource('tree', 40); w.actualizarVista(cam, { arboles: 60, pasto: 60 });
await new Promise((r) => setTimeout(r, 130)); w.actualizarVista(cam, { arboles: 60, pasto: 60 });
ok(veces(40) === 1, 'vegetación: después del sacudón del pico el árbol sigue en su lugar');
w.destroyResource('tree', 40); w.actualizarVista(cam, { arboles: 60, pasto: 60 });
const cerca = veces(40); w.actualizarVista(cam, { arboles: 0, pasto: 0 });
ok(cerca === 0 && veces(40) === 0 && total() === w.trees.length - 1, 'vegetación: el árbol cortado no queda dibujado ni de cerca ni de lejos');
const hundidos = w.matorral.lista.filter((o) => w.gridVal(w.riverDist, o.x, o.z) < 5).length;
ok(hundidos === 0, `vegetación: ningún arbusto dentro del río (${hundidos})`);

const px = w.pasto.mapa.image.data, L = w.pasto.mapa.image.width, crece = (x, z) => px[(Math.floor((z / w.size + 0.5) * L) * L + Math.floor((x / w.size + 0.5) * L)) * 4 + 3];
let enCalle = 0, enCasa = 0, conPasto = 0;
for (const rb of w.ribbons) for (const [x, z] of rb.pts) if (Math.hypot(x, z) < 590 && crece(x, z)) enCalle++;
for (const s of w.sol.list) { const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, y = w.terrainHeight(x, z); if (s.x1 - s.x0 > 2 && s.z1 - s.z0 > 2 && s.y0 < y + 0.5 && s.y1 > y && crece(x, z)) enCasa++; }
for (let i = 3; i < px.length; i += 4) if (px[i] > 60) conPasto++;
ok(!enCalle && !enCasa, `pasto: no crece en calles (${enCalle}) ni adentro de las casas (${enCasa})`);
ok(conPasto / (L * L) > 0.15, `pasto: cubre ${Math.round((conPasto / (L * L)) * 100)} % del mapa`);
for (const [r, tope] of [[0, 0], [22, 30e3], [40, 90e3], [60, 190e3]]) { w.pasto.actualizar(new THREE.Vector3(-265, 3, 250), r); ok(w.pasto.triangulos <= tope, `pasto: radio ${r} m, ${Math.round(w.pasto.triangulos / 1000)} mil triángulos (tope ${tope / 1000} mil)`); }

console.log(mal ? `${mal} fallas` : 'todo OK');
process.exit(mal ? 1 : 0);
