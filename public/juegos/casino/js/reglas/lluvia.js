// Lluvia de fichas: la ficha cae por 12 filas de clavos y en cada una va a la izquierda o a la derecha. PAGA dice cuánto
// vuelve en cada uno de los 13 casilleros, según el riesgo elegido.
export const FILAS = 12;
const espejo = (l) => [...l, ...l.slice(0, -1).reverse()];
export const PAGA = { tranquila: espejo([8, 3, 1.6, 1.3, 1.1, 1, 0.5]), arriesgada: espejo([100, 20, 6, 2.2, 0.8, 0.4, 0.2]) };
export default {
  jugar({ monto, op, azar }) {
    const riesgo = op.lado === 'arriesgada' ? 'arriesgada' : 'tranquila', camino = Array.from({ length: FILAS }, () => azar.entero(2));
    const cae = camino.reduce((a, b) => a + b, 0), x = PAGA[riesgo][cae];
    return { e: null, vista: { camino, cae, x }, devuelve: Math.floor(monto * x + 1e-6) };
  },
};
