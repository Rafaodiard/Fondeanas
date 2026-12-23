// Posiciones en binario (public/js/estados.js) y quién recibe qué y cada cuánto (servidor/reparto.js), más la redirección de
// los modelos a jsDelivr (servidor/cdn.js). Uso: node tools/red/reparto.mjs → tiene que terminar con "todo OK". ~3 s.
import path from 'node:path';
import { escribirEstado, escribirTiro, juntar, crearLector } from '../../public/js/estados.js';
import { WEAPONS, CONSUMABLES, RARITIES } from '../../public/js/items.js';
import { anotar, anotarTiro, anotarAuto, autoYa, repartir, olvidar } from '../../servidor/reparto.js';
import { piezaLarga } from '../../public/js/construccion.js';
import { World } from '../../public/js/world.js';
import { crearCdn } from '../../servidor/cdn.js';
import { levantar, cliente, espera, RAIZ } from '../util_servidor.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const azar = (a, b) => a + Math.random() * (b - a);

console.log('Ida y vuelta');
{
  const leer = crearLector(), manos = [[null], ['pico'], ...Object.keys(WEAPONS).map((w) => [w, RARITIES[3].color]), ...Object.entries(CONSUMABLES).map(([c, d]) => [c, d.color])];
  let mal = 0, bytes = 0, texto = 0; const N = 2000;
  for (let n = 0; n < N; n++) {
    const m = { id: 1 + Math.floor(azar(0, n % 2 ? 50 : 5e6)), c: Math.round(azar(0, 1e9)), p: [azar(-905, 905), azar(-20, 320), azar(-905, 905)].map((v) => +v.toFixed(2)), r: azar(-20, 20), s: ['falling', 'glider', 'ground', 'auto'][n % 4],
      a: n % 3 === 0, h: manos[n % manos.length], b: n % 7 === 0 ? 'paso_basico' : false, rl: n % 5 === 0 ? azar(0.1, 8) : 0, x: n % 4 === 0 ? [40, -100, 100, 1] : [0, 0, 0, 0], i: Math.round(azar(-160, 160)), k: n % 256 };
    const b = escribirEstado(m), [{ t, l: [q] }] = leer(juntar([b]));
    bytes += b.length; texto += JSON.stringify(m).length;
    const giro = Math.abs(Math.atan2(Math.sin(q.r - m.r), Math.cos(q.r - m.r)));
    if (t !== 'S' || q.id !== m.id || q.p.some((v, j) => Math.abs(v - m.p[j]) > 0.0051) || giro > 0.001 || q.s !== m.s || !!q.a !== m.a || q.h.join() !== m.h.join() || (q.b || false) !== m.b
      || Math.abs((q.rl || 0) - m.rl) > 0.04 || (q.x || [0, 0, 0, 0]).join() !== m.x.join() || Math.abs((q.i || 0) - m.i) > 0.81 || q.k !== m.k) { if (!mal++) console.log(m, q); }
  }
  ok(!mal, `${N} estados al azar vuelven iguales (${(bytes / N).toFixed(0)} bytes en vez de ${(texto / N).toFixed(0)})`);
  const [, a, b] = leer(juntar([], [escribirTiro({ id: 300, w: 'rifle', from: [1.25, 30, -400.5], to: [-20, 31.5, 7] }), escribirTiro({ id: 2, w: 'francotirador', from: [0, 1, 2], to: [3, 4, 5], v: [-259.9, 12.34, 100] })]));
  ok(a.t === 'shot' && a.id === 300 && a.w === 'rifle' && a.from.join() === '1.25,30,-400.5' && a.to.join() === '-20,31.5,7' && !a.v, 'un tiro');
  ok(b.id === 2 && b.w === 'francotirador' && Math.abs(b.v[0] + 259.9) < 0.02 && Math.abs(b.v[1] - 12.34) < 0.02, 'y una bala que viaja, con su velocidad');
  // el reloj da la vuelta cada 65 s: tiene que seguir para adelante
  const L = crearLector(), cs = [];
  for (let c = 60000; c < 60000 + 20 * 400; c += 400) cs.push(L(juntar([escribirEstado({ id: 1, c, p: [0, 0, 0], r: 0, s: 'ground' })]))[0].l[0].c);
  ok(cs.every((c, j) => !j || c - cs[j - 1] === 400), 'el reloj sigue parejo al dar la vuelta');
}

console.log('Quién recibe qué');
{
  const T0 = 1e6, bus = () => ({ x: 0, y: 260, z: 0 });
  const jugador = (id, x, mas = {}) => { const p = { id, pos: [x, 10, 0], state: 'ground', alive: true, bin: true, recibe: [], textos: [], lector: crearLector(), ...mas }; p.ws = { readyState: 1, bufferedAmount: 0, send: (d) => { if (typeof d === 'string') p.textos.push(JSON.parse(d)); else p.recibe.push(...p.lector(d)); } }; return p; };
  const sala = (...l) => ({ players: new Map(l.map((p) => [p.id, p])) });
  // corre `seg` segundos: cada jugador manda 15 estados por segundo y se reparte 20 veces por segundo
  const correr = (room, seg, paso) => { for (let t = 0, e = 0; t < seg * 1000; t += 50) { while (e * 66.7 <= t) { for (const p of room.players.values()) { paso?.(p, e); if (p.alive) anotar(p, { id: p.id, c: Math.round(e * 66.7), p: [...p.pos], r: p.r || 0, s: 'ground', a: !!p.apunta, k: 0, i: 0, h: ['pico'] }); } e++; } repartir(room, T0 + (room.t = (room.t || 0) + 50), bus); } };
  const de = (q, id) => q.recibe.flatMap((m) => (m.t === 'S' ? m.l : [])).filter((e) => e.id === id);
  const camina = (p) => { p.pos[2] += 0.4; };

  let a = jugador(1, 0), b = jugador(2, 20), c = jugador(3, 120), d = jugador(4, 400);
  correr(sala(a, b, c, d), 4, camina);
  const n = [2, 3, 4].map((id) => de(a, id).length / 4);
  ok(n[0] > 13.5 && n[1] > 6 && n[1] < 11 && n[2] > 3.5 && n[2] < 6, `por segundo: ${n[0]} del que está cerca, ${n[1]} del de más lejos y ${n[2]} del que está lejísimo`);
  ok(!de(a, 1).length, 'nunca lo propio');
  a = jugador(1, 0, { apunta: true, r: -Math.PI / 2 }); d = jugador(4, 300); c = jugador(3, -300);
  correr(sala(a, c, d), 4, (p) => { if (p !== a) p.pos[1] += 0.1; });
  ok(de(a, 4).length > 50 && de(a, 3).length < 25, `apuntando hacia uno lejano se lo ve completo (${de(a, 4).length} contra ${de(a, 3).length} del que quedó atrás)`);
  a = jugador(1, 0); b = jugador(2, 20);
  const room = sala(a, b);
  correr(room, 4, (p) => { if (p === a) camina(p); });
  const quieto = de(a, 2).length;
  ok(quieto >= 7 && quieto <= 10, `del que está quieto, ${quieto} en 4 s`);
  a.recibe.length = 0;
  // arranca: antes del primer estado nuevo tiene que llegar uno quieto de un momento antes
  let e0 = 0; for (let t = 0; t < 300; t += 50) { b.pos[2] += 0.4; anotar(b, { id: 2, c: 4100 + t, p: [...b.pos], r: 0, s: 'ground', a: false, k: 0, i: 0, h: ['pico'] }); repartir(room, T0 + (room.t += 50), bus); e0++; }
  const l = de(a, 2);
  ok(l.length >= e0 && l[0].p[2] === 0 && l[1].p[2] > 0 && l[1].c - l[0].c < 200, 'al moverse llega primero dónde estaba quieto, con su reloj');
  olvidar(b); a.recibe.length = 0; repartir(room, T0 + (room.t += 2000), bus); repartir(room, T0 + (room.t += 50), bus);
  ok(a.recibe.length === 1 && !a.recibe[0].l.length, 'sin nada nuevo llega un mensaje vacío por segundo');

  a = jugador(1, 0, { alive: false, mira: 4 }); b = jugador(2, 20); d = jugador(4, 400);
  correr(sala(a, b, d), 4, camina);
  ok(de(a, 4).length > 50 && de(a, 2).length < 25, 'eliminado: completo lo que está cerca del que mira');

  a = jugador(1, 0); b = jugador(2, 30); d = jugador(4, 450);
  const r2 = sala(a, b, d);
  anotarTiro(r2, { id: 2, w: 'rifle', from: [30, 11, 0], to: [90, 11, 0] }); repartir(r2, T0, bus);
  ok(a.recibe.some((m) => m.t === 'shot') && !b.recibe.some((m) => m.t === 'shot') && !d.recibe.some((m) => m.t === 'shot'), 'un tiro les llega a los que lo pueden oír, y no al que tiró');

  a = jugador(1, 0); b = jugador(2, 30); d = jugador(4, 450);
  const r3 = sala(a, b, d);
  for (let t = 0; t < 2000; t += 50) { anotarAuto(r3, { t: 'auto', a: 7, p: [t / 100, 0, 0] }, 2); repartir(r3, T0 + t, bus); }
  repartir(r3, T0 + 2300, bus);
  ok(a.textos.length === 40 && !b.textos.length && d.textos.length < 14 && d.textos.at(-1).p[0] === 19.5, `un auto: ${a.textos.length} avisos cerca, ${d.textos.length} lejos, y el último llega siempre`);
  anotarAuto(r3, { t: 'auto', a: 7, p: [25, 0, 0] }, 2); autoYa(r3, 7);
  ok(d.textos.at(-1).p[0] === 25, 'antes de explotar se manda dónde estaba');
}

console.log('Con el servidor');
{
  const S = await levantar({ SF_JUGADORES_MAPA: '30', SF_MATS: '100', RENDER_GIT_COMMIT: 'abcdef1234567890', RENDER_GIT_REPO_SLUG: 'alguien/juego' });
  const viejo = await cliente(S.PORT); viejo.send({ t: 'create', name: 'x' });
  const w = await viejo.hasta((m) => m.t === 'welcome');
  const { default: WebSocket } = await import('ws');
  const ws = new WebSocket(`ws://localhost:${S.PORT}`), lector = crearLector(), msgs = []; let id = 0;
  ws.on('message', (x, bin) => { for (const m of bin ? lector(x) : [JSON.parse(x)]) { msgs.push(m); if (m.t === 'welcome') id = m.id; } });
  await new Promise((r) => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'join', code: w.room.code, name: 'y', bin: 1 })); await espera(200);
  viejo.send({ t: 'start' }); await viejo.hasta((m) => m.t === 'phase', 9000);
  const manda = (m) => { viejo.send(m); ws.send(JSON.stringify(m)); };
  manda({ t: 'jump' });
  for (let k = 0; k < 10; k++) { manda({ t: 'state', c: 1000 + k * 66, p: [k, 60, 0], r: 0, s: 'ground', h: ['pico'] }); await espera(66); }
  await espera(100);
  ok(msgs.some((m) => m.t === 'S' && m.l.some((e) => e.id === viejo.id && e.p[0] === 9)) && !msgs.some((m) => m.t === 'S' && m.l.some((e) => e.id === id)), 'el que pide binario recibe las posiciones de los demás en binario');
  ok(viejo.de('state').some((m) => m.id === id && m.p[0] === 9), 'y el que no, en JSON como siempre');

  const W = new World(0, 1200), y = W.groundHeight(10, 2, 400), lista = [];
  viejo.send({ t: 'state', c: 9000, p: [10, y, 2], r: 0, s: 'ground', h: ['pico'] }); await espera(100);
  viejo.limpiar(); msgs.length = 0;
  for (let k = -2; k <= 2; k++) lista.push({ t: 'build', type: 'pared', i: 2, j: 0, y: Math.round(y) + k / 2, dir: 2, mat: 'piedra', n: 1 }); // alguna altura encastra
  for (const m of lista) { viejo.send(m); await espera(60); }
  const larga = viejo.de('structAdd')[0]?.s, corta = msgs.find((m) => m.t === 'structAdd')?.c;
  ok(larga && corta && Object.entries(larga).every(([k, v]) => (typeof v === 'number' ? Math.abs(piezaLarga(corta)[k] - v) <= (k === 'hp' ? 3 : 0.02) : piezaLarga(corta)[k] === v)), `una pieza puesta, en corto, se arma igual (${JSON.stringify(corta || '').length} letras en vez de ${JSON.stringify(larga || '').length})`);

  const pide = (ruta, cookie) => fetch(`http://localhost:${S.PORT}${ruta}`, { redirect: 'manual', headers: cookie ? { cookie } : {} });
  const info = await (await pide('/cdn.json')).json(), a = await pide('/models/armas.glb', `x=1; cdn=${info.version}`);
  ok(info.prueba.startsWith('https://cdn.jsdelivr.net/gh/alguien/juego@abcdef1234567890/public/') && info.bytes > 0, `/cdn.json dice con qué probar (${info.prueba.split('/').pop()})`);
  ok(a.status === 302 && a.headers.get('location') === 'https://cdn.jsdelivr.net/gh/alguien/juego@abcdef1234567890/public/models/armas.glb', 'con la cookie, los modelos se mandan a buscar a jsDelivr');
  ok((await pide('/models/armas.glb')).status === 200 && (await pide('/models/armas.glb', 'cdn=otra')).status === 200 && (await pide('/models/armas.glb?local', `cdn=${info.version}`)).status === 200 && (await pide('/js/main.js', `cdn=${info.version}`)).status === 200, 'sin ella (o con otra versión, con ?local, o si es código) los da este servidor');
  ws.close(); viejo.ws.close(); S.cerrar();
  const apagado = crearCdn(path.join(RAIZ, 'public'), {});
  ok(!apagado.info && apagado.redirigir({ headers: {}, url: '' }, 'x') === null, 'fuera de Render está apagado');
}
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
