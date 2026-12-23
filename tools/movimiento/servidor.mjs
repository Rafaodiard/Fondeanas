// Daño por caída contra el servidor de verdad: lo calcula él con las posiciones que recibe.
// Uso: node tools/movimiento/servidor.mjs  → tiene que terminar con "todo OK".
import { danioCaida } from '../../public/js/movimiento.js';
import { levantar, partida, espera } from '../util_servidor.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const AIRE = 8, TREPA = 64;
const S = await levantar({ SF_JUGADORES_MAPA: '30' });
const [a, b, c] = await partida(S.PORT, 3, { sep: 30 });
const st = async (j, y, k = 0, s = 'ground') => { j.send({ t: 'state', p: [j.pos[0], y, j.pos[2]], r: 0, s, k }); await espera(30); };
const vida = (j) => j.inv.hp;

await st(a, 60); await st(a, 61.4, AIRE); await st(a, 60); await espera(80);
ok(vida(a) === 100, 'un salto no lastima');
await st(a, 60, AIRE); await st(a, 55, AIRE); await st(a, 46, AIRE); await st(a, 44); await espera(80);
ok(vida(a) === 100 - danioCaida(16), `caer 16 m saca ${danioCaida(16)}`);
const antes = vida(a);
await st(a, 44); await espera(80); ok(vida(a) === antes, 'y una sola vez');
await st(a, 44, AIRE); await st(a, 30, AIRE); await st(a, 29, TREPA); await st(a, 30); await espera(80);
ok(vida(a) === antes, 'agarrarse de un borde corta la caída');
await st(a, 200, 0, 'falling'); await st(a, 100, 0, 'glider'); await st(a, 30); await espera(80);
ok(vida(a) === antes, 'con el paracaídas tampoco');
await st(a, 30, AIRE); await st(a, -1.3); await espera(80);
ok(vida(a) === antes, 'ni cayendo al agua');
await st(b, 90, AIRE); await st(b, 60);
ok(!!(await b.hasta((m) => m.t === 'death' && m.id === b.id && m.cause === 'fall', 1500)) , 'de muy alto se muere');
S.cerrar();

// sin SF_PRUEBAS el cliente no puede decir cuánto se lastimó
const N = await levantar({ SF_JUGADORES_MAPA: '30', SF_PRUEBAS: '' });
const [d] = await partida(N.PORT, 2, { sep: 5 });
const hp = d.inv?.hp ?? 100; d.send({ t: 'fall', dmg: 50 }); await espera(200);
ok((d.inv?.hp ?? 100) === hp, 'el mensaje viejo «fall» ya no hace nada en una partida real');
N.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
