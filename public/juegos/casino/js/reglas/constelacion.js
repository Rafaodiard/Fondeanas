// Constelaciones: 40 estrellas, se eligen cinco y se encienden diez. Cuantas más de las elegidas se encienden, más paga.
export const ESTRELLAS = 40, ELIGE = 5, ENCIENDE = 10, PAGA = [0, 0, 1, 4, 25, 350];
const valida = (l) => Array.isArray(l) && l.length === ELIGE && new Set(l).size === ELIGE && l.every((n) => Number.isInteger(n) && n >= 0 && n < ESTRELLAS);
export default {
  total: (op) => (valida(op?.lado) && Number.isSafeInteger(op.monto) && op.monto > 0 ? op.monto : 0),
  jugar({ monto, op, azar }) {
    const luces = azar.mezclar(Array.from({ length: ESTRELLAS }, (_, i) => i)).slice(0, ENCIENDE), aciertos = op.lado.filter((n) => luces.includes(n)).length;
    return { e: null, vista: { luces, aciertos, x: PAGA[aciertos] }, devuelve: monto * PAGA[aciertos] };
  },
};
