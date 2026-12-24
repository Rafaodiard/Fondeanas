// Definiciones compartidas entre cliente y servidor (sin dependencias).

export const RARITIES = [
  { id: 0, name: 'Común', color: '#b8bcc4', reload: 1.0 },
  { id: 1, name: 'Poco común', color: '#5ad65a', reload: 0.95 },
  { id: 2, name: 'Rara', color: '#3fa7ff', reload: 0.9 },
  { id: 3, name: 'Épica', color: '#b35cff', reload: 0.85 },
  { id: 4, name: 'Legendaria', color: '#ffb02e', reload: 0.8 },
];

export const AMMO = {
  ligera: { name: 'Balas ligeras', color: '#d9d9d9', pickup: 36, max: 999 },
  media: { name: 'Balas medianas', color: '#7fb3ff', pickup: 30, max: 999 },
  pesada: { name: 'Balas pesadas', color: '#ff8080', pickup: 6, max: 999 },
  cartuchos: { name: 'Cartuchos', color: '#ffc04d', pickup: 10, max: 999 },
  cohetes: { name: 'Cohetes', color: '#9cff6b', pickup: 2, max: 30 },
};

// Armas. Números sacados de los del género (ver Vault/Sistemas/Armas y disparo.md).
// rarities: rarezas en las que puede aparecer. dmg: daño por tiro según la rareza (en las escopetas, el de todos los
// perdigones juntos). head: cuánto multiplica la cabeza. tope: daño máximo de un tiro a una persona.
// lejos: [metros, cuánto queda del daño]: entre un punto y el siguiente baja parejo; después del último queda igual.
// cooldown: segundos entre tiros. rafaga: [tiros, segundos entre ellos]: cada disparo son varios seguidos y el cooldown
// cuenta de ráfaga a ráfaga. saca: segundos hasta poder tirar después de cambiar a esta arma.
// spread / aimSpread: dispersión sin apuntar y apuntando (rad). flor: la dispersión crece con cada tiro:
// [cuánto suma, máximo, cuánto baja por segundo]. retro: cuánto patea la cámara [arriba, costado] (rad).
// cartucho: segundos por cartucho (se cargan de a uno y se puede cortar tirando). vel / cae: bala o cohete que viaja (m/s
// y m/s² de caída); sin vel el tiro llega en el momento. peso: cuánto sale en el piso y en los cofres.
export const WEAPONS = {
  pistola: { name: 'Pistola', dmg: [25, 26, 27, 28, 29], head: 1.75, cooldown: 0.15, mag: 16, reload: 1.5, ammo: 'ligera', range: 160, lejos: [[25, 1], [45, 0.75], [70, 0.55]], spread: 0.014, aimSpread: 0.007, flor: [0.004, 0.02, 0.07], retro: [0.011, 0.003], saca: 0.25, pellets: 1, auto: false, struct: 25, rarities: [0, 1, 2, 3], size: 0.45, peso: [17, 9] },
  subfusil: { name: 'Subfusil', dmg: [17, 18, 19, 20, 21], head: 1.6, cooldown: 0.083, mag: 30, reload: 2.1, ammo: 'ligera', range: 130, lejos: [[20, 1], [35, 0.72], [55, 0.5]], spread: 0.026, aimSpread: 0.016, flor: [0.0022, 0.022, 0.09], retro: [0.0058, 0.0035], saca: 0.25, pellets: 1, auto: true, struct: 17, rarities: [0, 1, 2, 3, 4], size: 0.6, peso: [21, 19] },
  rifle: { name: 'Rifle de asalto', dmg: [30, 31, 33, 35, 36], head: 1.5, cooldown: 0.18, mag: 30, reload: 2.4, ammo: 'media', range: 300, lejos: [[50, 1], [80, 0.8], [120, 0.66]], spread: 0.017, aimSpread: 0.0035, flor: [0.0028, 0.016, 0.055], retro: [0.0085, 0.0028], saca: 0.35, pellets: 1, auto: true, struct: 30, rarities: [0, 1, 2, 3, 4], size: 0.8, peso: [27, 27] },
  escopeta: { name: 'Escopeta', dmg: [92, 101, 110, 119, 128], head: 1.75, tope: 170, cooldown: 1.2, mag: 5, reload: 0, cartucho: 0.75, ammo: 'cartuchos', range: 40, lejos: [[6, 1], [10, 0.8], [15, 0.52], [25, 0.25], [40, 0.08]], spread: 0.06, aimSpread: 0.05, flor: [0, 0, 1], retro: [0.045, 0.009], saca: 0.55, pellets: 10, auto: false, struct: 60, rarities: [0, 1, 2, 3, 4], size: 0.75, peso: [16, 16] },
  francotirador: { name: 'Francotirador', dmg: [95, 100, 105, 110, 116], head: 2.5, cooldown: 1.5, mag: 1, reload: 2.5, ammo: 'pesada', range: 700, vel: 260, cae: 9, spread: 0.06, aimSpread: 0, flor: [0, 0, 1], retro: [0.055, 0.008], saca: 0.6, pellets: 1, auto: false, struct: 105, rarities: [2, 3, 4], size: 1.0, scope: true, peso: [3, 5] },
  lanzacohetes: { name: 'Lanzacohetes', dmg: [95, 97, 100, 110, 121], head: 1, cooldown: 1.3, mag: 1, reload: 2.8, ammo: 'cohetes', range: 320, vel: 50, cae: 0, spread: 0.01, aimSpread: 0.004, flor: [0, 0, 1], retro: [0.045, 0.01], saca: 0.6, pellets: 1, auto: false, struct: 300, rarities: [2, 3, 4], size: 1.1, rocket: true, splash: 5, peso: [0, 3] },
  tactica: { name: 'Escopeta táctica', dmg: [72, 76, 80, 84, 88], head: 1.5, tope: 132, cooldown: 0.67, mag: 8, reload: 0, cartucho: 0.6, ammo: 'cartuchos', range: 40, lejos: [[5, 1], [9, 0.8], [14, 0.5], [22, 0.24], [40, 0.06]], spread: 0.068, aimSpread: 0.056, flor: [0, 0, 1], retro: [0.03, 0.008], saca: 0.45, pellets: 10, auto: false, struct: 45, rarities: [0, 1, 2, 3, 4], size: 0.7, peso: [11, 13] },
  revolver: { name: 'Revólver', dmg: [66, 70, 76, 80, 84], head: 2, cooldown: 1.05, mag: 6, reload: 2.1, ammo: 'pesada', range: 240, lejos: [[30, 1], [55, 0.8], [90, 0.62]], spread: 0.022, aimSpread: 0.008, flor: [0.014, 0.028, 0.045], retro: [0.036, 0.007], saca: 0.4, pellets: 1, auto: false, struct: 60, rarities: [2, 3, 4], size: 0.5, peso: [4, 8] },
  rafaga: { name: 'Rifle de ráfaga', dmg: [27, 29, 30, 32, 33], head: 1.5, cooldown: 0.56, rafaga: [3, 0.07], mag: 30, reload: 2.3, ammo: 'media', range: 300, lejos: [[50, 1], [80, 0.8], [120, 0.66]], spread: 0.015, aimSpread: 0.003, flor: [0.0025, 0.012, 0.06], retro: [0.0075, 0.0022], saca: 0.35, pellets: 1, auto: true, struct: 28, rarities: [0, 1, 2, 3, 4], size: 0.85, peso: [12, 14] },
};
// Recargas de a un cartucho: segundos para girar el arma antes del primero y para volver después del último.
export const CARTUCHO_ANTES = 0.3, CARTUCHO_DESPUES = 0.3;

export const CONSUMABLES = {
  venda: { name: 'Vendas', color: '#ff6b6b', time: 3, heal: 15, max: 75, stack: 15, pickup: 5 },
  botiquin: { name: 'Botiquín', color: '#ff3b3b', time: 8, heal: 100, max: 100, stack: 3, pickup: 1 },
  frasco: { name: 'Frasco azul', color: '#5bc0ff', time: 2, shield: 25, max: 50, stack: 6, pickup: 3 },
  bidon: { name: 'Bidón azul', color: '#2f7bff', time: 5, shield: 50, max: 100, stack: 3, pickup: 1 },
  // Lo que se tira (lanzables.js). mecha: segundos hasta que explota; contacto: o esto después del primer toque;
  // dmg y struct: daño a jugadores y a construcciones; splash: radio; empuja: m/s con que manda a volar (sin daño).
  granada: { name: 'Granada', color: '#ff9f43', stack: 6, pickup: 3, tira: { mecha: 2.6, dmg: 100, struct: 375, splash: 4 } },
  impulso: { name: 'Granada de impulso', color: '#4fd8ff', stack: 6, pickup: 2, tira: { mecha: 3, contacto: 0.3, empuja: 25, splash: 5 } },
  // Lo que se pone sobre una construcción (pinchos.js)
  trampa: { name: 'Trampa de pinchos', color: '#ffb21e', stack: 4, pickup: 2, pone: true },
  trampolin: { name: 'Trampolín', color: '#16c7b7', stack: 2, pickup: 1, pone: true },
  fogata: { name: 'Fogata', color: '#ff8a3d', stack: 3, pickup: 1, pone: true },
};

export const MATERIALS = {
  madera: { name: 'Madera', color: '#c58b4c', hp: 150 },
  piedra: { name: 'Piedra', color: '#a9a9a9', hp: 300 },
  metal: { name: 'Metal', color: '#8fa3b8', hp: 450 },
};
export const MAT_ORDER = ['madera', 'piedra', 'metal'];
export const BUILD_COST = 10;
export const MAX_MATS = 500;
export const GRID = 4;
// gain: material que da cada golpe según lo que se pica (árboles, rocas y piezas del mapa por su material; x2 al romper)
export const PICKAXE = { damage: 20, struct: 50, cooldown: 0.5, range: 3.2, gain: { tree: ['madera', 8], rock: ['piedra', 8], house: ['metal', 6], madera: ['madera', 6], piedra: ['piedra', 6], metal: ['metal', 5] } };
// Punto débil del pico (golpe crítico): aparece en lo que picás, cerca del golpe. Pegarle ahí hace mult veces el daño
// y lo mueve a otro lado. radio: tolerancia del servidor (m); visual: radio del círculo; dura: segundos sin pegarle
// hasta que se borra; dist: a cuántos metros del golpe aparece el siguiente.
export const PUNTO_DEBIL = { mult: 2, radio: 0.55, visual: 0.3, dura: 6, dist: [0.55, 1.15] };
export const SLOTS = 5; // sin contar el pico
// Cofres: se abren manteniendo apretada la tecla de interactuar durante CHEST_HOLD segundos (si se suelta o te
// alejás, se cancela). El servidor lo controla con chestStart → chest.
export const CHEST_HOLD = 1;
// Munición y materiales se agarran solos al pasar cerca (armas y curaciones siguen con la tecla). radio: distancia
// horizontal (m) desde los pies; alto: diferencia de altura máxima; espera: segundos desde que aparece un objeto (el
// salto desde el cofre dura 0,6 s) hasta que se puede agarrar solo.
export const RECOGER_SOLO = { radio: 1.7, alto: 1.4, espera: 0.7 };
export const seRecogeSolo = (it) => it?.kind === 'ammo' || it?.kind === 'mat';

// Peso de cada rareza al tirar loot (piso / cofre).
const FLOOR_WEIGHTS = [45, 30, 16, 7, 2];
const CHEST_WEIGHTS = [10, 30, 34, 19, 7];

export function rollRarity(weights, allowed, rand = Math.random) {
  const ws = allowed.map((r) => weights[r]);
  let x = rand() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < allowed.length; i++) { x -= ws[i]; if (x <= 0) return allowed[i]; }
  return allowed[allowed.length - 1];
}

export function randomWeapon(chest, rand = Math.random) {
  // cada arma sale según su peso: lo que se usa siempre sale mucho; el francotirador y el lanzacohetes, poco
  const k = chest ? 1 : 0;
  let x = rand() * Object.values(WEAPONS).reduce((t, d) => t + d.peso[k], 0), w = 'rifle';
  for (const [id, d] of Object.entries(WEAPONS)) { if (!d.peso[k]) continue; w = id; if ((x -= d.peso[k]) <= 0) break; }
  const rarity = rollRarity(chest ? CHEST_WEIGHTS : FLOOR_WEIGHTS, WEAPONS[w].rarities, rand);
  return { kind: 'weapon', w, rarity, mag: WEAPONS[w].mag };
}

export function randomConsumable(rand = Math.random) {
  const r = rand();
  const c = r < 0.23 ? 'venda' : r < 0.42 ? 'frasco' : r < 0.57 ? 'bidon' : r < 0.68 ? 'botiquin' : r < 0.79 ? 'granada' : r < 0.86 ? 'impulso' : r < 0.92 ? 'trampa' : r < 0.96 ? 'trampolin' : 'fogata';
  return { kind: 'consumable', c, count: CONSUMABLES[c].pickup };
}

export function randomAmmo(rand = Math.random, type) {
  const keys = Object.keys(AMMO);
  const a = type || keys[Math.floor(rand() * keys.length)];
  return { kind: 'ammo', a, count: AMMO[a].pickup };
}

export function itemLabel(it) {
  if (!it) return '';
  if (it.kind === 'weapon') return `${WEAPONS[it.w].name} ${RARITIES[it.rarity].name.toLowerCase()}`;
  if (it.kind === 'consumable') return `${CONSUMABLES[it.c].name} ×${it.count}`;
  if (it.kind === 'ammo') return `${AMMO[it.a].name} ×${it.count}`;
  if (it.kind === 'mat') return `${MATERIALS[it.m].name} ×${it.count}`;
  return '?';
}

export function itemColor(it) {
  if (it.kind === 'weapon') return RARITIES[it.rarity].color;
  if (it.kind === 'consumable') return CONSUMABLES[it.c].color;
  if (it.kind === 'ammo') return AMMO[it.a].color;
  if (it.kind === 'mat') return MATERIALS[it.m].color;
  return '#fff';
}

/** Material que sale de un cofre: más madera que piedra y más piedra que metal. */
export function randomMat(rand = Math.random) {
  const r = rand();
  return { kind: 'mat', m: r < 0.48 ? 'madera' : r < 0.83 ? 'piedra' : 'metal', count: 30 };
}

/** Daño de un tiro entero al cuerpo, de cerca. */
export function weaponDamage(it) {
  return WEAPONS[it.w].dmg[it.rarity];
}
/** Cuánto queda del daño a `d` metros (1 = todo). */
export function factorDistancia(def, d) {
  const L = def.lejos;
  if (!L || d <= L[0][0]) return 1;
  for (let i = 1; i < L.length; i++) {
    const [d0, k0] = L[i - 1], [d1, k1] = L[i];
    if (d <= d1) return k0 + (k1 - k0) * (d - d0) / (d1 - d0);
  }
  return L[L.length - 1][1];
}
/** Daño a una persona: n perdigones (o 1 bala) de los que nh fueron a la cabeza, a d metros. */
export function danioTiro(it, n, nh, d) {
  const def = WEAPONS[it.w];
  const dmg = (weaponDamage(it) / def.pellets) * (n - nh + nh * def.head) * factorDistancia(def, d);
  return Math.min(def.tope || Infinity, dmg);
}
/** Tiros por segundo que puede hacer esta arma (contando las ráfagas enteras). */
export const tirosPorSegundo = (def) => (def.rafaga?.[0] || 1) / def.cooldown;
/** Segundos por cartucho de esta arma, o 0 si cambia el cargador entero. */
export function porCartucho(it) {
  return (WEAPONS[it.w].cartucho || 0) * RARITIES[it.rarity].reload;
}
/** Lo que tarda la recarga. Las de a cartucho dependen de cuántos entran (`faltan`; sin decirlo, los que faltan). */
export function weaponReload(it, faltan = WEAPONS[it.w].mag - it.mag) {
  const c = porCartucho(it);
  return c ? CARTUCHO_ANTES + c * faltan + CARTUCHO_DESPUES : WEAPONS[it.w].reload * RARITIES[it.rarity].reload;
}

// --- Geometría de construcciones (compartida para colisiones) ---
// type: 'pared' | 'piso' | 'rampa'. i,j = celda; y = nivel base; dir 0..3 (0=-Z,1=+X,2=+Z,3=-X)
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function structKey(s) {
  if (s.type === 'pared') {
    // Normalizar: la pared en el borde +Z de (i,j) es la misma que la del borde -Z de (i,j+1).
    let { i, j, dir } = s;
    if (dir === 2) { j += 1; dir = 0; }
    if (dir === 1) { i += 1; dir = 3; }
    return `pared:${i}:${j}:${s.y}:${dir}`;
  }
  return `${s.type}:${s.i}:${s.j}:${s.y}`;
}

// Suministros: cajas que caen del cielo colgadas de un globo, con armas épicas o legendarias. Aparecen cuando la
// tormenta avanza, adentro de la zona que sigue. alto: desde cuántos metros; baja / cae: m/s con el globo y sin él
// (se lo puede bajar a tiros: globo es su vida); abrir: segundos con la tecla apretada.
export const SUMINISTRO = { alto: 130, baja: 5.5, cae: 24, globo: 150, abrir: 2.5, alcance: 3.4 };

/** Lo que trae un suministro. */
export function lootSuministro(rand = Math.random) {
  const w = randomWeapon(true, rand);
  while (!WEAPONS[w.w].rarities.includes(4)) Object.assign(w, randomWeapon(true, rand));
  w.rarity = rand() < 0.6 ? 3 : 4;
  const cura = rand() < 0.5 ? 'bidon' : 'botiquin', tira = rand() < 0.5 ? 'granada' : 'impulso';
  const municion = randomAmmo(rand, WEAPONS[w.w].ammo);
  return [w, { ...municion, count: municion.count * 2 }, { kind: 'consumable', c: cura, count: CONSUMABLES[cura].pickup },
    { kind: 'consumable', c: tira, count: CONSUMABLES[tira].pickup }, ...['madera', 'piedra', 'metal'].map((m) => ({ kind: 'mat', m, count: 50 }))];
}
