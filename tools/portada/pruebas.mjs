// Pruebas de la portada de juegos (public/index.html + public/portada/) y de las rutas de cada juego.
// Uso: node tools/portada/pruebas.mjs  → tiene que terminar con "todo OK".
//   CAPTURAS=carpeta  además guarda capturas de la portada (compu y celular) y del menú de Salto Final con "← Juegos".
// 1) Node: la lista de juegos está completa (ids únicos, rutas, imágenes y páginas que existen) y las rutas del servidor.
// 2) Navegador, con el servidor de verdad: la portada muestra el destacado y una tarjeta por juego, "Jugar" lleva a
//    Salto Final y el juego carga igual que antes, "← Juegos" vuelve, los links viejos /?sala=… entran a la sala y en
//    el celular no hay scroll de costado.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = path.join(RAIZ, 'public');
const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 1) Node ----------
console.log('Lista de juegos');
const { JUEGOS, SITIO } = await import(path.join(PUBLIC, 'portada/juegos.js'));
const { rutaPagina } = await import(path.join(RAIZ, 'servidor/hosting.js'));
ok(Array.isArray(JUEGOS) && JUEGOS.length > 0 && SITIO?.nombre, 'hay al menos un juego y el sitio tiene nombre');
ok(new Set(JUEGOS.map((j) => j.id)).size === JUEGOS.length && JUEGOS.every((j) => /^[a-z0-9-]+$/.test(j.id)), 'ids únicos, en minúsculas y con guiones');
for (const j of JUEGOS) {
  ok(j.nombre && j.tipo && j.descripcion && Array.isArray(j.etiquetas), `${j.id}: tiene nombre, tipo, descripción y etiquetas`);
  if (j.imagen) ok(fs.existsSync(path.join(PUBLIC, j.imagen)), `${j.id}: la imagen ${j.imagen} existe`);
  if (j.proximamente) continue;
  ok(typeof j.ruta === 'string' && j.ruta.startsWith('/') && j.ruta !== '/', `${j.id}: la ruta ${j.ruta} empieza con / y no es la portada`);
  if (j.pagina) {
    ok(fs.existsSync(path.join(PUBLIC, j.pagina)), `${j.id}: la página ${j.pagina} existe`);
    ok(rutaPagina(j.ruta).url === `/${j.pagina}`, `${j.id}: el servidor sirve ${j.ruta} con ${j.pagina}`);
  } else ok(j.ruta.endsWith('/') && fs.existsSync(path.join(PUBLIC, j.ruta, 'index.html')), `${j.id}: la carpeta ${j.ruta} tiene su index.html`);
}
ok(new Set(JUEGOS.filter((j) => j.ruta).map((j) => j.ruta)).size === JUEGOS.filter((j) => j.ruta).length, 'no hay dos juegos con la misma ruta');
ok(JUEGOS.filter((j) => j.destacado).length <= 1, 'a lo sumo un juego destacado');
ok(JUEGOS.some((j) => j.id === 'salto-final' && j.ruta === '/salto-final' && j.pagina === 'salto-final.html'), 'Salto Final está en /salto-final');

console.log('Rutas');
ok(rutaPagina('/').url === '/index.html', '"/" es la portada');
ok(rutaPagina('/', '/?sala=ABCDE').redirigir === '/salto-final?sala=ABCDE', '/?sala=… (link viejo) redirige a Salto Final con el código');
ok(rutaPagina('/salto-final/', '/salto-final/?x=1').redirigir === '/salto-final?x=1', '/salto-final/ redirige sin la barra');
ok(rutaPagina('/js/main.js').url === '/js/main.js' && rutaPagina('/salto-final.html').url === '/salto-final.html', 'los demás archivos no cambian');
ok(rutaPagina('/juegos/otro/').url === '/juegos/otro/index.html', 'un juego futuro en su carpeta (/juegos/<id>/) sirve su index.html');
const falso = [{ id: 'x', ruta: '/otro-juego', pagina: 'otro.html' }];
ok(rutaPagina('/otro-juego', '/otro-juego', falso).url === '/otro.html', 'un juego nuevo con "pagina" toma su ruta de la lista');

// ---------- 2) Navegador ----------
console.log('Navegador');
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: fs.mkdtempSync('/tmp/sf-portada-') }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await espera(900);
const BASE = `http://localhost:${PORT}`;
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const foto = async (page, nombre) => { if (CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); await page.screenshot({ path: path.join(CAPTURAS, nombre), timeout: 240000 }); } };
try {
  // portada en la compu
  const page = await browser.newPage({ viewport: { width: 1366, height: 800 }, deviceScaleFactor: CAPTURAS ? 2 : 1 });
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  await page.goto(`${BASE}/`);
  await page.waitForFunction(() => window.PORTADA, null, { timeout: 20000 });
  const p = await page.evaluate(() => ({
    titulo: document.title,
    dest: document.querySelector('#destacado .p-dest-nombre')?.textContent,
    jugar: document.querySelector('#destacado .p-jugar')?.getAttribute('href'),
    tarjetas: [...document.querySelectorAll('#listaJuegos a.p-tarjeta')].map((a) => a.getAttribute('href')),
    camino: !!document.querySelector('#listaJuegos .p-camino'),
    cuenta: document.getElementById('sitioCuenta').textContent,
  }));
  ok(p.dest === 'Salto Final' && p.jugar === '/salto-final', 'destacado: Salto Final con "Jugar" a /salto-final');
  ok(p.tarjetas.length === JUEGOS.filter((j) => !j.proximamente && j.ruta).length && p.tarjetas.includes('/salto-final'), `una tarjeta por juego (${p.tarjetas.length})`);
  ok(p.camino, 'tarjeta "Más juegos en camino" al final');
  ok(p.titulo.includes(SITIO.nombre) && /juego/.test(p.cuenta), `título y cuenta de juegos ("${p.titulo}", "${p.cuenta}")`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 20000 });
  ok(await page.evaluate(() => [...document.images].every((i) => i.naturalWidth > 0)), 'las portadas de los juegos cargan');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.p-dest-nombre')).fontFamily.includes('Anton')), 'títulos con la fuente Anton');
  await page.evaluate(() => document.fonts.ready);
  await foto(page, 'portada.png');

  // "Jugar" → Salto Final carga igual que antes
  await page.click('#destacado .p-jugar');
  await page.waitForURL(`${BASE}/salto-final`, { timeout: 20000 });
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
  ok(true, '"Jugar" abre /salto-final y el juego carga (menú listo para crear sala)');
  const juegos = await page.evaluate(() => { const a = document.getElementById('btnJuegos'); const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), visible: r.width > 0 && r.height > 0 }; });
  ok(juegos.href === '/' && juegos.visible, 'el menú del juego tiene "← Juegos" a la vista');
  await page.evaluate(() => document.getElementById('lgInvitado')?.click());
  await foto(page, 'menu_salto_final.png');
  // la sala anda igual: crear sala por WebSocket desde la ruta nueva
  await page.fill('#name', 'Rafa');
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 30000 });
  const codigo = await page.evaluate(() => document.getElementById('roomCode').textContent.trim());
  ok(/^[A-Z0-9]{5}$/.test(codigo), `crear sala desde /salto-final anda (código ${codigo})`);
  // con la sala abierta, el menú encima ("Cambiar skins") no muestra "← Juegos" (saldría de la sala)
  await page.evaluate(() => document.getElementById('btnSkinsSala').click());
  await espera(300);
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('btnJuegos')).display === 'none'), 'con la sala abierta, "← Juegos" se esconde');
  ok(errores.length === 0, `sin errores en la consola${errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''}`);

  // link viejo de invitación
  const p2 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p2.goto(`${BASE}/?sala=${codigo}`);
  await p2.waitForFunction(() => window.__game && document.getElementById('code'), null, { timeout: 120000 });
  ok(new URL(p2.url()).pathname === '/salto-final' && await p2.evaluate(() => document.getElementById('code').value) === codigo, 'link viejo /?sala=… abre Salto Final con el código puesto');
  await p2.close();

  // "← Juegos" vuelve a la portada
  const p3 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p3.goto(`${BASE}/salto-final`);
  await p3.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
  await p3.evaluate(() => document.getElementById('lgInvitado')?.click());
  await p3.click('#btnJuegos');
  await p3.waitForFunction(() => window.PORTADA, null, { timeout: 20000 });
  ok(new URL(p3.url()).pathname === '/', '"← Juegos" vuelve a la portada');
  await p3.close();
  await page.close();

  // celular
  const cel = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: CAPTURAS ? 2 : 1, isMobile: true, hasTouch: true });
  await cel.goto(`${BASE}/`);
  await cel.waitForFunction(() => window.PORTADA, null, { timeout: 20000 });
  await cel.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 20000 });
  const anchoCel = await cel.evaluate(() => ({ doc: document.documentElement.scrollWidth, vista: window.innerWidth }));
  ok(anchoCel.doc <= anchoCel.vista, `celular: la portada no se sale de costado (${anchoCel.doc} ≤ ${anchoCel.vista})`);
  const boton = await cel.evaluate(() => document.querySelector('#destacado .p-jugar').getBoundingClientRect().width);
  ok(boton > 300, `celular: el botón "Jugar" ocupa el ancho (${Math.round(boton)} px)`);
  await cel.evaluate(() => document.fonts.ready);
  await foto(cel, 'portada_celular.png');
  await cel.goto(`${BASE}/salto-final`);
  await cel.waitForFunction(() => document.getElementById('btnJuegos'), null, { timeout: 60000 });
  await cel.evaluate(() => document.getElementById('lgInvitado')?.click());
  await espera(500);
  const enMenu = await cel.evaluate(() => { const r = document.getElementById('btnJuegos').getBoundingClientRect(); return r.width > 0 && r.right <= window.innerWidth; });
  ok(enMenu, 'celular: "← Juegos" se ve en el menú del juego');
  await foto(cel, 'menu_celular.png');
  await cel.close();
} finally {
  await browser.close();
  server.kill();
}
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
