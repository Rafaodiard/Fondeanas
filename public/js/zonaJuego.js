// Tamaño del mapa según cuántos juegan (personas + bots). Lo comparten el servidor (server.js arma la partida) y el
// cliente (la sala muestra qué isla toca y el mapa grande se encuadra sobre ella).
//
// Con pocos jugadores la isla es FÍSICAMENTE más chica: un pedazo de la isla de siempre (isla.js), de unos r metros
// de radio alrededor de un pueblo, con costa y mar alrededor (world.js: new World(seed, size, mapa.isla)). Quedan
// solo los pueblos que entran enteros, las rutas se cortan en la costa y hay menos árboles, rocas y loot suelto en la
// misma proporción. Las estructuras no se escalan (las casas tienen el tamaño de siempre). Sobre esa isla la tormenta
// se cierra como siempre, con círculos y tiempos en proporción, y el bus la cruza. Con muchos jugadores (o uno solo
// explorando) se juega la isla entera, igual que antes.

export const ISLA_RADIO = 500;          // radio aproximado de la tierra (la costa anda entre 420 y 560 m del centro)
export const JUGADORES_ISLA_ENTERA = 20; // con 20 o más se juega la isla entera
export const RADIO_MIN = 170;           // zona más chica (2 jugadores): un pueblo grande y sus alrededores
export const VEL_BUS = 1440 / 22;       // m/s, la misma que en la isla entera (1440 m en 22 s)
const MARGEN_BUS = 160;                 // el bus arranca y termina esto afuera de la zona
const TIEMPOS = [0, 130, 185, 245, 290, 335, 370, 400, 430, 455, 480]; // fases de la isla entera (segundos)

// Radio de la zona para n jugadores, o null si se juega la isla entera.
// El área crece con la cantidad de jugadores (área por jugador pareja): r = 500 · √(n / 20).
export function radioZona(n) {
  if (!(n > 1)) return null; // solo, para explorar: la isla entera
  const r = ISLA_RADIO * Math.sqrt(n / JUGADORES_ISLA_ENTERA);
  if (r >= ISLA_RADIO * 0.94) return null;
  return Math.max(RADIO_MIN, Math.round(r));
}

// Nombre del tamaño, para la sala y los carteles.
export function tamanoMapa(n) {
  const r = radioZona(n);
  if (r === null) return { id: 'entera', nombre: 'Isla entera', r: null };
  if (r < 250) return { id: 'chica', nombre: 'Isla chica', r };
  if (r < 380) return { id: 'mediana', nombre: 'Isla mediana', r };
  return { id: 'grande', nombre: 'Isla grande', r };
}

// Puntos repartidos parejo dentro de un círculo (girasol), para medir cuánto es tierra.
function muestras(cx, cz, r, n = 120) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963, d = r * Math.sqrt((i + 0.5) / n);
    out.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d]);
  }
  return out;
}
// Cuánto del círculo es tierra: la firme vale 1 y el agua baja (la ciénaga de Palafitos, las orillas) 0,5; el mar
// abierto y la bahía, 0.
const fraccionTierra = (world, cx, cz, r) => {
  const m = muestras(cx, cz, r);
  let t = 0;
  for (const [x, z] of m) { const h = world.terrainHeight(x, z); t += h > 0.3 ? 1 : h > -1.5 ? 0.5 : 0; }
  return t / m.length;
};
const adentro = (p, c, r) => Math.hypot(p.x - c.x, p.z - c.z) <= r;

// Elige la zona: alrededor de un pueblo al azar (así cada partida es en otro lado), casi toda en tierra y con cofres
// y loot para todos. Si alrededor de ese pueblo no hay un lugar que sirva, prueba con el siguiente.
function elegirZona(world, r, n, rand) {
  const pueblos = world.pois.map((q) => [rand(), q]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  let mejor = null, mp = -Infinity;
  for (const q of pueblos) {
    let deEste = null, pe = -Infinity;
    for (let k = 0; k < 24; k++) {
      // el pueblo entra entero en la isla (world.js deja afuera los que no entran)
      const a = rand() * Math.PI * 2, d = rand() * Math.max(0, r - q.r - 8);
      let x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
      // que no se vaya mucho al mar: el centro queda a (500 - 0,55 r) del medio como mucho
      const lim = ISLA_RADIO - r * 0.55, h = Math.hypot(x, z);
      if (h > lim) { x *= lim / h; z *= lim / h; }
      const c = { x, z };
      if (!adentro(q, c, r - q.r - 5)) continue;
      const tierra = fraccionTierra(world, x, z, r);
      const cofres = world.chestSpots.filter((s) => adentro(s, c, r - 10)).length;
      const loot = world.lootSpots.filter((s) => adentro(s, c, r - 10)).length;
      const puntos = tierra * 2 + Math.min(1, cofres / (n * 1.5)) + Math.min(1, loot / (n * 8)) + rand() * 0.3;
      if (puntos > mp) { mp = puntos; mejor = c; }
      if (tierra < 0.7 || cofres < Math.min(n, 4) || loot < n * 4) continue;
      if (puntos > pe) { pe = puntos; deEste = c; }
    }
    if (deEste) return deEste;
  }
  // ningún pueblo sirvió (no debería pasar): el mejor lugar que se vio
  return mejor || { x: 0, z: 0 };
}

// Centro del último círculo: adentro de la zona, en tierra y con lugar alrededor.
function elegirFinal(world, c, r, rand) {
  let mejor = null, mp = -Infinity;
  for (let k = 0; k < 40; k++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r * 0.45;
    const f = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d };
    if (world.terrainHeight(f.x, f.z) < 0.3) continue;
    const puntos = fraccionTierra(world, f.x, f.z, Math.max(55, r * 0.28)) + rand() * 0.3;
    if (puntos > mp) { mp = puntos; mejor = f; }
    if (puntos > 0.95) break;
  }
  return mejor || { x: c.x, z: c.z };
}

// Arma la partida para n jugadores: { mapa, bus, fases }. bus y fases tienen la forma de siempre (room.bus /
// room.storm.phases), así el cliente, los bots y el mapa los usan sin cambios. start lo pone el servidor.
// world: el World ya armado (terreno, pueblos y cofres). altura: la del bus.
export function planearPartida(world, n, { altura = 260, rand = Math.random } = {}) {
  const size = world.size;
  const r = radioZona(n);
  const tam = tamanoMapa(n);
  if (r === null) {
    const angle = rand() * Math.PI * 2;
    const R = size * 0.6;
    const off = (rand() - 0.5) * size * 0.3;
    const px = Math.cos(angle + Math.PI / 2) * off, pz = Math.sin(angle + Math.PI / 2) * off;
    const f = elegirFinal(world, { x: 0, z: 0 }, ISLA_RADIO, rand);
    return {
      mapa: { n, id: tam.id, nombre: tam.nombre, entera: true, x: 0, z: 0, r: size * 0.75 },
      bus: {
        from: [Math.cos(angle) * R + px, altura, Math.sin(angle) * R + pz],
        to: [-Math.cos(angle) * R + px, altura, -Math.sin(angle) * R + pz],
        duration: 22000,
      },
      fases: fasesTormenta({ x: 0, z: 0 }, size * 0.75, f, 1, 1, 0, world, rand),
    };
  }
  const c0 = elegirZona(world, r, n, rand), c = { x: Math.round(c0.x), z: Math.round(c0.z) };
  const f = elegirFinal(world, c, r, rand);
  // el primer círculo de la tormenta tapa toda la isla chica, costa incluida: al principio se juega en toda la isla
  const r0 = r + 30;
  const s = r / ISLA_RADIO;
  // el bus cruza la zona por cerca del centro, con la misma velocidad que en la isla entera
  const angle = rand() * Math.PI * 2;
  const half = Math.max(r + MARGEN_BUS, 330);
  const off = (rand() - 0.5) * r * 0.5;
  const ux = Math.cos(angle), uz = Math.sin(angle), px = -uz * off, pz = ux * off;
  const duration = Math.round((2 * half / VEL_BUS) * 1000);
  return {
    mapa: { n, id: tam.id, nombre: tam.nombre, entera: false, x: c.x, z: c.z, r: r0, isla: { x: c.x, z: c.z, r } },
    bus: {
      from: [c.x + ux * half + px, altura, c.z + uz * half + pz],
      to: [c.x - ux * half + px, altura, c.z - uz * half + pz],
      duration,
    },
    // menos jugadores, partida más corta: con 2 jugadores los tiempos van al 74 %
    fases: fasesTormenta(c, r0, f, s, 0.6 + 0.4 * s, duration / 1000 + 35, world, rand),
  };
}

// Las fases de la tormenta: tres círculos que se achican y esperan, y después la zona final, que no para: se achica y se
// corre dos veces hasta un círculo de 8 m, y ahí se cierra del todo. El primer círculo tiene radio r0 y está centrado
// en c, y el tercero termina en f. Los del medio caen en cualquier lugar donde entren (adentro del anterior y con lugar
// para el que sigue), así no se adivina adónde va. s escala los radios (con un mínimo, para que se pueda pelear) y tf los
// tiempos. primeraEspera: lo mínimo que dura el primer círculo quieto (que dé tiempo a caer y lootear).
export function fasesTormenta(c, r0, f, s, tf, primeraEspera = 0, world = null, rand = Math.random) {
  const r1 = s >= 1 ? 330 : Math.max(90, Math.round(330 * s));
  const r2 = s >= 1 ? 140 : Math.max(55, Math.round(140 * s));
  const r3 = s >= 1 ? 45 : Math.max(25, Math.round(45 * s));
  const r4 = Math.round(r3 * 0.45), r5 = 8;
  const t = TIEMPOS.map((v) => Math.round(v * tf));
  const corrimiento = Math.max(0, primeraEspera - t[1]);
  for (let i = 1; i < t.length; i++) t[i] += corrimiento;
  const p2 = entre(c, r0 - r2, f, r2 - r3, rand), p1 = entre(c, r0 - r1, p2, r1 - r2, rand);
  const p4 = correr(f, r3 - r4, world, rand), p5 = correr(p4, r4, world, rand);
  const q = ({ x, z }) => ({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
  return [
    { t: t[0], r: r0, ...q(c), dps: 1 },
    { t: t[1], r: r0, ...q(c), dps: 1 },
    { t: t[2], r: r1, ...q(p1), dps: 2 },
    { t: t[3], r: r1, ...q(p1), dps: 2 },
    { t: t[4], r: r2, ...q(p2), dps: 5 },
    { t: t[5], r: r2, ...q(p2), dps: 5 },
    { t: t[6], r: r3, ...q(f), dps: 8 },
    { t: t[7], r: r3, ...q(f), dps: 8 },
    { t: t[8], r: r4, ...q(p4), dps: 10 },
    { t: t[9], r: r5, ...q(p5), dps: 10 },
    { t: t[10], r: 0, ...q(p5), dps: 15 },
  ];
}
// Un punto a no más de `ra` de a y a no más de `rb` de b, al azar; si no aparece, sobre la recta que los une.
function entre(a, ra, b, rb, rand) {
  for (let k = 0; k < 40; k++) {
    const g = rand() * Math.PI * 2, d = Math.sqrt(rand()) * rb * 0.98, p = { x: b.x + Math.cos(g) * d, z: b.z + Math.sin(g) * d };
    if (Math.hypot(p.x - a.x, p.z - a.z) <= ra * 0.98) return p;
  }
  const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = Math.min(1, (ra * 0.98) / d);
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}
// La zona final se corre `d` metros para cualquier lado donde haya tierra.
function correr(p, d, world, rand) {
  for (let k = 0; k < 24; k++) {
    const g = rand() * Math.PI * 2, q = { x: p.x + Math.cos(g) * d, z: p.z + Math.sin(g) * d };
    if (!world || world.terrainHeight(q.x, q.z) > 0.3) return q;
  }
  return p;
}

// ¿Este punto está en el primer círculo de la tormenta? (con un margen chico, para lo que queda en el borde)
export const enZona = (mapa, p, margen = 15) => mapa.entera || Math.hypot(p.x - mapa.x, p.z - mapa.z) <= mapa.r + margen;
