// El movimiento de Gran Tropezón sin navegador ni red (menos de 1 s): hasta dónde salta, trepa, resbala y empuja.
//   node tools/obstaculos/movimiento.mjs   → tiene que terminar con "todo OK"
import { crearMundo, crearCorredor, mover, empujar, MOV, TREPA } from '../../public/juegos/obstaculos/js/fisica.js';
let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('FALLA', m); } };
const caja = (y, z, h, l, o = {}) => ({ f: 'caja', p: [0, y, z], d: [20, h, l], ...o });
const mundo = (...partes) => crearMundo({ cuerpos: [{ p: [0, 0, 0], partes }], vacio: -30 });
/** Corre hacia adelante; manda(j, t) dice qué aprieta. Devuelve el corredor, lo que pasó y su velocidad máxima. */
function correr(M, seg, manda, z = 3) {
  const j = crearCorredor(0, 0, z), ev = new Set(); let max = 0, hz = 0;
  for (let i = 1; i <= seg * 60; i++) { mover(M, j, { x: 0, z: -1, aprieta: true, ...manda(j, i / 60) }, i / 60, 1 / 60); for (const e of j.ev) ev.add(e); max = Math.max(max, Math.hypot(j.vx, j.vz)); if (!hz && j.z < -30) hz = i / 60; }
  return { j, ev, max, hz };
}
const muro = (h) => correr(mundo(caja(-0.5, 0, 1, 30), caja(h / 2 - 0.5, -20, h + 1, 20)), 2.5, (j) => ({ salta: j.z < -7.8 && j.y < 0.1 }));
for (const [h, sube, trepa] of [[1, true, false], [2.6, true, true], [4, false, false]]) { const r = muro(h); ok((r.j.y > h - 0.1) === sube && r.ev.has('trepa') === trepa, `muro de ${h} m: ${sube ? (trepa ? 'trepa y sube' : 'lo salta') : 'no llega'}`); }
const hueco = (l, panza) => { let z = false; return correr(mundo(caja(-0.6, 5, 1.2, 20), caja(-0.6, -15 - l, 1.2, 20)), 3, (j) => ({ salta: j.z < -4.7 && !z, zambulle: panza && j.vy < -1 && !z && (z = true) })).j.y > -1; };
ok(hueco(5.5) && !hueco(7.5), 'saltando pasa un hueco de 5,5 m y no uno de 7,5');
ok(hueco(9.5, true) && !hueco(12, true), 'con zambullida pasa uno de 9,5 m y no uno de 12');
const baja = (panza) => correr(mundo(caja(-0.5, 5, 1, 14), caja(-5.8, -15.6, 1, 30.5, { r: [-Math.atan2(10, 28), 0, 0] }), caja(-11, -60, 1, 60)), 6, (j) => ({ zambulle: panza && j.z < -3 && j.z > -10 && j.modo === 0 }));
const pie = baja(false), panza = baja(true);
ok(panza.ev.has('resbala') && panza.max > 11 && panza.max < MOV.RESBALA_MAX, `cuesta abajo de panza va a ${panza.max.toFixed(1)} m/s (corriendo, ${pie.max.toFixed(1)})`);
ok(panza.hz < pie.hz - 0.6, `y gana ${(pie.hz - panza.hz).toFixed(1)} s en 30 m`);
const q = crearCorredor(); empujar(q, 0, 0, 0.6, 0, -7.6); ok(q.vz < -3 && q.ev.includes('choca') && q.y === 0, `al que está quieto lo corren (${(-q.vz).toFixed(1)} m/s)`);
const s = crearCorredor(); empujar(s, 0, 0, 0.6, 0, -10, 1); ok(s.vz < -7 && s.vy > 3, 'una zambullida lo hace saltar');
const t = crearCorredor(); t.modo = TREPA; ok(empujar(t, 0, 0, 0.6, 0, -10, 1) === 0, 'al que está trepando no lo mueven');
console.log(fallas ? `${fallas} fallas` : 'todo OK'); process.exit(fallas ? 1 : 0);
