// Editar una pieza antes de ponerla, en el juego de verdad: F sobre la pieza transparente, marcar
// baldosas con el clic, soltar F, y la pieza sale ya con esa forma. La forma queda para las siguientes, mire para donde mire.
// Uso: node tools/construccion/forma.mjs (CAPTURAS=carpeta guarda imágenes). ~1 min. Tiene que terminar con "todo OK".
import path from 'node:path';
import fs from 'node:fs';
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const CAP = process.env.CAPTURAS && path.resolve(process.env.CAPTURAS);
if (CAP) fs.mkdirSync(CAP, { recursive: true });
const G = await partida({ env: { SF_MATS: '500', SF_JUGADORES_MAPA: '30' }, ...(CAP ? { ancho: 1280, alto: 720, calidad: 'media' } : {}) });
const { page, rivales: [b] } = G;
const cuadros = (n = 3) => page.evaluate((n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }), n);
const foto = (n) => CAP && page.screenshot({ path: path.join(CAP, `${n}.jpg`), type: 'jpeg', quality: 88, timeout: 240000 });
// los botones del mouse van directo: el primer clic de verdad se lo queda el navegador para capturar el mouse
const tecla = (k, abajo) => page.evaluate(([k, abajo]) => { window.__game[abajo ? 'pulsar' : 'liberar'](k); }, [k, abajo]);
const clic = async (k) => { await tecla(k, true); await cuadros(1); await tecla(k, false); await cuadros(); };
const mirar = async (yaw, pitch = 0) => { await page.evaluate(([y, p]) => Object.assign(window.__game.me, { yaw: y, pitch: p }), [yaw, pitch]); await cuadros(); };
const objetivo = () => page.evaluate(() => { const o = window.__game.cons.objetivo; return o && { key: o.key, i: o.i, j: o.j, y: o.y, dir: o.dir, e: o.e }; });
// apunta la mira a un punto del mundo (la cámara va atrás del hombro: se corrige en unos cuadros)
const apuntar = async (p) => {
  for (let k = 0; k < 4; k++) {
    await page.evaluate((p) => {
      const { camera, me } = window.__game, o = camera.getWorldPosition(camera.position.clone());
      const x = p[0] - o.x, y = p[1] - o.y, z = p[2] - o.z;
      me.yaw = Math.atan2(-x, -z); me.pitch = Math.atan2(y, Math.hypot(x, z));
    }, p);
    await cuadros(2);
  }
};
const puestas = () => page.evaluate(() => [...window.__game.world.structs.values()].map((s) => ({ key: s.key, type: s.type, e: s.e })));
try {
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
  await mirar(0);
  await page.keyboard.press('KeyZ'); await cuadros();
  const t = await objetivo();
  ok(t?.e === 0 && t.dir === 0, `pared transparente entera adelante (${JSON.stringify(t)})`);
  await page.keyboard.down('KeyF'); await cuadros();
  ok(await page.evaluate(() => window.__game.cons.editando), 'F sin una pieza propia en la mira edita la transparente');
  const L = 4 / 3, baldosa = (c, f) => [t.i * 4 + (c + 0.5) * L, t.y + (f + 0.5) * L, t.j * 4];
  await apuntar(baldosa(0, 0)); await tecla('Mouse0', true); await cuadros();
  await apuntar(baldosa(0, 1)); await foto('forma_marcando');
  await page.keyboard.up('KeyF'); await cuadros();
  ok(!(await puestas()).length, 'al soltar F, el clic con el que se marcó no la pone');
  await tecla('Mouse0', false); await mirar(0);
  let o = await objetivo();
  ok(o?.e === 0b001001, `la transparente queda con la puerta a la izquierda (${o?.e})`);
  await foto('forma_previa');
  b.msgs.length = 0;
  await clic('Mouse0');
  ok((await puestas()).some((s) => s.key === o.key && s.e === 0b001001), 'con un clic sale ya con la puerta');
  const add = await G.llega(b, (m) => m.t === 'structAdd');
  ok(add?.s.e === 0b001001, `y los demás la ven igual (${add?.s.e})`);
  // para el otro lado: la puerta sigue a la izquierda, que en la grilla del mundo es la otra columna
  await mirar(Math.PI); o = await objetivo();
  ok(o?.e === 0b100100, `mirando para el otro lado sigue a la izquierda (${o?.e})`);
  await clic('Mouse0'); await espera(1200); await foto('forma_puesta');
  ok((await puestas()).length === 2, 'el servidor aceptó las dos');
  // cada pieza tiene su forma; clic derecho editando la vuelve entera
  await page.keyboard.press('KeyX'); await cuadros();
  ok((await objetivo())?.e === 0, 'el piso sigue entero');
  await page.keyboard.press('KeyZ'); await mirar(-Math.PI / 2);
  ok((await objetivo())?.e === 0b001001, 'al volver a la pared, la forma sigue');
  // un toque corto deja la edición abierta (apretar y soltar en el mismo cuadro: con un cuadro lento en el medio contaría como mantenida)
  await page.evaluate(() => { window.__game.pulsar('KeyF'); window.__game.liberar('KeyF'); }); await cuadros();
  const editando = await page.evaluate(() => window.__game.cons.editando);
  await clic('Mouse2');
  o = await objetivo();
  ok(editando, 'un toque corto de F deja la edición abierta');
  ok(o?.e === 0, `clic derecho editando la vuelve entera (${o?.e})`);
  ok(!G.errores.length, `sin errores en la página ${G.errores.join(' | ')}`);
} catch (e) { console.error(e); fallas++; }
await G.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
