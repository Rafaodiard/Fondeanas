// Dos partidas seguidas en la misma sala: la isla no se rearma al salir el bus, y en la segunda está sin tocar.
// Uso: node tools/red/otra_partida.mjs  → tiene que terminar con "todo OK". ~60 s.
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const G = await partida({ env: { SF_JUGADORES_MAPA: '30' } });
const { page, rivales: [b] } = G;
try {
  const r = await page.evaluate(() => {
    const g = window.__game, w = g.world; window.PRIMERA = w;
    w.destroyResource('tree', 5); w.romperPieza(w.piezas.findIndex((p) => !p.fija)); // algo roto en la primera
    return { usado: w.usado, arboles: w.trees.length };
  });
  ok(r.usado, `la primera se juega en la isla que ya estaba armada (${r.arboles} árboles)`);
  await espera(500);
  b.manda({ t: 'state', p: [G.lugar.x + 9, G.lugar.y, G.lugar.z], r: 0, s: 'ground' }); await espera(300);
  b.manda({ t: 'fall', dmg: 100 });
  ok(await G.llega(b, (m) => m.t === 'matchEnd'), 'termina la primera partida');
  ok(await page.waitForFunction(() => window.__game.room.phase === 'lobby' && window.__game.world !== window.PRIMERA, null, { timeout: 40000 }).then(() => true, () => false), 'en la sala se arma una isla nueva');
  await page.evaluate(() => { window.SEGUNDA = window.__game.world; document.getElementById('btnStart').click(); });
  await page.waitForFunction(() => window.__game.room.phase !== 'lobby' && window.__game.me.state === 'bus', null, { timeout: 30000 });
  await espera(1500);
  const s = await page.evaluate(() => { const g = window.__game, w = g.world; return { misma: w === window.SEGUNDA, arbol: w.trees[5].alive !== false, rotas: w.piezas.filter((p) => p.rota).length, hp: g.me.hp, items: g.items.size, cofres: w.chestMeshes.length }; });
  ok(s.misma && s.arbol && !s.rotas && s.hp === 100 && s.items > 20, `la segunda usa esa, sin nada roto y con su loot (${JSON.stringify(s)})`);
  ok(!G.errores.length, `sin errores en la página ${G.errores.join(' | ')}`);
} catch (e) { console.error(e); fallas++; }
await G.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
