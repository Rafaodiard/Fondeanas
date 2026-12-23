// Geometrías hechas a partir de otra: usan los mismos vértices que la 'base' con menos triángulos (un personaje con piezas
// escondidas) o con otras posiciones (otra complexión). Las anota aspecto.js y las lee detalle.js, que así saca sus niveles
// de detalle de los de la base sin volver a simplificar. Va aparte para que aspecto.js no arrastre a meshoptimizer.
const derivadas = new WeakMap(); // geometría -> { base, filtrar }

// filtrar(índices) devuelve los índices sin los triángulos que no van
export function derivarDe(geo, base, filtrar) { derivadas.set(geo, { base, filtrar }); }
export const derivacion = (geo) => derivadas.get(geo);
