// Pruebas de los bailes en el juego de verdad (navegador): la ruleta con B, elegir con el mouse o con un clic, el
// toque corto que repite, cortar el baile, la animación de cada clip, la música (la propia y la de quien baila cerca)
// y que el baile le llegue al otro jugador por red.
// Uso: node tools/bailes/pruebas_navegador.mjs  → tiene que terminar con "todo OK".
//   CAPTURAS=carpeta  además guarda capturas de la ruleta abierta y del personaje bailando.
// Necesita Playwright (en la nube viene instalado; en la PC: npm i -g playwright && npx playwright install chromium).
// El jugador del navegador entra con una cuenta (con Cumbia y Trompo en la ruleta); el otro es un cliente de Node.
import { abrir } from '../util_servidor.mjs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const BASE = `http://127.0.0.1:${PORT}`;
const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let abierta = null; // espera a que se abra la ruleta (con swiftshader cada cuadro tarda)

const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-bailes-nav-'));
const server = spawn(process.execPath, ['server.js'], {
  cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: datos, SF_ADMIN_USUARIO: 'Admin', SF_ADMIN_CLAVE: 'clave-admin-123', SF_LIMITE_LOGIN: '1000' }, stdio: 'ignore',
});
process.on('exit', () => { server.kill(); try { fs.rmSync(datos, { recursive: true, force: true }); } catch { /* el servidor todavía escribe */ } });
await espera(900);
const pedir = async (metodo, ruta, cuerpo, token) => {
  const r = await fetch(BASE + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  return r.json();
};
const { token } = await pedir('POST', '/api/registro', { usuario: 'Rafa', clave: 'mi-clave-1' });
const adm = await pedir('POST', '/api/entrar', { usuario: 'admin', clave: 'clave-admin-123' });
for (const skin of ['cumbia', 'trompo']) await pedir('POST', '/api/admin/dar', { usuario: 'rafa', skin }, adm.token);
await pedir('POST', '/api/equipar', { tipo: 'baile', id: 'cumbia', ranura: 1 }, token);
await pedir('POST', '/api/equipar', { tipo: 'baile', id: 'trompo', ranura: 3 }, token);

const WebSocket = require(path.join(RAIZ, 'node_modules/ws'));
function cliente() {
  return new Promise((res) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}`);
    const c = { ws, msgs: [], manda: (m) => ws.send(JSON.stringify(m)) };
    ws.on('message', (d) => c.msgs.push(...abrir(JSON.parse(d))));
    ws.on('open', () => res(c));
  });
}
const llega = async (c, f, ms = 3000) => { const t = Date.now(); while (Date.now() - t < ms) { const m = c.msgs.find(f); if (m) return m; await espera(20); } return null; };

const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: CAPTURAS ? { width: 1280, height: 720 } : { width: 800, height: 450 }, deviceScaleFactor: CAPTURAS ? 2 : 1 });
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.addInitScript((t) => { try { localStorage.setItem('sf-token', t); } catch { /* */ } }, token);
  await page.goto(`${BASE}/salto-final`);
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
  abierta = () => page.waitForFunction(() => window.__game.ruleta.abierta, null, { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden') && window.__game.room?.code, null, { timeout: 30000 });
  const code = await page.evaluate(() => window.__game.room.code);
  const b = await cliente();
  b.manda({ t: 'join', code, name: 'Beto' });
  const wb = await llega(b, (m) => m.t === 'welcome');
  const idA = wb.room.players.find((p) => p.name === 'Rafa').id;
  await page.evaluate(() => document.getElementById('btnStart').click());
  await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 60000 });
  await page.waitForFunction(() => Date.now() > window.__game.room.bus.start + 500, null, { timeout: 20000 });
  // aparece parado donde termina la tormenta (para no morir en ella mientras duran las pruebas)
  const donde = await page.evaluate(() => {
    const g = window.__game, f = g.room.storm.phases.at(-1);
    let x = f.x, z = f.z;
    if (g.world.terrainHeight(x, z) < 0.5) {
      const p = g.world.pois.reduce((a, c) => (Math.hypot(c.x - f.x, c.z - f.z) < Math.hypot(a.x - f.x, a.z - f.z) ? c : a));
      x = p.x; z = p.z + 30;
    }
    g.sendMsg({ t: 'jump' });
    g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.yaw = 0; g.me.pitch = -0.1;
    g.me.pos.set(x, g.world.groundHeight(x, z, 400), z);
    return { x, y: g.me.pos.y, z };
  });
  await llega(b, (m) => m.t === 'phase' && m.phase === 'playing', 20000);
  b.manda({ t: 'jump' });
  // el otro jugador queda parado al lado (sin bailar) mandando su estado como un cliente
  const cerca = [+(donde.x + 3).toFixed(2), +(donde.y + 0.05).toFixed(2), +donde.z.toFixed(2)];
  const lejos = [cerca[0] + 70, cerca[1], cerca[2]];
  let bEstado = { p: cerca, b: false };
  const latidoB = setInterval(() => b.manda({ t: 'state', p: bEstado.p, r: 0, s: 'ground', b: bEstado.b }), 100);
  const mandar = async (bv, p = cerca) => { bEstado = { p, b: bv }; await espera(500); };
  await espera(1500);
  const todos = await page.evaluate(() => Object.keys(window.__game.me.mesh.userData.acts));
  ok(['Palmas', 'Robot', 'Cumbia', 'Twist', 'Disco', 'Ola', 'Rockero', 'Malambo', 'Trompo', 'Campeon', 'Baile'].every((n) => todos.includes(n)), `el personaje tiene los clips de los bailes (${todos.length} clips)`);
  const sk = await page.evaluate(() => window.__game.me.sk?.bailes);
  ok(sk && sk[1] === 'cumbia' && sk[3] === 'trompo', `el jugador lleva su ruleta de la cuenta (${JSON.stringify(sk)})`);

  // mantener B: se abre la ruleta
  await page.keyboard.down('KeyB');
  await abierta();
  const r1 = await page.evaluate(() => ({
    abierta: window.__game.ruleta.abierta, visible: !document.getElementById('ruletaBailes').classList.contains('hidden'),
    nombres: [...document.querySelectorAll('.rb-sector')].map((s) => s.querySelector('b').textContent),
    vacios: document.querySelectorAll('.rb-sector.vacio').length, dance: window.__game.me.dance,
  }));
  ok(r1.abierta && r1.visible && !r1.dance, 'mantener B abre la ruleta (sin bailar todavía)');
  ok(r1.nombres[0] === 'Paso Básico' && r1.nombres[1] === 'Cumbia del Muelle' && r1.nombres[3] === 'Trompo' && r1.vacios === 3, `los 6 lugares de la ruleta (${r1.nombres.map((n) => n || '·').join(' / ')})`);
  await page.waitForFunction(() => [...document.querySelectorAll('.rb-sector img')].filter((i) => i.getAttribute('src')).length >= 3, null, { timeout: 60000 }).catch(() => {});
  ok(await page.evaluate(() => [...document.querySelectorAll('.rb-sector img')].filter((i) => i.getAttribute('src')?.startsWith('data:image')).length >= 3), 'cada baile de la ruleta tiene su foto (la de la tienda)');
  // el mouse elige (con el puntero capturado lo mueve el jugador; acá se manda el movimiento directo)
  await page.evaluate(() => window.__game.ruleta.mover(52, -30));
  const r2 = await page.evaluate(() => ({ el: window.__game.ruleta.elegido, centro: document.querySelector('.rb-centro b').textContent, on: [...document.querySelectorAll('.rb-sector')].findIndex((s) => s.classList.contains('on')) }));
  ok(r2.el === 'cumbia' && r2.on === 1 && r2.centro === 'Cumbia del Muelle', 'el mouse hacia arriba a la derecha elige el lugar 2 (Cumbia)');
  if (CAPTURAS) {
    // sin el cartel de "Hacé clic para jugar" (acá el mouse no está capturado; jugando no aparece)
    await page.evaluate(() => document.getElementById('clickToPlay').classList.add('hidden'));
    fs.mkdirSync(CAPTURAS, { recursive: true });
    await page.screenshot({ path: path.join(CAPTURAS, 'ruleta.png'), timeout: 240000 });
  }
  b.msgs.length = 0;
  await page.keyboard.up('KeyB');
  await espera(120);
  ok(await page.evaluate(() => window.__game.me.dance === 'cumbia' && !window.__game.ruleta.abierta), 'al soltar B baila la Cumbia y la ruleta se cierra');
  await page.waitForFunction(() => window.__game.me.mesh.userData.acts.Cumbia.wp > 0.9, null, { timeout: 15000 }).catch(() => {});
  const a1 = await page.evaluate(() => ({ w: window.__game.me.mesh.userData.acts.Cumbia.wp, otro: window.__game.me.mesh.userData.acts.Baile.wp, musica: window.__game.musica.sonando }));
  ok(a1.w > 0.8 && a1.otro < 0.1, `el personaje anima el clip Cumbia (peso ${a1.w.toFixed(2)})`);
  ok(a1.musica?.startsWith('juego:yo:'), `suena la música de su baile (${a1.musica})`);
  const mb = await llega(b, (m) => m.t === 'state' && m.id === idA && m.b === 'cumbia', 2000);
  ok(!!mb, 'el otro jugador recibe que está bailando la Cumbia');
  if (CAPTURAS) {
    await page.evaluate(() => { window.__game.me.yaw = Math.PI; });
    await espera(900);
    await page.screenshot({ path: path.join(CAPTURAS, 'bailando.png'), timeout: 240000 });
  }

  // B mientras baila: corta; un toque corto repite el último
  await page.keyboard.press('KeyB');
  await espera(150);
  ok(await page.evaluate(() => window.__game.me.dance === false && !window.__game.ruleta.abierta), 'B mientras baila corta el baile');
  await page.waitForFunction(() => window.__game.musica.sonando === null, null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => window.__game.musica.sonando === null), 'y se corta su música');
  await page.keyboard.press('KeyB');
  await espera(150);
  ok(await page.evaluate(() => window.__game.me.dance === 'cumbia'), 'un toque corto de B repite el último baile');
  await page.keyboard.press('KeyB');
  await espera(150);

  // elegir con un clic mientras la ruleta está abierta
  await page.keyboard.down('KeyB');
  await abierta();
  await page.evaluate(() => { window.__game.ruleta.mover(0, 60); window.__game.pulsar('Mouse0'); });
  const c1 = await page.evaluate(() => ({ dance: window.__game.me.dance, abierta: window.__game.ruleta.abierta }));
  await page.evaluate(() => window.__game.liberar('Mouse0'));
  await page.keyboard.up('KeyB');
  await espera(150);
  ok(c1.dance === 'trompo' && !c1.abierta && (await page.evaluate(() => window.__game.me.dance)) === 'trompo', 'con la ruleta abierta un clic baila el elegido (Trompo, abajo) y no dispara');
  // moverse corta el baile
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__game.me.dance === false, null, { timeout: 15000 }).catch(() => {});
  await page.keyboard.up('KeyW');
  await page.waitForFunction(() => Math.hypot(window.__game.me.vel.x, window.__game.me.vel.z) < 0.3, null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => window.__game.me.dance === false), 'caminar corta el baile');
  // un lugar vacío no baila nada
  await page.keyboard.down('KeyB');
  await abierta();
  await page.evaluate(() => window.__game.ruleta.mover(-52, -30));
  const v1 = await page.evaluate(() => ({ el: window.__game.ruleta.elegido, centro: document.querySelector('.rb-centro b').textContent }));
  await page.keyboard.up('KeyB');
  await espera(120);
  ok(v1.el === null && v1.centro === 'Vacío' && (await page.evaluate(() => window.__game.me.dance)) === false, 'elegir un lugar vacío y soltar no baila nada');
  // la cámara no se mueve con la ruleta abierta (el movimiento del mouse va a la ruleta)
  await page.keyboard.down('KeyB');
  await abierta();
  const yaw0 = await page.evaluate(() => window.__game.me.yaw);
  await page.mouse.move(200, 200); await page.mouse.move(900, 500);
  const yaw1 = await page.evaluate(() => window.__game.me.yaw);
  await page.keyboard.up('KeyB');
  ok(yaw0 === yaw1, 'con la ruleta abierta la cámara queda quieta');

  // el otro jugador baila cerca: se ve su baile y se escucha su música; lejos no
  await page.evaluate(() => { window.__game.me.dance = false; });
  await mandar('paso_basico', cerca);
  await page.waitForFunction((id) => window.__game.others.get(id)?.mesh.userData.acts.Baile.wp > 0.9, wb.id, { timeout: 60000 }).catch(() => {});
  const o1 = await page.evaluate((id) => { const o = window.__game.others.get(id); return { dance: o?.dance, w: o?.mesh.userData.acts.Baile.wp, vis: o?.mesh.visible, st: o?.state, sp: o?.speed, musica: window.__game.musica.sonando }; }, wb.id);
  ok(o1.dance === 'paso_basico' && o1.vis && o1.w > 0.8, `se ve al otro jugador bailando el Paso Básico (${JSON.stringify(o1)})`);
  ok(o1.musica?.startsWith(`juego:${wb.id}:`), `se escucha la música de quien baila cerca (${o1.musica})`);
  await mandar('cumbia');
  const sinCumbia = await page.waitForFunction((id) => window.__game.others.get(id).dance === false, wb.id, { timeout: 30000 }).then(() => true, () => false);
  ok(sinCumbia, 'un invitado no puede bailar la Cumbia (el servidor no la deja pasar)');
  await mandar('paso_basico', lejos);
  await page.waitForFunction((id) => window.__game.others.get(id).dance === 'paso_basico' && window.__game.others.get(id).mesh.position.distanceTo(window.__game.me.pos) > 60, wb.id, { timeout: 30000 }).catch(() => {});
  ok(await page.evaluate(() => window.__game.musica.sonando === null), 'si baila lejos (a 70 m) no se escucha');
  clearInterval(latidoB);
  ok(!b.msgs.some((m) => m.t === 'matchEnd'), 'la partida siguió durante toda la prueba');
  ok(errores.length === 0, `sin errores en la página${errores.length ? ': ' + errores.join(' | ') : ''}`);
  b.ws.close();
} catch (e) {
  console.error(e);
  fallas++;
} finally {
  await browser.close();
}
console.log(fallas ? `\n${fallas} MAL` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
