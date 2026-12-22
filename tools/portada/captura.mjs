// Saca la portada de Salto Final para la lista de juegos (public/portada/img/salto-final.jpg) desde el juego de verdad:
// una partida sola, el personaje parado en la calle principal de Altoplaza mirando la fuente, sin el HUD.
// Uso: node tools/portada/captura.mjs [archivo.png]  (sin argumento la deja en public/portada/img/salto-final.png;
// después se pasa a .jpg). Necesita Playwright (en la nube viene instalado).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const SALIDA = path.resolve(process.argv[2] || path.join(RAIZ, 'public/portada/img/salto-final.png'));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: path.join(RAIZ, 'datos-captura') }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await espera(900);
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => { const o = JSON.parse(localStorage.getItem('sf-opciones') || '{}'); o.calidad = 'alta'; o.calidadV2 = true; localStorage.setItem('sf-opciones', JSON.stringify(o)); });
  await page.goto(`http://localhost:${PORT}/salto-final`);
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
  await page.evaluate(() => document.getElementById('lgInvitado')?.click());
  await page.fill('#name', 'Rafa');
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 30000 });
  await page.evaluate(() => document.getElementById('btnStart').click());
  await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 60000 });
  await page.waitForFunction(() => Date.now() > window.__game.room.bus.start + 500, null, { timeout: 20000 });
  const lugar = await page.evaluate(() => {
    const g = window.__game;
    g.sendMsg({ t: 'jump' });
    const p = g.world.pois.reduce((a, b) => (Math.hypot(b.x, b.z) < Math.hypot(a.x, a.z) ? b : a));
    return { x: p.x, z: p.z + 25 };
  });
  for (let i = 0; i < 3; i++) {
    await page.evaluate(([x, z]) => {
      const g = window.__game;
      g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.onGround = true; g.me.yaw = 0; g.me.pitch = -0.05;
      g.me.pos.set(x, g.world.groundHeight(x, z, 400), z);
    }, [lugar.x, lugar.z]);
    await espera(1500);
  }
  await page.addStyleTag({ content: '#hud, #clickToPlay, #avisoServidor, #avisoPlaca { display: none !important; }' });
  await espera(1500);
  await page.screenshot({ path: SALIDA, timeout: 240000 });
  console.log('Portada guardada en', SALIDA);
} finally {
  await browser.close();
  server.kill();
}
