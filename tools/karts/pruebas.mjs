// Pruebas de Kartazo sin navegador: poderes, mensajes binarios y una carrera entera por la red con personas simuladas (que
// manejan con el piloto automático) y rivales de la compu. Uso: node tools/karts/pruebas.mjs (~1 min) → "todo OK".
import WebSocket from 'ws';
import { levantar, espera } from '../util_servidor.mjs';
import { pistaDe, PISTAS } from '../../public/juegos/karts/js/pistas.js';
import { golpear, mover, nuevoKart, prestaciones, ubicarKart } from '../../public/juegos/karts/js/fisica.js';
import { manejar, nuevaMente, pensar } from '../../public/juegos/karts/js/piloto.js';
import { lugarMovil, porEsquivar, tocarMoviles } from '../../public/juegos/karts/js/moviles.js';
import { combinar } from '../../public/juegos/karts/js/catalogo.js';
import { BYTES, LISTA, M, escribir, horaEntera, leer, marcasDe, moverTiro, nuevoTiro, sortear } from '../../public/juegos/karts/js/poderes.js';

let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };

console.log('Poderes');
const cuenta = (l, lejos) => { const c = {}; for (let i = 0; i < 4000; i++) { const p = sortear(l, lejos); c[p] = (c[p] || 0) + 1; } return c; };
const pri = cuenta(0), ult = cuenta(1, 200), ultCerca = cuenta(1, 5);
ok(!pri.bondi && !pri.bombo && !pri.barrilete && pri.dulce > 800, 'el primero recibe defensa, no bondi ni murga');
ok(ult.bondi > 800 && !ult.dulce && !ultCerca.bondi, 'el último recibe bondi y murga, y el bondi solo si está lejos');
ok(Object.keys(cuenta(0.5, 100)).length >= 8, 'en el medio puede tocar casi cualquiera');

console.log('Mensaje binario');
{
  const v = new DataView(new ArrayBuffer(BYTES)), k = { ...nuevoKart(prestaciones(combinar('zorro', 'mate'))), x: -213.37, y: 11.2, z: 188.04, ang: 4, v: 33.1, lat: -2.5, giro: 1.2, dir: -0.6, angVis: 0.4, avance: 3411.6, derrape: 1, nivel: 3, turbo: 1, burbuja: 3 };
  escribir(v, 0, 7, k, 1766516400123); const o = leer(v, 0);
  ok(o.slot === 7 && Math.abs(o.x - k.x) < 0.011 && Math.abs(o.ang - (4 - Math.PI * 2)) < 1e-3 && Math.abs(o.avance - k.avance) < 0.06 && Math.abs(o.v - k.v) < 0.011, 'va y vuelve con la precisión esperada');
  ok(o.marcas === marcasDe(k) && o.marcas & M.DER_D && o.marcas & M.NIVEL1 && o.marcas & M.NIVEL2 && o.marcas & M.BURBUJA && !(o.marcas & M.LLEGO), 'marcas');
  ok(horaEntera(o.hora, 1766516400300) === 1766516400123 && horaEntera(o.hora, 1766516400100) === 1766516400123, 'la hora corta se completa bien');
}

console.log('Tiros');
for (const d of PISTAS) {
  const pista = pistaDe(d.id), g = pista.grilla(0), k = { ...g, v: 25, cor: 0, corte: null };
  const p = nuevoTiro(1, 'bombucha', 1, k); let t = 0, afuera = 0; while (!p.fin && t < 10) { moverTiro(p, 1 / 30, pista); t += 1 / 30; if (pista.ubicar(p.x, p.z, p.y, p).lim > 2.5) afuera++; }
  const b = nuevoTiro(2, 'barrilete', 1, k, false, 2), meta = pista.eje.punto(pista.sLargada + 160, 2); let dmin = 1e9; t = 0; while (!b.fin && t < 12) { moverTiro(b, 1 / 30, pista, meta); t += 1 / 30; dmin = Math.min(dmin, Math.hypot(b.x - meta.x, b.z - meta.z)); }
  ok(p.fin && !afuera && dmin < 1.9, `${d.id}: la bombucha no atraviesa paredes y el barrilete llega (${dmin.toFixed(1)} m)`);
}
{ const k = nuevoKart(prestaciones(combinar('zorro', 'mate'))); k.murga = 3; ok(!golpear(k, 1), 'con murga no te frenan'); k.murga = 0; ok(golpear(k, 1) && !golpear(k, 1), 'después de un golpe hay un rato de respiro'); }

console.log('Manejo');
{
  const p = pistaDe('costanera'), st = prestaciones(combinar('zorro', 'clasico')), peor = [];
  for (const g of [0.2, 0.5, 0.9, 1.4]) { const k = nuevoKart(st); ubicarKart(k, p, p.eje.punto(p.eje.metros(0.8))); k.bloqueado = false; k.v = 28; k.ang -= g; let m = 99; for (let i = 0; i < 180; i++) { mover(k, { acel: 1, freno: 0, dir: 0, salto: false }, 1 / 60, p); if (i > 90) m = Math.min(m, k.v); } peor.push(m); }
  ok(Math.min(...peor) > 10, `contra la pared se resbala, no queda clavado (${peor.map((v) => v.toFixed(0)).join(', ')} m/s)`);
}

console.log('Saltos con barrilete');
for (const d of PISTAS) {
  const p = pistaDe(d.id), r = p.rampas.find((q) => q.planeo), bien = [];
  for (const [cil, v] of [['tranqui', 10], ['normal', 29], ['rapido', 40]]) for (const lado of [-5, 0, 5]) {
    const k = nuevoKart(prestaciones(combinar('zorro', 'clasico'), cil)), m = nuevaMente('normal', 'pinguino'); ubicarKart(k, p, p.eje.punto(r.s - 14, lado)); k.bloqueado = false; k.v = v;
    let vuela = false, cayo = false; for (let i = 0; i < 420; i++) { mover(k, manejar(k, m, p, 1 / 60), 1 / 60, p); vuela ||= k.planea; cayo ||= k.caido > 0; } bien.push(vuela && !cayo);
  }
  const k = nuevoKart(prestaciones(combinar('zorro', 'clasico'))); ubicarKart(k, p, p.eje.punto(r.s - 4)); k.bloqueado = false; k.sBien = r.s; k.corBien = 0; k.caido = 0.1; k.yFondo = k.y; const antes = k.avance; for (let i = 0; i < 60; i++) mover(k, { acel: 0, freno: 0, dir: 0, salto: false }, 1 / 60, p);
  ok(bien.every(Boolean) && k.suelo && !k.caido && k.avance > antes + 25, `${d.id}: se cruza a cualquier velocidad y quien se cae vuelve del otro lado`);
}

console.log('Obstáculos que se mueven');
let conT = 0, sinT = 0;
for (const d of PISTAS) {
  const p = pistaDe(d.id), q = {}, W = {}; let salio = 0, tapa = 0;
  for (const m of p.moviles) {
    if (m.modo !== 'cae') for (let ms = 0; ms < m.T * 1000; ms += 50) { lugarMovil(m, p.eje, ms, q); p.eje.ubicar(q.x, q.z, null, W); if (W.d < -W.w - W.mi || W.d > W.w + W.md || Math.abs(W.y + q.pisa - q.y) > 0.6) salio++; }
    for (const c of [...p.cajas, ...p.turbos, ...p.rampas]) if (c.c === p.eje && Math.abs(c.s - m.s) < 8) tapa++;
  }
  ok(p.moviles.length >= 5 && !salio && !tapa, `${d.id}: ${p.moviles.length} obstáculos, van por la calle y no tapan cajas ni rampas`);
  const vuelta = (esquiva) => { // un kart de la compu, cuarenta vueltas: cuántas veces lo tocan
    let toques = 0, T = 0; const k = nuevoKart(prestaciones(combinar('zorro', 'clasico'))), m = nuevaMente('dificil', 'zorro'); k.bloqueado = false; ubicarKart(k, p, p.grilla(0));
    for (let i = 0; k.avance < p.largo * 40 && i < 60 * 2400; i++) { T += 1000 / 60; mover(k, manejar(k, m, p, 1 / 60, 1, esquiva && i % 4 === 0 ? (m.esq = porEsquivar(k, p, T, [])) : m.esq), 1 / 60, p); if (!(m.libre > T) && tocarMoviles(k, p, T)) { toques++; m.libre = T + 1000; } }
    return { toques, dio: k.avance >= p.largo * 40 };
  }, con = vuelta(true), sin = vuelta(false); conT += con.toques; sinT += sin.toques; ok(con.dio && con.toques <= 80, `${d.id}: con obstáculos se da las vueltas igual (${(con.toques / 40).toFixed(1)} toques por vuelta)`);
}
ok(conT < sinT, `los rivales esquivan: ${conT} toques en 160 vueltas; sin mirar, ${sinT}`);
{ const p = pistaDe('costanera'), m = p.moviles[0], q = lugarMovil(m, p.eje, 9000, {}), k = nuevoKart(prestaciones(combinar('zorro', 'clasico'))); ubicarKart(k, p, { x: q.x - q.tx * 2.2, y: q.y - q.pisa, z: q.z - q.tz * 2.2, ang: q.ang === undefined ? 0 : Math.atan2(q.tx, q.tz) }); k.v = 28; k.y = q.y; ok(tocarMoviles(k, p, 9000) === m && k.v < 10, `la pelota rebota al que se la lleva por delante (queda a ${k.v.toFixed(0)} m/s)`); k.murga = 2; k.v = 28; tocarMoviles(k, p, 9000); ok(k.v === 28, 'con murga se la pasa por encima'); }

console.log('Rivales');
{
  const p = pistaDe('costanera'), hacer = (s, d) => { const k = nuevoKart(prestaciones(combinar('zorro', 'clasico'))); ubicarKart(k, p, p.eje.punto(s, d)); k.v = 28; return k; };
  const s0 = p.eje.metros(0.9), k = hacer(s0, 0), m = nuevaMente('normal', 'zorro'), lento = hacer(s0 + 8, 0.3); lento.v = 15;
  pensar(k, m, p, 1 / 15, [k, lento]); ok(Math.abs(m.carril - lento.d) > 2, 'al que va lento adelante lo pasa por un costado');
  lento.v = 28; pensar(k, m, p, 1 / 15, [k, lento]); ok(Math.abs(m.carril - lento.d) < 0.6, 'al que va igual primero se le pega atrás'); for (let i = 0; i < 20; i++) pensar(k, m, p, 1 / 15, [k, lento]); ok(k.rebufo === 1 && Math.abs(m.carril - lento.d) > 2, 'junta el rebufo y después sale a pasarlo');
  const caja = p.cajas[2], q = hacer(caja.s - 20, caja.d + 1), mq = nuevaMente('normal', 'zorro'); pensar(q, mq, p, 1 / 15, [q], { cajaLista: () => true }); ok(p.cajas.some((c) => Math.abs(c.d - mq.carril) < 0.01), 'sin poder, va a buscar una caja');
  const r = p.ramas[0], a = hacer(r.s0 - 30, 0), ma = nuevaMente('normal', 'zorro'); a.bloqueado = false; pensar(a, ma, p, 1 / 15, [a], { empuje: true }); ma.rama = r.id; let entro = false; for (let i = 0; i < 400 && !entro; i++) { mover(a, manejar(a, ma, p, 1 / 60), 1 / 60, p); entro = a.cor === r.id; } for (let i = 0; i < 1500 && a.cor === r.id; i++) mover(a, manejar(a, ma, p, 1 / 60), 1 / 60, p); ok(entro && a.cor === 0 && !a.caido, 'sabe meterse en el atajo y volver a la calle');
}

console.log('Carrera por la red');
const S = await levantar();
function persona(nombre) {
  return new Promise((r) => {
    const ws = new WebSocket(`ws://localhost:${S.PORT}/ws/karts`), c = { ws, m: [], bin: 0, bytes: 0, karts: [], nombre };
    ws.on('message', (d, b) => { if (b) { c.bin++; c.bytes += d.length; const v = new DataView(d.buffer, d.byteOffset, d.byteLength); for (let i = 0; i < v.getUint8(1); i++) c.karts[i] = leer(v, 6 + i * BYTES, c.karts[i] || {}); return; } const m = JSON.parse(d); c.m.push(m); c.al?.(m); });
    c.di = (m) => ws.send(JSON.stringify(m)); c.ult = (t) => c.m.filter((m) => m.t === t).at(-1);
    c.de = async (t, f = () => true, ms = 4000) => { for (let i = 0; i < ms / 10; i++) { const x = c.m.find((m) => m.t === t && f(m)); if (x) return x; await espera(10); } return null; };
    ws.on('open', () => r(c));
  });
}
/** Maneja con el piloto automático y manda lo mismo que manda el navegador. */
function correr(c, id) {
  const car = c.ult('carrera').carrera, pista = pistaDe(car.pista), slot = car.grilla.findIndex((g) => g.id === id), g = car.grilla[slot], larga = c.ult('largada').larga;
  const k = nuevoKart(prestaciones(combinar(g.piloto, g.kart), car.cilindrada)), m = nuevaMente('dificil'); ubicarKart(k, pista, pista.grilla(slot));
  k.avance = -((pista.sLargada - k.sEje + pista.largo * 1.5) % pista.largo - pista.largo / 2);
  const buf = Buffer.alloc(BYTES + 1); buf[0] = 2; let antes = Date.now(), n = 0, poder = 0; c.k = k; c.cajas = 0;
  c.para = setInterval(() => {
    const a = Date.now(); let dt = Math.min(0.2, (a - antes) / 1000); antes = a; if (a < larga) return; k.bloqueado = false;
    for (; dt > 0; dt -= 1 / 60) mover(k, manejar(k, m, pista, 1 / 60), 1 / 60, pista);
    if (++n % 2) return;
    escribir(new DataView(buf.buffer, buf.byteOffset, buf.length), 1, slot, k, a); c.ws.send(buf);
    const i = pista.cajas.findIndex((q) => Math.hypot(q.x - k.x, q.z - k.z) < 1.9); if (i >= 0) { c.cajas++; c.di({ t: 'caja', i }); }
    if (c.ult('poder') && c.m.filter((q) => q.t === 'poder').length > poder) { poder++; setTimeout(() => c.di({ t: 'usar' }), 1800); }
    if (!c.fin && k.avance >= car.vueltas * pista.largo) { c.fin = true; c.di({ t: 'llegue', tiempo: a - larga }); }
  }, 33);
}
const A = await persona('Ana'), B = await persona('Beto');
A.di({ t: 'crear', nombre: 'Ana', piloto: 'zorro', kart: 'mate' });
const ha = await A.de('hola'), cod = ha.sala.codigo;
ok(ha.sala.jugadores.length === 8 && ha.sala.jugadores[0].piloto === 'zorro' && ha.sala.jugadores.filter((j) => j.bot).length === 7, 'la sala se completa con rivales de la compu');
B.di({ t: 'unirse', codigo: cod, nombre: 'Beto' }); const hb = await B.de('hola');
ok(hb.sala.jugadores.length === 8 && hb.sala.jugadores.filter((j) => j.bot).length === 6, 'entra una persona y sale un rival');
B.di({ t: 'opciones', op: { corredores: 3 } }); B.di({ t: 'empezar' }); await espera(80);
ok(A.ult('sala').sala.op.corredores === 8 && A.ult('sala').sala.fase === 'sala', 'solo quien creó la sala cambia las opciones y larga');
A.di({ t: 'opciones', op: { vueltas: 1, cilindrada: 'rapido', pista: 'costanera', corredores: 6, modo: 'nada', dificultad: '__proto__' } });
const so = await A.de('sala', (m) => m.sala.op.vueltas === 1);
ok(so && so.sala.jugadores.length === 6 && so.sala.op.modo === 'carrera' && so.sala.op.dificultad === 'normal', 'opciones válidas y las inventadas se ignoran');
B.di({ t: 'elegir', piloto: 'yacare', kart: 'nave' }); ok(!!await A.de('sala', (m) => m.sala.jugadores.some((j) => j.id === hb.id && j.piloto === 'yacare' && j.kart === 'clasico')), 'elegir piloto y kart');
A.di({ t: 'empezar' });
const car = await B.de('carrera'); ok(car?.carrera.grilla.length === 6 && car.carrera.vueltas === 1, 'arranca la carrera con la grilla');
A.di({ t: 'cargue', n: 1 }); await espera(60); ok(!A.ult('largada'), 'espera a que carguen todos'); B.di({ t: 'cargue', n: 1 });
ok(!!await A.de('largada'), 'largada con los dos cargados');
correr(A, ha.id); correr(B, hb.id);
await espera(3500);
ok(A.karts.length === 6 && A.karts.filter((k) => k.v > 5).length >= 5, 'llegan las posiciones de los seis karts');
const tarde = await persona('Tarde'); tarde.di({ t: 'unirse', codigo: cod, nombre: 'Tarde' }); const ht = await tarde.de('hola');
ok(ht?.foto?.carrera.pista === 'costanera' && ht.foto.mio === null, 'quien entra tarde mira la carrera');
B.di({ t: 'llegue', tiempo: 3000 }); await espera(80); ok(!A.ult('llego'), 'no se puede avisar que llegaste antes de tiempo');
// a B se le corta: sigue corriendo solo y vuelve
const antes = B.k.avance; clearInterval(B.para); B.ws.terminate(); await espera(2500);
const sb = car.carrera.grilla.findIndex((g) => g.id === hb.id); ok(A.karts[sb].avance > antes + 20, 'si se corta, la compu sigue manejando su kart');
const B2 = await persona('Beto'); B2.di({ t: 'volver', codigo: cod, vuelta: hb.vuelta }); const hv = await B2.de('hola');
ok(hv?.volvio && hv.foto.mio?.avance > antes, 'vuelve a la misma carrera donde iba');
const r = await A.de('resultados', undefined, 90000); clearInterval(A.para);
ok(r?.tabla.length === 6 && r.tabla.every((x, i, l) => !i || !l[i - 1].tiempo || !x.tiempo || l[i - 1].tiempo <= x.tiempo), `resultados en orden: ${r?.tabla.map((x) => `${x.nombre} ${(x.tiempo / 1000).toFixed(1)}`).join(', ')}`);
const mia = r.tabla.find((x) => x.id === ha.id); ok(mia.tiempo > 25000 && mia.tiempo < 60000, 'tiempo propio razonable');
const usos = A.m.filter((m) => m.t === 'uso'); ok(usos.length >= 4 && A.m.some((m) => m.t === 'poder') && usos.some((u) => u.id === ha.id), `poderes en juego: ${usos.map((u) => u.p).join(' ')}`);
ok(!!await A.de('sala', (m) => m.sala.fase === 'sala' && A.m.indexOf(m) > A.m.indexOf(r)), 'después de los resultados vuelve a la sala');
console.log(`   bajada por persona: ${(A.bytes / A.bin * 15 / 1024).toFixed(1)} KB/s en posiciones`);
const R = await persona('Rapi'); R.di({ t: 'rapida', nombre: 'Rapi' }); const hr = await R.de('hola'); ok(hr.sala.abierta && hr.sala.sale > 0 && hr.sala.codigo !== cod, 'partida rápida: sala abierta con salida automática');
ok(!!await R.de('carrera', undefined, 3000), 'la rápida larga sola'); R.di({ t: 'cargue', n: 1 }); await espera(100);
const R2 = await persona('Rapi2'); R2.di({ t: 'rapida', nombre: 'Rapi2' }); ok((await R2.de('hola')).sala.codigo !== hr.sala.codigo, 'con la carrera empezada, la rápida arma otra sala');
for (const c of [A, B2, tarde, R, R2]) c.ws.close();
await espera(200); const salud = await (await fetch(`http://localhost:${S.PORT}/salud`)).json(); ok(!JSON.stringify(salud).includes('"salas":1'), `sin personas no quedan salas (${JSON.stringify(salud).slice(0, 120)})`);
if (/Error|error en/i.test(S.salida)) { fallas++; console.log('  MAL errores del servidor', S.salida.slice(-1500)); }
await S.cerrar?.();
console.log(fallas ? `${fallas} fallas` : 'todo OK'); process.exit(fallas ? 1 : 0);
