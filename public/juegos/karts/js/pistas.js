// Las pistas del juego, en el orden de la copa.
import costanera from './pistas/costanera.js';
import quebrada from './pistas/quebrada.js';
import glaciar from './pistas/glaciar.js';
import feria from './pistas/feria.js';
import { Pista } from './pista.js';

export const PISTAS = [costanera, quebrada, glaciar, feria];
export const defPista = (id) => PISTAS.find((p) => p.id === id) || PISTAS[0];
const armadas = new Map();
/** La pista armada (se arma una sola vez: no se modifica durante la carrera). */
export function pistaDe(id) {
  const d = defPista(id);
  if (!armadas.has(d.id)) armadas.set(d.id, new Pista(d));
  return armadas.get(d.id);
}
