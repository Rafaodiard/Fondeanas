// Dados (craps), solo la línea. Primer tiro: 7 u 11 gana el pase; 2, 3 o 12 pierde. Si sale otro número queda marcado: si
// vuelve a salir antes que un 7, gana el pase. "No pase" apuesta a lo contrario y con 12 en el primer tiro empata.
const tirar = (azar) => [azar.entero(6) + 1, azar.entero(6) + 1];
function resolver(e, d) {
  const s = d[0] + d[1];
  let gana = null; // 'pase', 'nopase' o 'nadie'
  if (!e.marca) { if (s === 7 || s === 11) gana = 'pase'; else if (s === 12) gana = e.lado === 'nopase' ? 'nadie' : 'nopase'; else if (s < 4) gana = 'nopase'; else e.marca = s; }
  else if (s === e.marca) gana = 'pase';
  else if (s === 7) gana = 'nopase';
  const vista = { d, marca: e.marca, gana };
  return gana ? { e, vista, devuelve: gana === 'nadie' ? e.monto : gana === e.lado ? e.monto * 2 : 0 } : { e, vista };
}
export default {
  jugar({ monto, op, azar }) { return resolver({ monto, lado: op.lado === 'nopase' ? 'nopase' : 'pase', marca: 0 }, tirar(azar)); },
  puede: (e, a) => a === 'tirar',
  accion: (e, a, d, { azar }) => resolver(e, tirar(azar)),
  dejar(e, { azar }) { let r; do r = resolver(e, tirar(azar)); while (r.devuelve === undefined); return r; },
};
