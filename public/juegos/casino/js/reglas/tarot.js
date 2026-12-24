// Cartas del destino: nueve cartas boca abajo y cada una multiplica lo apostado por algo distinto. Se dan vuelta hasta tres;
// después de la primera se puede cobrar en cualquier momento. Parando siempre cuando más conviene devuelven 97 %.
export const CARTAS = [{ id: 'mundo', nombre: 'El Mundo', x: 3 }, { id: 'sol', nombre: 'El Sol', x: 1.7 }, { id: 'estrella', nombre: 'La Estrella', x: 1.3 }, { id: 'luna', nombre: 'La Luna', x: 1 },
  { id: 'rueda', nombre: 'La Rueda', x: 0.8 }, { id: 'colgado', nombre: 'El Colgado', x: 0.5 }, { id: 'torre', nombre: 'La Torre', x: 0.3 }, { id: 'diablo', nombre: 'El Diablo', x: 0.1 }, { id: 'muerte', nombre: 'La Muerte', x: 0 }];
export const MAXIMO = 3;
const total = (e) => Math.floor(e.vueltas.reduce((x, i) => x * CARTAS[e.mazo[i]].x, 1) * 100 + 1e-6) / 100;
const vista = (e, fin) => ({ vueltas: e.vueltas.map((i) => [i, e.mazo[i]]), x: total(e), ...(fin ? { mazo: [...e.mazo] } : {}) });
const cobrar = (e) => ({ e, vista: vista(e, true), devuelve: Math.floor(e.monto * total(e) + 1e-6) });
export default {
  jugar({ monto, azar }) { const e = { monto, mazo: azar.mezclar(CARTAS.map((_, i) => i)), vueltas: [] }; return { e, vista: vista(e) }; },
  puede: (e, a, d) => (a === 'cobrar' ? e.vueltas.length > 0 : a === 'vuelta' && Number.isInteger(d.i) && d.i >= 0 && d.i < CARTAS.length && !e.vueltas.includes(d.i)),
  accion(e, a, d) {
    if (a === 'cobrar') return cobrar(e);
    e.vueltas.push(d.i);
    return e.vueltas.length === MAXIMO || total(e) === 0 ? cobrar(e) : { e, vista: vista(e) };
  },
  dejar: cobrar, // sin haber dado vuelta ninguna, vuelve lo apostado
};
