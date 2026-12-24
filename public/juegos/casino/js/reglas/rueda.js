// La rueda de la fortuna: 25 gajos con cinco dibujos. Cada dibujo aparece las veces justas para que todos devuelvan 96 %.
export const DIBUJOS = [{ id: 'sol', nombre: 'Sol', paga: 2, veces: 12 }, { id: 'luna', nombre: 'Luna', paga: 4, veces: 6 }, { id: 'estrella', nombre: 'Estrella', paga: 6, veces: 4 }, { id: 'pez', nombre: 'Pez', paga: 12, veces: 2 }, { id: 'corona', nombre: 'Corona', paga: 24, veces: 1 }];
export const GAJOS = [0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2, 4, 0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2];
export default {
  jugar({ monto, op, azar }) {
    const elegido = Number.isInteger(op.lado) && DIBUJOS[op.lado] ? op.lado : 0, n = azar.entero(GAJOS.length), sale = GAJOS[n];
    return { e: null, vista: { n, sale, elegido }, devuelve: sale === elegido ? monto * DIBUJOS[sale].paga : 0 };
  },
};
