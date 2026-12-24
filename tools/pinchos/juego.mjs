// El trampolín con los controles contra trampas prendidos (sin SF_PRUEBAS): caer del bus, ponerlo, subirse caminando, salir
// volando, abrir el paracaídas y aterrizar, sin que el servidor corrija nada ni saque vida.
// Uso: node tools/pinchos/juego.mjs (~1 min). Tiene que terminar con "todo OK".
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const G = await partida({ env: { SF_PRUEBAS: '', SF_ARMAS: '9', SF_JUGADORES_MAPA: '30', SF_TORMENTA: '10' }, bajar: false, calidad: 'minima' });
const { page } = G, hasta = (f, a, ms = 30000) => page.waitForFunction(f, a, { timeout: ms, polling: 50 }).then(() => true, () => false);
try {
  await page.evaluate(() => {
    const g = window.__game, de = g.me.pos.fromArray;
    window.corregido = [];
    g.me.pos.fromArray = function (a, ...r) { window.corregido.push([this.toArray().map((v) => +v.toFixed(1)), a, g.me.state]); return de.call(this, a, ...r); };
    g.renderer.render = (s) => { s.updateMatrixWorld?.(); }; // sin dibujar: va a los cuadros por segundo de una PC normal
  });
  // campo abierto, sin nada cerca
  ok(await hasta(() => { const g = __game, { x, z } = g.me.pos; return g.world.terrainHeight(x, z) > 4 && Math.hypot(x, z) < 380 && !g.world.nearSolid(x, z, 14); }, null, 60000), 'el bus pasa por un campo');
  await page.evaluate(() => { const g = __game; g.pulsar('Space'); g.liberar('Space'); g.me.pitch = -1.4; });
  ok(await hasta(() => __game.me.state === 'ground', null, 90000), 'aterriza');
  for (let intento = 0; intento < 8 && !(await page.evaluate(() => __game.trampas3d.vista.visible)); intento++) { await page.evaluate(() => { const g = __game; g.selectSlot(g.me.slots.findIndex((s) => s?.c === 'trampolin')); g.me.pitch = -0.5; g.me.yaw += 0.8; }); await espera(400); }
  await page.evaluate(() => __game.pulsar('Mouse0')); await espera(300); await page.evaluate(() => __game.liberar('Mouse0'));
  ok(await hasta(() => [...__game.world.structs.values()].some((s) => s.tr?.c === 'trampolin'), null, 5000), 'pone el trampolín');
  await page.evaluate(() => {
    const g = window.__game, s = [...g.world.structs.values()].find((q) => q.tr), x = s.i * 4 + 2, z = s.j * 4 + 2;
    window.alto = 0; window.planeo = false; window.y0 = s.y;
    window.tic = setInterval(() => {
      window.alto = Math.max(window.alto, g.me.pos.y - s.y); if (g.me.state === 'glider') window.planeo = true;
      if (window.alto > 5) { g.liberar('Space'); g.pulsar('KeyW'); return; }
      g.me.yaw = Math.atan2(g.me.pos.x - x, g.me.pos.z - z); g.pulsar('KeyW');
      if (Math.hypot(g.me.pos.x - x, g.me.pos.z - z) > 1.8 && g.me.pos.y < s.y - 0.4) { g.pulsar('Space'); setTimeout(() => g.liberar('Space'), 60); }
    }, 100);
  });
  ok(await hasta(() => window.alto > 20, null, 15000), 'se sube y sale volando');
  ok(await hasta(() => window.planeo, null, 8000), 'abre el paracaídas en lo más alto');
  ok(await hasta(() => __game.me.state === 'ground' && __game.me.onGround, null, 40000), 'y aterriza');
  await page.evaluate(() => { clearInterval(window.tic); __game.liberar('KeyW'); }); await espera(800);
  const r = await page.evaluate(() => ({ hp: __game.me.hp, c: window.corregido, alto: window.alto }));
  ok(r.hp === 100, `sin daño (subió ${r.alto.toFixed(0)} m)`);
  ok(!r.c.length, `el servidor no corrigió nada ${JSON.stringify(r.c.slice(0, 4))}`);
  ok(!G.errores.length, `sin errores en la página ${G.errores.slice(0, 2)}`);
} catch (e) { ok(false, e.stack); } finally { await G.cerrar(); }
console.log(fallas ? `${fallas} FALLAS` : 'todo OK');
process.exit(fallas ? 1 : 0);
