// Las islas chicas armadas de a poco (servidor/islas.js y World.pasos()): que salgan iguales a las armadas de una (el
// navegador las arma de una), que ningún paso sea largo y que empezar una partida no frene a las demás.
// Uso: node tools/red/islas.mjs → tiene que terminar con "todo OK". ~10 s.
import { World } from '../../public/js/world.js';
import { planearPartida } from '../../public/js/zonaJuego.js';
import { crearIslas } from '../../servidor/islas.js';
import { levantar, cliente, espera } from '../util_servidor.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const entera = new World(0, 1200);
const lo = (w) => JSON.stringify([[...w.heights], w.trees, w.bushes, w.rocks, w.cacti, w.chestSpots, w.lootSpots, w.autoSpawns, w.sol.list, w.piezas.length, w.pois]);

console.log('De a poco y de una, lo mismo');
for (const n of [2, 8, 15]) {
  const { isla } = planearPartida(entera, n, { altura: 150 }).mapa;
  const w = new World(0, 1200, isla, true), t = [];
  let a = performance.now();
  for (const _ of w.pasos()) { t.push(performance.now() - a); a = performance.now(); } // eslint-disable-line no-unused-vars
  t.sort((x, y) => x - y);
  ok(lo(w) === lo(new World(0, 1200, isla)), `isla para ${n}: igual (${t.length} pasos, el 99 % en menos de ${t[Math.floor(t.length * 0.99)].toFixed(1)} ms)`);
  ok(t.length > 150, 'son muchos pasos cortos');
}

console.log('Preparar en el lobby');
{
  let reloj = 0, planes = 0;
  const sala = (n) => ({ phase: 'lobby', n });
  const I = crearIslas({ tam: 1200, contar: (r) => r.n, planear: (r, n) => { planes++; return planearPartida(entera, n, { altura: 150 }); }, ahora: () => reloj });
  const a = sala(3);
  I.esperar(a); reloj += 1000; a.n = 4; I.esperar(a); reloj += 1000; I.esperar(a);
  ok(!a.prep && !planes, 'mientras siguen entrando no arma nada');
  reloj += 1000; I.esperar(a);
  ok(a.prep?.n === 4 && planes === 1, 'cuando se quedan quietos, arma la de 4');
  for (let k = 0; k < 200 && !a.prep.lista; k++) await espera(50);
  let siguio = 0;
  ok(I.empezar(a, () => { siguio++; }) && siguio === 1, 'ya lista: la partida empieza en el momento');
  const u = I.usar(a);
  ok(JSON.stringify(u.world.isla) === JSON.stringify(u.plan.mapa.isla) && u.world.trees.length > 0 && !a.prep, 'y se usa esa');
  a.n = 5; const f = I.empezar(a, () => { siguio++; });
  ok(!f && siguio === 1, 'sin preparar: avisa que falta');
  for (let k = 0; k < 200 && siguio < 2; k++) await espera(20);
  ok(siguio === 2 && I.usar(a).world.trees.length > 0, 'y sigue apenas está');
  const b = sala(2); I.empezar(b, () => { siguio++; }); I.olvidar(b); await espera(600);
  ok(siguio === 2, 'si la sala se cierra en el medio, no empieza nada');
  const muchas = Array.from({ length: 7 }, () => sala(2));
  for (const s of muchas) I.esperar(s); reloj += 2000; for (const s of muchas) I.esperar(s);
  ok(muchas.filter((s) => s.prep).length === 4, 'guarda 4 como mucho (memoria)');
  I.olvidar(muchas[0]); I.esperar(muchas[6]);
  ok(!!muchas[6].prep, 'y al irse una entra otra');
  const solo = sala(1); ok(I.empezar(solo, () => {}) && I.usar(solo).world === null, 'uno solo: la isla entera, que ya está');
  for (const s of muchas) I.olvidar(s);
}

console.log('Con el servidor de verdad');
{
  const s = await levantar(), a = await cliente(s.PORT), b = await cliente(s.PORT), otro = await cliente(s.PORT);
  await espera(800);
  a.send({ t: 'create', name: 'A' });
  const w = await a.hasta((m) => m.t === 'welcome');
  b.send({ t: 'join', code: w.room.code, name: 'B' }); await b.hasta((m) => m.t === 'welcome');
  const pings = []; otro.ws.on('pong', (d) => pings.push(performance.now() - Number(String(d))));
  const reloj = setInterval(() => otro.ws.ping(String(performance.now())), 5);
  await espera(50);
  a.send({ t: 'start' }); a.send({ t: 'start' });
  const m = await b.hasta((x) => x.t === 'matchStart', 8000);
  clearInterval(reloj); await espera(100);
  ok(m && a.de('armando').length === 1, 'empezar de una avisa "armando" y después arranca');
  ok(a.de('matchStart').length === 1, 'tocar Empezar dos veces arranca una sola partida');
  ok(Math.max(...pings) < 100, `mientras tanto el servidor le contesta a otro en ${Math.max(...pings).toFixed(0)} ms como mucho`);
  const isla = m.room.mapa.isla, W = new World(0, 1200, isla);
  const cerca = (o) => W.lootSpots.some((q) => Math.hypot(o.x - q.x, o.z - q.z) < 1.5 && Math.abs(o.y - q.y) < 1.5);
  ok(isla && m.snap.items.length > 0 && m.snap.items.every(cerca) && m.snap.autos.length === W.autoSpawns.length, `y los ${m.snap.items.length} objetos y ${m.snap.autos.length} autos están donde los pone el navegador`);
  ok(!/rror/.test(s.salida), 'sin errores en el servidor');
  s.cerrar();
}
console.log(fallas ? `\n${fallas} FALLAS` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
