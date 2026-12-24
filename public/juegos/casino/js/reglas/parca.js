// Los dados de la Parca: cuatro dados raros (los de Efron). Cada uno le gana a otro dos de cada tres veces, en ronda, así que
// no hay uno mejor: siempre hay uno que le gana al que eligió ella. La Parca elige primero y la persona contesta.
export const DADOS = [{ nombre: 'Hueso', color: '#efe6d2', tinta: '#1c2421', caras: [4, 4, 4, 4, 0, 0] }, { nombre: 'Cobre', color: '#b8652f', tinta: '#fff3d9', caras: [3, 3, 3, 3, 3, 3] }, { nombre: 'Musgo', color: '#3f7a4d', tinta: '#fff3d9', caras: [6, 6, 2, 2, 2, 2] }, { nombre: 'Sangre', color: '#a81c2d', tinta: '#fff3d9', caras: [5, 5, 5, 1, 1, 1] }];
export const PAGA = 1.48;
export const gana = (a, b) => DADOS[a].caras.reduce((s, x) => s + DADOS[b].caras.filter((y) => x > y).length, 0) / 36;
const mejor = (suyo) => DADOS.map((_, i) => i).filter((i) => i !== suyo).sort((a, b) => gana(b, suyo) - gana(a, suyo))[0];
export default {
  jugar({ monto, azar }) { const e = { monto, suyo: azar.entero(4) }; return { e, vista: { suyo: e.suyo } }; },
  puede: (e, a, d) => a === 'elegir' && Number.isInteger(d.i) && d.i >= 0 && d.i < 4 && d.i !== e.suyo,
  accion(e, a, { i }, { azar }) {
    const yo = DADOS[i].caras[azar.entero(6)], ella = DADOS[e.suyo].caras[azar.entero(6)];
    return { e, vista: { suyo: e.suyo, mio: i, yo, ella }, devuelve: yo > ella ? Math.floor(e.monto * PAGA + 1e-6) : 0 };
  },
  dejar(e, c) { return this.accion(e, 'elegir', { i: mejor(e.suyo) }, c); },
};
