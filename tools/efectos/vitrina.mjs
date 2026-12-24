// Lámina de efectos: dibuja cada uno en varios instantes, sin jugar una partida (usa public/efectos.html).
// Uso: node tools/efectos/vitrina.mjs carpeta [nombre del efecto…]   → una imagen por efecto, con los instantes en fila.
//   ANCHO=480 ALTO=300 cambian el tamaño de cada cuadrito; TIEMPOS=0.03,0.1,0.3,0.7 los instantes (segundos).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url), RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [carpeta = 'capturas-efectos', ...pedidos] = process.argv.slice(2), PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const W = +(process.env.ANCHO || 480), H = +(process.env.ALTO || 300), TIEMPOS = (process.env.TIEMPOS || '0.03,0.1,0.3,0.7').split(',').map(Number);
fs.mkdirSync(carpeta, { recursive: true });
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await new Promise((r) => setTimeout(r, 1200));
const browser = await require('playwright').chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
let mal = 0;
page.on('pageerror', (e) => { mal++; console.log('ERROR', String(e)); });
page.on('console', (m) => { if (m.type() === 'error') { mal++; console.log('consola:', m.text().slice(0, 900)); } });
await page.goto(`http://localhost:${PORT}/efectos.html?quieto`);
await page.waitForFunction(() => window.EFECTOS, null, { timeout: 60000 });
const nombres = pedidos.length ? pedidos : await page.evaluate(() => Object.keys(window.EFECTOS.lista));
for (const n of nombres) {
  const url = await page.evaluate(([n, tiempos, W, H]) => {
    const l = document.createElement('canvas'); l.width = W * tiempos.length; l.height = H;
    const c = l.getContext('2d'), E = window.EFECTOS;
    const cerca = { 'Tiro a madera': [-5, 2, 0, -7, 1.4, -5], 'Pico en madera': [-6, 1.8, -1.8, -7, 1.4, -5], 'Romper madera': [-7, 3, 5, -7, 1.6, -5], 'Tiro a metal': [5, 2, 0, 7, 1.4, -5], 'Pico en metal': [6, 1.8, -1.8, 7, 1.4, -5], 'Romper metal': [7, 3, 5, 7, 1.6, -5],
      'Tiro a piedra': [2, 2, 0, 0, 1.4, -5], Escopetazo: [2, 2, 0, 0, 1.4, -5], 'Punto débil': [1, 1.8, -1.8, 0, 1.4, -5], 'Fogonazo de rifle': [0.6, 1.8, 3, 0.6, 1.4, 0], 'Fogonazo de escopeta': [0.6, 1.8, 3, 0.6, 1.4, 0],
      'Al cuerpo': [0.5, 1.8, 4.4, 0, 1.2, 0], 'A la cabeza': [0.5, 1.8, 4.4, 0, 1.2, 0], 'Al escudo': [0.5, 1.8, 4.4, 0, 1.2, 0], 'Escudo roto': [0.5, 1.8, 5, 0, 1.2, 0], Curarse: [0.5, 1.8, 5, 0, 1.2, 0], 'Ponerse escudo': [0.5, 1.8, 5, 0, 1.2, 0], Eliminado: [0.5, 2, 6.5, 0, 1.6, 0],
      Aterrizar: [0.5, 2.2, 6, 0, 0.8, 0], 'Juntar común': [0, 1.6, 7, 0, 0.7, 3], 'Juntar legendaria': [0, 1.6, 7, 0, 0.7, 3], Cofre: [0, 2.2, 9, 0, 1.6, 3], 'Tiro al pasto': [0.5, 1.5, 6.5, 0, 0.4, 3], Fogata: [0, 1.6, 7, 0, 0.8, 3], Salpicar: [0, 1.8, 8, 0, 0.6, 3], Rayo: [0, 3, 22, 0, 16, -45], Festejo: [0, 2.5, 13, 0, 4, 0] };
    E.camara(...(cerca[n] || [0, 3.2, 14, 0, 1.6, 2]));
    tiempos.forEach((t, i) => { E.ver(n, t); c.drawImage(E.renderer.domElement, i * W, 0, W, H); });
    return l.toDataURL('image/jpeg', 0.9);
  }, [n, TIEMPOS, W, H]);
  const f = path.join(carpeta, n.normalize('NFD').replace(/[^\w ]/g, '').replace(/ /g, '_').toLowerCase() + '.jpg');
  fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
  console.log(f);
}
await browser.close(); server.kill();
process.exit(mal ? 1 : 0);
