// La Última Ficha en el navegador, contra el servidor de verdad. Uso: node tools/casino/navegador.mjs [parte…]  → "todo OK".
// Partes (sin nada, van todas juntas): noches, amigos, y piso1 a piso5 (se juega a todo lo que ese piso suma y se fija que los
// botones de cada mesa entren en la pantalla de una compu y de un celular). CAPTURAS=carpeta guarda fotos.
// La placa de video es por software: se frena el dibujo y se avanza a mano, así no tarda.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { levantar, espera } from '../util_servidor.mjs';
import { JUEGOS, PISOS } from '../../public/juegos/casino/js/reglas.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const CAPTURAS = process.env.CAPTURAS, pedidas = process.argv.slice(2);
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const s = await levantar(), DIR = `http://localhost:${s.PORT}/juegos/casino/`;
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errores = [];
const PANTALLAS = { compu: { width: 1366, height: 768 }, parado: { width: 390, height: 844 }, acostado: { width: 844, height: 390 } };

async function abrir(op = {}) {
  const c = await nav.newContext({ viewport: PANTALLAS.compu, ...op }), p = await c.newPage();
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errores.push(m.text()); });
  p.setDefaultTimeout(20000);
  await p.goto(DIR);
  await p.waitForSelector('body[data-listo]');
  await p.evaluate(() => {
    const C = window.CASINO, m = C.motor, q = m.caminar;
    C.ritmo.valor = 0; m.frenado = true;
    const espera = (ms) => new Promise((ok2) => setTimeout(ok2, ms));
    window.T = {
      /** Camina hacia adelante unos segundos, sin dibujar. */
      anda(seg) { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); for (let i = 0; i < seg / 0.03; i++) q.cuadro(0.03); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); for (let i = 0; i < 10; i++) q.cuadro(0.03); return m.buscar()?.texto || null; },
      mirar(x, z) { q.yaw = Math.atan2(-(x - q.x), -(z - q.z)); q.pitch = 0; for (let i = 0; i < 12; i++) q.cuadro(0.05); },
      usar() { q.cuadro(0.001); m.buscar()?.hacer(); },
      cuadros(n = 1, dt = 0.05) { for (let i = 0; i < n; i++) m.dibujar(dt); },
      mesa: (id) => m.lugar.mesas.find((x) => x.id === id),
      /** Qué botones de la mesa quedan fuera de la pantalla. */
      afuera() {
        for (let i = 0; i < 20; i++) q.cuadro(0.05); m.camara.updateMatrixWorld(); m.lugar.grupo.updateMatrixWorld(true);
        if (q.tactil) { T.cuadros(3); document.body.classList.contains('sentado'); return [...document.querySelectorAll('#teclas button, #levantar')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 40 || r.height < 40 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight + 1; }).map((b) => b.textContent); }
        return C.juegos.consola.teclas.filter((t) => { const v = t.g.getWorldPosition(m.camara.position.clone()).project(m.camara); return Math.abs(v.x) > 0.99 || Math.abs(v.y) > 0.97; }).map((t) => t.clave || t.texto);
      },
      async ronda() {
        const J = C.juegos, c = J.consola;
        if (!J.actual) return 'no se sentó';
        if (J.actual.def.sueltas) J.actual.m.sueltas.tocar(J.actual.id === 'ruleta' ? 'rojo' : 7);
        const j = c.tecla('jugar'); if (!j.si) return 'no se puede apostar';
        c.apretar(j);
        for (let i = 0; i < 400; i++) {
          await espera(10);
          if (!J.enRonda) return 'fin';
          if (J.caminante) { // baldosas: se pisa una al azar y después se cobra
            const M = J.caminante, v = M.vivo; if (v.pregunta()) { v.usar(); continue; }
            const p = M.g.localToWorld(m.camara.position.clone().set((Math.floor(Math.random() * 5) - 2) * 1.2, 0, 2.4)); q.x = M.x + 9; q.z = M.z + 9; v.cuadro(0.05); q.x = p.x; q.z = p.z; v.cuadro(0.05);
          } else if (J.turno) { const l = c.teclas.filter((t) => !t.op && t.si); if (l.length) c.apretar(l[Math.floor(Math.random() * l.length)]); else { const t = J.actual.m.tocables.map((x) => x.userData.toca).filter((x) => !x.si || x.si()); if (t.length) t[Math.floor(Math.random() * t.length)].hacer(); } }
        }
        return 'colgada';
      },
    };
  });
  return p;
}
async function foto(p, n) {
  if (!CAPTURAS) return;
  fs.mkdirSync(CAPTURAS, { recursive: true });
  await p.evaluate(() => CASINO.motor.lugar && T.cuadros(3, 0.3));
  await p.screenshot({ path: path.join(CAPTURAS, `${n}.png`) });
}
const E = (p) => p.evaluate(() => ({ fase: CASINO.E?.fase, plata: CASINO.E?.plata, noche: CASINO.E?.noche, objetivo: CASINO.E?.objetivo }));
const hasta = (p, f, a) => p.waitForFunction(f, a, { timeout: 15000, polling: 40 });
const en = (p, id) => hasta(p, (x) => /casa|casino/.test(CASINO.fase) && CASINO.motor.lugar.id === x && document.getElementById('tarjeta').hidden, id);
async function poner(p, x) {
  await p.evaluate((q) => CASINO.red.mandar({ t: 'prueba', p: q }), x);
  await hasta(p, (q) => Object.entries(q).every(([k, v]) => CASINO.E[k] === v), x);
}

// ---------- una noche entera caminando ----------
async function noches() {
  const p = await abrir();
  await foto(p, '1-menu');
  await p.click('#solo');
  await en(p, 'calle');
  let e = await E(p);
  ok(e.fase === 'casino' && e.noche === 1 && e.plata === 1000 && e.objetivo === 1150, 'la noche 1 arranca en la calle con $1000');
  await foto(p, '2-calle');
  ok(await p.evaluate(() => { T.mirar(6.5, 3.6); CASINO.motor.caminar.x = 5.6; CASINO.motor.caminar.z = 2.2; T.mirar(6.5, 3.6); return /faltan \$150/.test(CASINO.motor.buscar()?.texto); }), 'el remís no te lleva si no llegaste al objetivo');
  ok(await p.evaluate(() => { CASINO.motor.caminar.x = 0; CASINO.motor.caminar.z = -3; T.mirar(0, -9); return T.anda(1.2); }) === 'Entrar al casino', 'caminando se llega a la puerta del casino');
  await p.evaluate(() => T.usar());
  await en(p, 'piso1');
  await foto(p, '3-entrada');
  // chocar: caminar mucho derecho no atraviesa la barra ni las paredes
  const choque = await p.evaluate(() => { let peor = 0; const q = CASINO.motor.caminar, L = CASINO.motor.lugar; for (let i = 0; i < 24; i++) { q.x = 0; q.z = 7; q.yaw = i * 0.262; T.anda(9); for (const c of L.choques) if (c.length === 4 && q.x > c[0] + 0.05 && q.x < c[2] - 0.05 && q.z > c[1] + 0.05 && q.z < c[3] - 0.05) peor++; if (Math.abs(q.x) > 16 || Math.abs(q.z) > 15.5) peor++; } return peor; });
  ok(choque === 0, 'no se atraviesan paredes ni mesas');
  ok(await p.evaluate(() => { const M = T.mesa('tragamonedas'), q = CASINO.motor.caminar, d = M.def.consola.z + 0.7; q.x = M.x + Math.sin(M.giro) * d; q.z = M.z + Math.cos(M.giro) * d; T.mirar(M.x, M.z); const t = CASINO.motor.buscar()?.texto; T.usar(); return t === 'Jugar: Tragamonedas' && CASINO.juegos.actual === M; }), 'parado frente a una mesa, se sienta');
  await foto(p, '4-tragamonedas');
  // con el mouse, en el botón de jugar de verdad
  const donde = await p.evaluate(() => { T.afuera(); const t = CASINO.juegos.consola.tecla('jugar'), v = t.g.getWorldPosition(CASINO.motor.camara.position.clone()).project(CASINO.motor.camara); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
  await p.mouse.click(...donde);
  await hasta(p, () => CASINO.E.rondas > 0 && !CASINO.juegos.enRonda);
  ok(true, 'un clic en el botón rojo juega');
  await p.click('#levantar', { force: true });
  ok(await p.evaluate(() => !CASINO.juegos.actual && CASINO.motor.caminar.modo === 'camina'), 'se levanta de la mesa');
  // el ascensor, con los pisos cerrados
  ok(await p.evaluate(async () => { const c = CASINO.motor.lugar.cabina, q = CASINO.motor.caminar; q.x = 0; q.z = c.z + 0.4; T.cuadros(1); CASINO.motor.viajar(c.botonera[1].q); return CASINO.motor.lugar.id === 'piso1' && /noche 2/.test(document.getElementById('dice').textContent); }), 'el piso 2 está cerrado en la noche 1');
  await poner(p, { plata: 1200 });
  await p.keyboard.press('r');
  await en(p, 'calle');
  await p.evaluate(() => { const q = CASINO.motor.caminar; q.x = 5.6; q.z = 2.2; T.mirar(6.5, 3.6); T.usar(); });
  await en(p, 'casa');
  ok((await E(p)).fase === 'casa', 'con el objetivo cumplido, el remís te lleva a casa');
  await foto(p, '5-casa');
  const g = await p.evaluate(() => JSON.parse(localStorage.getItem('casino-partida')));
  ok(g.noche === 2 && g.plata === 1200, 'en casa la partida queda guardada para la noche 2');
  ok(await p.evaluate(() => { const q = CASINO.motor.caminar; q.x = 0.3; q.z = 0.9; T.mirar(-1.6, -0.6); const t = CASINO.motor.buscar()?.texto; T.usar(); return t; }) === 'Dormir', 'en la cama se duerme');
  await hasta(p, () => CASINO.E.noche === 2 && CASINO.fase === 'casino');
  await en(p, 'calle');
  e = await E(p);
  ok(e.objetivo === 1350 && await p.evaluate(() => !!CASINO.E.juegoNoche), `noche 2: objetivo $${e.objetivo} y hay juego de la noche`);
  // subir en ascensor al piso nuevo
  await p.evaluate(() => { CASINO.motor.poner('piso1'); const c = CASINO.motor.lugar.cabina, q = CASINO.motor.caminar; q.x = 0; q.z = c.z; T.cuadros(1); CASINO.motor.viajar(c.botonera[1].q); });
  for (let i = 0; i < 60 && await p.evaluate(() => { T.cuadros(1, 0.1); return CASINO.motor.lugar.id !== 'piso2' || !!CASINO.motor.viaje; }); i++) await espera(30);
  ok(await p.evaluate(() => { for (let i = 0; i < 4; i++) T.cuadros(3, 0.1); return CASINO.motor.lugar.id === 'piso2' && !CASINO.motor.caminar.puerta; }), 'el ascensor sube al piso 2 y abre');
  await foto(p, '6-piso2');
  await p.reload();
  await p.waitForSelector('body[data-listo]');
  await p.evaluate(() => { CASINO.ritmo.valor = 0; CASINO.motor.frenado = true; });
  await p.click('#continuar');
  await en(p, 'calle');
  e = await E(p);
  ok(e.noche === 2 && e.plata === 1200 && e.objetivo === 1350, 'recargar la página y seguir: misma noche, plata y objetivo');
  await poner(p, { plata: 10 });
  await p.evaluate(async () => { CASINO.motor.poner('piso1'); const J = CASINO.juegos; J.sentarse(CASINO.motor.lugar.mesas.find((x) => x.id === 'tragamonedas')); for (let i = 0; i < 600 && CASINO.E?.fase === 'casino'; i++) { const t = J.consola.tecla('todo'), k = J.consola.tecla('jugar'); if (t?.si && !J.enRonda) { J.consola.apretar(t); J.consola.apretar(J.consola.tecla('jugar') || k); } await new Promise((r) => setTimeout(r, 15)); } });
  await hasta(p, () => CASINO.fase === 'derrota');
  await p.evaluate(() => { CASINO.motor.dibujar(0.1); }); if (CAPTURAS) await p.screenshot({ path: path.join(CAPTURAS, '7-derrota.png') });
  ok(await p.evaluate(() => localStorage.getItem('casino-partida') === null), 'sin plata se pierde y la partida guardada se borra');
  await p.click('#derrota .principal');
  await hasta(p, () => CASINO.fase === 'casino' && CASINO.E.noche === 1 && CASINO.E.plata === 1000);
  ok(true, 'empezar de nuevo');
}

// ---------- con amigos ----------
async function amigos() {
  const [a, b] = await Promise.all([abrir(), abrir({ viewport: PANTALLAS.parado, isMobile: true, hasTouch: true })]);
  await a.fill('#nombre', 'Ana');
  await a.click('#amigos');
  await hasta(a, () => CASINO.fase === 'sala');
  const cod = await a.textContent('#salaCodigo');
  await foto(b, '10-menu-celu');
  await b.fill('#nombre', 'Beto');
  await b.fill('#codigo', cod);
  await b.click('#unirse button');
  await hasta(b, () => CASINO.fase === 'sala');
  await hasta(a, () => CASINO.sala.jugadores.length === 2);
  await foto(a, '11-sala');
  await a.selectOption('#tope', '0.5');
  await a.click('#empezar');
  await Promise.all([en(a, 'calle'), en(b, 'calle')]);
  await foto(b, '12-calle-celu');
  // se ven en el mismo lugar
  await Promise.all([a, b].map((p) => p.evaluate(() => CASINO.motor.poner('piso1'))));
  // el celular: un dedo camina, el otro mira, y los botones de la mesa van grandes abajo
  const dedos = await b.evaluate(() => {
    const c = document.getElementById('lienzo'), q = CASINO.motor.caminar, ev = (t, id, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })), z = q.z, yaw = q.yaw;
    c.setPointerCapture = () => {};
    ev('pointerdown', 5, 80, 700); ev('pointermove', 5, 80, 640); for (let i = 0; i < 20; i++) q.cuadro(0.05); ev('pointerup', 5, 80, 640); const anduvo = Math.abs(q.z - z) > 1;
    ev('pointerdown', 6, 300, 400); ev('pointermove', 6, 240, 400); ev('pointerup', 6, 240, 400);
    return [anduvo, Math.abs(q.yaw - yaw) > 0.1, q.tactil];
  });
  ok(dedos.every(Boolean), 'en el celular se camina y se mira con los dedos');
  await b.evaluate(() => { const M = T.mesa('tragamonedas'); CASINO.juegos.sentarse(M); T.cuadros(3); });
  await b.tap('#teclas .grande', { force: true });
  await hasta(b, () => CASINO.E.rondas > 0 && !CASINO.juegos.enRonda);
  ok(true, 'y se juega con el botón grande de abajo');
  await hasta(a, () => CASINO.sala.jugadores[1].donde === 'tragamonedas');
  await a.evaluate(() => { const M = T.mesa('tragamonedas'), q = CASINO.motor.caminar; q.x = M.x + Math.sin(M.giro + 0.5) * 3.4; q.z = M.z + Math.cos(M.giro + 0.5) * 3.4; T.mirar(M.x, M.z); });
  for (let i = 0; i < 6; i++) { await espera(120); await b.evaluate(() => T.cuadros(1)); await a.evaluate(() => T.cuadros(1)); }
  ok(await a.evaluate(() => { const p = [...CASINO.motor.gente.todos.values()][0], M = T.mesa('tragamonedas'); return p.b.g.visible && Math.hypot(p.x - M.x, p.z - M.z) < 2.5; }), 'Ana ve a Beto parado en la tragamonedas');
  ok(await a.evaluate(() => { const M = T.mesa('tragamonedas'), q = CASINO.motor.caminar, d = M.def.consola.z + 0.6; const x = q.x, z = q.z; q.x = M.x + Math.sin(M.giro) * d; q.z = M.z + Math.cos(M.giro) * d; T.mirar(M.x, M.z); const t = CASINO.motor.buscar()?.texto; T.usar(); q.x = x; q.z = z; T.mirar(M.x, M.z); return t === 'Está jugando Beto' && !CASINO.juegos.actual; }), 'esa mesa está ocupada para Ana');
  await a.evaluate(() => { window.vistas = 0; CASINO.red.en('mira', () => { window.vistas++; }); });
  for (let i = 0; i < 20 && ((await E(b)).plata === 1000 || !await a.evaluate(() => window.vistas)); i++) { await b.evaluate(() => T.ronda()); await espera(80); }
  await hasta(a, () => window.vistas > 0 && document.querySelectorAll('#novedades li').length > 0);
  ok(true, 'Ana ve las jugadas de Beto en su mesa');
  await foto(a, '13-amigo-jugando');
  const [ea, eb] = [await E(a), await E(b)];
  ok(ea.plata === eb.plata && ea.plata !== 1000, `lo que gana o pierde uno le cambia la plata a los dos ($${ea.plata})`);
  await b.click('#levantar', { force: true });
  const no = await a.evaluate(async () => { CASINO.red.mandar({ t: 'jugar', juego: 'ruleta', n: 999, op: { fichas: { rojo: Math.floor(CASINO.E.plata * 0.8) } } }); return new Promise((ok2) => CASINO.red.en('no', (m) => ok2(m.error))); });
  ok(/En esta sala/.test(no), 'el tope de la sala frena una apuesta muy grande');
  await poner(a, { plata: 2000 });
  await hasta(b, () => CASINO.E.plata === 2000);
  const alRemis = (p) => p.evaluate(() => { CASINO.motor.poner('calle', { x: 5.6, z: 2.2, giro: 0, pitch: 0 }); T.mirar(6.5, 3.6); T.usar(); });
  await alRemis(a);
  await hasta(b, () => CASINO.E.votos.length === 1);
  ok((await E(a)).fase === 'casino' && await a.evaluate(() => /1 de 2/.test(CASINO.motor.buscar()?.texto)), 'uno solo no se lleva a todos: espera en el remís');
  await alRemis(b);
  await Promise.all([en(a, 'casa'), en(b, 'casa')]);
  ok(true, 'cuando los dos quieren, vuelven juntos a casa');
  await foto(b, '14-casa-celu');
  await b.evaluate(() => CASINO.red.mandar({ t: 'salirDeCasa' }));
  await Promise.all([en(a, 'calle'), en(b, 'calle')]);
  await b.evaluate(() => CASINO.red.cortar());
  await hasta(b, () => !CASINO.red.conectado);
  await hasta(b, () => CASINO.red.conectado);
  await hasta(a, () => !CASINO.sala.jugadores[1].ausente);
  ok((await E(b)).noche === 2 && await b.evaluate(() => CASINO.motor.lugar.id === 'calle'), 'a uno se le corta y vuelve a la misma noche, en el mismo lugar');
}

// ---------- las mesas de un piso ----------
async function piso(n) {
  const p = await abrir();
  await p.click('#solo');
  await en(p, 'calle');
  await poner(p, { noche: PISOS.at(-1).noche, plata: 100000 });
  await p.evaluate((x) => CASINO.motor.poner(`piso${x}`), n);
  await foto(p, `piso${n}`);
  for (const j of JUEGOS.filter((x) => x.piso === n)) {
    const afuera = [];
    for (const [cual, v] of Object.entries(PANTALLAS)) {
      await p.setViewportSize(v);
      await p.evaluate((si) => { CASINO.motor.caminar.tactil = si; document.body.classList.toggle('tactil', si); }, cual !== 'compu');
      const l = await p.evaluate((id) => { const J = CASINO.juegos; if (J.actual) J.levantarse(); CASINO.motor.medidas(); J.sentarse(T.mesa(id)); return T.afuera(); }, j.id);
      if (l.length) afuera.push(`${cual}: ${l}`);
      await foto(p, `mesa-${n}-${j.id}-${cual}`);
    }
    await p.setViewportSize(PANTALLAS.compu);
    await p.evaluate(() => { CASINO.motor.caminar.tactil = false; document.body.classList.remove('tactil'); CASINO.motor.medidas(); T.cuadros(1); });
    let bien = 0;
    for (let i = 0; i < 5; i++) { const r = await p.evaluate(async (id) => { if (!CASINO.juegos.actual) CASINO.juegos.sentarse(T.mesa(id)); return T.ronda(); }, j.id); if (r === 'fin') bien++; else console.log('      ', j.id, r); }
    ok(bien === 5 && !afuera.length, `${j.nombre}: 5 rondas (quedan $${(await E(p)).plata}) ${afuera.join(' · ')}`);
    await foto(p, `mesa-${n}-${j.id}-jugada`);
  }
}

const PARTES = { noches, amigos, ...Object.fromEntries(PISOS.map((x) => [`piso${x.n}`, () => piso(x.n)])) };
for (const l of [Object.keys(PARTES).filter((k) => !pedidas.length || pedidas.includes(k))]) {
  await Promise.all(l.map(async (k) => { try { await PARTES[k](); } catch (e) { ok(false, `${k}: ${e.stack.split('\n').slice(0, 6).join('\n')}`); } }));
}
ok(errores.length === 0, `sin errores en la consola ${errores.slice(0, 3).join(' | ')}`);
await nav.close();
s.cerrar();
ok(!/Error/.test(s.salida), `sin errores en el servidor ${/Error/.test(s.salida) ? s.salida.slice(-800) : ''}`);
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
