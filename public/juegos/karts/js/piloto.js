// Piloto automático de Kartazo: decide volante, acelerador y derrape con la misma física que las personas (fisica.js). Lo usan
// los rivales de la compu en el servidor y, en el navegador, el bondi y la vuelta de honor después de llegar.
//
// Son dos partes: `pensar` (15 veces por segundo, solo en el servidor) elige por dónde ir según los demás, las cajas y los
// atajos; `manejar` (en cada paso de física) convierte eso en volante, acelerador y derrape.
import { angDif } from './pista.js';

export const DIFICULTADES = {
  facil: { nombre: 'Fácil', vel: 0.85, derrapa: 0.3, error: 1.7, poder: 5, adelante: 5, atras: 90, junta: 0 },
  normal: { nombre: 'Normal', vel: 0.95, derrapa: 0.8, error: 0.8, poder: 3, adelante: 40, atras: 60, junta: 1 },
  dificil: { nombre: 'Difícil', vel: 1.0, derrapa: 1, error: 0.25, poder: 1.6, adelante: 55, atras: 30, junta: 2 },
};
/** Cómo corre cada animal: pelea = cierra el paso y se tira a pasar; atajo = se mete por los atajos; fineza = sigue mejor la línea. */
export const CARACTER = {
  yaguarete: { pelea: 1, atajo: 0.5, fineza: 0.7 }, zorro: { pelea: 0.5, atajo: 1, fineza: 0.8 }, carpincho: { pelea: 0.1, atajo: 0.2, fineza: 0.8 }, llama: { pelea: 0.7, atajo: 0.4, fineza: 0.5 },
  pinguino: { pelea: 0.3, atajo: 0.3, fineza: 1 }, yacare: { pelea: 0.9, atajo: 0.3, fineza: 0.5 }, hornero: { pelea: 0.2, atajo: 0.6, fineza: 1 }, tatu: { pelea: 0.6, atajo: 0.8, fineza: 0.4 },
};
const COMUN = { pelea: 0.5, atajo: 0.4, fineza: 0.7 };
export const nuevaMente = (dif, piloto) => ({ dif, car: CARACTER[piloto] || COMUN, corrido: (Math.random() - 0.5) * 5, meta: 0, cambia: 0, trabado: 0, atras: 0, quiereDerrape: 0, usa: 0, talento: 0.98 + Math.random() * 0.04, carril: null, lado: null, rama: 0, vioRama: 0, tReb: 0, lugar: Math.random() });

const P = {}, Q = {}, H = {};
const entre = (v, a, b) => Math.max(a, Math.min(b, v));
/** Metros desde `a` hasta `b` yendo para adelante por el corredor (negativo = quedó atrás). */
const falta = (c, a, b) => { let d = b - a; if (c.cerrado) { if (d > c.largo / 2) d -= c.largo; else if (d < -c.largo / 2) d += c.largo; } return d; };

/**
 * Elige el carril: pasar al de adelante (primero aprovecha su rebufo), taparle el paso al de atrás, ir a una caja o a una
 * flecha de turbo, o meterse en un atajo. `otros` = karts { x, z, v, caido }; `cajaLista(i)` dice si esa caja está.
 */
export function pensar(k, m, pista, dt, otros, { poder = false, cajaLista = null, empuje = false } = {}) {
  const c = pista.corredores[k.cor] || pista.eje, d = DIFICULTADES[m.dif] || DIFICULTADES.normal, w = c.w[c.corte(k.s)] - 1.3, sn = Math.sin(k.ang), cs = Math.cos(k.ang);
  let carril = null, reb = false, cerca = 99;
  if (!k.suelo || k.golpe > 0) { m.carril = null; k.rebufo = 0; return; }
  for (const q of otros) {
    if (q === k || q.caido > 0) continue;
    const dx = q.x - k.x, dz = q.z - k.z; if (dx * dx + dz * dz > 400) continue;
    const ad = dx * sn + dz * cs, der = -(dx * cs - dz * sn), qd = k.d + der; // der: cuánto más a la derecha está
    if (ad > 2.5 && ad < 15 && Math.abs(der) < 1.7 && q.v > 12) reb = true;
    if (ad > 1 && ad < 14 && ad < cerca && Math.abs(der) < 2.3 && k.v > q.v - 2) {
      cerca = ad;
      if (d.junta && ad > 5 && m.tReb < 1.1 && q.v > k.st.vmax * 0.8) carril = qd; // se le pega atrás para juntar envión
      else { const izq = qd - 2.7, dcha = qd + 2.7; carril = dcha > w ? izq : izq < -w ? dcha : Math.abs(izq - k.d) < Math.abs(dcha - k.d) ? izq : dcha; }
    } else if (cerca > 90 && d.junta && ad < -1.5 && ad > -10 && q.v > k.v && m.car.pelea > 0.55 && Math.abs(der) < 3.5) carril = k.d + entre(der, -1.6, 1.6) * m.car.pelea;
  }
  m.tReb = reb && k.v > 14 ? Math.min(2, m.tReb + dt) : Math.max(0, m.tReb - dt * 2.5);
  k.rebufo = d.junta && m.tReb > 0.7 ? 1 : 0;
  if (carril === null) {
    const quiere = m.lado ?? k.d; let mejor = 6.5;
    if (!poder && cajaLista) for (let i = 0; i < pista.cajas.length; i++) { const q = pista.cajas[i], f = falta(c, k.s, q.s); if (q.c !== c || f < 5 || f > 42 || !cajaLista(i)) continue; const l = Math.abs(q.d - quiere); if (l < mejor) { mejor = l; carril = q.d; } }
    if (carril === null && d.junta) for (const q of pista.turbos) { const f = falta(c, k.s, q.s); if (q.c !== c || f < 4 || f > 34) continue; const l = Math.abs(q.d - quiere); if (l < mejor) { mejor = l; carril = q.d; } }
  }
  m.carril = carril === null ? null : entre(carril, -w, w);
  // ¿se mete en el atajo que viene? Conviene con un nitro en la mano; algunos se tiran igual
  if (k.cor === 0) for (const r of pista.ramas) {
    const f = falta(c, k.s, r.s0);
    if (f > 38 || f < 0) { if (m.vioRama === r.id && f < -30) m.vioRama = 0; continue; }
    if (m.vioRama !== r.id) { m.vioRama = r.id; m.rama = d.junta && Math.random() < (empuje ? 0.55 + 0.45 * m.car.atajo : r.def?.blando ? 0.1 * m.car.atajo : 0.35 + 0.4 * m.car.atajo) ? r.id : 0; }
  }
}

/**
 * Volante del bot. `m` es su mente (nuevaMente), `ritmo` lo corrige según qué tan lejos está de las personas (1 = igual).
 * `esquivar`: lista de { x, z, r } a evitar (charcos). Devuelve la misma `e` que las teclas de una persona.
 */
export function manejar(k, m, pista, dt, ritmo = 1, esquivar = []) {
  const d = DIFICULTADES[m.dif] || DIFICULTADES.normal, c = pista.corredores[k.cor] || pista.eje, st = k.st;
  m.cambia -= dt;
  if (m.cambia <= 0) { m.cambia = 1.5 + Math.random() * 3; m.meta = (Math.random() - 0.5) * 2 * (1.8 - m.car.fineza + d.error * 1.4); }
  m.corrido += (m.meta - m.corrido) * Math.min(1, dt * 0.8);
  // apunta a un punto de la línea ideal más adelante cuanto más rápido va
  const mira = 6 + Math.max(0, k.v) * 0.36;
  let s = k.s + mira, cor = c;
  if (!c.cerrado && s > c.largo) { cor = pista.eje; s = c.s1 + (s - c.largo); m.rama = 0; }
  if (m.rama && c.cerrado) { const r = pista.corredores[m.rama], f = falta(c, r.s0, s); if (f > 0 && f < 30) { cor = r; s = f; } else if (f > 45) m.rama = 0; }
  cor.punto(s, 0, P);
  const w = P.w - 1.4;
  const quiere = entre(m.carril !== null && cor === c ? m.carril * 0.85 + cor.linea[P.i] * 0.15 : cor.linea[P.i] + m.corrido, -w, w);
  if (m.lado === null || m.lado === undefined) m.lado = quiere;
  m.lado += entre(quiere - m.lado, -7 * dt, 7 * dt);
  let lado = entre(m.lado, -w, w);
  if (esquivar.length) { // el lugar libre más cercano a donde quería ir, mirando todos los estorbos juntos
    const T = [];
    for (const h of esquivar) {
      const ax = h.x - k.x, az = h.z - k.z, ad = ax * Math.sin(k.ang) + az * Math.cos(k.ang);
      if (ad < -1 || ad > 34 || ax * ax + az * az > 1300) continue;
      cor.ubicar(h.x, h.z, cor === c ? c.corte(k.s + ad) : null, H, 6); T.push(H.d - h.r - 1.7, H.d + h.r + 1.7);
    }
    const libre = (x) => { for (let i = 0; i < T.length; i += 2) if (x > T[i] + 0.01 && x < T[i + 1] - 0.01) return false; return true; };
    if (!libre(lado)) { let mejor = null; for (const x of T) if (Math.abs(x) < w + 1.2 && libre(x) && (mejor === null || Math.abs(x - lado) < Math.abs(mejor - lado))) mejor = x; if (mejor !== null) lado = mejor; }
  }
  cor.punto(s, lado, Q);
  const dx = Q.x - k.x, dz = Q.z - k.z, err = angDif(Math.atan2(dx, dz), k.ang); // > 0 hay que ir a la izquierda
  // cuánto hay que girar por segundo para pasar justo por ese punto (> 0 = a la derecha)
  const giro = -2.15 * Math.max(6, k.v) * Math.sin(entre(err, -1.4, 1.4)) / Math.max(5, Math.hypot(dx, dz));
  // curva que viene: sirve para largar el derrape
  let largoCurva = 0, curva = 0;
  for (let q = 4; q < 42; q += 4) { const cc = Math.abs(cor.curva[cor.corte(k.s + q)]); if (cor !== c) break; if (cc > 0.02) largoCurva += 4; else if (q < 14) break; curva = Math.max(curva, cc); }
  const e = { acel: 1, freno: 0, dir: 0, salto: false };
  if (k.derrape) {
    const x = (giro * k.derrape / (st.giro * 1.06) - 0.62) / 0.52; // volante que da justo ese giro en pleno derrape
    e.dir = entre(x, -1, 1) * k.derrape;
    m.afuera = x < -1.25 ? (m.afuera || 0) + dt : 0;
    e.salto = !(m.afuera > (k.nivel ? 0.05 : 0.16) || (k.nivel > 0 && largoCurva === 0 && x < -0.5));
  } else {
    const vr = Math.min(1, Math.abs(k.v) / 9) * (1 - 0.22 * Math.min(1, Math.abs(k.v) / st.vmax));
    e.dir = entre(giro / Math.max(0.2, st.giro * vr * 0.8), -1, 1);
    if (k.brinco && m.quiereDerrape) { e.salto = true; e.dir = m.quiereDerrape; } else if (k.suelo) {
      m.quiereDerrape = 0;
      if (largoCurva >= 20 && curva > 0.026 && Math.abs(giro) > 0.5 && k.v > st.vmax * 0.55 && k.enCalle && Math.random() < d.derrapa * dt * 9) { e.salto = true; m.quiereDerrape = Math.sign(giro); e.dir = m.quiereDerrape; }
    }
  }
  // demasiado cerrada para la velocidad que trae
  if (!k.derrape && Math.abs(giro) > st.giro * 0.95 && k.v > st.vmax * 0.6) { e.acel = 0; e.freno = Math.abs(giro) > st.giro * 1.4 ? 0.6 : 0; }
  if (Math.abs(err) > 0.9 && k.v > 9) e.acel = 0.2;
  // ritmo: suelta un poco el acelerador si va más rápido de lo que le toca
  const tope = st.vmax * d.vel * m.talento * ritmo;
  k.extra = ritmo > 1 ? Math.max(1, tope / st.vmax) : 1;
  if (k.v > tope && k.turbo <= 0) e.acel = 0;
  // trucos en los saltos
  if (!k.suelo && !k.brinco && k.aire > 0.1 && d.derrapa > 0.5) e.salto = !k.aprieta && !k.truco;
  // trabado contra algo: marcha atrás un momento
  if (!k.bloqueado && k.golpe <= 0 && !k.caido && Math.abs(k.v) < 2) m.trabado += dt; else m.trabado = Math.max(0, m.trabado - dt * 2);
  if (m.trabado > 1.2) { m.atras = 0.9; m.trabado = 0; }
  if (m.atras > 0) { m.atras -= dt; return { acel: 0, freno: 1, dir: -e.dir, salto: false }; }
  return e;
}
