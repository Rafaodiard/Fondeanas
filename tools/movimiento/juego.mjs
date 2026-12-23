// Moverse en el juego de verdad: agacharse, deslizarse, sprint, saltar y trepar con las teclas, y que el servidor saque
// la vida de una caída. Uso: node tools/movimiento/juego.mjs (CAPTURAS=carpeta guarda imágenes). ~60 s. "todo OK" al final.
import path from 'node:path';
import fs from 'node:fs';
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const CAP = process.env.CAPTURAS && path.resolve(process.env.CAPTURAS);
if (CAP) fs.mkdirSync(CAP, { recursive: true });
const G = await partida({ env: { SF_JUGADORES_MAPA: '30', SF_MATS: '100' }, ...(CAP ? { ancho: 1280, alto: 720, calidad: 'media' } : {}) });
const { page, rivales: [b] } = G;
const foto = async (n) => { if (CAP) await page.screenshot({ path: path.join(CAP, n + '.jpg'), type: 'jpeg', quality: 88, timeout: 240000 }); };
try {
  await page.evaluate(() => {
    const g = window.__game, w = g.world;
    for (let x = -480; x < 480 && !window.LUGAR; x += 5) for (let z = -480; z < 480; z += 5) {
      const h = [[0, 0], [8, 0], [0, 8], [-8, 0], [0, -8], [0, -20], [0, -30]].map(([a, c]) => w.terrainHeight(x + a, z + c));
      if (Math.min(...h) < 2 || Math.max(...h) - Math.min(...h) > 1) continue;
      let libre = true; w.sol.near(x, z - 10, 20, () => { libre = false; });
      if (!libre || w.circles.some((c) => Math.hypot(c.x - x, c.z - z + 10) < 20)) continue;
      window.LUGAR = [x + 2, z + 2]; break;
    }
    // vuelve al lugar, quieto; anda(seg, teclas): aprieta las teclas y corre la física a 60 por segundo
    window.volver = () => { g.me.pos.set(LUGAR[0], w.groundHeight(...LUGAR), LUGAR[1]); g.me.vel.set(0, 0, 0); g.me.yaw = 0; g.me.pitch = 0; g.me.onGround = true; g.me.agachado = false; g.me.desliz = null; g.me.trepa = null; };
    window.pasos = (seg) => { for (let k = 0; k < seg * 60; k++) g.updateMe(1 / 60); };
    window.vel = () => Math.hypot(g.me.vel.x, g.me.vel.z);
    volver();
  });
  await espera(2000);
  let r = await page.evaluate(() => { const g = __game; volver(); g.pulsar('KeyW'); pasos(0.8); const v = vel(); g.pulsar('ShiftLeft'); pasos(0.8); const s = vel(), e = g.me.energia; g.pulsar('ControlLeft'); pasos(0.1); const d = !!g.me.desliz; g.liberar('ControlLeft'); g.liberar('ShiftLeft'); g.liberar('KeyW'); return { v, s, e, d }; });
  ok(Math.abs(r.v - 7) < 0.2 && r.s > 9 && r.e < 100 && r.d, `W corre (${r.v.toFixed(1)}), Shift va en sprint (${r.s.toFixed(1)}) y gasta energía, Ctrl se desliza`);
  r = await page.evaluate(() => { const g = __game; volver(); const l = [], C = () => { g.pulsar('ControlLeft'); pasos(0.05); g.liberar('ControlLeft'); pasos(0.05); l.push(g.me.agachado); }; C(); C(); C(); g.pulsar('Space'); pasos(0.1); g.liberar('Space'); l.push(g.me.agachado, g.me.onGround); return l; });
  ok(r.join() === 'true,false,true,false,false', `Ctrl quieto se agacha y se para; saltar levanta (${r})`);
  r = await page.evaluate(() => { const g = __game; g.fijarOpcion('agacharAlternar', false); volver(); g.pulsar('ControlLeft'); pasos(0.1); const a = g.me.agachado; g.liberar('ControlLeft'); pasos(0.1); const c = g.me.agachado; g.fijarOpcion('agacharAlternar', true); return [a, c]; });
  ok(r.join() === 'true,false', '"mantener apretado": se para al soltar');
  // trepar una pared baja: una pared de construcción hundida 1,7 m
  r = await page.evaluate(() => {
    const g = __game, w = g.world; volver();
    const i = Math.floor(LUGAR[0] / 4), j = Math.floor(LUGAR[1] / 4), y = Math.round(g.me.pos.y) - 2;
    w.addStruct({ key: 'prueba', type: 'pared', i, j, y, dir: 0, mat: 'madera', e: 0, hp: 100, max: 100 });
    g.pulsar('KeyW'); g.pulsar('Space'); let t = 0, alto = 0;
    for (let k = 0; k < 90; k++) { g.updateMe(1 / 60); if (g.me.trepa) t++; alto = Math.max(alto, g.me.pos.y); }
    g.liberar('KeyW'); g.liberar('Space');
    const o = { t, paso: g.me.pos.z < j * 4, alto: alto - y - 4 }; w.removeStruct('prueba'); return o;
  });
  ok(r.t > 5 && r.paso, `corriendo y saltando contra una pared baja la trepa y pasa (${JSON.stringify(r)})`);
  // caída de verdad: el servidor saca la vida
  await page.evaluate(() => { volver(); __game.me.pos.y += 17; __game.me.onGround = false; });
  const hp = await page.waitForFunction(() => __game.me.hp < 100 && __game.me.hp, null, { timeout: 60000 }).then((h) => h.jsonValue(), () => 100);
  ok(hp < 100 && hp > 40, `caer 17 m deja ${hp} de vida`);
  // un rival agachado frente a mí, para ver la pose y que los tiros vayan a donde está el cuerpo
  await page.evaluate(() => { volver(); });
  const p = await page.evaluate(() => [LUGAR[0] + 1.2, __game.world.groundHeight(LUGAR[0] + 1.2, LUGAR[1] - 5), LUGAR[1] - 5]);
  for (const [k, n] of [[0, 'parado'], [32, 'agachado']]) {
    for (let q = 0; q < 8; q++) { b.manda({ t: 'state', p, r: 0.8, s: 'ground', k, h: ['pico'] }); await espera(400); }
    r = await page.evaluate(() => {
      const g = __game, o = [...g.others.values()][0], V = g.me.pos.constructor, P = o.mesh.position, h = o.mesh.userData.B.head.matrixWorld.elements[13] - P.y;
      const tiro = (y) => g.castRay(new V(P.x, P.y + y, P.z + 4), new V(0, 0, -1), 20, 0);
      return { h, cabeza: tiro(h + 0.18), pecho: tiro(h * 0.7), arriba: tiro(h + 0.6).pid || null };
    });
    ok(r.cabeza.head && r.pecho.pid && !r.pecho.head && !r.arriba, `${n}: cabeza a ${r.h.toFixed(2)} m, los tiros van a lo que se ve`);
    await foto(n);
  }
  await page.evaluate(() => { const g = __game; const t = g.world.trees.filter((q) => q.alive !== false && !q.pine && q.y > 2)[40]; g.me.pos.set(t.x, g.world.groundHeight(t.x, t.z - 2.2), t.z - 2.2); g.me.yaw = 0; });
  await espera(CAP ? 9000 : 2500); await foto('arbol');
  ok(await page.evaluate(() => (({ mallas, punteados }) => mallas.some((im) => im.visible && punteados.includes(im.material)))(__game.world.bosque)), 'con un árbol al lado de la cámara no la tapa');
  ok(!G.errores.length, `sin errores en la página ${G.errores.join(' | ')}`);
} catch (e) { console.error(e); fallas++; }
await G.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
