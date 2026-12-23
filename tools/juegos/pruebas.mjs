// Pruebas de las salas compartidas de los juegos de la portada (servidor/juegos/salas.js) y del reparto de WebSocket por
// dirección en server.js. Uso: node tools/juegos/pruebas.mjs → tiene que terminar con "todo OK".
import http from 'node:http';
import WebSocket, { WebSocketServer } from 'ws';
import { crearSalas } from '../../servidor/juegos/salas.js';
import { juegoDe } from '../../servidor/juegos/indice.js';
import { levantar, cliente, espera } from '../util_servidor.mjs';

let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };

console.log('Direcciones');
ok(juegoDe('/ws/karts') === 'karts' && juegoDe('/ws/karts/?a=1') === 'karts', '/ws/karts es del juego karts');
ok(juegoDe('/') === null && juegoDe('/ws') === null && juegoDe('/ws/../x') === null, 'lo demás es de Salto Final');

console.log('Salas');
const visto = { cerradas: 0, salieron: [], ausentes: 0, volvieron: 0 };
let jugando = false;
const juego = {
  id: 'prueba', max: 4,
  alCrear(s) { s.datos.n = 7; }, alEntrar(s, j) { j.datos.puntos = 0; }, alSalir(s, j) { visto.salieron.push(j.nombre); }, alCerrar() { visto.cerradas++; },
  alAusentar() { visto.ausentes++; }, alVolver() { visto.volvieron++; },
  mensaje(s, j, m) { if (m.t === 'punto') { j.datos.puntos++; s.avisar(); } if (m.t === 'explota') throw new Error('a propósito'); },
  binario(s, j, buf) { s.todos(buf, j.id); },
  publico: (s) => ({ n: s.datos.n }), publicoJugador: (j) => ({ puntos: j.datos.puntos }), foto: () => (jugando ? { jugando: true } : null), enPartida: () => jugando,
};
const cuentas = { deToken: (t) => (t === 'bueno' ? { usuario: 'Rafa' } : null), usuario: (n) => (n.toLowerCase() === 'rafa' ? {} : null), publica: () => ({ equipo: { personaje: 'x' } }) };
const J = crearSalas(juego, { cuentas });
const wss = new WebSocketServer({ port: 0 });
wss.on('connection', (ws) => J.conectar(ws));
await new Promise((r) => wss.on('listening', r));
function abrir() {
  return new Promise((r) => {
    const ws = new WebSocket(`ws://localhost:${wss.address().port}`), c = { ws, m: [], bin: [] };
    ws.on('message', (d, b) => (b ? c.bin.push(d) : c.m.push(JSON.parse(d))));
    c.di = (m) => ws.send(JSON.stringify(m));
    c.ult = (t) => c.m.filter((m) => m.t === t).at(-1);
    c.de = async (t, f = () => true) => { for (let i = 0; i < 200; i++) { const x = c.m.find((m) => m.t === t && f(m)); if (x) return x; await espera(10); } return null; };
    ws.on('open', () => r(c));
  });
}
const a = await abrir(), b = await abrir(), c = await abrir();
a.di({ t: 'crear', nombre: '<b>Ana</b>' });
const ha = await a.de('hola');
ok(ha?.sala.codigo.length === 5 && ha.sala.n === 7 && ha.sala.anfitrion === ha.id, 'crear: código de 5, datos del juego y anfitrión');
ok(ha.sala.jugadores[0].nombre === 'bAna/b', 'el nombre llega sin < ni >');
b.di({ t: 'unirse', codigo: ha.sala.codigo.toLowerCase(), nombre: 'rafa' });
const hb = await b.de('hola');
ok(hb?.sala.jugadores.length === 2 && hb.sala.jugadores[1].nombre === 'rafa*', 'unirse en minúsculas; un invitado no usa el nombre de una cuenta');
ok(!!await a.de('sala', (m) => m.sala.jugadores.length === 2), 'el que estaba se entera');
c.di({ t: 'unirse', codigo: 'ZZZZZ' });
ok(/No existe/.test((await c.de('error'))?.error), 'código que no existe: error claro');
c.di({ t: 'unirse', codigo: ha.sala.codigo, token: 'bueno', nombre: 'otro' });
const hc = await c.de('hola');
ok(hc.sala.jugadores[2].nombre === 'Rafa' && hc.sala.jugadores[2].sk.personaje === 'x', 'con sesión: nombre y traje de la cuenta');
b.di({ t: 'punto' });
ok((await a.de('sala', (m) => m.sala.jugadores[1].puntos === 1)), 'los mensajes del juego llegan al juego');
b.di({ t: 'explota' }); b.di({ t: 'chat', texto: 'hola' });
ok((await a.de('chat'))?.texto === 'hola', 'un error en el juego no corta la sala, y el chat llega a todos');
b.ws.send(Buffer.from([1, 2, 3])); await espera(60);
ok(a.bin.length === 1 && a.bin[0][2] === 3 && b.bin.length === 0, 'mensajes binarios a los demás');
a.di({ t: 'ping', c: 5 });
ok(Math.abs((await a.de('pong')).s - Date.now()) < 1000, 'ping devuelve la hora del servidor');

const sala = J.salas.get(ha.sala.codigo);
ok(J.agregarBot(sala, { nombre: 'Bot 1' }) && J.agregarBot(sala, { nombre: 'Bot 2' }) === null, 'bots hasta completar la sala, ni uno más');
const d = await abrir();
d.di({ t: 'unirse', codigo: ha.sala.codigo, nombre: 'Dani' });
ok((await d.de('hola')).sala.jugadores.length === 4 && sala.bots.length === 0, 'si la sala está completa con bots, uno le deja el lugar a la persona');
const e = await abrir();
e.di({ t: 'unirse', codigo: ha.sala.codigo, nombre: 'Eva' });
ok(/llena/.test((await e.de('error'))?.error), 'con todas personas, la sala está llena');

jugando = true;
d.ws.terminate(); await espera(80);
ok(sala.jugadores.size === 4 && visto.ausentes === 1 && a.ult('sala').sala.jugadores[3].ausente, 'corte en partida: se le guarda el lugar');
const d2 = await abrir();
d2.di({ t: 'volver', codigo: ha.sala.codigo, vuelta: d.m[0].vuelta });
const vu = await d2.de('hola');
ok(vu?.volvio && vu.id === d.m[0].id && vu.foto?.jugando && visto.volvieron === 1, 'vuelve con el mismo lugar y la foto de la partida');
const f = await abrir();
f.di({ t: 'volver', codigo: ha.sala.codigo, vuelta: 'trucho' });
ok(!!await f.de('noVuelve'), 'con otra clave no se entra al lugar de nadie');
jugando = false;
a.ws.close(1000); await espera(60);
ok(sala.anfitrion === hb.id && visto.salieron.includes('bAna/b'), 'se va el anfitrión: queda otro');
for (const x of [b, c, d2]) x.di({ t: 'salir' });
await espera(60);
ok(J.salas.size === 0 && visto.cerradas === 1, 'sin personas la sala se cierra');
b.di({ t: 'rapida', nombre: 'Beto' }); await espera(30); c.di({ t: 'rapida', nombre: 'Caro' }); await espera(60);
ok(J.salas.size === 1 && [...J.salas.values()][0].personas.length === 2, 'partida rápida: el segundo cae en la sala del primero');
for (const x of [b, c, d2, e, f]) x.ws.terminate();
wss.close();

console.log('Con el servidor de verdad');
const s = await levantar();
try {
  const p = await cliente(s.PORT); // Salto Final sigue andando en la raíz
  p.send({ t: 'create', name: 'Uno' });
  ok(!!await p.hasta((m) => m.t === 'welcome'), 'Salto Final entra por la raíz como siempre');
  const mal = await new Promise((r) => { const w = new WebSocket(`ws://localhost:${s.PORT}/ws/no-existe`); w.on('open', () => r('abrió')); w.on('error', (x) => r(x.message)); });
  ok(/404/.test(mal), 'un juego que no existe da 404');
  const sal = await new Promise((r) => http.get(`http://localhost:${s.PORT}/salud`, (res) => { let t = ''; res.on('data', (x) => { t += x; }); res.on('end', () => r(JSON.parse(t))); }));
  ok(sal.salas === 1 && sal.conectados === 1 && typeof sal.juegos === 'object', '/salud suma las salas de todos los juegos');
  p.ws.close();
} finally { s.cerrar(); }
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
