// Pruebas de "los cofres se abren manteniendo la tecla" y "la munición y los materiales se agarran solos",
// contra el servidor de verdad (server.js en otro puerto). Uso: node tools/loot/recoger.mjs → termina con "todo OK".
// Revisa: el servidor no abre un cofre sin chestStart, ni antes de CHEST_HOLD, ni si se canceló o te alejaste;
// al mantener sí lo abre. Lo que sale del cofre no se agarra solo en pleno salto; después la munición y la madera se
// agarran solas al pararse cerca y el arma y la curación no. Con los materiales al máximo (SF_MATS al tope) la madera
// queda en el piso.
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import fs from 'fs';
import os from 'os';
import path from 'path';
import WebSocket from 'ws';
import { World } from '../../public/js/world.js';
import { repartirLoot, trayectoLoot } from '../../public/js/lugarLoot.js';
import { Solidos } from '../../public/js/colision.js';
import { CHEST_HOLD, RECOGER_SOLO, MAX_MATS, seRecogeSolo } from '../../public/js/items.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
const ok = (cond, txt) => { console.log(`  ${cond ? 'ok ' : 'MAL'} ${txt}`); if (!cond) fallas++; };

async function partida(env) {
  const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-recoger-'));
  const srv = spawn(process.execPath, ['server.js'], { cwd: raiz, env: { ...process.env, SF_PRUEBAS: '1', PORT, SF_DATOS: datos, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stderr.on('data', (d) => process.stderr.write(d));
  await new Promise((listo) => srv.stdout.on('data', (d) => { if (String(d).includes('Salto Final')) listo(); }));
  const ws = new WebSocket(`ws://localhost:${PORT}`);
  await new Promise((listo) => ws.on('open', listo));
  const msgs = [];
  const items = new Map();
  let inv = null, room = null;
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    msgs.push(m);
    if (m.t === 'matchStart') { room = m.room; items.clear(); for (const it of m.snap.items) items.set(it.id, it); }
    if (m.t === 'itemsAdd') for (const it of m.items) items.set(it.id, it);
    if (m.t === 'itemsDel') for (const id of m.ids) items.delete(id);
    if (m.t === 'inv') inv = m;
  });
  const send = (m) => ws.send(JSON.stringify(m));
  const hasta = async (fn, ms = 3000) => { const t = Date.now(); while (Date.now() - t < ms) { const r = fn(); if (r) return r; await espera(20); } return null; };
  send({ t: 'create', name: 'Prueba' });
  await hasta(() => msgs.find((m) => m.t === 'welcome'));
  send({ t: 'start' });
  await hasta(() => room, 8000);
  await hasta(() => msgs.find((m) => m.t === 'phase' && m.phase === 'playing'), 8000);
  send({ t: 'jump' });
  await espera(100);
  const world = new World(room.seed, room.islandSize);
  return { srv, ws, msgs, items, send, hasta, world, get inv() { return inv; }, cerrar: () => { ws.close(); srv.kill(); } };
}

// Un cofre en el piso de afuera (lejos de otros) y un lugar libre al lado para pararse.
function elegirCofre(world, saltear = 0) {
  const lista = world.chestSpots.map((c, idx) => ({ ...c, idx }))
    .filter((c) => Math.abs(c.y - world.terrainHeight(c.x, c.z)) < 0.3)
    .filter((c) => !world.chestSpots.some((o) => o !== world.chestSpots[c.idx] && Math.hypot(o.x - c.x, o.z - c.z) < 12));
  const c = lista[saltear % lista.length];
  const [lugar] = repartirLoot(world, 1, c.x, c.y, c.z);
  return { c, lugar };
}

const abrioCofre = (P, idx, desde) => P.msgs.slice(desde).some((m) => m.t === 'chestOpen' && m.idx === idx);
const estado = (P, q) => P.send({ t: 'state', p: [q.x, q.y, q.z], r: 0, s: 'ground' });

console.log('servidor normal:');
{
  const P = await partida({});
  const { c, lugar } = elegirCofre(P.world);
  estado(P, lugar);
  await espera(120);

  let n = P.msgs.length;
  P.send({ t: 'chest', idx: c.idx });
  await espera(400);
  ok(!abrioCofre(P, c.idx, n), 'sin mantener (chest solo) no se abre');

  n = P.msgs.length;
  P.send({ t: 'chestStart', idx: c.idx });
  await espera(CHEST_HOLD * 1000 * 0.4);
  P.send({ t: 'chest', idx: c.idx });
  await espera(400);
  ok(!abrioCofre(P, c.idx, n), `soltando antes de tiempo (${(CHEST_HOLD * 0.4).toFixed(1)} s) no se abre`);

  n = P.msgs.length;
  P.send({ t: 'chestStart', idx: c.idx });
  await espera(200);
  P.send({ t: 'chestCancel' });
  await espera(CHEST_HOLD * 1000);
  P.send({ t: 'chest', idx: c.idx });
  await espera(400);
  ok(!abrioCofre(P, c.idx, n), 'cancelado (se soltó la tecla) no se abre');

  n = P.msgs.length;
  P.send({ t: 'chestStart', idx: c.idx });
  await espera(150);
  estado(P, { x: c.x + 20, y: c.y, z: c.z });
  await espera(CHEST_HOLD * 1000);
  P.send({ t: 'chest', idx: c.idx });
  await espera(400);
  ok(!abrioCofre(P, c.idx, n), 'alejándose mientras se mantiene no se abre');

  estado(P, lugar);
  await espera(150);
  n = P.msgs.length;
  P.send({ t: 'chestStart', idx: c.idx });
  await espera(CHEST_HOLD * 1000 + 50);
  P.send({ t: 'chest', idx: c.idx });
  const abrio = await P.hasta(() => abrioCofre(P, c.idx, n), 1500);
  ok(abrio, `manteniendo ${CHEST_HOLD} s se abre`);
  const salio = P.msgs.slice(n).find((m) => m.t === 'itemsAdd')?.items || [];
  ok(salio.length >= 4, `del cofre salen ${salio.length} objetos`);

  // pararse arriba de cada cosa que salió: en pleno salto (antes de la espera) nada se agarra solo
  const solos = salio.filter(seRecogeSolo), aMano = salio.filter((it) => !seRecogeSolo(it));
  ok(solos.some((it) => it.kind === 'ammo') && solos.some((it) => it.kind === 'mat'), `salió munición y madera (${solos.map((it) => it.kind).join(', ')})`);
  estado(P, solos[0]);
  await espera(150);
  ok(P.items.has(solos[0].id), `en pleno salto (antes de ${RECOGER_SOLO.espera} s) no se agarra solo`);
  estado(P, { x: lugar.x + 30, y: lugar.y, z: lugar.z });
  await espera(RECOGER_SOLO.espera * 1000);
  for (const it of solos) {
    const nombre = it.kind === 'ammo' ? `munición (${it.a})` : `material (${it.m})`;
    if (!P.items.has(it.id)) { ok(true, `${nombre} ya se agarró sola al pasar por al lado de otra`); continue; }
    n = P.msgs.length;
    estado(P, it);
    const inv = await P.hasta(() => P.msgs.slice(n).find((m) => m.t === 'inv' && m.auto), 1500);
    ok(inv && !P.items.has(it.id), `${nombre} se agarra sola al pasar`);
    if (inv && it.kind === 'mat') ok(inv.mats[it.m] >= it.count, `  y suma ${it.count} de ${it.m} (tiene ${inv.mats[it.m]})`);
    if (inv && it.kind === 'ammo') ok(inv.auto.some((a) => a.kind === 'ammo' && a.a === it.a), '  y avisa qué agarró (auto)');
  }
  for (const it of aMano) {
    estado(P, it);
    await espera(RECOGER_SOLO.espera * 1000 + 300);
    ok(P.items.has(it.id), `${it.kind === 'weapon' ? `arma (${it.w})` : `curación (${it.c})`} NO se agarra sola`);
  }
  // a mano (pickup) se sigue agarrando
  const arma = aMano.find((it) => it.kind === 'weapon');
  if (arma) {
    n = P.msgs.length;
    estado(P, arma);
    await espera(100);
    P.send({ t: 'pickup', id: arma.id, slot: 0 });
    const inv = await P.hasta(() => P.msgs.slice(n).find((m) => m.t === 'inv' && m.picked), 1500);
    ok(inv && inv.slots.some((s) => s?.kind === 'weapon' && s.w === arma.w), 'el arma se agarra con la tecla');
  }
  // un poco más lejos que el radio no se agarra
  const lejos = [...P.items.values()].find((it) => seRecogeSolo(it) && it.y > -1);
  if (lejos) {
    estado(P, { x: lejos.x + RECOGER_SOLO.radio + 0.4, y: lejos.y, z: lejos.z });
    await espera(RECOGER_SOLO.espera * 1000 + 300);
    ok(P.items.has(lejos.id), `a ${(RECOGER_SOLO.radio + 0.4).toFixed(1)} m no se agarra sola`);
  }
  P.cerrar();
}

console.log('materiales al máximo (SF_MATS al tope):');
{
  const P = await partida({ SF_MATS: String(MAX_MATS) });
  const { c, lugar } = elegirCofre(P.world, 3);
  estado(P, lugar);
  await espera(120);
  const n = P.msgs.length;
  P.send({ t: 'chestStart', idx: c.idx });
  await espera(CHEST_HOLD * 1000 + 50);
  P.send({ t: 'chest', idx: c.idx });
  await P.hasta(() => abrioCofre(P, c.idx, n), 1500);
  const salio = P.msgs.slice(n).find((m) => m.t === 'itemsAdd')?.items || [];
  const madera = salio.find((it) => it.kind === 'mat');
  ok(!!madera, 'salió madera del cofre');
  if (madera) {
    await espera(RECOGER_SOLO.espera * 1000);
    estado(P, madera);
    await espera(600);
    ok(P.items.has(madera.id) && P.inv.mats.madera === MAX_MATS, `con ${MAX_MATS} de madera (el tope) la madera queda en el piso`);
  }
  P.cerrar();
}

// Pared en el medio (la misma cuenta que usa recogerSolo en server.js): desde cada lugar de loot, hacia 16 lados a
// RECOGER_SOLO.radio - 0,2 m. Si la línea recta a 0,75 m del piso cruza algo alto (pared, vidrio, mueble alto),
// tiene que quedar tapado; y casi todos los lados sin nada en el medio tienen que quedar libres.
console.log('sin pared en el medio:');
{
  const world = new World(1, 1200);
  const d = RECOGER_SOLO.radio - 0.2;
  let cruzan = 0, tapados = 0, libres = 0, abiertos = 0;
  const cruza = (o, ang) => {
    for (let t = 0.05; t < d; t += 0.02) {
      const x = o.x + Math.cos(ang) * t, z = o.z + Math.sin(ang) * t, y = o.y + 0.75;
      let alto = false;
      world.sol.near(x, z, 0, (q) => {
        if (alto || q.dead || y <= q.y0 || y >= Solidos.top(q, x, z) || Solidos.top(q, x, z) < o.y + 1.2) return;
        if (q.cyl ? Math.hypot(x - q.x, z - q.z) < q.r : x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) alto = true;
      });
      if (alto) return true;
    }
    return false;
  };
  for (const o of world.lootSpots) {
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2;
      const r = trayectoLoot(world, o.x, o.y, o.z, ang, d, 0.1);
      if (cruza(o, ang)) { cruzan++; if (r.d < d - 0.15) tapados++; }
      else { abiertos++; if (r.d >= d - 0.15) libres++; }
    }
  }
  ok(cruzan > 100 && tapados === cruzan, `con una pared en el medio no se agarra: ${tapados} de ${cruzan} lados tapados`);
  ok(libres >= abiertos * 0.9, `sin nada en el medio sí: ${libres} de ${abiertos} lados libres`);
}

// En el navegador (Playwright con swiftshader, lento): el cartel dice que hay que mantener, la barra se llena mientras
// se mantiene E, soltar antes la cancela, mantener hasta el final abre el cofre y la madera se agarra sola al pasar.
// SIN_NAVEGADOR=1 lo saltea; CAPTURAS=carpeta guarda una captura con la barra a medio llenar y otra del aviso.
if (!process.env.SIN_NAVEGADOR) {
  console.log('navegador:');
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
  const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-recoger-'));
  const srv = spawn(process.execPath, ['server.js'], { cwd: raiz, env: { ...process.env, SF_PRUEBAS: '1', PORT, SF_DATOS: datos }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((listo) => srv.stdout.on('data', (d) => { if (String(d).includes('Salto Final')) listo(); }));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: CAPTURAS ? 2 : 1 });
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e)));
    await page.goto(`http://localhost:${PORT}/salto-final`);
    await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
    await page.evaluate(() => document.getElementById('lgInvitado')?.click()); // sin cuenta (no tapa el juego)
    await page.fill('#name', 'Rafa');
    await page.evaluate(() => document.getElementById('btnCreate').click());
    await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 30000 });
    await page.evaluate(() => document.getElementById('btnStart').click());
    await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 60000 });
    await page.waitForFunction(() => Date.now() > window.__game.room.bus.start + 500, null, { timeout: 20000 });
    // sin el mouse capturado aparece "Hacé clic para jugar" justo donde va el cartel: en las capturas se esconde
    if (CAPTURAS) await page.addStyleTag({ content: '#clickToPlay { display: none !important; }' });
    const { seed, isla } = await page.evaluate(() => ({ seed: window.__game.room.seed, isla: window.__game.room.islandSize }));
    const { c, lugar } = elegirCofre(new World(seed, isla), 5);
    const pararse = (q, yaw = null) => page.evaluate(([q, mira]) => {
      const g = window.__game;
      if (g.me.state === 'bus') g.sendMsg({ t: 'jump' });
      g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.pitch = -0.35;
      if (mira) g.me.yaw = Math.atan2(-(mira.x - q.x), -(mira.z - q.z));
      g.me.pos.set(q.x, q.y, q.z);
    }, [q, yaw]);
    await pararse(lugar, c);
    await espera(2500);
    const cartel = () => page.evaluate(() => { const p = document.getElementById('prompt'); return { visible: !p.classList.contains('hidden'), texto: p.innerText.trim(), carga: p.querySelector('.avance i')?.style.width || null }; });
    const antes = await cartel();
    ok(antes.visible && /Mantené para abrir el cofre/.test(antes.texto), `al lado del cofre el cartel dice que hay que mantener ("${antes.texto}")`);
    // soltar antes de tiempo. Con swiftshader hay ~1,5 cuadros por segundo: para ver la barra a medio llenar se pone
    // el reloj de la página en cámara lenta (x0,02) y después se lo devuelve.
    await page.evaluate(() => {
      const real = performance.now.bind(performance), base = real();
      window.__relojReal = real;
      performance.now = () => base + (real() - base) * 0.02;
    });
    await page.keyboard.down('KeyE');
    await page.waitForFunction(() => window.__game.abriendo && window.__game.abriendo.t > 0.25, null, { timeout: 120000 });
    const medio = await cartel();
    ok(/Abriendo cofre/.test(medio.texto) && medio.carga && parseFloat(medio.carga) > 0, `manteniendo, la barra se llena (${medio.carga})`);
    if (CAPTURAS) {
      fs.mkdirSync(CAPTURAS, { recursive: true });
      await page.screenshot({ path: path.join(CAPTURAS, 'cofre_mantener.png'), timeout: 240000 });
    }
    await page.keyboard.up('KeyE');
    await espera(800);
    const cancelado = await page.evaluate((idx) => ({ abriendo: !!window.__game.abriendo, abierto: !!window.__game.world.chestMeshes[idx].userData.open }), c.idx);
    ok(!cancelado.abriendo && !cancelado.abierto, 'al soltar antes se cancela y el cofre sigue cerrado');
    // mantener hasta el final (con el reloj de verdad: el servidor mide el tiempo real)
    await page.evaluate(() => { performance.now = window.__relojReal; });
    await espera(1500);
    await page.keyboard.down('KeyE');
    const abrio = await page.waitForFunction((idx) => window.__game.world.chestMeshes[idx].userData.open, c.idx, { timeout: 90000 }).then(() => true, () => false);
    await page.keyboard.up('KeyE');
    ok(abrio, 'manteniendo hasta el final el cofre se abre');
    // pararse donde cayó la madera: se agarra sola y avisa
    // (si cayó a menos de RECOGER_SOLO.radio de donde está parado, ya se agarró sola)
    const madera = await page.waitForFunction(() => window.__game.me.mats.madera >= 30 ? { ya: true } : [...window.__game.items.values()].map((e) => e.it).find((it) => it.kind === 'mat'), null, { timeout: 10000 }).then((h) => h.jsonValue(), () => null);
    if (madera?.ya) ok(true, 'la madera ya se agarró sola (cayó al lado)');
    else if (madera) {
      await espera(1000);
      // en las capturas el aviso dura más (con swiftshader la captura tarda más que los 3 s que dura)
      if (CAPTURAS) await page.evaluate(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...r) => st(f, ms === 3000 ? 600000 : ms, ...r); });
      await pararse(madera);
      const junto = await page.waitForFunction(() => window.__game.me.mats.madera >= 30, null, { timeout: 60000 }).then(() => true, () => false);
      const aviso = await page.evaluate(() => document.getElementById('pickupFeed').innerText);
      if (CAPTURAS) await page.screenshot({ path: path.join(CAPTURAS, 'recoger_solo.png'), timeout: 240000 });
      ok(junto && /madera/i.test(aviso), `la madera se agarra sola al pasar y aparece el aviso ("${aviso.replace(/\s+/g, ' ').trim()}")`);
    } else ok(false, 'no salió madera del cofre');
    ok(!errores.length, `sin errores en la página${errores.length ? ': ' + errores.join(' | ') : ''}`);
  } finally {
    await browser.close();
    srv.kill();
  }
}

console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
