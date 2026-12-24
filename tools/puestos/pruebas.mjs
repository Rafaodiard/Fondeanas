// Pruebas de la canjeadora y el banco de mejoras (servidor de verdad): dónde están, precios, tiempos y que no se pueda hacer
// trampa. Uso: node tools/puestos/pruebas.mjs
import { World } from '../../public/js/world.js';
const ISLAND_SIZE = 1200;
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
ok(w.puestos.length === 18, `hay ${w.puestos.length} puestos en la isla entera`);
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
  const ofertas = [...c.partida.snap.puestos], T = PUESTO.segundos;
  ok(ofertas.length === 18 && ofertas.every((o, i) => !!o === (w.puestos[i].tipo === 'canjeadora')), 'al empezar llegan las ofertas de cada canjeadora');
  c.send({ t: 'puestoCancel' }); // cualquier cosa rara: no se cae
  const foto = () => structuredClone(c.inv);
  const ir = async (q, p) => { q.send({ t: 'state', p: [p.fx, w.groundHeight(p.fx, p.fz, p.y + 1), p.fz], r: 0, s: 'ground' }); await espera(120); };
  const usar = async (q, id, slot, seg) => { q.limpiar(); q.send({ t: 'puestoStart', id, slot }); await espera(seg * 1000); q.send({ t: 'puesto', id, slot }); await espera(150); for (const m of q.de('puesto')) if (m.o) ofertas[m.id] = m.o; };
  const iT = w.puestos.findIndex((p) => p.tipo === 'taller'), iC = w.puestos.findIndex((p) => p.tipo === 'canjeadora');

  await usar(c, iC, -1, T.canjeadora);
  ok(!c.de('puesto').length, 'de lejos no se puede canjear');
  await ir(c, w.puestos[iC]);
  await usar(c, iC, -1, 0.4);
  ok(!c.de('puesto').length, 'soltando antes de tiempo tampoco');
  let pre = foto(); // arranca con cinco armas
  await usar(c, iC, -1, T.canjeadora);
  ok(c.de('lleno').length === 1 && totalMats(c.inv.mats) === totalMats(pre.mats), 'con todo ocupado y el pico en la mano no cobra nada');
  c.send({ t: 'drop', slot: 2 }); await espera(100);
  pre = foto();
  const of1 = ofertas[iC];
  await usar(c, iC, -1, T.canjeadora);
  const g = c.inv.slots[2];
  ok(g?.w === of1.w && g.rarity === of1.rarity && totalMats(c.inv.mats) === totalMats(pre.mats) - PRECIO_CANJE[of1.rarity] && c.inv.ammo[WEAPONS[of1.w].ammo] > pre.ammo[WEAPONS[of1.w].ammo], `con un lugar libre da ${of1.w} con balas y cobra ${PRECIO_CANJE[of1.rarity]}`);
  ok(ofertas[iC].w !== of1.w, 'después de cada canje ofrece otra arma');
  pre = foto();
  const of = ofertas[iC];
  await usar(c, iC, 0, T.canjeadora);
  ok(c.inv.slots[0].w === of.w && !!c.de('itemsAdd').flatMap((x) => x.items).find((it) => it.w === pre.slots[0].w), 'con un arma en la mano la cambia y la otra queda en el piso');

  // el banco
  let S = c.inv.slots.findIndex((s) => mejoraDe(s));
  for (let k = 0; S < 0 && k < 9; k++) { const o = ofertas[iC]; if (totalMats(c.inv.mats) < PRECIO_CANJE[o.rarity]) break; await usar(c, iC, 1, T.canjeadora); S = c.inv.slots.findIndex((s) => mejoraDe(s)); } // tocaron dos legendarias
  await usar(c, iT, S, T.taller);
  ok(!c.de('puesto').length, 'de lejos no se puede mejorar');
  await ir(c, w.puestos[iT]);
  pre = foto(); d.limpiar();
  const m = mejoraDe(pre.slots[S]);
  await usar(c, iT, S, T.taller);
  ok(c.inv.slots[S].rarity === m.rarity && totalMats(c.inv.mats) === totalMats(pre.mats) - m.precio && m.precio === PRECIO_MEJORA[m.rarity], `mejora ${pre.slots[S].w} y cobra ${m.precio}`);
  ok(!!d.de('puesto').find((x) => x.arma && x.por === c.id), 'los demás se enteran');
  pre = foto();
  await usar(c, iT, 99, 0.1); await usar(c, 'x', S, 0.1); await usar(c, -1, S, 0.1); await usar(c, '__proto__', S, 0.1); await usar(c, null, S, 0.1);
  ok(srv.vivo && totalMats(c.inv.mats) === totalMats(pre.mats), 'con datos raros no pasa nada');
  // con otro jugador que no tiene con qué pagar
  const pobre = d; await ir(pobre, w.puestos[iC]);
  let veces = 0;
  while (veces < 40) { const antes = totalMats(pobre.inv.mats), of = ofertas[iC]; await usar(pobre, iC, 0, T.canjeadora); veces++; if (antes < PRECIO_CANJE[of.rarity]) { ok(totalMats(pobre.inv.mats) === antes, `sin materiales suficientes (${antes} de ${PRECIO_CANJE[of.rarity]}) no canjea`); break; } }
  ok(Object.values(pobre.inv.mats).every((n) => n >= 0), 'nunca queda en menos de cero');
  ok(srv.vivo, 'el servidor sigue andando');
} finally { srv.cerrar(); }
console.log(mal ? `${mal} FALLAS` : 'todo bien');
process.exit(mal ? 1 : 0);
