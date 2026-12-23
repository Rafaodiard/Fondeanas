// El juego de verdad en el navegador CON los controles de trampas prendidos (sin SF_PRUEBAS): saltar del bus, caer en
// picada, abrir el paracaídas, aterrizar, correr, saltar y deslizarse, sin que el servidor corrija nada.
// Uso: node tools/seguridad/juego.mjs (~1 min). Tiene que terminar con "todo OK".
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const G = await partida({ env: { SF_PRUEBAS: '', SF_JUGADORES_MAPA: '30', SF_TORMENTA: '10' }, bajar: false });
const { page } = G;
try {
  await page.evaluate(() => {
    const g = window.__game, de = g.me.pos.fromArray;
    window.corregido = [];
    g.me.pos.fromArray = function (a, ...r) { window.corregido.push([this.toArray().map((v) => +v.toFixed(1)), a, g.me.state]); return de.call(this, a, ...r); };
    g.renderer.render = () => {}; // sin dibujar: va a los cuadros por segundo de una PC normal
    document.getElementById('clickToPlay').classList.add('hidden');
  });
  // salta cuando el bus pasa por arriba de la isla
  await page.waitForFunction(() => __game.world.terrainHeight(__game.me.pos.x, __game.me.pos.z) > 4 && Math.hypot(__game.me.pos.x, __game.me.pos.z) < 350, null, { timeout: 60000 });
  await page.evaluate(() => { const g = __game; g.pulsar('Space'); g.liberar('Space'); g.me.pitch = -1.3; g.pulsar('KeyW'); });
  await page.waitForFunction(() => __game.me.state === 'falling', null, { timeout: 10000 });
  const desde = await page.evaluate(() => __game.me.pos.toArray());
  const piso = await page.waitForFunction(() => __game.me.state === 'ground' && __game.me.pos.toArray(), null, { timeout: 120000 }).then((h) => h.jsonValue());
  ok(desde[1] - piso[1] > 100, `cayó de ${desde[1].toFixed(0)} a ${piso[1].toFixed(0)} m y aterrizó`);
  await page.evaluate(() => {
    const g = window.__game; g.me.pitch = 0; g.pulsar('ShiftLeft'); window.lejos = 0; window.ant = g.me.pos.clone();
    window.tic = setInterval(() => { // salta, se desliza y dobla
      window.lejos += g.me.pos.distanceTo(window.ant); window.ant.copy(g.me.pos);
      const k = ['Space', 'ControlLeft', 'Space'][Math.floor(Math.random() * 3)]; g.pulsar(k); setTimeout(() => g.liberar(k), 80); g.me.yaw += (Math.random() - 0.3) * 1.5;
    }, 500);
  });
  await espera(25000);
  const m = await page.evaluate(() => { clearInterval(window.tic); return window.lejos; });
  ok(m > 60, `corrió ${m.toFixed(0)} m saltando y deslizándose`);
  // el servidor lo tiene en el mismo lugar (lo ve el otro jugador)
  await page.evaluate(() => { for (const k of ['KeyW', 'ShiftLeft', 'Space', 'ControlLeft']) __game.liberar(k); });
  await espera(1500);
  const [yo, id] = await page.evaluate(() => [__game.me.pos.toArray(), __game.myId ?? null]);
  const e = G.rivales[0].msgs.filter((q) => q.t === 'S').flatMap((q) => q.l).filter((q) => (id === null || q.id === id) && q.id !== G.rivales[0].id).at(-1);
  ok(e && Math.hypot(e.p[0] - yo[0], e.p[2] - yo[2]) < 0.5, 'los demás lo ven donde está');
  const c = await page.evaluate(() => window.corregido);
  ok(!c.length, `jugando normal no lo corrigió nunca ${c.length ? JSON.stringify(c.slice(0, 3)) : ''}`);
  ok(!G.errores.length, `sin errores en la página ${G.errores.slice(0, 2)}`);
} catch (e) { ok(false, e.message); } finally { await G.cerrar(); }
console.log(fallas ? `${fallas} FALLAS` : 'todo OK');
process.exit(fallas ? 1 : 0);
