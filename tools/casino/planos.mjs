// Revisa los planos de los pisos: que cada uno tenga sus mesas, que entren, que no se pisen y que adelante quede lugar para pararse.
// Uso: node tools/casino/planos.mjs  → "todo OK"
import { PLANOS, TAMANO } from '../../public/juegos/casino/js/tres/planos.js';
import { JUEGOS } from '../../public/juegos/casino/js/reglas.js';

let mal = 0;
const caja = (x, z, g, x0, z0, x1, z1) => { const c = Math.round(Math.cos(g)), s = Math.round(Math.sin(g)), p = [[x0, z0], [x1, z1]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); return [Math.min(p[0][0], p[1][0]), Math.min(p[0][1], p[1][1]), Math.max(p[0][0], p[1][0]), Math.max(p[0][1], p[1][1])]; };
const pisa = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
for (const [n, P] of Object.entries(PLANOS)) {
  const faltan = JUEGOS.filter((j) => j.piso <= n && !P.mesas.some((m) => m[0] === j.id)).map((j) => j.id), W = P.ancho / 2, D = P.largo / 2, l = [];
  const falla = (t) => { mal++; console.log(`  MAL piso ${n}: ${t}`); };
  if (faltan.length || P.mesas.length !== JUEGOS.filter((j) => j.piso <= n).length) falla(`mesas de más o de menos (${faltan})`);
  for (const [id, x, z, g] of P.mesas) { const [w, d] = TAMANO[id]; l.push({ id, c: caja(x, z, g, -w / 2, -d / 2, w / 2, d / 2), f: caja(x, z, g, -w / 2 + 0.3, d / 2, w / 2 - 0.3, d / 2 + 1.3) }); }
  l.push({ id: 'ascensor', c: [-1.6, -D, 1.6, -D + 0.1], f: [-1.6, -D, 1.6, -D + 3.2] });
  if (n === '1') { l.push({ id: 'entrada', c: [-2, D - 0.1, 2, D], f: [-2, D - 3, 2, D] }); l.push({ id: 'barra', c: [-3.4, -3.4, 3.4, 3.4], f: [-4.4, -4.4, 4.4, 4.4] }); }
  if (n === '2') l.push({ id: 'calesita', c: [-4, -3, 4, 5], f: [-4.8, -3.8, 4.8, 5.8] });
  for (const a of l) {
    if (a.c[0] < -W - 0.01 || a.c[2] > W + 0.01 || a.c[1] < -D - 0.01 || a.c[3] > D + 0.01) falla(`${a.id} se sale ${a.c.map((v) => v.toFixed(1))}`);
    for (const b of l) if (a !== b) { if (a.id < b.id && pisa(a.c, b.c)) falla(`${a.id} pisa a ${b.id}`); if (pisa(a.f, b.c)) falla(`${b.id} tapa el frente de ${a.id}`); }
  }
  console.log(`  piso ${n}: ${P.mesas.length} mesas en ${P.ancho} × ${P.largo} m`);
}
console.log(mal ? `\n${mal} problemas` : '\ntodo OK'); process.exit(mal ? 1 : 0);
