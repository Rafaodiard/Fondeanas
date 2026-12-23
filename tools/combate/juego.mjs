// Cómo se sienten las armas (punteria.js, proyectiles.js y el disparo de main.js), en Node y en el juego de verdad.
// Uso: node tools/combate/juego.mjs (CAPTURAS=carpeta guarda imágenes). ~1 min. Tiene que terminar con "todo OK".
import path from 'node:path';
import fs from 'node:fs';
import * as THREE from 'three';
import { WEAPONS, tirosPorSegundo } from '../../public/js/items.js';
import { crearPunteria, PATRON } from '../../public/js/punteria.js';
import { partida, espera } from '../animaciones/partida.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const CAP = process.env.CAPTURAS && path.resolve(process.env.CAPTURAS);
if (CAP) fs.mkdirSync(CAP, { recursive: true });

console.log('Puntería');
{
  const nuevo = () => { const me = { vel: new THREE.Vector3(), pitch: 0, yaw: 0, aiming: true, onGround: true }; return { me, P: crearPunteria({ me }) }; };
  // gatillo apretado 6 s a distintos FPS: salen los mismos tiros
  const tiros = (fps, w) => { const { P } = nuevo(); let n = 0; for (let t = 0; t < 6; t += 1 / fps) { P.update(1 / fps, t + 10); if (P.enRafaga(w)) { while (P.tocaRafaga(w, t + 10)) { P.tiro(w, t + 10, true); n++; } } else if (P.puede(w, t + 10)) { P.tiro(w, t + 10); n++; } } return n; };
  for (const w of ['subfusil', 'rifle', 'rafaga']) {
    const n = [30, 60, 144].map((f) => tiros(f, w)), bien = 6 * tirosPorSegundo(WEAPONS[w]);
    ok(n.every((x) => Math.abs(x - bien) <= 3), `${w}: ${n} tiros en 6 s a 30, 60 y 144 FPS (${bien.toFixed(0)})`);
  }
  const { me, P } = nuevo(), R = WEAPONS.rifle, d = new THREE.Vector3(0, 0, -1), o = new THREE.Vector3();
  ok(P.direccion(R, d, 0, o).angleTo(d) < 1e-6, 'el primer tiro apuntando quieto va justo a la mira');
  for (let i = 0; i < 8; i++) P.tiro('rifle', i * 0.18);
  const f = P.dispersion(R), sube = me.pitch;
  ok(f > 0.008, `en ráfaga se abre (${(f * 57.3).toFixed(2)}°)`);
  for (let t = 1.4; t < 3; t += 1 / 60) P.update(1 / 60, t);
  ok(P.dispersion(R) === 0, 'y al parar se vuelve a cerrar');
  ok(sube > 0.04 && me.pitch < sube * 0.55 && me.pitch > sube * 0.2, `la patada sube ${(sube * 57.3).toFixed(1)}° y vuelve sola casi toda (queda ${(me.pitch * 57.3).toFixed(1)}°)`);
  // si se corrige con el mouse, no baja de más
  const b = nuevo(); for (let i = 0; i < 8; i++) b.P.tiro('rifle', i * 0.18);
  const antes = b.me.pitch; b.P.mouse(-antes); b.me.pitch -= antes;
  for (let t = 1.4; t < 3; t += 1 / 60) b.P.update(1 / 60, t);
  ok(Math.abs(b.me.pitch) < 0.002, 'lo que se corrige con el mouse no vuelve dos veces');
  me.aiming = false; const quieto = P.dispersion(R); me.vel.x = 6; const camina = P.dispersion(R); me.onGround = false; const salta = P.dispersion(R);
  ok(quieto < camina && camina < salta, 'caminar abre la mira y saltar más');
  ok(PATRON.length === WEAPONS.escopeta.pellets, 'hay un lugar por perdigón');
  {
    // un toque del gatillo con el rifle de ráfaga son tres tiros y nada más
    const { P } = nuevo(); let n = 0; P.tiro('rafaga', performance.now() / 1000);
    const t0 = performance.now() / 1000; for (let t = 0; t < 0.5; t += 1 / 60) while (P.tocaRafaga('rafaga', t0 + t)) { P.tiro('rafaga', t0 + t, true); n++; }
    ok(n === 2 && !P.enRafaga('rafaga'), `ráfaga: ${n + 1} tiros por toque`);
    P.tiro('rafaga', t0 + 1); P.sacar('rifle', t0 + 1); ok(!P.enRafaga('rafaga'), 'cambiar de arma corta la ráfaga');
  }
  P.sacar('rifle', 100); ok(!P.puede('rifle', 100.2) && P.puede('rifle', 100 + R.saca), 'sacar el arma demora');
  P.clic(5); ok(P.hayClic(5.1) && !P.hayClic(5.3), 'un clic un poco antes de tiempo no se pierde');
}

console.log('En el juego');
const G = await partida({ env: { SF_ARMAS: '2' }, otros: 2, ...(CAP ? { ancho: 1280, alto: 720, calidad: 'media' } : {}) });
const { page, rivales: [b], lugar } = G;
const foto = async (n) => { if (CAP) await page.screenshot({ path: path.join(CAP, `${n}.jpg`), type: 'jpeg', quality: 88, timeout: 240000 }); };
try {
  const LEJOS = 14;
  // un lugar a la vista: se prueba para todos lados hasta encontrar una línea sin nada en el medio
  const [rx, ry, rz, yaw] = await page.evaluate(([l, D]) => {
    const g = window.__game, V = g.camera.position.clone().constructor;
    for (let i = 0; i < 48; i++) {
      const a = i * Math.PI / 24, x = l.x - Math.sin(a) * D, z = l.z - Math.cos(a) * D, y = g.world.groundHeight(x, z, 400);
      if (Math.abs(y - l.y) > 3) continue;
      const libre = [0.4, 1.5, 3].every((h) => { const o = new V(l.x, l.y + Math.max(1.4, h), l.z), d = new V(x, y + Math.min(h, 1.6), z).sub(o); return g.castRay(o, d.clone().normalize(), d.length(), 0).dist > d.length() - 0.3; });
      if (libre) { g.me.yaw = a; return [x, y, z, a]; }
    }
    return [l.x, l.y, l.z - D, 0];
  }, [lugar, LEJOS]);
  const rival = { t: 'state', p: [+rx.toFixed(2), +ry.toFixed(2), +rz.toFixed(2)], r: yaw + Math.PI, s: 'ground' };
  const tic = setInterval(() => b.manda(rival), 100);
  await page.waitForFunction((id) => window.__game.others.get(id)?.vis, b.id, { timeout: 60000 });
  await espera(1500);
  // tira con un arma apuntando al pecho del rival y espera lo que haga falta. La cámara se acomoda sola en un par de cuadros.
  const tira = async (w) => {
    b.msgs.length = 0;
    await page.evaluate((w) => { const g = window.__game; g.selectSlot(g.me.slots.findIndex((s) => s?.w === w)); }, w);
    await espera(WEAPONS[w].saca * 1000 + 1200);
    await page.evaluate(([w, id]) => {
      const g = window.__game, p = g.others.get(id).mesh.position;
      g.me.aiming = true;
      // corrige la mira hasta que el centro de la pantalla cae en el pecho
      const c = g.camera.getWorldDirection(g.camera.position.clone()), v = p.clone().setY(p.y + 1.1).sub(g.camera.position).normalize();
      g.camera.lookAt(g.camera.position.clone().add(v)); g.camera.updateMatrixWorld(true);
      const it = g.me.slots[g.me.sel];
      g.tryShoot(it, { ...window.__armas[w] });
    }, [w, b.id]);
  };
  await page.evaluate(async () => { window.__armas = (await import('/js/items.js')).WEAPONS; });
  const vida = (m) => m.hp + m.shield;
  await tira('rifle');
  let m = await G.llega(b, (x) => x.t === 'inv' && vida(x) < 100, 15000);
  ok(m && vida(m) < 75, `rifle: el rival queda con ${m && vida(m)}`);
  const v0 = m ? vida(m) : 100;
  await tira('lanzacohetes'); await foto('cohete');
  ok(await G.llega(b, (x) => x.t === 'shot' && x.v), 'cohete: los demás reciben por dónde va');
  ok(await G.llega(b, (x) => x.t === 'boom', 30000), 'cohete: llega y explota');
  m = await G.llega(b, (x) => x.t === 'inv' && vida(x) < v0 || x.t === 'death', 5000);
  ok(m, `cohete: lastima (${m?.t === 'inv' ? vida(m) : 'eliminado'})`);
  // recarga de a un cartucho
  const e = await page.evaluate(() => { const g = window.__game, i = g.me.slots.findIndex((s) => s?.w === 'escopeta'); g.selectSlot(i); return i; });
  await espera(1500);
  for (let k = 0; k < 2; k++) { await page.evaluate((e) => window.__game.tryShoot(window.__game.me.slots[e], window.__armas.escopeta), e); await espera(1500); }
  const mag = () => page.evaluate((e) => window.__game.me.slots[e].mag, e);
  const m0 = await mag();
  await page.evaluate(() => { const g = window.__game; g.pulsar('KeyR'); g.liberar('KeyR'); });
  const vistos = new Set(); for (let i = 0; i < 30; i++) { vistos.add(await mag()); await espera(100); }
  ok(m0 === 3 && [3, 4, 5].every((x) => vistos.has(x)), `escopeta: carga de a un cartucho (${[...vistos]})`);
  ok(!G.errores.length, `sin errores en la página ${G.errores.join(' | ')}`);
  clearInterval(tic);
} catch (e) { console.error(e); fallas++; }
await G.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
