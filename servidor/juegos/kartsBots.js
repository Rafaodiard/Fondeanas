// Los rivales manejados por la compu de Kartazo. Usan la misma física que las personas (public/juegos/karts/js/fisica.js):
// acá solo se decide el volante, el derrape y cuándo usar el poder.
import { angDif } from '../../public/juegos/karts/js/pista.js';

export const DIFICULTADES = {
  facil: { nombre: 'Fácil', vel: 0.86, derrapa: 0.25, error: 1.7, poder: 5 },
  normal: { nombre: 'Normal', vel: 0.95, derrapa: 0.75, error: 0.9, poder: 3 },
  dificil: { nombre: 'Difícil', vel: 1.0, derrapa: 1, error: 0.35, poder: 1.6 },
};
const NOMBRES = ['Tuco', 'Mora', 'Pancho', 'Chispa', 'Rulo', 'Tita', 'Beto', 'Lola', 'Cacho', 'Nina', 'Toto', 'Pipa', 'Coco', 'Frida', 'Milo', 'Uma'];
export function nombreBot(usados) {
  const libres = NOMBRES.filter((n) => !usados.has(n));
  return (libres.length ? libres : NOMBRES)[Math.floor(Math.random() * (libres.length || NOMBRES.length))];
}
export const nuevaMente = (dif) => ({ dif, corrido: (Math.random() - 0.5) * 5, meta: 0, cambia: 0, trabado: 0, atras: 0, quiereDerrape: 0, usa: 0, talento: 0.97 + Math.random() * 0.05 });

const P = {}, Q = {};
/**
 * Volante del bot. `m` es su mente (nuevaMente), `ritmo` lo corrige según qué tan lejos está de las personas (1 = igual).
 * `esquivar`: lista de { x, z, r } a evitar (charcos). Devuelve la misma `e` que las teclas de una persona.
 */
export function manejar(k, m, pista, dt, ritmo = 1, esquivar = []) {
  const d = DIFICULTADES[m.dif] || DIFICULTADES.normal, c = pista.corredores[k.cor] || pista.eje;
  m.cambia -= dt;
  if (m.cambia <= 0) { m.cambia = 1.5 + Math.random() * 3; m.meta = (Math.random() - 0.5) * 2 * (1.6 + d.error * 1.4); }
  m.corrido += (m.meta - m.corrido) * Math.min(1, dt * 0.8);
  // apunta a un punto de la línea ideal más adelante cuanto más rápido va
  const mira = 7 + Math.max(0, k.v) * 0.42;
  let s = k.s + mira, cor = c;
  if (!c.cerrado && s > c.largo) { cor = pista.eje; s = c.s1 + (s - c.largo); }
  cor.punto(s, 0, P);
  const w = P.w - 1.8;
  let lado = Math.max(-w, Math.min(w, cor.linea[P.i] + m.corrido));
  for (const h of esquivar) {
    const ax = h.x - k.x, az = h.z - k.z, ad = ax * Math.sin(k.ang) + az * Math.cos(k.ang);
    if (ad < 0 || ad > 22 || ax * ax + az * az > 500) continue;
    const hd = (h.x - P.x) * -P.tz + (h.z - P.z) * P.tx;
    if (Math.abs(hd - lado) < h.r + 1.4) lado = Math.max(-w, Math.min(w, hd > 0 ? hd - h.r - 1.8 : hd + h.r + 1.8));
  }
  cor.punto(s, lado, Q);
  const err = angDif(Math.atan2(Q.x - k.x, Q.z - k.z), k.ang); // > 0 hay que ir a la izquierda
  // curva que viene: sirve para frenar y para largar el derrape
  let curva = 0, largoCurva = 0;
  for (let q = 4; q < 46; q += 4) {
    const cc = cor.curva[cor.corte(k.s + q)];
    if (Math.abs(cc) > 0.018) largoCurva += 4;
    if (Math.abs(cc) > Math.abs(curva)) curva = cc;
  }
  const e = { acel: 1, freno: 0, dir: Math.max(-1, Math.min(1, -err * 3.2)), salto: false };
  if (k.derrape) {
    const dentro = -err * k.derrape; // > 0: hay que cerrar más
    e.dir = Math.max(-1, Math.min(1, k.derrape * (dentro * 6 - 0.35)));
    e.salto = !(dentro < -0.22 || (Math.abs(cor.curva[cor.corte(k.s + 9)]) < 0.008 && (k.nivel > 0 || dentro < -0.05)));
  } else if (k.brinco) { e.salto = true; e.dir = m.quiereDerrape || e.dir; } else if (k.suelo && largoCurva > 18 && Math.abs(cor.curva[cor.corte(k.s + 7)]) > 0.018 && Math.abs(err) > 0.12 && k.v > k.st.vmax * 0.55 && Math.random() < d.derrapa * dt * 7) {
    e.salto = true; m.quiereDerrape = -Math.sign(err); e.dir = m.quiereDerrape;
  }
  // muy cerrada para la velocidad que trae
  const vMax = Math.abs(curva) > 0.02 ? 1.5 * k.st.giro / Math.abs(curva) : 99;
  if (!k.derrape && k.v > vMax) { e.acel = 0; e.freno = k.v > vMax * 1.2 ? 0.7 : 0; }
  if (Math.abs(err) > 0.9 && k.v > 9) e.acel = 0.2;
  // ritmo: suelta un poco el acelerador si va más rápido de lo que le toca
  const tope = k.st.vmax * d.vel * m.talento * ritmo;
  if (k.v > tope && k.turbo <= 0) e.acel = 0;
  // trucos en los saltos
  if (!k.suelo && !k.brinco && k.aire > 0.1 && d.derrapa > 0.5) e.salto = !k.aprieta && !k.truco;
  // trabado contra algo: marcha atrás un momento
  if (!k.bloqueado && k.golpe <= 0 && !k.caido && Math.abs(k.v) < 2) m.trabado += dt; else m.trabado = Math.max(0, m.trabado - dt * 2);
  if (m.trabado > 1.2) { m.atras = 0.9; m.trabado = 0; }
  if (m.atras > 0) { m.atras -= dt; return { acel: 0, freno: 1, dir: -e.dir, salto: false }; }
  return e;
}
