// Blackjack: la casa se planta en 17, el blackjack paga 3 a 2, se puede doblar con dos cartas y dividir una vez.
import { mazo, valor } from './cartas.js';

export function sumar(cartas) {
  let t = 0, ases = 0;
  for (const c of cartas) { const v = valor(c); if (v === 1) ases++; t += Math.min(10, v); }
  const blanda = ases > 0 && t + 10 <= 21;
  return { total: blanda ? t + 10 : t, blanda };
}
const es21 = (l) => l.length === 2 && sumar(l).total === 21;
const puntos = (c) => Math.min(10, valor(c));

const actual = (e) => e.manos[e.i];
const opciones = (e) => {
  const m = actual(e);
  if (!m) return [];
  return ['pedir', 'plantarse', ...(m.c.length === 2 ? ['doblar'] : []), ...(e.manos.length === 1 && m.c.length === 2 && puntos(m.c[0]) === puntos(m.c[1]) ? ['dividir'] : [])];
};
const vista = (e, fin) => ({
  manos: e.manos.map((m) => ({ c: [...m.c], ap: m.ap, total: sumar(m.c).total, blanda: sumar(m.c).blanda, ...(fin ? { res: m.res } : {}) })),
  casa: fin ? [...e.casa] : [e.casa[0], null], totalCasa: fin ? sumar(e.casa).total : sumar([e.casa[0]]).total, i: fin ? -1 : e.i, puede: fin ? [] : opciones(e),
});

function terminar(e) {
  const natural = e.manos.length === 1 && es21(e.manos[0].c);
  if (!natural && e.manos.some((m) => sumar(m.c).total <= 21)) while (sumar(e.casa).total < 17) e.casa.push(e.mazo.pop());
  const casa = sumar(e.casa).total, casa21 = es21(e.casa);
  let devuelve = 0;
  for (const m of e.manos) {
    const t = sumar(m.c).total;
    if (t > 21) m.res = 'paso';
    else if (natural && !casa21) { m.res = 'blackjack'; devuelve += m.ap + Math.floor(m.ap * 1.5); }
    else if (casa21 && !natural) m.res = 'pierde';
    else if (casa > 21 || t > casa) { m.res = 'gana'; devuelve += m.ap * 2; }
    else if (t === casa) { m.res = 'empata'; devuelve += m.ap; }
    else m.res = 'pierde';
  }
  return { e, vista: vista(e, true), devuelve };
}
function seguir(e) { // salta las manos que ya no pueden pedir
  while (actual(e) && (actual(e).lista || sumar(actual(e).c).total >= 21)) e.i++;
  return actual(e) ? { e, vista: vista(e) } : terminar(e);
}

export default {
  jugar({ monto, azar }) {
    const m = mazo(azar, 2), e = { mazo: m, manos: [{ c: [m.pop(), m.pop()], ap: monto }], casa: [m.pop(), m.pop()], i: 0 };
    return es21(e.manos[0].c) || es21(e.casa) ? terminar(e) : { e, vista: vista(e) };
  },
  puede: (e, a) => opciones(e).includes(a),
  cuesta: (e, a) => (a === 'doblar' || a === 'dividir' ? actual(e).ap : 0),
  accion(e, a) {
    const m = actual(e);
    if (a === 'pedir') m.c.push(e.mazo.pop());
    else if (a === 'plantarse') m.lista = true;
    else if (a === 'doblar') { m.ap *= 2; m.c.push(e.mazo.pop()); m.lista = true; }
    else if (a === 'dividir') { const otra = m.c.pop(); m.c.push(e.mazo.pop()); e.manos.push({ c: [otra, e.mazo.pop()], ap: m.ap }); }
    return seguir(e);
  },
  dejar(e) { for (const m of e.manos) m.lista = true; return seguir(e); },
};
