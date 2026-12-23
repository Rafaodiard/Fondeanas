// Puertas que se abren y se cierran: las de las casas de la isla y las de las paredes construidas con hueco de puerta.
// Sin Three.js: lo usan el cliente (choques, tiros, mover la hoja) y el servidor (validar, bots, explosiones).
//
// Una puerta: { id, pz | key, hx, hz (bisagra), y0, y1, L (largo de la hoja), u: [x, z] (de la bisagra al otro lado del
// vano), n: [x, z] (la normal: hacia adentro), mat, a, giro }
// - id: número (orden en la isla) o la clave de la construcción que la tiene.
// - a: 0 cerrada, 1 abierta hacia n, -1 abierta hacia el otro lado. giro: ángulo que se ve (solo en el cliente).
// Cerrada frena a los jugadores, las balas, las granadas y la vista. Abierta solo frena las balas: así nadie se engancha
// con la hoja al pasar. Arranca cerrada y se abre para el lado contrario al que está el que la abre.
import { GRID } from './items.js';

export const PUERTA = {
  ANCHO: 1.9,      // un vano más ancho que esto queda sin hoja
  GROSOR: 0.08,
  LUZ: 0.03,       // aire entre la hoja y el marco
  ALCANCE: 2.4,    // metros del jugador a la hoja para usarla
  ALTO: 2.2,       // diferencia de altura máxima con los pies
  EMBESTIR: 1.15,  // corriendo se abre sola a esta distancia
  TIEMPO: 0.26,    // segundos que tarda la hoja
};
const CELDA = 8;

// Caja [x0,y0,z0,x1,y1,z1] de la hoja en la posición a.
function cajaHoja(d, a) {
  const [dx, dz] = a ? [d.n[0] * a, d.n[1] * a] : d.u, g = PUERTA.GROSOR / 2;
  const bx = d.hx + dx * d.L, bz = d.hz + dz * d.L, ex = dx ? 0 : g, ez = dz ? 0 : g;
  return { minX: Math.min(d.hx, bx) - ex, maxX: Math.max(d.hx, bx) + ex, minY: d.y0, maxY: d.y1, minZ: Math.min(d.hz, bz) - ez, maxZ: Math.max(d.hz, bz) + ez };
}

/** De qué lado de la puerta está el punto: 1 (adentro, hacia n) o -1. */
export const ladoDe = (d, x, z) => ((x - d.hx) * d.n[0] + (z - d.hz) * d.n[1] >= 0 ? 1 : -1);
/** Hacia dónde se abre para alguien parado en (x, z): para el otro lado, así la hoja no se le viene encima. */
export const aperturaPara = (d, x, z) => -ladoDe(d, x, z);
/** Centro de la hoja (para el sonido, el cartel y las distancias). */
export function centroDe(d, a = d.a) { const c = d.cajas[a]; return { x: (c.minX + c.maxX) / 2, y: (c.minY + c.maxY) / 2, z: (c.minZ + c.maxZ) / 2 }; }
/** Distancia en el piso de (x, z) al vano de la puerta (esté abierta o cerrada). */
export function distanciaVano(d, x, z) {
  const c = d.cajas[0];
  return Math.hypot(Math.max(c.minX - x, 0, x - c.maxX), Math.max(c.minZ - z, 0, z - c.maxZ));
}
/** ¿Alguien con los pies en p la puede usar? margen: metros de más (en el servidor, por la demora de la red). */
export const alcanza = (d, p, margen = 0) => distanciaVano(d, p.x, p.z) <= PUERTA.ALCANCE + margen && p.y > d.y0 - PUERTA.ALTO - margen && p.y < d.y1 + margen;

export class Puertas {
  constructor() {
    this.porId = new Map();
    this.celdas = new Map();
    this.sello = 0;
    this.alCambiar = null; // (d, antes): el cliente mueve la hoja (puertas3d.js)
  }

  agregar(d) {
    d.a ||= 0; d.giro = d.a; d.sello = 0;
    d.cajas = { 0: cajaHoja(d, 0), 1: cajaHoja(d, 1), [-1]: cajaHoja(d, -1) };
    this.porId.set(d.id, d);
    this.enCeldas(d, (l) => l.push(d));
    return d;
  }
  quitar(id) {
    const d = this.porId.get(id);
    if (!d) return null;
    this.porId.delete(id);
    this.enCeldas(d, (l) => l.splice(l.indexOf(d), 1));
    return d;
  }
  enCeldas(d, fn) {
    const r = d.L + 0.1, i1 = Math.floor((d.hx + r) / CELDA), j1 = Math.floor((d.hz + r) / CELDA);
    for (let i = Math.floor((d.hx - r) / CELDA); i <= i1; i++) for (let j = Math.floor((d.hz - r) / CELDA); j <= j1; j++) {
      const k = i * 65536 + j;
      if (!this.celdas.has(k)) this.celdas.set(k, []);
      fn(this.celdas.get(k));
    }
  }
  /** Las de la isla, todas cerradas (cada partida usa su copia del mundo). */
  copia() {
    const c = new Puertas();
    for (const d of this.porId.values()) if (d.key === undefined) c.agregar({ ...d, a: 0 });
    return c;
  }

  /** Recorre las puertas cerca de un punto, sin repetir. */
  cerca(x, z, rad, fn) {
    if (!this.porId.size) return;
    this.sello++;
    const i1 = Math.floor((x + rad) / CELDA), j1 = Math.floor((z + rad) / CELDA);
    for (let i = Math.floor((x - rad) / CELDA); i <= i1; i++) for (let j = Math.floor((z - rad) / CELDA); j <= j1; j++) {
      const l = this.celdas.get(i * 65536 + j);
      if (l) for (const d of l) if (d.sello !== this.sello) { d.sello = this.sello; fn(d); }
    }
  }

  /** Cambia la posición de la hoja. Devuelve la puerta si cambió. */
  poner(id, a) {
    const d = this.porId.get(id);
    if (!d || d.a === a) return null;
    const antes = d.a;
    d.a = a;
    this.alCambiar?.(d, antes);
    return d;
  }
  /** [[id, a], ...] de las que están abiertas, para el que entra a mitad de la partida. */
  abiertas() { return [...this.porId.values()].filter((d) => d.a).map((d) => [d.id, d.a]); }

  /** Primera hoja que corta el rayo entre `desde` y `max`: { dist, d, n } o null. soloCerradas: para la vista y la cámara. cual: filtro. */
  rayo(o, dir, desde, max, soloCerradas = false, cual = null) {
    if (!this.porId.size) return null;
    let mejor = null, tope = max;
    const pasos = Math.max(1, Math.ceil((max - desde) / (CELDA * 1.5)));
    for (let k = 0; k <= pasos && desde + (k - 1) * CELDA * 1.5 < tope; k++) {
      const t = Math.min(max, desde + k * CELDA * 1.5);
      this.cerca(o.x + dir.x * t, o.z + dir.z * t, CELDA, (d) => {
        if ((soloCerradas && d.a) || (cual && !cual(d))) return;
        const r = corte(o, dir, d.cajas[d.a], desde, tope);
        if (r) { tope = r.dist; mejor = { dist: r.dist, d, n: r.n }; }
      });
    }
    return mejor;
  }
}

function corte(o, d, c, desde, max) {
  let t0 = desde, t1 = max, eje = -1;
  const O = [o.x, o.y, o.z], D = [d.x, d.y, d.z], a = [c.minX, c.minY, c.minZ], b = [c.maxX, c.maxY, c.maxZ];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(D[i]) < 1e-9) { if (O[i] < a[i] || O[i] > b[i]) return null; continue; }
    let x = (a[i] - O[i]) / D[i], y = (b[i] - O[i]) / D[i];
    if (x > y) [x, y] = [y, x];
    if (x > t0) { t0 = x; eje = i; }
    if (y < t1) t1 = y;
    if (t0 > t1) return null;
  }
  if (eje < 0) return null; // el rayo arranca adentro de la hoja
  const n = [0, 0, 0]; n[eje] = -Math.sign(D[eje]);
  return { dist: t0, n };
}

/** Puerta de una pared construida, o null: una columna con las dos baldosas de abajo sacadas y las de al lado enteras. */
export function puertaDePared(s) {
  if (s.type !== 'pared' || !s.e) return null;
  const T = GRID / 3, saco = (c, f) => c >= 0 && c < 3 && (s.e >> (f * 3 + c)) & 1;
  for (let c = 0; c < 3; c++) {
    if (!saco(c, 0) || !saco(c, 1) || saco(c, 2) || saco(c - 1, 0) || saco(c + 1, 0) || saco(c - 1, 1) || saco(c + 1, 1)) continue;
    const m = 0.08 + PUERTA.LUZ, x0 = s.i * GRID, z0 = s.j * GRID, eje = s.dir === 0; // 0,08: medio ancho del marco (construccion3d.js)
    return {
      id: s.key, key: s.key, col: c, L: T - 2 * m, y0: s.y + 0.03, y1: s.y + 2 * T - m, mat: s.mat,
      hx: x0 + (eje ? c * T + m : 0), hz: z0 + (eje ? 0 : c * T + m), u: eje ? [1, 0] : [0, 1], n: eje ? [0, 1] : [-1, 0],
    };
  }
  return null;
}
