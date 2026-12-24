// Cómo jugaría a cada juego una persona razonable, para medir cuánto devuelve (reglas.mjs) y para los jugadores de prueba.
//   op(azar)               la apuesta; sin esto, { monto: 100 }
//   sigue(vista, azar, r)  la próxima acción: [acción, datos]
//   ahora(r)               la hora que ve el juego en esa acción (los que dependen del tiempo)
//   rango                  [mínimo, máximo] de lo que puede devolver en promedio, en %
import { valor } from '../../public/juegos/casino/js/reglas/cartas.js';
import { CRECE } from '../../public/juegos/casino/js/reglas/globo.js';
import { chance } from '../../public/juegos/casino/js/reglas/mayormenor.js';

const lado = (l) => () => ({ monto: 100, lado: l });
export const ESTRATEGIAS = {
  ruleta: { color: { op: () => ({ fichas: { rojo: 100 } }) }, numero: { op: () => ({ fichas: { n17: 100 } }), n: 1500000 }, docena: { op: () => ({ fichas: { d2: 50, c1: 50 } }) } },
  blackjack: { basica: { sigue(v) {
    const m = v.manos[v.i], c = v.totalCasa, par = v.puede.includes('dividir') && valor(m.c[0]);
    if (par === 1 || par === 8) return ['dividir'];
    if (m.blanda) return [m.total >= 18 ? 'plantarse' : 'pedir'];
    if ((m.total === 11 || (m.total === 10 && c < 10)) && v.puede.includes('doblar')) return ['doblar'];
    return [m.total >= 17 || (m.total >= 13 && c >= 2 && c <= 6) || (m.total === 12 && c >= 4 && c <= 6) ? 'plantarse' : 'pedir'];
  } } },
  tragamonedas: { siempre: { n: 1500000 } },
  poker: { simple: { n: 600000, sigue(v) {
    if (v.mano && v.mano !== 'par') { if (!['pierna', 'poker', 'dobles'].includes(v.mano)) return ['cambiar', { guardar: [1, 1, 1, 1, 1] }]; }
    const n = {}; for (const c of v.c) n[valor(c)] = (n[valor(c)] || 0) + 1;
    if (Object.values(n).some((x) => x > 1)) return ['cambiar', { guardar: v.c.map((c) => n[valor(c)] > 1) }];
    const palos = [0, 0, 0, 0]; for (const c of v.c) palos[Math.floor(c / 13)]++;
    const p = palos.findIndex((x) => x >= 4);
    return ['cambiar', { guardar: v.c.map((c) => (p >= 0 ? Math.floor(c / 13) === p : valor(c) === 1 || valor(c) > 10)) }];
  } } },
  dados: { pase: { op: lado('pase'), sigue: () => ['tirar'] }, nopase: { op: lado('nopase'), sigue: () => ['tirar'] } },
  bacara: { punto: { op: lado('punto') }, banca: { op: lado('banca') }, empate: { op: lado('empate'), rango: [83, 103] } },
  carpinchos: { favorito: { op: lado(0) }, sorpresa: { op: lado(5), n: 1000000 } },
  lluvia: { tranquila: { op: lado('tranquila') }, arriesgada: { op: lado('arriesgada'), n: 1500000 } },
  rueda: { sol: { op: lado(0) }, corona: { op: lado(4), n: 1000000 } },
  globo: Object.fromEntries([1.3, 2, 10].map((x) => [`cobra en ${x}`, { n: 500000, sigue: () => ['cobrar'], ahora: () => Math.log(x) / CRECE + 0.01 }])),
  baldosas: { '3 pasos, 3 flojas': { op: lado(3), sigue: (v) => (v.pisadas.length < 3 ? ['pisar', { i: v.pisadas.length * 7 }] : ['cobrar']) }, '2 pasos, 10 flojas': { op: lado(10), sigue: (v) => (v.pisadas.length < 2 ? ['pisar', { i: v.pisadas.length * 7 }] : ['cobrar']) } },
  mayormenor: { 'dos aciertos': { sigue: (v) => { const c = v.cartas.at(-1); return [v.aciertos >= 2 ? 'cobrar' : chance(c, 'mayor') >= chance(c, 'menor') ? 'mayor' : 'menor']; } } },
};
