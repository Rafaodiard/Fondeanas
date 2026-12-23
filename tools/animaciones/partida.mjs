// Arma una partida de verdad para las pruebas de animación: servidor propio, un jugador en el navegador (Playwright) y
// otro que es un cliente de Node. Los dos aparecen parados en tierra, al lado.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function partida({ ancho = 640, alto = 400, calidad = null, otros = 1, env = {}, sala = null, bajar = true } = {}) {
  const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-anim-'));
  const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: datos, SF_LIMITE_LOGIN: '1000', ...env }, stdio: 'ignore' });
  process.on('exit', () => { server.kill(); try { fs.rmSync(datos, { recursive: true, force: true }); } catch { /* sigue escribiendo */ } });
  for (let k = 0; k < 80; k++) { await espera(150); if (await fetch(`http://127.0.0.1:${PORT}/salud`).then((q) => q.ok, () => false)) break; }
  const r = await fetch(`http://127.0.0.1:${PORT}/api/registro`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario: 'Rafa', clave: 'mi-clave-1' }) });
  const { token } = await r.json();
  const WebSocket = require(path.join(RAIZ, 'node_modules/ws'));
  const cliente = () => new Promise((res) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}`);
    const c = { ws, msgs: [], manda: (m) => ws.send(JSON.stringify(m)) };
    ws.on('message', (d) => c.msgs.push(JSON.parse(d)));
    ws.on('open', () => res(c));
  });
  const llega = async (c, f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const m = c.msgs.find(f); if (m) return m; await espera(20); } return null; };
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: ancho, height: alto } });
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.addInitScript(([t, q]) => {
    localStorage.setItem('sf-token', t);
    if (q) localStorage.setItem('sf-opciones', JSON.stringify({ calidad: q, calidadV2: true }));
    try { sessionStorage.setItem('sf-aviso-placa', '1'); } catch { /* */ }
  }, [token, calidad]);
  await page.goto(`http://127.0.0.1:${PORT}/salto-final`);
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden') && window.__game.room?.code, null, { timeout: 30000 });
  const code = await page.evaluate(() => window.__game.room.code);
  const rivales = [];
  for (let i = 0; i < otros; i++) {
    const c = await cliente();
    c.manda({ t: 'join', code, name: ['Beto', 'Caro', 'Dani', 'Eli', 'Fede'][i] || `Rival${i}` });
    c.id = (await llega(c, (m) => m.t === 'welcome')).id;
    rivales.push(c);
  }
  await sala?.(page, rivales); // para probar la sala antes de empezar
  await page.evaluate(() => document.getElementById('btnStart').click());
  await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden') && Date.now() > window.__game.room.bus.start + 500, null, { timeout: 60000 });
  // bajar: false lo deja arriba del bus
  const lugar = bajar && await page.evaluate(() => {
    const g = window.__game, f = g.room.storm.phases.at(-1);
    let x = f.x, z = f.z;
    if (g.world.terrainHeight(x, z) < 0.5) {
      const p = g.world.pois.reduce((a, c) => (Math.hypot(c.x - f.x, c.z - f.z) < Math.hypot(a.x - f.x, a.z - f.z) ? c : a));
      x = p.x; z = p.z + 30;
    }
    g.sendMsg({ t: 'jump' });
    Object.assign(g.me, { state: 'ground', minVy: 0, yaw: 0, pitch: -0.1 });
    g.me.vel.set(0, 0, 0);
    g.me.pos.set(x, g.world.groundHeight(x, z, 400), z);
    document.getElementById('clickToPlay').classList.add('hidden');
    return { x, y: g.me.pos.y, z };
  });
  for (const c of rivales) { await llega(c, (m) => m.t === 'phase' && m.phase === 'playing'); c.manda({ t: 'jump' }); }
  return { page, browser, rivales, lugar, errores, llega, cerrar: async () => { for (const c of rivales) c.ws.close(); await browser.close(); server.kill(); } };
}
