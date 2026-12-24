// Video póker, "par de J o mejor": cinco cartas, se guardan las que se quieran y se cambia el resto una sola vez.
import { mazo, palo, valor } from './cartas.js';

export const PAGOS = [['real', 'Escalera real', 800], ['color+', 'Escalera de color', 50], ['poker', 'Póker', 25], ['full', 'Full', 9], ['color', 'Color', 6],
  ['escalera', 'Escalera', 4], ['pierna', 'Pierna', 3], ['dobles', 'Doble par', 2], ['par', 'Par de J o mejor', 1]];

export function mano(cartas) {
  const v = cartas.map(valor).sort((a, b) => a - b), veces = Object.entries(v.reduce((o, x) => ({ ...o, [x]: (o[x] || 0) + 1 }), {})).map(([x, n]) => [n, Number(x)]).sort((a, b) => b[0] - a[0]);
  const color = cartas.every((c) => palo(c) === palo(cartas[0])), distintas = veces.length === 5;
  const alta = distintas && v.join() === '1,10,11,12,13', escalera = alta || (distintas && v[4] - v[0] === 4);
  if (color && alta) return 'real';
  if (color && escalera) return 'color+';
  if (veces[0][0] === 4) return 'poker';
  if (veces[0][0] === 3 && veces[1][0] === 2) return 'full';
  if (color) return 'color';
  if (escalera) return 'escalera';
  if (veces[0][0] === 3) return 'pierna';
  if (veces[0][0] === 2 && veces[1][0] === 2) return 'dobles';
  if (veces[0][0] === 2 && (veces[0][1] === 1 || veces[0][1] >= 11)) return 'par';
  return null;
}
export const pago = (id) => PAGOS.find((p) => p[0] === id)?.[2] || 0;

export default {
  jugar({ monto, azar }) {
    const m = mazo(azar), e = { monto, mazo: m, c: m.splice(0, 5) };
    return { e, vista: { c: [...e.c], mano: mano(e.c) } };
  },
  puede: (e, a, d) => a === 'cambiar' && Array.isArray(d?.guardar) && d.guardar.length === 5,
  accion(e, a, d) {
    e.c = e.c.map((c, i) => (d.guardar[i] ? c : e.mazo.pop()));
    const id = mano(e.c);
    return { e, vista: { c: [...e.c], mano: id }, devuelve: e.monto * pago(id) };
  },
  dejar(e) { return this.accion(e, 'cambiar', { guardar: [1, 1, 1, 1, 1] }); },
};
