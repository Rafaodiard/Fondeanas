// Puertas (public/js/puertas.js) sin navegador: que cerradas frenen y abiertas dejen pasar en toda la isla, las de las
// construcciones, el rayo de las balas, y el servidor de verdad con dos jugadores.
//   node tools/puertas/pruebas.mjs
import { World } from '../../public/js/world.js';
import { centroDe, aperturaPara, puertaDePared, distanciaVano } from '../../public/js/puertas.js';
import { tapado } from '../../public/js/lanzables.js';
import { GRID, structKey } from '../../public/js/items.js';
import { levantar, partida, espera } from '../util_servidor.mjs';

let mal = 0;
const ok = (b, t) => { console.log(`${b ? 'ok ' : 'MAL'} ${t}`); if (!b) mal++; };

const isla = new World(1, 1200), w = isla.copia();
const puertas = [...w.puertas.porId.values()];
ok(puertas.length > 150, `la isla tiene ${puertas.length} puertas`);
ok(puertas.every((d) => d.a === 0 && d.pz >= 0 && !w.piezas[d.pz].rota), 'arrancan cerradas y cuelgan de una pared');

// Camina derecho de un lado al otro del vano. Devuelve si cruzó.
const paso = 0.05;
function cruza(d, lado) {
  const c = centroDe(d, 0), p = { x: c.x + d.n[0] * lado * 0.62, y: d.y0 + 0.02, z: c.z + d.n[1] * lado * 0.62 };
  for (let i = 0; i < 40; i++) { p.x -= d.n[0] * lado * paso; p.z -= d.n[1] * lado * paso; w.collide(p, 0.42, 1.8); }
  return ((p.x - c.x) * d.n[0] + (p.z - c.z) * d.n[1]) * lado < -0.3;
}
ok(puertas.every((d) => !cruza(d, 1) && !cruza(d, -1)), 'cerradas no dejan pasar de ningún lado');
const trabadas = [];
for (const d of puertas) for (const lado of [1, -1]) { w.puertas.poner(d.id, -lado); if (!cruza(d, lado)) trabadas.push(`${d.id}(${lado})`); w.puertas.poner(d.id, 0); }
ok(!trabadas.length, `abiertas dejan pasar de los dos lados ${trabadas.slice(0, 8).join(' ')}`);
ok(puertas.every((d) => { const c = centroDe(d, 0); return aperturaPara(d, c.x + d.n[0], c.z + d.n[1]) === -1 && aperturaPara(d, c.x - d.n[0], c.z - d.n[1]) === 1; }), 'se abren para el lado contrario al que las abre');

// Balas, vista y explosiones
{
  const d = puertas[10], c = centroDe(d, 0), o = { x: c.x + d.n[0] * 3, y: c.y, z: c.z + d.n[1] * 3 }, dir = { x: -d.n[0], y: 0, z: -d.n[1] };
  const b = { x: c.x - d.n[0], y: c.y, z: c.z - d.n[1] }, a = { x: c.x + d.n[0], y: c.y, z: c.z + d.n[1] };
  const r = w.puertas.rayo(o, dir, 0, 50);
  ok(r?.d === d && Math.abs(r.dist - 2.96) < 0.01 && r.n[0] === d.n[0] && r.n[2] === d.n[1], 'el tiro pega en la hoja cerrada');
  ok(tapado(w, a, b), 'cerrada cubre de una explosión');
  w.puertas.poner(d.id, 1);
  ok(!w.puertas.rayo(o, dir, 0, 50, true), 'abierta deja ver');
  ok(!tapado(w, a, b), 'abierta no cubre');
  const l = { x: d.hx + d.u[0], y: c.y, z: d.hz + d.u[1] }, h = w.puertas.rayo({ x: l.x + d.n[0] * 0.8, y: c.y, z: l.z + d.n[1] * 0.8 }, { x: -d.u[0], y: 0, z: -d.u[1] }, 0, 5);
  ok(h?.d === d, 'abierta la hoja sigue frenando balas');
  w.romperPieza(d.pz);
  ok(!w.puertas.porId.has(d.id) && isla.puertas.porId.has(d.id), 'si se rompe la pared se va la puerta (y la otra partida no se entera)');
}

// Construcciones: qué ediciones tienen puerta
const pared = (e, dir = 0) => { const s = { type: 'pared', i: 2, j: 3, y: 50, dir, mat: 'madera', e }; s.key = structKey(s); return s; };
const B = (...k) => k.reduce((m, [c, f]) => m | (1 << (f * 3 + c)), 0);
ok([0, 1, 2].every((c) => puertaDePared(pared(B([c, 0], [c, 1])))?.col === c), 'dos baldosas de abajo de cualquier columna son una puerta');
ok(![B([1, 1]), B([1, 0]), B([0, 0], [0, 1], [1, 0], [1, 1]), B([1, 0], [1, 1], [1, 2]), 0].some((e) => puertaDePared(pared(e))), 'ventana, media baldosa, portón, columna entera y pared lisa no');
ok(!!puertaDePared(pared(B([0, 0], [0, 1], [2, 2]))), 'puerta y ventana en la misma pared');
for (const dir of [0, 3]) {
  const s = pared(B([1, 0], [1, 1]), dir);
  w.addStruct(s);
  const d = w.puertas.porId.get(s.key), c = centroDe(d, 0);
  const cr = (lado) => { const p = { x: c.x + d.n[0] * lado * 0.62, y: 50, z: c.z + d.n[1] * lado * 0.62 }; for (let i = 0; i < 40; i++) { p.x -= d.n[0] * lado * paso; p.z -= d.n[1] * lado * paso; w.collide(p, 0.42, 1.8); } return ((p.x - c.x) * d.n[0] + (p.z - c.z) * d.n[1]) * lado < -0.3; };
  const cerrada = cr(1) || cr(-1);
  w.puertas.poner(s.key, 1);
  ok(!cerrada && cr(1) && cr(-1), `puerta construida (dir ${dir}): cerrada frena, abierta pasa`);
  w.editStruct(s.key, B([1, 0], [1, 1], [2, 2]));
  ok(w.puertas.porId.get(s.key)?.a === 1, 'editar otra parte no la cierra');
  w.editStruct(s.key, 0);
  ok(!w.puertas.porId.has(s.key), 'al tapar el hueco se va la hoja');
  w.removeStruct(s.key);
}

// Servidor
const srv = await levantar({ SF_MATS: '500', SF_JUGADORES_MAPA: '30' });
{
  const d = isla.puertas.porId.get(20), c = centroDe(d, 0), P = [c.x + d.n[0] * 1.2, d.y0, c.z + d.n[1] * 1.2];
  const [a, b] = await partida(srv.PORT, 2, { x: P[0], y: P[1], z: P[2], sep: 0.3 });
  ok(Array.isArray(a.partida?.snapshot?.puertas ?? a.partida?.snap?.puertas ?? a.partida?.puertas), 'el estado de la partida trae las puertas abiertas');
  a.send({ t: 'puerta', id: 20, a: 1 });
  let m = await b.hasta((x) => x.t === 'puerta');
  ok(m?.id === 20 && m.a === -1 && m.por === a.id, 'abrir le llega al otro, para el lado contrario al que abre');
  b.limpiar(); a.send({ t: 'puerta', id: 20, a: 0 });
  m = await b.hasta((x) => x.t === 'puerta');
  ok(m?.a === 0, 'cerrar también');
  b.limpiar(); a.limpiar();
  for (const id of [21 + 40, -1, 1e9, 'x', null, {}, '__proto__']) a.send({ t: 'puerta', id, a: 1 });
  await espera(400);
  ok(!b.de('puerta').length, 'de lejos o con un número raro no abre nada');
  ok(a.de('puerta').some((x) => x.id === 61 && x.a === 0), 'al que la pidió de lejos se le avisa cómo quedó');
  await espera(1300); b.limpiar();
  for (let i = 0; i < 40; i++) a.send({ t: 'puerta', id: 20, a: i % 2 ? 0 : 1 });
  await espera(400);
  ok(b.de('puerta').length <= 9, `no se puede inundar la sala (${b.de('puerta').length} avisos de 40)`);
  // construida: la hace uno, la usa el otro
  const i = Math.floor(P[0] / GRID), j = Math.floor(P[2] / GRID);
  a.send({ t: 'state', p: [i * GRID + 2, P[1], j * GRID + 2], r: 0, s: 'ground' }); b.send({ t: 'state', p: [i * GRID + 2, P[1], j * GRID + 1.4], r: 0, s: 'ground' });
  await espera(150);
  let s = null;
  for (const [dir, y] of [[0, 0], [3, 0], [0, 0.5], [3, 0.5], [0, -0.5], [3, -0.5]]) { if (s) break; a.send({ t: 'build', type: 'pared', i, j, y: Math.floor(P[1] * 2) / 2 + y, dir, mat: 'madera', n: 1 }); s = (await a.hasta((x) => x.t === 'structAdd', 500))?.s; }
  ok(!!s, 'pone una pared');
  if (s) {
    a.send({ t: 'edit', key: s.key, e: B([1, 0], [1, 1]) }); await espera(100); b.limpiar();
    b.send({ t: 'puerta', id: s.key, a: 1 });
    m = await b.hasta((x) => x.t === 'puerta');
    ok(m?.id === s.key && m.a !== 0 && m.por === b.id, 'la puerta construida la abre cualquiera');
  }
  ok(srv.vivo, 'el servidor sigue en pie');
}
srv.cerrar();
console.log(mal ? `\n${mal} cosas MAL` : '\ntodo OK');
process.exit(mal ? 1 : 0);
