// ¿Se pueden terminar los recorridos? Corren bots solos (sin red ni navegador) por cada uno, con varias semillas.
//   node tools/obstaculos/bots.mjs [recorrido] [semillas] [bots] [facil|normal|dificil]
import { crearMundo, crearCorredor, mover, empujar, reaparecer } from '../../public/juegos/obstaculos/js/fisica.js';
import { crearRecorrido, RECORRIDOS, fondo, mareaEn } from '../../public/juegos/obstaculos/js/recorridos.js';
import { crearCerebro, pensar } from '../../servidor/juegos/obstaculosBots.js';

const [cual, semillas = 3, cuantos = 10, dificultad = 'normal'] = process.argv.slice(2);
export function correr(id, semilla, n, { hz = 30, dificultad = 'normal', dura = null } = {}) {
  const R = crearRecorrido(id, semilla), M = crearMundo(R), dt = 1 / hz;
  for (const [i, t] of R.caidas) M.caidas.set(i, t);
  const bots = Array.from({ length: n }, (_, i) => { const s = R.salidas[i]; return { j: crearCorredor(s[0], s[1], s[2], s[3] || 0), b: crearCerebro(dificultad), fin: 0, punto: 0, caidas: 0, golpes: 0, donde: {} }; });
  const ent = {}, muertes = {};
  const t0 = performance.now();
  let t = 0;
  for (; t < (dura || R.dura); t += dt) {
    let vivos = 0;
    for (const q of bots) {
      if (q.fin) continue;
      vivos++;
      pensar(M, R, q.b, q.j, t, dt, ent);
      ent.lento = q.b.paso;
      mover(M, q.j, ent, t, dt);
      for (const o of bots) if (o !== q && !o.fin) empujar(q.j, o.j.x, o.j.y, o.j.z, o.j.vx, o.j.vz, o.j.modo);
      for (let k = 0; k < q.j.ev.length; k++) { const e = q.j.ev[k]; if (e === 'golpe' || e === 'aplasta') { q.golpes++; } if (e === 'pisa' && R.pisa) { const c = q.j.ev[k + 1]; if (!M.caidas.has(c)) M.caidas.set(c, t + R.pisa); } }
      if (R.puntos[q.punto + 1] && q.j.z < R.puntos[q.punto + 1].p[2] && q.j.piso) q.punto++;
      if (R.marea && q.j.y < mareaEn(R, t)) { q.fin = t; q.fuera = true; continue; }
      if (q.j.y < fondo(R, q.b.tramo)) {
        if (R.tipo === 'aguante') { q.fin = t; continue; }
        q.caidas++; const k = Math.round(q.b.metros / 5) * 5; muertes[k] = (muertes[k] || 0) + 1;
        const p = R.puntos[q.punto]; reaparecer(q.j, p.p[0] + (Math.random() * 2 - 1) * p.a * 0.6, p.p[1] + 0.3, p.p[2] - 0.6); q.b.mMax = 0;
      }
      const m = R.meta;
      if (m && Math.abs(q.j.x - m.p[0]) < m.d[0] / 2 && Math.abs(q.j.z - m.p[2]) < m.d[2] / 2 && q.j.y > m.p[1] - 1 && q.j.y < m.p[1] + m.d[1]) q.fin = t;
    }
    if (!vivos || (R.tipo === 'aguante' && vivos <= 1)) break;
  }
  return { R, bots, ms: performance.now() - t0, t, muertes };
}
if (process.argv[1].endsWith('obstaculos/bots.mjs')) for (const id of Object.keys(RECORRIDOS)) {
  if (cual && cual !== 'todos' && cual !== id) continue;
  for (let s = 1; s <= +semillas; s++) {
    const r = correr(id, s, +cuantos, { dificultad }), f = r.bots.filter((q) => q.fin).map((q) => q.fin).sort((a, b) => a - b);
    console.log(id.padEnd(11), 'semilla', s, `llegan ${f.length}/${r.bots.length}`, f.length ? `de ${f[0].toFixed(0)} a ${f.at(-1).toFixed(0)} s` : '', 'caídas', r.bots.reduce((a, q) => a + q.caidas, 0), 'golpes', r.bots.reduce((a, q) => a + q.golpes, 0), `cpu ${(r.ms / r.t / r.bots.length / 10).toFixed(2)} % por bot`, r.R.marea ? `los tapó la marea ${r.bots.filter((q) => q.fuera).map((q) => `${q.b.metros.toFixed(0)}m@${q.fin.toFixed(0)}s`).join(' ')}` : '', r.R.tipo === 'carrera' ? 'dónde ' + JSON.stringify(r.muertes) : '', r.R.tipo === 'carrera' ? 'quedaron ' + r.bots.filter((q) => !q.fin).map((q) => q.b.metros.toFixed(0)).join(' ') : '');
  }
}
