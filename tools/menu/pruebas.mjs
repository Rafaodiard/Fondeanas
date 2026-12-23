// Pruebas del menú con cuentas (public/js/menu.js) en un navegador de verdad.
// Uso: node tools/menu/pruebas.mjs  → tiene que terminar con "todo OK".
//   CAPTURAS=carpeta  además guarda una captura de cada pestaña.
// Levanta server.js en otro puerto con una carpeta de datos temporal y una cuenta admin, crea una cuenta desde la
// pantalla, compra en la tienda, equipa, abre una caja, apuesta, usa el panel admin y entra a una partida con bots
// para ver que el personaje sale con las skins de la cuenta.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
const DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-menu-'));
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, ['server.js'], {
  cwd: RAIZ, stdio: 'ignore',
  env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: DATOS, SF_ADMIN_USUARIO: 'Admin', SF_ADMIN_CLAVE: 'clave-admin-123', SF_LIMITE_LOGIN: '1000' },
});
let cerrado = false;
const cerrar = () => { if (cerrado) return; cerrado = true; server.kill(); };
process.on('exit', cerrar);
await espera(900);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const foto = async (page, nombre) => {
  if (!CAPTURAS) return;
  fs.mkdirSync(CAPTURAS, { recursive: true });
  await page.screenshot({ path: path.join(CAPTURAS, `menu-${nombre}.png`), timeout: 120000 });
};
const pavos = (page) => page.evaluate(() => window.__menu.sesion.cuenta?.pavos);
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: CAPTURAS ? 2 : 1 });
  // sin placa de video (swiftshader) el juego avisa una vez cómo prenderla (#avisoPlaca) y ese cartel tapa los clics: se da por visto
  await ctx.addInitScript(() => sessionStorage.setItem('sf-aviso-placa', '1'));
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 300)); });
  await page.goto(`http://localhost:${PORT}/salto-final`);
  await page.waitForFunction(() => window.__menu && window.__game && !document.getElementById('btnCreate').disabled);

  // 1) sin sesión aparece crear cuenta
  ok(await page.isVisible('#login'), 'sin sesión se ofrece crear cuenta');
  await page.fill('#lgUsuario', 'Pepita');
  await page.fill('#lgClave', 'secreta1');
  await page.click('#lgOk');
  await page.waitForFunction(() => window.__menu.sesion.cuenta);
  ok(await pavos(page) === 1000, 'la cuenta nueva arranca con 1000 pavos');
  ok(await page.inputValue('#name') === 'Pepita', 'el nombre del menú es el de la cuenta');
  await espera(1500);
  await foto(page, 'jugar');
  // desafíos del día, lo destacado de la tienda y el modo de la sala con amigos
  ok(await page.locator('#jDesafios .j-desafio').count() === 3, 'la cuenta ve sus tres desafíos del día');
  await page.evaluate(async () => { (await import('/js/menu.js')).avanzoDesafio({ id: window.__menu.sesion.cuenta.desafios.lista[0].id, n: 1 }); });
  ok(/^1 de /.test(await page.textContent('#jDesafios .j-desafio small >> nth=0')), 'el avance que avisa el servidor se ve en el menú');
  await page.click('#jModos [data-modo="duos"]');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('sf-opciones')).modoEquipos === 'duos' && document.querySelector('#jModos .elegido').dataset.modo === 'duos'), 'se eligen dúos para la sala con amigos');
  await page.click('#jModos [data-modo="solos"]');
  const cuantos = await page.inputValue('#mBotsTotal');
  await page.click('.j-pasos button[data-paso="1"]');
  ok(Number(await page.inputValue('#mBotsTotal')) > Number(cuantos) && (await page.textContent('#botsResumenMenu')).includes(`${await page.inputValue('#mBotsTotal')} jugadores`), 'las flechas cambian cuántos juegan');
  await page.click('.j-pasos button[data-paso="-1"]');
  await page.click('#jDestacada');
  ok(await page.evaluate(() => document.getElementById('menu').classList.contains('con-ficha')), 'lo destacado de la tienda abre su ficha');
  await page.click('.d-volver');

  // 2) tienda
  await page.click('[data-p="tienda"]');
  const nTienda = await page.locator('#p-tienda .tarjeta').count();
  ok(nTienda === 8, `la tienda muestra 8 skins (${nTienda})`);
  await page.waitForFunction(() => document.querySelectorAll('#p-tienda .tarjeta img.lista').length >= 8, null, { timeout: 240000 });
  ok(true, 'las fotos de las tarjetas se sacan');
  const barata = await page.evaluate(async () => {
    const { SKIN, precio } = await import('/js/skins.js');
    const c = window.__menu.sesion.cuenta;
    return [...c.tienda.diarios, ...c.tienda.destacados].filter((id) => precio(SKIN[id]) <= c.pavos).sort((a, b) => precio(SKIN[a]) - precio(SKIN[b]))[0];
  });
  ok(!!barata, `hay una skin que alcanza (${barata})`);
  await page.click(`#p-tienda .tarjeta[data-id="${barata}"]`);
  await espera(400);
  await foto(page, 'tienda');
  ok(await page.evaluate(() => document.getElementById('menu').classList.contains('con-ficha')), 'tocar una skin de la tienda la abre a pantalla completa');
  // un clic no compra: hay que mantener apretado
  await page.click('#detalle [data-acc="comprar"]');
  ok(await pavos(page) === 1000 && /Manten/.test(await page.textContent('#dError')), 'un clic corto no compra y dice que hay que mantener');
  await page.hover('#detalle [data-acc="comprar"]');
  await page.mouse.down();
  await page.waitForFunction((id) => window.__menu.sesion.cuenta.skins.includes(id), barata);
  await page.mouse.up();
  await page.waitForSelector('#rlPremio.ver');
  ok(!!(await page.textContent('#rlPremio b')), 'al comprar se festeja');
  await foto(page, 'compra');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#ruleta', { state: 'hidden' });
  await page.click('.d-volver');
  ok(await pavos(page) < 1000, `compró ${barata} y bajaron los pavos (${await pavos(page)})`);
  // reroll
  const antesReroll = await page.evaluate(() => JSON.stringify(window.__menu.sesion.cuenta.tienda.diarios));
  await page.click('#btnReroll');
  await page.waitForFunction((a) => JSON.stringify(window.__menu.sesion.cuenta.tienda.diarios) !== a, antesReroll);
  ok(true, 'el reroll cambia la tienda');

  // 3) casillero: equipar lo comprado
  const tipo = await page.evaluate(async (id) => (await import('/js/skins.js')).SKIN[id].tipo, barata);
  await page.click('[data-p="casillero"]');
  await page.click(`.subpest [data-t="${tipo}"]`);
  await page.click(`#p-casillero .tarjeta[data-id="${barata}"]`);
  await page.click('#detalle [data-acc="equipar"]');
  await page.waitForFunction(([t, id]) => (t === 'baile' ? window.__menu.sesion.cuenta.equipo.bailes.includes(id) : window.__menu.sesion.cuenta.equipo[t] === id), [tipo, barata]);
  ok(true, `equipó ${barata} como ${tipo}`);
  await espera(800);
  await foto(page, 'casillero');

  // orden, filtro por rareza y las que faltan
  await page.click('.subpest [data-t="personaje"]');
  const cas = await page.evaluate(async () => {
    const { SKIN, SKINS } = await import('/js/skins.js'), c = window.__menu.sesion.cuenta, r = {};
    const ids = (g) => [...document.querySelectorAll(`#${g} .tarjeta[data-id]`)].map((t) => t.dataset.id);
    document.querySelector('[data-o="nombre"]').click();
    const n = ids('cGrilla').map((id) => SKIN[id].nombre);
    r.orden = n.every((x, i) => !i || n[i - 1].localeCompare(x) <= 0);
    document.getElementById('cFaltan').click();
    r.faltan = ids('cFaltantes').length === SKINS.filter((s) => s.tipo === 'personaje' && !c.skins.includes(s.id)).length && ids('cFaltantes').every((id) => !c.skins.includes(id));
    document.querySelector('[data-f="4"]').click();
    r.legendarias = ids('cFaltantes').length > 0 && ids('cFaltantes').every((id) => SKIN[id].rareza === 4);
    document.querySelector('#cFaltantes .tarjeta').click();
    r.detalle = document.getElementById('detalle').innerText.replace(/\s+/g, ' ');
    document.querySelector('[data-f="4"]').click(); document.getElementById('cFaltan').click(); document.querySelector('[data-o="rareza"]').click();
    return r;
  });
  ok(cas.orden && cas.faltan && cas.legendarias, 'el casillero ordena, filtra por rareza y muestra las que faltan');
  ok(/No la tenés|Mantené para comprar|Te faltan/i.test(cas.detalle), 'una que no tenés dice dónde se consigue o cuánto sale');

  // 4) caja
  await page.evaluate(() => window.__menu.api('cuenta'));
  await page.click('[data-p="cajas"]');
  await foto(page, 'cajas');
  const p0 = await pavos(page);
  await page.click('#p-cajas .caja:first-child [data-abrir]');
  await page.waitForSelector('#cinta .c-item');
  await espera(2500);
  await foto(page, 'ruleta');
  // con un navegador lento la ruleta puede haber terminado sola mientras se sacaba la captura: mirar el botón y
  // tocarlo en el mismo paso (si no, puede terminar entre los dos y el clic en "Seguir" cierra la ruleta)
  await page.evaluate(() => { const b = document.getElementById('rlSaltar'); if (b.textContent === 'Saltar') b.click(); });
  await page.waitForSelector('#rlPremio.ver');
  ok(await page.evaluate(() => new Set([...document.querySelectorAll('.caja-ico svg')].map((e) => e.innerHTML)).size === document.querySelectorAll('.cajas .caja').length), 'cada caja tiene su dibujo');
  const premio = await page.textContent('#rlPremio b');
  ok(!!premio, `la caja dio: ${premio}`);
  await foto(page, 'premio');
  await page.click('#rlSaltar');
  ok(await pavos(page) !== p0, 'la caja cobró');

  // 5) cara o cruz
  await page.click('[data-p="apuestas"]');
  await page.fill('#apMonto', '10');
  const p1 = await pavos(page);
  await page.click('[data-lado="cara"]');
  await page.waitForFunction(() => /Salió/.test(document.getElementById('apRes')?.textContent || ''));
  const p2 = await pavos(page);
  ok(Math.abs(p2 - p1) === 10, `cara o cruz mueve 10 pavos (${p1} → ${p2})`);
  ok(await page.evaluate(() => { const m = document.getElementById('moneda'), salio = /Salió cruz/.test(document.getElementById('apRes').textContent) ? 'cruz' : 'cara'; return m.classList.contains(salio); }), 'la moneda queda del lado que salió');
  ok(await page.inputValue('#apMonto') === '10', 'el monto queda como lo dejaste');
  await foto(page, 'apuestas');
  ok(!(await page.isVisible('[data-p="admin"]')), 'una cuenta común no ve Admin');

  // 6) admin desde otra ventana
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: CAPTURAS ? 2 : 1 });
  // sin placa de video (swiftshader) el juego avisa una vez cómo prenderla (#avisoPlaca) y ese cartel tapa los clics: se da por visto
  await ctx2.addInitScript(() => sessionStorage.setItem('sf-aviso-placa', '1'));
  const adm = await ctx2.newPage();
  adm.setDefaultTimeout(120000);
  await adm.goto(`http://localhost:${PORT}/salto-final`);
  await adm.waitForFunction(() => window.__menu && !document.getElementById('btnCreate').disabled);
  await adm.click('#lgCambiar');
  await adm.fill('#lgUsuario', 'Admin');
  await adm.fill('#lgClave', 'clave-admin-123');
  await adm.click('#lgOk');
  await adm.waitForFunction(() => window.__menu.sesion.cuenta?.admin);
  await adm.click('[data-p="admin"]');
  await adm.fill('#admBuscar', 'pep');
  await adm.waitForSelector('[data-u="Pepita"]');
  await adm.click('[data-u="Pepita"]');
  await adm.waitForSelector('#admDarPavos');
  await adm.fill('#admPavos', '500');
  const p3 = await pavos(page);
  await adm.click('#admDarPavos');
  await adm.waitForFunction(() => /Listo/.test(document.getElementById('admMsg')?.textContent || ''));
  await foto(adm, 'admin');
  const p4 = await page.evaluate(async () => (await window.__menu.api('cuenta')).cuenta.pavos);
  ok(p4 === p3 + 500, `el admin le dio 500 pavos (${p3} → ${p4})`);
  await ctx2.close();

  // 7) a jugar con bots: el personaje sale con las skins de la cuenta
  await page.click('[data-p="jugar"]');
  const equipo = await page.evaluate(() => window.__menu.sesion.cuenta.equipo);
  await page.click('#btnBots');
  await page.waitForFunction(() => window.__game.room?.phase && window.__game.room.phase !== 'lobby' && window.__game.me.mesh, null, { timeout: 120000 });
  const sk = await page.evaluate(() => window.__game.me.mesh.userData.sk);
  ok(JSON.stringify(sk) === JSON.stringify(equipo), `en la partida el personaje tiene las skins puestas (${JSON.stringify(sk)})`);
  const botsConSkins = await page.evaluate(() => [...window.__game.others.values()].filter((o) => o.mesh.userData.sk?.personaje && o.mesh.userData.sk.personaje !== 'recluta').length);
  ok(botsConSkins > 0, `los bots salen con skins (${botsConSkins})`);
  await ctx.close();

  // 8) sala de espera (con la partida de antes cerrada: varias páginas dibujando a la vez con swiftshader traban todo): la vitrina se muda al fondo de la sala y muestra a los de la sala en 3D con su nombre arriba
  // cada uno en su ventana (en la misma, la pestaña de atrás no dibuja y las esperas no avanzan)
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const ctx4 = await browser.newContext({ viewport: { width: 640, height: 400 } });
  // sin placa de video (swiftshader) el juego avisa una vez cómo prenderla (#avisoPlaca) y ese cartel tapa los clics: se da por visto
  for (const c of [ctx3, ctx4]) await c.addInitScript(() => sessionStorage.setItem('sf-aviso-placa', '1'));
  const s1 = await ctx3.newPage(), s2 = await ctx4.newPage();
  for (const sp of [s1, s2]) {
    sp.setDefaultTimeout(120000);
    sp.on('pageerror', (e) => errores.push(String(e)));
    await sp.goto(`http://localhost:${PORT}/salto-final`);
    await sp.waitForFunction(() => window.__menu && window.__game && !document.getElementById('btnCreate').disabled);
    if (await sp.isVisible('#login')) await sp.click('#lgInvitado');
  }
  ok(await s1.evaluate(() => document.getElementById('menu').dataset.pestana) === 'jugar', 'el menú marca la pestaña Jugar (para el personaje grande)');
  ok(await s1.evaluate(async () => { await document.fonts.ready; return document.fonts.check('20px Anton'); }), 'la fuente de los títulos (Anton) carga');
  await s1.fill('#name', 'Uno');
  await s1.click('#btnCreate');
  await s1.waitForSelector('#lobby:not(.hidden)');
  const enSala = (sp) => sp.evaluate(() => ({
    canvas: document.getElementById('vitrina').parentElement.id || document.getElementById('vitrina').parentElement.className,
    sala: window.__menu.vitrina.enSala,
    nombres: [...document.querySelectorAll('#salaNombres .sala-nombre b')].map((b) => b.textContent),
  }));
  let e1 = await enSala(s1);
  ok(e1.canvas === 'salaEscena' && e1.sala, `en la sala la vitrina va al fondo de la sala (${e1.canvas})`);
  ok(e1.nombres.length === 1 && e1.nombres[0] === 'Uno', `arriba del personaje va su nombre (${e1.nombres})`);
  const codigo = await s1.textContent('#roomCode');
  // el saludo dura menos de 2 s: se anota cuadro a cuadro desde antes de que entre el otro, así no depende de cuándo se mire
  await s1.waitForFunction(() => /^Posa[123]$/.test(window.__menu.vitrina.poses[0]), null, { polling: 200, timeout: 90000 });
  await s1.evaluate(() => { window.__poses = []; const f = () => { const p = window.__menu.vitrina.poses.join(); if (p !== window.__poses.at(-1)) window.__poses.push(p); requestAnimationFrame(f); }; f(); });
  await s2.fill('#name', 'Dos');
  await s2.fill('#code', codigo);
  await s2.click('#btnJoin');
  await s2.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { polling: 500 });
  await s1.waitForFunction(() => document.querySelectorAll('#salaNombres .sala-nombre').length === 2, null, { polling: 500 });
  e1 = await enSala(s1);
  ok(e1.nombres[0] === 'Uno' && e1.nombres[1] === 'Dos', `cuando entra otro aparece al lado (${e1.nombres})`);
  ok(/2 personas/.test(await s1.textContent('#salaCuenta')), 'la sala cuenta a las personas');
  const terminan = await s1.waitForFunction(() => /^Posa[123],Posa[123]$/.test(window.__poses.at(-1)), null, { polling: 200, timeout: 90000 }).then(() => true, () => false);
  const poses = await s1.evaluate(() => window.__poses);
  ok(poses.some((p) => /^Posa[123],Saludo$/.test(p)) && !poses.some((p) => p.startsWith('Saludo')), `el que llega saluda y el que estaba sigue en su pose (${poses.join(' → ')})`);
  ok(terminan, 'después del saludo los dos quedan en pose');
  // el cartel dura 1,4 s: con swiftshader la página puede tardar más que eso en contestar, así que se mira en el mismo paso
  ok(await s1.evaluate(() => { const c = document.getElementById('roomCode'); c.click(); return c.classList.contains('copiado'); }), 'tocar el código muestra "¡Copiado!"');
  await s1.click('#btnSkinsSala');
  e1 = await enSala(s1);
  ok(!e1.sala && e1.canvas.includes('m-lado'), `Cambiar skins devuelve la vitrina al menú (${e1.canvas})`);
  await s1.click('#btnVolverSala');
  e1 = await enSala(s1);
  ok(e1.sala && e1.canvas === 'salaEscena' && e1.nombres.length === 2, 'volver a la sala la trae de nuevo con los dos');
  ok(await s1.locator('#salaNombres .sala-libre').count() === 1, 'el lugar que falta para tres se ve vacío, para invitar');
  await s2.fill('#salaChatInput', 'hola sala');
  await s2.press('#salaChatInput', 'Enter');
  await s1.waitForFunction(() => /Dos: hola sala/.test(document.getElementById('salaChat').textContent), null, { polling: 500 });
  ok(true, 'el chat anda en la sala de espera');
  await foto(s1, 'sala');
  // salir: vuelve al menú, los demás lo ven irse y se puede entrar a otra sala sin recargar
  await s2.click('#btnSalirSala');
  ok(await s2.isVisible('#btnCreate'), 'Salir vuelve al menú');
  await s1.waitForFunction(() => document.querySelectorAll('#salaNombres .sala-nombre').length === 1, null, { polling: 500 });
  await s2.click('#btnCreate');
  await s2.waitForSelector('#lobby:not(.hidden)');
  ok(await s2.textContent('#roomCode') !== codigo, 'después de salir puede crear otra sala');
  await ctx3.close();
  await ctx4.close();

  ok(errores.length === 0, `sin errores en la página${errores.length ? ': ' + [...new Set(errores)].slice(0, 4).join(' | ') : ''}`);
} finally {
  await browser.close();
  cerrar();
  await espera(300);
  fs.rmSync(DATOS, { recursive: true, force: true });
}
console.log(fallas ? `${fallas} pruebas fallaron` : 'todo OK');
process.exit(fallas ? 1 : 0);
