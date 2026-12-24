// Trampas de pinchos y trampolines (public/js/pinchos.js, servidor/pinchos.js) contra el servidor de verdad.
//   node tools/pinchos/pruebas.mjs
import { World } from '../../public/js/world.js';
import { GRID, structKey } from '../../public/js/items.js';
import { FOGATA, TRAMPA, enZona, objetivoTrampa, puedeLlevar } from '../../public/js/pinchos.js';
import { levantar, partida, espera } from '../util_servidor.mjs';

let mal = 0;
const ok = (b, t) => { console.log(`${b ? 'ok ' : 'MAL'} ${t}`); if (!b) mal++; };

// ---------- Reglas ----------
const w = new World(1, 1200);
const pieza = (type, o = {}) => { const s = { type, i: 0, j: 0, y: 200, dir: 0, mat: 'madera', e: 0, ...o }; s.key = structKey(s); return s; };
ok(puedeLlevar(pieza('piso'), 'trampa', 1) && puedeLlevar(pieza('piso'), 'trampa', -1) && puedeLlevar(pieza('pared'), 'trampa', 1), 'la trampa va arriba y abajo de un piso y en una pared');
ok(!puedeLlevar(pieza('rampa'), 'trampa', 1) && !puedeLlevar(pieza('techo'), 'trampa', 1) && !puedeLlevar(pieza('pared', { e: 2 }), 'trampa', 1) && !puedeLlevar(pieza('piso', { tr: {} }), 'trampa', 1), 'no va en rampas, techos, piezas editadas ni donde ya hay una');
ok(puedeLlevar(pieza('piso'), 'trampolin', 1) && !puedeLlevar(pieza('piso'), 'trampolin', -1) && !puedeLlevar(pieza('pared'), 'trampolin', 1), 'el trampolín solo arriba de un piso');
const zona = (type, cara, p, dir = 0) => enZona({ ...pieza(type, { dir }), tr: { c: 'trampa', cara } }, { x: p[0], y: p[1], z: p[2] });
ok(zona('piso', 1, [2, 200, 2]) && !zona('piso', 1, [2, 203, 2]) && !zona('piso', 1, [5, 200, 2]), 'piso: el que está parado encima, no el que salta por arriba ni el de al lado');
ok(zona('piso', -1, [2, 196, 2]) && !zona('piso', -1, [2, 200, 2]), 'techo: el que está en la celda de abajo');
ok(zona('pared', 1, [2, 200, 1]) && !zona('pared', 1, [2, 200, -1]) && !zona('pared', 1, [2, 200, 3]) && zona('pared', -1, [-1, 200, 2], 3), 'pared: el que pasa cerca, del lado de los pinchos');
{ // a dónde va según lo que se mira
  const L = [[60, 0], [0, 200], [200, 100], [-150, 60], [250, 0], [-250, -100]].map(([x, z]) => ({ x: x + 2, z: z + 2 })).find((p) => !w.nearSolid(p.x, p.z, 8) && w.terrainHeight(p.x, p.z) > 2);
  const yo = { pos: { x: L.x, y: w.terrainHeight(L.x, L.z), z: L.z }, yaw: 0, pitch: -0.5, mat: 'madera' }, o = { x: L.x, y: yo.pos.y + 1.6, z: L.z }, d = { x: 0, y: -0.5, z: -0.86 };
  const t = objetivoTrampa(w, yo, 'trampa', o, d);
  ok(t.s && t.nueva && t.s.type === 'piso' && t.s.y >= w.terrainHeight(L.x, L.z - 4) - 0.1, 'mirando al pasto se pone con un piso nuevo, por encima del terreno');
  const i = Math.floor(L.x / GRID), j = Math.floor(L.z / GRID), pa = { ...pieza('pared', { i, j, y: Math.floor(yo.pos.y * 2) / 2 }) }; w.addStruct(pa);
  const u = objetivoTrampa(w, yo, 'trampa', o, { x: 0, y: 0, z: -1 });
  ok(u.s === pa && u.cara === 1 && !u.nueva, 'mirando una pared va en la cara que se ve');
  ok(!!objetivoTrampa(w, yo, 'trampolin', o, { x: 0, y: 0, z: -1 }).motivo, 'el trampolín en una pared avisa que no va');
  w.removeStruct(pa.key);
}

// ---------- Servidor ----------
const srv = await levantar({ SF_MATS: '500', SF_JUGADORES_MAPA: '30', SF_ARMAS: '9' });
{
  const L = [[62, 2], [2, 202], [202, 102], [-150, 62], [250, 2], [-250, -102]].map(([x, z]) => [Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2]).find(([x, z]) => !w.nearSolid(x, z, 10) && w.terrainHeight(x, z) > 2);
  const i = Math.floor(L[0] / GRID), j = Math.floor(L[1] / GRID), y0 = w.terrainHeight(L[0], L[1]);
  const [a, b] = await partida(srv.PORT, 2, { x: L[0], y: y0, z: L[1], sep: 0 });
  const donde = (c, x, y, z) => { c.pos = [x, y, z]; c.send({ t: 'state', p: c.pos, r: 0, s: 'ground', k: 0 }); };
  const slot = (c, q) => c.inv.slots.findIndex((s) => s?.c === q);
  donde(b, L[0], y0, L[1] + 12); await espera(200);
  const st = slot(a, 'trampa'), tp = slot(a, 'trampolin'), tenia = a.inv.slots[st]?.count;
  ok(st >= 0 && tp >= 0, 'con SF_ARMAS=9 se arranca con las dos');
  const yp = Math.ceil(y0 * 2) / 2;
  let piso = null;
  for (const y of [yp, yp + 0.5, yp - 0.5]) { a.send({ t: 'trampa', slot: st, piso: [i, j, y], cara: 1 }); piso = await b.hasta((m) => m.t === 'trampa', 700); if (piso) break; }
  const s = b.de('structAdd').at(-1)?.s;
  ok(piso && s?.type === 'piso' && piso.key === s.key && piso.tr.own === a.id, 'se pone con su piso y le llega al otro');
  await espera(100);
  ok(a.inv.slots[st]?.count === tenia - 1 && a.inv.mats.madera === 500, 'gasta una trampa y nada de madera');
  a.send({ t: 'edit', key: s.key, e: 1 }); const vuelve = await a.hasta((m) => m.t === 'structEdit' && m.key === s.key);
  ok(vuelve?.e === 0, 'con la trampa puesta no se edita');
  b.limpiar(); await espera(900); donde(a, L[0], s.y, L[1]); await espera(600);
  ok(!b.de('trampaSalta').length, 'al que la puso no le hace nada');
  donde(a, L[0] + 12, y0, L[1]); await espera(100);
  donde(b, L[0], s.y, L[1]); const t0 = Date.now();
  ok(!!await a.hasta((m) => m.t === 'trampaSalta' && m.key === s.key), 'al rival que la pisa le avisa que salta');
  const muere = await a.hasta((m) => m.t === 'death' && m.id === b.id);
  ok(muere && muere.cause === 'trampa' && muere.by === a.id && Date.now() - t0 > TRAMPA.DEMORA, `y un momento después salen los pinchos: ${TRAMPA.DMG} de daño a su nombre`);
}
{ // escapar a tiempo, trampolín y mensajes raros
  const L = [[62, 2], [2, 202], [202, 102], [-150, 62], [250, 2], [-250, -102]].map(([x, z]) => [Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2]).find(([x, z]) => !w.nearSolid(x, z, 10) && w.terrainHeight(x, z) > 2);
  const i = Math.floor(L[0] / GRID), j = Math.floor(L[1] / GRID), y0 = w.terrainHeight(L[0], L[1]), yp = Math.ceil(y0 * 2) / 2;
  const [a, b, c] = await partida(srv.PORT, 3, { x: L[0], y: y0, z: L[1], sep: 0 });
  const donde = (q, x, y, z, s = 'ground', k = 0) => { q.pos = [x, y, z]; q.send({ t: 'state', p: q.pos, r: 0, s, k }); };
  const slot = (q, n) => q.inv.slots.findIndex((s) => s?.c === n);
  donde(b, L[0], y0, L[1] + 12); donde(c, L[0], y0, L[1] + 14); await espera(200);
  let m = null;
  for (const y of [yp, yp + 0.5, yp - 0.5]) { a.send({ t: 'trampa', slot: slot(a, 'trampa'), piso: [i, j, y], cara: 1 }); m = await b.hasta((x) => x.t === 'trampa', 700); if (m) break; }
  await espera(900); donde(a, L[0] + 12, y0, L[1]);
  donde(b, L[0], b.de('structAdd').at(-1).s.y, L[1]); await b.hasta((x) => x.t === 'trampaSalta'); donde(b, L[0], y0, L[1] + 12); await espera(700);
  ok(!a.de('death').length && b.inv.hp === 100, 'el que sale corriendo en cuanto suena se salva');
  // trampolín
  b.limpiar(); a.limpiar();
  const bi = Math.floor((L[1] + 12) / GRID), yb = Math.ceil(w.terrainHeight(L[0], L[1] + 12) * 2) / 2;
  let q = null;
  for (const y of [yb, yb + 0.5, yb - 0.5]) { b.send({ t: 'trampa', slot: slot(b, 'trampolin'), piso: [i, bi, y], cara: 1 }); q = await a.hasta((x) => x.t === 'trampa', 700); if (q) break; }
  ok(q?.tr.c === 'trampolin', 'pone un trampolín');
  const s = a.de('structAdd').at(-1).s;
  donde(c, L[0], s.y, bi * GRID + 2); await espera(100);
  c.send({ t: 'rebote', key: s.key });
  ok(!!await a.hasta((x) => x.t === 'rebote' && x.id === c.id), 'lo usa cualquiera y los demás lo ven');
  for (let k = 1; k <= 12; k++) { donde(c, L[0], s.y + k * 2, bi * GRID + 2, 'ground', 8); await espera(40); }
  for (let k = 12; k >= 0; k--) { donde(c, L[0], s.y + k * 2, bi * GRID + 2, 'ground', 8); await espera(40); }
  donde(c, L[0], s.y, bi * GRID + 2); await espera(200);
  ok(c.inv.hp === 100, 'caer después de un trampolín no lastima');
  for (const x of [{}, { slot: 99 }, { slot: 'x', key: {} }, { slot: slot(a, 'trampa'), piso: [NaN, 1, 1] }, { slot: slot(a, 'trampa'), piso: ['a', null, {}] }, { slot: slot(a, 'trampa'), key: '__proto__' }, { slot: slot(a, 'trampa'), piso: [100, 100, 10] }]) a.send({ t: 'trampa', ...x });
  for (const key of [null, 7, '__proto__', 'x']) a.send({ t: 'rebote', key });
  await espera(300);
  ok(srv.vivo && !a.cerrado, 'los mensajes raros no rompen nada');
}
srv.cerrar();
{ // fogata
  const S = await levantar({ SF_JUGADORES_MAPA: '30', SF_ARMAS: '10' });
  const L = [[62, 2], [2, 202], [202, 102], [-150, 62], [250, 2], [-250, -102]].map(([x, z]) => [Math.floor(x / 4) * 4 + 2, Math.floor(z / 4) * 4 + 2]).find(([x, z]) => !w.nearSolid(x, z, 10) && w.terrainHeight(x, z) > 2);
  const i = Math.floor(L[0] / GRID), j = Math.floor(L[1] / GRID), y0 = w.terrainHeight(L[0], L[1]), yp = Math.ceil(y0 * 2) / 2;
  const [a, b, c] = await partida(S.PORT, 3, { x: L[0], y: y0, z: L[1], sep: 0 });
  const donde = (q, x, y, z) => { q.pos = [x, y, z]; q.send({ t: 'state', p: q.pos, r: 0, s: 'ground', k: 0 }); };
  a.send({ t: 'fall', dmg: 30 }); b.send({ t: 'fall', dmg: 1 }); c.send({ t: 'fall', dmg: 30 }); donde(c, L[0], y0, L[1] + 14); await espera(150);
  const sl = a.inv.slots.findIndex((s) => s?.c === 'fogata');
  let m = null;
  for (const y of [yp, yp + 0.5, yp - 0.5]) { a.send({ t: 'trampa', slot: sl, piso: [i, j, y], cara: 1 }); m = await b.hasta((x) => x.t === 'trampa', 700); if (m) break; }
  const t0 = Date.now(); ok(m?.tr.c === 'fogata', 'la fogata se pone');
  await espera(5500);
  ok(a.inv.hp >= 78 && a.inv.hp <= 82, `cura ${FOGATA.CURA} por segundo al que está al lado (70 → ${a.inv.hp})`);
  ok(b.inv.hp === 100 && c.inv.hp === 70, 'no pasa de 100 ni cura a los de lejos');
  const f = await b.hasta((x) => x.t === 'trampaFuera', FOGATA.DURA);
  ok(f?.key === m.key && Math.abs(Date.now() - t0 - FOGATA.DURA) < 1500, `se apaga a los ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  a.send({ t: 'trampa', slot: a.inv.slots.findIndex((s) => s?.c === 'trampolin'), key: m.key, cara: 1 }); b.limpiar();
  ok(!!await b.hasta((x) => x.t === 'trampa' && x.key === m.key, 1500), 'y el piso queda libre para otra cosa');
  ok(!S.salida.includes('Error en'), 'sin errores en la consola' + (S.salida.match(/Error en[\s\S]{0,300}/)?.[0] || ''));
  S.cerrar();
}
console.log(mal ? `\n${mal} cosas MAL` : '\ntodo OK');
process.exit(mal ? 1 : 0);
