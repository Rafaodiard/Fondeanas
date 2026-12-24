// Física de Gran Tropezón: sin Three.js ni navegador, la usan igual el cliente (el propio corredor) y el servidor (los
// bots). El corredor es una cápsula parada; los obstáculos son cuerpos que se mueven según el reloj de la ronda (nada se
// guarda ni se manda por la red: a la misma hora todos ven el mismo molino en el mismo lugar).
//
//   const M = crearMundo(recorrido)          arma el índice por zonas a partir de los datos de recorridos.js
//   const j = crearCorredor(x, y, z, rumbo)
//   mover(M, j, { x, z, salta, zambulle }, t, dt)     un paso; deja en j.ev lo que pasó (para sonidos y efectos)
//   ponerCuerpo(M, i, t)                     acomoda el cuerpo i a la hora t → M.cuerpos[i].{px,py,pz,R}
//
// Medidas en metros y segundos. El recorrido avanza hacia -Z; rumbo 0 mira a -Z.

export const MOV = {
  VEL: 7.6, ACEL: 62, FRENO: 48, ACEL_AIRE: 24, FRENO_AIRE: 7,
  G: 26, CAIDA_MAX: 34, SALTO: 9.7, CORTE: 0.5,          // CORTE: al soltar la tecla subiendo, el salto se acorta
  COYOTE: 0.1, MEMORIA: 0.13, ZAMB_MEMORIA: 0.22,        // s: saltar apenas después del borde / apenas antes de tocar; zambullirse apretado mientras se levanta
  RADIO: 0.42, ALTO: 1.7,
  ZAMB_VEL: 10.2, ZAMB_VY: 4.4, ZAMB_MIN: 0.5, ZAMB_ROCE: 15, ZAMB_ESPERA: 0.35,
  GOLPE_MIN: 0.65, GOLPE_MAX: 2.4, LEVANTA: 0.38, INMUNE: 0.55,
  PENDIENTE: 0.68,                                         // normal.y mínima para que sea piso (47°)
  PEGA: 4.2,                                               // velocidad hacia abajo que lo mantiene pegado a las bajadas
  MIEL: 0.45,
  TREPA: 0.34, TREPA_MIN: 0.32, TREPA_MAX: 1.6,            // s que tarda en subirse a un borde, y desde y hasta qué alto (m) llega
  RESBALA_MIN: 5, RESBALA_MAX: 17,                         // m/s: zambullirse cuesta abajo o en hielo sigue de panza mientras va rápido
};
const ESFERAS = [0.42, 0.85, 1.28];                        // altura de las tres esferas que hacen de cápsula
const CELDA = 6;

// ---------- matrices de 3x3 (por filas) ----------
export function matrizDe([rx = 0, ry = 0, rz = 0] = []) {  // Y · X · Z, como 'YXZ' de Three
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  return [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ];
}
function por(a, b, o) {
  const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = a, [b0, b1, b2, b3, b4, b5, b6, b7, b8] = b;
  o[0] = a0 * b0 + a1 * b3 + a2 * b6; o[1] = a0 * b1 + a1 * b4 + a2 * b7; o[2] = a0 * b2 + a1 * b5 + a2 * b8;
  o[3] = a3 * b0 + a4 * b3 + a5 * b6; o[4] = a3 * b1 + a4 * b4 + a5 * b7; o[5] = a3 * b2 + a4 * b5 + a5 * b8;
  o[6] = a6 * b0 + a7 * b3 + a8 * b6; o[7] = a6 * b1 + a7 * b4 + a8 * b7; o[8] = a6 * b2 + a7 * b5 + a8 * b8;
  return o;
}
const EJES = { x: 0, y: 1, z: 2 };
const _g = new Float64Array(9);
function giroEje(eje, a) {
  const c = Math.cos(a), s = Math.sin(a);
  if (eje === 0) { _g[0] = 1; _g[1] = 0; _g[2] = 0; _g[3] = 0; _g[4] = c; _g[5] = -s; _g[6] = 0; _g[7] = s; _g[8] = c; }
  else if (eje === 1) { _g[0] = c; _g[1] = 0; _g[2] = s; _g[3] = 0; _g[4] = 1; _g[5] = 0; _g[6] = -s; _g[7] = 0; _g[8] = c; }
  else { _g[0] = c; _g[1] = -s; _g[2] = 0; _g[3] = s; _g[4] = c; _g[5] = 0; _g[6] = 0; _g[7] = 0; _g[8] = 1; }
  return _g;
}

// ---------- cómo se mueve cada cosa ----------
// tipos de `mov`:
//   gira     { eje, vel, fase, acel?, max? }         da vueltas (acel: cada vez más rápido, hasta max)
//   pendulo  { eje, amp, per, fase }                  se hamaca
//   vaiven   { d: [x,y,z], per, fase, curva }         va y vuelve; curva: 'seno' | 'golpe' (sale rápido, vuelve lento)
//                                                     | 'prensa' (espera arriba, cae, aplasta y sube)
//   camino   { pts, per, fase, vel, gira: radio }     recorre una línea y al terminar vuelve a salir (bolas que ruedan)
//   aparece  { per, fase, esta }                      existe una parte del ciclo (esta: 0 a 1) y avisa antes de irse
//   pasa     { desde, dura, d: [x,y,z] }              pasa una sola vez, a la hora `desde`, y desaparece
//   falta    { l: [[desde, hasta]…] }                 está siempre, menos en esos ratos (c.k: segundos que le quedan o que lleva sin estar)
const DOSPI = Math.PI * 2;
const frac = (x) => x - Math.floor(x);
const suave = (k) => k * k * (3 - 2 * k);
function curva(tipo, k) {          // k: 0 a 1 dentro del ciclo → 0 a 1 de recorrido
  if (tipo === 'golpe') return k < 0.45 ? 0 : k < 0.52 ? suave((k - 0.45) / 0.07) : k < 0.66 ? 1 : k < 0.96 ? 1 - suave((k - 0.66) / 0.3) : 0;
  if (tipo === 'prensa') { if (k < 0.42) return 0; if (k < 0.5) { const q = (k - 0.42) / 0.08; return q * q; } return k < 0.68 ? 1 : k < 0.98 ? 1 - suave((k - 0.68) / 0.3) : 0; }
  return 0.5 - 0.5 * Math.cos(k * DOSPI);
}

/** Acomoda el cuerpo i a la hora t (posición, giro y velocidades). Devuelve el cuerpo; c.hay = false si ahora no está. */
export function ponerCuerpo(M, i, t) {
  const c = M.cuerpos[i];
  if (c.fijo) { if (c.cae !== undefined) c.hay = !(M.caidas.get(i) <= t); return c; }
  if (c.t === t) return c;
  c.t = t;
  const m = c.mov;
  c.hay = true;
  c.vx = c.vy = c.vz = c.w = 0;
  c.px = c.p[0]; c.py = c.p[1]; c.pz = c.p[2];
  switch (m.tipo) {
    case 'gira': {
      let a = m.fase + m.vel * t, w = m.vel;
      if (m.acel) {
        const s = Math.sign(m.vel) || 1, tope = (m.max - Math.abs(m.vel)) / m.acel, ta = Math.min(t, tope);
        w = m.vel + s * m.acel * ta;
        a = m.fase + m.vel * ta + s * 0.5 * m.acel * ta * ta + (t > tope ? w * (t - tope) : 0);
      }
      c.w = w; c.ang = a;
      por(c.B, giroEje(c.eje, a), c.R);
      break;
    }
    case 'pendulo': {
      const w = DOSPI / m.per, q = w * t + m.fase;
      c.ang = m.amp * Math.sin(q); c.w = m.amp * w * Math.cos(q);
      por(c.B, giroEje(c.eje, c.ang), c.R);
      break;
    }
    case 'vaiven': {
      const f = t / m.per + m.fase, k = curva(m.curva, frac(f)), k2 = curva(m.curva, frac(f - 0.01 / m.per)), v = (k - k2) / 0.01;
      c.px += m.d[0] * k; c.py += m.d[1] * k; c.pz += m.d[2] * k;
      c.vx = m.d[0] * v; c.vy = m.d[1] * v; c.vz = m.d[2] * v;
      c.k = k;
      break;
    }
    case 'camino': {
      const k = frac(t / m.per + m.fase) * m.per * m.vel;       // metros recorridos desde que salió
      c.hay = k < m.largo;
      if (!c.hay) { c.py = -500; break; }
      let s = 0; while (s < m.tramos.length - 1 && k > m.tramos[s].hasta) s++;
      const T = m.tramos[s], q = (k - T.desde) / (T.hasta - T.desde);
      c.px = T.a[0] + (T.b[0] - T.a[0]) * q; c.py = T.a[1] + (T.b[1] - T.a[1]) * q; c.pz = T.a[2] + (T.b[2] - T.a[2]) * q;
      c.vx = T.u[0] * m.vel; c.vy = T.u[1] * m.vel; c.vz = T.u[2] * m.vel;
      if (m.gira) { por(T.B, giroEje(0, -k / m.gira), c.R); }   // rueda sobre el piso (solo se ve: en el choque es una esfera)
      break;
    }
    case 'aparece': {
      const k = frac(t / m.per + m.fase);
      c.hay = k < m.esta; c.k = k / m.esta;                     // c.k: 0 a 1 de su vida (cerca de 1 titila)
      break;
    }
    case 'pasa': {
      const k = (t - m.desde) / m.dura;
      c.hay = k >= 0 && k < 1;
      if (!c.hay) { c.py = -500; break; }
      c.px += m.d[0] * k; c.py += m.d[1] * k; c.pz += m.d[2] * k;
      c.vx = m.d[0] / m.dura; c.vy = m.d[1] / m.dura; c.vz = m.d[2] / m.dura;
      break;
    }
    case 'falta': {
      c.k = 99;
      for (const [a, b] of m.l) { if (t >= b) continue; c.hay = t < a; c.k = c.hay ? a - t : t - a; break; }
      break;
    }
  }
  return c;
}

// ---------- armar el mundo ----------
/**
 * R: { cuerpos: [{ p, r, mov, partes: [{ f: 'caja'|'esfera'|'cilindro'|'capsula', p, d, r, ... }], cae, puerta }], vacio, zonas }
 * d: caja [ancho, alto, largo] · esfera [radio] · cilindro y cápsula [radio, alto] (parados sobre su eje Y)
 * Marcas de cada parte: golpe (fuerza con la que te tira), rebote (velocidad con la que te despide), cinta [x, z] (m/s),
 * hielo, miel, aplasta, solido: false (solo se ve), trampolin (velocidad hacia arriba)
 */
export function crearMundo(R) {
  const M = { cuerpos: [], partes: [], celdas: new Map(), sello: 0, vacio: R.vacio ?? -12, zonas: R.zonas || [], caidas: new Map(), rotas: new Set(), recorrido: R };
  R.cuerpos.forEach((q, i) => {
    const B = matrizDe(q.r);
    const c = {
      i, p: q.p || [0, 0, 0], B, R: Float64Array.from(B), fijo: !q.mov, mov: q.mov ? { fase: 0, curva: 'seno', ...q.mov } : null, eje: EJES[q.mov?.eje] ?? 1,
      px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, w: 0, ang: 0, k: 0, t: NaN, hay: true, cae: q.cae, puerta: q.puerta, partes: [],
    };
    [c.px, c.py, c.pz] = c.p;
    c.ax = B[c.eje]; c.ay = B[3 + c.eje]; c.az = B[6 + c.eje];
    if (c.mov?.tipo === 'camino') prepararCamino(c.mov);
    M.cuerpos.push(c);
    for (const parte of q.partes) {
      if (parte.solido === false) continue;
      const s = { c: i, f: parte.f === 'caja' ? 0 : parte.f === 'esfera' ? 1 : parte.f === 'cilindro' ? 2 : 3, p: parte.p || [0, 0, 0], L: parte.r ? matrizDe(parte.r) : null, sello: 0, v: parte };
      if (s.f === 0) { s.hx = parte.d[0] / 2; s.hy = parte.d[1] / 2; s.hz = parte.d[2] / 2; } else { s.rad = parte.d[0]; s.h = (parte.d[1] || 0) / 2; }
      s.alcance = s.f === 0 ? Math.hypot(s.hx, s.hy, s.hz) : s.f === 1 ? s.rad : Math.hypot(s.rad, s.h);
      s.idx = M.partes.length;
      M.partes.push(s); c.partes.push(s.idx);
      anotar(M, c, s);
    }
  });
  return M;
}
function prepararCamino(m) {
  let largo = 0;
  m.tramos = [];
  for (let k = 1; k < m.pts.length; k++) {
    const a = m.pts[k - 1], b = m.pts[k], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d];
    m.tramos.push({ a, b, u, desde: largo, hasta: largo + d, B: matrizDe([0, Math.atan2(-u[0], -u[2]), 0]) });
    largo += d;
  }
  m.largo = largo;
}
const clave = (i, j) => i * 8192 + j;
function meter(M, idx, x0, x1, z0, z1) {
  for (let i = Math.floor(x0 / CELDA); i <= Math.floor(x1 / CELDA); i++) for (let j = Math.floor(z0 / CELDA); j <= Math.floor(z1 / CELDA); j++) {
    const k = clave(i, j);
    let l = M.celdas.get(k); if (!l) M.celdas.set(k, l = []);
    if (l[l.length - 1] !== idx) l.push(idx);
  }
}
// zonas que toca una parte en todo su recorrido, con el margen del corredor
function anotar(M, c, s) {
  const m = c.mov, G = MOV.RADIO + 0.35;
  const [lx, ly, lz] = s.p;
  const caja = (R, px, pz) => {
    const x = R[0] * lx + R[1] * ly + R[2] * lz + px, z = R[6] * lx + R[7] * ly + R[8] * lz + pz;
    let ex = s.alcance, ez = s.alcance;
    if (s.f === 0) {
      const Q = s.L ? por(R, s.L, []) : R;
      ex = Math.abs(Q[0]) * s.hx + Math.abs(Q[1]) * s.hy + Math.abs(Q[2]) * s.hz;
      ez = Math.abs(Q[6]) * s.hx + Math.abs(Q[7]) * s.hy + Math.abs(Q[8]) * s.hz;
    }
    return [x - ex, x + ex, z - ez, z + ez];
  };
  if (!m || m.tipo === 'aparece' || m.tipo === 'falta') { const b = caja(c.B, c.p[0], c.p[2]); meter(M, s.idx, b[0] - G, b[1] + G, b[2] - G, b[3] + G); return; }
  if (m.tipo === 'camino') {
    for (const T of m.tramos) {
      const n = Math.ceil((T.hasta - T.desde) / 3);
      for (let k = 0; k <= n; k++) { const q = k / n, x = T.a[0] + (T.b[0] - T.a[0]) * q, z = T.a[2] + (T.b[2] - T.a[2]) * q, r = s.alcance + G + 1.5; meter(M, s.idx, x - r, x + r, z - r, z + r); }
    }
    return;
  }
  const b = [Infinity, -Infinity, Infinity, -Infinity], N = 48;
  const t0 = m.tipo === 'pasa' ? m.desde : 0, vueltas = m.tipo === 'pasa' ? m.dura * 0.9999 : m.tipo === 'gira' ? DOSPI / Math.max(0.01, Math.abs(m.vel)) : m.per;
  for (let k = 0; k <= N; k++) {
    c.t = NaN;
    const tipo = m.acel; m.acel = 0;                          // la vuelta entera, sin la aceleración
    ponerCuerpo(M, c.i, t0 + (vueltas * k) / N);
    m.acel = tipo;
    const e = caja(c.R, c.px, c.pz);
    b[0] = Math.min(b[0], e[0]); b[1] = Math.max(b[1], e[1]); b[2] = Math.min(b[2], e[2]); b[3] = Math.max(b[3], e[3]);
  }
  c.t = NaN;
  meter(M, s.idx, b[0] - G, b[1] + G, b[2] - G, b[3] + G);
}

// ---------- corredor ----------
export const PIE = 0, ZAMBULLIDA = 1, GOLPEADO = 2, LEVANTA = 3, APLASTADO = 4, TREPA = 5;
export function crearCorredor(x = 0, y = 0, z = 0, rumbo = 0) {
  return {
    x, y, z, vx: 0, vy: 0, vz: 0, rumbo, modo: PIE, tModo: 0, piso: false, suelo: -1, sueloIdx: -1, tAire: 0, tSalto: 9, tZamb: 9, subiendo: false,
    inmune: 0, espera: 0, freno: 1, hielo: false, miel: false, ev: [], giraX: 0, giraZ: 1,
    svx: 0, svy: 0, svz: 0, cx: 0, cz: 0, nsx: 0, nsy: 1, nsz: 0, trH: 0, trX: 0, trZ: 0, trS: 0, resbala: false,
  };
}
export function reaparecer(j, x, y, z, rumbo = 0) {
  Object.assign(j, { x, y, z, vx: 0, vy: 0, vz: 0, rumbo, modo: PIE, tModo: 0, piso: false, suelo: -1, tAire: 0, tSalto: 9, tZamb: 9, subiendo: false, inmune: 1, espera: 0, resbala: false });
}
export function golpear(j, vx, vy, vz) {
  j.modo = GOLPEADO; j.tModo = 0; j.piso = false; j.subiendo = false;
  j.vx = vx; j.vy = vy; j.vz = vz;
  const h = Math.hypot(vx, vz) || 1; j.giraX = vx / h; j.giraZ = vz / h;
}

// punto más cercano de la superficie: deja la normal (del obstáculo al corredor) y cuánto se mete
let nx = 0, ny = 0, nz = 0, prof = 0, tx = 0, ty = 0, tz = 0;
const _Q = new Float64Array(9);
function tocar(c, s, x, y, z, r) {
  const R = c.R;
  let dx = x - c.px, dy = y - c.py, dz = z - c.pz;
  // al espacio del cuerpo y de la parte
  let lx = R[0] * dx + R[3] * dy + R[6] * dz - s.p[0], ly = R[1] * dx + R[4] * dy + R[7] * dz - s.p[1], lz = R[2] * dx + R[5] * dy + R[8] * dz - s.p[2];
  const a = s.alcance + r;
  if (lx > a || lx < -a || ly > a || ly < -a || lz > a || lz < -a) return false;
  const L = s.L;
  if (L) { const ax = L[0] * lx + L[3] * ly + L[6] * lz, ay = L[1] * lx + L[4] * ly + L[7] * lz, az = L[2] * lx + L[5] * ly + L[8] * lz; lx = ax; ly = ay; lz = az; }
  let ox, oy, oz;                                              // normal en el espacio de la parte
  if (s.f === 0) {
    const { hx, hy, hz } = s;
    const qx = lx < -hx ? -hx : lx > hx ? hx : lx, qy = ly < -hy ? -hy : ly > hy ? hy : ly, qz = lz < -hz ? -hz : lz > hz ? hz : lz;
    ox = lx - qx; oy = ly - qy; oz = lz - qz;
    const d2 = ox * ox + oy * oy + oz * oz;
    if (d2 > r * r) return false;
    if (d2 > 1e-10) { const d = Math.sqrt(d2); ox /= d; oy /= d; oz /= d; prof = r - d; } else {
      const ex = hx - Math.abs(lx), ey = hy - Math.abs(ly), ez = hz - Math.abs(lz);  // el centro quedó adentro: sale por la cara más cercana
      ox = oy = oz = 0;
      if (ey <= ex && ey <= ez) { oy = ly < 0 ? -1 : 1; prof = r + ey; } else if (ex <= ez) { ox = lx < 0 ? -1 : 1; prof = r + ex; } else { oz = lz < 0 ? -1 : 1; prof = r + ez; }
    }
  } else if (s.f === 2) {
    const q = Math.hypot(lx, lz), h = s.h, R0 = s.rad;
    if (q > R0 + r || Math.abs(ly) > h + r) return false;
    const ux = q > 1e-6 ? lx / q : 1, uz = q > 1e-6 ? lz / q : 0;
    if (q <= R0 && Math.abs(ly) <= h) {
      const er = R0 - q, eh = h - Math.abs(ly);
      if (eh <= er) { ox = oz = 0; oy = ly < 0 ? -1 : 1; prof = r + eh; } else { ox = ux; oz = uz; oy = 0; prof = r + er; }
    } else {
      const qr = Math.min(q, R0), qy = Math.max(-h, Math.min(h, ly)), er = q - qr, ey = ly - qy, d = Math.hypot(er, ey);
      if (d > r) return false;
      if (d < 1e-6) return false;
      ox = (ux * er) / d; oz = (uz * er) / d; oy = ey / d; prof = r - d;
    }
  } else {
    const qy = s.f === 3 ? Math.max(-s.h, Math.min(s.h, ly)) : 0, ey = ly - qy, d = Math.hypot(lx, ey, lz), R0 = s.rad;
    if (d > R0 + r) return false;
    if (d > 1e-6) { ox = lx / d; oy = ey / d; oz = lz / d; } else { ox = 0; oy = 1; oz = 0; }
    prof = R0 + r - d;
  }
  if (L) { const ax = L[0] * ox + L[1] * oy + L[2] * oz, ay = L[3] * ox + L[4] * oy + L[5] * oz, az = L[6] * ox + L[7] * oy + L[8] * oz; ox = ax; oy = ay; oz = az; }
  nx = R[0] * ox + R[1] * oy + R[2] * oz; ny = R[3] * ox + R[4] * oy + R[5] * oz; nz = R[6] * ox + R[7] * oy + R[8] * oz;
  tx = x - nx * (r - prof); ty = y - ny * (r - prof); tz = z - nz * (r - prof);   // punto de contacto
  return true;
}
// velocidad de la superficie del cuerpo en el punto (tx, ty, tz)
let ux = 0, uy = 0, uz = 0;
function velocidadEn(c, s) {
  ux = c.vx; uy = c.vy; uz = c.vz;
  if (c.w) {
    const dx = tx - c.px, dy = ty - c.py, dz = tz - c.pz, w = c.w;
    ux += w * (c.ay * dz - c.az * dy); uy += w * (c.az * dx - c.ax * dz); uz += w * (c.ax * dy - c.ay * dx);
  }
  const k = s.v.cinta;
  if (k) { const R = c.R; ux += R[0] * k[0] + R[2] * k[1]; uy += R[3] * k[0] + R[5] * k[1]; uz += R[6] * k[0] + R[8] * k[1]; }
}

/**
 * Dos corredores que se tocan: se separan y se pasan la velocidad, así el que viene lanzado empuja al que está quieto y el
 * que se zambulle contra otro lo hace saltar. Cada uno calcula solo lo suyo. (ox, oy, oz) y (ovx, ovz): lugar y velocidad del otro.
 */
export function empujar(j, ox, oy, oz, ovx, ovz, oModo = PIE) {
  const x = j.x - ox, z = j.z - oz, d = Math.hypot(x, z);
  if (d > 0.84 || Math.abs(j.y - oy) > 1.3 || j.modo === TREPA || j.modo === APLASTADO) return 0;
  const ax = d > 0.01 ? x / d : 1, az = d > 0.01 ? z / d : 0, f = (0.84 - d) * 0.24;
  j.x += ax * f; j.z += az * f;
  const v = (ovx - j.vx) * ax + (ovz - j.vz) * az;            // a qué velocidad se vienen encima
  if (v < 2.4 || j.modo === GOLPEADO) return 0;
  const fuerte = oModo === ZAMBULLIDA && v > 5, k = Math.min(9, v * (fuerte ? 0.95 : 0.55));
  j.vx += ax * k; j.vz += az * k;
  if (fuerte && j.inmune <= 0) { j.vy = Math.max(j.vy, 3.4); j.piso = false; j.cx = j.cz = 0; j.saltado = true; j.inmune = 0.4; }
  j.ev.push('choca', Math.min(1, v / 11));
  return v;
}

const _cerca = [];
export function cercanas(M, x, z) {
  _cerca.length = 0;
  const l = M.celdas.get(clave(Math.floor(x / CELDA), Math.floor(z / CELDA)));
  return l || _cerca;
}

/** Un paso del corredor. ent: { x, z } hacia dónde quiere ir (mundo, largo 0 a 1), salta y zambulle (apretó recién), aprieta (tiene apretado saltar), lento (lo agarraron) */
export function mover(M, j, ent, t, dt) {
  j.ev.length = 0;
  j.tModo += dt;
  if (j.inmune > 0) j.inmune -= dt;
  if (j.espera > 0) j.espera -= dt;
  j.tSalto = ent.salta ? 0 : j.tSalto + dt;
  j.tZamb = ent.zambulle ? 0 : j.tZamb + dt;
  j.tAire = j.piso ? 0 : j.tAire + dt;

  // subiéndose a un borde: va derecho a su lugar, sin chocar con nada
  if (j.modo === TREPA) {
    const s = M.partes[j.trS], c = M.cuerpos[s.c], k0 = Math.min(1, (j.tModo - dt) / MOV.TREPA), k1 = Math.min(1, j.tModo / MOV.TREPA);
    const sube = (k) => suave(Math.min(1, k / 0.72)), va = (k) => suave(Math.max(0, (k - 0.45) / 0.55));
    ponerCuerpo(M, s.c, t); tx = j.x; ty = j.y; tz = j.z; velocidadEn(c, s);
    j.y += j.trH * (sube(k1) - sube(k0)) + uy * dt; j.x += j.trX * (va(k1) - va(k0)) + ux * dt; j.z += j.trZ * (va(k1) - va(k0)) + uz * dt;
    j.vx = ux + j.trX * 3; j.vz = uz + j.trZ * 3; j.vy = uy; j.cx = ux; j.cz = uz;
    if (k1 >= 1 || !c.hay) { j.modo = PIE; j.tModo = 0; j.vy = 0; j.tAire = 0; j.saltado = false; }
    return j;
  }
  // cambios de modo
  if (j.modo === APLASTADO) { if (j.tModo > 1.1) { j.modo = LEVANTA; j.tModo = 0; j.inmune = MOV.INMUNE; } else { j.vx = j.vz = 0; } }
  if (j.modo === GOLPEADO && ((j.piso && j.tModo > MOV.GOLPE_MIN && Math.hypot(j.vx - j.svx, j.vz - j.svz) < 3.4) || j.tModo > MOV.GOLPE_MAX)) { j.modo = LEVANTA; j.tModo = 0; j.inmune = MOV.INMUNE + MOV.LEVANTA; }
  const venia = j.resbala; j.resbala = false;
  if (j.modo === ZAMBULLIDA && j.piso) {
    // de panza cuesta abajo o en el hielo: el peso lo sigue llevando, y saltando se sale
    const vx = j.vx - j.svx, vz = j.vz - j.svz, v = Math.hypot(vx, vz), baja = j.nsy < 0.985 && vx * j.nsx + vz * j.nsz > 0;
    if ((baja || j.hielo) && v > MOV.RESBALA_MIN) {
      j.resbala = true;
      if (j.tSalto < MOV.MEMORIA) { j.modo = PIE; j.tModo = 0; j.saltado = false; j.resbala = false; } else if (!venia) j.ev.push('resbala');
    }
  }
  if (j.modo === ZAMBULLIDA && j.piso && !j.resbala && j.tModo > MOV.ZAMB_MIN) { j.modo = LEVANTA; j.tModo = 0.14; j.espera = MOV.ZAMB_ESPERA; }
  if (j.modo === LEVANTA && j.tModo > MOV.LEVANTA) { j.modo = PIE; j.tModo = 0; }

  const mando = j.modo === PIE ? 1 : j.modo === LEVANTA ? 0.35 : 0;
  let largo = Math.hypot(ent.x, ent.z);
  const k = largo > 1 ? 1 / largo : 1;
  largo = Math.min(1, largo);
  const lento = (ent.lento || 1) * (j.miel ? MOV.MIEL : 1);
  const qx = ent.x * k * MOV.VEL * mando * lento, qz = ent.z * k * MOV.VEL * mando * lento;

  // velocidad de costado: se corrige la que lleva respecto del piso (así las plataformas y las cintas lo llevan)
  const bx = j.piso ? j.svx : j.cx, bz = j.piso ? j.svz : j.cz;
  let rx = j.vx - bx, rz = j.vz - bz;
  if (j.modo === PIE || j.modo === LEVANTA) {
    const dx = qx - rx, dz = qz - rz, d = Math.hypot(dx, dz);
    const frena = largo * mando < 0.05 || rx * qx + rz * qz < 0;
    let a = j.piso ? (frena ? MOV.FRENO : MOV.ACEL) : frena && largo < 0.05 ? MOV.FRENO_AIRE : MOV.ACEL_AIRE;
    if (j.piso && j.hielo) a *= 0.16;
    // en el aire no se frena lo que viene de un impulso si se sigue apuntando para ese lado
    const va = Math.hypot(rx, rz);
    if (!j.piso && va > MOV.VEL && rx * qx + rz * qz > 0) a *= 0.35;
    const m = Math.min(1, (a * dt) / (d || 1));
    rx += dx * m; rz += dz * m;
  } else if (j.resbala) {
    // el peso cuesta abajo, un poco de roce, y se dobla de a poco para donde se apunta
    rx += j.nsx * j.nsy * MOV.G * 1.05 * dt; rz += j.nsz * j.nsy * MOV.G * 1.05 * dt;
    const v = Math.hypot(rx, rz), q = Math.min(MOV.RESBALA_MAX, Math.max(0, v - (j.hielo ? 1.2 : 3.2) * dt));
    if (v > 0.1) { const lx = -rz / v, lz = rx / v, g = (ent.x * lx + ent.z * lz) * k * 1.5 * dt; rx = (rx / v + lx * g) * q; rz = (rz / v + lz * g) * q; j.rumbo = Math.atan2(-rx, -rz); }
  } else if (j.piso) {
    const v = Math.hypot(rx, rz), a = (j.modo === ZAMBULLIDA ? MOV.ZAMB_ROCE : 13) * (j.hielo ? 0.12 : 1), m = v > 0 ? Math.max(0, v - a * dt) / v : 0;
    rx *= m; rz *= m;
  }
  j.vx = rx + bx; j.vz = rz + bz;
  if (!j.piso) { const f = Math.exp(-1.2 * dt); j.cx *= f; j.cz *= f; }

  // rumbo: mira para donde va
  if (largo > 0.1 && mando > 0) {
    const q = Math.atan2(-ent.x, -ent.z);
    j.rumbo += Math.atan2(Math.sin(q - j.rumbo), Math.cos(q - j.rumbo)) * Math.min(1, 15 * dt);
  }

  // saltar y zambullirse
  if (j.modo === PIE && j.tSalto < MOV.MEMORIA && (j.piso || j.tAire < MOV.COYOTE) && !j.saltado) {
    j.vy = MOV.SALTO * (j.miel ? 0.8 : 1) + Math.max(0, j.svy);
    j.cx = j.svx; j.cz = j.svz;
    j.piso = false; j.subiendo = true; j.saltado = true; j.tSalto = 9;
    j.ev.push('salto');
  }
  if (j.subiendo && j.vy > 0 && ent.aprieta === false) { j.vy *= MOV.CORTE; j.subiendo = false; }
  if (j.tZamb < MOV.ZAMB_MEMORIA && j.modo === PIE && j.espera <= 0) {
    const sx = -Math.sin(j.rumbo), sz = -Math.cos(j.rumbo);
    const dx = largo > 0.2 ? ent.x * k : sx, dz = largo > 0.2 ? ent.z * k : sz, h = Math.hypot(dx, dz) || 1;
    j.modo = ZAMBULLIDA; j.tModo = 0; j.tZamb = 9;
    j.vx = (dx / h) * MOV.ZAMB_VEL * lento + (j.piso ? j.svx : j.cx); j.vz = (dz / h) * MOV.ZAMB_VEL * lento + (j.piso ? j.svz : j.cz);
    if (j.piso) { j.cx = j.svx; j.cz = j.svz; }
    j.vy = Math.max(j.vy, 0) * 0.35 + MOV.ZAMB_VY;
    j.piso = false; j.subiendo = false; j.saltado = true;
    j.rumbo = Math.atan2(-dx, -dz);
    j.ev.push('zambulle');
  }

  // peso, viento y a dónde llega
  const pegado = j.piso;
  if (pegado) j.vy = j.svy - MOV.PEGA; else j.vy = Math.max(-MOV.CAIDA_MAX, j.vy - MOV.G * dt);
  for (const q of M.zonas) if (Math.abs(j.x - q.p[0]) < q.d[0] / 2 && Math.abs(j.z - q.p[2]) < q.d[2] / 2 && j.y > q.p[1] && j.y < q.p[1] + q.d[1]) {
    // viento: empuja hasta su velocidad, más fuerte abajo
    if (q.v[1]) { const f = 1 - 0.75 * ((j.y - q.p[1]) / q.d[1]); if (j.vy < q.v[1]) { j.vy = Math.min(q.v[1], j.vy + (q.a * f + MOV.G) * dt); if (f > 0.35) j.piso = false; } }
    if (q.v[0]) j.vx += q.v[0] * dt * 6;
    if (q.v[2]) j.vz += q.v[2] * dt * 6;
  }
  j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;

  // choques: hasta 4 pasadas; en cada una se corrige contra lo que toque
  const antes = j.piso, vyAntes = j.vy;
  let piso = false, arriba = 0, abajo = false;
  j.hielo = false; j.miel = false;
  const lista = cercanas(M, j.x, j.z);
  const n = j.modo === ZAMBULLIDA || j.modo === GOLPEADO ? 2 : 3;
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    let toco = false;
    for (let q = 0; q < lista.length; q++) {
      const s = M.partes[lista[q]], c = M.cuerpos[s.c];
      ponerCuerpo(M, s.c, t);
      if (!c.hay || (c.puerta && M.rotas.has(s.c))) continue;
      for (let e = 0; e < n; e++) {
        if (!tocar(c, s, j.x, j.y + ESFERAS[e], j.z, MOV.RADIO)) continue;
        const v = s.v;
        velocidadEn(c, s);
        const fuerza = ux * nx + uy * ny + uz * nz, choca = -((j.vx - ux) * nx + (j.vy - uy) * ny + (j.vz - uz) * nz);
        if (c.puerta && c.puerta.falsa && ny < 0.5) { if (!M.simula) { M.rotas.add(s.c); j.ev.push('puerta', s.c); } continue; }
        // empujón que lo voltea
        if (v.golpe && j.inmune <= 0 && j.modo !== APLASTADO && ny < 0.75 && fuerza > 1.6 && choca > 2.2) {
          const f = v.golpe * (3.2 + fuerza * 0.95);
          let hx = nx, hz = nz; const h = Math.hypot(hx, hz);
          if (h > 0.15) { hx /= h; hz /= h; } else { hx = Math.sin(j.rumbo); hz = Math.cos(j.rumbo); }
          golpear(j, hx * f + ux * 0.2, Math.min(11, 5 + f * 0.32), hz * f + uz * 0.2);
          j.ev.push('golpe', Math.min(1, f / 16));
          j.x += nx * prof; j.y += Math.max(0, ny) * prof; j.z += nz * prof;
          return j;
        }
        if (v.aplasta && ny < -0.5 && fuerza < -0 && uy < -1 && (antes || piso) && j.modo !== APLASTADO) { j.modo = APLASTADO; j.tModo = 0; j.vx = j.vy = j.vz = 0; j.ev.push('aplasta'); return j; }
        if (j.modo === APLASTADO && ny < 0) continue;
        if (v.trampolin && ny > 0.5) {
          j.vy = v.trampolin; j.y += prof; j.piso = false; j.subiendo = false; j.saltado = true; j.tAire = 1;
          if (v.lanza) { j.vx = v.lanza[0]; j.vz = v.lanza[1]; }
          if (j.modo !== PIE) { j.modo = PIE; j.tModo = 0; }
          j.ev.push('trampolin', s.c);
          return j;
        }
        if (v.rebote && ny < 0.75) {
          const h = Math.hypot(nx, nz) || 1;
          j.vx = (nx / h) * v.rebote; j.vz = (nz / h) * v.rebote; j.vy = Math.max(j.vy, 3.6);
          j.x += (nx / h) * prof; j.z += (nz / h) * prof; j.piso = false;
          j.ev.push('rebote', s.c);
          toco = true; piso = false;
          continue;
        }
        toco = true;
        if (ny > MOV.PENDIENTE && e < 2) {
          j.y += prof / ny;
          const caia = j.vy - uy;
          if (!piso && !antes && caia < -3) j.ev.push('piso', Math.min(1, -caia / 20));
          piso = true; j.nsx = nx; j.nsy = ny; j.nsz = nz; j.suelo = s.c; j.sueloIdx = s.idx;
          j.svx = ux; j.svy = uy; j.svz = uz;
          if (v.hielo) j.hielo = true;
          if (v.miel) j.miel = true;
          if (c.cae !== undefined && !M.caidas.has(s.c)) j.ev.push('pisa', s.c);
          if (j.vy < uy) j.vy = uy;
        } else {
          if (!antes && !piso && Math.abs(ny) < 0.35 && j.vy < 4.5 && (j.modo === PIE || j.modo === ZAMBULLIDA) && c.cae === undefined && !c.puerta && !v.golpe && !v.aplasta && trepar(M, j, ent, s, t)) return j;
          j.x += nx * prof; j.y += ny * prof; j.z += nz * prof;
          if (choca > 0) { j.vx += nx * choca; j.vy += ny * choca; j.vz += nz * choca; }
          if (ny < -0.5) { arriba = Math.min(arriba, uy); j.subiendo = false; }
          // apretado entre algo que baja y el piso: sale para un costado
          if (ny < -0.5 && antes) abajo = true;
        }
      }
    }
    if (!toco) break;
  }
  j.piso = piso;
  if (piso) { j.saltado = false; j.subiendo = false; j.cx = j.svx; j.cz = j.svz; } else if (antes && vyAntes < 0) { j.vy = Math.max(j.vy, j.svy); j.cx = j.svx; j.cz = j.svz; j.svx = j.svy = j.svz = 0; } // se cayó de un borde: arranca sin velocidad hacia abajo
  if (abajo && arriba < -0.5) j.y = Math.max(j.y - 0.05, M.vacio);
  return j;
}

// ¿Se puede agarrar del borde de lo que está tocando? Tiene que ir para ese lado y haber piso arriba, a su alcance
function trepar(M, j, ent, s, t) {
  const h = Math.hypot(nx, nz), ax = -nx / h, az = -nz / h, quiere = j.modo === ZAMBULLIDA ? j.vx * ax + j.vz * az > -1 : ent.x * ax + ent.z * az > 0.35;
  if (!quiere) return false;
  const x = j.x + ax * 0.85, z = j.z + az * 0.85, top = pisoDebajo(M, x, j.y + MOV.TREPA_MAX + 0.35, z, t, MOV.TREPA_MAX + 0.35), sube = top - j.y;
  if (!(sube > MOV.TREPA_MIN && sube < MOV.TREPA_MAX)) return false;
  const px = nx, py = ny, pz = nz, pr = prof, libre = !choca(M, x, top + 1, z, 0.36, t);
  nx = px; ny = py; nz = pz; prof = pr;
  if (!libre) return false;
  j.modo = TREPA; j.tModo = 0; j.trH = sube + 0.02; j.trX = ax * 0.85; j.trZ = az * 0.85; j.trS = s.idx; j.vx = j.vy = j.vz = 0; j.piso = false; j.subiendo = false;
  j.rumbo = Math.atan2(-ax, -az);
  j.ev.push('trepa');
  return true;
}

/** Lo que hay debajo de un punto: altura del piso (o -Infinity). Para la sombra, los bots y dónde reaparecer. */
export function pisoDebajo(M, x, y, z, t, hasta = 14) {
  const lista = cercanas(M, x, z);
  let mejor = -Infinity;
  for (let q = 0; q < lista.length; q++) {
    const s = M.partes[lista[q]], c = M.cuerpos[s.c];
    ponerCuerpo(M, s.c, t);
    if (!c.hay || c.puerta) continue;
    // rayo hacia abajo contra la parte, en su espacio
    const Q = s.L ? por(c.R, s.L, _Q) : c.R, R = c.R;
    const wx = R[0] * s.p[0] + R[1] * s.p[1] + R[2] * s.p[2] + c.px, wy = R[3] * s.p[0] + R[4] * s.p[1] + R[5] * s.p[2] + c.py, wz = R[6] * s.p[0] + R[7] * s.p[1] + R[8] * s.p[2] + c.pz;
    const dx = x - wx, dy = y - wy, dz = z - wz;
    if (s.f === 0) {
      const o = [Q[0] * dx + Q[3] * dy + Q[6] * dz, Q[1] * dx + Q[4] * dy + Q[7] * dz, Q[2] * dx + Q[5] * dy + Q[8] * dz], d = [-Q[3], -Q[4], -Q[5]], h = [s.hx, s.hy, s.hz];
      let a = 0, b = hasta, si = true;
      for (let e = 0; e < 3 && si; e++) {
        if (Math.abs(d[e]) < 1e-9) { if (Math.abs(o[e]) > h[e]) si = false; continue; }
        let t0 = (-h[e] - o[e]) / d[e], t1 = (h[e] - o[e]) / d[e]; if (t0 > t1) { const w = t0; t0 = t1; t1 = w; }
        a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) si = false;
      }
      if (si && a < hasta) mejor = Math.max(mejor, y - a);
    } else {
      const r = Math.hypot(dx, dz);
      if (r < s.rad) { const alto = s.f === 1 ? Math.sqrt(s.rad * s.rad - r * r) : s.h, top = wy + alto; if (top <= y + 0.05 && y - top < hasta && (s.f === 1 || Math.abs(Q[4]) > 0.7)) mejor = Math.max(mejor, top); }
    }
  }
  return mejor;
}

/** ¿Hay algo sólido en una bola de radio r? (para que la cámara no quede adentro de una pared) */
export function choca(M, x, y, z, r, t) {
  const lista = cercanas(M, x, z);
  for (let q = 0; q < lista.length; q++) {
    const s = M.partes[lista[q]], c = M.cuerpos[s.c];
    if (s.v.golpe || c.puerta || c.cae !== undefined) continue;
    ponerCuerpo(M, s.c, t);
    if (c.hay && tocar(c, s, x, y, z, r)) return true;
  }
  return false;
}
