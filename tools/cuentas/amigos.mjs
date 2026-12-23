// Pruebas de la cuenta única: amigos, invitaciones, dónde está cada uno y pavos de los demás juegos.
// Uso: node tools/cuentas/amigos.mjs → tiene que terminar con "todo OK".
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import { Cuentas } from '../../servidor/cuentas.js';
import { Amigos } from '../../servidor/amigos.js';
import { crearSalas } from '../../servidor/juegos/salas.js';
import { PREMIOS_JUEGO, PAVOS_INICIALES } from '../../public/js/tienda.js';
import { levantar, cliente, espera } from '../util_servidor.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : 'FALLA', m); if (!c) fallas++; };
let hora = Date.parse('2026-12-23T15:00:00Z');
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-amigos-'));
const nueva = () => new Cuentas({ carpeta, ahora: () => hora });
let C = nueva();
for (const n of ['Ana', 'Beto', 'Caro']) await C.registrar(n, 'secreta1');
let [ana, beto, caro] = ['ana', 'beto', 'caro'].map((n) => C.usuario(n));

console.log('Pedidos y lista');
const donde = new Map();
let A = new Amigos(C, { lugares: () => donde });
ok(!A.pedir(ana, 'nadie').ok && !A.pedir(ana, 'ANA').ok && !A.pedir(ana, undefined).ok && !A.pedir(ana, { a: 1 }).ok, 'ni a alguien que no existe ni a uno mismo ni datos raros');
ok(A.pedir(ana, 'BETO').enviadas[0] === 'Beto' && A.ver(beto).recibidas[0] === 'Ana', 'el pedido le llega al otro, sin importar mayúsculas');
ok(!A.pedir(ana, 'beto').ok && A.ver(beto).recibidas.length === 1, 'no se pide dos veces');
ok(A.ver(ana).amigos.length === 0 && !A.invitar(ana, 'beto').ok && !A.aceptar(ana, 'beto').ok, 'sin aceptar no son amigos, y quien pide no puede aceptarse solo');
ok(A.aceptar(beto, 'Ana').amigos[0].usuario === 'Ana' && A.ver(ana).amigos[0].usuario === 'Beto' && !A.ver(ana).enviadas.length, 'al aceptar quedan los dos');
A.pedir(caro, 'ana');
ok(A.pedir(ana, 'caro').amigos.length === 2, 'si los dos se piden, quedan amigos');
ok(A.sacar(ana, 'caro').amigos.length === 1 && A.ver(caro).amigos.length === 0, 'sacar vale para los dos');
A.pedir(caro, 'ana'); A.sacar(ana, 'caro');
ok(!A.ver(ana).recibidas.length && !A.ver(caro).enviadas.length, 'rechazar un pedido lo borra de los dos lados');

console.log('Conectados e invitaciones');
ok(A.ver(ana).amigos[0].conectado === true, 'quien preguntó hace poco está conectado');
hora += 60_000;
ok(A.ver(ana).amigos[0].conectado === false, 'a los 45 s sin preguntar, no');
ok(!A.invitar(ana, 'beto').ok, 'sin estar en una sala no se invita');
donde.set('ana', { juego: 'karts', nombre: 'Kartazo', sala: 'ABCDE', ruta: '/juegos/karts/?sala=ABCDE', entra: true });
ok(A.ver(beto).amigos[0].lugar.ruta.endsWith('ABCDE'), 'se ve en qué sala está el amigo');
ok(A.invitar(ana, 'beto').ok && A.ver(beto).invitaciones[0]?.lugar.nombre === 'Kartazo' && !A.invitar(ana, 'caro').ok, 'la invitación llega; a quien no es amigo no');
ok(A.descartar(beto, 'ana').invitaciones.length === 0, 'se puede descartar');
A.invitar(ana, 'beto'); donde.set('ana', { ...donde.get('ana'), sala: 'OTRAA' });
ok(A.ver(beto).invitaciones.length === 0, 'si quien invitó cambió de sala, la invitación ya no vale');
A.invitar(ana, 'beto'); hora += 4 * 60_000;
ok(A.ver(beto).invitaciones.length === 0, 'vence a los 3 minutos');

console.log('Pavos de los demás juegos');
const wss = new WebSocketServer({ port: 0 });
const J = crearSalas({ id: 'karts', max: 6 }, { cuentas: C });
wss.on('connection', (ws) => J.conectar(ws));
const token = (await C.entrar('Ana', 'secreta1')).token, tokenBeto = (await C.entrar('Beto', 'secreta1')).token;
const abrir = (msg) => new Promise((r) => { const ws = new WebSocket(`ws://localhost:${wss.address().port}`), m = []; ws.on('message', (d) => { m.push(JSON.parse(d)); if (m.length === 1) r({ ws, m }); }); ws.on('open', () => ws.send(JSON.stringify(msg))); });
const a = await abrir({ t: 'crear', token });
const codigo = a.m[0].sala.codigo, sala = J.salas.get(codigo);
const b = await abrir({ t: 'unirse', codigo, token: tokenBeto });
const i = await abrir({ t: 'unirse', codigo, nombre: 'Invitado' });
const bot = J.agregarBot(sala, { nombre: 'Bot' });
const [ja, jb, ji] = sala.personas;
ok(new Map(J.lugares()).get('ana')?.sala === codigo && new Map(J.lugares()).get('beto')?.entra && J.lugares().length === 2, 'la sala dice qué cuentas tiene');
const P = PREMIOS_JUEGO, esperado = P.jugar + 2 * P.persona + P.bot + P.ganar;
const r = J.premiar(sala, ja, { partida: 1, puesto: 1, detras: [jb, ji, bot] });
await espera(40);
const pav = a.m.find((m) => m.t === 'pavos');
ok(r.total === esperado && ana.pavos === PAVOS_INICIALES + esperado && pav?.ganados === esperado && pav.cuenta.pavos === ana.pavos, `ganar contra 2 personas y un bot da ${esperado}, se guarda y se avisa`);
ok(J.premiar(sala, ja, { partida: 1, puesto: 1, detras: [jb] }) === null && ana.pavos === PAVOS_INICIALES + esperado, 'la misma partida no paga dos veces');
ok(J.premiar(sala, ji, { partida: 1, puesto: 2, detras: [] }) === null && J.premiar(sala, bot, { partida: 1, puesto: 3 }) === null, 'un invitado y un bot no cobran');
ok(J.premiar(sala, jb, { partida: 1, puesto: 4, detras: [] }).total === P.jugar, 'el último cobra por jugar');
ok(J.premiar(sala, jb, { partida: 2, puesto: 1, detras: [] }).total === P.jugar, 'solo, sin rivales, no cobra victoria');
let ultimo; for (let n = 3; n < 40; n++) ultimo = J.premiar(sala, ja, { partida: n, puesto: 1, detras: [jb, ji, bot] });
ok(ultimo.total === 0 && ultimo.tope && ana.juegosDia.pavos === P.topeDia, `tope de ${P.topeDia} por día`);
hora += 86400_000;
ok(J.premiar(sala, ja, { partida: 99, puesto: 1, detras: [jb] }).total > 0, 'al otro día se vuelve a ganar');
ok(C.publica(ana).juegos.karts.victorias === 39 && ana.stats.partidas === 0, 'los números de cada juego van aparte');
C.darSkin(ana, 'dragon'); C.equipar(ana, 'personaje', 'dragon'); J.cambioCuenta('ana'); await espera(40);
ok(b.m.at(-1).sala?.jugadores[0].sk.personaje === 'dragon' && a.m.some((m) => m.t === 'cuenta'), 'si cambia el traje, los demás de la sala lo ven');
for (const x of [a, b, i]) x.ws.terminate();
wss.close();

console.log('Guardado y cuentas viejas');
await C.guardarYa();
const archivo = path.join(carpeta, 'cuentas.json'), d = JSON.parse(fs.readFileSync(archivo));
for (const k of ['amigos', 'juegos', 'juegosDia']) delete d.usuarios.caro[k]; // como una cuenta de antes de este cambio
d.usuarios.caro.skins = ['dragon']; d.usuarios.caro.pavos = 4321;
fs.writeFileSync(archivo, JSON.stringify(d));
C = nueva(); A = new Amigos(C); [ana, beto, caro] = ['ana', 'beto', 'caro'].map((n) => C.usuario(n));
ok(A.ver(ana).amigos[0].usuario === 'Beto' && C.deToken(token) === ana, 'los amigos y la sesión sobreviven a un reinicio');
ok(C.publica(caro).pavos === 4321 && C.publica(caro).skins.includes('dragon') && A.ver(caro).ok && (await C.entrar('caro', 'secreta1')).ok, 'una cuenta vieja entra con sus pavos y skins y puede tener amigos');
await C.guardarYa();
fs.rmSync(carpeta, { recursive: true, force: true });

console.log('Con el servidor de verdad');
const s = await levantar();
try {
  const api = async (ruta, tk, cuerpo) => (await fetch(`http://localhost:${s.PORT}/api/${ruta}`, { method: cuerpo ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: cuerpo && JSON.stringify(cuerpo) })).json();
  const t1 = (await api('registro', '', { usuario: 'Uno', clave: 'secreta1' })).token, t2 = (await api('registro', '', { usuario: 'Dos', clave: 'secreta1' })).token;
  ok(!(await api('amigos', 'trucho')).ok, 'sin sesión no se ven amigos');
  await api('amigos/pedir', t1, { usuario: 'dos' });
  ok((await api('amigos/aceptar', t2, { usuario: 'uno' })).amigos?.length === 1, 'pedir y aceptar por la API');
  ok(!(await api('amigos/atender', t1, { usuario: 'dos' })).ok && !(await api('amigos/constructor', t1, {})).ok, 'una acción que no existe da error');
  const c = await cliente(s.PORT);
  c.send({ t: 'create', name: 'x', token: t1 });
  const w = await c.hasta((m) => m.t === 'welcome');
  const l = (await api('amigos', t2)).amigos[0].lugar;
  ok(l?.sala === w.room.code && l.entra && l.ruta.includes(`?sala=${w.room.code}`), 'se ve al amigo en su sala del battle royale');
  ok((await fetch(`http://localhost:${s.PORT}${l.ruta}`)).ok, 'y el link lleva al juego');
  await api('amigos/invitar', t1, { usuario: 'dos' });
  ok((await api('amigos', t2)).invitaciones[0]?.usuario === 'Uno', 'la invitación llega');
  c.ws.close(); await espera(100);
  const sin = await api('amigos', t2);
  ok(!sin.amigos[0].lugar && !sin.invitaciones.length, 'al salir de la sala ya no figura ni queda la invitación');
} finally { s.cerrar(); }
console.log(fallas ? `\n${fallas} fallas` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
