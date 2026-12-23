// Pone a los bots a dar vueltas en cada pista, sin servidor ni navegador: sirve para ver que la pista se pueda correr
// entera, cuánto dura una vuelta y dónde se traban o se caen. Uso: node tools/karts/vueltas.mjs [pista] [DIF=normal]
//   PLANO=carpeta  además guarda el plano de cada pista en SVG.
import fs from 'node:fs';
import { PISTAS, pistaDe } from '../../public/juegos/karts/js/pistas.js';
import { mover, nuevoKart, prestaciones, ubicarKart } from '../../public/juegos/karts/js/fisica.js';
import { manejar, nuevaMente } from '../../public/juegos/karts/js/piloto.js';

const cuales = process.argv[2] ? [process.argv[2]] : PISTAS.map((p) => p.id);
for (const id of cuales) {
  const p = pistaDe(id), e = p.eje, rastro = [], cosas = {};
  let rmin = Infinity, umin = 0;
  for (let i = 0; i < e.n; i++) { const r = 1 / Math.max(1e-5, Math.abs(e.curva[i])); if (r < rmin) { rmin = r; umin = e.u[i]; } }
  let pmax = 0, upm = 0; for (let i = 0; i < e.n; i++) if (Math.abs(e.pend[i]) > pmax) { pmax = Math.abs(e.pend[i]); upm = e.u[i]; }
  const N = 6, ks = [];
  for (let b = 0; b < N; b++) {
    const k = nuevoKart(prestaciones({ velocidad: 3, aceleracion: 3, manejo: 3, peso: 3 }));
    ubicarKart(k, p, p.grilla(b)); k.avance = k.sEje - p.sLargada; if (k.avance > 0) k.avance -= p.largo; k.bloqueado = false;
    ks.push({ k, m: nuevaMente(process.env.DIF || 'normal'), t: [], vuelta: 0, lugares: [] });
  }
  let t = 0;
  for (; t < 400 && ks.some((q) => q.vuelta < 3); t += 1 / 60) for (const q of ks) {
    if (q.vuelta >= 3) continue;
    mover(q.k, manejar(q.k, q.m, p, 1 / 60), 1 / 60, p);
    for (const ev of q.k.eventos) { const n = ev.t + (ev.nivel ?? ''); cosas[n] = (cosas[n] || 0) + 1; if (ev.t === 'cae') q.lugares.push(e.u[e.corte(q.k.sBien)].toFixed(1)); if (ev.t === 'choque' && ev.fuerza > 0.3) q.lugares.push('x' + e.u[e.corte(q.k.sEje)].toFixed(1)); }
    q.k.eventos.length = 0;
    if (q === ks[0] && Math.round(t * 60) % 6 === 0) rastro.push([q.k.x, q.k.z]);
    if (q.k.avance >= p.largo * (q.vuelta + 1)) { q.vuelta++; q.t.push(t - (q.t.reduce((a, b) => a + b, 0))); }
  }
  console.log(`${id}: ${p.largo.toFixed(0)} m, radio mínimo ${rmin.toFixed(1)} (u ${umin.toFixed(1)}), pendiente máx ${(pmax * 100).toFixed(0)} % (u ${upm.toFixed(1)})`);
  for (const q of ks) console.log('   vueltas', q.t.map((x) => x.toFixed(1)).join(' '), q.vuelta < 3 ? `TRABADO en u ${e.u[e.corte(q.k.sEje)].toFixed(1)}` : '', q.lugares.join(' '));
  console.log('  ', JSON.stringify(cosas));
  if (process.env.PLANO) {
    const pol = (c, d) => { const o = []; for (let s = 0; s <= c.largo; s += 2) { const q = c.punto(s, typeof d === 'function' ? d(c.corte(s)) : d); o.push(`${(-q.x).toFixed(1)},${q.z.toFixed(1)}`); } return o.join(' '); };
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-190 -170 380 340" width="1140" height="1020"><rect x="-190" y="-170" width="380" height="340" fill="#dfe8d0"/>';
    for (const c of p.corredores) {
      s += `<polyline points="${pol(c, (i) => -c.w[i] - c.mi[i])}" fill="none" stroke="#a33" stroke-width=".8"/><polyline points="${pol(c, (i) => c.w[i] + c.md[i])}" fill="none" stroke="#a33" stroke-width=".8"/>`;
      s += `<polyline points="${pol(c, (i) => -c.w[i])}" fill="none" stroke="#333" stroke-width=".8"/><polyline points="${pol(c, (i) => c.w[i])}" fill="none" stroke="#333" stroke-width=".8"/>`;
      s += `<polyline points="${pol(c, (i) => c.linea[i])}" fill="none" stroke="#39f" stroke-width=".6"/>`;
      for (let u = 0; u < (c.id ? 9 : p.def.eje.length); u++) { const q = c.punto(c.metros(u)); s += `<text x="${-q.x}" y="${q.z}" font-size="6">${u}</text>`; }
    }
    s += `<polyline points="${rastro.map((r) => `${(-r[0]).toFixed(1)},${r[1].toFixed(1)}`).join(' ')}" fill="none" stroke="#f0f" stroke-width=".3"/>`;
    for (const q of p.cajas) s += `<circle cx="${-q.x}" cy="${q.z}" r="1.2" fill="#c0f"/>`;
    for (const q of p.alfajores) s += `<circle cx="${-q.x}" cy="${q.z}" r=".7" fill="#a60"/>`;
    for (const q of p.turbos) s += `<circle cx="${-q.x}" cy="${q.z}" r="1.8" fill="#0c6"/>`;
    fs.mkdirSync(process.env.PLANO, { recursive: true });
    fs.writeFileSync(`${process.env.PLANO}/${id}.svg`, s + '</svg>');
  }
}
