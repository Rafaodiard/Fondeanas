// Granadas y suministros en el navegador (Playwright): el arco para apuntar, tirar, la explosión, el impulso, y la caja con
// globo (se ve, frena tiros, ofrece abrirse). Uso: node tools/granadas/navegador.mjs   (CAPTURAS=dir guarda fotos)
import { partida } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, t) => { console.log(`${c ? 'ok  ' : 'MAL '} ${t}`); if (!c) fallas++; };
const G = await partida({ env: { SF_ARMAS: '7' }, ancho: 800, alto: 480, calidad: process.env.CAPTURAS ? 'media' : 'minima' });
const { page } = G, ev = (f, a) => page.evaluate(f, a);
const foto = async (n) => { if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${n}.jpg`, type: 'jpeg', quality: 85, timeout: 100000 }); };
const hasta = (f, a, ms = 20000) => page.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
try {
  console.log('Granada');
  await ev(() => {
    const g = window.__game;
    // un lugar abierto y llano, lejos de paredes y árboles
    const solido = (x, z) => { let h = false; g.world.sol.near(x, z, 10, () => { h = true; }); return h; };
    const libre = (x, z) => !solido(x, z) && !g.world.circles.some((c) => Math.hypot(c.x - x, c.z - z) < 6) && Math.abs(g.world.groundHeight(x, z) - g.world.terrainHeight(x, z)) < 0.05 && g.world.terrainHeight(x, z) > 1;
    const { x, z } = g.me.pos;
    busca: for (let r = 0; r < 300; r += 6) for (let a = 0; a < 6.28; a += 0.3) { const X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, h = g.world.terrainHeight(X, Z); if (libre(X, Z) && libre(X, Z - 8) && [[3, 0], [-3, 0], [0, 4], [0, -5], [0, -12], [0, -20]].every(([p, q]) => Math.abs(g.world.terrainHeight(X + p, Z + q) - h) < 0.8)) { g.me.pos.set(X, g.world.groundHeight(X, Z), Z); break busca; } }
    g.selectSlot(3); g.me.yaw = 0; g.me.pitch = 0.25; g.pulsar('Mouse0');
    const real = g.granadas.exploto; g.booms = []; g.granadas.exploto = (id) => { g.booms.push(id); real(id); };
  });
  const arco = () => ev(() => { const l = []; window.__game.scene.traverse((o) => o.isInstancedMesh && o.renderOrder === 3 && l.push([o.visible, o.count])); return l[0]; });
  await page.waitForTimeout(1200);
  const a1 = await arco(); await foto('arco');
  ok(a1?.[0] && a1[1] > 10, `con el botón apretado se ve el arco (${a1?.[1]} puntos)`);
  await ev(() => window.__game.liberar('Mouse0'));
  ok(await hasta(() => window.__game.granadas.vivas.some((g) => g.id !== null)), 'al soltar sale volando y el servidor le pone número');
  ok(!(await arco())[0], 'el arco se va'); await foto('vuela');
  ok(await hasta(() => window.__game.booms.length && !window.__game.granadas.vivas.length), 'explota donde dice el servidor y desaparece');
  ok(await hasta(() => window.__game.me.slots[3]?.count === 5), 'queda una menos');
  await ev(() => { const g = window.__game; g.pulsar('Mouse0'); }); await page.waitForTimeout(900);
  await ev(() => { const g = window.__game; g.pulsar('Mouse2'); }); await page.waitForTimeout(900);
  await ev(() => { const g = window.__game; g.liberar('Mouse2'); g.liberar('Mouse0'); }); await page.waitForTimeout(900);
  ok(await ev(() => window.__game.me.slots[3]?.count === 5 && !window.__game.granadas.vivas.length), 'con el otro botón se arrepiente y no la tira');

  console.log('Impulso');
  const y0 = await ev(() => { const g = window.__game; g.selectSlot(4); g.me.pitch = -1.2; g.maxY = g.me.pos.y; g.empujes = 0; g.pulsar('Mouse0'); setInterval(() => { g.maxY = Math.max(g.maxY, g.me.pos.y); if (g.me.empujado) g.empujes++; }, 20); return g.me.pos.y; });
  await page.waitForTimeout(900); await ev(() => window.__game.liberar('Mouse0'));
  ok(await hasta(() => window.__game.empujes > 0), 'a los pies, empuja al que la tira');
  await hasta(() => !window.__game.me.empujado && window.__game.me.onGround);
  const f = await ev(() => [window.__game.maxY, window.__game.me.hp]);
  ok(f[0] - y0 > 0.8 && f[1] === 100, `vuela (${(f[0] - y0).toFixed(1)} m) y no se lastima`);

  console.log('Suministro');
  await ev(() => {
    const g = window.__game, m = g.me.pos, t = Date.now(); g.me.yaw = 0; g.me.pitch = 0.1; g.selectSlot(-1);
    const s = (id, x, z, dt) => { const h = g.world.groundHeight(m.x + x, m.z + z); return { id, x: m.x + x, z: m.z + z, y0: h + 130, t0: t - dt, v: 5.5, piso: h, globo: true, ab: false }; };
    g.S = [s(901, 8, -26, 9000), s(902, 0.6, -2.6, 60000)];
    g.suministros.llega({ s: g.S[0], nuevo: true }); g.suministros.llega({ s: g.S[1] });
  });
  await page.waitForTimeout(1500); await foto('suministro');
  const r = await ev(() => {
    const g = window.__game, V = g.me.pos.constructor, o = new V(g.me.pos.x, g.me.pos.y + 1.6, g.me.pos.z), [c, p] = g.suministros.lista;
    const a = (x, y, z) => new V(x, y, z).sub(o).normalize();
    const globo = g.castRay(o, a(c.s.x, c.g.position.y + 5.5, c.s.z), 300, 0), caja = g.castRay(o, a(p.s.x, p.s.piso + 0.4, p.s.z), 300, 0);
    return { globo: globo.sum, cae: c.globo.visible, enPiso: !p.globo.visible, caja: caja.sum === undefined && caja.dist < 4, abrir: g.findInteract() };
  });
  ok(r.cae && r.globo === 901, 'baja con el globo, y al globo se le puede tirar');
  ok(r.enPiso && r.caja, 'en el piso ya no tiene globo y la caja frena el tiro');
  ok(r.abrir?.kind === 'suministro' && r.abrir.id === 902, 'de cerca ofrece abrirla');
  await ev(() => { const g = window.__game; g.suministros.llega({ s: { ...g.S[1], ab: true } }); });
  ok(await hasta(() => { const e = window.__game.suministros.lista[1]; return e.tapa && Math.abs(e.tapa.rotation.x - 1.95) < 0.05 && !e.haz.visible; }), 'al abrirla levanta la tapa y se apaga el haz');
  ok(await ev(() => window.__game.findInteract()?.kind !== 'suministro'), 'y ya no se ofrece');
  await foto('abierta');
  ok(!G.errores.length, 'sin errores en la página ' + G.errores.slice(0, 3).join(' | '));
} finally { await G.cerrar(); }
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
