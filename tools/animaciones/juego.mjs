// Animaciones en el juego de verdad: lo que un jugador manda por red (mirada, en el aire, hacia dónde camina) se ve en
// el cuerpo que ven los demás. Uso: node tools/animaciones/juego.mjs (CAPTURAS=carpeta guarda imágenes). ~1 min.
import path from 'node:path';
import fs from 'node:fs';
import { partida, espera } from './partida.mjs';
import { RARITIES, CONSUMABLES, WEAPONS } from '../../public/js/items.js';
// como lo manda el juego: cada arma con el color de una rareza y cada consumible con el suyo (estados.js no conoce otros)
const enMano = ([q]) => (WEAPONS[q] ? [q, RARITIES[2].color] : CONSUMABLES[q] ? [q, CONSUMABLES[q].color] : [q]);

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
    b.manda({ t: 'state', c: Math.round(performance.now()), p: [+(lugar.x + x).toFixed(2), +(lugar.y + (est.y || 0)).toFixed(2), +(lugar.z - 6).toFixed(2)], r: Math.PI, s: 'ground', a: est.a, h: enMano(est.h || ['rifle']), i: est.i, k: est.k });
  }, 66);
  const leer = () => page.evaluate((id) => { const o = window.__game.others.get(id), u = o?.mesh.userData; return o && { vis: o.vis, cad: u.vida.cad, pasos: Math.max(...['TroteDer', 'CorrerDer', 'TroteIzq', 'CorrerIzq'].map((n) => u.acts[n].wp)), pitch: o.pitch, k: o.k, salto: u.acts.Salto.wp + u.acts.SaltoIzq.wp, vx: o.vx, vz: o.vz }; }, b.id);
  await page.waitForFunction((id) => { const o = window.__game.others.get(id); return Math.abs(o?.vx || 0) > 1 && Math.abs(o.vz) < 0.5; }, b.id, { timeout: 60000 }).catch(() => {});
  await espera(1500);
  let r = await leer();
  // va y viene: justo al dar la vuelta la cadera pasa por el medio, así que se miran varios momentos
  for (let i = 0; i < 12 && !(Math.abs(r?.cad) > 0.45 && r.pasos > 0.4 && Math.abs(r.vx) > Math.abs(r.vz)); i++) { await espera(250); r = await leer(); }
  ok(r?.vis && Math.abs(r.vx) > Math.abs(r.vz), `se ve al rival caminando de costado (${JSON.stringify(r)})`);
  ok(Math.abs(r.cad) > 0.45 && r.pasos > 0.4, `las piernas van para el costado (cadera a ${(r.cad * 57.3).toFixed(0)}°, clip de costado ${r.pasos.toFixed(2)})`);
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
      if (!m.visible) { res(0); return; }                   // tapado por algo: no se dibuja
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
  await page.waitForFunction((id) => ((a) => a.Salto.wp + a.SaltoIzq.wp)(window.__game.others.get(id).mesh.userData.acts) > 0.8, b.id, { timeout: 30000 }).catch(() => {});
  r = await leer();
  ok(r.k === 8 && r.salto > 0.8, 'en el punto más alto del salto sigue en pose de salto');
  est = { v: 0, i: 0, k: 0, a: false };
  await page.waitForFunction((id) => ((a) => a.Salto.wp + a.SaltoIzq.wp)(window.__game.others.get(id).mesh.userData.acts) < 0.1, b.id, { timeout: 30000 }).catch(() => {});
  r = await leer();
  ok(r.salto < 0.1, 'y al pisar vuelve');
  // jugador propio: correr en diagonal hacia atrás
  await page.keyboard.down('KeyS'); await page.keyboard.down('KeyA');
  await page.waitForFunction(() => Math.hypot(window.__game.me.vel.x, window.__game.me.vel.z) > 4, null, { timeout: 30000 }).catch(() => {});
  await espera(1500);
  const yo = await page.evaluate(() => { const u = window.__game.me.mesh.userData; return { cad: u.vida.cad, atras: u.vida.atras, pasos: ['Trote', 'Correr'].reduce((s, n) => s + u.acts[n + 'Atras'].wp + u.acts[n + 'AtrasIzq'].wp, 0), vel: window.__game.me.vel.toArray() }; });
  ok(yo.atras && yo.pasos > 0.8 && Math.abs(yo.cad) > 0.2, `yo, atrás y a la izquierda: camina para atrás con la cadera a ${(yo.cad * 57.3).toFixed(0)}° (${JSON.stringify(yo)})`);
  await foto('atras');
  await page.keyboard.up('KeyS'); await page.keyboard.up('KeyA');
  // de vuelta al lado del rival: lejos y tapado, calidad.js no lo mueve
  await page.evaluate((l) => { const m = window.__game.me; m.pos.set(l.x, l.y, l.z); m.vel.set(0, 0, 0); }, lugar);
  // lo que hace el rival, en bits: cada uno tiene su clip y lo que lleva en la mano
  const clip = (n) => page.evaluate(([id, n]) => { const u = window.__game.others.get(id).mesh.userData; return { peso: Math.max(...n.map((c) => Math.max(u.acts[c]?.wp || 0, u.acts[c]?.wt || 0))), mano: u.heldKind }; }, [b.id, n]);
  const ver = async (que, e, clips, mano) => {
    est = { v: 0, i: 0, a: false, ...e };
    await page.waitForFunction(([id, n]) => { const u = window.__game.others.get(id).mesh.userData; return n.some((c) => Math.max(u.acts[c]?.wp || 0, u.acts[c]?.wt || 0) > 0.7); }, [b.id, clips], { timeout: 30000 }).catch(() => {});
    const q = await clip(clips);
    ok(q.peso > 0.7 && q.mano === mano, `${que} (${clips[0]} ${q.peso.toFixed(2)}, en la mano: ${q.mano})`);
    await foto(que.replaceAll(' ', '_'));
  };
  await ver('construye con el plano', { h: [null], k: 0 }, ['PlanoSostener'], 'plano');
  await ver('edita una pieza', { h: [null], k: 2 }, ['PlanoEditar'], 'plano');
  await ver('toma escudo', { h: ['bidon'], k: 1 }, ['BeberBidon'], 'item');
  await ver('se venda', { h: ['venda', '#ffffff'], k: 1 }, ['Vendar'], 'item');
  await ver('abre un cofre', { h: ['pico'], k: 4 }, ['AbrirCofre'], 'pico');
  await ver('agachado', { h: ['pico'], k: 32 }, ['Agachado'], 'pico');
  await ver('nada', { h: ['pico'], k: 16 }, ['NadarQuieto', 'Nadar'], 'pico');
  await page.evaluate((id) => { window.__game.others.get(id).caido = true; }, b.id); // llega con la sala (equipos)
  await ver('derribado', { h: ['pico'], k: 0 }, ['Derribado', 'DerribadoGatear'], 'pico');
  await page.evaluate((id) => { window.__game.others.get(id).caido = false; }, b.id);
  est = { v: 0, i: 0, k: 0, a: false };
  await page.waitForFunction((id) => window.__game.others.get(id).mesh.userData.acts.Derribado.wp < 0.05, b.id, { timeout: 30000 }).catch(() => {});
  // eliminado (el mensaje se arma acá): cae, llega el dron, se deshace y no queda nada
  const eliminar = (id, by) => page.evaluate(([id, by]) => {
    const g = window.__game, de = (p, vivo) => ({ ...p, alive: vivo });
    g.ws.onmessage({ data: JSON.stringify({ t: 'death', id, by, cause: 'rifle', puesto: 2, total: 2, danio: 50, seg: 60, dist: 6, players: g.room.players.map((p) => de(p, p.id !== id)) }) });
  }, [id, by]);
  const yoId = await page.evaluate((id) => window.__game.room.players.find((p) => p.id !== id).id, b.id);
  const vaPor = (t) => page.waitForFunction((t) => { const e = window.__game.eliminaciones.lista[0]; return !e || e.t >= t; }, t, { timeout: 60000 });
  await eliminar(b.id, yoId);
  await vaPor(0.5);
  let el = await page.evaluate((id) => { const g = window.__game, o = g.others.get(id), u = o.mesh.userData; return { ve: o.mesh.visible, vis: o.vis, w: Math.max(u.acts.Eliminado.wp, u.acts.EliminadoAtras.wp), dron: !!g.eliminaciones.lista[0]?.dron.d.parent, cartel: o.tag.visible }; }, b.id);
  ok(el.ve && !el.vis && el.w > 0.7 && el.dron && !el.cartel, `el eliminado cae y llega el dron (${JSON.stringify(el)})`);
  await foto('dron');
  await vaPor(1.15);
  await foto('deshecho');
  el = await page.evaluate((id) => { let n = 0; window.__game.others.get(id).mesh.traverse((o) => { if (o.isMesh && o.material.userData.sf === undefined && o.material.customProgramCacheKey().startsWith('sf-skin')) n++; }); return n; }, b.id);
  ok(el > 0, `se deshace en puntitos con material propio (${el} mallas)`);
  await vaPor(9);
  el = await page.evaluate((id) => { const g = window.__game, o = g.others.get(id); let n = 0; o.mesh.traverse((q) => { if (q.isMesh && q.material.userData.sf) n++; }); return { ve: o.mesh.visible, quedan: g.eliminaciones.lista.length, sf: n, elim: o.mesh.userData.elim }; }, b.id);
  ok(!el.ve && !el.quedan && el.sf > 0 && !el.elim, `al irse el dron no queda nada y vuelven los materiales de todos (${JSON.stringify(el)})`);
  // ganar: festeja y la cámara se pone adelante
  await page.evaluate((id) => { const g = window.__game; g.ws.onmessage({ data: JSON.stringify({ t: 'matchEnd', winner: id, tabla: [], vuelveMs: 9000, players: g.room.players }) }); }, yoId);
  await page.waitForFunction(() => { const u = window.__game.me.mesh.userData; return Math.max(u.acts.Victoria.wp, u.acts.VictoriaPico.wp) > 0.8 && Math.abs(window.__game.me.giroFin) < 0.05; }, null, { timeout: 60000 }).catch(() => {});
  el = await page.evaluate(() => { const g = window.__game, u = g.me.mesh.userData; return { w: Math.max(u.acts.Victoria.wp, u.acts.VictoriaPico.wp), falta: +g.me.giroFin.toFixed(2), estado: g.me.state }; });
  ok(el.w > 0.8 && Math.abs(el.falta) < 0.1 && el.estado === 'ended', `el que gana festeja mirando a la cámara (${JSON.stringify(el)})`);
  await foto('victoria');
  clearInterval(tic);
  ok(!P.errores.length, `sin errores en la página ${P.errores.join(' | ')}`);
} catch (e) { console.error(e); fallas++; }
await P.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
