// Los modelos por jsDelivr, en el navegador: con uno de mentira al lado. Que se usen si se llega, y que el juego cargue igual
// si la red lo bloquea o si un archivo falla. Uso: node tools/hosting/cdn_navegador.mjs → "todo OK". ~40 s.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { levantar, RAIZ } from '../util_servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
let modo = 'bien', dados = 0;
const falso = http.createServer((req, res) => {
  const f = path.join(RAIZ, 'public', decodeURIComponent(req.url));
  if (modo === 'roto' && /\/(armas|ropa)\.glb/.test(req.url)) { res.writeHead(503, { 'Access-Control-Allow-Origin': '*' }); return res.end(); }
  if (req.method === 'GET') dados++;
  res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'model/gltf-binary' });
  res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(f));
});
await new Promise((r) => falso.listen(0, r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function abrir(cdn, pagina = '/salto-final') {
  const S = await levantar({ SF_CDN: cdn }), ctx = await browser.newContext(), page = await ctx.newPage(), propios = [];
  page.on('response', (r) => { const u = new URL(r.url()); if (u.port === String(S.PORT) && u.pathname.endsWith('.glb') && r.status() === 200) propios.push(u.pathname + u.search); });
  await page.goto(`http://localhost:${S.PORT}${pagina}`);
  const necesita = pagina === '/salto-final' ? ['personaje', 'armas', 'bus', 'objetos', 'skins'] : ['personaje', 'cuerpos', 'ropa', 'skins'];
  if (pagina === '/salto-final') await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 90000 });
  const faltan = await page.evaluate(async (l) => { const { ASSETS } = await import('/js/assets.js'); const fin = Date.now() + 60000; let q; do { q = l.filter((k) => !ASSETS[k]); await new Promise((r) => setTimeout(r, 200)); } while (q.length && Date.now() < fin); return q; }, necesita);
  await ctx.close(); S.cerrar();
  return { propios, faltan };
}
const base = `http://localhost:${falso.address().port}`;
let r = await abrir(base);
ok(!r.faltan.length && !r.propios.length && dados > 10, `si se llega, los modelos salen todos de ahí (${dados} archivos, ${r.propios.length} del servidor)`);
modo = 'roto'; r = await abrir(base);
ok(!r.faltan.length && r.propios.includes('/models/armas.glb?local'), `si uno falla, lo da el servidor (${r.propios.join(', ')})`);
r = await abrir('http://localhost:9/nada');
ok(!r.faltan.length && r.propios.length > 10, `si la red lo bloquea, los da todos el servidor (${r.propios.length})`);
// Gran Tropezón carga los mismos personajes
r = await abrir(base, '/juegos/obstaculos/');
ok(!r.faltan.length && r.propios.join() === '/models/ropa.glb?local', `Gran Tropezón: de ahí, y el que falla del servidor (${r.propios.join(', ')})`);
await browser.close(); falso.close();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
