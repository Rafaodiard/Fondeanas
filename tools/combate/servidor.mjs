// Pruebas del servidor: que ningún mensaje raro lo tire, y que el combate cuente bien los tiros.
// Uso: node tools/combate/servidor.mjs  → tiene que terminar con "todo OK".
import net from 'node:net';
import WebSocket from 'ws';
import { WEAPONS } from '../../public/js/items.js';
import { levantar, cliente, partida, espera } from '../util_servidor.mjs';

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
  const T = ['state', 'pickup', 'drop', 'chestStart', 'chest', 'reload', 'shoot', 'sel', 'swing', 'build', 'edit', 'useStart', 'useEnd', 'subir', 'bajar', 'asiento', 'auto', 'atropello', 'choque', 'marca', 'embestida', 'fall', 'chat', 'bots', 'start'];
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
  a.send({ t: 'sel', slot: 0 }); await espera(50);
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
  let [x, y, z] = c.p; a.limpiar();
  for (let i = 0; i < 45; i++) { y -= 72 / 15; x += 8 / 15; if (i % 7) a.send({ t: 'state', p: [x, y, z], r: 0, s: 'falling' }); await espera(1000 / 15); }
  for (let i = 0; i < 45; i++) { x += 17 / 15; a.send({ t: 'state', p: [x, y, z], r: 0, s: 'ground' }); await espera(1000 / 15); }
  ok(!a.de('corregir').length, 'caer en picada y deslizarse a fondo no se corrige');
  R.cerrar();
}
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
