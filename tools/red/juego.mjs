// La red en el juego de verdad: el rival se mueve parejo y, si se corta la conexión, se vuelve solo a la partida.
// Uso: node tools/red/juego.mjs  → tiene que terminar con "todo OK". ~60 s.
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const G = await partida({ env: { SF_JUGADORES_MAPA: '30', SF_MATS: '50' } });
const { page, rivales: [b], lugar } = G;
try {
  await espera(1500);
  // el rival camina a 2 m/s de costado, 6 m adelante, con el reloj corrido
  const x0 = lugar.x - 8; const t0 = performance.now(), z = lugar.z - 6;
  const tic = setInterval(() => { const t = performance.now() - t0; b.manda({ t: 'state', c: 9000 + t, p: [+(x0 + (t / 1000) * 2).toFixed(3), lugar.y, z], r: 1.57, s: 'ground', k: 0, h: ['pico'] }); }, 66);
  await page.waitForFunction((id) => window.__game.others.get(id)?.vis, b.id, { timeout: 60000 });
  await espera(2500);
  const r = await page.evaluate((id) => new Promise((res) => {
    const o = window.__game.others.get(id), l = [];
    const mira = () => { l.push([performance.now(), o.mesh.position.x]); if (l.length < 8) requestAnimationFrame(mira); else res({ l, speed: o.speed, retraso: o.pista.retraso, estado: o.state }); };
    requestAnimationFrame(mira);
  }), b.id);
  const v = (r.l.at(-1)[1] - r.l[0][1]) / ((r.l.at(-1)[0] - r.l[0][0]) / 1000);
  ok(Math.abs(v - 2) < 0.5 && Math.abs(r.speed - 2) < 0.7, `el rival va a 2 m/s y se ve a ${v.toFixed(2)} (piernas a ${r.speed.toFixed(2)}), ${r.retraso.toFixed(0)} ms atrás`);
  // corte: se cierra la conexión como cuando se cae la red
  await page.evaluate(() => { const g = window.__game; window.POS = g.me.pos.clone(); window.MALLA = g.world; g.ws.close(4000); });
  const se = await page.waitForFunction(() => window.__game.corte, null, { timeout: 20000, polling: 20 }).then(() => true, () => false);
  ok(se, 'se da cuenta del corte');
  // mientras no está, el rival construye una pared (el mundo tiene que ponerse al día)
  b.manda({ t: 'build', type: 'pared', i: Math.floor(x0 / 4), j: Math.floor(z / 4), y: Math.round(lugar.y), dir: 0, mat: 'madera', n: 1 });
  ok(await page.waitForFunction(() => !window.__game.corte && window.__game.ws?.readyState === 1, null, { timeout: 30000 }).then(() => true, () => false), 'y vuelve solo');
  await espera(1500);
  const f = await page.evaluate((id) => { const g = window.__game; return { vivo: g.me.state, hp: g.me.hp, dist: g.me.pos.distanceTo(window.POS), mats: g.me.mats.madera, mismo: g.world === window.MALLA, otros: g.others.has(id), cartel: document.body.innerText.includes('Volviendo a entrar') }; }, b.id);
  ok(f.vivo === 'ground' && f.hp > 0 && f.dist < 3 && f.mats === 50 && f.mismo && f.otros && !f.cartel, `sigue la misma partida donde estaba (${JSON.stringify(f)})`);
  const s1 = await G.llega(b, (m) => m.t === 'ausente' && !m.si, 3000);
  ok(!!s1, 'el rival se entera de que volvió');
  clearInterval(tic);
  ok(!G.errores.length, `sin errores en la página ${G.errores.join(' | ')}`);
} catch (e) { console.error(e); fallas++; }
await G.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
