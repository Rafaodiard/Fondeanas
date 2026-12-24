// Granadas: cómo vuelan, rebotan y ruedan. Sin Three.js ni red: el servidor simula cada granada con esto y decide dónde
// explota, y cada cliente la dibuja con las mismas cuentas (y el arco de antes de tirarla), así todos ven lo mismo.
// Lo que se tira está en CONSUMABLES (items.js), en `tira`.
import { GRID } from './items.js';
import { Solidos } from './colision.js';
import { superficie, DEBAJO } from './construccion.js';

export const BOLA = {
  RADIO: 0.1, GRAVEDAD: 18, PASO: 1 / 60,
  REBOTE: 0.42,     // cuánta velocidad devuelve lo que toca
  ROCE: 0.8,        // y cuánta queda a lo largo de la superficie en cada rebote
  RUEDA: 0.955,     // lo que queda por paso rodando por el piso
  VEL: 26,          // m/s con que se tira
  SUBE: 0.12,       // un poco más arriba de donde se mira
  CADA: 0.7,        // segundos entre una y otra
};

const AIRE = 1e-3;

// Entrada del tramo a → a + d en una caja agrandada R: { t, nx, ny, nz } o null.
function enCaja(a, dx, dy, dz, x0, y0, z0, x1, y1, z1, R) {
  let t0 = -Infinity, t1 = Infinity, eje = 0, signo = 0;
  for (let e = 0; e < 3; e++) {
    const o = e === 0 ? a.x : e === 1 ? a.y : a.z, d = e === 0 ? dx : e === 1 ? dy : dz;
    const lo = (e === 0 ? x0 : e === 1 ? y0 : z0) - R, hi = (e === 0 ? x1 : e === 1 ? y1 : z1) + R;
    if (Math.abs(d) < 1e-9) { if (o <= lo || o >= hi) return null; continue; }
    const p = (lo - o) / d, q = (hi - o) / d, en = Math.min(p, q), sa = Math.max(p, q);
    if (en > t0) { t0 = en; eje = e; signo = d > 0 ? -1 : 1; }
    if (sa < t1) t1 = sa;
    if (t0 >= t1) return null;
  }
  if (t0 > 1 || t1 <= 0) return null;
  let sale = 0;
  if (t0 < 0) {
    // arrancó adentro (una pared que se levantó encima): sale por la cara más cercana
    const caras = [[a.x - x0 + R, 0, -1], [x1 + R - a.x, 0, 1], [a.y - y0 + R, 1, -1], [y1 + R - a.y, 1, 1], [a.z - z0 + R, 2, -1], [z1 + R - a.z, 2, 1]];
    [sale, eje, signo] = caras.reduce((m, c) => (c[0] < m[0] ? c : m));
    t0 = 0;
  }
  return { t: t0, nx: eje === 0 ? signo : 0, ny: eje === 1 ? signo : 0, nz: eje === 2 ? signo : 0, sale };
}

// Entrada en un cilindro parado (tronco, roca, tanque): por el costado o por arriba.
function enCilindro(a, dx, dy, dz, cx, cz, r, y0, y1, R) {
  const rr = r + R, ox = a.x - cx, oz = a.z - cz;
  const A = dx * dx + dz * dz, B = ox * dx + oz * dz, C = ox * ox + oz * oz - rr * rr;
  if (C > 0) {
    if (A < 1e-12) return null;
    const D = B * B - A * C;
    if (D < 0) return null;
    const t = (-B - Math.sqrt(D)) / A;
    if (t < 0 || t > 1) return null;
    const y = a.y + dy * t;
    if (y - R < y1 && y + R > y0) return { t, nx: (ox + dx * t) / rr, ny: 0, nz: (oz + dz * t) / rr, sale: 0 };
  }
  // cae sobre la tapa
  if (dy < 0) {
    const t = (y1 + R - a.y) / dy;
    if (t >= 0 && t <= 1 && Math.hypot(ox + dx * t, oz + dz * t) < rr) return { t, nx: 0, ny: 1, nz: 0, sale: 0 };
  }
  if (C < 0 && a.y - R < y1 && a.y + R > y0) {
    const d = Math.hypot(ox, oz) || 1;
    return { t: 0, nx: ox / d, ny: 0, nz: oz / d, sale: rr - d };
  }
  return null;
}

// Normal de una superficie inclinada dada por su altura h(x, z).
function normalDe(h, x, z) {
  const e = 0.1, c = h(x, z), dato = (v) => (v === null || !Number.isFinite(v) ? c : v);
  const nx = dato(h(x - e, z)) - dato(h(x + e, z)), nz = dato(h(x, z - e)) - dato(h(x, z + e)), ny = 2 * e, L = Math.hypot(nx, ny, nz);
  return [nx / L, ny / L, nz / L];
}

/**
 * Lo primero que toca una bola de radio R que va de a hacia b (tramos cortos: hasta un metro), o null.
 * Devuelve { t: 0 a 1, nx, ny, nz, sale: cuánto hay que sacarla si quedó metida, y: altura a la que queda en una rampa }.
 * vidrio: si las ventanas frenan. circulos: árboles, rocas y demás que se miran (para no recorrer todos en cada paso).
 */
export function cruce(world, a, b, R = 0, vidrio = true, circulos = world.circles) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  let mejor = null;
  const probar = (c) => { if (c && (!mejor || c.t < mejor.t)) mejor = c; };
  // cara inclinada: se mira si el final del tramo quedó del otro lado
  const cara = (h, grueso) => {
    const fin = h(b.x, b.z);
    if (fin === null || !Number.isFinite(fin)) return;
    if (b.y - R >= fin || b.y + R <= fin - grueso) return;
    const ini = h(a.x, a.z) ?? fin, desdeAbajo = grueso < 50 && a.y < (Number.isFinite(ini) ? ini : fin) - grueso / 2;
    const [nx, ny, nz] = normalDe(h, b.x, b.z);
    probar(desdeAbajo ? { t: 1, nx: -nx, ny: -ny, nz: -nz, sale: 0, y: fin - grueso - R - AIRE } : { t: 1, nx, ny, nz, sale: 0, y: fin + R + AIRE });
  };
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, medio = Math.hypot(dx, dz) / 2 + R + 0.05;
  cara((x, z) => world.terrainHeight(x, z), 1e3);
  world.sol.near(mx, mz, medio, (s) => {
    if (s.dead || (s.vidrio && !vidrio)) return;
    if (s.cyl) { probar(enCilindro(a, dx, dy, dz, s.x, s.z, s.r, s.y0, s.y1, R)); return; }
    const c = enCaja(a, dx, dy, dz, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, R);
    if (!c) return;
    if (!s.up) { probar(c); return; }
    // rampa o escalera: por arriba manda la cara inclinada; de costado, solo si entra por debajo de ella
    cara((x, z) => (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1 ? null : Solidos.topAt(s, x, z)), 1e3);
    const px = a.x + dx * c.t, py = a.y + dy * c.t, pz = a.z + dz * c.t;
    if (c.ny <= 0 && !c.sale && py < Solidos.topAt(s, px, pz)) probar(c);
  });
  world.puertas?.cerca(mx, mz, medio, (d) => { if (!d.a) { const c = d.cajas[0]; probar(enCaja(a, dx, dy, dz, c.minX, c.minY, c.minZ, c.maxX, c.maxY, c.maxZ, R)); } });
  for (const c of circulos) {
    if (Math.abs(c.x - mx) > 7 || Math.abs(c.z - mz) > 7) continue;
    probar(enCilindro(a, dx, dy, dz, c.x, c.z, c.r, c.bottom, c.top, R));
  }
  if (world.structs.size) {
    const vistas = new Set();
    world.structsCerca(mx, mz, medio + 0.2, (s) => {
      if (vistas.has(s)) return;
      vistas.add(s);
      if (s.type === 'pared') { for (const w of s.boxes) probar(enCaja(a, dx, dy, dz, w.minX, w.minY, w.minZ, w.maxX, w.maxY, w.maxZ, R)); return; }
      const c0 = s.y - 1, c1 = s.y + GRID + 1;
      if (Math.min(a.y, b.y) > c1 || Math.max(a.y, b.y) < c0) return;
      cara((x, z) => superficie(s, x, z), DEBAJO[s.type]);
    });
  }
  return mejor;
}

const cercanos = (world, p, m) => world.circles.filter((c) => Math.abs(c.x - p.x) < m && Math.abs(c.z - p.z) < m);

/** ¿Hay algo macizo entre a y b? Lo usan las explosiones: una pared cubre, un vidrio no. */
export function tapado(world, a, b, vidrio = false) {
  const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / 0.3)), circulos = cercanos(world, a, L + 7);
  let p = a;
  for (let i = 1; i <= n; i++) {
    const k = i / n, q = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    if (cruce(world, p, q, 0, vidrio, circulos)) return true;
    p = q;
  }
  return false;
}

/** Una granada recién tirada. from, v: [x, y, z]; def: `tira` de items.js. */
export const nuevaBola = (from, v, def) => ({ x: from[0], y: from[1], z: from[2], vx: v[0], vy: v[1], vz: v[2], t: 0, fin: def.mecha, contacto: def.contacto || 0, toco: false });

/** Un paso de BOLA.PASO segundos. Devuelve con qué fuerza rebotó (m/s), o 0. b.t >= b.fin: le toca explotar. */
export function pasoBola(world, b) {
  const h = BOLA.PASO, R = BOLA.RADIO;
  b.t += h;
  b.vy -= BOLA.GRAVEDAD * h;
  const mojada = b.y < -1.4;
  if (mojada) { b.vx *= 0.94; b.vz *= 0.94; b.vy = b.vy * 0.9; }
  const q = { x: b.x + b.vx * h, y: b.y + b.vy * h, z: b.z + b.vz * h };
  b.circulos ||= cercanos(world, b, 80);
  const c = cruce(world, b, q, R, true, b.circulos);
  if (!c) { b.x = q.x; b.y = q.y; b.z = q.z; return 0; }
  const k = Math.max(0, c.t - 1e-4), sale = c.sale ? c.sale + AIRE : c.y === undefined ? AIRE : 0;
  b.x += (q.x - b.x) * k + c.nx * sale; b.z += (q.z - b.z) * k + c.nz * sale;
  b.y = c.y ?? b.y + (q.y - b.y) * k + c.ny * sale;
  const vn = b.vx * c.nx + b.vy * c.ny + b.vz * c.nz;
  if (vn >= 0) return 0;
  // la parte contra la superficie vuelve más chica; la que va a lo largo se frena un poco
  const piso = c.ny > 0.6, apoya = piso && -vn < 1.4, roce = apoya ? BOLA.RUEDA : BOLA.ROCE, vuelta = apoya ? 0 : -vn * BOLA.REBOTE;
  b.vx = (b.vx - vn * c.nx) * roce + c.nx * vuelta;
  b.vy = (b.vy - vn * c.ny) * roce + c.ny * vuelta;
  b.vz = (b.vz - vn * c.nz) * roce + c.nz * vuelta;
  if (apoya && c.ny > 0.9 && Math.hypot(b.vx, b.vy, b.vz) < 0.35) b.vx = b.vy = b.vz = 0;
  if (!b.toco) { b.toco = true; if (b.contacto) b.fin = Math.min(b.fin, b.t + b.contacto); }
  return apoya ? 0 : -vn;
}

/** Hacia dónde sale mirando hacia (dx, dy, dz) (normalizado): la velocidad [x, y, z]. */
export function velocidadTiro(dx, dy, dz) {
  const y = dy + BOLA.SUBE, k = BOLA.VEL / Math.hypot(dx, y, dz);
  return [dx * k, y * k, dz * k];
}

/** El camino que haría: puntos cada `cada` pasos hasta que toca algo (o explota). Para dibujar el arco. */
export function camino(world, from, v, def, cada = 3) {
  const b = nuevaBola(from, v, def), puntos = [[b.x, b.y, b.z]];
  for (let i = 1; b.t < b.fin && !b.toco; i++) {
    pasoBola(world, b);
    if (i % cada === 0 || b.toco) puntos.push([b.x, b.y, b.z]);
  }
  return { puntos, toca: b.toco };
}
