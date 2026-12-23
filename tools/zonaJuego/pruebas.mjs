// Pruebas del mapa que se agranda o se achica según cuántos juegan (public/js/zonaJuego.js + server.js).
// Uso: node tools/zonaJuego/pruebas.mjs   (PARTIDAS=n cambia cuántas partidas al azar arma por cantidad de jugadores)
// 1) Con el mundo de verdad, para cada cantidad de jugadores arma muchas partidas y, con pocos jugadores, la isla chica
//    de cada una (new World(seed, size, mapa.isla)), y revisa: la isla crece con los jugadores; es tierra hasta su
//    radio y mar más allá; tiene al menos un pueblo entero, cofres y loot para todos; no queda nada (estructuras,
//    cofres, loot, árboles, autos) afuera de la isla; el primer círculo de la tormenta tapa toda la tierra; el bus la
//    cruza (arranca y termina sobre el mar); cada círculo queda adentro del anterior, el último en tierra, y el primero
//    dura lo que hace falta para caer y lootear. Con 1 jugador o con muchos, la isla entera como antes.
// 2) Con el servidor de verdad (WebSocket): una sala con bots arranca con la isla de su tamaño, todo el loot adentro
//    y ningún cofre abierto, y con SF_JUGADORES_MAPA se puede fijar el tamaño.
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';
import WebSocket from 'ws';
import { World } from '../../public/js/world.js';
import { planearPartida, radioZona, tamanoMapa, ISLA_RADIO, VEL_BUS } from '../../public/js/zonaJuego.js';
import { BOT_TOTALES } from '../../public/js/opcionesBots.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
let fallas = 0;
const ok = (c, msg) => { if (!c) { fallas++; console.log('  ✗ ' + msg); } return c; };
const PARTIDAS = Number(process.env.PARTIDAS) || 40;
const ISLAS = Number(process.env.ISLAS) || 8; // islas chicas que arma (y revisa) por cantidad de jugadores

// generador reproducible
function semilla(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

console.log('1) planear partidas con el mundo de verdad');
const world = new World(1, 1200);
const tierra = (x, z) => world.terrainHeight(x, z) > 0.3;
// fracción de tierra firme y de "no mar" (tierra o agua baja de la ciénaga) en un círculo
function fraccionTierra(x, z, r, h = 0.3) {
  let si = 0, n = 0;
  for (let i = 0; i < 300; i++) {
    const a = i * 2.399963, d = r * Math.sqrt((i + 0.5) / 300);
    n++; if (world.terrainHeight(x + Math.cos(a) * d, z + Math.sin(a) * d) > h) si++;
  }
  return si / n;
}
// distancia de un punto a la recta del bus
function aRecta(p, a, b) {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz);
  return Math.abs((p.x - a[0]) * dz - (p.z - a[2]) * dx) / L;
}

// Cada círculo adentro del anterior, en tierra al final, y la zona final corriéndose sin parar.
let torcidos = 0, armadas = 0;
function circulos(fases, tag, w = world) {
  const tierra = (x, z) => w.terrainHeight(x, z) > 0.3;
  for (let i = 1; i < fases.length; i++) {
    const a = fases[i - 1], b = fases[i], corre = Math.hypot(b.x - a.x, b.z - a.z);
    ok(b.t > a.t, `${tag}: fase ${i} no avanza en el tiempo`);
    ok(b.r <= a.r, `${tag}: fase ${i} crece`);
    // el anteúltimo se corre hasta su propio borde: ahí hay que moverse
    if (i === fases.length - 2) ok(corre <= a.r + 0.2, `${tag}: la zona final se corre ${corre.toFixed(0)} m con un radio de ${a.r}`);
    else ok(corre + b.r <= a.r + 0.2, `${tag}: el círculo ${i} se sale del anterior`);
    ok(b.dps >= a.dps, `${tag}: el daño baja en la fase ${i}`);
  }
  const f = fases.at(-1), [p0, p1, p2, p3] = [1, 3, 5, 7].map((i) => fases[i]);
  ok(tierra(f.x, f.z), `${tag}: el último círculo cae en el agua (${f.x.toFixed(0)}, ${f.z.toFixed(0)})`);
  ok(fases.at(-2).r === 8 && fases.at(-3).r !== fases.at(-2).r, `${tag}: la zona final no termina en 8 m moviéndose`);
  // que no se adivine: el segundo círculo no queda siempre en la recta que va del primero al último
  armadas++;
  const L = Math.hypot(p3.x - p0.x, p3.z - p0.z) || 1;
  if (Math.abs((p1.x - p0.x) * (p3.z - p0.z) - (p1.z - p0.z) * (p3.x - p0.x)) / L > 3 && p2) torcidos++;
}

let anterior = 0, areaAnterior = 0;
for (let n = 1; n <= 24; n++) {
  const r = radioZona(n);
  const tam = tamanoMapa(n);
  if (n > 1) ok((r ?? Infinity) >= anterior, `n=${n}: la zona no puede achicarse con más jugadores (${r} < ${anterior})`);
  anterior = n > 1 ? r ?? Infinity : 0;
  const rand = semilla(1000 + n);
  const peor = { tierra: 1, cofres: Infinity, loot: Infinity, primera: Infinity, dur: Infinity };
  for (let k = 0; k < PARTIDAS; k++) {
    const { mapa, bus, fases } = planearPartida(world, n, { rand });
    const tag = `n=${n} partida ${k}`;
    ok(mapa.n === n && mapa.id === tam.id, `${tag}: el mapa dice ${mapa.n}/${mapa.id}`);
    if (r === null) {
      // isla entera: lo de siempre
      ok(mapa.entera && fases[0].r === 900 && fases[0].x === 0 && fases[0].z === 0, `${tag}: la isla entera empieza con radio 900 en el centro`);
      ok(fases.map((f) => f.t).join() === '0,130,185,245,290,335,370,400,430,455,480', `${tag}: tiempos de la isla entera cambiados (${fases.map((f) => f.t)})`);
      ok(fases.map((f) => f.r).join() === '900,900,330,330,140,140,45,45,20,8,0', `${tag}: radios de la isla entera cambiados`);
      circulos(fases, tag);
      ok(bus.duration === 22000 && Math.abs(Math.hypot(bus.from[0] - bus.to[0], bus.from[2] - bus.to[2]) - 1440) < 380, `${tag}: el bus de la isla entera cambió`);
      continue;
    }
    ok(!mapa.entera && mapa.isla?.r === r && mapa.r > r + 20, `${tag}: isla de radio ${mapa.isla?.r} (tormenta ${mapa.r}) en vez de ${r}`);
    const c = { x: mapa.x, z: mapa.z };
    const ft = fraccionTierra(c.x, c.z, r);
    peor.tierra = Math.min(peor.tierra, ft);
    const noMar = fraccionTierra(c.x, c.z, r, -1.5);
    ok(ft >= 0.55 && noMar >= 0.65, `${tag}: la zona es poca tierra (${(ft * 100).toFixed(0)} % firme, ${(noMar * 100).toFixed(0)} % sin mar) en (${c.x}, ${c.z}) r ${r}`);
    let w = world;
    if (k < ISLAS) {
      // la isla chica de verdad
      w = new World(1, 1200, mapa.isla);
      const lejos = (p, m = 0) => Math.hypot(p.x - c.x, p.z - c.z) > r + m;
      ok(w.pois.length >= 1 && w.pois.every((p) => !lejos(p, -p.r + 5)), `${tag}: ${w.pois.length} pueblos, o alguno no entra entero`);
      const cofres = w.chestSpots.length, loot = w.lootSpots.length;
      peor.cofres = Math.min(peor.cofres, cofres); peor.loot = Math.min(peor.loot, loot);
      ok(cofres >= Math.min(n, 4), `${tag}: solo ${cofres} cofres en la isla`);
      ok(loot >= n * 4, `${tag}: solo ${loot} lugares de loot en la isla`);
      // estructuras, cofres y autos adentro de la isla; plantas, rocas y loot suelto en la tierra (la costa llega más lejos)
      const esquinas = w.placed.flatMap((q) => [[q.fp.x0, q.fp.z0], [q.fp.x1, q.fp.z1], [q.fp.x0, q.fp.z1], [q.fp.x1, q.fp.z0]].map(([x, z]) => ({ x, z })));
      const fuera = [...w.chestSpots, ...w.autoSpawns, ...esquinas].filter((q) => lejos(q, 1));
      ok(!fuera.length, `${tag}: ${fuera.length} estructuras, cofres o autos afuera de la isla`);
      // (el loot puede estar sobre el agua: los palafitos de la ciénaga)
      const enAgua = [...w.trees, ...w.rocks, ...w.bushes].filter((q) => lejos(q, 40) || w.terrainHeight(q.x, q.z) < 0.3).concat(w.lootSpots.filter((q) => lejos(q, 40)));
      ok(!enAgua.length, `${tag}: ${enAgua.length} plantas, rocas o loot en el agua o lejos`);
      // tierra hasta unos r metros y mar más allá; la tormenta del principio tapa toda la tierra
      let marAdentro = 0, tierraAfuera = 0, tierraTapada = 0, tierraTotal = 0;
      for (let i = 0; i < 2000; i++) {
        const a = i * 2.399963, d = (r + 120) * Math.sqrt((i + 0.5) / 2000), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, h = w.terrainHeight(x, z);
        if (d > r + 50 && h > 0) tierraAfuera++;
        if (h > 0.3) { tierraTotal++; if (Math.hypot(x - fases[0].x, z - fases[0].z) > fases[0].r) tierraTapada++; }
        if (d < r * 0.5 && world.terrainHeight(x, z) > 0.3 && h < 0.3) marAdentro++;
      }
      ok(!tierraAfuera, `${tag}: ${tierraAfuera} puntos de tierra a más de ${r + 50} m del centro`);
      ok(!tierraTapada, `${tag}: ${tierraTapada} de ${tierraTotal} puntos de tierra empiezan en la tormenta`);
      ok(!marAdentro, `${tag}: ${marAdentro} puntos de la mitad de adentro quedaron bajo el agua`);
      peor.area = Math.min(peor.area ?? Infinity, tierraTotal / 2000 * Math.PI * (r + 120) ** 2);
    }
    // bus: pasa por la zona, empieza y termina afuera, misma velocidad
    ok(aRecta(c, bus.from, bus.to) <= r * 0.26, `${tag}: el bus pasa lejos del centro (${aRecta(c, bus.from, bus.to).toFixed(0)} m)`);
    for (const e of [bus.from, bus.to]) ok(Math.hypot(e[0] - c.x, e[2] - c.z) > r + 100, `${tag}: el bus arranca o termina adentro de la zona`);
    const largo = Math.hypot(bus.to[0] - bus.from[0], bus.to[2] - bus.from[2]);
    ok(Math.abs(largo / (bus.duration / 1000) - VEL_BUS) < 0.5, `${tag}: el bus va a otra velocidad`);
    peor.dur = Math.min(peor.dur, bus.duration / 1000);
    // tormenta
    ok(fases[0].r === mapa.r && fases[0].x === c.x && fases[0].z === c.z, `${tag}: el primer círculo no está sobre la isla`);
    circulos(fases, tag, w);
    const primera = fases[1].t - bus.duration / 1000;
    peor.primera = Math.min(peor.primera, primera);
    ok(primera >= 34, `${tag}: después del bus quedan ${primera.toFixed(0)} s antes de que se cierre`);
    ok(fases[fases.length - 1].t <= 480, `${tag}: la partida dura más que en la isla entera`);
  }
  if (r !== null) {
    ok(!(peor.area < areaAnterior * 0.8), `n=${n}: la isla más chica (${(peor.area / 1e6).toFixed(3)} km²) es mucho menor que con menos jugadores`);
    areaAnterior = Math.max(areaAnterior, peor.area || 0);
    console.log(`  n=${String(n).padStart(2)} ${tam.nombre.padEnd(13)} r ${String(r).padStart(3)} m: tierra ≥ ${((peor.area || 0) / 1e6).toFixed(2)} km², cofres ≥ ${peor.cofres}, loot ≥ ${peor.loot}, bus ${peor.dur.toFixed(1)} s, ` +
      `${peor.primera.toFixed(0)} s para caer y lootear, cierre total a los ${planearPartida(world, n, { rand }).fases.at(-1).t} s`);
  } else console.log(`  n=${String(n).padStart(2)} isla entera`);
}
ok(radioZona(1) === null && radioZona(24) === null, 'solo (explorar) y la sala llena tienen que ser la isla entera');
ok(radioZona(2) < ISLA_RADIO * 0.4, 'con 2 jugadores la zona tiene que ser bastante más chica que la isla');
ok(torcidos > armadas * 0.7, `los círculos del medio se adivinan (${torcidos} de ${armadas} fuera de la recta)`);
console.log('  totales del menú de bots: ' + BOT_TOTALES.filter(Boolean).map((t) => `${t} → ${tamanoMapa(t).nombre}`).join(', '));

// ---------- 2) servidor de verdad ----------
console.log('2) servidor de verdad');
async function partida(env, total, dif = 'facil') {
  const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
  const srv = spawn(process.execPath, ['server.js'], { cwd: raiz, env: { ...process.env, SF_PRUEBAS: '1', PORT, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let errores = '';
  srv.stderr.on('data', (d) => { errores += d; });
  await new Promise((r) => srv.stdout.on('data', (d) => { if (String(d).includes('Fortnine')) r(); }));
  const ws = new WebSocket(`ws://localhost:${PORT}`);
  await new Promise((r) => ws.on('open', r));
  const send = (m) => ws.send(JSON.stringify(m));
  send({ t: 'create', name: 'Prueba' });
  const res = await new Promise((r, no) => {
    const plazo = setTimeout(() => no(new Error('no empezó la partida')), 20000);
    let lobby = null;
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.t === 'welcome') send({ t: 'bots', total, dif });
      if (m.t === 'room' && m.room.phase === 'lobby' && m.room.bots.total === total && !lobby) { lobby = m.room; send({ t: 'start' }); }
      if (m.t === 'matchStart') { clearTimeout(plazo); r({ lobby, ...m }); }
    });
  });
  ws.close(); srv.kill();
  ok(!errores, 'el servidor tiró errores: ' + errores.slice(0, 400));
  return res;
}
for (const total of [4, 8, 12, 24]) {
  const m = await partida({}, total);
  const mapa = m.room.mapa, n = m.room.players.length;
  ok(mapa && mapa.n === n, `total ${total}: el mapa es para ${mapa?.n} y hay ${n} jugadores`);
  ok(mapa.id === tamanoMapa(n).id, `total ${total}: tamaño ${mapa.id} en vez de ${tamanoMapa(n).id}`);
  ok(m.room.storm.phases[0].r === mapa.r && m.room.storm.phases[0].x === mapa.x, `total ${total}: la tormenta no empieza sobre la isla`);
  ok(mapa.entera === !mapa.isla && (n >= 18) === mapa.entera, `total ${total}: isla ${JSON.stringify(mapa.isla)} con ${n} jugadores`);
  const w = mapa.isla ? new World(m.room.seed, m.room.islandSize, mapa.isla) : world;
  const fuera = mapa.isla ? m.snap.items.filter((it) => Math.hypot(it.x - mapa.isla.x, it.z - mapa.isla.z) > mapa.isla.r + 3) : [];
  ok(!fuera.length, `total ${total}: ${fuera.length} objetos de loot afuera de la isla`);
  ok(!m.snap.chests.length, `total ${total}: ${m.snap.chests.length} cofres ya abiertos al empezar`);
  // el cliente arma la misma isla que el servidor: los mismos cofres
  ok(m.snap.items.length > 0 && w.chestSpots.length > 0, `total ${total}: isla sin loot o sin cofres`);
  console.log(`  ${total} jugadores (${n} en la sala): ${mapa.nombre}${mapa.entera ? '' : ` de radio ${mapa.isla.r} en (${mapa.x}, ${mapa.z}) con ${w.pois.map((p) => p.name).join(', ')}`}, ${m.snap.items.length} objetos en el piso, ${w.chestSpots.length} cofres, bus ${(m.room.bus.duration / 1000).toFixed(1)} s`);
}
{
  const m = await partida({ SF_JUGADORES_MAPA: '3' }, 24);
  ok(m.room.mapa.n === 3 && m.room.mapa.id === 'chica', 'SF_JUGADORES_MAPA=3 no fijó la isla chica');
  console.log(`  SF_JUGADORES_MAPA=3 con 24 en la sala: ${m.room.mapa.nombre} de radio ${m.room.mapa.isla?.r}`);
}

console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
