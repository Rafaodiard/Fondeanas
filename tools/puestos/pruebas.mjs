// Pruebas de la canjeadora y el banco de mejoras (servidor de verdad): dónde están, precios, tiempos y que no se pueda hacer
// trampa. Uso: node tools/puestos/pruebas.mjs
import { World } from '../../public/js/world.js';
import { ISLAND_SIZE } from '../../public/js/zonaJuego.js';
import { WEAPONS } from '../../public/js/items.js';
import { PRECIO_CANJE, PRECIO_MEJORA, PUESTO, cobrar, distanciaPuesto, mejoraDe, nuevaOferta, totalMats } from '../../public/js/puestos.js';
import { levantar, partida, espera } from '../util_servidor.mjs';

let mal = 0;
const ok = (c, t) => { console.log(`${c ? 'ok ' : 'MAL'} ${t}`); if (!c) mal++; };

// ---------- Reglas ----------
{
  const m = { madera: 100, piedra: 40, metal: 0 };
  ok(!cobrar(m, 150) && m.madera === 100 && m.piedra === 40, 'si no alcanza no cobra nada');
  ok(cobrar(m, 120) && totalMats(m) === 20 && m.madera >= 0 && m.piedra >= 0, 'cobra justo, con cualquier mezcla');
  let bien = true, antes = null;
  for (let i = 0; i < 3000; i++) { const o = nuevaOferta(antes); if (!WEAPONS[o.w].rarities.includes(o.rarity) || !PRECIO_CANJE[o.rarity] || o.w === antes?.w) bien = false; antes = o; }
  ok(bien, 'las ofertas son armas que existen, raras o mejores, y no se repiten seguidas');
  ok(mejoraDe({ kind: 'weapon', w: 'pistola', rarity: 3 }) === null && mejoraDe({ kind: 'weapon', w: 'rifle', rarity: 0 }).rarity === 1 && mejoraDe(null) === null, 'cada arma sube hasta su rareza más alta');
}

// ---------- En el mapa ----------
const w = new World(0, ISLAND_SIZE);
ok(w.puestos.length === 16, `hay ${w.puestos.length} puestos en la isla entera`);
for (const p of w.puestos) {
  const nom = `${p.tipo} (${p.x}, ${p.z})`, q = { x: p.fx, y: w.groundHeight(p.fx, p.fz, p.y + 1), z: p.fz }, a = { ...q };
  w.collide(q, 0.45, 1.8);
  if (Math.hypot(q.x - a.x, q.z - a.z) > 0.02 || distanciaPuesto(p, q.x, q.y, q.z) === Infinity) ok(false, `${nom}: no hay lugar para pararse adelante`);
  for (const l of [...w.lootSpots, ...w.chestSpots]) if (Math.hypot(l.x - p.x, l.z - p.z) < 1.8) ok(false, `${nom}: pisa loot`);
  for (const c of w.circles) if (Math.hypot(c.x - p.x, c.z - p.z) < c.r + 1.5) ok(false, `${nom}: hay un árbol o una roca encima`);
  const alt = [-1.4, 1.4].flatMap((i) => [-0.7, 0.7].map((j) => w.terrainHeight(p.x + (p.r & 1 ? j : i), p.z + (p.r & 1 ? i : j))));
  if (Math.max(...alt) - Math.min(...alt) > 0.4) ok(false, `${nom}: el piso no es plano`);
}

// ---------- Contra el servidor ----------
const srv = await levantar({ SF_ARMAS: '1', SF_MATS: '500', SF_JUGADORES_MAPA: '30' });
try {
  const [c, d] = await partida(srv.PORT, 2, { x: 0, z: 20 });
  const ofertas = c.partida.snap.puestos;
  ok(ofertas.length === 16 && ofertas.every((o, i) => !!o === (w.puestos[i].tipo === 'canjeadora')), 'al empezar llegan las ofertas de cada canjeadora');
  const ir = async (q, p) => { q.send({ t: 'state', p: [p.fx, w.groundHeight(p.fx, p.fz, p.y + 1), p.fz], r: 0, s: 'ground' }); await espera(120); };
  const usar = async (q, id, slot, seg) => { q.send({ t: 'puestoStart', id, slot }); await espera(seg * 1000); q.limpiar(); q.send({ t: 'puesto', id, slot }); await espera(150); };
  // el banco: rifle de la mano
  const iT = w.puestos.findIndex((p) => p.tipo === 'taller'), iC = w.puestos.findIndex((p) => p.tipo === 'canjeadora');
  const S = c.inv.slots.findIndex((s) => s?.kind === 'weapon' && mejoraDe(s)), antes = structuredClone(c.inv);
  await usar(c, iT, S, PUESTO.segundos.taller);
  ok(!c.de('puesto').length && c.inv.slots[S].rarity === antes.slots[S].rarity, 'de lejos no se puede mejorar');
  await ir(c, w.puestos[iT]);
  await usar(c, iT, S, 0.4);
  ok(!c.de('puesto').length, 'soltando antes de tiempo no mejora');
  await usar(c, iT, S, PUESTO.segundos.taller);
  const m = mejoraDe(antes.slots[S]);
  ok(c.inv.slots[S].rarity === m.rarity && totalMats(c.inv.mats) === totalMats(antes.mats) - m.precio && m.precio === PRECIO_MEJORA[m.rarity], `mejora ${antes.slots[S].w} y cobra ${m.precio}`);
  ok(!!d.de('puesto').find((x) => x.arma && x.por === c.id), 'los demás se enteran');
  await usar(c, iT, 99, PUESTO.segundos.taller); await usar(c, 'x', S, 0.1); await usar(c, -1, S, 0.1);
  ok(srv.vivo && c.inv.slots[S].rarity === m.rarity, 'con datos raros no pasa nada');
  // la canjeadora
  await ir(c, w.puestos[iC]);
  const of = c.partida.snap.puestos[iC], pre = structuredClone(c.inv), libre = pre.slots.indexOf(null), en = libre >= 0 ? libre : S;
  await usar(c, iC, S, PUESTO.segundos.canjeadora);
  const g = c.inv.slots[en], nueva = c.de('puesto')[0]?.o;
  ok(g?.w === of.w && g.rarity === of.rarity && totalMats(c.inv.mats) === totalMats(pre.mats) - PRECIO_CANJE[of.rarity], `canjea ${of.w} por ${PRECIO_CANJE[of.rarity]}`);
  ok(nueva && nueva.w !== of.w, 'y después ofrece otra arma');
  if (libre < 0) ok(!!c.de('itemsAdd').flatMap((x) => x.items).find((it) => it.w === pre.slots[S].w), 'con todo ocupado, lo de la mano queda en el piso');
  // gastar todo: al final no alcanza y no cobra
  for (let k = 0; k < 12 && totalMats(c.inv.mats) >= 150; k++) { const t = totalMats(c.inv.mats); await usar(c, iC, S, PUESTO.segundos.canjeadora); if (totalMats(c.inv.mats) === t) break; }
  const resto = totalMats(c.inv.mats);
  await usar(c, iC, S, PUESTO.segundos.canjeadora);
  ok(resto >= 0 && totalMats(c.inv.mats) <= resto && Object.values(c.inv.mats).every((n) => n >= 0), `nunca queda en menos de cero (sobraron ${resto})`);
  ok(srv.vivo, 'el servidor sigue andando');
} finally { srv.cerrar(); }
console.log(mal ? `${mal} FALLAS` : 'todo bien');
process.exit(mal ? 1 : 0);
