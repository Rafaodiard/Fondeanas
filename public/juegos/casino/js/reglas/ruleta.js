// Ruleta europea (un solo cero). Apuestas: n0…n36, rojo, negro, par, impar, bajo (1-18), alto (19-36), d1…d3 (docenas)
// y c1…c3 (columnas). Se puede poner fichas en varios lados a la vez.
export const ORDEN = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const ROJOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorDe = (n) => (n === 0 ? 'cero' : ROJOS.has(n) ? 'rojo' : 'negro');

const GANA = {
  rojo: (n) => ROJOS.has(n), negro: (n) => n > 0 && !ROJOS.has(n), par: (n) => n > 0 && n % 2 === 0, impar: (n) => n % 2 === 1,
  bajo: (n) => n >= 1 && n <= 18, alto: (n) => n >= 19,
  d1: (n) => n >= 1 && n <= 12, d2: (n) => n >= 13 && n <= 24, d3: (n) => n >= 25,
  c1: (n) => n % 3 === 1, c2: (n) => n % 3 === 2, c3: (n) => n > 0 && n % 3 === 0,
};
for (let i = 0; i <= 36; i++) GANA[`n${i}`] = (n) => n === i;
/** Cuánto vuelve por cada peso puesto ahí si sale `n` (0 si pierde). */
export const paga = (lugar, n) => (!GANA[lugar](n) ? 0 : lugar[0] === 'n' && lugar !== 'negro' ? 36 : /^[dc]\d$/.test(lugar) ? 3 : 2);
export const esLugar = (l) => Object.hasOwn(GANA, l);

export default {
  total(op) {
    const f = op?.fichas;
    if (!f || typeof f !== 'object') return 0;
    const l = Object.entries(f);
    if (!l.length || l.length > 49 || l.some(([k, n]) => !esLugar(k) || !Number.isSafeInteger(n) || n <= 0)) return 0;
    return l.reduce((s, [, n]) => s + n, 0);
  },
  jugar({ op, azar }) {
    const n = azar.entero(37);
    return { e: null, vista: { n }, devuelve: Object.entries(op.fichas).reduce((s, [k, m]) => s + m * paga(k, n), 0) };
  },
};
