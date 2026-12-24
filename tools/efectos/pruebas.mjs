// Pruebas de los efectos visuales (public/js/efectos.js), sobre todo la tormenta.
// Uso: node tools/efectos/pruebas.mjs  → tiene que terminar con "todo OK".
//   CAPTURAS=carpeta  además guarda capturas: tormenta de adentro, la pared de cerca, tiros, explosión, construcción.
// Necesita Playwright (en la nube viene instalado; en la PC: npm i -g playwright && npx playwright install chromium).
// 1) Node: las opciones nuevas existen.
// 2) Navegador, con el servidor de verdad: afuera de la tormenta no hay bruma; adentro (la tormenta real del servidor, en
//    una esquina de la isla) hay bruma violeta, viñeta, aviso con flecha y distancia, motas, el pulso del daño llega una
//    vez por segundo y al volver a la zona segura todo vuelve a como estaba. Partículas con tope, que se apagan solas,
//    estelas, indicador de daño direccional, poca vida, sacudida, opción "Bajos" y cuánto tarda actualizar todo.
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

// ---------- 1) Node ----------
console.log('Opciones');
const datos = new Map();
globalThis.localStorage = { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, String(v)), removeItem: (k) => datos.delete(k) };
const C = await import(path.join(RAIZ, 'public/js/controles.js'));
await import(path.join(RAIZ, 'public/js/efectos.js'));
ok(C.listaOpciones().some((o) => o.id === 'efectos' && o.grupo === 'Video') && C.opcion('efectos') === 'altos', 'opción "Efectos visuales" en Video (Altos de fábrica)');
ok(C.listaOpciones().some((o) => o.id === 'sacudida') && C.opcion('sacudida') === true, 'opción "Sacudida de cámara" (activada de fábrica)');

// ---------- 2) Navegador ----------
console.log('Navegador');
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await espera(900);
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const foto = async (page, nombre) => { if (CAPTURAS) await page.screenshot({ path: path.join(CAPTURAS, nombre), timeout: 240000 }); };

// Capturas (CAPTURAS=carpeta) en una sala nueva, para que la tormenta de verdad no lastime mientras se sacan (sin placa
// de video cada captura tarda): la tormenta se cambia solo en este navegador.
async function capturas() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  // calidad alta fija: la automática arranca en mínima con swiftshader (niebla más cerca y efectos siempre reducidos)
  await page.addInitScript(() => { const o = JSON.parse(localStorage.getItem('sf-opciones') || '{}'); o.calidad = 'alta'; o.calidadV2 = true; localStorage.setItem('sf-opciones', JSON.stringify(o)); });
  await page.goto(`http://localhost:${PORT}/salto-final`);
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
  await page.evaluate(() => document.getElementById('lgInvitado')?.click());
  await page.fill('#name', 'Rafa');
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 30000 });
  await page.evaluate(() => document.getElementById('btnStart').click());
  await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 60000 });
  await page.waitForFunction(() => Date.now() > window.__game.room.bus.start + 500, null, { timeout: 20000 });
  const pararEn = (x, z, yaw = 0) => page.evaluate(([x, z, yaw]) => {
    const g = window.__game;
    g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.onGround = true; g.me.yaw = yaw; g.me.pitch = -0.12;
    g.me.pos.set(x, g.world.groundHeight(x, z, 400), z);
  }, [x, z, yaw]);
  const inicio = await page.evaluate(() => {
    const g = window.__game;
    g.sendMsg({ t: 'jump' });
    const p = g.world.pois.reduce((a, b) => (Math.hypot(b.x, b.z) < Math.hypot(a.x, a.z) ? b : a));
    return { x: p.x, z: p.z + 25 };
  });
  await pararEn(inicio.x, inicio.z);
  await espera(2500);
  await foto(page, 'zona-segura.png');
  {
    // tiros, impactos, una explosión y polvo de construcción, todo junto delante de la cámara
    await page.evaluate(() => {
      const g = window.__game, fx = g.fx, V = g.me.pos.constructor;
      const cam = g.camera.getWorldDirection(new V()), der = new V(-cam.z, 0, cam.x);
      const base = g.me.pos.clone().addScaledVector(cam, 14);
      const boca = g.me.pos.clone().add(new V(0, 1.45, 0)).addScaledVector(der, 0.5).addScaledVector(cam, 0.6);
      window.__fxDemo = setInterval(() => {
        for (let i = 0; i < 3; i++) {
          const fin = base.clone().addScaledVector(der, -3 + Math.random() * 6).add(new V(0, 1 + Math.random() * 1.5, 0));
          fx.fogonazo(boca, fin.clone().sub(boca).normalize(), 'rifle');
          fx.estela(boca, fin, 'rifle');
          fx.impacto(fin, cam.clone().negate(), '#b8b0a2', ['piedra', 'madera', 'metal'][i]);
        }
      }, 120);
      fx.explosion(base.clone().addScaledVector(der, 6).add(new V(0, 1, 6)), '#ff9a3c', 1);
      fx.construir(base.clone().addScaledVector(der, -6), '#c8a27a', 4);
      fx.golpeJugador(base.clone().add(new V(0, 1.4, 0)), true, false);
    });
    await espera(500);
    await foto(page, 'tiros-y-explosion.png');
    await page.evaluate(() => clearInterval(window.__fxDemo));
  }


  // capturas de la tormenta en el pueblo: se cambia la tormenta solo en este navegador (el servidor no lastima)
  {
    const fase = (x, z, r) => page.evaluate(([x, z, r]) => {
      const g = window.__game;
      g.__fases ||= g.room.storm.phases;
      g.room.storm.phases = [{ t: 0, r, x, z, dps: 2 }];
    }, [x, z, r]);
    // adentro: el centro de la zona queda 120 m atrás
    await fase(inicio.x, inicio.z + 120, 60);
    await page.waitForFunction(() => window.__game.fx.k > 0.95, null, { timeout: 60000 }).catch(() => {});
    await espera(1500);
    await foto(page, 'tormenta-adentro.png');
    // desde la zona segura, a 25 m de la pared (adelante, por la calle), mirando hacia ella
    await fase(inicio.x, inicio.z + 300 - 25, 300);
    await page.waitForFunction(() => window.__game.fx.k === 0, null, { timeout: 60000 }).catch(() => {});
    await espera(1500);
    await page.evaluate(() => { window.__game.me.yaw = 0; window.__game.me.pitch = 0.05; });
    await espera(2500);
    await foto(page, 'pared-de-cerca.png');
    await page.evaluate(() => { const g = window.__game; g.room.storm.phases = g.__fases; g.me.yaw = 0; g.me.pitch = -0.12; });
    await page.waitForFunction(() => window.__game.fx.k === 0, null, { timeout: 60000 }).catch(() => {});
  }

  await page.close();
}

try {
  if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  // calidad alta fija: la automática arranca en mínima con swiftshader (niebla más cerca y efectos siempre reducidos)
  await page.addInitScript(() => { const o = JSON.parse(localStorage.getItem('sf-opciones') || '{}'); o.calidad = 'alta'; o.calidadV2 = true; localStorage.setItem('sf-opciones', JSON.stringify(o)); });
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.goto(`http://localhost:${PORT}/salto-final`);
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 120000 });
  await page.evaluate(() => document.getElementById('lgInvitado')?.click()); // sin la ventana de crear cuenta
  await page.fill('#name', 'Rafa');
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => !document.getElementById('lobby').classList.contains('hidden'), null, { timeout: 30000 });
  await page.evaluate(() => document.getElementById('btnStart').click());
  await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 60000 });
  await page.waitForFunction(() => Date.now() > window.__game.room.bus.start + 500, null, { timeout: 20000 });

  // parado en tierra, en el medio de la zona segura
  const pararEn = (x, z, yaw = 0) => page.evaluate(([x, z, yaw]) => {
    const g = window.__game;
    g.me.state = 'ground'; g.me.vel.set(0, 0, 0); g.me.minVy = 0; g.me.onGround = true; g.me.yaw = yaw; g.me.pitch = -0.12;
    g.me.pos.set(x, g.world.groundHeight(x, z, 400), z);
  }, [x, z, yaw]);
  const inicio = await page.evaluate(() => {
    const g = window.__game;
    g.sendMsg({ t: 'jump' });
    const p = g.world.pois.reduce((a, b) => (Math.hypot(b.x, b.z) < Math.hypot(a.x, a.z) ? b : a));
    return { x: p.x, z: p.z + 25, niebla: { c: g.scene.fog.color.getHexString(), near: g.scene.fog.near, far: g.scene.fog.far } };
  });
  await pararEn(inicio.x, inicio.z);
  await espera(2500);
  const afuera = await page.evaluate(() => {
    const g = window.__game;
    return { k: g.fx.k, pared: g.fx.pared.visible, motas: g.fx.motas.visible, op: +getComputedStyle(document.getElementById('fxTormenta')).opacity,
      aviso: document.getElementById('fxAviso').className, c: g.scene.fog.color.getHexString(), far: g.scene.fog.far };
  });
  ok(afuera.pared && afuera.k === 0 && !afuera.motas && afuera.op < 0.05 && afuera.aviso === 'oculto', `en la zona segura: se ve la pared, sin bruma ni aviso (k ${afuera.k}, viñeta ${afuera.op})`);
  ok(afuera.c === inicio.niebla.c && afuera.far === inicio.niebla.far, 'en la zona segura la niebla es la de siempre');

  // adentro de la tormenta de verdad: una esquina de la isla queda afuera del primer círculo (radio 900)
  const esquina = await page.evaluate(() => {
    const g = window.__game, s = g.stormAt();
    // buscar un punto afuera del círculo dentro del límite de movimiento (0,75 × isla), con tierra si se puede
    const lim = g.world.size * 0.75 - 1;
    let mejor = null;
    for (let x = -lim; x <= lim; x += 15) for (let z = -lim; z <= lim; z += 15) {
      const d = Math.hypot(x - s.x, z - s.z) - s.r;
      if (d < 3 || d > 60) continue;
      const tierra = g.world.terrainHeight(x, z) > 0.5;
      if (!mejor || (tierra && !mejor.tierra)) mejor = { x, z, tierra };
    }
    return { ...mejor, r: s.r, cx: s.x, cz: s.z };
  });
  ok(!!esquina, `hay un lugar afuera del primer círculo (${esquina ? `${esquina.x}, ${esquina.z}, ${esquina.tierra ? 'tierra' : 'agua'}` : 'no'})`);
  const yawAlCentro = Math.atan2(-(esquina.cx - esquina.x), -(esquina.cz - esquina.z));
  const golpeAntes = await page.evaluate(() => window.__game.fx.ultimoGolpe);
  await pararEn(esquina.x, esquina.z, yawAlCentro + Math.PI / 2); // mirando a la izquierda del centro: la flecha tiene que apuntar a la derecha
  // la bruma entra en ~1 s a 60 cuadros por segundo; sin placa de video van pocos cuadros por segundo y tarda más
  await page.waitForFunction(() => window.__game.fx.k > 0.95, null, { timeout: 60000 }).catch(() => {});
  await espera(800);
  const adentro = await page.evaluate(() => {
    const g = window.__game, c = g.scene.fog.color;
    const fl = document.querySelector('#fxAviso .flecha').style.transform;
    return { k: g.fx.k, motas: g.fx.motas.visible, op: +getComputedStyle(document.getElementById('fxTormenta')).opacity,
      aviso: document.getElementById('fxAviso').className, texto: document.getElementById('fxAviso').innerText.replace(/\s+/g, ' '),
      flecha: parseFloat(fl.replace('rotate(', '')), violeta: c.b > c.g * 1.2 && c.r > c.g, far: g.scene.fog.far, golpe: g.fx.ultimoGolpe, hp: g.me.hp, estado: g.me.state };
  });
  ok(adentro.k > 0.9 && adentro.violeta && adentro.far < 400, `adentro: bruma violeta y cerrada (k ${adentro.k.toFixed(2)}, lejos ${adentro.far.toFixed(0)} m)`);
  ok(adentro.op > 0.6, `adentro: viñeta violeta fuerte (${adentro.op.toFixed(2)})`);
  ok(adentro.motas, 'adentro: motas de la tormenta volando');
  ok(adentro.aviso === 'on' && /tormenta/i.test(adentro.texto) && /zona segura a \d+ m/.test(adentro.texto) && /−\d+ de vida por segundo/.test(adentro.texto), `aviso con el daño y la distancia ("${adentro.texto}")`);
  ok(adentro.flecha > 1.2 && adentro.flecha < 1.9, `la flecha apunta a la zona segura (a la derecha: ${adentro.flecha.toFixed(2)} rad)`);
  ok(adentro.golpe > golpeAntes && adentro.hp < 100, `el daño real del servidor hace latir la pantalla (vida ${adentro.hp.toFixed(1)})`);
  // el pulso va una vez por segundo aunque el servidor mande 10 golpes por segundo (golpes de 100 ms durante 3 s)
  const pulsos = await page.evaluate(() => {
    const fx = window.__game.fx, vistos = new Set(), t0 = performance.now() + 5000;
    for (let t = 0; t <= 3000; t += 100) { fx.danioTormenta(t0 + t); vistos.add(fx.ultimoGolpe); }
    return vistos.size;
  });
  ok(pulsos === 4, `un pulso por segundo (${pulsos} en 3 s de golpes cada 100 ms)`);

  // volver a la zona segura: todo vuelve a como estaba
  await pararEn(inicio.x, inicio.z);
  await page.waitForFunction(() => window.__game.fx.k === 0, null, { timeout: 60000 }).catch(() => {});
  await espera(800);
  const vuelta = await page.evaluate(() => {
    const g = window.__game;
    return { k: g.fx.k, c: g.scene.fog.color.getHexString(), near: g.scene.fog.near, far: g.scene.fog.far, cielo: g.scene.background.getHexString(),
      aviso: document.getElementById('fxAviso').className, op: +getComputedStyle(document.getElementById('fxTormenta')).opacity };
  });
  ok(vuelta.k === 0 && vuelta.c === inicio.niebla.c && vuelta.near === inicio.niebla.near && vuelta.far === inicio.niebla.far && vuelta.cielo === '7cc8ff', 'al salir, la niebla y el cielo vuelven exactos');
  ok(vuelta.aviso === 'oculto' && vuelta.op < 0.05, `al salir se van el aviso y la viñeta (${vuelta.aviso}, ${vuelta.op}, k ${vuelta.k})`);

  // partículas: tope, se apagan solas y estelas
  const part = await page.evaluate(async () => {
    const g = window.__game, fx = g.fx, p = g.me.pos.clone().add({ x: 0, y: 1.5, z: -6 });
    fx.reiniciar();
    for (let i = 0; i < 400; i++) fx.explosion(p, '#ff9a3c', 1);
    const lleno = fx.cuenta();
    // cuánto tarda update con las partículas al tope (lo que se agrega por cuadro)
    const t0 = performance.now();
    for (let i = 0; i < 60; i++) fx.update(0, { t: 0, tormenta: null, estado: 'ground', jugador: g.me.pos, vida: 100, vivo: true, corriendo: false });
    const ms = (performance.now() - t0) / 60;
    // sin placa de video el juego va a pocos cuadros por segundo: el tiempo se avanza a mano (5 s en pasos de 0,05)
    const avanzar = (seg) => { for (let i = 0; i < seg / 0.05; i++) fx.update(0.05, { t: 0, tormenta: null, estado: 'ground', jugador: g.me.pos, vida: 100, vivo: true, corriendo: false }); };
    avanzar(5);
    const despues = fx.cuenta();
    for (let i = 0; i < 100; i++) fx.estela(g.me.pos.clone().add({ x: 0, y: 1.5, z: 0 }), p.clone().add({ x: i, y: 0, z: -80 }), 'rifle');
    const estelas = fx.estelas;
    avanzar(1);
    return { lleno, despues, ms, estelas, estelasDespues: fx.estelas, max: fx.MAX, sac: fx.sacudida };
  });
  ok(part.lleno.particulas === part.max.particulas && part.lleno.marcas === part.max.marcas && part.lleno.trozos <= part.max.trozos, `con 400 explosiones juntas las partículas llegan al tope y no pasan (${part.lleno.particulas}/${part.max.particulas}, marcas ${part.lleno.marcas}/${part.max.marcas}, pedazos ${part.lleno.trozos}/${part.max.trozos})`);
  ok(part.ms < 4, `actualizar todo al tope tarda poco (${part.ms.toFixed(2)} ms por cuadro, en un navegador sin placa de video)`);
  ok(part.despues.particulas === 0 && part.despues.trozos === 0, `las partículas y los pedazos se apagan solos (${part.despues.particulas + part.despues.trozos} vivos a los 5 s)`);
  ok(part.estelas === part.max.estelas && part.estelasDespues === 0, `estelas con tope (${part.estelas}) que terminan solas`);

  // daño direccional: el que pega desde la derecha marca a la derecha
  const dir = await page.evaluate(async () => {
    const g = window.__game, cam = g.camera.getWorldDirection(new (g.me.pos.constructor)());
    const der = g.me.pos.clone().add({ x: -cam.z * 10, y: 0, z: cam.x * 10 });
    g.fx.danioDesde(der, g.me.pos);
    const paso = (seg) => { for (let i = 0; i < seg / 0.05; i++) g.fx.update(0.05, { t: 0, tormenta: null, estado: 'ground', jugador: g.me.pos, vida: 100, vivo: true, corriendo: false }); };
    paso(0.1);
    const el = document.querySelector('#fxDanio i');
    const ang = el ? parseFloat(el.style.transform.replace('rotate(', '')) : NaN;
    paso(2);
    return { ang, quedan: document.querySelectorAll('#fxDanio i').length };
  });
  ok(Math.abs(dir.ang - Math.PI / 2) < 0.25, `indicador de daño a la derecha (${dir.ang.toFixed(2)} rad)`);
  ok(dir.quedan === 0, 'el indicador de daño se va solo');

  // poca vida y sacudida
  const vida = await page.evaluate(async () => {
    const g = window.__game, el = document.getElementById('fxVida'), hp = g.me.hp;
    const ctx = (vida) => ({ t: 0, tormenta: null, estado: 'ground', jugador: g.me.pos, vida, vivo: true, corriendo: false });
    g.fx.update(0.016, ctx(18));
    const on = el.classList.contains('on');
    g.fx.update(0.016, ctx(hp));
    g.fx.explosion(g.camera.position.clone().add(g.camera.getWorldDirection(g.camera.position.clone()).multiplyScalar(4)), '#ff9a3c', 1);
    const sac = g.fx.sacudida;
    return { on, off: !el.classList.contains('on'), sac };
  });
  ok(vida.on && vida.off, 'con poca vida laten los bordes rojos y se van al curarse');
  ok(vida.sac > 0.5, `una explosión cerca sacude la cámara (${vida.sac.toFixed(2)})`);

  // opción "Bajos": menos partículas
  const bajos = await page.evaluate(async () => {
    const g = window.__game, fx = g.fx, p = g.me.pos.clone().add({ x: 0, y: 1.5, z: -6 });
    fx.reiniciar(); fx.explosion(p); const altos = fx.cuenta();
    const { fijarOpcion } = await import('/js/controles.js');
    fijarOpcion('efectos', 'bajos');
    fx.reiniciar(); fx.explosion(p); const pocos = fx.cuenta();
    fijarOpcion('efectos', 'altos');
    fx.reiniciar();
    return { altos: altos.particulas, pocos: pocos.particulas };
  });
  ok(bajos.pocos < bajos.altos * 0.6, `con "Bajos" salen menos partículas (${bajos.pocos} contra ${bajos.altos})`);

  ok(errores.length === 0, `sin errores en la página${errores.length ? ': ' + errores.join(' | ') : ''}`);
  await page.close();
  if (CAPTURAS) await capturas();
} finally {
  await browser.close();
  server.kill();
}
console.log(fallas ? `\n${fallas} pruebas fallaron` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
