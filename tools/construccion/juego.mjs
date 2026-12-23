// Construir en el juego de verdad: la pieza aparece al instante, el servidor la confirma o la saca, y un clic corto vale.
// Uso: node tools/construccion/juego.mjs (CAPTURAS=carpeta guarda una imagen). ~40 s. Tiene que terminar con "todo OK".
import path from 'node:path';
import fs from 'node:fs';
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const CAP = process.env.CAPTURAS && path.resolve(process.env.CAPTURAS);
if (CAP) fs.mkdirSync(CAP, { recursive: true });
const G = await partida({ env: { SF_MATS: '30', SF_JUGADORES_MAPA: '30' }, ...(CAP ? { ancho: 1280, alto: 720, calidad: 'media' } : {}) });
const { page, rivales: [b] } = G;
try {
  // un lugar abierto, y esperar a que el servidor sepa dónde estoy
  await page.evaluate(() => {
    const g = window.__game, w = g.world;
    for (let x = -400; x < 400; x += 8) for (let z = -400; z < 400; z += 8) {
      const h = [[0, 0], [8, 0], [0, 8], [-8, 0], [0, -8], [0, -12]].map(([a, c]) => w.terrainHeight(x + a, z + c));
      if (Math.min(...h) < 2 || Math.max(...h) - Math.min(...h) > 0.6) continue;
      let libre = true; w.sol.near(x, z, 14, () => { libre = false; });
      if (!libre || w.circles.some((c) => Math.hypot(c.x - x, c.z - z) < 14)) continue;
      g.me.pos.set(x + 2, w.groundHeight(x + 2, z + 2), z + 2); g.me.yaw = 0; g.me.pitch = 0; return;
    }
  });
  await espera(2500);
  await page.waitForFunction(() => window.__game.me.mats.madera === 30, null, { timeout: 10000 });
  // un clic más corto que un cuadro (apretar y soltar sin que pase ninguno)
  const pone = (tipo) => page.evaluate((tipo) => {
    const g = window.__game, m0 = g.me.mats.madera, n0 = g.world.structs.size;
    g.setBuild(tipo); g.cons.update(0.016, false);
    g.pulsar('Mouse0'); g.liberar('Mouse0');
    g.cons.update(0.016, false);
    return { puestas: g.world.structs.size - n0, gasto: m0 - g.me.mats.madera, y: g.me.pos.y };
  }, tipo);
  let r = await pone('pared');
  ok(r.puestas === 1 && r.gasto === 10, `la pared aparece en el mismo cuadro con un clic corto (${JSON.stringify(r)})`);
  ok(await G.llega(b, (m) => m.t === 'structAdd'), 'y el servidor se la manda a los demás');
  await espera(700);
  const y0 = r.y; r = await pone('rampa');
  ok(r.puestas === 1 && r.y > y0 + 0.8, `la rampa va contra la pared y me sube (${(r.y - y0).toFixed(1)} m)`);
  await espera(1500);
  let e = await page.evaluate(() => ({ n: window.__game.world.structs.size, m: window.__game.me.mats.madera }));
  ok(e.n === 2 && e.m === 10, `confirmadas, quedan ${e.n} piezas y ${e.m} de madera`);
  if (CAP) await page.screenshot({ path: path.join(CAP, 'rampa_pared.jpg'), type: 'jpeg', quality: 88, timeout: 240000 });
  // el servidor dice que no (acá creo que tengo material y no tengo): la pieza se va y la cuenta vuelve
  // (se inventa la madera justo antes del clic: el inventario que manda el servidor por el piso la vuelve a corregir)
  await pone('piso'); await espera(1500);
  await page.evaluate(() => { Object.assign(window.__game.me.mats, { madera: 100, piedra: 0, metal: 0 }); window.__game.me.mat = 'madera'; });
  r = await pone('techo');
  ok(r.puestas === 1, 'con materiales de mentira la pieza se ve un momento');
  await page.waitForFunction(() => window.__game.world.structs.size === 3, null, { timeout: 8000 }).catch(() => {});
  e = await page.evaluate(() => window.__game.world.structs.size);
  ok(e === 3, `una pieza que el servidor no acepta se saca (quedan ${e})`);
  // ediciones seguidas: una respuesta vieja no pisa la última
  e = await page.evaluate(() => {
    const g = window.__game, s = [...g.world.structs.values()].find((q) => q.type === 'pared');
    s.ediciones = 2; g.world.editStruct(s.key, 18); g.cons.alEditar({ key: s.key, e: 1, dir: s.dir }); const a = s.e;
    g.cons.alEditar({ key: s.key, e: 18, dir: s.dir }); return [a, s.e];
  });
  ok(e.join() === '18,18', `editar rápido no parpadea (${e})`);
  ok(!G.errores.length, `sin errores en la página ${G.errores.join(' | ')}`);
} catch (e) { console.error(e); fallas++; }
await G.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
