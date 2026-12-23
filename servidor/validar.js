// Validación de lo que manda el cliente. Un mensaje raro (a propósito o por un error) no puede tirar el servidor, porque
// en el mismo proceso están todas las salas: cada campo pasa por acá antes de usarse como índice, texto o número.

/** Índice entero válido para una lista de largo `largo`, o -1. */
export const indice = (v, largo) => (Number.isInteger(v) && v >= 0 && v < largo ? v : -1);

/** Elemento de una lista por índice del cliente, o null ("length", "filter", -1 o 1e9 dan null). */
export const elegir = (lista, v) => { const i = indice(v, lista?.length || 0); return i < 0 ? null : lista[i] ?? null; };

/** Texto de hasta `max` letras; cualquier cosa que no sea texto o número da ''. */
export const texto = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');

/** Número entre min y max; si no es un número, `def`. */
export const numero = (v, min, max, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def);

/** Punto del mapa [x, y, z] redondeado a centímetros, o null si no es creíble. */
export function punto(v, lim = 1500) {
  if (!Array.isArray(v) || v.length !== 3) return null;
  for (const c of v) if (typeof c !== 'number' || !(Math.abs(c) <= lim)) return null;
  return v.map((c) => Math.round(c * 100) / 100);
}

/** Lo que se tiene en la mano, para dibujarlo en los demás: [nombre corto, color #rrggbb] o undefined. */
export function enMano(h) {
  if (!Array.isArray(h)) return undefined;
  const n = typeof h[0] === 'string' && /^[a-z_]{1,24}$/.test(h[0]) ? h[0] : null;
  return typeof h[1] === 'string' && /^#[0-9a-f]{6}$/i.test(h[1]) ? [n, h[1]] : [n];
}

/**
 * Balde de fichas: deja pasar `ritmo` cosas por segundo en promedio y hasta `tope` seguidas. Con la red a los saltos los
 * mensajes llegan amontonados: comparar solo contra el anterior descartaba tiros buenos (22 de 28 con un subfusil).
 * `b` es el objeto donde se guarda la cuenta: { fichas, t }.
 */
export function gastar(b, ahora, ritmo, tope, cuesta = 1) {
  const f = b.t === undefined ? tope : Math.min(tope, b.fichas + ((ahora - b.t) / 1000) * ritmo);
  b.t = ahora;
  if (f < cuesta) { b.fichas = f; return false; }
  b.fichas = f - cuesta;
  return true;
}

/** Envuelve una función para que un error quede en la consola en vez de cerrar el servidor. */
export const seguro = (nombre, fn) => (...a) => { try { return fn(...a); } catch (e) { console.error(`Error en ${nombre}:`, e); return undefined; } };
