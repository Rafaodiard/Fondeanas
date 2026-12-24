// Volver a la partida en equipos, contra el servidor de verdad: cuándo, dónde, con qué, lo que acorta la espera, la tormenta
// avanzada, solos y el equipo eliminado entero. Uso: node tools/equipos/volver.mjs (~70 s). "todo OK" al final.
import { levantar, cliente, partida, espera } from '../util_servidor.mjs';
import { VUELTA, hayVuelta } from '../../public/js/equipos.js';
import { lugarVuelta } from '../../servidor/equipos.js';

let fallas = 0;
const parte = (titulo, fn) => (async () => {
  const l = [titulo], ok = (c, m) => { l.push(`${c ? '  ok ' : '  MAL'} ${m}`); if (!c) fallas++; };
  try { await fn(ok); } catch (e) { ok(false, e.stack); }
  console.log(l.join('\n'));
})();
let nT = 0;
async function tirarle(a, b, listo) {
  const slot = a.inv.slots.findIndex((x) => x?.w === 'rifle');
  a.send({ t: 'sel', slot }); await espera(420);
  for (let k = 0; k < 60 && !listo(); k++) {
    a.send({ t: 'shoot', n: ++nT, slot, from: a.pos, to: b.pos, hits: [{ pid: b.id, n: 1, nh: 0 }] }); await espera(190);
    if (k % 28 === 27) { a.send({ t: 'reload', slot }); await espera(2700); }
  }
}
const murio = (x, id) => () => x.de('death').some((m) => m.id === id);

await parte('Reglas', (ok) => {
  const storm = { start: 1000, phases: Array.from({ length: 11 }, (_, i) => ({ t: i * 10 })) };
  ok(hayVuelta('duos', storm, 1000) && !hayVuelta('duos', storm, 1000 + VUELTA.fase * 10000) && !hayVuelta('solos', storm, 1000), 'solo en equipos y hasta que la tormenta avanza');
  const mundo = { groundHeight: () => 5 }, J = (id, eq, o) => ({ id, eq, alive: true, state: 'ground', pos: [100, 5, 0], ...o });
  const room = { modo: 'escuadrones', world: mundo, players: new Map() };
  const a = J(1, 1, { alive: false }), b = J(2, 1), c = J(3, 1, { caido: {} }), d = J(4, 2);
  for (const p of [a, b, c, d]) room.players.set(p.id, p);
  const p = lugarVuelta(room, a, { x: 0, z: 0, r: 500 }), dist = Math.hypot(p[0] - 100, p[2]);
  ok(dist >= VUELTA.lejos[0] - 0.1 && dist <= VUELTA.lejos[1] + 0.1 && p[1] === 5 + VUELTA.alto, `aparece a ${dist.toFixed(0)} m del compañero en pie y ${VUELTA.alto} m arriba`);
  const q = lugarVuelta(room, a, { x: 0, z: 0, r: 40 });
  ok(Math.hypot(q[0], q[2]) <= 34.1, 'si el compañero está afuera de la zona, aparece adentro');
  b.state = 'bus'; ok(lugarVuelta(room, a, { x: 0, z: 0, r: 500 }) === null, 'con el compañero todavía en el bus, espera');
});

await Promise.all([
parte('Dúos', async (ok) => {
  const S = await levantar({ SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' });
  const [a, b, c, d] = await partida(S.PORT, 4, { sep: 1.5, modo: 'duos' });
  await tirarle(c, a, murio(c, a.id));
  const m = c.de('death').find((x) => x.id === a.id), t0 = Date.now();
  ok(m?.vuelve && Math.abs(m.vuelve - t0 - VUELTA.espera * 1000) < 700, `al eliminado le avisa que vuelve en ${VUELTA.espera} s`);
  // el compañero elimina a uno: vuelve antes
  a.limpiar();
  await tirarle(b, d, murio(b, d.id));
  const v = a.de('vuelve').at(-1);
  ok(v?.id === a.id && Math.abs(v.en - (m.vuelve - VUELTA.baja * 1000)) < 5, `una eliminación del compañero la acerca ${VUELTA.baja} s`);
  ok(!a.de('reaparece').length, 'todavía no volvió');
  const r = await a.hasta((x) => x.t === 'reaparece' && x.id === a.id, 32000), tardo = (Date.now() - t0) / 1000;
  ok(r && Math.abs(Date.now() - v.en) < 600, `vuelve a los ${tardo.toFixed(1)} s`);
  await espera(150);
  const cerca = Math.hypot(r.p[0] - b.pos[0], r.p[2] - b.pos[2]);
  ok(cerca < VUELTA.lejos[1] + 1 && r.p[1] > b.pos[1] + 60, `en el aire, a ${cerca.toFixed(0)} m del compañero`);
  ok(a.inv.hp === 100 && a.inv.shield === VUELTA.escudo && a.inv.slots[0], 'con vida, algo de escudo y un arma');
  const yo = r.players.find((x) => x.id === a.id), el = r.players.find((x) => x.id === b.id);
  ok(yo.alive && yo.state === 'falling' && el.kills === 1, 'los demás lo ven vivo y cayendo');
  a.limpiar(); b.limpiar();
  a.send({ t: 'state', p: [r.p[0], r.p[1] - 5, r.p[2]], r: 0, s: 'glider' }); await espera(200);
  ok(b.de('state').some((x) => x.id === a.id && x.s === 'glider'), 'y se puede mover');
  // el rival que también esperaba, vuelve; si cae el equipo entero ya no
  const r2 = await c.hasta((x) => x.t === 'reaparece' && x.id === d.id, 32000);
  ok(!!r2, 'el rival eliminado también vuelve');
  ok(!S.salida.includes('Error en'), 'sin errores en la consola' + (S.salida.match(/Error en[\s\S]{0,300}/)?.[0] || ''));
  for (const x of [a, b, c, d]) x.ws.close(); S.cerrar();
}),

parte('Equipo eliminado', async (ok) => {
  const S = await levantar({ SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' });
  const cs = await partida(S.PORT, 5, { sep: 1.5, modo: 'duos' }), [a, b, c, d, e] = cs;
  await tirarle(c, a, murio(c, a.id));
  ok(c.de('death')[0].vuelve > 0 && c.de('death')[0].puesto === undefined, 'uno espera para volver y todavía no tiene puesto');
  await tirarle(d, b, murio(c, b.id));
  const m = c.de('death').find((x) => x.id === b.id), t0 = Date.now();
  ok(m.puesto === 3 && !m.vuelve, 'cae el último: el equipo queda tercero y no vuelve nadie');
  await espera(VUELTA.espera * 1000 + 800);
  ok(!e.de('reaparece').length && Date.now() - t0 > 30000, 'el que esperaba tampoco');
  for (const x of cs) x.ws.close(); S.cerrar();
}),

parte('Solos y tormenta avanzada', async (ok) => {
  const S = await levantar({ SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' });
  const [a, b, c] = await partida(S.PORT, 3, { sep: 1.5 });
  await tirarle(a, b, murio(a, b.id));
  ok(a.de('death')[0] && !a.de('death')[0].vuelve, 'en solos no se vuelve');
  for (const x of [a, b, c]) x.ws.close(); S.cerrar();
  const T = await levantar({ SF_ARMAS: '1', SF_JUGADORES_MAPA: '30', SF_TORMENTA: '0.02' });
  const cs = await partida(T.PORT, 4, { sep: 1.5, modo: 'duos' });
  const x = cs[0], y = cs[2], storm = x.partida.room.storm || x.partida.snap.storm, hasta = storm.start + storm.phases[VUELTA.fase].t * 1000;
  await espera(Math.max(0, hasta - Date.now() + 200));
  const antes = y.de('death').length;
  await tirarle(y, x, () => y.de('death').length > antes);
  ok(y.de('death')[antes] && !y.de('death')[antes].vuelve, 'con la tormenta avanzada, tampoco en equipos');
  for (const q of cs) q.ws.close(); T.cerrar();
}),
]);
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
