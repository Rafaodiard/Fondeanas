// Lo que está del otro lado de una pared no se agarra. Recorre todos los cofres y todo el loot del piso de la isla:
// - se tiene que poder agarrar desde algún lugar pisable de al lado (si no, quedó inalcanzable);
// - desde afuera, con la pared en el medio, no.
// Uso: node tools/loot/alcance.mjs
import { World } from '../../public/js/world.js';
import { alAlcance } from '../../public/js/lugarLoot.js';
import { cruce } from '../../public/js/lanzables.js';

let mal = 0;
const ok = (c, t) => { console.log(`${c ? '✓' : '✗'} ${t}`); if (!c) mal++; };
const w = new World(20240, 1200);
const lugares = (p, r) => {
  const out = [];
  for (let k = 0; k < 16; k++) for (const d of [0.7, 1.1, 1.6, 2.2, r]) {
    const x = p.x + Math.cos(k * Math.PI / 8) * d, z = p.z + Math.sin(k * Math.PI / 8) * d, y = w.groundHeight(x, z, p.y + 0.6);
    if (Math.abs(y - p.y) > 2.4) continue;
    const q = { x, y: y + 0.02, z };
    w.collide(q, 0.42, 1.8);
    if (Math.hypot(q.x - x, q.z - z) < 0.05) out.push({ ...q, d });
  }
  return out;
};
for (const [nombre, lista] of [['cofres', w.chestSpots], ['loot del piso', w.lootSpots]]) {
  let libres = 0, sin = [], pared = 0, pasa = 0, us = 0, n = 0;
  lista.forEach((c, i) => {
    let llega = 0, cerca = 0;
    for (const q of lugares(c, 2.8)) {
      const t = performance.now(), v = alAlcance(w, q, c);
      us += performance.now() - t; n++;
      if (q.d < 1.8 && Math.abs(q.y - c.y) < 0.4) { cerca++; if (v) llega++; }
      // pared entera en el medio: tapa a la altura de los ojos y también a la de la rodilla
      const recto = (h) => { const a = { x: q.x, y: q.y + h, z: q.z }, b = { x: c.x, y: q.y + h, z: c.z }, m = cruce(w, a, b); return m && m.t < 0.8; };
      if (q.d > 1.5 && Math.abs(q.y - c.y) < 0.4 && recto(1.5) && recto(1) && recto(0.5)) { pared++; if (v) pasa++; }
    }
    if (llega) libres++; else sin.push(`${i} (${c.x.toFixed(0)}, ${c.y.toFixed(1)}, ${c.z.toFixed(0)}) lugares ${cerca}`);
  });
  ok(!sin.length, `${nombre}: los ${lista.length} se agarran parado al lado${sin.length ? ` · no: ${sin.slice(0, 12).join(' · ')}` : ''}`);
  ok(pared > 20 && !pasa, `${nombre}: desde atrás de una pared no (${pasa} de ${pared} lugares)`);
  console.log(`  ${(1000 * us / n).toFixed(0)} µs por consulta`);
}
process.exit(mal ? 1 : 0);
