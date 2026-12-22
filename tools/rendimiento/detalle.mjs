// El detalle según la distancia (public/js/detalle.js) no tiene que cambiar lo que se ve.
// Uso: node tools/rendimiento/detalle.mjs   → tiene que terminar con "todo OK".  CAPTURAS=carpeta guarda las imágenes.
// En varios lugares de la isla dibuja el mismo cuadro dos veces seguidas (sin avanzar el juego): con los niveles
// simplificados y con todo el detalle. Cuenta los píxeles que cambian y los compara con lo que cambia entre dos
// dibujos iguales (el agua se mueve con el reloj). También revisa que los niveles ahorren triángulos de verdad.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await espera(900);
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const W = 960, H = 540;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  // calidad alta fija (sin la automática, que con swiftshader arranca en mínima y no dibuja los cofres lejanos)
  await page.addInitScript(() => {
    const o = JSON.parse(localStorage.getItem('sf-opciones') || '{}');
    o.calidad = 'alta'; o.calidadV2 = true;
    localStorage.setItem('sf-opciones', JSON.stringify(o));
  });
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.goto(`http://localhost:${PORT}/salto-final`);
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 180000 });
  await page.fill('#name', 'Rafa');
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 30000 });
  await page.evaluate(() => document.getElementById('btnStart').click());
  await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 60000 });
  await page.waitForFunction(() => Date.now() > window.__game.room.bus.start + 500, null, { timeout: 30000 });
  await page.evaluate(() => {
    const g = window.__game;
    g.sendMsg({ t: 'jump' });
    // para el servidor el jugador está en el centro de la última tormenta (la prueba tarda y no tiene que morir)
    const f = g.room.storm.phases.at(-1), mandar = WebSocket.prototype.send;
    WebSocket.prototype.send = function (d) {
      const m = JSON.parse(d);
      if (m.t === 'state') { m.p = [f.x, g.world.terrainHeight(f.x, f.z) + 1, f.z]; d = JSON.stringify(m); }
      return mandar.call(this, d);
    };
  });
  console.log('Detalle según la distancia');
  const vistas = await page.evaluate(() => {
    const w = window.__game.world, v = [];
    // pueblos (cofres y loot cerca y lejos), un cofre de cerca y la isla desde arriba
    for (const p of w.pois.slice(0, 4)) v.push({ n: p.name, x: p.x, z: p.z + 22, yaw: 0, pitch: -0.12, alto: 0 });
    const c = w.chestSpots[0];
    v.push({ n: 'cofre de cerca', x: c.x + 2.5, z: c.z + 2.5, yaw: Math.PI / 4, pitch: -0.35, alto: 0 });
    v.push({ n: 'desde arriba', x: 0, z: 150, yaw: 0, pitch: -0.45, alto: 90 });
    return v;
  });
  if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
  for (const v of vistas) {
    const r = await page.evaluate(async (v) => {
      const g = window.__game, w = g.world;
      g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.yaw = v.yaw; g.me.pitch = v.pitch; g.me.hp = 100;
      g.me.pos.set(v.x, w.groundHeight(v.x, v.z, 400) + v.alto, v.z);
      const cuadro = () => new Promise((ok) => requestAnimationFrame(() => ok()));
      for (let i = 0; i < 4; i++) await cuadro();
      const r = g.renderer, gl = r.getContext();
      const tam = r.getDrawingBufferSize(new (g.camera.position.constructor)());
      const leer = () => { const b = new Uint8Array(tam.x * tam.y * 4); gl.readPixels(0, 0, tam.x, tam.y, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const dibujar = (lod) => {
        g.detalle.DETALLE.activo = lod;
        g.detalle.actualizar();
        r.info.reset();
        r.render(g.scene, g.camera);
        return { px: leer(), tris: r.info.render.triangles };
      };
      const A = dibujar(true), B = dibujar(false), C = dibujar(true);
      g.detalle.DETALLE.activo = true;
      const dif = (x, y) => { let n = 0, max = 0; for (let i = 0; i < x.length; i += 4) { const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); if (d > 24) n++; if (d > max) max = d; } return { n, max }; };
      const png = (px) => {
        const cv = document.createElement('canvas'); cv.width = tam.x; cv.height = tam.y;
        const c2 = cv.getContext('2d'), im = c2.createImageData(tam.x, tam.y);
        for (let y = 0; y < tam.y; y++) im.data.set(px.subarray((tam.y - 1 - y) * tam.x * 4, (tam.y - y) * tam.x * 4), y * tam.x * 4);
        c2.putImageData(im, 0, 0);
        return cv.toDataURL('image/png');
      };
      return { total: tam.x * tam.y, lod: dif(A.px, B.px), ruido: dif(A.px, C.px), trisLod: A.tris, trisTodo: B.tris, simplificadas: g.detalle.stats.simplificadas, mallas: g.detalle.stats.mallas, imgs: v.guardar ? [png(A.px), png(B.px)] : null };
    }, { ...v, guardar: !!CAPTURAS });
    const pct = (100 * r.lod.n) / r.total;
    ok(pct < 0.05, `${v.n}: ${r.lod.n} píxeles cambian con el detalle simplificado (${pct.toFixed(3)} %, ruido ${r.ruido.n}); triángulos ${Math.round(r.trisTodo / 1000)}k → ${Math.round(r.trisLod / 1000)}k, ${r.simplificadas}/${r.mallas} mallas simplificadas`);
    if (r.imgs) r.imgs.forEach((d, k) => fs.writeFileSync(path.join(CAPTURAS, `${v.n.replace(/\s+/g, '_')}_${k ? 'completo' : 'lod'}.png`), Buffer.from(d.split(',')[1], 'base64')));
  }
  const total = await page.evaluate(() => {
    const g = window.__game; g.detalle.DETALLE.activo = false; g.detalle.actualizar(); g.renderer.info.reset(); g.renderer.render(g.scene, g.camera);
    const sin = g.renderer.info.render.triangles; g.detalle.DETALLE.activo = true; g.detalle.actualizar(); g.renderer.info.reset(); g.renderer.render(g.scene, g.camera);
    return { sin, con: g.renderer.info.render.triangles };
  });
  ok(total.con < total.sin * 0.7, `desde arriba se dibujan menos triángulos (${Math.round(total.sin / 1000)}k → ${Math.round(total.con / 1000)}k)`);
  ok(!errores.length, `sin errores en la página${errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''}`);
} finally {
  await browser.close();
  server.kill();
}
console.log(fallas ? `${fallas} MAL` : 'todo OK');
process.exit(fallas ? 1 : 0);
