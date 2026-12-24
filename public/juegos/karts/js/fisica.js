// Manejo del kart, compartido por el navegador (el propio) y el servidor (los bots). Sin Three.js.
//
// Ángulos: `ang` es el rumbo (0 = +z, crece hacia +x: hacia la izquierda del que maneja, porque x crece a su izquierda mirando
// a +z). `dir` del volante: -1 izquierda, +1 derecha.
// Derrape: apretar saltar mientras se dobla; mientras dura, el kart va de costado, la curva se abre o se cierra con el
// volante y se junta carga. Al soltar, la carga da un turbo (3 niveles).
import { angDif, RADIO_KART, PISOS } from './pista.js';

export const G = 26;
export const CARGA = [0.75, 1.75, 3.0];           // segundos de derrape para cada nivel
export const TURBO_DERRAPE = [0.65, 1.15, 1.9];   // cuánto dura el turbo de cada nivel
export const CILINDRADAS = { tranqui: { nombre: 'Tranqui', vel: 0.86 }, normal: { nombre: 'Normal', vel: 1 }, rapido: { nombre: 'A fondo', vel: 1.14 } };
const VEL_BASE = 29;
const AGARRE = { hielo: 1.7, nieve: 5, arena: 5.5, tierra: 6, asfalto: 9, madera: 8, metal: 8, pasto: 5 };
const FRENA_PISO = { arena: 0.55, nieve: 0.57, pasto: 0.6, tierra: 0.62 }; // tope de velocidad afuera de la calle

/** Números finales de una combinación piloto + kart (cada característica va de 1 a 5). */
export function prestaciones(c, cilindrada = 'normal') {
  const n = (v) => (v - 3) / 2; // -1 a 1
  return {
    vmax: VEL_BASE * (CILINDRADAS[cilindrada]?.vel || 1) * (1 + 0.035 * n(c.velocidad)),
    acel: 15.5 * (1 + 0.24 * n(c.aceleracion)), giro: 1.95 * (1 + 0.13 * n(c.manejo)),
    agarre: 1 + 0.14 * n(c.manejo), carga: 1 + 0.12 * n(c.manejo), peso: 1 + 0.35 * n(c.peso), afuera: 1 + 0.16 * n(c.todoterreno ?? 3),
  };
}

export const nuevoKart = (st) => ({
  st, x: 0, y: 0, z: 0, ang: 0, v: 0, lat: 0, vy: 0, suelo: true, dir: 0,
  derrape: 0, carga: 0, nivel: 0, brinco: false, aprieta: false, angVis: 0, pend: 0, rol: 0, aire: 0, truco: 0, planea: false, planeo: 0,
  turbo: 0, fuerza: 0, golpe: 0, tipoGolpe: 0, inmune: 0, choque: 0, roza: 0, lento: 0, murga: 0, bondi: 0, rebufo: 0, alfajores: 0,
  cor: 0, corte: null, s: 0, d: 0, avance: 0, sEje: 0, contramano: 0, caido: 0, bloqueado: true, eventos: [],
});

/** Lo pone en un lugar de la pista mirando para adelante. */
export function ubicarKart(k, pista, p) {
  k.x = p.x; k.y = p.y; k.z = p.z; k.ang = p.ang; k.v = 0; k.lat = 0; k.vy = 0; k.suelo = true; k.derrape = 0; k.carga = 0; k.nivel = 0; k.golpe = 0; k.turbo = 0; k.dir = 0; k.caido = 0; k.aire = 0; k.angVis = 0; k.planea = false; k.planeo = 0;
  k.cor = 0; k.corte = null;
  const o = pista.ubicar(k.x, k.z, k.y, k);
  k.s = o.s; k.d = o.d; k.sEje = pista.avance(o.c, o.s);
}
export function darTurbo(k, seg, fuerza = 1.32) { k.turbo = Math.max(k.turbo, seg); k.fuerza = Math.max(k.turbo > seg ? k.fuerza : 0, fuerza); }

/** Lo golpearon. tipo 1 = trompo, 2 = vuela por el aire, 3 = patinazo corto. Devuelve false si estaba protegido. */
export function golpear(k, tipo) {
  if (k.inmune > 0 || k.murga > 0 || k.bondi > 0 || k.caido) return false;
  k.golpe = [0, 1.15, 1.6, 0.8][tipo] || 1; k.tipoGolpe = tipo; k.inmune = k.golpe + 1.6;
  k.derrape = 0; k.carga = 0; k.nivel = 0; k.turbo = 0; k.fuerza = 0;
  if (tipo === 2) { k.vy = 9.5; k.suelo = false; k.v *= 0.25; } else k.v *= 0.55;
  return true;
}

const hacia = (a, b, m) => (a < b ? Math.min(b, a + m) : Math.max(b, a - m));

/**
 * Un paso de manejo. e = { acel 0..1, freno 0..1, dir -1..1, salto bool }. Los sucesos (para sonidos y efectos) van a
 * k.eventos: { t: 'salto' | 'aterriza' | 'nivel' | 'turbo' | 'choque' | 'truco' | 'planea' | 'cae' | 'vuelve' | 'pad', … }.
 */
export function mover(k, e, dt, pista) {
  const st = k.st, ev = k.eventos;
  for (const c of ['turbo', 'golpe', 'inmune', 'lento', 'murga', 'bondi', 'choque', 'roza']) if (k[c] > 0) k[c] = Math.max(0, k[c] - dt);

  // se cayó: queda un momento afuera y vuelve al medio de la calle
  if (k.caido > 0) {
    k.caido -= dt; k.vy -= G * dt; k.y = Math.max(k.y + k.vy * dt, k.yFondo - 6);
    if (k.caido <= 0) {
      const p = pista.corredores[k.corBien || 0].punto(pista.dondeVuelve(k.corBien || 0, k.sBien), 0);
      const av = k.avance, se = k.sEje; ubicarKart(k, pista, p); k.avance = av; k.sEje = se; k.cor = k.corBien || 0;
      k.y += 2.2; k.suelo = false; k.inmune = 2; k.caido = 0; ev.push({ t: 'vuelve' });
    }
    return;
  }
  let o = pista.ubicar(k.x, k.z, k.y, k);
  const enCalle = Math.abs(o.d) < o.w + 0.3 && !o.c.blando, piso = PISOS[enCalle || o.c.blando ? o.piso : -1] || pista.def.afuera || 'pasto';
  k.piso = piso; k.enCalle = enCalle;
  const anda = k.golpe <= 0 && !k.bloqueado, protegido = k.murga > 0 || k.bondi > 0;
  const acel = anda ? (k.bondi > 0 ? 1 : e.acel) : 0, freno = anda && !k.bondi ? e.freno : 0;
  const quiere = anda ? Math.max(-1, Math.min(1, e.dir)) : 0;
  k.dir = hacia(k.dir, quiere, dt * (Math.abs(quiere) > Math.abs(k.dir) ? 6.5 : 9));

  // ---------- velocidad ----------
  let tope = st.vmax * (1 + Math.min(10, k.alfajores) * 0.006) * (k.extra || 1); // extra: envión de los rivales de la compu que quedaron atrás
  if (k.suelo && !enCalle && !protegido && k.turbo <= 0) tope *= Math.min(0.92, (FRENA_PISO[piso] || 0.56) * st.afuera);
  if (k.lento > 0 && !protegido) tope *= 0.72;
  if (k.murga > 0) tope *= 1.16;
  if (k.bondi > 0) tope = st.vmax * 1.5; else if (k.turbo > 0) tope *= k.fuerza; else tope *= 1 + 0.07 * k.rebufo;
  if (k.golpe > 0) k.v = hacia(k.v, 0, dt * (k.tipoGolpe === 2 ? 6 : 11));
  else if (k.suelo || k.v > tope) {
    if (freno > 0 && acel < 0.1) k.v = k.v > 0.5 ? k.v - 34 * freno * dt : Math.max(-9, k.v - 11 * freno * dt);
    else if (acel > 0) {
      if (k.v < tope) {
        const f = Math.max(0, 1 - Math.max(0, k.v) / tope);
        k.v = Math.min(tope, k.v + (k.turbo > 0 || k.bondi > 0 ? 55 : st.acel * (0.22 + 1.15 * f) * acel) * dt);
      } else k.v = hacia(k.v, tope, dt * (enCalle ? 9 : 26));
    } else k.v = hacia(k.v, 0, dt * (k.turbo > 0 ? 2 : 8));
    // en subida cuesta un poco más y en bajada ayuda
    const cuesta = o.pend * Math.cos(angDif(k.ang, Math.atan2(o.tx, o.tz)));
    if (k.suelo && acel > 0 && !protegido) k.v -= cuesta * 7 * dt;
  }

  // ---------- saltito, derrape y trucos ----------
  const aprieta = !!e.salto && anda && !k.bondi, recien = aprieta && !k.aprieta;
  k.aprieta = aprieta;
  if (recien && k.suelo && k.v > 4) { k.vy = 5.2; k.suelo = false; k.brinco = true; k.aire = 0; ev.push({ t: 'salto' }); }
  else if (recien && !k.suelo && !k.brinco && k.aire > 0.06 && k.aire < (k.planea ? 0.5 : 9) && !k.truco) { k.truco = 0.01; ev.push({ t: 'truco' }); }
  if (k.derrape) {
    if (!aprieta || k.v < st.vmax * 0.34 || !anda) {
      if (k.nivel && anda) { darTurbo(k, TURBO_DERRAPE[k.nivel - 1], 1.25 + 0.05 * k.nivel); ev.push({ t: 'turbo', nivel: k.nivel }); }
      // sale para donde apunta la trompa: una parte del ángulo que traía de costado pasa a ser rumbo
      if (anda) { const q = k.angVis * 0.3; k.ang += q; k.angVis -= q; }
      k.derrape = 0; k.carga = 0; k.nivel = 0;
    } else if (k.suelo) {
      k.carga += dt * st.carga * (0.72 + 0.5 * Math.max(0, k.dir * k.derrape)) * (enCalle ? 1 : 0.4);
      const nv = k.carga >= CARGA[2] ? 3 : k.carga >= CARGA[1] ? 2 : k.carga >= CARGA[0] ? 1 : 0;
      if (nv > k.nivel) { k.nivel = nv; ev.push({ t: 'nivel', nivel: nv }); }
    }
  }

  // ---------- doblar ----------
  const vr = Math.min(1, Math.abs(k.v) / 9) * (1 - 0.22 * Math.min(1, Math.abs(k.v) / st.vmax));
  let giro;
  if (k.derrape) giro = k.derrape * (0.62 + 0.52 * k.dir * k.derrape) * st.giro * 1.06;
  else giro = k.dir * st.giro * vr * 0.8 * (k.v < 0 ? -1 : 1);
  if (!k.suelo) giro *= k.brinco ? 0.9 : k.planea ? 0.85 : 0.4;
  if (k.golpe > 0) giro = 0;
  k.ang -= giro * dt; // volante a la derecha = ang baja
  k.giro = giro;
  // la inercia: la velocidad de costado se come con el agarre
  const ag = (AGARRE[piso] || 7) * st.agarre * (k.derrape ? 0.55 : 1);
  if (k.suelo) { k.lat += giro * k.v * dt * (piso === 'hielo' ? 0.85 : k.derrape ? 0.6 : 0.35); k.lat *= Math.exp(-ag * dt); }
  k.lat = Math.max(-9, Math.min(9, k.lat));

  // ---------- moverse (lat > 0 = se va hacia la izquierda, afuera de una curva a la derecha) ----------
  const sn = Math.sin(k.ang), cs = Math.cos(k.ang);
  k.x += (sn * k.v + cs * k.lat) * dt; k.z += (cs * k.v - sn * k.lat) * dt;
  o = pista.ubicar(k.x, k.z, k.y, k);

  // ---------- paredes ----------
  if (o.lim > 0 && !o.abierto && (k.planea || k.y < o.y + 5)) {
    const l = o.ladoLim, nx = o.tz * l, nz = -o.tx * l; // normal hacia adentro
    k.x += nx * o.lim; k.z += nz * o.lim;
    let vx = sn * k.v + cs * k.lat, vz = cs * k.v - sn * k.lat;
    const vn = vx * nx + vz * nz;
    if (vn < 0) {
      const golpe = -vn, nuevo = !(k.roza > 0); k.roza = 0.15;
      vx -= vn * nx; vz -= vn * nz;
      // el primer toque frena según cuánto iba de frente; después se resbala por la pared sin quedar clavado
      const alLargo = Math.hypot(vx, vz) * (k.v < 0 ? -1 : 1), frena = protegido ? 1 : nuevo ? 1 - Math.min(0.5, golpe * 0.03) : 1 - 0.7 * dt;
      k.v = nuevo ? Math.max(Math.abs(alLargo), Math.abs(k.v) * 0.45) * Math.sign(k.v || 1) * frena : k.v * frena;
      if (nuevo) k.lat = Math.min(4, golpe * 0.3) * (nx * cs - nz * sn); else k.lat *= 0.8;
      // la trompa se endereza para salir de la pared
      const rumbo = Math.atan2(o.tx, o.tz), para = Math.abs(angDif(k.ang, rumbo)) < Math.PI / 2 ? rumbo : rumbo + Math.PI, va = angDif(para, k.ang);
      if (k.v > 0) k.ang += Math.sign(va) * Math.min(Math.abs(va), dt * (2.6 + Math.abs(va) * 5));
      if (golpe > 5 && k.choque <= 0) { k.choque = 0.35; ev.push({ t: 'choque', fuerza: Math.min(1, golpe / 20) }); if (golpe > 11) { k.derrape = 0; k.carga = 0; k.nivel = 0; } }
    }
    o = pista.ubicar(k.x, k.z, k.y, k);
  }

  // ---------- altura ----------
  const h = pista.piso(o);
  if (k.suelo) {
    if (o.planeo) k.planeo = o.planeo;
    const cae = k.y - h, sube = (h - k.y) / dt;
    // si el piso baja más rápido que la gravedad (cresta o fin de rampa) sigue volando con la velocidad que traía
    if (cae > 0.05 + Math.max(0, -k.vyPiso || 0) * dt + 0.5 * G * dt * dt + 0.06) { k.suelo = false; k.brinco = false; k.vy = Math.min(13, Math.max(0, k.vyPiso || 0)); k.aire = 0; k.truco = 0;
      if (k.planeo) { k.planea = true; k.vy = k.planeo; k.v = Math.max(k.v, st.vmax * 0.96); k.derrape = 0; k.nivel = 0; k.carga = 0; ev.push({ t: 'planea' }); }
    } else {
      k.planeo = o.planeo || 0; k.y = h; k.vyPiso = (k.vyPiso || 0) * 0.5 + Math.max(-20, Math.min(16, sube)) * 0.5; k.vy = 0;
    }
  }
  if (!k.suelo) {
    k.aire += dt; k.vy = k.planea ? Math.max(-11, k.vy - G * (0.28 + 0.6 * freno) * dt) : k.vy - G * dt; k.y += k.vy * dt; // frenar en el planeo = bajar antes
    if (k.truco) k.truco += dt;
    if (k.y <= h && k.vy <= Math.max(0, k.vyPiso || 0) + 0.5) {
      const caida = -k.vy;
      k.y = h; k.suelo = true; k.vyPiso = 0;
      if (k.brinco) { // cae del saltito doblando: empieza el derrape
        if (aprieta && Math.abs(k.dir) > 0.25 && k.v > st.vmax * 0.4 && !k.derrape) { k.derrape = Math.sign(k.dir); k.carga = 0; k.nivel = 0; ev.push({ t: 'derrape' }); }
      } else {
        ev.push({ t: 'aterriza', fuerza: Math.min(1, caida / 16) });
        if (k.truco && k.golpe <= 0) { darTurbo(k, 1.0, 1.32); ev.push({ t: 'turbo', nivel: 1, truco: true }); }
        if (k.derrape === 0 && aprieta && Math.abs(k.dir) > 0.25 && k.v > st.vmax * 0.4) { k.derrape = Math.sign(k.dir); k.carga = 0; ev.push({ t: 'derrape' }); }
      }
      k.vy = 0; k.brinco = false; k.truco = 0; k.aire = 0; k.planea = false;
    } else if (k.y < o.y - (pista.def.hondo ?? 7)) {
      k.caido = 1.25; k.yFondo = k.y; k.planea = false; ev.push({ t: 'cae' }); k.v = 0; k.lat = 0; k.derrape = 0; k.nivel = 0; k.carga = 0; k.turbo = 0; k.golpe = 0; k.alfajores = Math.max(0, k.alfajores - 3);
    }
  }
  if (k.suelo && !(o.f & 2) && Math.abs(o.d) < o.w) { k.sBien = o.s; k.corBien = o.c.id; }

  // flechas de turbo del piso
  if (k.suelo && k.golpe <= 0) for (const t of pista.turbos) {
    if (t.c !== o.c || Math.abs(o.d - t.d) > t.ancho / 2 + 0.5 || Math.abs(o.s - t.s) > t.largo / 2 + 0.8) continue;
    if (k.turbo < 0.75 || k.fuerza < 1.4) { if (k.turbo < 0.5) ev.push({ t: 'pad' }); darTurbo(k, 1.0, 1.42); }
  }
  if (k.turbo <= 0) k.fuerza = 0;

  // ---------- por dónde va ----------
  k.s = o.s; k.d = o.d;
  const se = pista.avance(o.c, o.s);
  let da = se - k.sEje;
  if (da > pista.largo / 2) da -= pista.largo; else if (da < -pista.largo / 2) da += pista.largo;
  if (Math.abs(da) < 95) k.avance += da;
  k.sEje = se;
  const alReves = Math.cos(angDif(k.ang, Math.atan2(o.tx, o.tz))) < -0.3 && k.v > 3;
  k.contramano = alReves ? k.contramano + dt : 0;
  k.pend = o.pend; k.per = o.per; k.rumbo = Math.atan2(o.tx, o.tz);
  // para dibujar: el kart va de costado en el derrape
  const va = k.derrape ? -k.derrape * (0.42 + 0.2 * k.dir * k.derrape) : -k.dir * 0.09;
  k.angVis += (va - k.angVis) * (1 - Math.exp(-(k.derrape ? 9 : 6.5) * dt));
}

/** Choque entre dos karts: solo se mueve `a` (el otro lo mueve quien lo maneja). `b` = { x, y, z, vx, vz, peso, murga }. */
export function chocarKarts(a, b, dt) {
  const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), R = RADIO_KART * 2;
  if (d >= R || d < 1e-4 || Math.abs(a.y - b.y) > 1.6 || a.caido) return 0;
  const nx = dx / d, nz = dz / d, reparto = b.peso / (b.peso + a.st.peso);
  a.x += nx * (R - d) * reparto; a.z += nz * (R - d) * reparto;
  const sn = Math.sin(a.ang), cs = Math.cos(a.ang);
  let vx = sn * a.v + cs * a.lat, vz = cs * a.v - sn * a.lat;
  const vn = (vx - b.vx) * nx + (vz - b.vz) * nz;
  if (vn > 0) return 0;
  const imp = (-vn * 1.25 + 2.2) * reparto;
  vx += nx * imp; vz += nz * imp;
  a.v = vx * sn + vz * cs; a.lat = Math.max(-9, Math.min(9, vx * cs - vz * sn));
  if (a.choque > 0) return 0;
  a.choque = 0.3;
  return Math.min(1, 0.25 - vn / 16);
}
