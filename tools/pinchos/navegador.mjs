// Trampas y trampolines en el navegador (Playwright): la vista previa, ponerlos con el clic, los pinchos que salen y el
// salto con el paracaídas. Uso: node tools/pinchos/navegador.mjs   (CAPTURAS=dir)
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, t) => { console.log(`${c ? 'ok  ' : 'MAL '} ${t}`); if (!c) fallas++; };
const G = await partida({ env: { SF_ARMAS: '10', SF_MATS: '500', SF_JUGADORES_MAPA: '30' }, otros: 1, ancho: 1000, alto: 600, calidad: process.env.CAPTURAS ? 'media' : 'minima' });
const { page, rivales: [beto] } = G, ev = (f, a) => page.evaluate(f, a);
const foto = async (n) => { if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${n}.jpg`, type: 'jpeg', quality: 85, timeout: 100000 }); };
const hasta = (f, a, ms = 25000) => page.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
const recibio = async (f, ms = 8000) => { for (let t = 0; t < ms; t += 100) { const m = beto.msgs.find(f); if (m) return m; await espera(100); } return null; };
const clic = async () => { await ev(() => window.__game.pulsar('Mouse0')); await espera(1500); await ev(() => window.__game.liberar('Mouse0')); };
try {
  await ev(() => {
    const g = window.__game, w = g.world;
    const lib = [[62, 2], [2, 202], [202, 102], [-150, 62], [250, 2], [-250, -102], [122, -62], [-62, 142], [162, 162], [-202, 202], [302, -102]].find(([x, z]) => !w.nearSolid(x, z, 10) && w.terrainHeight(x, z) > 2 && Math.abs(w.terrainHeight(x, z) - w.terrainHeight(x, z - 6)) < 0.5 && !w.circles.some((c) => Math.hypot(c.x - x, c.z - z) < 9));
    g.me.pos.set(Math.floor(lib[0] / 4) * 4 + 2, w.groundHeight(...lib, 400), Math.floor(lib[1] / 4) * 4 + 2.5); g.me.vel.set(0, 0, 0); g.me.yaw = 0; g.me.pitch = -0.3;
    g.selectSlot(g.me.slots.findIndex((s) => s?.c === 'trampa'));
  });
  ok(await hasta(() => window.__game.trampas3d.vista.visible), 'con la trampa en la mano se ve dónde va');
  ok(await ev(() => { const g = window.__game, i = document.querySelectorAll('#slots img'); return [...i].length >= 5; }), 'tienen su foto en la barra');
  await foto('vista');
  await clic();
  const m = await recibio((x) => x.t === 'trampa');
  ok(m?.tr.c === 'trampa' && m.tr.cara === 1, 'el clic la pone');
  ok(await hasta((k) => window.__game.trampas3d.vivas.has(k) && window.__game.trampas3d.vivas.get(k).m.parent === window.__game.world.structs.get(k).mesh, m.key), 'y cuelga de su piso');
  await espera(2500); await foto('puesta');
  // pared: del lado que se ve
  const key = await ev(async () => {
    const g = window.__game, i = Math.floor(g.me.pos.x / 4), j = Math.floor(g.me.pos.z / 4), y = [...g.world.structs.values()][0].y;
    g.sendMsg({ t: 'state', p: g.me.pos.toArray(), r: 0, s: 'ground' });
    g.sendMsg({ t: 'build', type: 'pared', i, j: j - 1, y, dir: 0, mat: 'piedra', n: 9 });
    for (let k = 0; k < 60; k++) { await new Promise((r) => setTimeout(r, 100)); const s = [...g.world.structs.values()].find((q) => q.type === 'pared'); if (s) { g.me.pitch = 0.05; return s.key; } }
    return null;
  });
  ok(key && await hasta((k) => { const v = window.__game.trampas3d.vista; const s = window.__game.world.structs.get(k); return v.visible && Math.abs(v.position.z - s.j * 4) < 0.01; }, key), 'mirando una pared la vista previa pasa a la pared');
  await clic();
  ok(!!await recibio((x) => x.t === 'trampa' && x.key === key && x.tr.cara === 1), 'y se pone en la cara que veo');
  // los pinchos
  const sale = await ev((k) => { const T = window.__game.trampas3d, v = T.accionar(k), y0 = v.m.userData.mueve.position.y; v.t = performance.now() - 700; T.update(); const a = v.m.userData.mueve.position.y; v.t = performance.now() - 3000; T.update(); const b = v.m.userData.mueve.position.y; v.t = performance.now() - 330; return [y0, a, b]; }, key);
  ok(sale[1] - sale[0] > 0.8 && Math.abs(sale[2] - sale[0]) < 0.01, 'los pinchos salen y se guardan');
  if (process.env.CAPTURAS) { await ev((k) => { const T = window.__game.trampas3d; for (const v of T.vivas.values()) v.t = performance.now() - 500; const u = T.update; window._u = setInterval(() => { for (const v of T.vivas.values()) v.t = performance.now() - 500; }, 30); }, key); await espera(3000); await foto('pinchos'); await ev(() => { clearInterval(window._u); }); }
  // trampolín
  await ev(() => { const g = window.__game; g.me.pos.x += 24; g.me.pos.y = g.world.groundHeight(g.me.pos.x, g.me.pos.z, 400); g.me.pitch = -0.3; g.selectSlot(g.me.slots.findIndex((s) => s?.c === 'trampolin')); });
  ok(await hasta(() => window.__game.trampas3d.vista.visible), 'el trampolín también se previsualiza');
  await clic();
  const t = await recibio((x) => x.t === 'trampa' && x.tr.c === 'trampolin');
  ok(!!t, 'y se pone');
  await espera(2500); await foto('trampolin');
  const vuelo = await ev((k) => {
    const g = window.__game, s = g.world.structs.get(k), me = g.me, y0 = s.y;
    me.pos.set(s.i * 4 + 2, s.y, s.j * 4 + 2); me.vel.set(0, 0, 0); me.onGround = true;
    let max = 0, plan = -1;
    g.updateMe(1 / 60); const sube = me.vel.y;
    g.pulsar('KeyW');
    for (let i = 0; i < 60 * 12 && !(i > 10 && me.onGround); i++) { g.updateMe(1 / 60); max = Math.max(max, me.pos.y - y0); if (plan < 0 && me.state === 'glider') plan = i; }
    g.liberar('KeyW');
    return { sube, max, plan, lejos: Math.hypot(me.pos.x - s.i * 4 - 2, me.pos.z - s.j * 4 - 2), estado: me.state };
  }, t.key);
  ok(vuelo.sube > 30 && vuelo.max > 20 && vuelo.max < 32, `pisarlo manda ${vuelo.max.toFixed(1)} m para arriba`);
  ok(vuelo.plan > 0 && vuelo.lejos > 40, `arriba se abre el paracaídas y se llega lejos (${vuelo.lejos.toFixed(0)} m)`);
  ok(!!await recibio((x) => x.t === 'rebote' && x.key === t.key), 'los demás ven el rebote');
  // fogata
  await ev(() => { const g = window.__game; g.me.state = 'ground'; g.me.pos.x -= 60; g.me.pos.y = g.world.groundHeight(g.me.pos.x, g.me.pos.z, 400); g.me.vel.set(0, 0, 0); g.me.yaw = 0; g.me.pitch = -0.3; g.selectSlot(g.me.slots.findIndex((s) => s?.c === 'fogata')); });
  ok(await hasta(() => window.__game.trampas3d.vista.visible), 'la fogata se previsualiza');
  await clic();
  const f = await recibio((x) => x.t === 'trampa' && x.tr.c === 'fogata');
  ok(!!f && await hasta((k) => window.__game.trampas3d.vivas.has(k), f?.key), 'y se pone');
  await espera(2500); await foto('fogata');
  ok(await hasta((k) => !window.__game.trampas3d.vivas.has(k) && !window.__game.world.structs.get(k).tr, f.key, 40000), 'al apagarse desaparece');
  ok(!G.errores.length, `sin errores en la página ${G.errores.slice(0, 3).join(' | ')}`);
} finally { await G.cerrar(); }
console.log(fallas ? `\n${fallas} cosas MAL` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
