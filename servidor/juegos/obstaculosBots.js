// Los bots de Gran Tropezón. No tienen reglas por obstáculo: cada tanto prueban en su cabeza qué pasaría en el próximo
// segundo si siguen derecho, esquivan, frenan o saltan (con la misma física que las personas, public/juegos/obstaculos/js/
// fisica.js) y eligen lo que más avanza sin caerse. La habilidad (0 a 1) les cambia los reflejos,
// cuánto se equivocan y un poco la velocidad (paso).
import { mover, crearCorredor, pisoDebajo, PIE, GOLPEADO, APLASTADO } from '../../public/juegos/obstaculos/js/fisica.js';
import { avance, fondo } from '../../public/juegos/obstaculos/js/recorridos.js';

const PASO = 1 / 20, HORIZONTE = 1.15;
const ANGULOS = [0, 0.45, -0.45, 0.95, -0.95, 1.55, -1.55, 3.1];
const NIVEL = { facil: [0.15, 0.5], normal: [0.4, 0.8], dificil: [0.75, 1] };
export const DIFICULTADES = Object.keys(NIVEL);

const prueba = crearCorredor(), ent = { x: 0, z: 0, salta: false, zambulle: false, aprieta: true, lento: 1 };

export function crearCerebro(dificultad = 'normal') {
  const [a, b] = NIVEL[dificultad] || NIVEL.normal, hab = a + Math.random() * (b - a);
  return { hab, paso: 0.84 + 0.16 * hab, carril: Math.random() * 1.7 - 0.85, tramo: 0, metros: 0, dx: 0, dz: -1, salta: 0, piensa: 0, sale: 0.05 + Math.random() * 0.5, puerta: null, filaDe: -1, trabado: 0, mMax: 0 };
}
/** Volver a empezar una ronda con la misma habilidad. */
export function nuevaRonda(b) { Object.assign(b, { tramo: 0, metros: 0, piensa: 0, salta: 0, puerta: null, filaDe: -1, trabado: 0, mMax: 0, dx: 0, dz: 0, sale: 0.05 + Math.random() * (0.9 - b.hab * 0.6), carril: Math.random() * 1.7 - 0.85 }); }

function copiar(j) {
  const ev = prueba.ev;
  Object.assign(prueba, j);
  prueba.ev = ev;
  return prueba;
}
// simula: ir hacia (dx, dz) y saltar a los `cuando` segundos (o nunca: -1). Devuelve el puntaje.
function probar(M, R, b, j, t, dx, dz, cuando) {
  const p = copiar(j);
  let s = 0, salto = false;
  const cae = R.tipo === 'aguante' ? j.y - 3.5 : fondo(R, b.tramo) + 4.2;
  for (let k = 0; k * PASO < HORIZONTE; k++) {
    ent.x = dx; ent.z = dz; ent.zambulle = false; ent.aprieta = true; ent.lento = b.paso;
    ent.salta = cuando >= 0 && !salto && k * PASO >= cuando;
    if (ent.salta) salto = true;
    mover(M, p, ent, t + k * PASO, PASO);
    if (p.modo === APLASTADO) return -24;
    if (p.modo === GOLPEADO) { s -= 14; break; }
    if (p.y < cae) return -40 + k * 0.4;
  }
  if (R.tipo === 'aguante') return s + valeAca(M, R, p, t + HORIZONTE, b);
  const [m] = avance(R, p.x, p.y, p.z, b.tramo);
  // en el aire al terminar: que haya piso abajo
  if (!p.piso && pisoDebajo(M, p.x, p.y, p.z, t + HORIZONTE + 0.25, 9) === -Infinity && !enZona(M, p)) s -= 22;
  return s + (m - b.metros) - (cuando >= 0 ? 0.5 : 0);
}
const enZona = (M, p) => M.zonas.some((q) => Math.abs(p.x - q.p[0]) < q.d[0] / 2 && Math.abs(p.z - q.p[2]) < q.d[2] / 2 && p.y > q.p[1]);
// en las rondas de aguantar: mejor lejos del borde, con piso alrededor y arriba
function valeAca(M, R, p, t, b) {
  const [cx, , cz, rad] = R.centro, r = Math.hypot(p.x - cx, p.z - cz);
  let s = p.y * 1.2;
  if (R.pisa) {
    let n = 0;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + b.carril; if (pisoDebajo(M, p.x + Math.cos(a) * 2.6, p.y + 0.6, p.z + Math.sin(a) * 2.6, t, 2) > -Infinity) n++; }
    s += n * 0.8 - Math.hypot(p.vx, p.vz) * 0.12;
    if (pisoDebajo(M, p.x, p.y + 0.6, p.z, t + 0.2, 2.6) === -Infinity) s -= 6;
  } else {
    s -= Math.abs(r - (rad * 0.66 + b.carril * 2)) * 0.35;
    if (pisoDebajo(M, p.x, p.y + 0.6, p.z, t + 1.6, 4) === -Infinity) s -= 15;
  }
  return s + Math.random() * 0.4;
}

// a qué puerta va: si alguna de la fila ya está rota va a esa; si no, prueba suerte
function elegirPuerta(M, b, f, j) {
  const rota = f.puertas.filter((p) => M.rotas.has(p.i));
  if (rota.length && Math.random() < 0.9) return rota.sort((p, q) => Math.abs(p.x - j.x) - Math.abs(q.x - j.x))[0];
  const quedan = f.puertas.filter((p) => !b.probadas.includes(p.i)), lista = quedan.length ? quedan : f.puertas;
  const buenas = lista.filter((p) => p.falsa);
  if (buenas.length && Math.random() < b.hab * 0.45) return buenas[Math.floor(Math.random() * buenas.length)];
  return lista.sort((p, q) => Math.abs(p.x - j.x) - Math.abs(q.x - j.x))[Math.min(lista.length - 1, Math.floor(Math.random() * 3))];
}

/** Piensa qué hacer y lo deja en `sale` = { x, z, salta, zambulle, aprieta }. */
export function pensar(M, R, b, j, t, dt, sale) {
  sale.x = 0; sale.z = 0; sale.salta = false; sale.zambulle = false; sale.aprieta = true;
  if (t < b.sale) return sale;
  if (R.tipo === 'carrera') { [b.metros, b.tramo] = avance(R, j.x, j.y, j.z, b.tramo); if (b.metros > b.mMax + 0.4) { b.mMax = b.metros; b.trabado = 0; } else b.trabado += dt; }
  b.piensa -= dt;
  if (b.salta > 0) { b.salta -= dt; if (b.salta <= 0) sale.salta = true; }
  if (b.piensa <= 0 && j.modo !== GOLPEADO) {
    b.piensa = 0.16 + (1 - b.hab) * 0.2 + Math.random() * 0.06;
    decidir(M, R, b, j, t);
    if (b.salta === 0.001) { sale.salta = true; b.salta = 0; }
    // cuesta abajo, los hábiles se tiran de panza
    if (j.piso && j.modo === PIE && j.nsy < 0.975 && j.vx * j.nsx + j.vz * j.nsz > 1.5 && Math.random() < b.hab * 0.4) sale.zambulle = true;
  }
  sale.x = b.dx; sale.z = b.dz;
  return sale;
}
function decidir(M, R, b, j, t) {
  let ang = 0, esperado = 0;
  if (R.tipo === 'carrera') {
    // hacia dónde: el próximo punto de la ruta, por su carril
    let i = Math.min(R.ruta.length - 1, b.tramo + 1);
    let n = R.ruta[i];
    if (Math.hypot(n[2] - j.z, (n[0] - j.x) * 0.3) < 1.6 && i < R.ruta.length - 1) n = R.ruta[++i];
    let x = n[0] + b.carril * n[3], z = n[2];
    const f = R.filas.find((q) => j.z > q.z - 0.6 && j.z - q.z < 11);
    if (f) {
      if (b.filaDe !== f.nodo) { b.filaDe = f.nodo; b.probadas = []; b.puerta = null; }
      if (!b.puerta || (b.trabado > 0.7 && !M.rotas.has(b.puerta.i))) { if (b.puerta) { b.probadas.push(b.puerta.i); b.trabado = 0; } b.puerta = elegirPuerta(M, b, f, j); }
      x = b.puerta.x; z = j.z - f.z > 3 ? f.z + 1.2 : f.z - 2;
      if (Math.abs(x - j.x) > 1.2 && j.z - f.z < 2.4) z = j.z + 0.6;
    }
    ang = Math.atan2(x - j.x, -(z - j.z));
    if (f && j.z - f.z < 4) { ir(b, ang); return; }                 // frente a las puertas no hay nada que esquivar
    esperado = 7.4 * HORIZONTE * 0.72;
    if (b.trabado > 5) { b.carril = Math.random() * 1.6 - 0.8; b.trabado = 1; ir(b, ang + Math.random() * 2 - 1); b.salta = 0.001; return; }
  } else ang = Math.atan2(j.x, -j.z) + Math.PI + b.carril * 1.5;
  if (R.pisa && !j.piso) { b.dx *= 0.98; b.dz *= 0.98; if (j.tAire < 0.35) return; }
  if (j.modo !== PIE) { ir(b, ang); return; }
  M.simula = true;
  let mejor = -Infinity, md = 0, mc = -1, mq = 1;
  const anotar = (a, c, q) => {
    const s = probar(M, R, b, j, t, Math.sin(a) * q, -Math.cos(a) * q, c) + (Math.random() - 0.5) * (1 - b.hab) * 2.2;
    if (s > mejor) { mejor = s; md = a; mc = c; mq = q; }
    return s;
  };
  const primero = R.tipo === 'carrera' ? anotar(ang, -1, 1) : anotar(ang, -1, 0);
  // si derecho anda bien no hace falta pensar más
  const listo = R.tipo === 'carrera' ? primero > esperado : R.pisa ? false : primero > -3 && Math.random() < 0.3;
  // los torpes a veces siguen de largo sin mirar
  if (!listo && Math.random() > (1 - b.hab) * 0.14) {
    if (j.piso) { anotar(ang, 0, 1); if (mejor < esperado) { anotar(ang, 0.2, 1); anotar(ang, 0.42, 1); anotar(ang, -1, 0); } }
    if (mejor < esperado || R.tipo !== 'carrera') {
      for (let k = 1; k < ANGULOS.length; k += R.pisa ? 2 : 1) { anotar(ang + ANGULOS[k], -1, 1); if (j.piso && k < 5 && (R.pisa || mejor < 1)) anotar(ang + ANGULOS[k], 0, 1); }
      if (R.tipo !== 'carrera' && j.piso) { anotar(ang, 0, 0); if (R.pisa) for (const k of [0, 1.05, -1.05, 2.1, -2.1, 3.1]) anotar(ang + k, 0, 0.35); }
    }
  }
  M.simula = false;
  ir(b, md, mq);
  if (mc >= 0) b.salta = Math.max(0.001, mc); else b.salta = 0;
}
function ir(b, a, q = 1) { b.dx = Math.sin(a) * q; b.dz = -Math.cos(a) * q; }
