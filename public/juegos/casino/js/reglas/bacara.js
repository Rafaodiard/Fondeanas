// Punto y banca (bacará) con las reglas de siempre para la tercera carta. Punto paga 1 a 1, banca 0,95 a 1 y empate 8 a 1;
// si empatan, las apuestas a punto o a banca vuelven.
import { mazo, valor } from './cartas.js';
const p = (c) => (valor(c) < 10 ? valor(c) : 0);
export const puntaje = (l) => l.reduce((s, c) => s + p(c), 0) % 10;
export default {
  jugar({ monto, op, azar }) {
    const lado = ['punto', 'banca', 'empate'].includes(op.lado) ? op.lado : 'punto', m = mazo(azar, 6);
    const punto = [m.pop(), m.pop()], banca = [m.pop(), m.pop()];
    if (puntaje(punto) < 8 && puntaje(banca) < 8) {
      let tercera = null;
      if (puntaje(punto) <= 5) { tercera = m.pop(); punto.push(tercera); }
      const b = puntaje(banca), t = tercera === null ? null : p(tercera);
      if (t === null ? b <= 5 : b <= 2 || (b === 3 && t !== 8) || (b === 4 && t >= 2 && t <= 7) || (b === 5 && t >= 4 && t <= 7) || (b === 6 && (t === 6 || t === 7))) banca.push(m.pop());
    }
    const a = puntaje(punto), b = puntaje(banca), gana = a > b ? 'punto' : b > a ? 'banca' : 'empate';
    const devuelve = gana === lado ? (lado === 'empate' ? monto * 9 : lado === 'banca' ? monto + Math.floor(monto * 0.95) : monto * 2) : gana === 'empate' ? monto : 0;
    return { e: null, vista: { punto, banca, a, b, gana }, devuelve };
  },
};
