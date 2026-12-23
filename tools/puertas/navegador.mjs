// Puertas en el navegador (Playwright): el cartel, abrir y cerrar con la tecla, la hoja que gira, correr contra una
// cerrada, los tiros que pegan en ella y las de las construcciones. Uso: node tools/puertas/navegador.mjs  (CAPTURAS=dir)
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, t) => { console.log(`${c ? 'ok  ' : 'MAL '} ${t}`); if (!c) fallas++; };
const foto = async (n) => { if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${n}.jpg`, type: 'jpeg', quality: 85, timeout: 100000 }); };
const G = await partida({ env: { SF_ARMAS: '1', SF_MATS: '500', SF_JUGADORES_MAPA: '30' }, otros: 1, ancho: 1000, alto: 600, calidad: process.env.CAPTURAS ? 'media' : 'minima' });
const { page, rivales: [beto] } = G, ev = (f, a) => page.evaluate(f, a);
const hasta = (f, a, ms = 25000) => page.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
const recibio = async (f, ms = 8000) => { for (let t = 0; t < ms; t += 100) { if (beto.msgs.some(f)) return true; await espera(100); } return false; };
try {
  // la puerta de una casa, de afuera
  const id = await ev(() => {
    const g = window.__game, w = g.world, P = w.puertas;
    const d = [...P.porId.values()].find((q) => w.placed[w.piezas[q.pz].placed].name === 'casa' && q.L > 1.5);
    window.frente = (d, m, lado = -1) => { // parado a m metros de la puerta, mirándola
      const c = d.cajas[0], x = (c.minX + c.maxX) / 2 + d.n[0] * m * lado, z = (c.minZ + c.maxZ) / 2 + d.n[1] * m * lado;
      g.me.pos.set(x, w.groundHeight(x, z, d.y0 + 0.6), z); g.me.vel.set(0, 0, 0); g.me.yaw = Math.atan2(d.n[0] * lado, d.n[1] * lado); g.me.pitch = -0.12;
    };
    window.frente(d, 1.7);
    return d.id;
  });
  ok(await hasta(() => document.getElementById('prompt').textContent.includes('Abrir puerta')), 'al lado de una puerta ofrece abrirla');
  await foto('cerrada');
  const giros = await ev((id) => { const g = window.__game, d = g.world.puertas.porId.get(id); g.doInteract(); const r = [d.giro]; for (let i = 0; i < 30; i++) { g.world.puertas3d.actualizar(1 / 60); r.push(d.giro); } return [d.a, r]; }, id);
  ok(giros[0] === 1, 'con la tecla se abre para adentro (la abro de afuera)');
  ok(giros[1][0] === 0 && giros[1][8] > 0.5 && giros[1][8] < 1 && giros[1].at(-1) === 1, 'la hoja gira de a poco hasta quedar abierta');
  ok(await recibio((m) => m.t === 'puerta' && m.id === id && m.a === 1), 'los demás se enteran');
  ok(await hasta(() => document.getElementById('prompt').textContent.includes('Cerrar puerta')), 'ahora ofrece cerrarla');
  await foto('abierta');
  // la malla de verdad giró: los vértices de la hoja están del lado de adentro
  ok(await ev((id) => {
    const g = window.__game, d = g.world.puertas.porId.get(id), { lote, base } = g.world.puertas3d.hojas.get(id), b = base[0], p = b.at.position;
    let max = -9; for (let i = b.v0; i < b.v1; i++) max = Math.max(max, (p.getX(i) - d.hx) * d.n[0] + (p.getZ(i) - d.hz) * d.n[1]);
    return !!lote && Math.abs(max - d.L) < 0.05;
  }, id), 'el dibujo de la hoja quedó hacia adentro');
  await ev(() => window.__game.doInteract());
  ok(await recibio((m) => m.t === 'puerta' && m.id === id && m.a === 0), 'y se cierra');
  // otro la abre
  await ev((id) => window.frente(window.__game.world.puertas.porId.get(id), 2.2), id);
  beto.pos = await ev(() => window.__game.me.pos.toArray()); beto.manda({ t: 'state', p: beto.pos, r: 0, s: 'ground' }); await espera(200);
  beto.manda({ t: 'puerta', id, a: 1 });
  ok(await hasta((id) => window.__game.world.puertas.porId.get(id).a === 1, id), 'si la abre otro se ve abierta');
  beto.manda({ t: 'puerta', id, a: 0 });
  await hasta((id) => window.__game.world.puertas.porId.get(id).a === 0, id);
  // corriendo
  const paso = await ev((id) => {
    const g = window.__game, d = g.world.puertas.porId.get(id);
    window.frente(d, 2.4); g.pulsar('KeyW'); g.pulsar('ShiftLeft');
    for (let i = 0; i < 60; i++) g.updateMe(1 / 60);
    g.liberar('KeyW'); g.liberar('ShiftLeft');
    const c = d.cajas[0];
    return [d.a, (g.me.pos.x - (c.minX + c.maxX) / 2) * d.n[0] + (g.me.pos.z - (c.minZ + c.maxZ) / 2) * d.n[1]];
  }, id);
  ok(paso[0] === 1 && paso[1] > 0.5, `corriendo contra una cerrada la abre y pasa (${paso.map((v) => v.toFixed(2))})`);
  // el tiro pega en la hoja
  const tiro = await ev((id) => {
    const g = window.__game, d = g.world.puertas.porId.get(id); g.world.puertas.poner(id, 0);
    const c = d.cajas[0], o = g.me.pos.clone().set((c.minX + c.maxX) / 2 - d.n[0] * 2, d.y0 + 1.6, (c.minZ + c.maxZ) / 2 - d.n[1] * 2);
    const r = g.castRay(o, o.clone().set(d.n[0], 0, d.n[1]), 30, 0);
    return [r.dist, r.pz === d.pz, !!r.n];
  }, id);
  ok(Math.abs(tiro[0] - 1.96) < 0.02 && tiro[1] && tiro[2], 'el tiro pega en la puerta cerrada y daña su pared');
  // construida
  const key = await ev(async () => {
    const g = window.__game, w = g.world; let s = null;
    const lib = [[60, 0], [0, 60], [-60, 0], [0, -60], [90, 90]].map(([a, b]) => [g.me.pos.x + a, g.me.pos.z + b]).find(([x, z]) => !w.nearSolid(x, z, 6)) || [g.me.pos.x + 60, g.me.pos.z];
    g.me.pos.set(Math.floor(lib[0] / 4) * 4 + 2, w.groundHeight(...lib, 400), Math.floor(lib[1] / 4) * 4 + 1.8); g.me.yaw = 0; g.me.pitch = 0;
    await new Promise((r) => setTimeout(r, 400));
    g.sendMsg({ t: 'state', p: g.me.pos.toArray(), r: 0, s: 'ground' });
    const i = Math.floor(g.me.pos.x / 4), j = Math.floor(g.me.pos.z / 4);
    for (const dy of [0, 0.5, -0.5, 1]) {
      g.sendMsg({ t: 'build', type: 'pared', i, j, y: Math.floor(g.me.pos.y * 2) / 2 + dy, dir: 0, mat: 'madera', n: 9 });
      for (let k = 0; k < 40 && !s; k++) { await new Promise((r) => setTimeout(r, 50)); s = [...w.structs.values()][0]; }
      if (s) break;
    }
    if (!s) return null;
    g.sendMsg({ t: 'edit', key: s.key, e: 0b010010 });
    return s.key;
  });
  ok(key && await hasta((k) => !!window.__game.world.puertas.porId.get(k), key), 'una pared editada con hueco de puerta tiene su hoja');
  if (key) {
    ok(await hasta(() => document.getElementById('prompt').textContent.includes('Abrir puerta')), 'y ofrece abrirla');
    await espera(3000); await foto('construida');
    const giro = await ev((k) => { const g = window.__game, d = g.world.puertas.porId.get(k); g.doInteract(); for (let i = 0; i < 40; i++) g.world.puertas3d.actualizar(1 / 60); return [d.a, g.world.structs.get(k).mesh.userData.hoja.rotation.y]; }, key);
    ok(giro[0] === -1 && Math.abs(giro[1] - Math.PI / 2) < 0.01, 'se abre para el lado contrario al mío');
    await espera(500); await foto('construida_abierta');
  }
  ok(!G.errores.length, `sin errores en la página ${G.errores.slice(0, 3).join(' | ')}`);
} finally { await G.cerrar(); }
console.log(fallas ? `\n${fallas} cosas MAL` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
