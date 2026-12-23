// Volver a la partida en el navegador (Playwright): la cuenta en pantalla, caer de nuevo del cielo con todo en orden y ver
// volver a un compañero. Uso: node tools/equipos/volver_navegador.mjs   (CAPTURAS=dir)
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, t) => { console.log(`${c ? 'ok  ' : 'MAL '} ${t}`); if (!c) fallas++; };
const G = await partida({
  env: { SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' }, otros: 3, ancho: 1000, alto: 600, calidad: process.env.CAPTURAS ? 'media' : 'minima',
  sala: async (page) => { await page.evaluate(() => document.querySelector('#modoSala [data-modo=duos]').click()); await page.waitForFunction(() => window.__game.room.modo === 'duos', null, { timeout: 20000 }); },
});
const { page, rivales: [beto, caro, dani] } = G, ev = (f, a) => page.evaluate(f, a);
const foto = async (n) => { if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${n}.jpg`, type: 'jpeg', quality: 85, timeout: 100000 }); };
const hasta = (f, a, ms = 25000) => page.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
let late;
try {
  const yo = await ev(() => window.__game.me.pos.toArray()), id = await ev(() => { const g = window.__game; return g.room.players.find((p) => !['Beto', 'Caro', 'Dani'].includes(p.name)).id; });
  const alto = (x, z) => ev(([a, b]) => window.__game.world.groundHeight(a, b, 400), [x, z]);
  beto.pos = [yo[0] + 12, await alto(yo[0] + 12, yo[2] - 8), yo[2] - 8];
  caro.pos = [yo[0] - 6, await alto(yo[0] - 6, yo[2] - 4), yo[2] - 4];
  dani.pos = [yo[0] - 9, await alto(yo[0] - 9, yo[2] - 5), yo[2] - 5];
  const t0 = Date.now();
  late = setInterval(() => { for (const c of [beto, caro, dani]) if (!c.quieto) c.manda({ t: 'state', c: Date.now() - t0, p: c.pos, r: 0, s: 'ground', a: false, h: ['pico'], b: false, rl: 0, i: 0, k: 0 }); }, 70);
  let n = 0;
  const tirar = async (a, blanco, pos) => {
    const listo = () => a.msgs.some((m) => m.t === 'death' && m.id === blanco);
    const slot = a.msgs.filter((m) => m.t === 'inv').at(-1).slots.findIndex((s) => s?.w === 'rifle');
    a.manda({ t: 'sel', slot }); await espera(450);
    for (let k = 0; k < 56 && !listo(); k++) {
      a.manda({ t: 'shoot', n: ++n, slot, from: a.pos.map((v, i) => v + (i === 1 ? 1.4 : 0)), to: pos(), hits: [{ pid: blanco, n: 1, nh: 0 }] }); await espera(190);
      if (k % 28 === 27) { a.manda({ t: 'reload', slot }); await espera(2600); }
    }
    return listo();
  };
  const miLugar = await ev(() => window.__game.me.pos.toArray());
  ok(await tirar(caro, id, () => miLugar), 'me eliminan');
  ok(await hasta(() => !document.getElementById('volver').classList.contains('hidden') && Number(document.querySelector('#volver b').textContent) > 10), 'aparece la cuenta para volver');
  ok(await ev(() => document.querySelector('#volver small').textContent.includes('Beto')), 'y dice de quién depende');
  await espera(1500); await foto('eliminado');
  ok(await hasta((b) => window.__game.me.spectate === b, beto.id), 'mientras tanto miro a mi compañero');
  await hasta(() => document.getElementById('eliminado').classList.contains('hidden')); await foto('esperando');
  ok(await hasta(() => window.__game.me.state === 'falling' || window.__game.me.state === 'glider', null, 40000), 'vuelvo cayendo del cielo');
  const v = await ev((b) => { const g = window.__game, o = g.others.get(b).mesh.position; return { y: g.me.pos.y - o.y, d: Math.hypot(g.me.pos.x - o.x, g.me.pos.z - o.z), hp: g.me.hp, malla: g.me.mesh.visible, muerto: document.getElementById('hud').classList.contains('muerto'), cartel: document.getElementById('volver').classList.contains('hidden') }; }, beto.id);
  ok(v.y > 25 && v.d < 60 && v.hp === 100 && v.malla && !v.muerto && v.cartel, `arriba de mi compañero, con vida y la pantalla de jugar (${JSON.stringify(v)})`);
  await foto('volviendo');
  await ev(() => { const g = window.__game; for (let i = 0; i < 60 * 40 && g.me.state !== 'ground'; i++) g.updateMe(1 / 60); });
  ok(await ev(() => window.__game.me.state === 'ground'), 'llego al piso');
  await espera(800);
  ok(await ev(() => { const g = window.__game; g.selectSlot(0); return !!g.me.slots[0] && g.me.hp === 100; }), 'con un arma y sin daño');
  // hacia los cuatro lados: puede haber caído al lado de una pared
  const mv = await ev(() => { const g = window.__game; let mejor = 0; for (let l = 0; l < 4; l++) { const a = g.me.pos.clone(); g.pulsar('KeyW'); for (let i = 0; i < 60; i++) g.updateMe(1 / 60); g.liberar('KeyW'); mejor = Math.max(mejor, a.distanceTo(g.me.pos)); g.me.yaw += Math.PI / 2; } return mejor; });
  ok(mv > 3, `y me muevo (${mv.toFixed(1)} m)`);
  // el compañero cae y vuelve
  ok(await tirar(dani, beto.id, () => beto.pos), 'eliminan a mi compañero');
  beto.quieto = true;
  ok(await hasta(() => /Vuelve en \d+/.test(document.querySelector('#equipo .vuelve em')?.textContent || '')), 'su cuenta se ve en la lista del equipo');
  await foto('companero-espera');
  ok(await hasta((b) => window.__game.others.get(b).info.alive && window.__game.others.get(b).state === 'falling', beto.id, 40000), 'y vuelve cayendo');
  ok(!G.errores.length, `sin errores en la página ${G.errores.slice(0, 3).join(' | ')}`);
} finally { clearInterval(late); await G.cerrar(); }
console.log(fallas ? `\n${fallas} cosas MAL` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
