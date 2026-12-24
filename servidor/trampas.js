// Contra las trampas en la partida. Cada uno simula su personaje y sus tiros en el navegador, así que acá se revisa lo que
// una persona de verdad no puede hacer: ir más rápido de lo que se corre, volar, meterse abajo del piso, tirar a través de
// una pared o decir que una bala pegó donde no iba. Ante la duda se acepta: frenar a alguien que juega bien es peor.
// Lo que NO se puede saber desde el servidor: si apunta un programa, o si alguien modificó el dibujo para ver a los demás.
// Prueba (primero mira que a nadie que juega bien se lo frene): node tools/seguridad/partida.mjs
import { MOV } from '../public/js/movimiento.js';
import { AUTO } from '../public/js/autos.js';
import { GRID } from '../public/js/items.js';
import { superficie } from '../public/js/construccion.js';
import { Solidos } from '../public/js/colision.js';

// ---------- Moverse ----------
const RESTO = 30;                                      // m que se pueden juntar (la red llega a los saltos)
const VEL = { ground: 24, falling: 88, glider: 40 };   // m/s en total: el deslizamiento llega a 17, la picada a 72
const VEL_LADO = { ground: 24, falling: 38, glider: 38 }; // m/s en horizontal: el planeo llega a 31
const SOSTENIDA = 12.5, RESTO_LARGO = 80;              // a pie, un rato largo: el sprint es 9,5 y deslizarse más rápido se termina
const SUBE = 4.3;                                      // m sobre lo último que pisó: saltar (1,45) y trepar (2,15), con margen
const FLOTA = 1.2;                                     // s en el aire antes de exigir que baje
const HUNDIDO = 1.2;                                   // m abajo del terreno que se perdonan
const AUTO_RESTO = 90;                                 // m que puede juntar un auto: un corte de 2 s con turbo
const BAJA_PLANEO = 2.5;                               // m/s que baja por lo menos con el paracaídas (frenando son 4,8)

/**
 * Del bus se cae, con el paracaídas se puede ir y volver, y una vez en el piso ya no (salvo una vez después de cada salto en
 * un trampolín: dejarPlanear).
 */
export function siguienteEstado(actual, pide, p = null, now = 0) {
  if (actual === 'ground' && pide === 'glider' && p?.margen && now < p.margen.planea) { p.margen.planea = 0; return 'glider'; }
  if (actual === 'falling' || actual === 'glider') return ['falling', 'glider', 'ground'].includes(pide) ? pide : actual;
  return actual;
}

const nuevo = (p, now) => ({ m: RESTO, lado: RESTO, largo: RESTO_LARGO, extra: 0, t: now, base: p.pos[1], aire: 0, libre: 0, tope: Infinity, junta: 0, planea: 0 });

/** Un empujón (auto, explosión, una pieza que lo levanta) lo mueve más que corriendo: le suma metros y lo deja volar. */
export function darMargen(p, metros, now = Date.now()) {
  const m = p.margen || (p.margen = nuevo(p, now));
  m.extra = Math.max(m.extra, metros); m.libre = now + 8000;
}

/** Pisó un trampolín: sale volando y, por esta vez, puede abrir el paracaídas. */
export function dejarPlanear(p, now = Date.now()) {
  darMargen(p, 70, now);
  p.margen.tope = Infinity; p.margen.planea = now + 6000;
}

/** Al saltar del bus: en una PC trabada el bus se ve hasta un par de segundos atrasado, y se salta desde donde se lo ve. */
export function margenBus(p, now = Date.now()) {
  p.margen = nuevo(p, now);
  p.margen.m += 90; p.margen.lado += 90; p.margen.largo += 90;
  p.margen.junta = now + 3000;
}

// Lo que pisa en ese lugar (terreno, edificios, construcciones, agua o un auto), o -Infinity si está lejos del piso.
function pisa(room, [x, y, z]) {
  for (const a of room.autos) if (Math.abs(a.x - x) < 4 && Math.abs(a.z - z) < 4 && Math.abs(a.y - y) < 4) return y;
  let h = Math.max(MOV.AGUA, room.world.groundHeight(x, z, y + 0.3));
  // justo en un borde: el redondeo de la posición lo puede dejar del lado de afuera
  if (y - h > 0.9) for (const [dx, dz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) h = Math.max(h, room.world.groundHeight(x + dx, z + dz, y + 0.3));
  return h;
}

/**
 * ¿Puede haber ido hasta `q` haciendo `estado`? Devuelve null si está bien, o { por, a } si no: `a` es adónde devolverlo.
 * Guarda la cuenta en p.margen (null = empezar de nuevo desde donde está).
 */
export function revisarMovimiento(room, p, q, estado, now) {
  const m = p.margen || (p.margen = nuevo(p, now)), dt = Math.max(0, now - m.t) / 1000, pasa = Math.min(3, dt);
  m.t = now;
  if (dt > 0.3) m.junta = now + 500; // hubo un corte: lo que se movió mientras tanto llega todo junto ahora
  const tope = (n, max) => (now < m.junta ? n : Math.min(max, n));
  m.m = tope(m.m, RESTO) + (VEL[p.state] || 24) * pasa;
  m.lado = tope(m.lado, RESTO) + (VEL_LADO[p.state] || 24) * pasa;
  m.largo = tope(m.largo, RESTO_LARGO) + (estado === 'ground' ? SOSTENIDA : VEL_LADO[estado]) * pasa;
  const w = room.world, dy = q[1] - p.pos[1], lado = Math.hypot(q[0] - p.pos[0], q[2] - p.pos[2]);
  // caer a pie (de un techo o una construcción) puede ser más rápido que correr: hacia abajo cuenta la mitad
  const d = Math.hypot(lado, p.state === 'ground' && dy < 0 ? dy * 0.4 : dy);
  if (d > m.m + m.extra || lado > m.lado + m.extra || lado > m.largo + m.extra) return { por: 'rápido', a: p.pos };
  if (q[1] < w.terrainHeight(q[0], q[2]) - HUNDIDO) return { por: 'hundido', a: p.pos };

  const piso = pisa(room, q);
  if (estado !== 'ground') {
    // cayendo del bus: no se sube, y aunque planee tiene que ir bajando
    if (m.tope === Infinity) m.tope = p.pos[1] + 15;
    m.tope = Math.min(m.tope, q[1] + 15) - BAJA_PLANEO * Math.min(0.25, dt);
    if (q[1] > m.tope) return { por: 'planea', a: [p.pos[0], Math.max(pisa(room, p.pos), p.pos[1] - 2), p.pos[2]] };
    m.base = q[1]; m.aire = 0;
  } else if (q[1] - piso < 0.9) {
    m.base = q[1]; m.aire = 0;
    if (now > m.libre - 5000) m.libre = 0; // recién empujado puede llegar todavía una posición de antes, en el piso
  }
  else {
    // en el aire: sube lo que da un salto y trepar, y después cae. El tiempo se cuenta de a poco por mensaje, así un corte
    // de la red en pleno salto no parece un vuelo
    m.aire += Math.min(0.25, dt);
    const baja = Math.max(0, m.aire - FLOTA);
    if (now > m.libre && q[1] > m.base + SUBE - 6 * baja * baja) {
      const y = Math.max(pisa(room, p.pos), p.pos[1] - 1.5);
      m.base = y - SUBE; m.aire = FLOTA;
      return { por: 'vuela', a: [p.pos[0], +y.toFixed(2), p.pos[2]] };
    }
    if (now <= m.libre) { m.base = q[1]; m.aire = 0; }
  }
  const usa = Math.min(m.extra, Math.max(0, d - RESTO / 2)); // lo del empujón se gasta con los pasos largos
  m.extra -= m.extra && now > m.libre ? m.extra : usa;
  m.m -= d - usa; m.lado -= Math.max(0, lado - usa); m.largo -= Math.max(0, lado - usa);
  return null;
}

/** Los autos: de a poco juntan metros a un poco más que la velocidad con turbo, y los gastan al moverse. */
export function autoValido(a, d, now) {
  const m = a.margen || (a.margen = { m: AUTO_RESTO, t: now });
  m.m = Math.min(AUTO_RESTO, m.m + AUTO.TURBO_MAX * 1.3 * Math.max(0, now - m.t) / 1000);
  m.t = now;
  if (d > m.m) return false;
  m.m -= d;
  return true;
}

/** ¿Está en el aire según la última revisión? (para el daño por caída, aunque el navegador no lo diga) */
export const enElAire = (p) => !!p.margen && p.margen.aire > 0.2;

// ---------- Tirar ----------
const HISTORIA = 900; // ms: lo que se demora en verse a los demás (se dibujan un poco atrasados) más la red

/** Se llama seguido (en cada tick) para acordarse de dónde estuvo cada uno hace un instante. */
export function anotarLugar(p, now) {
  const h = p.hist || (p.hist = []);
  h.unshift({ t: now, p: p.pos });
  while (h.length > 10) h.pop();
}
const lugares = (p, now) => [p.pos, ...(p.hist || []).filter((h) => now - h.t <= HISTORIA && h.p !== p.pos).map((h) => h.p)];

// Tramo de la recta a + d·t que pasa por una caja: [t0, t1] dentro de 0 a 1, o null. m: se achica la caja esos metros.
function tramo(a, d, x0, y0, z0, x1, y1, z1, m) {
  let t0 = 0, t1 = 1;
  for (let e = 0; e < 3; e++) {
    const lo = (e === 0 ? x0 : e === 1 ? y0 : z0) + m, hi = (e === 0 ? x1 : e === 1 ? y1 : z1) - m;
    if (Math.abs(d[e]) < 1e-9) { if (a[e] <= lo || a[e] >= hi) return null; continue; }
    const p = (lo - a[e]) / d[e], q = (hi - a[e]) / d[e];
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    if (t0 >= t1) return null;
  }
  return [t0, t1];
}
function tramoCilindro(a, d, s) {
  const r = s.r * 0.93, ox = a[0] - s.x, oz = a[2] - s.z; // en el navegador es un prisma de 10 lados: apenas más angosto
  const A = d[0] * d[0] + d[2] * d[2], B = ox * d[0] + oz * d[2], C = ox * ox + oz * oz - r * r;
  let t0 = 0, t1 = 1;
  if (A < 1e-9) { if (C >= 0) return false; } else {
    const D = B * B - A * C;
    if (D <= 0) return false;
    t0 = Math.max(0, (-B - Math.sqrt(D)) / A); t1 = Math.min(1, (-B + Math.sqrt(D)) / A);
  }
  if (Math.abs(d[1]) > 1e-9) { const p = (s.y0 - a[1]) / d[1], q = (s.y1 - a[1]) / d[1]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } else if (a[1] <= s.y0 || a[1] >= s.y1) return false;
  return t0 < t1;
}

/**
 * ¿Pasa una bala derecho de a hasta b? La frenan el terreno, los edificios y lo construido antes de `antes` (ms); los
 * vidrios no, y los árboles y las rocas tampoco (su forma dibujada no es exactamente la de choque).
 */
export function pasaBala(world, a, b, antes = Infinity) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(L / 8));
  for (let k = 0; k < n; k++) {
    const p = a.map((c, e) => c + (b[e] - c) * (k / n)), d = a.map((c, e) => (b[e] - c) / n);
    const mx = p[0] + d[0] / 2, mz = p[2] + d[2] / 2, medio = Math.hypot(d[0], d[2]) / 2 + 0.05;
    for (let j = 1; j <= 4; j++) if (p[1] + d[1] * j / 4 < world.terrainHeight(p[0] + d[0] * j / 4, p[2] + d[2] * j / 4) - 0.2) return false;
    let libre = true;
    world.sol.near(mx, mz, medio, (s) => {
      if (!libre || s.dead || s.vidrio) return;
      if (s.cyl) { if (tramoCilindro(p, d, s)) libre = false; return; }
      const t = tramo(p, d, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1, 0.01);
      if (!t) return;
      // rampas y escaleras: adentro de la caja, solo frena lo que está debajo de la cara inclinada
      if (s.up && t.every((q) => p[1] + d[1] * q > Solidos.topAt(s, p[0] + d[0] * q, p[2] + d[2] * q) - 0.02)) return;
      libre = false;
    });
    // una puerta cerrada también la frena, si no se cerró recién (el que tira pudo verla abierta)
    world.puertas.cerca(mx, mz, medio + 0.1, (h) => {
      if (h.a || h.cambio > antes) return;
      const c = h.cajas[0];
      if (tramo(p, d, c.minX, c.minY, c.minZ, c.maxX, c.maxY, c.maxZ, 0.01)) libre = false;
    });
    if (!libre) return false;
    if (!world.structs.size) continue;
    const vistas = new Set();
    world.structsCerca(mx, mz, medio + 0.2, (s) => {
      if (!libre || vistas.has(s) || s.born > antes) return;
      vistas.add(s);
      if (s.type === 'pared') { if (s.boxes.some((w) => tramo(p, d, w.minX, w.minY, w.minZ, w.maxX, w.maxY, w.maxZ, 0.01))) libre = false; return; }
      // piso, rampa o techo: si cruza la superficie de un lado al otro
      const c = tramo(p, d, s.i * GRID, -1e4, s.j * GRID, (s.i + 1) * GRID, 1e4, (s.j + 1) * GRID, 0.01);
      if (!c) return;
      const pasos = Math.max(1, Math.ceil(L / n * (c[1] - c[0]) / 0.4));
      let lado = 0;
      for (let j = 0; j <= pasos && libre; j++) {
        const q = c[0] + (c[1] - c[0]) * j / pasos, h = superficie(s, p[0] + d[0] * q, p[2] + d[2] * q);
        const este = h === null ? 0 : Math.sign(p[1] + d[1] * q - h);
        if (lado && este && este !== lado) libre = false;
        lado = este;
      }
    });
    if (!libre) return false;
  }
  return true;
}

const OJOS = [[0, 1.75], [0.8, 1.95], [-0.8, 1.95], [0, 1.1], [0.8, 1.35], [-0.8, 1.35]]; // [al costado, alto]: la cabeza y la cámara, parado o agachado
const CUERPO = [[0, 1.2], [0, 1.95], [0.35, 1.3], [-0.35, 1.3], [0, 0.5]];

/** ¿`a` puede tener a la vista a `b`, ahora o hace un instante? */
export function seVen(room, a, b, now) {
  const w = room.world, antes = now - 600;
  for (const de of lugares(a, now).slice(0, 2)) for (const hasta of lugares(b, now)) {
    const D = Math.hypot(hasta[0] - de[0], hasta[2] - de[2]) || 1, lx = -(hasta[2] - de[2]) / D, lz = (hasta[0] - de[0]) / D;
    const en = (p, [l, h]) => [p[0] + lx * l, p[1] + h, p[2] + lz * l];
    const cabeza = en(de, OJOS[0]);
    for (const o of OJOS) {
      const ojo = en(de, o);
      if (o[0] && !pasaBala(w, cabeza, ojo, antes)) continue; // la cámara no se mete en una pared
      for (const c of CUERPO) if (pasaBala(w, ojo, en(hasta, c), antes)) return true;
    }
  }
  return false;
}

/** ¿El cuerpo de `b` pudo estar en el punto donde pegó una bala que viaja? */
export function estabaAhi(b, at, now) {
  const margen = b.auto || b.state !== 'ground' ? 6 : 2.6; // en auto o cayendo hace varios metros entre un lugar anotado y el otro
  return lugares(b, now).some((p) => Math.hypot(p[0] - at[0], at[1] - Math.max(p[1], Math.min(p[1] + 2, at[1])), p[2] - at[2]) <= margen);
}

/** ¿La boca del arma puede estar ahí? (la posición que se conoce atrasa hasta 1/15 s) */
export function bocaValida(room, p, from, now) {
  const d = Math.hypot(from[0] - p.pos[0], from[1] - Math.max(p.pos[1], Math.min(p.pos[1] + 2, from[1])), from[2] - p.pos[2]);
  return d <= 2.2 || (d <= 3.8 && pasaBala(room.world, [p.pos[0], p.pos[1] + 1.5, p.pos[2]], from, now - 600));
}

/** Balas y cohetes: ¿pudo llegar a `at` el tiro `o` ({ from, v, t }) con la caída del arma y sin atravesar nada? */
export function vueloValido(room, o, at, def, now) {
  const v = Math.hypot(...o.v);
  if (v < def.vel * 0.95 || v > def.vel * 1.03) return false;
  const hasta = Math.min(def.range / def.vel + 0.3, (now - o.t) / 1000 * 1.15 + 0.3), cae = def.cae || 0;
  const en = (t) => [o.from[0] + o.v[0] * t, o.from[1] + o.v[1] * t - cae * t * t / 2, o.from[2] + o.v[2] * t];
  // el momento en que pasó más cerca de `at` (la caída casi no cambia la distancia recorrida)
  const t = Math.max(0, Math.min(hasta, at.reduce((s, c, e) => s + (c - o.from[e]) * o.v[e], 0) / (v * v)));
  if (Math.hypot(...en(t).map((c, e) => c - at[e])) > 1 + 0.012 * v * t) return false;
  const llega = Math.max(0, t - 1.2 / v), n = Math.max(1, Math.ceil(llega * v / (cae ? 24 : 100)));
  for (let k = 0; k < n; k++) if (!pasaBala(room.world, en(llega * k / n), en(llega * (k + 1) / n), o.t - 300)) return false;
  return true;
}
