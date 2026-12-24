// Kartazo en el navegador de verdad: dos personas en una sala (una entra por el enlace), copa, cortes de conexión, celular
// con los botones en pantalla y rendimiento por calidad. Falla si hay un error de JavaScript o un archivo que no se encuentra.
// Uso: node tools/karts/juego.mjs  [CAPTURAS=carpeta]  [PARTE=sala|teclado|celular|calidad]   (~3 min con placa simulada)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { espera, levantar } from '../util_servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.env.CAPTURAS, PARTE = process.env.PARTE; if (DIR) fs.mkdirSync(DIR, { recursive: true });
const S = await levantar({ SF_PRUEBAS: '0' }), URL = `http://localhost:${S.PORT}/juegos/karts/`; let mal = 0;
const ok = (c, t, x = '') => { console.log(`${c ? 'OK ' : 'MAL'} ${t}${x !== '' ? `  (${x})` : ''}`); if (!c) mal++; };
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errores = [];
async function abrir(op = {}, calidad = 'minima', ruta = '') {
  const c = await nav.newContext({ viewport: { width: 1000, height: 562 }, ...op }), p = await c.newPage();
  p.on('pageerror', (e) => errores.push(e.stack.slice(0, 300))); p.on('response', (r) => { if (r.status() >= 400) errores.push(`${r.status()} ${r.url()}`); });
  await p.addInitScript((q) => localStorage.setItem('kz-calidad', q), calidad);
  await p.goto(URL + ruta); await p.waitForFunction("window.KZ?.pantalla === 'menu'", null, { timeout: 90000 }); return p;
}
const foto = (p, n) => (DIR ? p.screenshot({ path: path.join(DIR, `${n}.jpg`), type: 'jpeg', quality: 85 }) : null);
const en = (p, q, ms = 60000) => p.waitForFunction((x) => window.KZ?.pantalla === x, q, { timeout: ms }).then(() => true, () => false);
/** Maneja sola con la misma cabeza que los rivales, para no depender de los cuadros por segundo. */
const sola = (p) => p.evaluate(async () => {
  const { manejar, nuevaMente } = await import('./js/piloto.js'), m = nuevaMente('dificil');
  KZ.entrada.leer = function () { const c = KZ.carrera, k = c?.mio?.k; Object.assign(this.e, k && c.larga && KZ.red.ahora() > c.larga ? manejar(k, m, c.pista, 1 / 30) : { acel: 0, freno: 0, dir: 0, salto: false }, { mira: false }); if (c?.poder && Math.random() < 0.05) this.usos++; return this.e; };
});

if (!PARTE || PARTE === 'sala') {
  const a = await abrir(); await foto(a, 'menu'); await a.fill('#nombre', 'Ana'); await a.click('#btnCrear'); ok(await en(a, 'sala'), 'crear sala');
  const cod = await a.evaluate(() => KZ.sala.codigo), b = await abrir({}, 'minima', `?sala=${cod}`);
  ok(await b.inputValue('#codigo') === cod, 'el enlace deja el código puesto'); await b.fill('#nombre', 'Beto'); await b.click('#formCodigo button'); ok(await en(b, 'sala'), 'entrar con el código');
  await a.waitForFunction(() => document.querySelectorAll('#listaSala li').length >= 2); ok((await a.textContent('#listaSala')).includes('Beto'), 'se ven los dos en la sala');
  await b.fill('#chatTexto', 'hola'); await b.press('#chatTexto', 'Enter'); await a.waitForFunction(() => document.querySelector('#chatLista').textContent.includes('hola'), null, { timeout: 5000 }); ok(true, 'el chat llega');
  await b.click('#btnTaller'); await b.click('#tallerSala [data-id=pinguino]'); await b.click('#tallerSala [data-id=mate]'); await b.click('#modalTaller .grande'); await a.waitForFunction(() => KZ.sala.jugadores.some((j) => j.piloto === 'pinguino' && j.kart === 'mate'), null, { timeout: 5000 }); ok(true, 'cambiar piloto y kart en la sala');
  ok(await b.isDisabled('#btnListo'), 'solo larga el anfitrión');
  await a.evaluate(() => KZ.red.mandar({ t: 'opciones', op: { modo: 'copa', vueltas: 1, corredores: 6 } })); await a.waitForFunction(() => KZ.sala.op.modo === 'copa'); await espera(700); await foto(a, 'sala');
  await a.click('#btnListo'); ok((await en(a, 'carrera')) && (await en(b, 'carrera')), 'larga la copa'); await sola(a); await sola(b);
  await a.waitForFunction(() => KZ.carrera.larga && KZ.red.ahora() > KZ.carrera.larga + 6000, null, { timeout: 60000 });
  const d = await Promise.all([a, b].map((p) => p.evaluate(() => KZ.carrera.karts.map((k) => [k.id, k.x, k.z, k.mio])))), otro = (l, id) => l.find((k) => k[0] === id), idA = await a.evaluate(() => KZ.carrera.mio.id);
  const x = otro(d[0], idA), y = otro(d[1], idA); ok(Math.hypot(x[1] - y[1], x[2] - y[2]) < 14, 'cada uno ve al otro donde está', `${Math.hypot(x[1] - y[1], x[2] - y[2]).toFixed(1)} m con cuadros lentos`); await foto(a, 'carrera');
  await b.evaluate(() => KZ.red.cortar()); await b.waitForFunction(() => !document.getElementById('corte').hidden, null, { timeout: 8000 }); await foto(b, 'corte'); ok(true, 'avisa que se cortó la conexión');
  await b.waitForFunction(() => document.getElementById('corte').hidden && KZ.pantalla === 'carrera', null, { timeout: 20000 }); ok(true, 'vuelve sola a la carrera');
  ok(await en(a, 'resultados', 170000), 'termina la carrera'); ok(await en(b, 'resultados', 30000), 'el otro también ve los resultados'); await espera(2500); await foto(a, 'resultados');
  ok((await a.textContent('#btnSeguir')).includes('Siguiente'), 'la copa ofrece la pista siguiente'); await a.click('#btnSeguir'); await b.click('#btnSeguir'); await a.waitForFunction(() => KZ.pantalla === 'carrera' && KZ.carrera.info.copa.n === 1, null, { timeout: 60000 }); ok(true, 'sigue la segunda pista', await a.evaluate(() => KZ.carrera.info.pista));
  await a.keyboard.press('Escape'); ok(await a.isVisible('#pausa'), 'pausa con Escape'); await foto(a, 'pausa'); await a.click('#pOpciones'); ok(await a.isVisible('#opciones'), 'opciones en la carrera'); await foto(a, 'opciones'); await a.click('#opciones .grande'); await a.keyboard.press('Escape'); await a.click('#pSalir'); ok(await en(a, 'menu'), 'abandonar vuelve al menú');
  await a.context().close(); await b.context().close();
}
if (!PARTE || PARTE === 'teclado') { // con el teclado de verdad: acelerar, doblar para el lado que es, derrapar y usar el poder
  const a = await abrir(); await a.click('#btnSolo'); await en(a, 'sala'); await a.evaluate(() => KZ.red.mandar({ t: 'opciones', op: { pista: 'costanera', corredores: 1, vueltas: 1 } })); await a.waitForFunction(() => KZ.sala.op.corredores === 1); await a.click('#btnListo'); await en(a, 'carrera');
  await a.waitForFunction(() => KZ.carrera.larga && KZ.red.ahora() > KZ.carrera.larga, null, { timeout: 60000 }); const k = () => a.evaluate(() => { const q = KZ.carrera.mio.k; return { v: q.v, ang: q.ang, derrape: q.derrape, marcas: KZ.carrera.mio.marcas }; }), gira = (x, y) => Math.atan2(Math.sin(y.ang - x.ang), Math.cos(y.ang - x.ang));
  await a.keyboard.down('ArrowUp'); await espera(2500); const x = await k(); ok(x.v > 12, 'teclado: acelera con la flecha', `${(x.v * 3.6).toFixed(0)} km/h`); await a.keyboard.down('ArrowRight'); await espera(450); const y = await k(); await a.keyboard.up('ArrowRight'); ok(gira(x, y) < -0.05, 'teclado: la derecha dobla a la derecha', gira(x, y).toFixed(2));
  await a.keyboard.down('KeyA'); await espera(450); const z = await k(); ok(gira(y, z) > 0.03, 'teclado: la A dobla a la izquierda', gira(y, z).toFixed(2)); await a.keyboard.down('Space'); let der = false; for (let i = 0; i < 12 && !der; i++) { await espera(120); der = !!(await k()).derrape; } ok(der, 'teclado: espacio y doblar empieza el derrape'); await foto(a, 'derrape'); for (const t of ['Space', 'KeyA', 'ArrowUp']) await a.keyboard.up(t);
  await a.evaluate(() => { const f = KZ.red.mandar; KZ.red.mandar = (m) => { if (m.t === 'usar') window.USO = true; f(m); }; KZ.carrera.mensaje({ t: 'poder', p: 'nitro', n: 1 }); }); await espera(2300); await a.keyboard.press('KeyE'); await espera(400); ok(await a.evaluate(() => window.USO === true), 'teclado: la E usa el poder');
  await a.keyboard.down('ArrowDown'); await espera(3500); const f = await k(); ok(f.v < 1, 'teclado: la flecha para abajo frena', `${(f.v * 3.6).toFixed(0)} km/h`); await a.keyboard.up('ArrowDown'); await a.context().close();
}
if (!PARTE || PARTE === 'celular') {
  const T = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, a = await abrir({ ...T, viewport: { width: 844, height: 390 } }); await foto(a, 'cel_menu'); await a.tap('#btnSolo'); ok(await en(a, 'sala'), 'celular: contra la compu'); await espera(600); await foto(a, 'cel_sala');
  await a.evaluate(() => KZ.red.mandar({ t: 'opciones', op: { pista: 'glaciar', vueltas: 1 } })); await a.tap('#btnListo'); ok(await en(a, 'carrera'), 'celular: larga'); ok(await a.isVisible('#tactil [data-toque=salto]'), 'celular: aparecen los botones');
  await a.waitForFunction(() => KZ.carrera.larga && KZ.red.ahora() > KZ.carrera.larga + 3500, null, { timeout: 60000 }); ok(await a.evaluate(() => KZ.carrera.mio.k.v) > 5, 'celular: acelera solo'); await foto(a, 'cel_carrera');
  const r = await a.evaluate(() => [...document.querySelectorAll('#tactil button')].map((b) => { const q = b.getBoundingClientRect(); return [b.textContent.trim() || b.dataset.toque, Math.round(Math.min(q.width, q.height)), q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight]; })); ok(r.every((q) => q[1] >= 40 && q[2]), 'celular: botones grandes y adentro', r.map((q) => `${q[0]} ${q[1]}`).join(', '));
  await a.context().close(); const p = await abrir({ ...T, viewport: { width: 390, height: 844 } }); await foto(p, 'cel_parado'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'celular parado: nada se sale de costado'); await p.context().close();
}
if (!PARTE || PARTE === 'calidad') for (const [q, maxL, maxT] of [['minima', 110, 420], ['baja', 120, 480], ['alta', 170, 800]]) {
  const a = await abrir({}, q); await a.click('#btnSolo'); await en(a, 'sala'); await a.evaluate(() => KZ.red.mandar({ t: 'opciones', op: { pista: 'feria', vueltas: 1, corredores: 12 } })); await a.waitForFunction(() => KZ.sala.op.corredores === 12); await a.click('#btnListo'); await en(a, 'carrera');
  await a.waitForFunction(() => KZ.carrera.larga && KZ.red.ahora() > KZ.carrera.larga - 3000, null, { timeout: 60000 }); const l = []; for (let i = 0; i < 6; i++) { await espera(500); l.push(await a.evaluate(() => [KZ.render.info.render.calls, KZ.render.info.render.triangles])); }
  const L = Math.max(...l.map((x) => x[0])), M = Math.round(Math.max(...l.map((x) => x[1])) / 1000); ok(L <= maxL && M <= maxT, `calidad ${q}, 12 karts en la largada`, `${L} llamadas, ${M} mil triángulos`); await foto(a, `calidad_${q}`); await a.context().close();
}
ok(!errores.length, 'sin errores de JavaScript ni archivos perdidos', errores.join(' | ')); ok(!/Error/.test(S.salida), 'sin errores en el servidor', S.salida.match(/.*Error.*/)?.[0] || '');
await nav.close(); S.cerrar(); console.log(mal ? `${mal} controles MAL` : 'todo OK'); process.exit(mal ? 1 : 0);
