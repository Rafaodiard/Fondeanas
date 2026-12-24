// Piedra, papel o tijera contra el pulpo. Cada mano ganada multiplica por 1,95 y se puede cobrar o seguir; empatar no cuenta.
export const MANOS = ['piedra', 'papel', 'tijera'], PASO = 1.95, TOPE = 10; // manos ganadas
export const subio = (n) => Math.floor(PASO ** n * 100) / 100;
const vista = (e, x = {}) => ({ n: e.n, x: subio(e.n), sigue: subio(e.n + 1), ...x });
const cobrar = (e, x) => ({ e, vista: vista(e, x), devuelve: Math.floor(e.monto * subio(e.n) + 1e-6) });
export default {
  jugar: ({ monto }) => { const e = { monto, n: 0 }; return { e, vista: vista(e) }; },
  puede: (e, a) => MANOS.includes(a) || (a === 'cobrar' && e.n > 0),
  accion(e, a, d, { azar }) {
    if (a === 'cobrar') return cobrar(e);
    const pulpo = azar.entero(3), dif = (MANOS.indexOf(a) - pulpo + 3) % 3, x = { yo: a, pulpo: MANOS[pulpo] };
    if (dif === 0) return { e, vista: vista(e, { ...x, res: 'empate' }) };
    if (dif === 2) return { e, vista: { ...vista(e, { ...x, res: 'pierde' }), x: 0 }, devuelve: 0 };
    e.n++;
    return e.n === TOPE ? cobrar(e, { ...x, res: 'gana' }) : { e, vista: vista(e, { ...x, res: 'gana' }) };
  },
  dejar: (e) => cobrar(e),
};
