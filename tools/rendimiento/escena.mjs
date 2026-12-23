// Mide el costo de dibujar el juego: llamadas de dibujo, triángulos, objetos y tiempo de CPU por cuadro.
// Uso: node tools/rendimiento/escena.mjs   (JSON=archivo guarda los números, DESGLOSE=1 separa por tipo de objeto,
//      CALIDAD=alta|media|baja|muybaja fija la calidad, LUGARES=n cuántos pueblos)
// Con swiftshader la GPU es la CPU: se usa una ventana chica para que pese la parte de JS y de llamadas de WebGL.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await espera(900);
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const W = +(process.env.ANCHO || 320), H = Math.round(W * 9 / 16);
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
// CALIDAD=alta|media|baja|muybaja|minima fija la calidad (sin ajuste automático) para comparar niveles; sin CALIDAD queda
// la automática (con swiftshader arranca en mínima)
if (process.env.CALIDAD) await page.addInitScript((c) => {
  const o = JSON.parse(localStorage.getItem('sf-opciones') || '{}');
  o.calidad = c; o.calidadV2 = true;
  localStorage.setItem('sf-opciones', JSON.stringify(o));
}, process.env.CALIDAD);
const errores = [];
page.on('pageerror', (e) => errores.push(String(e)));
await page.goto(`http://localhost:${PORT}/salto-final`);
await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 180000 });
await page.fill('#name', 'Medidor');
await page.evaluate(() => document.getElementById('btnCreate').click());
await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnStart').click());
await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 60000 });
await page.waitForFunction(() => Date.now() > window.__game.room.bus.start + 500, null, { timeout: 30000 });
await page.evaluate(() => {
  const g = window.__game;
  g.sendMsg({ t: 'jump' });
  // la medición recorre toda la isla y tarda: al servidor se le dice que el jugador está en el centro de la última
  // tormenta, así no muere en ella y se mide siempre lo mismo
  const f = g.room.storm.phases.at(-1), mandar = WebSocket.prototype.send;
  WebSocket.prototype.send = function (d) {
    const m = JSON.parse(d);
    if (m.t === 'state') { m.p = [f.x, g.world.terrainHeight(f.x, f.z) + 1, f.z]; d = JSON.stringify(m); }
    return mandar.call(this, d);
  };
});
await espera(500);

// cuadros de espera en cada lugar antes de medir (el recorte de lo tapado necesita unos cuadros para decidir)
await page.evaluate((n) => { window.__espera = n; }, +(process.env.ESPERA || 12));
const lugares = await page.evaluate(() => window.__game.world.pois.map((p) => ({ n: p.name || p.nombre || '', x: p.x, z: p.z })));
const res = { ventana: `${W}x${H}`, lugares: [] };
const escena = await page.evaluate(() => {
  const g = window.__game; let mallas = 0, inst = 0, mats = new Set(), geos = new Set(), sombra = 0, luces = 0;
  g.scene.traverse((o) => {
    if (o.isMesh) { mallas++; if (o.isInstancedMesh) inst++; if (o.castShadow) sombra++; for (const m of [].concat(o.material)) mats.add(m); geos.add(o.geometry); }
    if (o.isLight) luces++;
  });
  return { mallas, instanciadas: inst, materiales: mats.size, geometrias: geos.size, proyectanSombra: sombra, luces, programas: g.renderer.info.programs.length, memoria: g.renderer.info.memory };
});
res.escena = escena;
console.log('Escena', JSON.stringify(escena));

// Desglose: llamadas y triángulos por tipo de objeto, en la pasada de la pantalla y en la de la sombra.
await page.evaluate(() => {
  const g = window.__game, w = g.world, r = g.renderer;
  const tipoDe = (o) => {
    while (o.parent && o.parent !== g.scene) o = o.parent;
    if (o === w.terrainMesh || w.terrenoTrozos?.includes(o)) return 'terreno';
    if (o === w.water) return 'agua';
    if (w.instancias.includes(o)) return 'vegetación';
    if (w.chestMeshes.includes(o)) return 'cofres';
    for (const e of g.items.values()) if (e.mesh === o) return 'loot';
    if (o === g.me.mesh) return 'personajes';
    for (const e of g.others.values()) if (e.mesh === o) return 'personajes';
    if (g.autos.autos.some((e) => e.mesh === o)) return 'autos';
    if (o.userData.keep) return 'efectos/nubes';
    if (o.isMesh && o.geometry.attributes.aoY) return 'estructuras';
    return 'otros:' + (o.name || o.type);
  };
  const cache = new WeakMap();
  window.__desglose = {};
  const orig = r.renderBufferDirect.bind(r);
  r.renderBufferDirect = (cam, scene, geo, mat, obj, group) => {
    if (window.__contar) {
      let t = cache.get(obj); if (!t) { t = tipoDe(obj); cache.set(obj, t); }
      const k = (cam.isOrthographicCamera ? 'sombra ' : '') + t;
      const n = (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * (obj.isInstancedMesh ? obj.count : 1);
      const d = (window.__desglose[k] ||= { calls: 0, tris: 0 }); d.calls++; d.tris += Math.min(n, group ? group.count / 3 : n);
    }
    return orig(cam, scene, geo, mat, obj, group);
  };
});

async function medir(x, z, yaw, pitch, alto = 0) {
  return page.evaluate(async ({ x, z, yaw, pitch, alto }) => {
    const g = window.__game;
    g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.yaw = yaw; g.me.pitch = pitch; g.me.hp = 100;
    g.me.pos.set(x, g.world.groundHeight(x, z, 400) + alto, z);
    const r = g.renderer; r.info.autoReset = false;
    // esperar cuadros para que se acomode la cámara
    const cuadro = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    for (let i = 0; i < +(window.__espera || 4); i++) await cuadro();
    // medir: tiempo de render() y del cuadro completo
    // tiempo de JS de cada cuadro (lo que tarda la función del cuadro, sin contar render())
    const rafOrig = window.requestAnimationFrame; let tJs = 0;
    window.requestAnimationFrame = (cb) => rafOrig.call(window, (ts) => { const a = performance.now(); cb(ts); tJs += performance.now() - a; });
    const orig = r.render.bind(r); let tRender = 0, nRender = 0;
    r.render = (s, c) => { const t0 = performance.now(); orig(s, c); tRender += performance.now() - t0; nRender++; };
    r.info.reset(); window.__desglose = {}; window.__contar = true;
    const t0 = performance.now(); const N = 8;
    for (let i = 0; i < N; i++) await cuadro();
    const tot = performance.now() - t0;
    window.__contar = false;
    const desglose = Object.fromEntries(Object.entries(window.__desglose).map(([k, v]) => [k, { calls: Math.round(v.calls / N), tris: Math.round(v.tris / N) }]));
    r.render = orig; window.requestAnimationFrame = rafOrig;
    const info = { calls: r.info.render.calls / N, tris: r.info.render.triangles / N, vivo: g.me.state === 'ground' };
    r.info.autoReset = true;
    return { ...info, msRender: tRender / Math.max(1, nRender), msCuadro: tot / N, msJs: Math.max(0, tJs - tRender) / N, desglose };
  }, { x, z, yaw, pitch, alto });
}
const vistas = [];
for (const p of lugares.slice(0, +(process.env.LUGARES || 10))) vistas.push({ n: p.n, x: p.x, z: p.z + 25, yaw: 0, pitch: -0.1 });
vistas.push({ n: 'alto (planeando)', x: 0, z: 0, yaw: 0.7, pitch: -0.5, alto: 120 });
for (const v of vistas) {
  const m = await medir(v.x, v.z, v.yaw, v.pitch, v.alto);
  res.lugares.push({ ...v, ...m });
  if (process.env.DESGLOSE) for (const [k, d] of Object.entries(m.desglose).sort((a, b) => b[1].tris - a[1].tris)) console.log(`    ${k.padEnd(22)} ${String(d.calls).padStart(5)} llamadas ${String(Math.round(d.tris / 1000)).padStart(6)}k tris`);
  if (!m.vivo) console.log('  (el jugador no está parado: la medición de este lugar no vale)');
  console.log(`${(v.n || '?').padEnd(22)} llamadas ${String(Math.round(m.calls)).padStart(5)}  tris ${String(Math.round(m.tris / 1000)).padStart(5)}k  render ${m.msRender.toFixed(1)} ms  resto JS ${m.msJs.toFixed(1)} ms  cuadro ${m.msCuadro.toFixed(1)} ms`);
}
const prom = (k) => res.lugares.reduce((a, b) => a + b[k], 0) / res.lugares.length;
res.promedio = { calls: prom('calls'), tris: prom('tris'), msRender: prom('msRender'), msJs: prom('msJs'), msCuadro: prom('msCuadro') };
console.log('Promedio', JSON.stringify(res.promedio));
if (errores.length) console.log('Errores de la página:', errores.slice(0, 5));
if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify(res, null, 1));
await browser.close();
server.kill();
process.exit(0);
