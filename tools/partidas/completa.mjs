// Una partida de punta a punta con tres navegadores de verdad y los controles contra trampas prendidos (sin SF_PRUEBAS):
// dúos en la sala, bus, caer, pelear con el rifle, construir, volver a la partida, ganar, volver
// a la sala y empezar otra. Mira que el servidor no corrija a nadie y que no haya errores.
// Uso: node tools/partidas/completa.mjs (~3 min). Tiene que terminar con "todo OK".
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const paso = (t) => console.log(t);
const hasta = (p, f, a, ms = 30000) => p.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
const paginas = [], errores = [];
const preparar = (p) => p.evaluate(() => {
  const g = window.__game, de = g.me.pos.fromArray;
  window.corregido = [];
  g.me.pos.fromArray = function (a, ...r) { window.corregido.push([this.toArray().map((v) => +v.toFixed(1)), a, g.me.state]); return de.call(this, a, ...r); };
  g.renderer.render = (s) => { s.updateMatrixWorld?.(); }; // sin dibujar: va a los cuadros por segundo de una PC normal
  window.id = g.room.players.find((q) => !g.others.has(q.id))?.id;
  // apunta al pecho de otro
  window.mirar = (id, alto = 1.2) => { const o = g.others.get(id).mesh.position, c = g.camera.position, dx = o.x - c.x, dy = o.y + alto - c.y, dz = o.z - c.z; g.me.yaw = Math.atan2(-dx, -dz); g.me.pitch = Math.atan2(dy, Math.hypot(dx, dz)); };
  window.lejos = (id) => g.me.pos.distanceTo(g.others.get(id).mesh.position);
});
const G = await partida({
  env: { SF_PRUEBAS: '', SF_ARMAS: '1', SF_MATS: '200', SF_JUGADORES_MAPA: '30', SF_TORMENTA: '5' }, otros: 0, bajar: false, calidad: 'minima',
  sala: async (page) => {
    paginas.push(page);
    await page.evaluate(() => document.querySelector('#modoSala [data-modo=duos]').click());
    const code = await page.evaluate(() => window.__game.room.code), url = new URL(page.url()).origin;
    for (const nombre of ['Beto', 'Caro']) {
      const ctx = await page.context().browser().newContext({ viewport: { width: 640, height: 400 } }), p = await ctx.newPage();
      p.on('pageerror', (e) => errores.push(`${nombre}: ${e}`));
      await p.addInitScript(() => { localStorage.setItem('sf-opciones', JSON.stringify({ calidad: 'minima', calidadV2: true })); try { sessionStorage.setItem('sf-aviso-placa', '1'); } catch { /* */ } });
      await p.goto(`${url}/salto-final?sala=${code}`);
      await p.waitForFunction(() => window.__game && !document.getElementById('btnJoin').disabled, null, { timeout: 120000 });
      await p.evaluate(([n, c]) => { document.getElementById('name') && (document.getElementById('name').value = n); const i = document.getElementById('code') || document.getElementById('codeIn'); if (i) i.value = c; document.getElementById('btnJoin').click(); }, [nombre, code]);
      await p.waitForFunction(() => window.__game.room?.code, null, { timeout: 30000 });
      paginas.push(p);
    }
    await hasta(page, () => window.__game.room.players.length === 3 && window.__game.room.modo === 'duos');
    ok(await page.evaluate(() => window.__game.room.players.map((p) => p.eq).join()) === '1,1,2', 'dúos: dos contra uno');
  },
});
const [A, B, C] = paginas;
try {
  for (const p of paginas) await preparar(p);
  const [a, b, c] = await Promise.all(paginas.map((p) => p.evaluate(() => window.id)));
  paso('Caer');
  ok(await hasta(A, () => __game.world.terrainHeight(__game.me.pos.x, __game.me.pos.z) > 4 && Math.hypot(__game.me.pos.x, __game.me.pos.z) < 350, null, 60000), 'el bus pasa por la isla');
  // planeando hacia el centro de la isla: el recorrido del bus cambia y para un lado fijo a veces se caía en el mar
  await Promise.all(paginas.map((p) => p.evaluate(() => { const g = __game; g.pulsar('Space'); g.liberar('Space'); g.me.yaw = Math.atan2(g.me.pos.x, g.me.pos.z); g.me.pitch = -1.4; g.pulsar('KeyW'); })));
  ok((await Promise.all(paginas.map((p) => hasta(p, () => __game.me.state === 'ground', null, 90000)))).every(Boolean), 'los tres aterrizan');
  await Promise.all(paginas.map((p) => p.evaluate(() => __game.liberar('KeyW'))));
  const estado = () => Promise.all(paginas.map((p) => p.evaluate(() => ({ s: __game.me.state, hp: __game.me.hp, p: __game.me.pos.toArray().map((v) => +v.toFixed(1)) }))));
  console.log('     ', JSON.stringify(await estado()));
  // camina hasta quedar a la vista y a menos de `d`
  const acercar = (p, id, d) => p.evaluate(([i, m]) => new Promise((res) => {
    const g = __game, t0 = performance.now(); let ant = g.me.pos.clone(), trabado = 0;
    g.pulsar('KeyW'); g.pulsar('ShiftLeft');
    const k = setInterval(() => {
      const l = window.lejos(i);
      if (l < m || performance.now() - t0 > 40000) { clearInterval(k); g.liberar('KeyW'); g.liberar('ShiftLeft'); res(l); return; }
      if (g.me.pos.distanceTo(ant) < 0.15) trabado++; else trabado = Math.max(0, trabado - 0.3);
      ant = g.me.pos.clone();
      window.mirar(i); if (trabado > 4) { g.me.yaw += 1.3; if (trabado > 12) trabado = 0; }
      if (trabado > 1) { g.pulsar('Space'); g.liberar('Space'); }
    }, 100);
  }), [id, d]);
  // le tira hasta que se termine (o 25 s): con el rifle, cortando de a ráfagas
  const tirar = (p, id) => p.evaluate((i) => new Promise((res) => {
    const g = __game, t0 = performance.now(), slot = g.me.slots.findIndex((s) => s?.w === 'rifle');
    g.selectSlot(slot);
    const k = setInterval(() => {
      const o = g.others.get(i), listo = o.info.alive === false || o.state === 'dead';
      if (listo || performance.now() - t0 > 25000) { clearInterval(k); g.liberar('Mouse0'); res(listo); return; }
      window.mirar(i, o.caido ? 0.4 : 1.2);
      if (g.me.slots[slot]?.mag > 0) g.pulsar('Mouse0'); else { g.liberar('Mouse0'); g.pulsar('KeyR'); g.liberar('KeyR'); }
    }, 60);
  }), id);

  paso('Pelea');
  const d1 = await acercar(C, a, 9), d2 = await acercar(B, a, 14);
  ok(d1 < 10 && d2 < 16, `se juntan (${d1.toFixed(0)} y ${d2.toFixed(0)} m)`);
  // Beto se corre de la línea de tiro: pegado a Rafa se comía las balas, caían los dos y la partida terminaba ahí
  await B.evaluate(([i, j]) => new Promise((res) => {
    const g = __game, t0 = performance.now(); let lado = 1, ant = g.me.pos.clone();
    g.pulsar('KeyW');
    const k = setInterval(() => {
      const r = g.others.get(i).mesh.position, t = g.others.get(j).mesh.position, dx = r.x - t.x, dz = r.z - t.z, l = Math.hypot(dx, dz) || 1;
      const s = ((g.me.pos.x - t.x) * -dz + (g.me.pos.z - t.z) * dx) / l; // distancia a la línea, con signo
      if (Math.abs(s) > 6 || performance.now() - t0 > 8000) { clearInterval(k); g.liberar('KeyW'); res(); return; }
      if (performance.now() - t0 < 200) lado = Math.sign(s) || 1; else if (g.me.pos.distanceTo(ant) < 0.05) { g.pulsar('Space'); g.liberar('Space'); }
      ant = g.me.pos.clone();
      g.me.yaw = Math.atan2(dz * lado, -dx * lado);
    }, 100);
  }), [a, c]);
  ok(await tirar(C, a), 'Caro elimina a Rafa con el rifle');
  ok(await hasta(A, () => __game.me.state === 'dead' && __game.equipo.faltaVolver(window.id) > 0), 'Rafa espera para volver');
  ok(await B.evaluate(() => __game.me.state === 'ground' && __game.room.phase === 'playing'), `Beto sigue en pie (${await B.evaluate(() => `${__game.me.hp} de vida, ${__game.room.phase}`)})`);

  paso('Construir (Beto)');
  await B.evaluate(() => { __game.setBuild('pared'); });
  const pared = await B.evaluate(async () => {
    const g = __game; g.me.pitch = 0; await new Promise((r) => setTimeout(r, 300));
    g.pulsar('Mouse0'); await new Promise((r) => setTimeout(r, 120)); g.liberar('Mouse0'); await new Promise((r) => setTimeout(r, 700));
    g.setBuild(null); return [...g.world.structs.values()].map((s) => s.key);
  });
  ok(pared.length > 0, `pone una pared (${pared.length})`);
  ok(await hasta(C, (k) => __game.world.structs.has(k), pared[0]), 'y los demás la ven');

  paso('Volver a la partida');
  ok(await hasta(A, () => ['falling', 'glider'].includes(__game.me.state), null, 45000), 'Rafa cae de nuevo');
  await A.evaluate(() => { __game.me.pitch = -1.4; });
  ok(await hasta(A, () => __game.me.state === 'ground', null, 40000), 'y aterriza');

  paso('Ganar');
  const d3 = await acercar(A, c, 14);
  ok(await tirar(A, c), `Rafa elimina a Caro (${d3.toFixed(0)} m)`);
  ok(await hasta(A, () => __game.room.phase === 'ended' || !document.getElementById('fin').classList.contains('hidden')) && (await hasta(B, () => document.getElementById('fin').classList.contains('gane'))), 'ganan Rafa y Beto');
  ok((await Promise.all(paginas.map((p) => hasta(p, () => __game.room.phase === 'lobby' && !document.getElementById('lobby').classList.contains('hidden'), null, 40000)))).every(Boolean), 'los tres vuelven a la sala');

  paso('Otra partida');
  await A.evaluate(() => document.getElementById('btnStart').click());
  ok((await Promise.all(paginas.map((p) => hasta(p, () => __game.room.phase === 'playing' && __game.me.state === 'bus' && __game.me.hp === 100, null, 40000)))).every(Boolean), 'arranca la segunda');
  ok(await A.evaluate(() => !__game.world.structs.size), 'con el mapa limpio');

  paso('Control');
  for (const [i, p] of paginas.entries()) { const l = await p.evaluate(() => window.corregido); ok(!l.length, `${['Rafa', 'Beto', 'Caro'][i]}: el servidor no corrigió nada ${l.length ? JSON.stringify(l.slice(0, 4)) : ''}`); }
  errores.push(...G.errores);
  ok(!errores.length, `sin errores en las páginas ${errores.slice(0, 3).join(' | ')}`);
} catch (e) { ok(false, e.stack); } finally { await G.cerrar(); }
console.log(fallas ? `\n${fallas} FALLAS` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
