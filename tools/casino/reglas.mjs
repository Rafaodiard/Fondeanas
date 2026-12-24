// Las cuentas de La Última Ficha, sin servidor: cuánto devuelve cada juego en promedio, objetivos y partidas guardadas.
// Uso: node tools/casino/reglas.mjs [juego]  → tiene que terminar con "todo OK".
import crypto from 'node:crypto';
import { REGLAS } from '../../public/juegos/casino/js/reglas/indice.js';
import { JUEGOS, PISOS, PLATA_INICIAL, objetivoDe, juegosAbiertos, maximo } from '../../public/juegos/casino/js/reglas.js';
import { SIMBOLOS, TIRA, premio } from '../../public/juegos/casino/js/reglas/tragamonedas.js';
import { mano } from '../../public/juegos/casino/js/reglas/poker.js';
import { sumar } from '../../public/juegos/casino/js/reglas/blackjack.js';
import { ESTRATEGIAS } from './estrategias.mjs';

let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
// azar rápido (el del servidor usa crypto; acá hacen falta millones)
let s = crypto.randomInt(2 ** 31);
const real = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const azar = { real, entero: (n) => Math.floor(real() * n), mezclar(l) { for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(real() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; } };

console.log('Partida');
ok(JUEGOS.every((j) => REGLAS[j.id]) && Object.keys(REGLAS).every((id) => JUEGOS.some((j) => j.id === id)), 'cada juego tiene sus reglas');
ok(PISOS.every((p, i) => p.n === i + 1 && (!i || p.noche > PISOS[i - 1].noche) && JUEGOS.some((j) => j.piso === p.n)), 'pisos en orden y con juegos propios');
ok(PISOS.every((p) => juegosAbiertos(p.noche).length === JUEGOS.filter((j) => j.piso <= p.n).length), 'cada piso conserva los juegos de los anteriores');
let plata = PLATA_INICIAL; const objetivos = [];
for (let n = 1; n <= 12; n++) { const o = objetivoDe(n, plata); objetivos.push(o); if (o <= plata) ok(false, `noche ${n}: el objetivo ${o} no pide ganar nada`); plata = o; }
console.log(`      objetivos: ${objetivos.join(', ')}`);
ok([37, 1000, 1149, 8000, 123456, 9e6].every((p) => [1, 5, 30].every((n) => objetivoDe(n, p) > p)), 'el objetivo siempre es más de lo que tenés');
ok(maximo(1000, 0.25) === 250 && maximo(80, 0.25) === 50 && maximo(30, 0.25) === 30 && maximo(1000, 1) === 1000, 'tope por apuesta');

console.log('Manos');
const c = (v, p) => p * 13 + v - 1;
ok(mano([c(1, 0), c(10, 0), c(11, 0), c(12, 0), c(13, 0)]) === 'real' && mano([c(2, 1), c(3, 1), c(4, 1), c(5, 1), c(1, 1)]) === 'color+', 'póker: escalera real y de color');
ok(mano([c(5, 0), c(5, 1), c(5, 2), c(9, 0), c(9, 1)]) === 'full' && mano([c(10, 0), c(10, 1), c(5, 2), c(9, 0), c(2, 1)]) === null && mano([c(11, 0), c(11, 1), c(5, 2), c(9, 0), c(2, 1)]) === 'par', 'póker: full, par bajo no paga, par de J sí');
ok(sumar([c(1, 0), c(1, 1), c(9, 0)]).total === 21 && sumar([c(1, 0), c(13, 1), c(9, 0)]).total === 20, 'blackjack: los ases valen 1 u 11');
let exacto = 0; for (const a of TIRA) for (const b of TIRA) for (const d of TIRA) exacto += premio([a, b, d]);
console.log(`      tragamonedas, exacto: ${(exacto / TIRA.length ** 3 * 100).toFixed(2)} %`);
ok(TIRA.every((x) => SIMBOLOS[x]) && new Set(TIRA).size === SIMBOLOS.length, 'los rodillos tienen todas las figuras');

// cuánto vuelve de cada $100 apostados. Con una estrategia razonable, entre 88 y 103: ni una trampa ni una máquina de plata
console.log('Cuánto devuelve cada juego');
const solo = process.argv[2];
for (const j of JUEGOS) {
  if (solo && j.id !== solo) continue;
  const R = REGLAS[j.id], E = ESTRATEGIAS[j.id];
  if (!E) { ok(false, `${j.nombre}: falta su estrategia en estrategias.mjs`); continue; }
  for (const [nombre, est] of Object.entries(E)) {
    const N = est.n || 200000; let puso = 0, volvio = 0, gano = 0, max = 0;
    for (let i = 0; i < N; i++) {
      const op = est.op?.(azar) || { monto: 100 }, m = R.total ? R.total(op) : op.monto;
      let ap = m, r = R.jugar({ monto: m, op, azar, ahora: 0 }), vueltas = 0;
      while (r.devuelve === undefined) {
        if (++vueltas > 500) throw new Error(`${j.id}: no termina`);
        const [a, d] = est.sigue(r.vista, azar, r);
        if (!r.luego && R.puede && !R.puede(r.e, a, d || {})) throw new Error(`${j.id}: acción inválida ${a}`);
        ap += R.cuesta?.(r.e, a, d || {}) || 0;
        r = R.accion(r.e, a, d || {}, { azar, ahora: est.ahora?.(r) ?? 0 });
      }
      if (!Number.isSafeInteger(r.devuelve) || r.devuelve < 0) throw new Error(`${j.id}: devuelve ${r.devuelve}`);
      puso += ap; volvio += r.devuelve; if (r.devuelve > ap) gano++; max = Math.max(max, r.devuelve / m);
    }
    const p = volvio / puso * 100, [lo, hi] = est.rango || [88, 103];
    ok(p >= lo && p <= hi, `${j.nombre} (${nombre}): ${p.toFixed(1)} % · gana ${(gano / N * 100).toFixed(0)} % de las veces · lo más, ×${max.toFixed(1)}`);
  }
}
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
