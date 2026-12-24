// Las rondas que no son de correr (Memotest, Paredón, La Cola del Zorro) y La Marea Dulce: las reglas sueltas y dos partidas contra el servidor.
//   node tools/obstaculos/rondas.mjs   (~40 s) → tiene que terminar con "todo OK"
import { levantar } from '../util_servidor.mjs';
import { crearMundo, crearCorredor, mover } from '../../public/juegos/obstaculos/js/fisica.js';
import { crearRecorrido, RECORRIDOS, mareaEn, memoEn, DIBUJOS } from '../../public/juegos/obstaculos/js/recorridos.js';
import { elegirRecorridos, planRondas } from '../../public/juegos/obstaculos/js/reglas.js';
import { persona } from './servidor.mjs';

let mal = 0;
const ok = (c, q) => { console.log(`${c ? '  ok ' : 'FALLA'} ${q}`); if (!c) mal++; };
const quieto = (R, x, z, hasta, ent = {}) => { const M = crearMundo(R), j = crearCorredor(x, 0, z); for (let t = 1 / 30; t < hasta; t += 1 / 30) { mover(M, j, { x: 0, z: 0, ...ent }, t, 1 / 30); if (j.y < R.vacio) return t; } return 0; };

{ // en todas las partidas hay una ronda distinta entre la primera y la final, y no se repite ninguna
  let bien = true; const salen = new Set();
  for (let i = 0; i < 400; i++) for (const n of [6, 24]) { const l = elegirRecorridos(RECORRIDOS, planRondas(n)); l.forEach((k) => salen.add(k)); if (new Set(l).size !== l.length || RECORRIDOS[l[0]].tipo !== 'carrera' || !RECORRIDOS[l.at(-1)].final || l.slice(1, -1).filter((k) => RECORRIDOS[k].tipo === 'aguante').length !== 1) bien = false; }
  ok(bien && salen.size === Object.keys(RECORRIDOS).length, `cada partida mezcla rondas y salen los ${salen.size} recorridos`);
}
for (const s of [1, 7, 40]) {
  const R = crearRecorrido('memotest', s), u = R.memo[0], p = (k) => R.cuerpos[R.memo.cuerpos[k]].p, buena = u.dibujos.indexOf(u.pide), mala = u.dibujos.findIndex((d) => d !== u.pide);
  ok(R.memo.every((m) => m.dibujos.length === 16 && m.dibujos.includes(m.pide) && m.dibujos.every((d) => DIBUJOS[d]) && m.cae - m.pregunta > 3), `memotest ${s}: ${R.memo.length} turnos, siempre hay a dónde ir y más de 3 s para llegar`);
  ok(!quieto(R, p(buena)[0], p(buena)[2], u.vuelve) && quieto(R, p(mala)[0], p(mala)[2], u.vuelve + 2) > u.cae, 'la baldosa buena aguanta y la otra se cae');
  ok(memoEn(R, u.desde + 1).etapa === 'mira' && memoEn(R, u.pregunta + 1).etapa === 'busca' && memoEn(R, u.cae + 1).etapa === 'cae', 'mira, busca y cae en orden');
}
for (const s of [1, 7, 40]) {
  const R = crearRecorrido('paredon', s), m = R.muros[0], cerrado = [...Array(10).keys()].map((c) => (c + 0.5 - 5) * 2.4).find((x) => !m.pasos.some((q) => Math.abs(q[0] - x) < 2.5)), abierto = m.pasos.find((q) => m.pasos.some((w) => Math.abs(w[0] - q[0] - 2.4) < 0.1));
  ok(R.muros.every((q) => q.pasos.length), `paredón ${s}: las ${R.muros.length} paredes tienen por dónde pasar`);
  ok(!quieto(R, abierto[0] + 1.2, 2, m.llega + 4) && quieto(R, cerrado, 2, m.llega + 6) > 0, 'en el hueco no pasa nada y contra la pared te lleva hasta el borde');
}
{ const R = crearRecorrido('marea', 1); ok(mareaEn(R, 0) < -10 && mareaEn(R, 40) < R.meta.p[1] - 15 && mareaEn(R, 100) > R.meta.p[1], `la marea arranca abajo y tapa la meta (${R.meta.p[1].toFixed(0)} m) antes de los 100 s`); }

const s = await levantar({ SF_TROPEZON_RAPIDO: '0.06', SF_TROPEZON: 'marea,memotest,paredon', SF_TROPEZON_AGUANTE: '16' });
const [a, q] = [await persona(s.PORT), await persona(s.PORT, { corre: false })];
a.manda({ t: 'crear', nombre: 'Ana' }); await a.hasta((m) => m.t === 'hola');
q.manda({ t: 'unirse', codigo: a.codigo, nombre: 'Quieto' }); await q.hasta((m) => m.t === 'hola');
a.manda({ t: 'opciones', total: 12, dif: 'facil' }); a.manda({ t: 'empezar' });
const r1 = await a.hasta((m) => m.t === 'finRonda', 100000);
ok(r1 && r1.pasan.length >= 5, `la marea termina con ${r1?.pasan.length} clasificados`);
ok(r1?.quedan.includes(q.id), 'el que no se movió queda afuera');
const r2 = r1 && r1.pasan.includes(a.id) ? await a.hasta((m) => m.t === 'ronda' && m.id === 'memotest', 9000) : true;
ok(r2, 'después viene el memotest');
const pod = await a.hasta((m) => m.t === 'podio', 90000);
ok(pod && pod.orden.length === 12, 'llega al podio con los doce ordenados');
ok(!/Gran Tropezón:|Error/.test(s.salida), 'sin errores en el servidor'); if (/Error/.test(s.salida)) console.log(s.salida.slice(-800));
s.cerrar();

{ // La Cola del Zorro
  const s = await levantar({ SF_TROPEZON_RAPIDO: '0.06', SF_TROPEZON: 'cola,merienda', SF_TROPEZON_AGUANTE: '22' }), a = await persona(s.PORT, { corre: false });
  a.manda({ t: 'crear', nombre: 'Ana' }); await a.hasta((m) => m.t === 'hola');
  a.manda({ t: 'opciones', total: 16, dif: 'dificil' }); a.manda({ t: 'empezar' });
  const r = await a.hasta((m) => m.t === 'ronda', 9000);
  ok(r?.colas?.length === r?.clasifican && new Set(r.colas).size === r.colas.length, `hay tantas colas como lugares para pasar (${r?.colas?.length})`);
  const fin = await a.hasta((m) => m.t === 'finRonda', 40000), tienen = new Set(r.colas), pasadas = a.de('cola');
  let bien = true; for (const m of pasadas) { if (!tienen.delete(m.de) || tienen.has(m.a)) bien = false; tienen.add(m.a); }
  ok(bien && pasadas.length > 3, `las colas pasan de mano en mano sin perderse ninguna (${pasadas.length} robos en 22 s)`);
  ok(fin && fin.pasan.length === tienen.size && fin.pasan.every((id) => tienen.has(id)), 'pasan justo los que terminan con cola');
  ok(!a.de('cae').length, 'nadie queda afuera antes de tiempo');
  s.cerrar();
}
console.log(mal ? `${mal} fallas` : 'todo OK'); process.exit(mal ? 1 : 0);
