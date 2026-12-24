// Los juegos con salas online además de Fortnine. Para sumar uno: su servidor en servidor/juegos/<id>.js con
// export function crear({ cuentas }) que devuelve { conectar(ws), estado() } (lo da crearSalas de salas.js) y una línea acá.
// El navegador se conecta a /ws/<id> (public/juegos/comun/red.js).
import { crear as karts } from './karts.js';
import { crear as tropezon } from './obstaculos.js';
import { crear as casino } from './casino.js';

const JUEGOS = {
  karts,
  obstaculos: tropezon,
  casino,
};

/** Arranca todos los juegos. */
export const crearJuegos = (contexto) => new Map(Object.entries(JUEGOS).map(([id, crear]) => [id, crear(contexto)]));

/** "/ws/karts?x" → "karts"; cualquier otra dirección → null (es de Fortnine). */
export const juegoDe = (url) => /^\/ws\/([a-z0-9-]+)\/?(?:\?|$)/.exec(url || '')?.[1] ?? null;
