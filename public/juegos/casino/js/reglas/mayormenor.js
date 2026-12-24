// Mayor o menor: hay que adivinar si la próxima carta es más alta o más baja (el as es la más baja). Cada acierto multiplica
// según lo difícil que era; si sale el mismo número no cuenta. Se puede cobrar después de cualquier acierto.
import { valor } from './cartas.js';
export const DEVUELVE = 0.98, TOPE = 1000;
export const chance = (c, a) => (a === 'mayor' ? 13 - valor(c) : valor(c) - 1) / 12;
export const paso = (c, a) => { const p = chance(c, a); return p > 0 ? DEVUELVE / p : 0; };
const ver = (x) => Math.floor(x * 100) / 100;
const vista = (e) => { const c = e.cartas.at(-1); return { cartas: e.cartas.slice(-8), x: ver(e.x), aciertos: e.aciertos, mayor: ver(e.x * paso(c, 'mayor')), menor: ver(e.x * paso(c, 'menor')) }; };
const cobrar = (e) => ({ e, vista: vista(e), devuelve: Math.floor(e.monto * ver(e.x) + 1e-6) });
export default {
  jugar({ monto, azar }) { const e = { monto, cartas: [azar.entero(52)], x: 1, aciertos: 0 }; return { e, vista: vista(e) }; },
  puede: (e, a) => (a === 'cobrar' ? e.aciertos > 0 : (a === 'mayor' || a === 'menor') && chance(e.cartas.at(-1), a) > 0),
  accion(e, a, d, { azar }) {
    if (a === 'cobrar') return cobrar(e);
    const antes = e.cartas.at(-1), nueva = azar.entero(52), dif = valor(nueva) - valor(antes), x = e.x * paso(antes, a);
    e.cartas.push(nueva);
    if (dif === 0) return { e, vista: { ...vista(e), igual: true } };
    if ((a === 'mayor') !== dif > 0) return { e, vista: { ...vista(e), x: 0, mal: true }, devuelve: 0 };
    e.x = Math.min(TOPE, x); e.aciertos++;
    return e.x >= TOPE ? cobrar(e) : { e, vista: vista(e) };
  },
  dejar: cobrar,
};
