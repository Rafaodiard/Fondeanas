// Obstáculos que se mueven por la pista: pelotas de playa, piedras que caen rodando, pingüinos y autitos chocadores. Dónde
// está cada uno depende solo de la hora del servidor, así todos ven lo mismo sin mandar nada por la red. Sin Three.js: lo
// usan el servidor (los rivales) y el navegador (el kart propio y el dibujo, en vida.js).
//
// En los datos de la pista: moviles: [{ tipo, u, d (centro), T (segundos de ida y vuelta), fase 0..1, n (cuántos), sep }].
const TAU = Math.PI * 2;
// modo cruza: va y viene de pared a pared · cae: entra saltando por un costado, pica y sale por el otro · ronda: da vueltas
export const TIPOS = {
  pelota: { r: 1.7, modo: 'cruza', efecto: 'rebote', T: 7 }, llama: { r: 0.9, modo: 'cruza', efecto: 'rebote', T: 13 }, pingui: { r: 0.75, modo: 'cruza', efecto: 'rebote', T: 6.5 },
  roca: { r: 1.6, modo: 'cae', efecto: 'trompo', T: 6.2 }, nieve: { r: 1.6, modo: 'cae', efecto: 'trompo', T: 6 }, auto: { r: 1.35, modo: 'ronda', efecto: 'rebote', T: 5.5, radio: 2.7 },
};

export function armarMoviles(def, eje) {
  const l = [];
  for (const g of def.moviles || []) {
    const t = TIPOS[g.tipo], s0 = eje.metros(g.u);
    for (let k = 0; k < (g.n || 1); k++) {
      const s = s0 + k * (g.sep ?? 9), i = eje.corte(s), izq = eje.w[i] + eje.mi[i] - t.r - 0.2, der = eje.w[i] + eje.md[i] - t.r - 0.2;
      l.push({ ...t, ...(g.T ? { T: g.T } : {}), tipo: g.tipo, s, d: g.d || 0, izq, der, fase: ((g.fase || 0) + k * (g.salto ?? 0.21)) % 1, id: l.length });
    }
  }
  return l;
}

/** Dónde está a la hora `ms`. Escribe en o: { x, y, z, ang (para dónde va), giro (cuánto rodó), pisa (alto sobre el piso), se (si se ve) }. */
export function lugarMovil(m, eje, ms, o) {
  const f = (ms / 1000 / m.T + m.fase) % 1; let s = m.s, d, y = 0, ve = true, ds = 0, dd = 1;
  if (m.modo === 'cruza') { const a = f * TAU, q = 0.5 - 0.5 * Math.cos(a); d = -m.izq + (m.izq + m.der) * q; dd = Math.sin(a) >= 0 ? 1 : -1; if (m.tipo === 'pelota') y = Math.abs(Math.sin(a * 3)) * 1.5; } else if (m.modo === 'ronda') { const a = f * TAU; d = m.d + Math.cos(a) * m.radio * 1.1; s += Math.sin(a) * m.radio; ds = Math.cos(a); dd = -Math.sin(a) * 1.1; } else {
    const q = f / 0.62, L = m.izq + m.der + 11; ve = q < 1; const x = Math.min(1, q); d = -m.izq - 5.5 + L * x; // entra y sale por arriba de la pared
    const borde = Math.max(0, -m.izq - d, d - m.der) / 5.5; y = Math.abs(Math.sin(x * Math.PI * 4)) * 1.3 * (1 - borde) + borde * (5.2 - 1.6 * borde);
  }
  eje.punto(s, d, o); o.pisa = y; o.y += y; o.ve = ve; o.giro = d / m.r; o.ang = Math.atan2(o.tx * ds - o.tz * dd, o.tz * ds + o.tx * dd);
  return o;
}

const O = {};
/**
 * ¿El kart toca alguno? Si es de los que rebotan ya lo empuja. Devuelve el movil, o null. `antes(m)` puede decir que no
 * cuenta (murga, golpe reciente).
 */
export function tocarMoviles(k, pista, ms) {
  if (k.caido > 0 || k.cor !== 0) return null;
  for (const m of pista.moviles) {
    let ds = Math.abs(k.s - m.s); if (ds > pista.largo / 2) ds = pista.largo - ds; if (ds > 9) continue;
    lugarMovil(m, pista.eje, ms, O); if (!O.ve) continue;
    const dx = k.x - O.x, dz = k.z - O.z, D = Math.hypot(dx, dz), R = m.r + 0.95; if (D > R || Math.abs(k.y + 0.6 - O.y - m.r) > m.r + 0.7) continue;
    if (m.efecto === 'rebote' && !(k.murga > 0 || k.bondi > 0)) {
      const nx = dx / (D || 1), nz = dz / (D || 1), sn = Math.sin(k.ang), cs = Math.cos(k.ang); k.x += nx * (R - D); k.z += nz * (R - D);
      let vx = sn * k.v + cs * k.lat, vz = cs * k.v - sn * k.lat; const vn = vx * nx + vz * nz, imp = Math.max(0, -vn) + 3.5; vx += nx * imp; vz += nz * imp;
      k.v = vx * sn + vz * cs; k.lat = Math.max(-9, Math.min(9, vx * cs - vz * sn)); k.derrape = 0; k.nivel = 0; k.carga = 0;
    }
    return m;
  }
  return null;
}

/** Lo que los rivales tienen que esquivar: dónde va a estar cada uno cuando lleguen. Agrega { x, z, r } a `lista`. */
export function porEsquivar(k, pista, ms, lista) {
  for (const m of pista.moviles) {
    let ds = m.s - k.s; if (ds < -pista.largo / 2) ds += pista.largo; if (ds < 2 || ds > 34) continue;
    const q = lugarMovil(m, pista.eje, ms + (ds / Math.max(12, k.v)) * 1000, {}); if (q.ve) lista.push({ x: q.x, z: q.z, r: m.r });
  }
  return lista;
}
