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

  // Modelos juntados (fusion.js), luces del loot en dos llamadas (lucesLoot.js) y detalle fino de los edificios
  console.log('Menos llamadas de dibujo');
  const jun = await page.evaluate(async () => {
    const g = window.__game, w = g.world, mallas = (o) => { let n = 0; o.traverse((k) => { if (k.isMesh) n++; }); return n; };
    const armas = [...g.items.values()].map((e) => e.mesh).filter((m) => m.userData.loot?.esArma), a = g.autos.autos[0].mesh.userData;
    const r = { auto: Math.max(...g.autos.autos.map((e) => mallas(e.mesh))), arma: Math.max(...armas.map(mallas)), armas: armas.length, ruedas: Object.values(a.ruedas).filter((o) => mallas(o) === 1).length, volante: !!a.volante && mallas(a.volante) === 1 };
    const bus = g.scene.children.find((o) => o.userData.props); // las hélices giran solas
    if (bus) { r.bus = mallas(bus); r.helices = bus.userData.props.filter((o) => mallas(o) === 1).length; }
    a.frenos.emissiveIntensity = 4; r.freno = a.mat.userData.u.uFreno.value; a.frenos.emissiveIntensity = 1;
    // cada pieza que se rompe tiene sus vértices donde está la pieza (las tandas los cambian de lugar en la malla)
    let piezas = 0, malas = 0;
    for (const [id, L] of w.lotePz) {
      const c = w.piezas[id]?.aabb; if (!c || w.piezas[id].fija) continue;
      piezas++;
      let mal = false;
      for (const [k, v0, v1] of L.rangos.get(id) || []) {
        const p = L.mallas[k].geometry.attributes.position, I = L.mallas[k].geometry.index;
        for (let q = v0, i; q < v1 && !mal; q++) if (i = I.getX(q), p.getX(i) < c[0] - 0.3 || p.getX(i) > c[3] + 0.3 || p.getY(i) < c[1] - 0.3 || p.getY(i) > c[4] + 0.3 || p.getZ(i) < c[2] - 0.3 || p.getZ(i) > c[5] + 0.3) mal = true;
      }
      if (mal) malas++;
    }
    Object.assign(r, { piezas, malas, listas: [...new Set(w.lotePz.values()), ...w.lotesChoque].filter((L) => L.b).length });
    // de lejos: con y sin el detalle fino se ve casi igual y se dibuja bastante menos
    const R = g.renderer, gl = R.getContext(), t = R.getDrawingBufferSize(new (g.camera.position.constructor)());
    const foto = () => { R.shadowMap.needsUpdate = true; R.info.reset(); R.render(g.scene, g.camera); const b = new Uint8Array(t.x * t.y * 4); gl.readPixels(0, 0, t.x, t.y, gl.RGBA, gl.UNSIGNED_BYTE, b); return [b, R.info.render.triangles]; };
    w.detalleFino(g.camera, t.y);
    const [A, ta] = foto();
    for (const m of w.mallasFinas) m.geometry.setDrawRange(0, Infinity);
    const [B, tb] = foto();
    let dif = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 24) dif++;
    return { ...r, ta, tb, dif: (100 * dif) / (t.x * t.y), luces: g.scene.children.filter((o) => /del loot$/.test(o.name)).length };
  });
  ok(jun.auto <= 9 && jun.ruedas === 4 && jun.volante, `un auto son ${jun.auto} mallas, con sus 4 ruedas y el volante sueltos`);
  ok(jun.bus <= 6 && jun.helices === 2, `el bus son ${jun.bus} mallas, con las ${jun.helices} hélices sueltas`);
  ok(jun.freno === 4, 'las luces de freno siguen prendiéndose');
  ok(jun.armas > 0 && jun.arma <= 2, `un arma del piso son ${jun.arma} mallas (${jun.armas} armas)`);
  ok(jun.luces === 2, 'las luces de todo el loot y los cofres son dos mallas');
  ok(jun.piezas > 1000 && jun.malas === 0, `las ${jun.piezas} piezas rompibles tienen sus vértices en su lugar${jun.malas ? ` (${jun.malas} no)` : ''}`);
  ok(jun.listas === 0, 'al terminar de armar el mapa no quedan guardadas las listas con las que se armó');
  ok(jun.ta < jun.tb && jun.dif < 0.6, `detalle fino de lejos: ${Math.round(jun.tb / 1000)}k → ${Math.round(jun.ta / 1000)}k triángulos, cambia el ${jun.dif.toFixed(3)} % de los píxeles`);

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
    // a 32 FPS (por poco) primero baja la nitidez y recién después el nivel
    c.fijarAuto('baja'); const porPoco = [];
    for (let i = 0; i < 32 * 14 && porPoco.length < 2; i++) if (c.medir(1 / 32, true)) porPoco.push([c.nivel, c.nitidez]);
    g.fijarOpcion('calidad', antes);
    return { porPoco, pasos, bajo, final: c.nivel, historial: c.historial.slice(-5) };
  });
  ok(auto.bajo === 'minima', `a 10 FPS baja de a un nivel hasta mínima (${auto.pasos.join(' → ')})`);
  ok(JSON.stringify(auto.porPoco) === '[["baja",0.8],["muybaja",1]]', `a 32 FPS baja primero la nitidez y después el nivel (${JSON.stringify(auto.porPoco)})`);
  ok(auto.final !== 'minima', `a 60 FPS vuelve a subir (${auto.final})`);
  ok(!errores.length, `sin errores en la página${errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''}`);
} finally {
  await browser.close();
  server.kill();
}
console.log(fallas ? `${fallas} MAL` : 'todo OK');
process.exit(fallas ? 1 : 0);
