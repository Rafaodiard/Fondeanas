// La cuenta única de punta a punta en Gran Tropezón y en Kartazo, con cuentas de verdad en el navegador: invitar, Unirme desde
// la portada, correr, cobrar los pavos y que queden en la cuenta al volver a la portada y al entrar a Fortnine.
//   node tools/cuentas/juegos.mjs (~3 min) → "todo OK". JUEGO=obstaculos|karts corre uno solo; CAPTURAS=carpeta guarda capturas.
import { createRequire } from 'node:module';
import { levantar } from '../util_servidor.mjs';
import { premioJuego, PAVOS_INICIALES } from '../../public/js/tienda.js';

const { chromium } = createRequire(import.meta.url)('playwright');
let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : 'FALLA', m); if (!c) fallas++; };
// cada juego con su servidor: Gran Tropezón necesita el modo de pruebas (para saltar a la meta) y Kartazo no (acorta los resultados)
const servidores = []; let B;
const servidor = async (env) => { const s = await levantar(env); servidores.push(s); B = `http://localhost:${s.PORT}`; };
const api = async (ruta, tk, cuerpo) => (await fetch(`${B}/api/${ruta}`, { method: cuerpo ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: cuerpo && JSON.stringify(cuerpo) })).json();
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errores = [];
async function persona(usuario) {
  const token = (await api('registro', '', { usuario, clave: 'secreta1' })).token;
  const ctx = await nav.newContext({ viewport: { width: 1100, height: 640 } });
  await ctx.addInitScript((t) => { localStorage.setItem('sf-token', t); localStorage.setItem('tropezon-opciones', '{"calidad":"minima"}'); localStorage.setItem('kz-calidad', 'minima'); }, token);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errores.push(`${usuario}: ${e.message}`));
  p.hasta = (q, ms = 30000) => p.waitForFunction(q, null, { timeout: ms, polling: 60 }).then(() => true, () => false);
  p.foto = (n) => process.env.CAPTURAS && p.screenshot({ path: `${process.env.CAPTURAS}/${n}.jpg`, type: 'jpeg', quality: 85 });
  return { p, token, usuario };
}
// de un punto de control al siguiente, esperando que cada uno cuente, hasta la meta
async function llegar(p) {
  const l = await p.evaluate('[...__tropezon.R.puntos.slice(1).map((q) => [q.p[0], q.p[1] + 0.2, q.p[2] - 0.8]), [__tropezon.R.meta.p[0], __tropezon.R.meta.p[1] + 0.2, __tropezon.R.meta.p[2]]]');
  for (const [k, q] of l.entries()) {
    await p.evaluate(([x, y, z]) => Object.assign(__tropezon.j, { x, y, z, vx: 0, vy: 0, vz: 0 }), q);
    const fin = Date.now() + 5000;
    while (k < l.length - 1 && Date.now() < fin && !await p.evaluate(`(__tropezon.paso(1 / 30), __tropezon.punto > ${k})`));
    for (let i = 0; i < 4; i++) { await p.evaluate('__tropezon.paso(1 / 30)'); await p.waitForTimeout(80); }
  }
}
const JUEGO = process.env.JUEGO, listo = 'window.__tropezon && !document.body.classList.contains("cargando")';
try {
  if (!JUEGO || JUEGO === 'obstaculos') {
    console.log('Gran Tropezón'); await servidor({ SF_TROPEZON: 'molinos,cumbre', SF_TROPEZON_RAPIDO: '0.5' });
    const ana = await persona('Ana'), beto = await persona('Beto_07');
    await api('amigos/pedir', ana.token, { usuario: 'beto_07' }); await api('amigos/aceptar', beto.token, { usuario: 'ana' });
    await api('tienda/reroll', ana.token, {}); // un saldo distinto del inicial, para ver que es el de la cuenta
    const antes = (await api('cuenta', ana.token)).cuenta.pavos;
    const a = ana.p, b = beto.p;
    await b.goto(B); await b.waitForSelector('#cuenta .c-pavos');
    await a.goto(`${B}/juegos/obstaculos/?pruebas&quieto`); await a.hasta(listo, 60000);
    ok(await a.hasta(`document.querySelector('#cuentaMenu .c-pavos')?.textContent.includes('${antes.toLocaleString('es-AR')}')`, 5000), 'el menú del juego muestra la cuenta y sus pavos');
    await a.click('#crear'); await a.hasta('__tropezon.fase === "sala"', 5000);
    const cod = await a.evaluate('__tropezon.sala.codigo');
    ok(await a.evaluate('__tropezon.sala.jugadores[0].nombre') === 'Ana', 'en la sala figura con el nombre de la cuenta');
    await a.selectOption('#optTotal', '0');
    await a.click('#cuentaSala .c-amigos'); await a.waitForSelector('[aria-label="Invitar Beto_07"]', { timeout: 20000 });
    await a.waitForTimeout(300); await a.foto('invitar'); await a.click('[aria-label="Invitar Beto_07"]');
    await a.waitForSelector('text=Invitaste a Beto_07'); await a.keyboard.press('Escape');
    await b.waitForSelector('.c-invitacion .c-unirme', { timeout: 20000 });
    ok(/Gran Tropezón/.test(await b.textContent('.c-invitacion')), 'la invitación le llega en la portada, con el nombre del juego');
    await b.click('.c-invitacion .c-unirme');
    ok(await b.hasta(`document.getElementById('salaCodigo')?.textContent === '${cod}'`, 60000), 'Unirme entra derecho a la sala');
    await b.goto(`${B}/juegos/obstaculos/?pruebas&quieto&sala=${cod}&amigo=1`); await b.hasta(`${listo} && __tropezon.fase === "sala"`, 60000);
    ok(await a.hasta('__tropezon.sala.jugadores.length === 2', 5000), 'están los dos en la sala');

    await a.click('#empezar');
    await Promise.all([a, b].map((p) => p.hasta('__tropezon.fase === "carrera" && __tropezon.t > 0.1', 40000)));
    ok(!await a.isVisible('.c-cuenta >> nth=0') && !await a.isVisible('.c-cuenta >> nth=1'), 'durante la carrera el botón no se ve');
    await llegar(a); await llegar(b); // primera ronda: pasan los dos
    await Promise.all([a, b].map((p) => p.hasta('__tropezon.fase === "carrera" && __tropezon.R.id === "cumbre" && __tropezon.t > 0.1', 40000)));
    await llegar(a);
    ok(await a.hasta('__tropezon.fase === "podio"', 15000) && await b.hasta('__tropezon.fase === "podio"', 5000), 'termina con podio');
    const gana = premioJuego({ puesto: 1, personas: 1 }).total, pierde = premioJuego({ puesto: 2 }).total;
    const [ca, cb] = [(await api('cuenta', ana.token)).cuenta, (await api('cuenta', beto.token)).cuenta];
    ok(ca.pavos === antes + gana && cb.pavos === PAVOS_INICIALES + pierde, `los pavos quedan en la cuenta (${ca.pavos - antes} la que ganó, ${cb.pavos - PAVOS_INICIALES} el otro)`);
    ok(ca.juegos.obstaculos.victorias === 1 && cb.juegos.obstaculos.partidas === 1 && /Gran Tropezón/.test(ca.historial[0].texto), 'y en sus números y movimientos');
    await a.waitForTimeout(300); await a.foto('podio');
    ok((await a.textContent('#pPavos')).includes(`+${gana}`) && (await b.textContent('#pPavos')).includes(`+${pierde}`), 'el podio los muestra');
    await a.goto(B); await a.waitForSelector('#cuenta .c-pavos');
    ok((await a.textContent('#cuenta .c-pavos')).includes(ca.pavos.toLocaleString('es-AR')), 'la portada muestra el saldo nuevo');
    await a.goto(`${B}/salto-final`); await a.hasta('window.__menu?.sesion.cuenta', 90000);
    ok(await a.evaluate('__menu.sesion.cuenta.pavos') === ca.pavos, 'y Fortnine también');
    await a.context().close(); await b.context().close();
  }
  if (!JUEGO || JUEGO === 'karts') {
    console.log('Kartazo'); await servidor({ SF_PRUEBAS: '0' });
    const caro = await persona('Caro'), dani = await persona('Dani_07'), a = caro.p, b = dani.p;
    await api('amigos/pedir', caro.token, { usuario: 'dani_07' }); await api('amigos/aceptar', dani.token, { usuario: 'caro' });
    await api('tienda/reroll', caro.token, {});
    const antes = (await api('cuenta', caro.token)).cuenta.pavos;
    await b.goto(B); await b.waitForSelector('#cuenta .c-pavos');
    await a.goto(`${B}/juegos/karts/`); await a.hasta('window.KZ?.pantalla === "menu"', 90000);
    ok(await a.hasta(`document.querySelector('#cuentaMenu .c-pavos')?.textContent.includes('${antes.toLocaleString('es-AR')}')`, 5000), 'el menú del juego muestra la cuenta y sus pavos');
    ok(!await a.isVisible('#nombre'), 'con cuenta no pide nombre');
    await a.click('#btnCrear'); await a.hasta('KZ.pantalla === "sala"');
    const cod = await a.evaluate('KZ.sala.codigo');
    ok(await a.evaluate('KZ.sala.jugadores[0].nombre') === 'Caro', 'en la sala figura con el nombre de la cuenta');
    await a.click('#invitar .c-amigos'); await a.waitForSelector('[aria-label="Invitar Dani_07"]', { timeout: 20000 });
    await a.waitForTimeout(300); await a.foto('karts_invitar'); await a.click('[aria-label="Invitar Dani_07"]');
    await a.waitForSelector('text=Invitaste a Dani_07'); await a.keyboard.press('Escape');
    await b.waitForSelector('.c-invitacion .c-unirme', { timeout: 20000 });
    ok(/Kartazo/.test(await b.textContent('.c-invitacion')), 'la invitación le llega en la portada, con el nombre del juego');
    await b.click('.c-invitacion .c-unirme');
    ok(await b.hasta(`window.KZ?.pantalla === 'sala' && KZ.sala.codigo === '${cod}'`, 90000), 'Unirme entra derecho a la sala');
    await a.evaluate(() => KZ.red.mandar({ t: 'opciones', op: { pista: 'costanera', vueltas: 1, corredores: 2, cilindrada: 'rapido', poderes: false } }));
    ok(await a.hasta('KZ.sala.jugadores.length === 2 && KZ.sala.jugadores.every((j) => !j.bot)', 5000), 'están los dos en la sala, sin rivales de la compu');
    await a.click('#btnListo');
    await Promise.all([a, b].map((p) => p.hasta('KZ.pantalla === "carrera" && KZ.carrera.larga && KZ.red.ahora() > KZ.carrera.larga', 90000)));
    ok(!await a.isVisible('.c-cuenta >> nth=0') && !await a.isVisible('.c-cuenta >> nth=1'), 'durante la carrera el botón no se ve');
    // maneja con la cabeza de los rivales: Caro como difícil y Dani como fácil
    for (const [p, d] of [[a, 'dificil'], [b, 'facil']]) await p.evaluate(async (dif) => {
      const { manejar, nuevaMente } = await import('/juegos/karts/js/piloto.js'), m = nuevaMente(dif);
      KZ.entrada.leer = function () { const c = KZ.carrera; return Object.assign(this.e, c?.mio?.k ? manejar(c.mio.k, m, c.pista, 1 / 30) : { acel: 0 }, { mira: false }); };
    }, d);
    ok(await a.hasta('KZ.pantalla === "resultados"', 200000) && await b.hasta('KZ.pantalla === "resultados"', 10000), 'terminan y ven los resultados');
    await a.waitForTimeout(700); await a.foto('karts_resultados');
    const [ca, cb] = [(await api('cuenta', caro.token)).cuenta, (await api('cuenta', dani.token)).cuenta];
    const premios = [premioJuego({ puesto: 1, personas: 1 }).total, premioJuego({ puesto: 2 }).total], gano = ca.juegos.karts?.victorias === 1;
    const [pa, pb] = gano ? premios : [...premios].reverse();
    ok(ca.pavos === antes + pa && cb.pavos === PAVOS_INICIALES + pb, `los pavos quedan en la cuenta (${ca.pavos - antes} Caro, ${cb.pavos - PAVOS_INICIALES} Dani)`);
    ok(ca.juegos.karts?.partidas === 1 && cb.juegos.karts?.partidas === 1 && /Kartazo/.test(ca.historial[0].texto), 'y en sus números y movimientos');
    ok((await a.textContent('#rPavos')).includes(`+${pa}`) && (await b.textContent('#rPavos')).includes(`+${pb}`), 'los resultados los muestran');
    await a.goto(B); await a.waitForSelector('#cuenta .c-pavos');
    ok((await a.textContent('#cuenta .c-pavos')).includes(ca.pavos.toLocaleString('es-AR')), 'la portada muestra el saldo nuevo');
    await a.context().close(); await b.context().close();
  }
  ok(!errores.length, `sin errores en la página ${errores.join(' | ')}`);
} catch (e) { ok(false, e.message); } finally { await nav.close(); for (const s of servidores) s.cerrar(); }
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
