// Granadas, suministros y tormenta final, en Node y contra el servidor de verdad (sin navegador).
// Uso: node tools/granadas/pruebas.mjs  (menos de 1 min). Tiene que terminar con "todo OK".
import { World } from '../../public/js/world.js';
import { Solidos } from '../../public/js/colision.js';
import { BOLA, camino, cruce, nuevaBola, pasoBola, tapado, velocidadTiro } from '../../public/js/lanzables.js';
import { CONSUMABLES, GRID, SUMINISTRO, WEAPONS, lootSuministro, structKey } from '../../public/js/items.js';
import { alturaSuministro, planearSuministros } from '../../public/js/suministros.js';
import { planearPartida } from '../../public/js/zonaJuego.js';
import { levantar, partida, espera } from '../util_servidor.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const G = CONSUMABLES.granada.tira, I = CONSUMABLES.impulso.tira;
const azar = ((s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(7);

console.log('Vuelo y rebote');
const real = new World(1, 1200), world = real;
{
  // el terreno solo, sin árboles ni casas, en un lugar llano
  const world = real.copia();
  world.circles = []; world.sol = new Solidos();
  let L = null;
  for (let k = 0; k < 9000 && !L; k++) {
    const x = (azar() - 0.5) * 700, z = (azar() - 0.5) * 700, h = world.terrainHeight(x, z);
    if (h > 2 && [[0, 0], [15, 0], [30, 0], [45, 0], [0, 6]].every(([i, j]) => Math.abs(world.terrainHeight(x + i, z + j) - h) < 1.5 && world.slopeAt(x + i, z + j) < 0.1)) L = { x, z, h };
  }
  const tiro = (g) => { const a = g * Math.PI / 180; return velocidadTiro(Math.cos(a), Math.sin(a), 0); };
  const largo = (g) => { const { puntos } = camino(world, [L.x, L.h + 1.6, L.z], tiro(g), G); const p = puntos.at(-1); return Math.hypot(p[0] - L.x, p[2] - L.z); };
  ok(largo(0) > 8 && largo(35) > 28 && largo(35) < 50, `mirando derecho cae a ${largo(0).toFixed(0)} m y para arriba a ${largo(35).toFixed(0)} m`);
  // se tira contra el piso: rebota cada vez menos y queda quieta
  const b = nuevaBola([L.x, L.h + 1.6, L.z], tiro(20), { mecha: 12 }), golpes = [];
  while (b.t < b.fin) { const f = pasoBola(world, b); if (f) golpes.push(f); }
  const piso = world.terrainHeight(b.x, b.z);
  ok(golpes.length >= 2 && golpes.at(-1) < golpes[0] && Math.abs(b.y - piso - BOLA.RADIO) < 0.05 && Math.hypot(b.vx, b.vz) < 1, `pica ${golpes.length} veces y se queda en el piso`);
  // contra una pared construida
  const w = world.copia(), i = Math.floor(L.x / GRID) + 1, j = Math.floor(L.z / GRID);
  const pared = { type: 'pared', i, j, y: L.h, dir: 3, mat: 'madera', hp: 150, max: 150, e: 0, owner: 1 }; pared.key = structKey(pared);
  w.addStruct(pared);
  const c = nuevaBola([L.x - 3, L.h + 1.6, j * GRID + 2], [20, 1, 0], { mecha: 2 });
  let paso = -Infinity; while (c.t < c.fin) { pasoBola(w, c); paso = Math.max(paso, c.x); }
  ok(paso < i * GRID && c.x < i * GRID - 1, 'una pared la devuelve');
  ok(tapado(w, { x: i * GRID - 1, y: L.h + 1, z: j * GRID + 2 }, { x: i * GRID + 1, y: L.h + 1, z: j * GRID + 2 }), 'una pared tapa una explosión');
  w.removeStruct(pared.key);
  ok(!tapado(w, { x: i * GRID - 1, y: L.h + 1, z: j * GRID + 2 }, { x: i * GRID + 1, y: L.h + 1, z: j * GRID + 2 }), 'y sin pared, no');
  // piso construido: se apoya arriba, y desde abajo no lo atraviesa
  const losa = { type: 'piso', i, j, y: L.h + 4, dir: 0, mat: 'madera', hp: 150, max: 150, e: 0, owner: 1 }; losa.key = structKey(losa);
  w.addStruct(losa);
  const d = nuevaBola([i * GRID + 2, L.h + 8, j * GRID + 2], [0, 0, 0], { mecha: 5 }); while (d.t < d.fin) pasoBola(w, d);
  const e = nuevaBola([i * GRID + 2, L.h + 1.5, j * GRID + 2], [0, 22, 0], { mecha: 1 }); let alto = 0; while (e.t < e.fin) { pasoBola(w, e); alto = Math.max(alto, e.y); }
  ok(Math.abs(d.y - L.h - 4 - BOLA.RADIO) < 0.06, 'queda arriba de un piso construido');
  ok(alto < L.h + 4, 'y tirada desde abajo pega en el techo');
}
{
  // muchas tiradas al azar entre las casas: nunca atraviesa un sólido ni se cae del mundo, y no cuesta casi nada
  let mal = 0, n = 0; const t0 = performance.now();
  for (let k = 0; k < 400; k++) {
    const s = world.lootSpots[Math.floor(azar() * world.lootSpots.length)], a = azar() * 6.28, u = azar() * 1.2 - 0.3;
    const b = nuevaBola([s.x, s.y + 1.5, s.z], velocidadTiro(Math.cos(a) * Math.cos(u), Math.sin(u), Math.sin(a) * Math.cos(u)), G);
    while (b.t < b.fin) { pasoBola(world, b); n++; }
    let dentro = false;
    world.sol.near(b.x, b.z, 0.2, (o) => { if (!o.dead && !o.cyl && !o.up && b.x > o.x0 + 0.02 && b.x < o.x1 - 0.02 && b.y > o.y0 + 0.02 && b.y < o.y1 - 0.02 && b.z > o.z0 + 0.02 && b.z < o.z1 - 0.02) dentro = true; });
    if (dentro || b.y < world.terrainHeight(b.x, b.z) - 0.05) mal++;
  }
  const ms = (performance.now() - t0) / 400;
  ok(mal === 0, `400 tiradas adentro y alrededor de las casas: ${mal} terminaron metidas en algo`);
  ok(ms < 4, `simular una granada entera cuesta ${ms.toFixed(2)} ms`);
}

console.log('Suministros');
{
  let mal = 0, n = 0;
  for (let k = 0; k < 60; k++) {
    const pl = planearPartida(world, [2, 6, 12, 24][k % 4], { rand: azar }), l = planearSuministros(world, pl.fases, pl.mapa.entera, azar);
    n += l.length;
    if (l.length < 2) mal++;
    for (const s of l) {
      const sig = pl.fases.find((f, i) => i && f.t > s.t && f.r < pl.fases[i - 1].r);
      if (Math.hypot(s.x - sig.x, s.z - sig.z) > sig.r || world.terrainHeight(s.x, s.z) < 0.5 || world.groundHeight(s.x, s.z) > world.terrainHeight(s.x, s.z) + 0.4) mal++;
    }
  }
  ok(!mal, `${n} suministros en 60 partidas: todos en tierra despejada y adentro de la zona que sigue`);
  let bien = true;
  for (let k = 0; k < 300; k++) { const l = lootSuministro(azar); bien &&= l[0].kind === 'weapon' && l[0].rarity >= 3 && WEAPONS[l[0].w].rarities.includes(l[0].rarity) && l[1].a === WEAPONS[l[0].w].ammo; }
  ok(bien, 'siempre traen un arma épica o legendaria con su munición');
}

console.log('En el servidor');
{
  const S = await levantar({ SF_ARMAS: '7', SF_JUGADORES_MAPA: '30' });
  const [a, b] = await partida(S.PORT, 2, { sep: 30, y: 200 });
  const donde = (c, p, k = 0) => { c.pos = p; c.send({ t: 'state', p, r: 0, s: 'ground', k }); };
  const slot = (c, x) => c.inv.slots.findIndex((s) => s?.c === x);
  // un lugar llano cerca, con b parado al lado
  let L = null;
  for (let k = 0; k < 4000 && !L; k++) {
    const x = (azar() - 0.5) * 400, z = (azar() - 0.5) * 400, h = world.terrainHeight(x, z);
    if (h > 2 && world.slopeAt(x, z) < 0.05 && Math.abs(world.groundHeight(x, z) - h) < 0.01 && !world.circles.some((c) => Math.hypot(c.x - x, c.z - z) < 14) && !world.sol.list.some((s) => s.x1 > x - 14 && s.x0 < x + 14 && s.z1 > z - 14 && s.z0 < z + 14)) L = [x, h, z].map((v) => +v.toFixed(2));
  }
  donde(a, [L[0] - 9, L[1], L[2]]); donde(b, L); await espera(150);
  const quieta = [0, 0, 0];
  const tirar = (c, x, from, v) => c.send({ t: 'lanzar', slot: slot(c, x), from, v });
  await espera(900);
  a.limpiar(); b.limpiar();
  tirar(a, 'granada', [L[0] - 8.5, L[1] + 1.5, L[2]], [6.5, 6, 0]);
  const ida = await b.hasta((m) => m.t === 'granada');
  ok(ida && ida.c === 'granada' && ida.by === a.id && a.inv.slots[slot(a, 'granada')].count === 5, 'la granada sale, se la ve en los demás y se gasta una');
  const t0 = Date.now(), pum = await b.hasta((m) => m.t === 'boom', 5000), dt = (Date.now() - t0) / 1000;
  ok(pum && pum.g === ida.id && Math.abs(dt - G.mecha) < 0.35, `explota a los ${dt.toFixed(1)} s`);
  await espera(120);
  const h = a.de('hitConfirm')[0], d = Math.hypot(pum.at[0] - L[0], pum.at[2] - L[2]);
  ok(h?.id === b.id && h.dmg > 40 && h.dmg <= 100 && Math.abs(b.inv.hp - (100 - h.dmg)) <= 1, `a ${d.toFixed(1)} m saca ${h?.dmg}`);
  // de lejos no se puede inventar desde dónde sale ni con cuánta fuerza
  a.limpiar();
  tirar(a, 'granada', [L[0] + 30, L[1] + 1, L[2]], quieta); await espera(900); tirar(a, 'granada', [L[0] - 8, L[1] + 1, L[2]], [80, 0, 0]); await espera(200);
  ok(!a.de('granada').length && a.inv.slots[slot(a, 'granada')].count === 5, 'no vale tirarla desde lejos ni más fuerte');
  // impulso: manda a volar, sin daño, y la caída no lastima
  const antes = b.inv.hp;
  await espera(900); a.limpiar(); b.limpiar();
  tirar(a, 'impulso', [L[0] - 7.5, L[1] + 1.5, L[2]], [6, 5, 0]);
  const e = await b.hasta((m) => m.t === 'empujon', 5000);
  ok(e && e.v[1] > 8 && e.v[0] > 0 && Math.hypot(...e.v) <= I.empuja + 0.1, `el impulso empuja a ${e && Math.hypot(...e.v).toFixed(0)} m/s, hacia afuera y para arriba`);
  donde(b, [L[0], L[1] + 40, L[2]], 8); await espera(150); donde(b, L); await espera(250);
  ok(b.inv.hp === antes && !b.de('death').length, 'y caer después de volar no lastima');
  donde(b, [L[0], L[1] + 14.4, L[2]], 8); await espera(150); donde(b, L); await espera(250);
  ok(b.inv.hp < antes, 'pero la caída siguiente sí');
  a.ws.close(); b.ws.close(); S.cerrar();
}
{
  // la tormenta diez veces más rápido: los suministros aparecen, caen, se bajan a tiros y se abren
  const S = await levantar({ SF_ARMAS: '3', SF_JUGADORES_MAPA: '30', SF_TORMENTA: '0.1' });
  const [a, b] = await partida(S.PORT, 2, { sep: 5, y: 60 });
  const s = (await a.hasta((m) => m.t === 'suministro' && m.nuevo, 25000))?.s;
  ok(s && s.globo && s.y0 - s.piso === SUMINISTRO.alto && s.v === SUMINISTRO.baja, 'aparece un suministro con su globo');
  const rifle = a.inv.slots.findIndex((x) => x?.w === 'rifle'), pos = [s.x + 2, +world.groundHeight(s.x + 2, s.z).toFixed(2), s.z];
  a.send({ t: 'state', p: pos, r: 0, s: 'ground' }); b.send({ t: 'state', p: pos, r: 0, s: 'ground' }); a.send({ t: 'sel', slot: rifle }); await espera(500);
  a.send({ t: 'sumStart', id: s.id }); await espera(100);
  let pum = null;
  for (let k = 1; k < 14 && !pum; k++) { a.send({ t: 'shoot', n: k, slot: rifle, from: pos, to: [s.x, pos[1] + 100, s.z], hits: [{ sum: s.id, n: 1 }] }); await espera(190); pum = a.de('suministro').find((m) => m.pum); }
  ok(pum && !pum.s.globo && pum.s.v === SUMINISTRO.cae, 'a tiros se rompe el globo y cae de golpe');
  await espera((alturaSuministro(pum.s, Date.now()) - pum.s.piso) / SUMINISTRO.cae * 1000 + 300);
  a.limpiar(); a.send({ t: 'sum', id: s.id }); await espera(150);
  ok(!a.de('suministro').length, 'no se abre sin mantener la tecla');
  a.send({ t: 'sumStart', id: s.id }); await espera(SUMINISTRO.abrir * 1000); a.send({ t: 'sum', id: s.id });
  const abre = await a.hasta((m) => m.t === 'suministro' && m.s.ab), cosas = (await a.hasta((m) => m.t === 'itemsAdd'))?.items;
  ok(abre && cosas?.some((x) => x.kind === 'weapon' && x.rarity >= 3), 'al abrirlo salta el arma con lo demás');
  ok(!S.salida.includes('Error en'), 'sin errores en la consola' + (S.salida.match(/Error en[\s\S]{0,300}/)?.[0] || ''));
  a.ws.close(); b.ws.close(); S.cerrar();
}

console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
