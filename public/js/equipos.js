// Equipos: solos, dúos y escuadrones, y el derribado al que un compañero puede levantar. Compartido por el servidor y el
// cliente, sin dependencias. Cada jugador lleva `eq` (número de equipo); en solos no se usa.
export const MODOS = [
  { id: 'solos', tam: 1, nombre: 'Solos', ayuda: 'Cada uno por su cuenta.' },
  { id: 'duos', tam: 2, nombre: 'Dúos', ayuda: 'Equipos de dos.' },
  { id: 'escuadrones', tam: 4, nombre: 'Escuadrones', ayuda: 'Equipos de hasta cuatro.' },
];
export const modoDe = (id) => MODOS.find((m) => m.id === id) || MODOS[0];

export const DERRIBADO = {
  vida: 100,       // con cuánta vida queda en el piso
  sangra: 2,       // vida por segundo que pierde mientras nadie lo levanta (50 s en total)
  vel: 1.7,        // m/s: se arrastra
  levantar: 8,     // s que hay que mantener la tecla al lado
  alcance: 2.4,    // m
  alto: 2,         // m de diferencia de altura
  queda: 30,       // vida al levantarse
};

/** Clave del equipo de alguien: en solos, cada uno es su propio equipo. */
export const claveEquipo = (modo, p) => (modoDe(modo).tam > 1 && p.eq ? p.eq : `j${p.id}`);
export const mismoEquipo = (modo, a, b) => !!a && !!b && a.id !== b.id && modoDe(modo).tam > 1 && !!a.eq && a.eq === b.eq;

/** ¿`p` (posición [x, y, z]) está al lado del derribado `q` como para levantarlo? */
export const alLado = (p, q, margen = 0) => Math.hypot(p[0] - q[0], p[2] - q[2]) < DERRIBADO.alcance + margen && Math.abs(p[1] - q[1]) < DERRIBADO.alto + margen;

/** Colores de los compañeros de un equipo, por orden (el propio jugador es siempre el primero en su lista). */
export const COLORES_EQUIPO = ['#ffd23f', '#4de8ff', '#ff8a3d', '#7cf27c'];

/** Reparte en equipos: respeta el que ya tenía cada uno si hay lugar y completa los demás de a uno. Devuelve si cambió algo. */
export function repartirEquipos(modo, jugadores) {
  const tam = modoDe(modo).tam, cuantos = new Map();
  let cambio = false;
  const poner = (p, eq) => { if (p.eq !== eq) { p.eq = eq; cambio = true; } if (eq) cuantos.set(eq, (cuantos.get(eq) || 0) + 1); };
  if (tam === 1) { for (const p of jugadores) poner(p, 0); return cambio; }
  const sinLugar = [];
  for (const p of jugadores) if (p.eq && (cuantos.get(p.eq) || 0) < tam) poner(p, p.eq); else sinLugar.push(p);
  for (const p of sinLugar) {
    // las personas van juntas; los bots arman equipos entre ellos
    const hay = [...cuantos].filter(([eq, n]) => n < tam && jugadores.some((q) => q !== p && q.eq === eq && !!q.bot === !!p.bot)).map(([eq]) => eq).sort((a, b) => a - b)[0];
    let nuevo = 1;
    while (cuantos.has(nuevo)) nuevo++;
    poner(p, hay || nuevo);
  }
  return cambio;
}
