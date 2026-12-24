// Reglas de la partida de Gran Tropezón que comparten el servidor y el cliente: cuántas rondas, cuántos pasan y cómo
// viajan las posiciones por la red. Sin Three.js ni navegador.
export const ID = 'obstaculos';
export const MAX = 24;
export const TOTALES = [0, 8, 12, 16, 20, 24];       // hasta cuántos corredores se completa con bots (0: solo personas)
export const DIFICULTAD = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' };
export const TIEMPOS = { VUELO: 7000, LARGADA: 3200, CARGA: 14000, PAUSA: 3200, RESULTADOS: 7000, PODIO: 12000, ARRANCA: 12000 };
export const ESTADOS_HZ = 12;
// La Cola del Zorro: desde qué distancia se roba (el servidor da un poco más, por la demora), cuánto dura a salvo el que recién
// la consiguió, y cuánto más lento corre
export const COLA = { LEJOS: 2.1, MARGEN: 1.2, SALVO: 1.5, LENTO: 0.88 };

/** Cuántos clasifican en cada ronda según cuántos arrancan. [15, 9, 5, 1] */
export function planRondas(n) {
  const rondas = n >= 18 ? 4 : n >= 5 ? 3 : 2;
  const finalistas = n >= 18 ? 6 : n >= 12 ? 5 : n >= 8 ? 4 : n >= 5 ? 3 : n >= 4 ? 3 : Math.max(1, n);
  const l = [];
  for (let i = 1; i < rondas; i++) l.push(Math.max(finalistas, Math.round(n * (finalistas / n) ** (i / (rondas - 1)))));
  l.push(1);
  return l;
}

/** Elige los recorridos de la partida. `vistos`: los de la partida anterior, para no repetir. */
export function elegirRecorridos(RECORRIDOS, plan, vistos = [], azar = Math.random) {
  const ids = Object.keys(RECORRIDOS).filter((k) => !RECORRIDOS[k].apagado), de = (l) => l[Math.floor(azar() * l.length)];
  const finales = ids.filter((k) => RECORRIDOS[k].final), comunes = ids.filter((k) => !RECORRIDOS[k].final);
  const usados = [], medias = plan.length - 2, distinta = 1 + Math.floor(azar() * medias); // entre la primera y la final, una que no es de correr
  const sacar = (l) => { const libres = l.filter((k) => !usados.includes(k)), nuevos = libres.filter((k) => !vistos.includes(k)); const k = de(nuevos.length ? nuevos : libres.length ? libres : l); usados.push(k); return k; };
  return plan.map((_, i) => {
    if (i === plan.length - 1) return sacar(finales);
    if (i === 0) return sacar(comunes.filter((k) => RECORRIDOS[k].tipo === 'carrera' && RECORRIDOS[k].dificil <= 2));
    return sacar(comunes.filter((k) => (RECORRIDOS[k].tipo === 'aguante') === (i === distinta)));
  });
}

// ---------- posiciones por la red (binario) ----------
// Quien está parado sobre algo que se mueve manda su lugar relativo a esa cosa: así los demás lo ven apoyado en el
// molino o el disco aunque su posición llegue un rato después.
// Un corredor: modo y marcas (1) · cuerpo sobre el que va, 0 = ninguno (2) · x, y, z en cm (6) · rumbo (1) · velocidad (1)
export const LARGO = 11;
export const AIRE = 8, AGARRA = 16, FESTEJA = 32;
const cm = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 100)));

export function escribir(vista, o, e) {
  vista.setUint8(o, e.marcas); vista.setUint16(o + 1, e.sobre + 1, true);
  vista.setInt16(o + 3, cm(e.x), true); vista.setInt16(o + 5, cm(e.y), true); vista.setInt16(o + 7, cm(e.z), true);
  vista.setUint8(o + 9, Math.round((e.rumbo / (Math.PI * 2)) * 256) & 255); vista.setUint8(o + 10, Math.max(0, Math.min(255, Math.round(e.vel * 10))));
}
export function leer(vista, o, e = {}) {
  e.marcas = vista.getUint8(o); e.sobre = vista.getUint16(o + 1, true) - 1;
  e.x = vista.getInt16(o + 3, true) / 100; e.y = vista.getInt16(o + 5, true) / 100; e.z = vista.getInt16(o + 7, true) / 100;
  e.rumbo = (vista.getUint8(o + 9) / 256) * Math.PI * 2; e.vel = vista.getUint8(o + 10) / 10;
  return e;
}
/** Del mundo al espacio de un cuerpo (ya acomodado a su hora) y al revés. c: cuerpo de fisica.js */
export function aLocal(c, x, y, z) { const R = c.R, a = x - c.px, b = y - c.py, d = z - c.pz; return [R[0] * a + R[3] * b + R[6] * d, R[1] * a + R[4] * b + R[7] * d, R[2] * a + R[5] * b + R[8] * d]; }
export function aMundo(c, x, y, z) { const R = c.R; return [R[0] * x + R[1] * y + R[2] * z + c.px, R[3] * x + R[4] * y + R[5] * z + c.py, R[6] * x + R[7] * y + R[8] * z + c.pz]; }
/** ¿Conviene mandar el lugar relativo a este cuerpo? (los rodillos no: el que corre arriba no gira con ellos) */
export const lleva = (c) => !!c && !c.fijo && c.hay && (c.mov.tipo === 'vaiven' || (c.mov.tipo === 'gira' && c.eje === 1));

/** Arma el mensaje de un corredor a partir de su física. */
const _e = {};
export function estadoDe(M, j, extra = 0) {
  const c = j.piso && j.suelo > 0 ? M.cuerpos[j.suelo] : null;
  _e.marcas = j.modo | (j.piso ? 0 : AIRE) | extra; _e.sobre = -1; _e.x = j.x; _e.y = j.y; _e.z = j.z; _e.rumbo = j.rumbo;
  _e.vel = Math.hypot(j.vx - (j.piso ? j.svx : 0), j.vz - (j.piso ? j.svz : 0));
  if (lleva(c)) { _e.sobre = j.suelo; [_e.x, _e.y, _e.z] = aLocal(c, j.x, j.y, j.z); if (c.mov.tipo === 'gira') _e.rumbo = j.rumbo - c.ang; }
  return _e;
}
