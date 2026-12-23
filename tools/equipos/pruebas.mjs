// Equipos contra el servidor de verdad: armarlos en la sala, sin fuego amigo, derribado, levantar, perder vida en el piso,
// eliminación del equipo entero, puestos y victoria. Uso: node tools/equipos/pruebas.mjs (~60 s). "todo OK" al final.
import { levantar, cliente, partida, espera } from '../util_servidor.mjs';
import { DERRIBADO, MODOS, repartirEquipos, mismoEquipo, claveEquipo, alLado } from '../../public/js/equipos.js';

let fallas = 0;
const parte = (titulo, fn) => (async () => {
  const l = [titulo], ok = (c, m) => { l.push(`${c ? '  ok ' : '  MAL'} ${m}`); if (!c) fallas++; };
  try { await fn(ok); } catch (e) { ok(false, e.stack); }
  console.log(l.join('\n'));
})();

await parte('Reparto', (ok) => {
  const J = (n, eq = 0, bot = false) => ({ id: n, eq, bot });
  let l = [1, 2, 3, 4, 5].map((n) => J(n)); repartirEquipos('duos', l);
  ok(l.map((p) => p.eq).join() === '1,1,2,2,3', `dúos: de a dos y el que sobra solo (${l.map((p) => p.eq)})`);
  l = [J(1, 2), J(2), J(3, 2), J(4)]; repartirEquipos('duos', l);
  ok(l.map((p) => p.eq).join() === '2,1,2,1', 'respeta a los que ya se eligieron');
  l = [J(1, 1), J(2, 1), J(3, 1), J(4, 2)]; repartirEquipos('duos', l);
  ok(l[0].eq === 1 && l[1].eq === 1 && l[2].eq === 2, 'de escuadrones a dúos, el que no entra pasa a otro');
  l = [J(1), J(2, 0, true), J(3, 0, true)]; repartirEquipos('escuadrones', l);
  ok(l[0].eq !== l[1].eq && l[1].eq === l[2].eq, 'los bots no entran al equipo de una persona');
  repartirEquipos('solos', l);
  ok(l.every((p) => p.eq === 0) && claveEquipo('solos', l[0]) !== claveEquipo('solos', l[1]) && !mismoEquipo('solos', l[0], l[1]), 'en solos no hay equipos');
  ok(MODOS.length === 3 && alLado([0, 0, 0], [1, 0, 1]) && !alLado([0, 0, 0], [3, 0, 0]), 'al lado: a menos de 2,4 m');
});

const enc = (c, f) => c.hasta(f, 3000);
// a le tira a b con el rifle hasta que se quede sin vida (o n tiros)
let nT = 0;
async function tirarle(a, b, n = 12, listo = () => false) {
  const slot = a.inv.slots.findIndex((x) => x?.w === 'rifle');
  a.send({ t: 'sel', slot }); await espera(420);
  for (let k = 0; k < n && !listo(); k++) { a.send({ t: 'shoot', n: ++nT, slot, from: a.pos, to: b.pos, hits: [{ pid: b.id, n: 1, nh: 0 }] }); await espera(190); }
}

// cada parte levanta su servidor: van todas a la vez
await Promise.all([
parte('Sala', async (ok) => {
  const S = await levantar();
  const a = await cliente(S.PORT); a.send({ t: 'create', name: 'A' });
  const code = (await a.hasta((m) => m.t === 'welcome')).room.code;
  const b = await cliente(S.PORT); b.send({ t: 'join', code, name: 'B' }); await b.hasta((m) => m.t === 'welcome');
  const c = await cliente(S.PORT); c.send({ t: 'join', code, name: 'C' }); await c.hasta((m) => m.t === 'welcome');
  await espera(80); a.limpiar(); b.send({ t: 'modo', modo: 'duos' }); await espera(120);
  ok(!a.de('room').length, 'solo el anfitrión cambia el modo');
  a.send({ t: 'modo', modo: 'duos' });
  let r = (await enc(a, (m) => m.t === 'room'))?.room;
  ok(r?.modo === 'duos' && r.players.map((p) => p.eq).join() === '1,1,2', 'dúos: arma los equipos solo');
  a.limpiar(); c.send({ t: 'equipo', eq: 1 }); await espera(120);
  ok(!a.de('room').length, 'no se entra a un equipo lleno');
  b.send({ t: 'equipo', eq: 2 });
  r = (await enc(a, (m) => m.t === 'room'))?.room;
  ok(r?.players.map((p) => p.eq).join() === '1,2,2', 'uno se pasa de equipo');
  for (const x of [a, b, c]) x.ws.close(); S.cerrar();
}),

parte('Dúos', async (ok) => {
  const S = await levantar({ SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' });
  const [a, b, c, d] = await partida(S.PORT, 4, { sep: 1.5, modo: 'duos' });
  ok(a.partida.room.players.map((p) => p.eq).join() === '1,1,2,2', 'dos contra dos');
  ok((await enc(b, (m) => m.t === 'equipo'))?.l.length === 2, 'llega la vida del equipo');
  // sin fuego amigo
  a.limpiar(); b.limpiar();
  await tirarle(a, b, 3);
  ok(b.inv.hp === 100 && !a.de('hitConfirm').length, 'a un compañero no se le hace daño');
  
  // las marcas del mapa son del equipo
  for (const x of [a, b, c, d]) x.limpiar();
  a.send({ t: 'marca', p: [5, 5, 5] }); await espera(150);
  ok(b.de('marca').length === 1 && !c.de('marca').length, 'las marcas del mapa las ve solo el equipo');
  // derribado
  await tirarle(c, a, 14, () => a.inv.caido);
  const der = await enc(d, (m) => m.t === 'derribo');
  ok(der?.id === a.id && der.by === c.id && a.inv.caido && a.inv.hp > 90 && !d.de('death').length, 'sin vida y con un compañero en pie queda derribado');
  ok(c.de('hitConfirm').at(-1).cayo && !c.de('hitConfirm').at(-1).mato, 'al que tiró le avisa que lo derribó');
  const eq = await enc(b, (m) => m.t === 'equipo' && m.l.some((x) => x[0] === a.id && x[3] === 1));
  ok(!!eq, 'el compañero lo ve en su lista');
  c.limpiar(); await tirarle(a, c, 2);
  ok(c.inv.hp === 100, 'derribado no puede tirar');
  const v1 = a.inv.hp; await espera(1500);
  ok(a.inv.hp < v1, `pierde vida de a poco (${v1} → ${a.inv.hp})`);
  // levantar
  d.send({ t: 'levantar', id: a.id }); await espera(120);
  ok(!d.de('levantando').length, 'un rival no lo puede levantar');
  b.send({ t: 'levantar', id: a.id });
  const lev = await enc(c, (m) => m.t === 'levantando');
  ok(lev?.id === a.id && lev.by === b.id && lev.dura === DERRIBADO.levantar, 'un compañero empieza a levantarlo');
  await espera(700); const v2 = a.inv.hp; await espera(1200);
  ok(a.inv.hp === v2, 'mientras tanto no pierde vida');
  c.limpiar(); b.send({ t: 'reload', slot: 0 });
  ok((await enc(c, (m) => m.t === 'levantando'))?.by === null, 'hacer otra cosa lo corta');
  c.limpiar(); b.send({ t: 'levantar', id: a.id }); await espera(200); b.send({ t: 'state', p: [b.pos[0] + 6, b.pos[1], b.pos[2]], r: 0, s: 'ground' });
  ok(!!(await enc(c, (m) => m.t === 'levantando' && m.by === null)), 'alejarse también');
  b.send({ t: 'state', p: b.pos, r: 0, s: 'ground' }); await espera(60); c.limpiar();
  const t0 = Date.now(); b.send({ t: 'levantar', id: a.id });
  const arriba = await c.hasta((m) => m.t === 'levantado', DERRIBADO.levantar * 1000 + 2000), tardo = (Date.now() - t0) / 1000;
  ok(arriba?.id === a.id && Math.abs(tardo - DERRIBADO.levantar) < 0.6, `a los ${tardo.toFixed(1)} s se levanta`);
  await espera(80);
  ok(!a.inv.caido && a.inv.hp === DERRIBADO.queda, `con ${a.inv.hp} de vida`);
  // rematar: la eliminación es de quien lo derribó
  for (const x of [a, b, c, d]) x.limpiar();
  await tirarle(d, a, 8, () => a.inv.caido);
  await tirarle(c, a, 14, () => c.de('death').length);
  const m1 = (await enc(b, (m) => m.t === 'death'));
  ok(m1?.id === a.id && m1.by === d.id && m1.sigue === 1 && m1.puesto === undefined, 'rematado: cuenta para el que lo derribó y su equipo sigue');
  // el último del equipo no queda derribado: cae el equipo entero y termina la partida
  for (const x of [a, b, c, d]) x.limpiar();
  await tirarle(c, b, 30, () => c.de('death').length);
  const m2 = await enc(a, (m) => m.t === 'death' && m.id === b.id), fuera = await enc(a, (m) => m.t === 'equipoFuera');
  ok(m2?.puesto === 2 && m2.total === 2 && fuera?.ids.join() === String(a.id) && fuera.puesto === 2, 'el último en pie cae de una, y el equipo queda segundo');
  const fin = await enc(a, (m) => m.t === 'matchEnd');
  ok(fin?.ganan?.sort().join() === [c.id, d.id].sort().join() && fin.tabla.filter((p) => p.puesto === 1).length === 2 && fin.tabla.filter((p) => p.puesto === 2).length === 2, 'gana el otro dúo, los dos con el puesto 1');
  ok(!S.salida.includes('Error en'), 'sin errores en la consola' + (S.salida.match(/Error en[\s\S]{0,300}/)?.[0] || ''));
  for (const x of [a, b, c, d]) x.ws.close(); S.cerrar();
}),

parte('Escuadrones', async (ok) => {
  const S = await levantar({ SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' });
  const cs = await partida(S.PORT, 5, { sep: 1.2, modo: 'escuadrones' }), [a, b, c, d, e] = cs;
  const fall = (x) => x.send({ t: 'fall', dmg: 100 });
  fall(a); fall(b); await espera(150); fall(c); await espera(150);
  ok(e.de('derribo').length === 3 && !e.de('death').length, 'caen tres y siguen en el piso');
  d.send({ t: 'levantar', id: c.id }); await espera(150);
  ok(e.de('levantando').length === 1, 'el cuarto levanta a uno');
  fall(d); await espera(300);
  const m = e.de('death');
  ok(m.length === 4 && m.every((x) => x.puesto === 2 && x.sigue === undefined), `cae el último y quedan todos eliminados (${m.map((x) => `${x.id}:${x.puesto}`)})`);
  const fin = await enc(e, (x) => x.t === 'matchEnd');
  ok(fin?.winner === e.id && e.msgs.findIndex((x) => x.t === 'matchEnd') > e.msgs.findLastIndex((x) => x.t === 'death'), 'gana el otro equipo, después de avisar todas');
  for (const x of cs) x.ws.close(); S.cerrar();
}),

parte('En el piso', async (ok) => {
  // se desangra solo; y si el compañero se va, el derribado cae
  const S = await levantar({ SF_JUGADORES_MAPA: '30' });
  const cs = await partida(S.PORT, 6, { sep: 1.2, modo: 'duos' }), [a, b, c, d, e] = cs;
  a.send({ t: 'fall', dmg: 100 }); c.send({ t: 'fall', dmg: 100 }); await espera(300);
  d.ws.close(); await espera(300);
  ok(e.de('death').some((m) => m.id === c.id && m.puesto === 3), 'si el compañero se va, el derribado queda eliminado');
  const t0 = Date.now(), m = await e.hasta((x) => x.t === 'death' && x.id === a.id, 56000), seg = (Date.now() - t0) / 1000;
  ok(m && Math.abs(seg - DERRIBADO.vida / DERRIBADO.sangra) < 4 && m.sigue === 1, `sin ayuda se queda sin vida a los ${seg.toFixed(0)} s`);
  ok(!S.salida.includes('Error en'), 'sin errores en la consola' + (S.salida.match(/Error en[\s\S]{0,300}/)?.[0] || ''));
  for (const x of cs) x.ws.close(); S.cerrar();
}),
]);
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
