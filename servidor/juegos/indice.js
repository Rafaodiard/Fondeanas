// Los juegos con salas online además de Salto Final. Para sumar uno: su servidor en servidor/juegos/<id>.js con
// export function crear({ cuentas }) que devuelve { conectar(ws), estado() } (lo da crearSalas de salas.js) y una línea acá.
// El navegador se conecta a /ws/<id> (public/juegos/comun/red.js).
import { crear as tropezon } from './obstaculos.js';

const JUEGOS = {
  obstaculos: tropezon,
};

/** Arranca todos los juegos. */
export const crearJuegos = (contexto) => new Map(Object.entries(JUEGOS).map(([id, crear]) => [id, crear(contexto)]));

/** "/ws/karts?x" → "karts"; cualquier otra dirección → null (es de Salto Final). */
export const juegoDe = (url) => /^\/ws\/([a-z0-9-]+)\/?(?:\?|$)/.exec(url || '')?.[1] ?? null;
