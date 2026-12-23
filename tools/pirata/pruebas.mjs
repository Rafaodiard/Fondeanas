// Pruebas de la tienda pirata: el acceso que toca 1 en 500 al abrir un cofre y deja la tienda gratis 14 días.
// Uso: node tools/pirata/pruebas.mjs  → tiene que terminar con "todo OK".
//   CAPTURAS=carpeta  además prueba en el navegador (Playwright, lento con swiftshader: unos minutos) y guarda capturas:
//                     el cartel en la partida, el haz dorado del cofre, la pantalla de "acceso desbloqueado", la de
//                     reclamado y la tienda con todo gratis.
// 1) la lógica (servidor/cuentas.js): chance, fichas, activar, 14 días, gratis, no se vende ni va a contratos, admin,
//    guardado y cuentas viejas sin el campo
// 2) el servidor de verdad (SF_PIRATA_CHANCE=1): abrir un cofre con cuenta lo da (y avisa a la sala con el haz), sin
//    cuenta no; reclamar por la API y comprar gratis (con SF_JUGADORES_MAPA=30 se juega la isla entera y todos los
//    cofres arrancan cerrados)
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';
import { Cuentas } from '../../servidor/cuentas.js';
import { SKIN, SKINS, precio } from '../../public/js/skins.js';
import { PIRATA, rng } from '../../public/js/tienda.js';
import { CHEST_HOLD } from '../../public/js/items.js';
import { World } from '../../public/js/world.js';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : 'FALLA', m); if (!c) fallas++; };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sf-pirata-'));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// los cofres se abren manteniendo la tecla CHEST_HOLD segundos: chestStart, esperar y chest
const abrirCofre = async (ws, idx) => { ws.send(JSON.stringify({ t: 'chestStart', idx })); await espera(CHEST_HOLD * 1000 + 100); ws.send(JSON.stringify({ t: 'chest', idx })); };
const DIA = 86400000;

// ---------------------------------------------------------------------------------------------------------------
console.log('Reglas');
ok(PIRATA.chance === 1 / 500 && PIRATA.dias === 14, 'la chance es 1 en 500 y dura 14 días');
{
  const c = new Cuentas({ carpeta: tmp(), rand: rng(4242), log: { warn() {} } });
  const u = { usuario: 'x', historial: [], pirata: null };
  c.guardarYa = () => Promise.resolve();
  const n = 400000;
  let salio = 0;
  for (let i = 0; i < n; i++) if (c.tirarPirata(u)) salio++;
  const p = 1 / 500, desvio = Math.sqrt(n * p * (1 - p));
  ok(Math.abs(salio - n * p) < 4 * desvio, `en ${n.toLocaleString('es-AR')} cofres salió ${salio} veces (se esperan ${n * p} ± ${Math.round(4 * desvio)})`);
  ok(u.pirata.fichas === salio && u.pirata.encontradas === salio, 'cada vez que sale queda una ficha guardada en la cuenta');
}

console.log('Cuentas (lógica)');
{
  const carpeta = tmp();
  let t = Date.UTC(2026, 10, 29, 15);
  let azar = 0.5;
  const c = new Cuentas({ carpeta, ahora: () => t, rand: () => azar, log: { warn() {} } });
  const r = await c.registrar('Pirata_1', 'secreto123');
  const u = c.usuario('pirata_1');
  ok(r.cuenta.pirata && r.cuenta.pirata.fichas === 0 && !r.cuenta.pirata.activa, 'una cuenta nueva no tiene acceso');
  ok(!c.activarPirata(u).ok, 'sin fichas no se puede reclamar');
  const tienda = c.publica(u).tienda;
  const ids = [...tienda.destacados, ...tienda.diarios];
  const barata = ids.slice().sort((a, b) => precio(SKIN[a]) - precio(SKIN[b]))[0];
  azar = 0.5;
  ok(!c.tirarPirata(u), 'con el azar en 0,5 no sale (hace falta menos de 0,002)');
  azar = 0.0019;
  ok(c.tirarPirata(u) && u.pirata.fichas === 1, 'con el azar en 0,0019 sale');
  ok(c.publica(u).historial[0].tipo === 'pirata', 'queda anotado en el historial');
  // sin activar todavía cobra
  const p0 = u.pavos;
  ok(c.comprar(u, barata).ok && u.pavos === p0 - precio(SKIN[barata]), 'sin reclamar el acceso la tienda cobra');
  // activar
  const a = c.activarPirata(u);
  ok(a.ok && u.pirata.fichas === 0 && u.pirata.hasta === t + 14 * DIA && a.cuenta.pirata.activa && a.cuenta.pirata.queda === 14 * DIA, 'reclamar lo activa por 14 días exactos');
  // todo lo de la tienda gratis, incluidas las más caras
  u.pavos = 0;
  let todoGratis = true;
  for (const id of ids) {
    if (c.tiene(u, id)) continue;
    const k = c.comprar(u, id);
    todoGratis &&= k.ok && k.gratis && u.pavos === 0 && u.skins.includes(id);
  }
  ok(todoGratis, `con 0 pavos se lleva gratis las ${ids.length} skins de la tienda del día`);
  ok(ids.filter((id) => id !== barata).every((id) => u.pirata.reclamadas.includes(id)), 'lo reclamado queda marcado como de la tienda pirata');
  const trajeConMochila = ids.map((id) => SKIN[id]).find((s) => s.incluye);
  if (trajeConMochila) ok(u.pirata.reclamadas.includes(trajeConMochila.incluye), 'la mochila que trae un traje también queda marcada');
  ok(!c.comprar(u, SKINS.find((s) => !s.gratis && !ids.includes(s.id)).id).ok, 'lo que no está en la tienda del día no se puede reclamar');
  ok(!c.reroll(u).ok, 'volver a sortear la tienda sigue costando pavos');
  ok(!c.abrirCaja(u, 'recluta').ok, 'las cajas siguen costando pavos');
  const reclamada = ids.find((id) => id !== barata && SKIN[id].tipo !== 'mochila' && SKIN[id].rareza < 4) || ids.find((id) => id !== barata && SKIN[id].tipo !== 'mochila');
  ok(!c.vender(u, reclamada).ok && u.skins.includes(reclamada), 'lo reclamado gratis no se puede vender');
  u.pavos = 100;
  ok(c.vender(u, barata).ok, 'lo comprado con pavos antes de activarla sí se vende');
  const deRareza = (r) => SKINS.filter((s) => !s.gratis && s.rareza === r);
  const rec = SKIN[reclamada];
  const cinco = [reclamada, ...deRareza(rec.rareza).filter((s) => s.id !== reclamada).slice(0, 4).map((s) => s.id)];
  for (const id of cinco) if (!u.skins.includes(id)) u.skins.push(id);
  if (rec.rareza < 4) ok(!c.contrato(u, cinco).ok && cinco.every((id) => u.skins.includes(id)), 'lo reclamado gratis no se puede entregar en un contrato');
  // otra ficha mientras está activa: suma 14 días
  azar = 0;
  c.tirarPirata(u);
  t += 3 * DIA;
  ok(c.activarPirata(u).ok && u.pirata.hasta === Date.UTC(2026, 10, 29, 15) + 28 * DIA, 'una segunda ficha con la tienda activa suma 14 días más');
  // se vence
  t = u.pirata.hasta + 1;
  const pub = c.publica(u);
  ok(!pub.pirata.activa && pub.pirata.queda === 0, 'pasados los días deja de estar activa');
  const hoy = c.publica(u).tienda;
  const otra = [...hoy.destacados, ...hoy.diarios].find((id) => !c.tiene(u, id));
  u.pavos = 0;
  if (otra) ok(!c.comprar(u, otra).ok, 'vencida, la tienda vuelve a cobrar');
  // admin
  await c.registrar('Comun', 'otraclave1');
  const adm = await c.asegurarAdmin('Jefa', 'claveadmin1');
  ok(!c.dar(c.usuario('comun'), 'pirata_1', { pirata: true }).ok, 'una cuenta común no puede dar accesos');
  const d = c.dar(adm, 'comun', { pirata: true });
  ok(d.ok && c.usuario('comun').pirata.fichas === 1 && c.datos.registroAdmin.some((x) => x.detalle.includes('pirata')), 'el admin puede dar un acceso (para probar) y queda registrado');
  ok(c.ver('comun').usuario.pirata.fichas === 1, 'el admin ve los accesos de cada cuenta');
  // admin le saca una skin reclamada: deja de estar marcada
  ok(c.quitar(adm, 'pirata_1', reclamada).ok && !u.pirata.reclamadas.includes(reclamada), 'si el admin saca una skin reclamada deja de estar marcada');
  // cuenta vieja (de antes de la tienda pirata, sin el campo)
  const vieja = c.usuario('comun');
  delete vieja.pirata;
  ok(c.publica(vieja).pirata.fichas === 0 && !c.dePirata(vieja, 'dragon'), 'una cuenta vieja sin el campo funciona');
  // guardado
  c.guardarYa();
  const c2 = new Cuentas({ carpeta, ahora: () => t, log: { warn() {} } });
  const u2 = c2.usuario('pirata_1');
  ok(u2.pirata.hasta === u.pirata.hasta && u2.pirata.encontradas === 2 && u2.pirata.reclamadas.length === u.pirata.reclamadas.length, 'todo sigue igual al volver a cargar el archivo');
  fs.rmSync(carpeta, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------------------------------------------
console.log('Servidor (cofres de verdad)');
const PORT = 4100 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}`;
const datos = tmp();
const srv = spawn(process.execPath, ['server.js'], {
  cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: datos, SF_PIRATA_CHANCE: '1', SF_JUGADORES_MAPA: '30', SF_LIMITE_LOGIN: '1000', SF_ADMIN_USUARIO: '', SF_ADMIN_CLAVE: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
await new Promise((res, rej) => {
  let out = '';
  srv.stdout.on('data', (d) => { out += d;  if (out.includes('Salto Final en')) res(); });
  srv.stderr.on('data', (d) => { out += d; });
  srv.on('exit', () => rej(new Error(`el servidor se cerró:\n${out}`)));
});
process.on('exit', () => srv.kill());
const pedir = async (metodo, ruta, cuerpo, token) => {
  const r = await fetch(BASE + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  return { status: r.status, ...(await r.json()) };
};
const conectar = () => new Promise((res) => { const w = new WebSocket(`ws://127.0.0.1:${PORT}`); w.msgs = []; w.on('message', (d) => w.msgs.push(JSON.parse(d))); w.on('open', () => res(w)); });
const esperar = async (w, f, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = w.msgs.find(f); if (m) return m; await espera(30); } return null; };
try {
  const reg = await pedir('POST', '/api/registro', { usuario: 'Saqueadora', clave: 'mi-clave-1' });
  const tk = reg.token;
  ok((await pedir('POST', '/api/tienda/pirata', {}, tk)).status === 400, 'reclamar sin tener un acceso: error');
  const a = await conectar();
  a.send(JSON.stringify({ t: 'create', name: 'x', token: tk }));
  const wa = await esperar(a, (m) => m.t === 'welcome');
  const b = await conectar();
  b.send(JSON.stringify({ t: 'join', code: wa.room.code, name: 'Invitado' }));
  const wb = await esperar(b, (m) => m.t === 'welcome');
  a.send(JSON.stringify({ t: 'start' }));
  await esperar(a, (m) => m.t === 'matchStart', 6000);
  await esperar(a, (m) => m.t === 'phase' && m.phase === 'playing', 8000);
  const w = new World(wa.room.seed, wa.room.islandSize || 1200);
  const [i1, i2] = [0, 1];
  const [c1, c2] = [w.chestSpots[i1], w.chestSpots[i2]];
  for (const [ws, c] of [[a, c1], [b, c2]]) {
    ws.send(JSON.stringify({ t: 'jump' }));
    await espera(150);
    ws.send(JSON.stringify({ t: 'state', p: [c.x + 1, c.y, c.z], s: 'ground' }));
  }
  await espera(200);
  a.msgs.length = 0; b.msgs.length = 0;
  await abrirCofre(b, i2);
  ok(await esperar(b, (m) => m.t === 'chestOpen' && m.idx === i2), 'el invitado abre un cofre');
  await espera(400);
  ok(!b.msgs.some((m) => m.t === 'pirata' || m.t === 'cofrePirata'), 'sin cuenta el acceso no sale (no habría dónde guardarlo)');
  await abrirCofre(a, i1);
  const pm = await esperar(a, (m) => m.t === 'pirata');
  ok(pm && pm.idx === i1 && pm.cuenta.pirata.fichas === 1 && !pm.cuenta.pirata.activa, 'con cuenta y SF_PIRATA_CHANCE=1: al abrir el cofre llega el acceso, guardado sin reclamar');
  const cp = await esperar(b, (m) => m.t === 'cofrePirata');
  ok(cp && cp.idx === i1, 'los demás de la sala ven el haz dorado de ese cofre');
  ok(!b.msgs.some((m) => m.t === 'pirata'), 'el acceso le llega solo a quien abrió el cofre');
  const act = await pedir('POST', '/api/tienda/pirata', {}, tk);
  ok(act.ok && act.cuenta.pirata.activa && act.cuenta.pirata.fichas === 0 && Math.abs(act.cuenta.pirata.queda - 14 * DIA) < 5000, 'POST /api/tienda/pirata lo reclama: 14 días');
  const cara = [...act.cuenta.tienda.destacados, ...act.cuenta.tienda.diarios].sort((x, y) => precio(SKIN[y]) - precio(SKIN[x]))[0];
  const compra = await pedir('POST', '/api/tienda/comprar', { id: cara }, tk);
  ok(compra.ok && compra.gratis && compra.cuenta.pavos === 1000, `la más cara de la tienda (${SKIN[cara].nombre}, ${precio(SKIN[cara])}) sale gratis`);
  ok((await pedir('POST', '/api/vender', { id: cara }, tk)).status === 400, 'y no se puede vender');
  a.close(); b.close();
} catch (e) {
  console.error(e);
  fallas++;
}

// ---------------------------------------------------------------------------------------------------------------
if (CAPTURAS) {
  console.log('Navegador (capturas)');
  fs.mkdirSync(CAPTURAS, { recursive: true });
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const foto = (page, nombre) => page.screenshot({ path: path.join(CAPTURAS, nombre), timeout: 240000 });
  try {
    const reg = await pedir('POST', '/api/registro', { usuario: 'Rafa', clave: 'mi-clave-1' });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
    await page.addInitScript(() => sessionStorage.setItem('sf-aviso-placa', '1')); // el aviso de placa de video taparía las capturas
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e)));
    await page.addInitScript((tk) => localStorage.setItem('sf-token', tk), reg.token);
    await page.goto(`${BASE}/salto-final`);
    await page.waitForFunction(() => window.__game && window.__menu?.sesion.cuenta && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
    await page.evaluate(() => document.getElementById('btnCreate').click());
    await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 120000 });
    await page.evaluate(() => document.getElementById('btnStart').click());
    await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 60000 });
    // el servidor deja saltar recién en la fase 'playing' (y abrir cofres solo en tierra)
    await page.waitForFunction(() => window.__game.room?.phase === 'playing', null, { timeout: 90000 });
    // al lado de un cofre de un pueblo, mirándolo
    const cofre = await page.evaluate(() => {
      const g = window.__game;
      g.sendMsg({ t: 'jump' });
      const p = g.world.pois[0];
      let idx = 0, mejor = 1e9;
      g.world.chestSpots.forEach((c, i) => { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < mejor) { mejor = d; idx = i; } });
      const c = g.world.chestSpots[idx];
      return { idx, x: c.x, y: c.y, z: c.z };
    });
    const pararEn = (x, z, mira) => page.evaluate(([x, z, mira]) => {
      const g = window.__game;
      g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.onGround = true;
      g.me.yaw = Math.atan2(-(mira.x - x), -(mira.z - z)); g.me.pitch = -0.05;
      g.me.pos.set(x, g.world.groundHeight(x, z, mira.y + 3), z);
    }, [x, z, mira]);
    await pararEn(cofre.x + 1.6, cofre.z + 1.6, cofre);
    await espera(2500);
    // el servidor tiene que tenerte en tierra y al lado del cofre (a la altura del cofre, aunque el piso de la casa
    // esté arriba o abajo de lo que dice groundHeight)
    await page.evaluate((c) => window.__game.sendMsg({ t: 'state', p: [c.x + 1.2, c.y, c.z + 1.2], s: 'ground' }), cofre);
    await espera(300);
    // se mantiene "apretado" CHEST_HOLD segundos (sin placa de video cada cuadro tarda segundos y el chest llegaría
    // pasado el margen que da el servidor) y se repite la posición al lado del cofre
    await page.evaluate(([c, hold]) => {
      const g = window.__game, aca = () => g.sendMsg({ t: 'state', p: [c.x + 1.2, c.y, c.z + 1.2], s: 'ground' });
      const dibujar = g.renderer.render;
      g.renderer.render = () => {}; // mientras tanto no se dibuja, así los cuadros no tardan segundos
      aca();
      g.sendMsg({ t: 'chestStart', idx: c.idx });
      setTimeout(() => { aca(); g.sendMsg({ t: 'chest', idx: c.idx }); g.renderer.render = dibujar; }, hold * 1000 + 150);
    }, [cofre, CHEST_HOLD]);
    await page.waitForFunction(() => document.getElementById('pirataHallazgo')?.classList.contains('ver'), null, { timeout: 60000 }).catch(async (e) => {
      console.log(await page.evaluate((i) => { const g = window.__game; return JSON.stringify({ abierto: g.world.chestMeshes[i].userData.open, estado: g.me.state, fase: g.room.phase, cuenta: !!window.__menu.sesion.cuenta, pirata: window.__menu.sesion.cuenta?.pirata }); }, cofre.idx));
      throw e;
    });
    ok(true, 'en la partida aparece el cartel de "ACCESO PIRATA"');
    ok(await page.evaluate((i) => !!window.__game.world.chestMeshes[i].userData.pirata, cofre.idx), 'el cofre larga el haz dorado');
    // sin placa de video cada cuadro tarda: para la captura se lo deja quieto en el momento lindo (1,6 s)
    const congelar = (ms) => page.evaluate((ms) => {
      document.getElementById('clickToPlay')?.classList.add('hidden');
      for (const a of document.getAnimations()) { if (a.effect?.target?.closest?.('#pirataHallazgo, #pirataPantalla')) { a.currentTime = ms + (a.effect.getTiming().delay || 0) * 0; a.pause(); } }
    }, ms);
    await page.evaluate(() => window.__pirata.hallazgo({ dur: 1e9 }));
    await espera(200);
    await congelar(1600);
    await foto(page, 'pirata-cartel.png');
    // el haz dorado desde lejos (se vuelve a prender largo para la captura)
    await page.evaluate((i) => { document.getElementById('pirataHallazgo').style.display = 'none'; const w = window.__game.world; w.chestMeshes[i].userData.pirata = null; w.cofrePirata(i, 600); }, cofre.idx);
    await pararEn(cofre.x + 18, cofre.z + 18, { ...cofre, y: cofre.y });
    await page.evaluate(() => { window.__game.me.pitch = 0.3; document.getElementById('clickToPlay')?.classList.add('hidden'); });
    await espera(4000);
    await page.evaluate(() => document.getElementById('clickToPlay')?.classList.add('hidden'));
    await foto(page, 'pirata-haz.png');
    // morir: termina la partida y se vuelve a la sala → aparece la pantalla de acceso desbloqueado
    await page.evaluate(() => { const h = document.getElementById('pirataHallazgo'); h.style.display = ''; h.className = 'pr-hallazgo'; window.__game.sendMsg({ t: 'fall', dmg: 999 }); });
    await page.waitForFunction(() => document.getElementById('pirataPantalla')?.classList.contains('ver'), null, { timeout: 90000 });
    ok(true, 'al volver a la sala aparece "¡Acceso a la tienda pirata desbloqueado!"');
    await espera(1500);
    await foto(page, 'pirata-desbloqueado.png');
    await page.evaluate(() => document.getElementById('ppReclamar').click());
    await page.waitForFunction(() => document.getElementById('pirataPantalla').classList.contains('reclamado'), null, { timeout: 30000 });
    await espera(1400);
    await foto(page, 'pirata-reclamado.png');
    ok(await page.evaluate(() => window.__menu.sesion.cuenta.pirata.activa), 'al tocar Reclamar la cuenta queda con la tienda pirata activa');
    await page.evaluate(() => document.getElementById('ppReclamar').click()); // "Ir a la tienda"
    await page.waitForFunction(() => document.querySelector('#p-tienda .pirata-banda') && !document.getElementById('p-tienda').classList.contains('hidden'), null, { timeout: 30000 });
    await espera(2500);
    await foto(page, 'pirata-tienda.png');
    const gratis = await page.evaluate(() => document.querySelectorAll('#p-tienda .precio-pirata').length);
    ok(gratis > 0, `la tienda muestra GRATIS (${gratis} skins)`);
    ok(!errores.length, `sin errores en la página${errores.length ? `: ${errores.join(' | ')}` : ''}`);
    // celular
    await page.setViewportSize({ width: 390, height: 800 });
    await page.evaluate(() => { window.__pirata.pantallaDesbloqueo({ pirata: { fichas: 2, activa: true, dias: 14 } }, { reclamar: async () => ({ ok: false, error: 'prueba' }) }); });
    await espera(1500);
    await foto(page, 'pirata-celular.png');
    await page.close();
  } catch (e) {
    console.error(e);
    fallas++;
  } finally {
    await browser.close();
  }
}

srv.kill();
await espera(300);
try { fs.rmSync(datos, { recursive: true, force: true }); } catch { /* el servidor todavía estaba guardando */ }
console.log(fallas ? `\n${fallas} FALLAS` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
