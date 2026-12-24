// Puestos de los pueblos: la canjeadora (da un arma a cambio de materiales) y el banco de mejoras (sube una rareza el arma
// que tenés en la mano). Lo que comparten el servidor y el cliente, sin Three.js. Dónde está cada uno: PUESTOS en isla.js;
// el dibujo, planosPuestos.js; world.puestos los junta: [{ tipo, x, y, z, r, fx, fz }] ((fx, fz) = donde se para el que lo usa).
import { WEAPONS, RARITIES, MAT_ORDER, randomWeapon, rollRarity } from './items.js';

export const PUESTO = {
  alcance: 1.7,                         // m desde el lugar del frente
  frente: 1.35,                         // m del centro del puesto a ese lugar
  segundos: { canjeadora: 1, taller: 1.8 }, // con la tecla apretada
};
// Se paga con cualquier mezcla de materiales, por rareza de lo que se lleva.
export const PRECIO_CANJE = [0, 0, 150, 300, 500];
export const PRECIO_MEJORA = [0, 60, 120, 220, 380];
const PESO_OFERTA = [0, 0, 50, 36, 14];

export const totalMats = (mats) => MAT_ORDER.reduce((n, m) => n + (mats?.[m] || 0), 0);
/** Cobra `n` materiales sacando siempre del que más hay. Devuelve false (y no toca nada) si no alcanzan. */
export function cobrar(mats, n) {
  if (totalMats(mats) < n) return false;
  while (n > 0) {
    const m = MAT_ORDER.reduce((a, b) => (mats[b] > mats[a] ? b : a)), k = Math.min(n, 10, mats[m]);
    mats[m] -= k; n -= k;
  }
  return true;
}

/** Lo que ofrece una canjeadora: un arma rara o mejor, distinta de la anterior. */
export function nuevaOferta(antes = null, rand = Math.random) {
  for (;;) {
    const it = randomWeapon(true, rand), puede = WEAPONS[it.w].rarities.filter((r) => PRECIO_CANJE[r]);
    if (it.w === antes?.w) continue;
    return { w: it.w, rarity: rollRarity(PESO_OFERTA, puede, rand) };
  }
}
export const armaDe = (oferta) => ({ kind: 'weapon', w: oferta.w, rarity: oferta.rarity, mag: WEAPONS[oferta.w].mag });

/** La mejora que le toca a un arma: { rarity, precio }, o null si no es un arma o ya no sube más. */
export function mejoraDe(it) {
  if (it?.kind !== 'weapon') return null;
  const rarity = WEAPONS[it.w].rarities.find((r) => r > it.rarity);
  return rarity === undefined || !RARITIES[rarity] ? null : { rarity, precio: PRECIO_MEJORA[rarity] };
}

/** Distancia de alguien parado en (x, y, z) al frente del puesto, o Infinity si no lo puede usar desde ahí. */
export function distanciaPuesto(p, x, y, z, margen = 0) {
  const d = Math.hypot(p.fx - x, p.fz - z);
  return d <= PUESTO.alcance + margen && Math.abs(p.y - y) < 1.6 ? d : Infinity;
}
