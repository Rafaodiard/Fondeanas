// La vaca loca: pasea por un campo de 36 pastitos y deja su recuerdo en uno. Se ponen fichas en los que se quiera, como en la
// ruleta; el que acierta cobra ×35 (devuelve 97 %).
export const LADO = 6, PASTITOS = LADO * LADO, PAGA = 35;
const vecinos = (n) => { const x = n % LADO, y = Math.floor(n / LADO); return [x > 0 && n - 1, x < LADO - 1 && n + 1, y > 0 && n - LADO, y < LADO - 1 && n + LADO].filter((v) => v !== false); };
export default {
  total(op) {
    const f = op?.fichas;
    if (!f || typeof f !== 'object') return 0;
    const l = Object.entries(f);
    if (!l.length || l.length > PASTITOS || l.some(([k, n]) => !/^(\d|[12]\d|3[0-5])$/.test(k) || !Number.isSafeInteger(n) || n <= 0)) return 0;
    return l.reduce((s, [, n]) => s + n, 0);
  },
  jugar({ op, azar }) {
    // el final se sortea parejo entre todos y el paseo se arma de atrás para adelante
    const n = azar.entero(PASTITOS), camino = [n];
    while (camino.length < 14) { const v = vecinos(camino[0]); camino.unshift(v[azar.entero(v.length)]); }
    return { e: null, vista: { camino, n }, devuelve: (op.fichas[n] || 0) * PAGA };
  },
};
