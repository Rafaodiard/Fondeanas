// La gallina cruza la ruta: diez carriles, cada uno más peligroso que el anterior. Se puede cobrar en cualquier carril.
export const CARRILES = [0.92, 0.9, 0.88, 0.86, 0.84, 0.82, 0.8, 0.78, 0.76, 0.74], DEVUELVE = 0.97;
/** Por cuánto se multiplica lo apostado después de cruzar n carriles. */
export const subio = (n) => (n ? Math.floor(DEVUELVE / CARRILES.slice(0, n).reduce((a, b) => a * b, 1) * 100) / 100 : 1);
const cobrar = (e) => ({ e, vista: { n: e.n, x: subio(e.n) }, devuelve: Math.floor(e.monto * subio(e.n) + 1e-6) });
export default {
  jugar: ({ monto }) => { const e = { monto, n: 0 }; return { e, vista: { n: 0, x: 1 } }; },
  puede: (e, a) => a === 'cruzar' || (a === 'cobrar' && e.n > 0),
  accion(e, a, d, { azar }) {
    if (a === 'cobrar') return cobrar(e);
    if (azar.real() >= CARRILES[e.n]) return { e, vista: { n: e.n + 1, x: 0, choco: true }, devuelve: 0 };
    e.n++;
    return e.n === CARRILES.length ? cobrar(e) : { e, vista: { n: e.n, x: subio(e.n) } };
  },
  dejar: cobrar, // sin haber cruzado nada, vuelve lo apostado
};
