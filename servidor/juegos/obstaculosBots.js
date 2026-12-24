// Los bots de Gran Tropezón. Salvo en el Memotest, en Paredón y en La Cola del Zorro (a quién correr), no tienen reglas por obstáculo: cada tanto prueban en su cabeza qué pasaría en el próximo
// segundo si siguen derecho, esquivan, frenan o saltan (con la misma física que las personas, public/juegos/obstaculos/js/
// fisica.js) y eligen lo que más avanza sin caerse. La habilidad (0 a 1) les cambia los reflejos,
// cuánto se equivocan y un poco la velocidad (paso).
import { mover, crearCorredor, pisoDebajo, PIE, GOLPEADO, APLASTADO } from '../../public/juegos/obstaculos/js/fisica.js';
import { avance, fondo, mareaEn, memoEn } from '../../public/juegos/obstaculos/js/recorridos.js';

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
export function nuevaRonda(b) { Object.assign(b, { tramo: 0, metros: 0, piensa: 0, salta: 0, puerta: null, filaDe: -1, trabado: 0, mMax: 0, dx: 0, dz: 0, muro: -1, mx: 0, turno: -1, presa: 0, sale: 0.05 + Math.random() * (0.9 - b.hab * 0.6), carril: Math.random() * 1.7 - 0.85 }); }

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
  const cae = R.cola ? -1.5 : R.tipo === 'aguante' ? j.y - 3.5 : Math.max(fondo(R, b.tramo) + 4.2, R.marea ? mareaEn(R, t) + 0.8 : -Infinity);
  for (let k = 0; k * PASO < HORIZONTE; k++) {
    ent.x = dx; ent.z = dz; ent.zambulle = false; ent.aprieta = true; ent.lento = b.paso;
    ent.salta = cuando >= 0 && !salto && k * PASO >= cuando;
    if (ent.salta) salto = true;
    mover(M, p, ent, t + k * PASO, PASO);
    if (p.modo === APLASTADO) return -24;
    if (p.modo === GOLPEADO) { s -= 14; break; }
    if (p.y < cae) return -40 + k * 0.4;
  }
  if (R.cola) return s + valeCola(b, p) - (cuando >= 0 ? 0.6 : 0);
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

// La Cola del Zorro: el que tiene cola se aleja de los que no; el que no tiene, corre al que le queda más a mano
function valeCola(b, p) {
  if (!b.tiene) { const o = b.presa && b.otros.find((q) => q.id === b.presa); return o ? -Math.hypot(o.p[0] - p.x, o.p[2] - p.z) - Math.abs(o.p[1] - p.y) * 0.6 : 0; }
  let s = -Math.max(0, Math.max(Math.abs(p.x), Math.abs(p.z)) - 15) * 0.7;
  for (const o of b.otros) if (!o.cola) { const d = Math.hypot(o.p[0] - p.x, o.p[2] - p.z) + Math.abs(o.p[1] - p.y) * 1.5; if (d < 11) s -= (11 - d) ** 2 * 0.07; }
  return s;
}
function elegirPresa(b, j) {
  let mejor = Infinity, k = 0;
  for (const o of b.otros) {
    if (!o.cola) continue;
    let d = Math.hypot(o.p[0] - j.x, o.p[2] - j.z) + Math.abs(o.p[1] - j.y) * 1.5 + (o.salvo ? 5 : 0) + Math.random() * 3 - (o.id === b.presa ? 4 : 0);
    if (d < mejor) { mejor = d; k = o.id; }
  }
  b.presa = b.tiene ? 0 : k;
  if (b.presa) { const o = b.otros.find((q) => q.id === k); return Math.atan2(o.p[0] - j.x, -(o.p[2] - j.z)); }
  let x = -j.x * 0.02, z = -j.z * 0.02;                              // huir: para el lado contrario de los que están cerca
  for (const o of b.otros) if (!o.cola) { const dx = j.x - o.p[0], dz = j.z - o.p[2], q = dx * dx + dz * dz + 0.5; if (q < 150) { x += dx / q; z += dz / q; } }
  return Math.atan2(x, -z);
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

// Paredón: elige por dónde pasa la próxima pared y salta si le toca la parte baja
function pasarMuro(R, b, j, t) {
  let m = null, falta = 0;
  for (const q of R.muros) { falta = (j.z + 9 + 0.9) / q.vel + q.llega - t; if (falta > 0) { m = q; break; } }
  if (!m || falta > 1.6 + b.hab * 2.6) { b.salta = 0; const x = b.mx || 0; return Math.hypot(x - j.x, 1.5 - j.z) > 1.2 ? ir(b, Math.atan2(x - j.x, -(1.5 - j.z)), 0.5) : ir(b, 0, 0); }
  if (b.muro !== m.cuerpo) {
    b.muro = m.cuerpo; let mejor = Infinity;
    for (const [x, v] of m.pasos) { const c = Math.abs(x - j.x) + v * 1.4 + Math.random() * (4 + (1 - b.hab) * 5); if (c < mejor) { mejor = c; b.mx = x; b.mbajo = v === 1; } }
  }
  const dx = b.mx - j.x, z = 2 + b.carril * 1.5, zm = -9 + m.vel * (t - m.llega), d = j.z - zm - 1.17;
  if (b.mbajo && Math.abs(dx) < 1.1 && d < (m.vel + 6) * (0.16 + Math.random() * 0.1)) { b.salta = 0.001; return ir(b, Math.atan2(dx * 0.3, 1)); }
  if (Math.abs(dx) > 0.35) ir(b, Math.atan2(dx, -(z - j.z) * 0.25)); else ir(b, j.z > z ? 0 : Math.PI, Math.abs(z - j.z) > 0.8 ? 0.6 : 0);
}
// Memotest: se acuerda (o no) de dónde estaba el dibujo que piden
function buscarBaldosa(M, R, b, j, t) {
  const m = memoEn(R, t); b.salta = 0;
  if (!m) return ir(b, 0, 0);
  const u = m.turno, lugar = (k) => M.cuerpos[R.memo.cuerpos[k]].p;
  if (m.etapa === 'busca' && b.turno !== u.i) {
    b.turno = u.i; b.duda = m.falta - 0.35 - (1 - b.hab) * 0.9 - Math.random() * 0.5;
    const buenas = u.dibujos.flatMap((d, k) => (d === u.pide ? [k] : [])), sabe = Math.random() < 0.6 + b.hab * 0.42 - u.i * 0.025;
    const lejos = new Map(buenas.map((k) => [k, Math.hypot(lugar(k)[0] - j.x, lugar(k)[2] - j.z) + Math.random() * 6]));   // no van todos a la misma
    b.va = sabe ? buenas.sort((p, q) => lejos.get(p) - lejos.get(q))[0] : Math.floor(Math.random() * u.dibujos.length);
    b.ox = Math.random() * 2.4 - 1.2; b.oz = Math.random() * 2.4 - 1.2;
  }
  let x = b.carril * 7, z = (b.ox || b.carril) * 4;
  if (b.turno === u.i) { if (m.etapa === 'busca' && m.falta > b.duda) return ir(b, 0, 0); const p = lugar(b.va); x = p[0] + b.ox; z = p[2] + b.oz; } else if (m.etapa === 'cae') return ir(b, 0, 0);
  const d = Math.hypot(x - j.x, z - j.z);
  ir(b, Math.atan2(x - j.x, -(z - j.z)), d < 0.4 ? 0 : b.turno === u.i ? 1 : 0.45);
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
  if (R.muros) return pasarMuro(R, b, j, t);
  if (R.memo) return buscarBaldosa(M, R, b, j, t);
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
  } else if (R.cola) ang = elegirPresa(b, j);
  else ang = Math.atan2(j.x, -j.z) + Math.PI + b.carril * 1.5;
  if (R.pisa && !j.piso) { b.dx *= 0.98; b.dz *= 0.98; if (j.tAire < 0.35) return; }
  if (j.modo !== PIE) { ir(b, ang); return; }
  M.simula = true;
  let mejor = -Infinity, md = 0, mc = -1, mq = 1;
  const anotar = (a, c, q) => {
    const s = probar(M, R, b, j, t, Math.sin(a) * q, -Math.cos(a) * q, c) + (Math.random() - 0.5) * (1 - b.hab) * 2.2;
    if (s > mejor) { mejor = s; md = a; mc = c; mq = q; }
    return s;
  };
  const primero = R.tipo === 'carrera' || R.cola ? anotar(ang, -1, 1) : anotar(ang, -1, 0);
  // si derecho anda bien no hace falta pensar más
  const listo = R.tipo === 'carrera' ? primero > esperado : R.pisa || R.cola ? false : primero > -3 && Math.random() < 0.3;
  // los torpes a veces siguen de largo sin mirar
  if (!listo && Math.random() > (1 - b.hab) * 0.14) {
    if (j.piso) { anotar(ang, 0, 1); if (mejor < esperado) { anotar(ang, 0.2, 1); anotar(ang, 0.42, 1); anotar(ang, -1, 0); } }
    if (mejor < esperado || R.tipo !== 'carrera') {
      for (let k = 1; k < ANGULOS.length; k += R.pisa ? 2 : 1) { anotar(ang + ANGULOS[k], -1, 1); if (j.piso && k < 5 && (R.pisa || mejor < 1)) anotar(ang + ANGULOS[k], 0, 1); }
      if (R.tipo !== 'carrera' && !R.cola && j.piso) { anotar(ang, 0, 0); if (R.pisa) for (const k of [0, 1.05, -1.05, 2.1, -2.1, 3.1]) anotar(ang + k, 0, 0.35); }
    }
  }
  M.simula = false;
  ir(b, md, mq);
  if (mc >= 0) b.salta = Math.max(0.001, mc); else b.salta = 0;
}
function ir(b, a, q = 1) { b.dx = Math.sin(a) * q; b.dz = -Math.cos(a) * q; }
