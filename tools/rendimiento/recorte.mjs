// El recorte de lo que no se ve (public/js/calidad.js) no tiene que cambiar lo que se ve, y la calidad automática
// tiene que bajar sola cuando va lento.
// Uso: node tools/rendimiento/recorte.mjs   → tiene que terminar con "todo OK".  CAPTURAS=carpeta guarda las imágenes.
// En varios lugares (pueblos, al lado de un cofre, adentro de una casa, desde arriba) deja que el recorte decida, dibuja
// el cuadro (A) y lo vuelve a dibujar con todo lo que el recorte apagó por estar fuera de la pantalla o tapado (B).
// Cuenta los píxeles que cambian y los compara con lo que cambia entre dos dibujos iguales (el agua se mueve con el
// reloj). Se prueba en calidad alta (con sombras: lo que está fuera de la pantalla puede tirar sombra adentro).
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
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_JUGADORES_MAPA: '1' }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await espera(900);
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const W = 960, H = 540;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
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

  console.log('Recorte de lo que no se ve');
  const info = await page.evaluate(() => {
    const c = window.__game.calidad();
    return { nivel: c.nivel, equipo: c.equipo, trozos: window.__game.world.terrenoTrozos.length };
  });
  ok(info.nivel === 'alta', `la calidad elegida a mano se respeta (${info.nivel})`);
  ok(info.equipo.software, `con swiftshader se detecta que no hay placa de video ("${info.equipo.gpu.slice(0, 60)}")`);
  ok(info.trozos > 20, `el terreno está en ${info.trozos} trozos`);

  const vistas = await page.evaluate(() => {
    const w = window.__game.world, v = [];
    for (const p of w.pois.slice(0, 5)) v.push({ n: p.name, x: p.x, z: p.z + 22, yaw: 0, pitch: -0.12, alto: 0 });
    for (const p of w.pois.slice(5, 8)) v.push({ n: `${p.name} (de espaldas)`, x: p.x - 30, z: p.z, yaw: Math.PI / 2, pitch: -0.05, alto: 0 });
    // al lado de un cofre de una casa y parado en el medio de una casa (paredes alrededor)
    const c = w.chestSpots.find((k) => w.nearSolid(k.x, k.z, 4)) || w.chestSpots[0];
    v.push({ n: 'cofre de cerca', x: c.x + 2.5, z: c.z + 2.5, yaw: Math.PI / 4, pitch: -0.35, alto: 0 });
    // adentro de una casa: el centro de una estructura con varias piezas, en la planta baja (no en el techo)
    const casa = w.placed.find((p) => p.piezas?.length > 20 && w.groundHeight(p.x, p.z, w.terrainHeight(p.x, p.z) + 1.5) < w.groundHeight(p.x, p.z, 400) - 2);
    if (casa) v.push({ n: 'adentro de una casa', x: casa.x, z: casa.z, yaw: 0.6, pitch: 0, alto: 0, piso: true });
    v.push({ n: 'desde arriba', x: 0, z: 150, yaw: 0, pitch: -0.45, alto: 90 });
    return v;
  });
  if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
  let apagadosTotal = 0;
  for (const v of vistas) {
    const r = await page.evaluate(async (v) => {
      const g = window.__game, w = g.world;
      g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.yaw = v.yaw; g.me.pitch = v.pitch; g.me.hp = 100;
      g.me.pos.set(v.x, w.groundHeight(v.x, v.z, v.piso ? w.terrainHeight(v.x, v.z) + 1.5 : 400) + v.alto, v.z);
      const cuadro = () => new Promise((ok) => requestAnimationFrame(() => ok()));
      for (let i = 0; i < 14; i++) await cuadro(); // el recorte de lo tapado decide en unos cuadros
      const r = g.renderer, gl = r.getContext();
      const tam = r.getDrawingBufferSize(new (g.camera.position.constructor)());
      const leer = () => { const b = new Uint8Array(tam.x * tam.y * 4); gl.readPixels(0, 0, tam.x, tam.y, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const objetos = [...w.chestMeshes, ...[...g.items.values()].map((e) => e.mesh), ...[...g.others.values()].map((o) => o.mesh), ...g.autos.autos.map((e) => e.mesh)];
      const apagados = objetos.filter((o) => o.userData.recorte === 2 || o.userData.recorte === 3);
      const porMotivo = { lejos: 0, pantalla: 0, tapado: 0 };
      for (const o of objetos) { const k = o.userData.recorte; if (k) porMotivo[['', 'lejos', 'pantalla', 'tapado'][k]]++; }
      const dibujar = (todo) => {
        for (const o of apagados) o.visible = todo;
        r.shadowMap.needsUpdate = true;
        r.info.reset();
        r.render(g.scene, g.camera);
        return { px: leer(), calls: r.info.render.calls };
      };
      const A = dibujar(false), B = dibujar(true), C = dibujar(false);
      for (const o of apagados) o.visible = false;
      const dif = (x, y) => { let n = 0; for (let i = 0; i < x.length; i += 4) { const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); if (d > 24) n++; } return n; };
      const png = (px) => {
        const cv = document.createElement('canvas'); cv.width = tam.x; cv.height = tam.y;
        const c2 = cv.getContext('2d'), im = c2.createImageData(tam.x, tam.y);
        for (let y = 0; y < tam.y; y++) im.data.set(px.subarray((tam.y - 1 - y) * tam.x * 4, (tam.y - y) * tam.x * 4), y * tam.x * 4);
        c2.putImageData(im, 0, 0);
        return cv.toDataURL('image/png');
      };
      return { total: tam.x * tam.y, dif: dif(A.px, B.px), ruido: dif(A.px, C.px), callsA: A.calls, callsB: B.calls, apagados: apagados.length, porMotivo, imgs: v.guardar ? [png(A.px), png(B.px)] : null };
    }, { ...v, guardar: !!CAPTURAS });
    apagadosTotal += r.apagados;
    const pct = (100 * Math.max(0, r.dif - r.ruido)) / r.total;
    ok(pct < 0.05, `${v.n}: ${r.dif} píxeles cambian sin el recorte (${pct.toFixed(3)} %, ruido ${r.ruido}); llamadas ${r.callsB} → ${r.callsA}; apagados ${JSON.stringify(r.porMotivo)}`);
    if (r.imgs) r.imgs.forEach((d, k) => fs.writeFileSync(path.join(CAPTURAS, `${v.n.replace(/[\s()]+/g, '_')}_${k ? 'sin_recorte' : 'con_recorte'}.png`), Buffer.from(d.split(',')[1], 'base64')));
  }
  ok(apagadosTotal > 0, `el recorte apagó cosas fuera de la pantalla o tapadas (${apagadosTotal} en total)`);

  // Calidad automática: con FPS bajos baja de nivel sola, con FPS altos sube
  console.log('Calidad automática');
  const auto = await page.evaluate(() => {
    const g = window.__game, c = g.calidad();
    const o = JSON.parse(localStorage.getItem('sf-opciones'));
    const pasos = [];
    // se simula: 'auto' en la opción y cuadros de 0,1 s (10 FPS)
    const antes = o.calidad;
    g.fijarOpcion('calidad', 'auto');
    c.fijarAuto('alta');
    for (let i = 0; i < 200; i++) if (c.medir(0.1, true)) pasos.push(c.nivel);
    const bajo = c.nivel;
    for (let i = 0; i < 20 * 60 * 2; i++) if (c.medir(1 / 60, true)) pasos.push(c.nivel);
    g.fijarOpcion('calidad', antes);
    return { pasos, bajo, final: c.nivel, historial: c.historial.slice(-5) };
  });
  ok(auto.bajo === 'minima', `a 10 FPS baja de a un nivel hasta mínima (${auto.pasos.join(' → ')})`);
  ok(auto.final !== 'minima', `a 60 FPS vuelve a subir (${auto.final})`);
  ok(!errores.length, `sin errores en la página${errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''}`);
} finally {
  await browser.close();
  server.kill();
}
console.log(fallas ? `${fallas} MAL` : 'todo OK');
process.exit(fallas ? 1 : 0);
