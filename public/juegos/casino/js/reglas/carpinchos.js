// Carrera de carpinchos: se apuesta a uno. Los favoritos pagan menos porque ganan más seguido; la chance de cada uno sale de
// lo que paga, así que todos devuelven lo mismo (95 %).
export const CARPINCHOS = [
  { nombre: 'Don Mate', paga: 3, color: '#d9862b' }, { nombre: 'Siesta', paga: 4, color: '#2f6fb2' }, { nombre: 'Torta Frita', paga: 5, color: '#c3202e' },
  { nombre: 'Yuyo', paga: 7, color: '#2f8f5b' }, { nombre: 'Chapuzón', paga: 12, color: '#7a4fb0' }, { nombre: 'El Tío', paga: 25, color: '#e9c23a' },
];
const llegada = (azar) => { // sorteo con peso, uno por uno, hasta tener el orden completo
  const quedan = CARPINCHOS.map((c, i) => [i, 1 / c.paga]), orden = [];
  while (quedan.length) {
    let r = azar.real() * quedan.reduce((s, [, p]) => s + p, 0), k = 0;
    while (k < quedan.length - 1 && (r -= quedan[k][1]) >= 0) k++;
    orden.push(quedan.splice(k, 1)[0][0]);
  }
  return orden;
};
export default {
  jugar({ monto, op, azar }) {
    const elegido = Number.isInteger(op.lado) && CARPINCHOS[op.lado] ? op.lado : 0, orden = llegada(azar);
    return { e: null, vista: { orden, elegido }, devuelve: orden[0] === elegido ? monto * CARPINCHOS[elegido].paga : 0 };
  },
};
