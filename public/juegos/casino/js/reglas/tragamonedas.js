// Tragamonedas de tres rodillos iguales. Cuenta la línea del medio. TIRA es cada rodillo, en el orden en que gira.
export const SIMBOLOS = ['cereza', 'limon', 'campana', 'bar', 'siete', 'diamante'];
export const TIRA = [0, 1, 2, 0, 3, 1, 4, 0, 2, 1, 5, 0, 3, 1, 2, 0, 4, 1, 2, 3];
/** Cuánto vuelve por cada peso: tres iguales, y dos cerezas o dos limones donde sea. */
export const PAGA3 = [8, 8, 12, 25, 60, 500], PAGA2 = [2, 1, 0, 0, 0, 0];
export function premio(simbolos) {
  const [a, b, c] = simbolos;
  if (a === b && b === c) return PAGA3[a];
  for (const s of [0, 1]) if (simbolos.filter((x) => x === s).length === 2) return PAGA2[s];
  return 0;
}
export default {
  jugar({ monto, azar }) {
    const paran = [0, 1, 2].map(() => azar.entero(TIRA.length)), x = premio(paran.map((i) => TIRA[i]));
    return { e: null, vista: { paran, x }, devuelve: monto * x };
  },
};
