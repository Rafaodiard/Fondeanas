// Baldosas flojas: 25 baldosas y algunas están flojas. Cada una firme sube lo que se cobra; la primera floja lo pierde todo.
export const LADO = 5, CASAS = LADO * LADO, FLOJAS = [3, 6, 10], DEVUELVE = 0.97;
/** Por cuánto se multiplica después de `n` firmes con `f` flojas: lo justo por el riesgo que se corrió. */
export function subio(n, f) { let x = n ? DEVUELVE : 1; for (let i = 0; i < n; i++) x *= (CASAS - i) / (CASAS - f - i); return Math.floor(x * 100) / 100; }
const vista = (e, fin) => ({ f: e.f, pisadas: [...e.pisadas], x: subio(e.pisadas.length, e.f), sigue: subio(e.pisadas.length + 1, e.f), ...(fin ? { flojas: [...e.flojas], cayo: e.cayo ?? -1 } : {}) });
const cobrar = (e) => ({ e, vista: vista(e, true), devuelve: Math.floor(e.monto * subio(e.pisadas.length, e.f) + 1e-6) });
export default {
  jugar({ monto, op, azar }) {
    const f = FLOJAS.includes(op.lado) ? op.lado : FLOJAS[0], e = { monto, f, pisadas: [], flojas: azar.mezclar(Array.from({ length: CASAS }, (_, i) => i)).slice(0, f) };
    return { e, vista: vista(e) };
  },
  puede: (e, a, d) => (a === 'cobrar' ? e.pisadas.length > 0 : a === 'pisar' && Number.isInteger(d.i) && d.i >= 0 && d.i < CASAS && !e.pisadas.includes(d.i)),
  accion(e, a, d) {
    if (a === 'cobrar') return cobrar(e);
    if (e.flojas.includes(d.i)) { e.cayo = d.i; return { e, vista: { ...vista(e, true), x: 0 }, devuelve: 0 }; }
    e.pisadas.push(d.i);
    return e.pisadas.length === CASAS - e.f ? cobrar(e) : { e, vista: vista(e) };
  },
  dejar: cobrar, // sin haber pisado ninguna, vuelve lo apostado
};
