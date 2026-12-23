// Animaciones en el juego de verdad: lo que un jugador manda por red (mirada, en el aire, hacia dónde camina) se ve en
// el cuerpo que ven los demás. Uso: node tools/animaciones/juego.mjs (CAPTURAS=carpeta guarda imágenes). ~1 min.
import path from 'node:path';
import fs from 'node:fs';
import { partida, espera } from './partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : 'FALLA', m); if (!c) fallas++; };
const CAP = process.env.CAPTURAS && path.resolve(process.env.CAPTURAS);
if (CAP) fs.mkdirSync(CAP, { recursive: true });
const P = await partida(CAP ? { ancho: 1280, alto: 720, calidad: 'media' } : {});
const { page, rivales: [b], lugar } = P;
const foto = async (n) => { if (CAP) await page.screenshot({ path: path.join(CAP, `${n}.jpg`), type: 'jpeg', quality: 88, timeout: 240000 }); };
try {
  // el rival camina hacia su derecha mirando al jugador, ida y vuelta, con rifle y mirando para arriba
  let est = { v: 5, i: 60, k: 0, a: true }, t0 = Date.now(), x = 0;
  const tic = setInterval(() => {
    const dt = (Date.now() - t0) / 1000; t0 = Date.now();
    x += est.v * dt; if (Math.abs(x) > 3) x = -3 * Math.sign(x);
    b.manda({ t: 'state', p: [+(lugar.x + x).toFixed(2), +(lugar.y + (est.y || 0)).toFixed(2), +(lugar.z - 6).toFixed(2)], r: Math.PI, s: 'ground', a: est.a, h: ['rifle', '#4fa3ff'], i: est.i, k: est.k });
  }, 66);
  const leer = () => page.evaluate((id) => { const o = window.__game.others.get(id), u = o?.mesh.userData; return o && { vis: o.vis, cad: u.vida.cad, pitch: o.pitch, k: o.k, salto: u.acts.Salto.wp, vx: o.vx, vz: o.vz }; }, b.id);
  await page.waitForFunction((id) => Math.abs(window.__game.others.get(id)?.vx || 0) > 2, b.id, { timeout: 60000 }).catch(() => {});
  await espera(1500);
  let r = await leer();
  ok(r?.vis && Math.abs(r.vx) > Math.abs(r.vz), `se ve al rival caminando de costado (${JSON.stringify(r)})`);
  ok(Math.abs(r.cad) > 0.7, `las piernas van para el costado (cadera a ${(r.cad * 57.3).toFixed(0)}°)`);
  ok(Math.abs(r.pitch - 0.6) < 0.1, `se ve adónde mira (${r.pitch.toFixed(2)} rad)`);
  await foto('costado');
  // el cuerpo dibujado y sus huesos (de ahí cuelga el arma) tienen que ser del mismo cuadro, también con la calidad media,
  // que dibuja la sombra cuadro por medio
  await page.evaluate(() => window.__game.calidad().fijarAuto('media'));
  let lejos = 0;
  for (let i = 0; i < 6; i++) {
    lejos = Math.max(lejos, await page.evaluate((id) => new Promise((res) => requestAnimationFrame(() => {
      const m = window.__game.others.get(id).mesh;
      let d = 0;
      m.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const s = o.skeleton, k = s.bones.findIndex((h) => h.name === 'Head'), w = s.bones[k].matrixWorld;
        const usado = w.clone().fromArray(s.boneMatrices, k * 16).multiply(s.boneInverses[k].clone().invert());
        d = Math.max(d, Math.hypot(...[12, 13, 14].map((j) => usado.elements[j] - w.elements[j])));
      });
      res(d);
    })), b.id));
  }
  ok(lejos < 0.001, `el cuerpo no queda un cuadro atrás del arma (${lejos.toFixed(3)} m)`);
  await page.evaluate(() => window.__game.calidad().fijarAuto('minima'));
  est = { v: 0, i: -40, k: 8, a: false, y: 1 };
  await page.waitForFunction((id) => window.__game.others.get(id).mesh.userData.acts.Salto.wp > 0.8, b.id, { timeout: 30000 }).catch(() => {});
  r = await leer();
  ok(r.k === 8 && r.salto > 0.8, 'en el punto más alto del salto sigue en pose de salto');
  est = { v: 0, i: 0, k: 0, a: false };
  await page.waitForFunction((id) => window.__game.others.get(id).mesh.userData.acts.Salto.wp < 0.1, b.id, { timeout: 30000 }).catch(() => {});
  r = await leer();
  ok(r.salto < 0.1, 'y al pisar vuelve');
  // jugador propio: correr en diagonal hacia atrás
  await page.keyboard.down('KeyS'); await page.keyboard.down('KeyA');
  await page.waitForFunction(() => Math.hypot(window.__game.me.vel.x, window.__game.me.vel.z) > 4, null, { timeout: 30000 }).catch(() => {});
  await espera(1500);
  const yo = await page.evaluate(() => { const u = window.__game.me.mesh.userData; return { cad: u.vida.cad, atras: u.vida.atras, vel: window.__game.me.vel.toArray() }; });
  ok(yo.atras && Math.abs(yo.cad) > 0.4, `yo, atrás y a la izquierda: camina para atrás con la cadera a ${(yo.cad * 57.3).toFixed(0)}° (${JSON.stringify(yo)})`);
  await foto('atras');
  await page.keyboard.up('KeyS'); await page.keyboard.up('KeyA');
  clearInterval(tic);
  ok(!P.errores.length, `sin errores en la página ${P.errores.join(' | ')}`);
} catch (e) { console.error(e); fallas++; }
await P.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
