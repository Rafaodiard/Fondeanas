// Equipos en el navegador (Playwright): elegir dúos en la sala, la vida del compañero, verlo derribado y levantarlo con la
// tecla, quedar derribado, que te levanten y el final por equipo. Uso: node tools/equipos/navegador.mjs   (CAPTURAS=dir)
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, t) => { console.log(`${c ? 'ok  ' : 'MAL '} ${t}`); if (!c) fallas++; };
const foto = async (page, n) => { if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${n}.jpg`, type: 'jpeg', quality: 85, timeout: 100000 }); };
const esperar = (page, f, a, ms = 25000) => page.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
const G = await partida({
  env: { SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' }, otros: 3, ancho: 1000, alto: 600, calidad: process.env.CAPTURAS ? 'media' : 'minima',
  sala: async (page) => {
    console.log('Sala');
    ok(await esperar(page, () => document.querySelectorAll('#playerList li:not(.libre)').length === 4), 'están los cuatro');
    await page.evaluate(() => document.querySelector('#modoSala [data-modo=duos]').click());
    ok(await esperar(page, () => document.querySelectorAll('#playerList li.equipo:not(.nuevo)').length === 2), 'con Dúos la lista se agrupa en dos equipos');
    await foto(page, 'sala');
    await page.evaluate(() => document.querySelector('#playerList li.nuevo button').click());
    ok(await esperar(page, () => document.querySelectorAll('#playerList li.equipo:not(.nuevo)').length === 3 && document.querySelectorAll('#playerList button[data-eq]').length === 1), 'se puede armar otro equipo y aparece dónde pasarse');
    await page.evaluate(() => document.querySelector('#playerList button[data-eq]').click());
    ok(await esperar(page, () => document.querySelectorAll('#playerList li.equipo:not(.nuevo)').length === 2), 'y volver al de antes');
  },
});
const { page, rivales: [beto, caro, dani] } = G, ev = (f, a) => page.evaluate(f, a);
const hasta = (f, a, ms) => esperar(page, f, a, ms);
try {
  // Beto al lado mío, Caro enfrente, Dani lejos: los tres mandan su posición todo el tiempo
  const yo = await ev(() => window.__game.me.pos.toArray());
  const id = await ev(() => { const g = window.__game; g.me.yaw = 0; g.me.pitch = -0.25; return g.room.players.find((p) => p.name === 'Rafa')?.id ?? g.room.hostId; });
  const alto = (x, z) => ev(([a, b]) => window.__game.world.groundHeight(a, b, 400), [x, z]);
  beto.pos = [yo[0] + 0.6, await alto(yo[0] + 0.6, yo[2] - 1.7), yo[2] - 1.7];
  caro.pos = [yo[0] - 7, await alto(yo[0] - 7, yo[2] - 4), yo[2] - 4];
  dani.pos = [yo[0] - 9, await alto(yo[0] - 9, yo[2] - 5), yo[2] - 5];
  const t0 = Date.now(), late = setInterval(() => { for (const c of [beto, caro, dani]) c.manda({ t: 'state', c: Date.now() - t0, p: c.pos, r: c.giro || 0, s: 'ground', a: false, h: ['pico'], b: false, rl: 0, i: 0, k: 0 }); }, 70);
  let n = 0;
  const tirar = async (a, blanco, pos, listo) => {
    const inv = a.msgs.filter((m) => m.t === 'inv').at(-1), slot = inv.slots.findIndex((s) => s?.w === 'rifle');
    a.manda({ t: 'sel', slot }); await espera(450);
    for (let k = 0; k < 28 && !listo(); k++) { a.manda({ t: 'shoot', n: ++n, slot, from: a.pos.map((v, i) => v + (i === 1 ? 1.4 : 0)), to: pos, hits: [{ pid: blanco, n: 1, nh: 0 }] }); await espera(190); }
    if (!listo()) { a.manda({ t: 'reload', slot }); await espera(2600); }
  };
  const visto = (c, f) => () => c.msgs.some(f);

  console.log('Compañero');
  ok(await hasta(() => document.querySelectorAll('#equipo .comp').length === 2 && document.querySelector('#equipo .comp b').textContent), 'la lista muestra a los dos del equipo');
  ok(await hasta((b) => window.__game.others.get(b)?.vis && !!document.querySelector('.comp-et:not(.hidden)'), beto.id), 'el compañero lleva su nombre sobre la cabeza');
  await foto(page, 'companero');
  await tirar(caro, beto.id, beto.pos, visto(caro, (m) => m.t === 'derribo' && m.id === beto.id));
  ok(visto(caro, (m) => m.t === 'derribo' && m.id === beto.id)(), 'derriban al compañero');
  ok(await hasta(() => document.querySelector('.comp-et.caido small')?.textContent.startsWith('Derribado') && document.querySelector('#equipo .comp.caido')), 'se lo ve derribado en la lista y en el mundo');
  ok(await hasta(() => !document.getElementById('prompt').classList.contains('hidden') && document.getElementById('prompt').textContent.includes('levantar a Beto')), 'al lado ofrece levantarlo');
  await espera(1200); await foto(page, 'derribado-otro');
  await ev(() => window.__game.pulsar('KeyE'));
  ok(await hasta(() => window.__game.equipo.levantando && window.__game.equipo.avance(window.__game.equipo.levantando) > 0.25), 'manteniendo la tecla empieza a levantarlo');
  await foto(page, 'levantando');
  ok(await hasta((b) => !window.__game.others.get(b).caido && !window.__game.equipo.levantando, beto.id), 'a los 8 s queda levantado');
  await ev(() => window.__game.liberar('KeyE'));

  console.log('Derribado yo');
  await tirar(caro, id, yo, visto(caro, (m) => m.t === 'derribo' && m.id === id));
  if (!visto(caro, (m) => m.t === 'derribo' && m.id === id)()) await tirar(caro, id, yo, visto(caro, (m) => m.t === 'derribo' && m.id === id));
  ok(await hasta(() => window.__game.me.caido && !document.getElementById('derribado').classList.contains('hidden')), 'quedo derribado, con mi cartel');
  ok(await ev(() => getComputedStyle(document.getElementById('inventario')).display === 'none'), 'sin inventario en pantalla');
  await espera(1000); await foto(page, 'derribado-yo');
  const m0 = await ev(() => { const g = window.__game, s = g.me.slots.findIndex((x) => x?.w === 'rifle'); g.selectSlot(s); g.pulsar('Mouse0'); g.pulsar('KeyC'); return { sel: g.me.sel, mun: g.me.slots.map((x) => x?.mag).join(), build: !!g.me.build }; });
  await espera(900);
  ok(await ev((m) => window.__game.me.slots.map((x) => x?.mag).join() === m.mun && !window.__game.me.build, m0), 'no puede tirar ni construir');
  const vel = await ev(() => { const g = window.__game; g.liberar('Mouse0'); g.pulsar('KeyW'); const a = g.me.pos.clone(); for (let i = 0; i < 60; i++) g.updateMe(1 / 60); g.liberar('KeyW'); return Math.hypot(g.me.pos.x - a.x, g.me.pos.z - a.z); });
  ok(vel > 0.9 && vel < 1.9, `se arrastra despacio (${vel.toFixed(2)} m en un segundo)`);
  await espera(400);
  beto.manda({ t: 'levantar', id });
  ok(await hasta(() => document.getElementById('derribado').classList.contains('ayuda')), 'el cartel avisa que lo están levantando');
  await foto(page, 'me-levantan');
  ok(await hasta(() => !window.__game.me.caido && window.__game.me.hp > 20 && document.getElementById('derribado').classList.contains('hidden')), 'lo levantan con 30 de vida');
  ok(await ev(() => getComputedStyle(document.getElementById('inventario')).display !== 'none'), 'vuelve el inventario');

  console.log('Final');
  await tirar(dani, id, yo, visto(caro, (m) => m.t === 'derribo' && m.id === id && m.by === dani.id));
  await tirar(dani, beto.id, beto.pos, visto(dani, (m) => m.t === 'matchEnd'));
  if (!visto(dani, (m) => m.t === 'matchEnd')()) await tirar(dani, beto.id, beto.pos, visto(dani, (m) => m.t === 'matchEnd'));
  ok(await hasta(() => !document.getElementById('eliminado').classList.contains('hidden') && /Tu equipo quedó #2 de 2/.test(document.getElementById('eliminado').textContent)), 'al caer el último, los dos quedan eliminados con el puesto del equipo');
  await foto(page, 'eliminado');
  ok(await hasta(() => /Caro y Dani|Dani y Caro/.test(document.querySelector('#fin h2')?.textContent || '') && document.querySelectorAll('#fin .fila.comp').length === 1), 'el final nombra al equipo que ganó y marca a mi compañero en la tabla');
  await espera(700); await foto(page, 'fin');
  clearInterval(late);
  ok(!G.errores.length, `sin errores ${G.errores.join(' | ')}`);
} catch (e) { ok(false, e.stack); }
await G.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
