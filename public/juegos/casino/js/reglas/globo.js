// El globo: se infla solo y lo apostado sube con él. Hay que cobrar antes de que explote. La chance de llegar a ×m es 0,97 / m,
// así que cobrar siempre en el mismo lugar devuelve 97 % en cualquiera.
export const CRECE = 0.00018, MAXIMO = 200;
export const infla = (ms) => Math.min(MAXIMO, Math.exp(CRECE * Math.max(0, ms)));
const ver = (x) => Math.floor(x * 100) / 100;
const cobra = (e, x) => ({ e, vista: { x: ver(x), punto: ver(e.punto) }, devuelve: Math.floor(e.monto * ver(x) + 1e-6) });
export default {
  jugar({ monto, azar, ahora }) {
    const punto = Math.max(1, Math.min(MAXIMO, 0.97 / (1 - azar.real()))), dura = Math.log(punto) / CRECE;
    return { e: { monto, punto, t0: ahora, explota: ahora + dura }, vista: { infla: true }, luego: { ms: Math.max(30, dura), a: 'explota' } };
  },
  puede: (e, a) => a === 'cobrar',
  accion(e, a, d, { ahora }) {
    if (a === 'cobrar' && (ahora < e.explota || (e.punto >= MAXIMO && ahora >= e.explota))) return cobra(e, infla(ahora - e.t0));
    if (a === 'explota' && e.punto >= MAXIMO) return cobra(e, MAXIMO); // llegó al tope: se cobra solo
    return { e, vista: { x: ver(e.punto), punto: ver(e.punto), exploto: true }, devuelve: 0 };
  },
  dejar(e, c) { return this.accion(e, 'cobrar', {}, c); },
};
