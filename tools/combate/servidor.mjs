// Pruebas del servidor: que ningún mensaje raro lo tire, y que el combate cuente bien los tiros.
// Uso: node tools/combate/servidor.mjs  → tiene que terminar con "todo OK".
import net from 'node:net';
import WebSocket from 'ws';
import { WEAPONS, danioTiro, CARTUCHO_ANTES } from '../../public/js/items.js';
import { levantar, cliente, partida, espera } from '../util_servidor.mjs';
import { World } from '../../public/js/world.js';
import { MOV } from '../../public/js/movimiento.js';

let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const S = await levantar({ SF_ARMAS: '1', SF_JUGADORES_MAPA: '30' });
const vive = async () => { await espera(120); if (!S.vivo) return false; try { return (await (await fetch(`http://localhost:${S.PORT}/salud`)).json()).ok; } catch { return false; } };

console.log('Mensajes raros');
const raro = { toString: 1, valueOf: 1 };
{
  const a = await cliente(S.PORT);
  for (const m of ['{', 'null', '5', '[]', '{"t":5}', { t: 'join', code: raro }, { t: 'create', name: raro, token: raro }]) a.send(m);
  ok(await vive(), 'antes de entrar: códigos y nombres que no son texto');
  const b = await cliente(S.PORT);
  b.ws.on('error', () => {});
  b.send('x'.repeat(200000)); await espera(200);
  ok(await vive() && b.cerrado, 'un mensaje gigante corta esa conexión y nada más');
  const s = net.connect(S.PORT, 'localhost');
  s.on('error', () => {});
  s.write('GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n');
  await espera(150); s.write(Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff])); await espera(100); s.destroy();
  ok(await vive(), 'un cuadro de WebSocket mal armado');
  await fetch(`http://localhost:${S.PORT}/%00`).catch(() => {});
  ok(await vive(), 'la dirección /%00');
  a.ws.close();
}
{
  const [a, b] = await partida(S.PORT, 2);
  const T = ['state', 'pickup', 'drop', 'chestStart', 'chest', 'reload', 'shoot', 'impacto', 'sel', 'swing', 'build', 'edit', 'useStart', 'useEnd', 'subir', 'bajar', 'asiento', 'auto', 'atropello', 'choque', 'marca', 'embestida', 'fall', 'lanzar', 'sumStart', 'sum', 'levantar', 'levantarNo', 'modo', 'equipo', 'chat', 'bots', 'start'];
  const V = [null, 'length', 'filter', -1, 1e300, raro, [null], [1e300, 1e300, 1e300], [[]], {}, '__proto__'];
  const C = ['p', 'id', 'slot', 'idx', 'hits', 'from', 'to', 'a', 'pid', 'key', 'pz', 'res', 'at', 'n', 'type', 'mat', 'e', 'dir', 'v', 'o', 'rl', 'x', 'h', 'b', 'text', 'dmg', 'total', 'dif', 'auto'];
  let n = 0;
  for (const t of T) for (const v of V) { a.send({ t, ...Object.fromEntries(C.map((c) => [c, v])) }); if (++n % 60 === 0) await espera(700); }
  ok(await vive(), `${n} combinaciones de mensajes de partida con basura`);
  a.send({ t: 'fall', dmg: 100 }); await espera(200);
  ok(await vive(), 'y después morir tirando el inventario');
  ok(!S.salida.includes('Error en'), 'sin errores atrapados en la consola' + (S.salida.match(/Error en[\s\S]{0,300}/)?.[0] || ''));
  a.ws.close(); b.ws.close();
}

console.log('Combate');
{
  const [a, b] = await partida(S.PORT, 2, { sep: 20 });
  a.send({ t: 'sel', slot: 0 }); await espera(600);
  const slot = (w) => a.inv.slots.findIndex((s) => s?.w === w);
  const tiro = (w, hits) => a.send({ t: 'shoot', n: ++k, slot: slot(w), from: a.pos, to: b.pos, hits });
  let k = 0;
  const E = WEAPONS.escopeta;
  // más perdigones que los del arma
  a.limpiar(); tiro('escopeta', [{ pid: b.id, n: E.pellets }, ...Array(E.pellets - 1).fill({ pid: b.id, n: 1 })]);
  await espera(150);
  const h1 = a.de('hitConfirm');
  ok(h1.length === 1, 'los perdigones de más no cuentan');
  a.send({ t: 'reload', slot: slot('escopeta') });
  await espera(Math.max(1200, E.cooldown * 1100));
  // un perdigón a la cabeza no hace que todos sean a la cabeza
  a.limpiar(); tiro('escopeta', [{ pid: b.id, n: E.pellets, nh: 1 }]);
  await espera(150);
  const h2 = a.de('hitConfirm')[0];
  ok(h2 && h2.head && h2.dmg < h1[0].dmg * 1.3 && h2.dmg > h1[0].dmg, `un perdigón a la cabeza: ${h1[0].dmg} → ${h2?.dmg}`);
  a.ws.close(); b.ws.close();
}
{
  // daño por distancia, cabeza y tope (las cuentas que usa el servidor)
  const it = (w, rarity = 2) => ({ w, rarity });
  ok(danioTiro(it('rifle'), 1, 0, 10) === 33 && danioTiro(it('rifle'), 1, 0, 200) < 33 * 0.7, 'el rifle pega menos de lejos');
  ok(danioTiro(it('escopeta', 4), 10, 10, 2) === WEAPONS.escopeta.tope, 'la escopeta a la cabeza no pasa del tope');
  let baja = true; for (let d = 0; d < 60; d++) baja &&= danioTiro(it('escopeta'), 10, 0, d + 1) <= danioTiro(it('escopeta'), 10, 0, d);
  ok(baja, 'el daño nunca sube con la distancia');
}
for (const [w, SF_ARMAS] of [['recarga', '1'], ['viaje', '2']]) {
  const Z = await levantar({ SF_ARMAS, SF_JUGADORES_MAPA: '30' });
  const [a, b] = await partida(Z.PORT, 2, { sep: 60 });
  const slot = (x) => a.inv.slots.findIndex((s) => s?.w === x);
  let k = 0;
  const tiro = (x, m = {}) => a.send({ t: 'shoot', n: ++k, slot: slot(x), from: a.pos, to: b.pos, ...m });
  if (w === 'recarga') {
    console.log('Recarga por cartucho y cambio de arma');
    const s = slot('escopeta'), def = WEAPONS.escopeta;
    for (let i = 0; i < 3; i++) { tiro('escopeta', { hits: [] }); await espera(def.cooldown * 1000 + 30); }
    a.limpiar(); a.send({ t: 'reload', slot: s });
    await espera((CARTUCHO_ANTES + def.cartucho * 1.5) * 1000);
    ok(a.inv.slots[s].mag === def.mag - 2, `entró un cartucho (${a.inv.slots[s].mag} de ${def.mag})`);
    tiro('escopeta', { hits: [] }); await espera(def.cartucho * 2000);
    a.send({ t: 'drop', slot: 4 }); await espera(100);
    ok(a.inv.slots[s].mag === def.mag - 3, 'tirar corta la recarga');
    a.send({ t: 'sel', slot: slot('rifle') }); tiro('rifle', { hits: [] }); await espera(100);
    const r = slot('rifle'), m0 = a.inv.slots[r].mag;
    ok(m0 === WEAPONS.rifle.mag, 'recién sacada el arma no tira');
    await espera(WEAPONS.rifle.saca * 1000); tiro('rifle', { hits: [] }); a.send({ t: 'drop', slot: 0 }); await espera(100);
    ok(a.inv.slots[r].mag === m0 - 1, 'y cuando termina de sacarla, sí');
  } else {
    console.log('Balas y cohetes que viajan');
    const v = [WEAPONS.francotirador.vel, 0, 0];
    b.limpiar(); a.limpiar(); tiro('francotirador', { v });
    a.send({ t: 'impacto', n: 99, at: b.pos, h: { pid: b.id, nh: 0 } }); await espera(100);
    ok(!a.de('hitConfirm').length, 'un impacto de un tiro que no existe no vale');
    ok(b.de('shot')[0]?.v?.[0] === v[0], 'los demás reciben la velocidad de la bala');
    await espera(200);
    a.send({ t: 'impacto', n: k, at: b.pos, h: { pid: b.id, nh: 0 } }); a.send({ t: 'impacto', n: k, at: b.pos, h: { pid: b.id, nh: 0 } }); await espera(100);
    ok(a.de('hitConfirm').length === 1 && a.de('hitConfirm')[0].dmg >= 95, `la bala pega una sola vez (${a.de('hitConfirm').map((h) => h.dmg)})`);
    a.limpiar(); tiro('lanzacohetes', { v: [WEAPONS.lanzacohetes.vel, 0, 0] });
    a.send({ t: 'impacto', n: k, at: b.pos }); await espera(100);
    ok(!a.de('boom').length, 'un cohete no llega a 60 m en un instante');
    ok(!Z.salida.includes('Error en'), 'sin errores en la consola');
  }
  a.ws.close(); b.ws.close(); Z.cerrar();
}
{
  const [a, b] = await partida(S.PORT, 2, { sep: 5 });
  // tiros de subfusil que llegan amontonados por la red: valen todos
  const slot = a.inv.slots.findIndex((s) => s?.w === 'subfusil'), def = WEAPONS.subfusil, N = 28;
  const antes = a.inv.slots[slot].mag;
  const t0 = Date.now();
  let llega = 0;
  for (let i = 0; i < N; i++) {
    llega = Math.max(llega, t0 + i * def.cooldown * 1000 + 30 + Math.random() * 70);
    setTimeout(() => a.send({ t: 'shoot', n: i + 1, slot, from: a.pos, to: [0, 0, 50], hits: [] }), llega - Date.now());
  }
  await espera(N * def.cooldown * 1000 + 300);
  a.send({ t: 'drop', slot: 4 }); await espera(100);
  ok(antes - a.inv.slots[slot].mag === N, `${antes - a.inv.slots[slot].mag} de ${N} tiros de subfusil aceptados con 30-100 ms de red`);
  ok(a.inv.nt === N, 'el inventario dice hasta qué tiro contó');
  // tirar a lo loco: no pasa la cadencia
  const slotP = a.inv.slots.findIndex((s) => s?.w === 'pistola'), mp = a.inv.slots[slotP].mag;
  for (let i = 0; i < 14; i++) a.send({ t: 'shoot', n: N + 1 + i, slot: slotP, from: a.pos, to: [0, 0, 50], hits: [] });
  await espera(150);
  ok(mp - a.inv.slots[slotP].mag <= 5, `14 tiros de pistola de golpe: valen ${mp - a.inv.slots[slotP].mag}`);
  // la partida termina si el rival se va
  a.limpiar(); b.ws.close();
  const fin = await a.hasta((m) => m.t === 'matchEnd', 2000);
  ok(fin && fin.winner === a.id, 'si el rival se desconecta, la partida termina y ganás');
  a.ws.close();
}
{
  console.log('Rifle de ráfaga, táctica y revólver');
  const Z = await levantar({ SF_ARMAS: '5', SF_JUGADORES_MAPA: '30' });
  const [a, b] = await partida(Z.PORT, 2, { sep: 20 });
  const slot = (x) => a.inv.slots.findIndex((s) => s?.w === x), mag = (x) => a.inv.slots[slot(x)].mag;
  const D = WEAPONS.rafaga, [porR, cada] = D.rafaga, R = 5;
  let k = 0;
  const tiro = (x, hits = []) => a.send({ t: 'shoot', n: ++k, slot: slot(x), from: a.pos, to: b.pos, hits });
  a.send({ t: 'sel', slot: slot('rafaga') }); await espera(D.saca * 1000);
  const t0 = Date.now(), m0 = mag('rafaga');
  let llega = 0;
  for (let r = 0; r < R; r++) for (let i = 0; i < porR; i++) {
    llega = Math.max(llega, t0 + (r * D.cooldown + i * cada) * 1000 + 30 + Math.random() * 70);
    setTimeout(() => tiro('rafaga'), llega - Date.now());
  }
  await espera(R * D.cooldown * 1000 + 200); a.send({ t: 'sel', slot: slot('revolver') }); await espera(WEAPONS.revolver.saca * 1000 + 50);
  a.send({ t: 'drop', slot: 0 }); await espera(100);
  ok(m0 - mag('rafaga') === R * porR, `ráfaga: valen los ${R * porR} tiros de ${R} ráfagas con 30-100 ms de red (${m0 - mag('rafaga')})`);
  a.limpiar(); tiro('revolver', [{ pid: b.id, n: 1, nh: 0 }]); await espera(100);
  ok(a.de('hitConfirm')[0]?.dmg === WEAPONS.revolver.dmg[4], `revólver: ${a.de('hitConfirm')[0]?.dmg} de daño`);
  a.send({ t: 'sel', slot: slot('rafaga') }); await espera(D.saca * 1000);
  const m1 = mag('rafaga'); for (let i = 0; i < 12; i++) tiro('rafaga');
  await espera(100); a.send({ t: 'sel', slot: slot('tactica') }); await espera(100); a.send({ t: 'drop', slot: 1 }); await espera(100);
  ok(m1 - mag('rafaga') <= porR + 1, `12 tiros de golpe con el de ráfaga: valen ${m1 - mag('rafaga')}`);
  await espera(WEAPONS.tactica.saca * 1000);
  const mt = mag('tactica'); for (let i = 0; i < 2; i++) { tiro('tactica'); await espera(WEAPONS.tactica.cooldown * 1000 + 30); }
  a.send({ t: 'reload', slot: slot('tactica') }); await espera(2500);
  ok(mag('tactica') === mt, `táctica: tira y vuelve a cargar de a uno (${mag('tactica')} de ${mt})`);
  ok(!Z.salida.includes('Error en'), 'sin errores en la consola');
  a.ws.close(); b.ws.close(); Z.cerrar();
}
S.cerrar();

console.log('Movimiento (sin SF_PRUEBAS)');
{
  const R = await levantar({ SF_PRUEBAS: '', SF_JUGADORES_MAPA: '30' });
  const cs = await partida(R.PORT, 2, { x: 5000 }); // posiciones imposibles: no se aceptan
  const [a, b] = cs;
  b.limpiar();
  a.send({ t: 'state', p: [0, 10, 0], r: 0, s: 'ground' });
  const c = await a.hasta((m) => m.t === 'corregir');
  ok(c, 'teletransportarse desde el bus: el servidor lo devuelve');
  ok(!b.de('state').length, 'y los demás no lo ven');
  // moverse normal: picada a 72 m/s y después corriendo, 15 veces por segundo y con la red a los saltos
  const mundo = new World(0, 1200), piso = () => Math.max(MOV.AGUA, mundo.groundHeight(x, z));
  let [x, y, z] = c.p, cae = 0; a.limpiar();
  for (; y > piso() && cae < 200; cae++) { x += 8 / 15; y = Math.max(piso(), y - 72 / 15); if (cae % 7) a.send({ t: 'state', p: [x, y, z], r: 0, s: 'falling' }); await espera(1000 / 15); }
  for (let i = 0; i < 45; i++) { x += 17 / 15; a.send({ t: 'state', p: [x, piso(), z], r: 0, s: 'ground' }); await espera(1000 / 15); }
  ok(!a.de('corregir').length, 'caer en picada y deslizarse a fondo no se corrige');
  R.cerrar();
}
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
