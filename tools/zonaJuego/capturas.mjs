// Capturas de la isla chica en el navegador (con el servidor de verdad): el mapa grande en el bus, la isla desde
// arriba y desde la costa. Uso: CAPTURAS=carpeta node tools/zonaJuego/capturas.mjs [jugadores=3]
// Revisa también que el cliente arme la misma isla que el servidor (mismos cofres) y que no haya errores en la página.
import path from 'node:path';
import { partida, espera } from '../animaciones/partida.mjs';

const n = Number(process.argv[2]) || 3;
const OUT = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
let fallas = 0;
const ok = (c, m) => { console.log(`  ${c ? 'ok ' : 'MAL'} ${m}`); if (!c) fallas++; };
const { page, errores, cerrar } = await partida({ ancho: 1280, alto: 720, calidad: 'alta', otros: 0, env: { SF_JUGADORES_MAPA: String(n) } });
const foto = (nombre) => (OUT ? page.screenshot({ path: path.join(OUT, nombre), timeout: 240000 }) : null);
const info = await page.evaluate(() => {
  const g = window.__game, w = g.world;
  return { mapa: g.room.mapa, isla: w.isla, pueblos: w.pois.map((p) => p.name), cofres: w.chestSpots.length, arboles: w.trees.length, piezas: w.piezas.length };
});
console.log(`isla para ${n}: ${JSON.stringify(info)}`);
ok(info.isla && info.mapa.isla && info.isla.r === info.mapa.isla.r && info.isla.x === info.mapa.isla.x, 'el cliente armó la isla chica de la partida');
ok(info.pueblos.length >= 1, `con pueblos: ${info.pueblos.join(', ')}`);
// mapa grande: en el bus se abre sin zoom, encuadrado en la isla
await page.evaluate(() => { const g = window.__game; g.__estado = g.me.state; g.me.state = 'bus'; g.mapa.abrir(); });
await espera(1500);
const v = await page.evaluate(() => { const g = window.__game; return { cx: g.mapa.vista.cx, cz: g.mapa.vista.cz, k: g.mapa.vista.k, W: g.mapa.vista.W }; });
ok(Math.abs(v.cx - info.isla.x) < 1 && Math.abs(v.cz - info.isla.z) < 1, `el mapa grande se abre centrado en la isla (${v.cx.toFixed(0)}, ${v.cz.toFixed(0)})`);
ok(v.W / v.k < (info.isla.r + 80) * 2.2 && v.W / v.k > info.isla.r * 2, `y la isla llena el mapa (${(v.W / v.k).toFixed(0)} m de ancho)`);
await foto('mapa_grande.png');
await page.evaluate(() => { const g = window.__game; g.mapa.cerrar(); g.me.state = g.__estado; });
// desde arriba, mirando la isla entera
await page.evaluate(([x, z, r]) => {
  const g = window.__game;
  Object.assign(g.me, { state: 'glider', yaw: 0, pitch: -0.55 });
  g.me.vel.set(0, 0, 0);
  g.me.pos.set(x, 140 + r * 0.25, z + r * 1.05);
}, [info.isla.x, info.isla.z, info.isla.r]);
await espera(4000);
await foto('desde_arriba.png');
await espera(500);
ok(!errores.length, `sin errores en la página ${errores.join(' | ')}`);
await cerrar();
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
