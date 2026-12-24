// La Última Ficha en el navegador, contra el servidor de verdad: se juega a todo, se vuelve a casa, se pierde, y dos personas
// comparten la plata. Uso: node tools/casino/navegador.mjs [juego…]  → "todo OK".  CAPTURAS=carpeta guarda fotos.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { levantar, espera } from '../util_servidor.mjs';
import { JUEGOS, PISOS } from '../../public/juegos/casino/js/reglas.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const CAPTURAS = process.env.CAPTURAS, pedidos = process.argv.slice(2);
const LISTA = JUEGOS.filter((j) => !pedidos.length || pedidos.includes(j.id));
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const s = await levantar(), DIR = `http://localhost:${s.PORT}/juegos/casino/`;
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errores = [];

async function abrir(op = {}) {
  const c = await nav.newContext({ viewport: { width: 1366, height: 768 }, ...op }), p = await c.newPage();
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errores.push(m.text()); });
  p.setDefaultTimeout(10000);
  await p.goto(DIR);
  await p.waitForFunction(() => window.CASINO);
  return p;
}
async function foto(p, n, entera = false) {
  if (!CAPTURAS) return;
  fs.mkdirSync(CAPTURAS, { recursive: true });
  await p.screenshot({ path: path.join(CAPTURAS, `${n}.png`), fullPage: entera });
}
const E = (p) => p.evaluate(() => ({ fase: CASINO.E?.fase, plata: CASINO.E?.plata, noche: CASINO.E?.noche, objetivo: CASINO.E?.objetivo }));
const hasta = (p, f, a) => p.waitForFunction(f, a, { timeout: 8000 });
const rapido = (p, v = 0) => p.evaluate((x) => { CASINO.ritmo.valor = x; }, v);
const ancho = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
async function poner(p, x) {
  await p.evaluate((q) => CASINO.red.mandar({ t: 'prueba', p: q }), x);
  await hasta(p, (q) => Object.entries(q).every(([k, v]) => CASINO.E[k] === v), x);
}

/** Juega una ronda entera tocando los botones: apuesta, elige lo primero que se pueda y sigue hasta que termina. */
async function ronda(p) {
  await p.evaluate(() => {
    document.querySelector('.tapete .rojo.af, .pastito:nth-child(9), .elecciones .eleccion:not(:disabled)')?.click();
    if (document.querySelector('.barra .principal').disabled) document.querySelector('.barra .bficha').click();
  });
  await p.click('.barra .principal:not(:disabled)');
  for (let i = 0; i < 200; i++) {
    const r = await p.evaluate(() => {
      const m = CASINO.mesa;
      if (!m) return 'sin mesa';
      if (!m.enRonda) return 'fin';
      const b = [...m.el.querySelectorAll('[data-sigue]:not(:disabled), .acciones:not([hidden]) button:not(:disabled)')].filter((x) => x.offsetParent);
      if (b.length) b[Math.floor(Math.random() * b.length)].click();
      return '';
    });
    if (r) return r;
    await espera(60);
  }
  return 'colgada';
}

async function probarSolo() {
  console.log('Solo');
  const p = await abrir();
  await foto(p, '1-menu');
  await p.click('#solo');
  await hasta(p, () => CASINO.fase === 'casino');
  let e = await E(p);
  ok(e.noche === 1 && e.plata === 1000 && e.objetivo === 1150, 'arranca en la noche 1 con $1000');
  ok(await p.evaluate(() => document.getElementById('aCasa').disabled && document.getElementById('lado').hidden), 'no se puede volver a casa sin llegar al objetivo');
  await poner(p, { noche: PISOS.at(-1).noche, plata: 100000 });
  await foto(p, '2-salon');
  for (const j of LISTA) {
    await p.evaluate((id) => CASINO.abrir(id), j.id);
    await foto(p, `mesa-${j.piso}-${j.id}`);
    await rapido(p);
    let bien = 0;
    for (let i = 0; i < 6; i++) { const r = await ronda(p); if (r === 'fin') bien++; else console.log('      ', j.id, r); }
    await rapido(p, 1);
    ok(bien === 6 && await ancho(p), `${j.nombre}: 6 rondas (quedan $${(await E(p)).plata})`);
    await espera(200);
    await foto(p, `mesa-${j.piso}-${j.id}-jugada`);
    await p.click('#atras');
  }
  await poner(p, { noche: 1, plata: 1200, objetivo: 1150 });
  await p.click('#aCasa');
  await hasta(p, () => CASINO.fase === 'casa');
  await espera(400);
  await foto(p, '3-casa');
  const g = await p.evaluate(() => JSON.parse(localStorage.getItem('casino-partida')));
  ok(g.noche === 2 && g.plata === 1200, 'en casa la partida queda guardada para la noche 2');
  await rapido(p);
  await p.click('#casa .principal');
  await p.waitForSelector('#casa >> text=Ir al casino');
  await espera(1500);
  await foto(p, '4-manana');
  await p.click('#casa >> text=Ir al casino');
  await hasta(p, () => CASINO.fase === 'casino' && CASINO.E.noche === 2);
  e = await E(p);
  ok(e.objetivo === 1350 && await p.evaluate(() => !!CASINO.E.juegoNoche), `noche 2: objetivo $${e.objetivo} y hay juego de la noche`);
  await p.reload();
  await hasta(p, () => window.CASINO);
  await p.click('#continuar');
  await hasta(p, () => CASINO.fase === 'casino');
  e = await E(p);
  ok(e.noche === 2 && e.plata === 1200 && e.objetivo === 1350, 'recargar la página y seguir: misma noche, plata y objetivo');
  await rapido(p);
  await poner(p, { plata: 10 });
  await p.evaluate(() => CASINO.abrir('tragamonedas'));
  for (let i = 0; i < 400 && (await E(p)).fase === 'casino'; i++) {
    await p.evaluate(() => { const t = [...document.querySelectorAll('.ajustes button')].find((b) => b.textContent === 'Todo'); if (t && !t.disabled) { t.click(); document.querySelector('.barra .principal').click(); } });
    await espera(40);
  }
  await hasta(p, () => CASINO.fase === 'derrota');
  await espera(300);
  await foto(p, '5-derrota');
  ok(await p.evaluate(() => localStorage.getItem('casino-partida') === null), 'sin plata se pierde y la partida guardada se borra');
  await p.click('#derrota .principal');
  await hasta(p, () => CASINO.fase === 'casino');
  e = await E(p);
  ok(e.noche === 1 && e.plata === 1000, 'empezar de nuevo');
}

async function probarVarios() {
  console.log('De a varios');
  const a = await abrir(), b = await abrir({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await a.fill('#nombre', 'Ana');
  await a.click('#amigos');
  await hasta(a, () => CASINO.fase === 'sala');
  const cod = await a.textContent('#salaCodigo');
  await foto(b, '6-menu-celu');
  await b.fill('#nombre', 'Beto');
  await b.fill('#codigo', cod);
  await b.click('#unirse button');
  await hasta(b, () => CASINO.fase === 'sala');
  await hasta(a, () => CASINO.sala.jugadores.length === 2);
  await foto(a, '7-sala');
  await a.selectOption('#tope', '0.5');
  await a.click('#empezar');
  await hasta(b, () => CASINO.fase === 'casino');
  await foto(b, '8-salon-celu', true);
  await rapido(b);
  await b.evaluate(() => CASINO.abrir('tragamonedas'));
  for (let i = 0; i < 20 && (await E(b)).plata === 1000; i++) { await ronda(b); await espera(80); }
  await hasta(a, () => CASINO.sala.jugadores[1].donde === 'tragamonedas' && document.querySelectorAll('#novedades li').length > 0);
  const [ea, eb] = [await E(a), await E(b)];
  ok(ea.plata === eb.plata && ea.plata !== 1000, `lo que gana o pierde uno le cambia la plata a los dos ($${ea.plata})`);
  await b.click('#atras');
  const no = await a.evaluate(async () => { CASINO.abrir('ruleta'); const r = await CASINO.mesa.jugar({ fichas: { rojo: Math.floor(CASINO.E.plata * 0.8) } }); return [r, document.querySelector('.cartel').textContent]; });
  ok(no[0] === null && /En esta sala/.test(no[1]), 'el tope de la sala frena una apuesta muy grande');
  await a.click('#atras');
  await poner(a, { plata: 2000 });
  await hasta(b, () => CASINO.E.plata === 2000);
  await a.click('#aCasa');
  await hasta(b, () => CASINO.E.votos.length === 1);
  await espera(200);
  ok((await E(a)).fase === 'casino' && /1 de 2/.test(await b.textContent('#aCasa')), 'uno solo no se lleva a todos: queda esperando');
  await foto(a, '9-salon-dos');
  await b.click('#aCasa');
  await hasta(a, () => CASINO.fase === 'casa');
  await hasta(b, () => CASINO.fase === 'casa');
  ok(true, 'cuando los dos quieren, vuelven juntos a casa');
  await foto(b, '10-casa-celu');
  await b.evaluate(() => CASINO.red.mandar({ t: 'salirDeCasa' }));
  await hasta(a, () => CASINO.fase === 'casino');
  await b.evaluate(() => CASINO.red.cortar());
  await hasta(b, () => !CASINO.red.conectado);
  await hasta(b, () => CASINO.red.conectado);
  await hasta(a, () => !CASINO.sala.jugadores[1].ausente);
  ok((await E(b)).noche === 2, 'a uno se le corta y vuelve a la misma noche');
  await poner(a, { noche: PISOS.at(-1).noche, plata: 100000 });
  await rapido(b);
  let bien = 0;
  for (const j of LISTA) {
    await b.evaluate((id) => CASINO.abrir(id), j.id);
    const r = await ronda(b);
    await espera(120);
    const entra = await ancho(b);
    if (r === 'fin' && entra) bien++; else console.log('      ', j.id, r, entra ? '' : 'se sale de costado');
    await foto(b, `celu-${j.piso}-${j.id}`, true);
    await b.click('#atras');
  }
  ok(bien === LISTA.length, `celular: ${bien} de ${LISTA.length} mesas`);
}

await Promise.all([probarSolo, probarVarios].map(async (prueba) => {
  try { await prueba(); } catch (e) { ok(false, `${prueba.name}: ${e.stack.split('\n').slice(0, 5).join('\n')}`); }
}));
ok(errores.length === 0, `sin errores en la consola ${errores.slice(0, 3).join(' | ')}`);
await nav.close();
s.cerrar();
ok(!/Error/.test(s.salida), `sin errores en el servidor ${/Error/.test(s.salida) ? s.salida.slice(-800) : ''}`);
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
