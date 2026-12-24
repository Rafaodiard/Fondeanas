// Servidor de Fortnine: sirve el cliente y maneja salas por código vía WebSocket.
// El cliente decide su movimiento; el servidor decide inventario, loot, daño, construcciones, tormenta y ganador.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { WebSocketServer } from 'ws';
import { World } from './public/js/world.js';
import {
  WEAPONS, CONSUMABLES, AMMO, MATERIALS, BUILD_COST, MAX_MATS, PICKAXE, PUNTO_DEBIL, SLOTS, GRID, DIRS, CHEST_HOLD, SUMINISTRO, RECOGER_SOLO, seRecogeSolo,
  randomWeapon, randomConsumable, randomAmmo, randomMat, weaponDamage, danioTiro, weaponReload, porCartucho, tirosPorSegundo, CARTUCHO_ANTES, structKey,
} from './public/js/items.js';
import { TIPOS, normalizar, motivoNoEncaja, sinApoyo, vidaDe, editValida, OBRA, ALCANCE_EDICION, cajaPieza, superficie, DEBAJO, TURBO_MS, piezaCorta } from './public/js/construccion.js';
import { alcanza, aperturaPara, distanciaVano } from './public/js/puertas.js';
import { MOV, danioCaida } from './public/js/movimiento.js';
import { AUTO, nuevoAuto, aplicarRed, estadoRed, autoPublico, asientoLibre, rapidez, materialChoque, impacto, claveChoque } from './public/js/autos.js';
import { repartirLoot, acomodarLoot, trayectoLoot, alAlcance, LOOT_RADIO, LOOT_ALTO } from './public/js/lugarLoot.js';
import { totalValido, dificultadValida, cuantosBots, BOT_TOTALES } from './public/js/opcionesBots.js';
import { planearPartida } from './public/js/zonaJuego.js';
import { crearIslas } from './servidor/islas.js';
import { nuevoBot, nombresBots, prepararBots, actualizarBots, alRecibirDanio, alMatar } from './servidor/bots.js';
import { Cuentas } from './servidor/cuentas.js';
import { almacenPostgres } from './servidor/almacenPg.js';
import { crearApi } from './servidor/api.js';
import { Amigos } from './servidor/amigos.js';
import { JUEGOS } from './public/portada/juegos.js';
import { SKINS, EQUIPO_INICIAL, RANURAS_BAILE, baileValido } from './public/js/skins.js';
import { servirArchivo, salud, latido, topeBots, ipDe, rutaPagina, encabezadosSeguros, JUEGO_CON_SALAS } from './servidor/hosting.js';
import { nombreLimpio, nombreDeCuenta } from './servidor/nombres.js';
import { siguienteEstado, darMargen, dejarPlanear, margenBus, revisarMovimiento, enElAire, anotarLugar, seVen, estabaAhi, bocaValida, vueloValido, autoValido } from './servidor/trampas.js';
import * as granadas from './servidor/granadas.js';
import * as pinchos from './servidor/pinchos.js';
import * as suministros from './servidor/suministros.js';
import * as equipos from './servidor/equipos.js';
import * as puestos from './servidor/puestos.js';
import { crearCdn } from './servidor/cdn.js';
import * as reparto from './servidor/reparto.js';
import { MODOS, VUELTA } from './public/js/equipos.js';
import { LEJOS_DESAFIO, PARTIDA_MINIMA } from './public/js/desafios.js';
import { sumar as sumarDesafio } from './servidor/desafios.js';
import { crearJuegos, juegoDe } from './servidor/juegos/indice.js';
import { indice, elegir, texto, numero, punto, enMano, gastar, seguro } from './servidor/validar.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const ISLAND_SIZE = 1200;
const BUS_HEIGHT = 260;
const MAX_PLAYERS = 16; // personas (los bots completan aparte, hasta BOT_MAX_TOTAL entre todos)
const TICK_MS = 100;
const BOT_MS = 50;      // los bots se mueven a 20 Hz
// Sólo para mirar o probar a los bots: SF_BOTS_HASTA_EL_FINAL=1 npm start sigue la partida aunque ya no quede
// ninguna persona viva (si no, termina a los pocos segundos de morir la última).
const BOTS_HASTA_EL_FINAL = !!process.env.SF_BOTS_HASTA_EL_FINAL;
const JUGADORES_MAPA = Number(process.env.SF_JUGADORES_MAPA) || 0; // fija para cuántos jugadores es el mapa (pruebas)
// En un hosting chico (Render gratis): SF_BOTS_MAX=8 limita los bots de cada sala a 8 jugadores en total.
const BOTS_MAX = topeBots(BOT_TOTALES, process.env.SF_BOTS_MAX);
const PRUEBAS = process.env.SF_PRUEBAS === '1'; // pruebas y capturas: deja mover al jugador de golpe a cualquier lado
const PICKUP_RANGE = 3.2;
// Sin una pared en el medio: los cofres y las armas no se agarran desde afuera de la casa ni desde el piso de abajo.
const aMano = (room, player, at) => alAlcance(room.world, { x: player.pos[0], y: player.pos[1], z: player.pos[2] }, at);
// Sólo para probar la construcción: SF_MATS=500 npm start arranca cada partida con 500 de cada material.
const MATS_INICIALES = Math.max(0, Math.min(MAX_MATS, Number(process.env.SF_MATS) || 0));
// Sólo para probar las armas: SF_ARMAS=1 npm start arranca con las 5 primeras armas de items.js (2: desde la segunda…; si
// no alcanzan para los 5 lugares, siguen las granadas: con 7 están las dos).
const ARMAS_INICIALES = Number(process.env.SF_ARMAS) || 0;
// Sólo para probar la tormenta: SF_TORMENTA=0.1 la hace ir diez veces más rápido.
const TIEMPO_TORMENTA = Number(process.env.SF_TORMENTA) || 1;

// Para que uno solo no llene el servidor. Toda una escuela puede salir por la misma dirección: por eso es alto.
const CONEXIONES_POR_IP = Number(process.env.SF_CONEXIONES) || 120, SALAS_MAX = 200;

// ---------- Cuentas (servidor/cuentas.js) ----------
// Se guardan en Postgres si existe DATABASE_URL (hosting sin disco fijo, servidor/almacenPg.js) y si no en
// datos/cuentas.json (o en la carpeta de SF_DATOS). La cuenta admin sale de SF_ADMIN_USUARIO y SF_ADMIN_CLAVE: si
// existen, al arrancar se crea esa cuenta (o se le da admin y se le pone esa clave).
let cuentas;
if (process.env.DATABASE_URL) {
  try {
    cuentas = new Cuentas({ almacen: await almacenPostgres(process.env.DATABASE_URL) });
    await cuentas.cargar();
    console.log(`Cuentas en Postgres (${Object.keys(cuentas.datos.usuarios).length} cuentas)`);
  } catch (e) {
    // sin base no se arranca: si siguiera con un archivo, al volver la base se perderían las cuentas nuevas
    console.error(`No se pudo conectar a Postgres (DATABASE_URL): ${e.message}`);
    process.exit(1);
  }
} else cuentas = new Cuentas({ carpeta: process.env.SF_DATOS || path.join(__dirname, 'datos') });
// SF_PIRATA_CHANCE: chance de encontrar el acceso a la tienda pirata por cofre (de 0 a 1; por defecto 1 en 500). Para
// probar la animación: SF_PIRATA_CHANCE=1 y cualquier cofre lo da.
if (process.env.SF_PIRATA_CHANCE !== undefined && Number.isFinite(Number(process.env.SF_PIRATA_CHANCE))) {
  cuentas.pirataChance = Math.max(0, Math.min(1, Number(process.env.SF_PIRATA_CHANCE)));
  console.log(`Tienda pirata: ${cuentas.pirataChance} de chance por cofre (SF_PIRATA_CHANCE)`);
}
if (process.env.SF_ADMIN_USUARIO && process.env.SF_ADMIN_CLAVE) {
  const adm = await cuentas.asegurarAdmin(process.env.SF_ADMIN_USUARIO, process.env.SF_ADMIN_CLAVE);
  if (adm) console.log(`Cuenta admin: ${adm.usuario}`);
}
for (const sen of ['SIGINT', 'SIGTERM']) {
  process.on(sen, async () => {
    try { await Promise.race([cuentas.guardarYa(), new Promise((r) => setTimeout(r, 4000))]); } catch { /* nada */ }
    process.exit(0);
  });
}
// cuando cambia una cuenta (compró, equipó, el admin le dio algo): avisarle a esa persona y, si está en una sala
// esperando, mostrarle a los demás el traje nuevo
function alCambiarCuenta(nombre) {
  const u = cuentas.usuario(nombre);
  if (!u) return;
  for (const room of rooms.values()) {
    for (const p of room.players.values()) {
      if (p.cuenta !== nombre.toLowerCase()) continue;
      send(p.ws, { t: 'cuenta', cuenta: cuentas.publica(u) });
      if (room.phase === 'lobby') { p.sk = cuentas.publica(u).equipo; broadcast(room, { t: 'room', room: roomInfo(room) }); }
    }
  }
  for (const juego of juegos.values()) juego.cambioCuenta?.(nombre.toLowerCase());
}
const juegos = crearJuegos({ cuentas }); // los demás juegos de la portada, con sus propias salas (servidor/juegos/)
// En qué sala está cada cuenta, en cualquiera de los juegos: así los amigos se ven y se unen (servidor/amigos.js)
function lugares() {
  const m = new Map(), principal = JUEGOS.find((j) => j.ruta === JUEGO_CON_SALAS);
  for (const room of rooms.values()) {
    const personas = [...room.players.values()].filter((p) => !p.bot);
    const lugar = { juego: principal.id, nombre: principal.nombre, ruta: `${principal.ruta}?sala=${room.code}&amigo=1`, sala: room.code, entra: personas.length < MAX_PLAYERS };
    for (const p of personas) if (p.cuenta) m.set(p.cuenta, lugar);
  }
  for (const [id, juego] of juegos) {
    const j = JUEGOS.find((x) => x.id === id), ruta = j?.ruta || `/juegos/${id}/`;
    for (const [cuenta, l] of juego.lugares?.() || []) m.set(cuenta, { juego: id, nombre: j?.nombre || id, ruta: `${ruta}?sala=${l.sala}&amigo=1`, ...l });
  }
  return m;
}
const amigos = new Amigos(cuentas, { lugares });
const api = crearApi(cuentas, { alCambiarCuenta, amigos });

// ---------- HTTP estático ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2',
};
// Versión del código: huella de los archivos del juego al arrancar. Si después cambian en el disco (un git pull con el
// servidor prendido), el servidor sigue corriendo lo viejo: lo avisa en la consola y en el juego, para reiniciarlo.
function huellaCodigo() {
  const h = crypto.createHash('sha1');
  const carpetas = [__dirname, path.join(__dirname, 'servidor'), path.join(__dirname, 'servidor/juegos'), path.join(__dirname, 'public/js')];
  for (const dir of carpetas) {
    let lista = [];
    try { lista = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort(); } catch { continue; }
    for (const f of lista) { h.update(f); h.update(fs.readFileSync(path.join(dir, f))); }
  }
  return h.digest('hex').slice(0, 12);
}
const VERSION = huellaCodigo();
let avisoViejo = false, revisado = { t: 0, viejo: false };
function codigoViejo() {
  if (Date.now() - revisado.t < 5000) return revisado.viejo; // leer todo el código por cada uno que entra trababa cuando entran muchos juntos
  const viejo = huellaCodigo() !== VERSION;
  revisado = { t: Date.now(), viejo };
  if (viejo && !avisoViejo) { avisoViejo = true; console.warn('⚠ El código cambió desde que arrancó el servidor: cerralo (Ctrl+C) y volvé a correr npm start.'); }
  return viejo;
}
const cdn = crearCdn(path.join(__dirname, 'public')); // modelos y sonidos por jsDelivr, para no gastar los datos del hosting
const ROOTS = {
  '/vendor/three/': path.join(__dirname, 'node_modules/three/'),
  '/vendor/meshoptimizer/': path.join(__dirname, 'node_modules/meshoptimizer/'),
  '/vendor/three-mesh-bvh/': path.join(__dirname, 'node_modules/three-mesh-bvh/'),
  '/': path.join(__dirname, 'public/'),
};
// Portada de juegos y la ruta de cada juego (servidor/hosting.js rutaPagina): "/" es la lista de juegos
// (public/index.html) y Fortnine vive en /salto-final (public/salto-final.html).
const server = http.createServer((req, res) => {
  encabezadosSeguros(res);
  if (req.url.startsWith('/api/')) {
    let u;
    try { u = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end(); }
    return api(req, res, u).catch((e) => { console.error(e); if (!res.headersSent) { res.writeHead(500); res.end('{"ok":false,"error":"Error del servidor."}'); } });
  }
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end('Dirección inválida'); } // "/%" tiraba el servidor
  if (url.includes('\0')) { res.writeHead(400); return res.end('Dirección inválida'); } // "/%00" también
  if (url === '/salud') {
    const otros = [...juegos].map(([id, j]) => [id, j.estado()]);
    const suma = (k) => otros.reduce((n, [, e]) => n + e[k], 0);
    return salud(res, { version: VERSION, salas: rooms.size + suma('salas'), conectados: wss.clients.size + suma('conectados'), juegos: Object.fromEntries(otros) });
  }
  if (url === '/cdn.json') {
    res.writeHead(cdn.info ? 200 : 204, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(cdn.info ? JSON.stringify(cdn.info) : undefined);
  }
  const destino = rutaPagina(url, req.url);
  if (destino.redirigir) { res.writeHead(302, { Location: destino.redirigir, 'Cache-Control': 'no-store' }); return res.end(); }
  url = destino.url;
  for (const [prefix, dir] of Object.entries(ROOTS)) {
    if (!url.startsWith(prefix)) continue;
    const file = path.normalize(path.join(dir, url.slice(prefix.length)));
    if (!file.startsWith(dir)) break;
    const afuera = cdn.redirigir(req, file);
    if (afuera) { res.writeHead(302, { Location: afuera, 'Cache-Control': 'no-store', Vary: 'Cookie' }); return res.end(); }
    // sin caché fija pero con ETag y gzip (servidor/hosting.js): después de un git pull el navegador trae los
    // archivos nuevos (no mezcla código viejo con nuevo) y lo que no cambió no se vuelve a bajar
    return servirArchivo(req, res, file, MIME[path.extname(file)] || 'application/octet-stream');
  }
  res.writeHead(404); res.end('No encontrado');
});

// ---------- Salas ----------
const rooms = new Map();
let isla = null; // la isla entera, sin tocar: cada partida juega en una copia. Se arma apenas abre el servidor
const islaLista = () => (isla ||= new World(0, ISLAND_SIZE));
// Cuántos van a jugar: personas + los bots que van a entrar. SF_JUGADORES_MAPA=n lo fija (para probar).
const jugadoresDe = (room) => { const h = personas(room).length; return JUGADORES_MAPA || h + cuantosBots(room.bots.total, h); };
// Las islas chicas se arman de a poco y desde el lobby, para no frenar a las demás salas (servidor/islas.js)
const islas = crearIslas({ tam: ISLAND_SIZE, contar: jugadoresDe, planear: (room, n) => planearPartida(islaLista(), n, { altura: BUS_HEIGHT }) });
function empezar(room) {
  if (room.phase !== 'lobby' || room.empezando) return;
  room.empezando = true;
  const ya = islas.empezar(room, seguro('empezar', () => {
    room.empezando = false;
    if (rooms.get(room.code) === room && room.phase === 'lobby') startMatch(room);
  }));
  if (!ya) broadcast(room, { t: 'armando' }); // el botón muestra que está en camino
}
let nextId = 1;
const COLORS = ['#ff5a5f', '#3fa7ff', '#ffd23f', '#5ad65a', '#c77dff', '#ff9f1c', '#2ec4b6', '#f15bb5',
  '#9b5de5', '#00bbf9', '#fee440', '#00f5d4', '#e76f51', '#8ac926', '#ff006e', '#8338ec'];

function makeCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do code = Array.from({ length: 5 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  while (rooms.has(code));
  return code;
}

function createRoom() {
  const room = {
    code: makeCode(), seed: Math.floor(Math.random() * 1e9), phase: 'lobby', players: new Map(), hostId: null,
    bus: null, storm: null, mapa: null, winner: null, world: null, items: new Map(), chests: [], nextItem: 1,
    trees: [], rocks: [], autos: [],
    bots: { total: 0, dif: 'normal' }, // los bots completan la sala hasta `total` jugadores (0 = sin bots)
    modo: MODOS[0].id, // solos, dúos o escuadrones (equipos.js)
    partida: 0,
  };
  rooms.set(room.code, room);
  return room;
}

// los bots no tienen conexión (ws null): no se les manda nada
const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };
// El 'state' es lo que más se manda (15 por segundo por jugador, a todos los demás): los campos que valen lo de
// siempre (no apunta, no baila, no recarga, sin parámetros de caída) no viajan; el cliente los toma como falso/0.
function compactarEstado(m) {
  if (!m.a) delete m.a;
  if (!m.sw) delete m.sw;
  if (!m.b) delete m.b;
  if (!m.rl) delete m.rl;
  if (!m.i) delete m.i;
  if (!m.x || m.x.every((v) => v === 0)) delete m.x;
  return m;
}
// Las posiciones y los tiros no salen de a uno: se juntan y van en un solo mensaje 20 veces por segundo, en binario y según
// qué tan lejos está cada uno (servidor/reparto.js). A quien no pidió binario al entrar (las pruebas, pestañas viejas) le
// llegan todas en JSON ('S', también la propia: el texto se arma una sola vez) y los tiros sueltos.
const ESTADOS_MS = 50;
const ATASCADO = 64 * 1024; // bytes sin salir: a esa conexión no se le suman más posiciones, que ya van a ser viejas
const mandarEstados = seguro('posiciones', () => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (enPartida(room)) reparto.repartir(room, now, busPos);
    if (!room.estados?.size) continue;
    const data = JSON.stringify({ t: 'S', l: [...room.estados.values()] });
    room.estados.clear();
    for (const p of room.players.values()) if (!p.bin && p.ws && p.ws.readyState === 1 && p.ws.bufferedAmount < ATASCADO) p.ws.send(data);
  }
});
setInterval(mandarEstados, ESTADOS_MS);
const enJson = (room) => { for (const p of room.players.values()) if (p.ws && !p.bin) return true; return false; };
function broadcast(room, msg, exceptId) {
  if (msg.t === 'state') {
    const p = room.players.get(msg.id);
    if (enJson(room)) { const m = compactarEstado({ ...msg }); delete m.t; (room.estados ||= new Map()).set(m.id, m); }
    if (p) reparto.anotar(p, msg);
    return;
  }
  if (msg.t === 'auto') return reparto.anotarAuto(room, msg, exceptId);
  if (msg.t === 'autoBoom' || msg.t === 'autoSeats') reparto.autoYa(room, msg.a);
  if (msg.t === 'shot') reparto.anotarTiro(room, msg);
  const data = JSON.stringify(msg), corto = msg.t === 'structAdd' ? JSON.stringify({ t: 'structAdd', c: piezaCorta(msg.s) }) : data;
  for (const p of room.players.values()) if (p.id !== exceptId && p.ws && p.ws.readyState === 1 && !(p.bin && msg.t === 'shot')) p.ws.send(p.bin ? corto : data);
}
const publicPlayer = (p) => ({ id: p.id, name: p.name, color: p.color, alive: p.alive, kills: p.kills, state: p.state, ...(p.eq ? { eq: p.eq } : {}), ...(p.caido ? { caido: true } : {}), sk: p.sk || EQUIPO_INICIAL, ...(p.bot ? { bot: true } : {}), ...(p.cuenta ? { cuenta: true } : {}) });

// Los bots salen con skins al azar (son solo cosméticas)
function skinsBot() {
  const de = (tipo) => SKINS.filter((s) => s.tipo === tipo);
  const azar = (l) => l[Math.floor(Math.random() * l.length)].id;
  return {
    personaje: azar(de('personaje')), mochila: Math.random() < 0.5 ? azar(de('mochila')) : null, pico: azar(de('pico')),
    planeador: azar(de('planeador')), envoltorio: Math.random() < 0.4 ? azar(de('envoltorio')) : null,
    bailes: de('baile').map((s) => s.id).sort(() => Math.random() - 0.5).slice(0, RANURAS_BAILE),
  };
}
const personas = (room) => [...room.players.values()].filter((p) => !p.bot);

function roomInfo(room) {
  return {
    code: room.code, seed: room.seed, phase: room.phase, hostId: room.hostId, islandSize: ISLAND_SIZE, bots: room.bots, botsMax: BOTS_MAX, modo: room.modo,
    players: [...room.players.values()].map(publicPlayer), bus: room.bus, storm: room.storm, mapa: room.mapa || null, serverTime: Date.now(),
  };
}

// Estado completo del mapa para quien entra o empieza partida.
function matchSnapshot(room, para = null) {
  return {
    items: [...room.items.values()],
    chests: room.chests.map((c, i) => (c.open ? i : -1)).filter((i) => i >= 0),
    trees: room.trees.map((hp, i) => (hp <= 0 ? i : -1)).filter((i) => i >= 0),
    rocks: room.rocks.map((hp, i) => (hp <= 0 ? i : -1)).filter((i) => i >= 0),
    structs: [...room.world.structs.values()].map(structPublic),
    piezas: room.pzRotas, // piezas del mapa ya rotas (en orden)
    puertas: room.world.puertas.abiertas(),
    pzHp: room.pzHp.flatMap((hp, id) => { const pz = room.world.piezas[id]; return !pz.fija && !pz.rota && hp < pz.hp ? [[id, Math.ceil(hp)]] : []; }), // dañadas
    cofresMovidos: room.chests.flatMap((c, i) => (c.movido ? [[i, c.y]] : [])),
    autos: room.autos.map(autoPublico),
    suministros: room.suministros.map(suministros.publico),
    puestos: puestos.publico(room), // qué ofrece cada canjeadora
    marcas: [...room.players.values()].filter((p) => p.alive && p.marca && (!para || veMarca(room, para, p))).map((p) => [p.id, p.marca]), // marcas del mapa
  };
}
// crece: segundos que le faltan para terminar de levantarse (obra: lo que tarda en total).
function structPublic(s) {
  const t = Date.now();
  return {
    key: s.key, type: s.type, i: s.i, j: s.j, y: s.y, dir: s.dir, mat: s.mat, e: s.e || 0, owner: s.owner,
    hp: Math.ceil(vidaDe(s, t)), max: MATERIALS[s.mat].hp, dano: Math.round(s.dano || 0), obra: OBRA[s.mat], crece: +Math.max(0, OBRA[s.mat] - (t - s.born) / 1000).toFixed(2),
    ...(s.tr ? { tr: s.tr } : {}),
  };
}

function invMsg(p) {
  return { t: 'inv', slots: p.slots, ammo: p.ammo, mats: p.mats, hp: Math.ceil(p.hp), shield: Math.ceil(p.shield), nt: p.nTiro || 0, ...(p.caido ? { caido: true } : {}) };
}

function spawnItem(room, item, x, y, z) {
  // nace: cuándo apareció (la munición y los materiales recién salidos no se agarran solos en pleno salto)
  const it = { ...item, id: room.nextItem++, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), nace: Date.now() };
  room.items.set(it.id, it);
  return it;
}

// Reparte objetos alrededor de (x,y,z) (cofre, jugador que suelta algo o que murió) sin pasar paredes: ver lugarLoot.js.
function spawnAround(room, list, x, y, z) {
  const lugares = repartirLoot(room.world, list.length, x, y, z);
  const out = list.map((item, k) => spawnItem(room, item, lugares[k].x, lugares[k].y, lugares[k].z));
  if (out.length) broadcast(room, { t: 'itemsAdd', items: out });
  return out;
}

// Algo cambió en las cajas (se construyó, editó o rompió una pieza): el loot que quedó adentro sale para su lado
// y el que quedó en el aire cae. caja = { x0, y0, z0, x1, y1, z1 }.
function acomodarItems(room, cajas) {
  if (!cajas.length) return;
  const m = LOOT_RADIO + 0.3;
  const cerca = (it, a) => it.x > a.x0 - m && it.x < a.x1 + m && it.z > a.z0 - m && it.z < a.z1 + m && it.y > a.y0 - LOOT_ALTO - 0.3 && it.y < a.y1 + 1.5;
  const movidos = [];
  for (const it of room.items.values()) {
    if (!cajas.some((a) => cerca(it, a))) continue;
    const p = acomodarLoot(room.world, it);
    if (Math.hypot(p.x - it.x, p.y - it.y, p.z - it.z) < 0.02) continue;
    it.x = p.x; it.y = p.y; it.z = p.z;
    movidos.push(it);
  }
  if (movidos.length) { broadcast(room, { t: 'itemsDel', ids: movidos.map((it) => it.id) }); broadcast(room, { t: 'itemsAdd', items: movidos }); }
}
const cajaDeAabb = (a) => ({ x0: a[0], y0: a[1], z0: a[2], x1: a[3], y1: a[4], z1: a[5] });

// ---------- Cortes de conexión ----------
// A quien se le corta la conexión en medio de la partida le queda el personaje quieto en su lugar un rato (le pueden
// pegar) y puede volver con la clave `vuelta` que recibió al entrar. Cerrar la pestaña no cuenta como corte: sale ya.
const GRACIA_MS = 20000;
const CORTE = new Set([1006, 4000]); // se perdió sin avisar / el cliente dejó de recibir y se reconecta
const enPartida = (room) => room.phase === 'playing' || room.phase === 'bus';
function ausentar(room, player) {
  player.ws = null; player.ausente = Date.now();
  if (player.auto) bajarDelAuto(room, player);
  soltarAutos(room, player);
  player.use = null; player.recarga = null; player.abriendo = null;
  broadcast(room, { t: 'ausente', id: player.id, si: true });
}
function soltarAutos(room, player) {
  for (const a of room.autos) if (a.ctrl === player.id) { a.ctrl = null; a.vx = a.vy = a.vz = 0; broadcast(room, { t: 'auto', a: a.id, ...estadoRed(a) }); }
}
function salir(room, player) {
  // se fue en medio de la partida: cuenta como eliminado y deja lo que tenía
  if (player.alive && enPartida(room) && personas(room).length > 1) killPlayer(room, player, null, 'salio');
  if (player.auto) bajarDelAuto(room, player);
  soltarAutos(room, player);
  room.players.delete(player.id);
  // sin personas la sala se cierra (aunque queden bots jugando)
  const quedan = personas(room);
  if (quedan.length === 0) { rooms.delete(room.code); islas.olvidar(room); return; }
  if (room.hostId === player.id) room.hostId = (quedan.find((p) => p.ws) || quedan[0]).id;
  broadcast(room, { t: 'left', id: player.id });
  broadcast(room, { t: 'room', room: roomInfo(room) });
}
// saca a los que no volvieron (todos: al volver a la sala y al empezar otra partida)
function sacarAusentes(room, now, todos = false) {
  for (const p of [...room.players.values()]) if (p.ausente && (todos || now - p.ausente > GRACIA_MS)) salir(room, p);
}

function startMatch(room) {
  room.phase = 'bus';
  room.winner = null;
  // Tamaño del mapa según cuántos juegan: con pocos, una isla más chica (con su costa y el mar alrededor), el bus y la
  // tormenta sobre ella. Ver zonaJuego.js. Ya viene planeada y armada (islas.js, empezar()).
  const { plan, world } = islas.usar(room);
  room.mapa = plan.mapa;
  // la isla entera es siempre la misma: armarla de nuevo frenaba a todas las salas medio segundo (se usa una copia)
  room.world = world || (plan.mapa.isla ? new World(0, ISLAND_SIZE, plan.mapa.isla) : islaLista().copia());
  room.estados?.clear(); room.tiros = null; room.autosRed = null;
  room.items = new Map();
  room.nextItem = 1;
  room.trees = room.world.trees.map(() => 150);
  room.rocks = room.world.rocks.map((r) => Math.round(150 + r.s * 120));
  // piezas rompibles del mapa (paredes, losas, techos, muebles...): vida por pieza y lista de rotas
  room.pzHp = room.world.piezas.map((pz) => (pz.fija ? 0 : pz.hp));
  room.pzRotas = [];
  // autos manejables, estacionados en las calles (autos.js); el que maneja cada uno lo simula y lo manda
  room.autos = room.world.autoSpawns.map((sp, i) => nuevoAuto(i, sp));
  room.chests = room.world.chestSpots.map((c) => ({ ...c, open: false }));
  // Loot del piso: arma con su munición, o consumible, o munición.
  for (const s of room.world.lootSpots) {
    const r = Math.random();
    if (r < 0.2) continue;
    if (r < 0.62) {
      const w = randomWeapon(false);
      spawnItem(room, w, s.x, s.y, s.z);
      spawnItem(room, randomAmmo(Math.random, WEAPONS[w.w].ammo), s.x + 0.8, s.y, s.z + 0.4);
    } else if (r < 0.85) spawnItem(room, randomConsumable(), s.x, s.y, s.z);
    else spawnItem(room, randomAmmo(), s.x, s.y, s.z);
  }
  room.bus = { ...plan.bus, start: Date.now() + 3000 };
  if (TIEMPO_TORMENTA !== 1) for (const f of plan.fases) f.t *= TIEMPO_TORMENTA;
  room.storm = { phases: plan.fases, start: room.bus.start };
  room.granadas = [];
  room.trampas = new Set(); // construcciones con trampa o trampolín (servidor/pinchos.js)
  suministros.iniciar(room);
  puestos.iniciar(room);
  room.partida++;
  room.personasInicio = personas(room).length;
  agregarBots(room);
  room.jugadoresInicio = room.players.size;
  equipos.repartir(room);
  for (const p of room.players.values()) resetPlayer(p, room);
  room.equiposInicio = equipos.equiposVivos(room).size;
  prepararBots(room);
  broadcast(room, { t: 'matchStart', room: roomInfo(room), snap: matchSnapshot(room) });
  for (const p of room.players.values()) send(p.ws, invMsg(p));
}

// Bots que completan la sala hasta el total elegido (entran al empezar la partida y se van al volver a la sala).
function agregarBots(room) {
  sacarBots(room);
  const n = cuantosBots(room.bots.total, room.players.size);
  if (!n) return;
  const usados = new Set([...room.players.values()].map((p) => p.color));
  const libres = [...COLORS.filter((c) => !usados.has(c)), ...COLORS];
  const nombres = nombresBots(n, new Set([...room.players.values()].map((p) => p.name)));
  for (let k = 0; k < n; k++) {
    const p = { ...nuevoBot(room.bots.dif), id: nextId++, name: nombres[k], color: libres[k % libres.length], kills: 0, sk: skinsBot() };
    room.players.set(p.id, p);
  }
}
function sacarBots(room) {
  for (const [id, p] of room.players) if (p.bot) room.players.delete(id);
}

function resetPlayer(p, room) {
  reparto.olvidar(p); p.visto = p.vistoAutos = p.mira = null;
  p.hp = 100; p.shield = 0; p.alive = true; p.kills = 0; p.killsP = 0; p.killsB = 0; p.premiada = 0; p.state = 'bus';
  p.pos = [...room.bus.from]; p.gatillo = {}; p.obra = {}; p.pico = null; p.sacaHasta = 0; p.enVuelo = new Map(); p.nTiro = 0; p.margen = null; p.hist = []; p.tTormenta = 0; p.recarga = null; p.abriendo = null; p.lastSwing = 0; p.debil = null; p.use = null; p.auto = null; p.marca = null; p.volo = 0; p.caido = null; p.levanta = null; p.claveEq = '';
  p.danio = 0; p.tiros = 0; p.aciertos = 0; p.puesto = 0; p.tMuerte = 0; p.vuelve = 0; // para la tabla del final y para volver (servidor/equipos.js)
  p.slots = Array(SLOTS).fill(null);
  p.ammo = { ligera: 0, media: 0, pesada: 0, cartuchos: 0, cohetes: 0 };
  p.mats = { madera: MATS_INICIALES, piedra: MATS_INICIALES, metal: MATS_INICIALES };
  if (ARMAS_INICIALES && !p.bot) {
    p.slots = Object.keys(WEAPONS).slice(ARMAS_INICIALES - 1, ARMAS_INICIALES - 1 + SLOTS).map((w) => ({ kind: 'weapon', w, rarity: WEAPONS[w].rarities.at(-1), mag: WEAPONS[w].mag }));
    for (const c of ['granada', 'impulso', 'trampa', 'trampolin', 'fogata']) if (p.slots.length < SLOTS) p.slots.push({ kind: 'consumable', c, count: CONSUMABLES[c].stack });
    while (p.slots.length < SLOTS) p.slots.push(null);
    for (const a of Object.keys(AMMO)) p.ammo[a] = Math.min(200, AMMO[a].max);
  }
}

// Vuelve a la partida desde el cielo, con lo mínimo (servidor/equipos.js decide cuándo y dónde). Lo que hizo antes sigue contando.
function reaparecer(room, p, pos, now) {
  const { kills, killsP, killsB, premiada, danio, tiros, aciertos, nTiro } = p;
  resetPlayer(p, room);
  Object.assign(p, { kills, killsP, killsB, premiada, danio, tiros, aciertos, nTiro, state: 'falling', pos, shield: VUELTA.escudo });
  margenBus(p, now);
  if (!p.slots[0]) p.slots[0] = { kind: 'weapon', w: VUELTA.arma, rarity: WEAPONS[VUELTA.arma].rarities[0], mag: WEAPONS[VUELTA.arma].mag };
  const bala = WEAPONS[VUELTA.arma].ammo;
  p.ammo[bala] = Math.max(p.ammo[bala], VUELTA.balas); p.mats.madera = Math.max(p.mats.madera, VUELTA.madera);
  broadcast(room, { t: 'reaparece', id: p.id, p: pos.map((n) => +n.toFixed(2)), players: [...room.players.values()].map(publicPlayer) });
  send(p.ws, invMsg(p));
}

function stormAt(storm, now) {
  const t = (now - storm.start) / 1000;
  const ph = storm.phases;
  if (t <= ph[0].t) return ph[0];
  for (let i = 0; i < ph.length - 1; i++) {
    const a = ph[i], b = ph[i + 1];
    if (t >= a.t && t <= b.t) {
      const k = (t - a.t) / (b.t - a.t || 1);
      return { r: a.r + (b.r - a.r) * k, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dps: b.dps };
    }
  }
  return ph[ph.length - 1];
}

// Aviso al que pegó, antes de aplicar el daño: cuánto, si fue al escudo o a la cabeza, si le rompe el escudo (roto) y si lo
// elimina (mato). Guarda el golpe en el que lo recibe, para contar cómo fue la eliminación.
function avisarGolpe(room, attacker, target, dmg, head = false, rareza = undefined) {
  if (equipos.esAliado(room, attacker, target)) return; // sin fuego amigo
  const total = target.shield + target.hp;
  attacker.danio = (attacker.danio || 0) + Math.min(dmg, total);
  desafio(attacker, 'danio', Math.min(dmg, total));
  target.ultimoGolpe = { de: attacker.id, head, rareza };
  send(attacker.ws, {
    t: 'hitConfirm', id: target.id, dmg: Math.round(dmg), head, shield: target.shield > 0, pos: target.pos,
    ...(target.shield > 0 && dmg >= target.shield ? { roto: true } : {}), ...(dmg >= total ? (equipos.quedaDerribado(room, target) ? { cayo: true } : { mato: true }) : {}), ...(target.caido ? { enPiso: true } : {}),
  });
}

// Aplica daño respetando el escudo. Devuelve true si murió.
function damagePlayer(room, target, dmg, attacker, cause) {
  if (!target.alive || (attacker && equipos.esAliado(room, attacker, target))) return false;
  const toShield = Math.min(target.shield, dmg);
  target.shield -= toShield;
  target.hp -= dmg - toShield;
  if (target.hp <= 0) return caer(room, target, attacker, cause);
  send(target.ws, { ...invMsg(target), from: attacker ? attacker.id : null });
  // para que todos vean que se sacude: d = hacia dónde empuja (atan2(x, z)); como mucho cuatro por segundo por jugador
  const ahora = Date.now();
  if (cause !== 'storm' && ahora - (target.tGolpe || 0) > 250) {
    target.tGolpe = ahora;
    const d = attacker && attacker !== target ? Math.atan2(target.pos[0] - attacker.pos[0], target.pos[2] - attacker.pos[2]) : Math.random() * 6.28;
    broadcast(room, { t: 'golpe', id: target.id, d: +d.toFixed(2), f: +Math.min(1, 0.35 + dmg / 90).toFixed(2) });
  }
  if (target.bot) alRecibirDanio(room, target, attacker, Date.now());
  return false;
}

function dist3(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

// Se quedó sin vida: si un compañero lo puede levantar queda derribado; si no, eliminado. Devuelve true si murió.
function caer(room, p, quien, causa) {
  if (equipos.quedaDerribado(room, p)) {
    if (p.auto) bajarDelAuto(room, p);
    equipos.derribar(room, p, quien, causa, Date.now(), CTX);
    return false;
  }
  killPlayer(room, p, quien, causa);
  return true;
}
function killPlayer(room, victim, killer, cause) {
  if (!victim.alive) return;
  eliminar(room, victim, killer, cause);
  checkWinner(room);
}
function eliminar(room, victim, killer, cause) {
  equipos.soltar(room, victim, CTX);
  // la eliminación es del que lo derribó, aunque lo termine otro o la tormenta
  const c = victim.caido, derribo = c?.por && c.por !== victim.id ? room.players.get(c.por) : null;
  if (derribo) { killer = derribo; if (cause !== 'salio') cause = c.causa; victim.ultimoGolpe = c.golpe; }
  if (c?.ayuda) { const q = room.players.get(c.ayuda.id); if (q) equipos.soltar(room, q, CTX); }
  victim.caido = null;
  if (victim.auto) bajarDelAuto(room, victim);
  room.estados?.delete(victim.id); reparto.olvidar(victim); // que no salga una posición vieja después de avisar que murió
  victim.alive = false; victim.hp = 0; victim.shield = 0; victim.state = 'dead';
  victim.marca = null; // los clientes sacan su marca al recibir 'death'
  if (killer && killer !== victim) {
    killer.kills++;
    if (victim.bot) killer.killsB = (killer.killsB || 0) + 1; else killer.killsP = (killer.killsP || 0) + 1;
    if (killer.bot) alMatar(room, killer, Date.now());
    else {
      desafio(killer, 'baja');
      if (cause === 'escopeta' || cause === 'tactica') desafio(killer, 'baja_escopeta');
      if (cause === 'rifle' || cause === 'rafaga') desafio(killer, 'baja_rifle');
      if (victim.ultimoGolpe?.de === killer.id && victim.ultimoGolpe.head) desafio(killer, 'baja_cabeza');
      if (dist3(killer.pos, victim.pos) >= LEJOS_DESAFIO) desafio(killer, 'baja_lejos');
    }
  }
  // Tira todo lo que tenía.
  const drops = victim.slots.filter(Boolean);
  for (const [a, n] of Object.entries(victim.ammo)) if (n > 0) drops.push({ kind: 'ammo', a, count: n });
  for (const [m, n] of Object.entries(victim.mats)) if (n > 0) drops.push({ kind: 'mat', m, count: n });
  victim.slots = Array(SLOTS).fill(null);
  if (room.world) spawnAround(room, drops, victim.pos[0], victim.pos[1], victim.pos[2]);
  victim.tMuerte = Date.now();
  // Puesto: el del equipo entero, cuando ya no queda nadie en pie (los que estaban derribados caen con el último).
  const equipo = equipos.deEquipo(room, victim), quedan = equipo.filter((p) => p.alive);
  if (quedan.length && quedan.every((p) => p.caido)) eliminar(room, quedan[0], null, quedan[0].caido.causa);
  const sigue = equipo.filter((p) => p.alive).length;
  if (killer && killer !== victim) equipos.acercarVuelta(room, killer, victim.tMuerte, CTX);
  if (sigue && cause !== 'salio') equipos.anotarVuelta(room, victim, victim.tMuerte);
  if (!sigue && !victim.puesto) {
    const puesto = equipos.equiposVivos(room).size + 1;
    for (const p of equipo) { p.puesto = puesto; p.vuelve = 0; premiar(room, p, false); }
    const antes = equipo.filter((p) => p !== victim && p.tMuerte < victim.tMuerte - 50).map((p) => p.id);
    if (antes.length) broadcast(room, { t: 'equipoFuera', ids: antes, puesto, total: Math.max(room.equiposInicio || 1, puesto) });
  } else if (sigue && cause === 'salio') premiar(room, victim, false); // se va: cobra ahora
  // cómo fue y cómo quedó el que lo eliminó
  const g = killer && killer !== victim && victim.ultimoGolpe?.de === killer.id ? victim.ultimoGolpe : null;
  const como = {
    ...(victim.vuelve ? { vuelve: victim.vuelve } : {}),
    ...(sigue ? { sigue } : { puesto: victim.puesto, total: Math.max(room.equiposInicio || 1, victim.puesto) }), danio: Math.round(victim.danio), seg: segundosDe(room, victim),
    ...(killer && killer !== victim ? { dist: Math.round(dist3(killer.pos, victim.pos)), porHp: Math.ceil(killer.hp), porEscudo: Math.ceil(killer.shield) } : {}),
    ...(g?.head ? { head: true } : {}), ...(g?.rareza !== undefined ? { rareza: g.rareza } : {}),
  };
  broadcast(room, { t: 'death', id: victim.id, by: killer ? killer.id : null, cause, ...como, players: [...room.players.values()].map(publicPlayer) });
}

const VUELVE_MS = 9000; // de la pantalla final a la sala
// Cuánto aguantó en la partida, en segundos (desde que salió el bus)
const segundosDe = (room, p) => Math.max(0, Math.round(((p.tMuerte || Date.now()) - room.bus.start) / 1000));
// Tabla del final: primero el equipo que quedó en pie y después por puesto
function tablaFinal(room) {
  const filas = [...room.players.values()].filter((p) => p.alive || p.puesto || p.tMuerte).map((p) => ({
    id: p.id, name: p.name, ...(p.eq ? { eq: p.eq } : {}), puesto: p.puesto || 1, kills: p.kills, danio: Math.round(p.danio), tiros: p.tiros, aciertos: p.aciertos, seg: segundosDe(room, p),
  }));
  return filas.sort((a, b) => a.puesto - b.puesto || (a.eq || 0) - (b.eq || 0) || b.kills - a.kills || b.danio - a.danio);
}

function checkWinner(room) {
  if (room.phase !== 'playing' && room.phase !== 'bus') return;
  const alive = [...room.players.values()].filter((p) => p.alive);
  // equiposInicio y no los que hay ahora: si los rivales se desconectan ya no están en la sala, y la partida no terminaba nunca
  if ((room.equiposInicio > 1 && equipos.equiposVivos(room).size <= 1) || alive.length === 0) return endMatch(room, alive[0] ? alive[0].id : null);
  // ya no queda ninguna persona viva (solo bots): la partida termina al rato, para que se vea el cartel de eliminado
  if (!BOTS_HASTA_EL_FINAL && !alive.some((p) => !p.bot)) {
    const n = room.partida;
    setTimeout(seguro('fin de la partida', () => {
      if (rooms.has(room.code) && room.partida === n && (room.phase === 'playing' || room.phase === 'bus')) {
        endMatch(room, null, [...room.players.values()].filter((p) => p.alive).length);
      }
    }), 4500);
  }
}
// Desafíos del día (servidor/desafios.js): `que` hizo la persona y cuánto. Si avanzó, se le avisa.
function desafio(p, que, n = 1) {
  const u = p.cuenta && !p.bot ? cuentas.usuario(p.cuenta) : null;
  if (!u) return;
  for (const a of sumarDesafio(cuentas, u, que, n)) send(p.ws, { t: 'desafio', ...a, ...(a.pavos ? { cuenta: cuentas.publica(u) } : {}) });
}
// Pavos por la partida (una vez por partida y por persona con cuenta): al morir o al terminar la partida.
function premiar(room, p, gano) {
  if (!p.cuenta || p.bot || p.premiada === room.partida) return;
  const u = cuentas.usuario(p.cuenta);
  if (!u) return;
  p.premiada = room.partida;
  const seg = segundosDe(room, p);
  if (seg >= PARTIDA_MINIMA) desafio(p, 'partida');
  if (room.equiposInicio > 3 && (gano || (p.puesto && p.puesto <= 3))) desafio(p, 'top3');
  if (gano && seg >= PARTIDA_MINIMA) desafio(p, 'victoria');
  const r = cuentas.premiar(u, { killsPersonas: p.killsP || 0, killsBots: p.killsB || 0, gano, contraPersonas: (room.personasInicio || 1) > 1, seg });
  send(p.ws, { t: 'pavos', ganados: r.total, detalle: r.detalle, ...(r.tope ? { tope: true } : {}), cuenta: cuentas.publica(u) });
}

function endMatch(room, winner, botsVivos = 0) {
  room.phase = 'ended';
  room.winner = winner;
  const gana = winner ? equipos.deEquipo(room, room.players.get(winner)) : [];
  for (const p of room.players.values()) if (p.alive || p.tMuerte) premiar(room, p, gana.includes(p));
  broadcast(room, { t: 'matchEnd', winner, ...(gana.length > 1 ? { ganan: gana.map((p) => p.id) } : {}), tabla: tablaFinal(room), vuelveMs: VUELVE_MS, players: [...room.players.values()].map(publicPlayer), ...(botsVivos ? { botsVivos } : {}) });
  const n = room.partida;
  setTimeout(seguro('volver a la sala', () => {
    if (!rooms.has(room.code) || room.partida !== n) return;
    room.phase = 'lobby';
    sacarAusentes(room, 0, true);
    if (!rooms.has(room.code)) return;
    sacarBots(room);
    room.nav = null;
    for (const p of room.players.values()) { p.state = 'lobby'; p.alive = true; p.hp = 100; p.caido = null; }
    equipos.repartir(room);
    broadcast(room, { t: 'room', room: roomInfo(room) });
  }), VUELVE_MS);
}

function tick() {
  const now = Date.now();
  for (const room of rooms.values()) tickSala(room, now);
}
// un error en una sala no frena a las demás
const tickSala = seguro('tick', (room, now) => {
  sacarAusentes(room, now);
  if (room.phase === 'lobby') return islas.esperar(room);
  if (room.phase === 'bus' && now > room.bus.start) {
    room.phase = 'playing';
    broadcast(room, { t: 'phase', phase: 'playing' });
  }
  if (room.phase !== 'playing') return;
  if (now > room.bus.start + room.bus.duration) {
    for (const p of room.players.values()) {
      if (p.state === 'bus') { saltarDelBus(room, p, now); broadcast(room, { t: 'forceJump', id: p.id }); }
    }
  }
  recogerSolo(room, now);
  suministros.avanzar(room, now, CTX);
  granadas.avanzar(room, now, CTX);
  if (room.phase === 'playing') pinchos.avanzar(room, now, CTX);
  if (room.phase !== 'playing') return; // una granada o una trampa terminó la partida
  equipos.avanzar(room, now, TICK_MS / 1000, CTX);
  if (room.phase !== 'playing') return;
  const s = stormAt(room.storm, now), caen = [];
  for (const p of room.players.values()) {
    if (!p.alive || p.state === 'bus') continue;
    anotarLugar(p, now);
    const dx = p.pos[0] - s.x, dz = p.pos[2] - s.z;
    if (dx * dx + dz * dz > s.r * s.r) {
      // La tormenta ignora el escudo.
      p.hp -= s.dps * (TICK_MS / 1000);
      if (p.hp <= 0) caen.push(p);
      else if (now - (p.tTormenta || 0) >= 480) { p.tTormenta = now; send(p.ws, { ...invMsg(p), storm: true }); } // la vida baja de a poquito: alcanza con avisar 2 veces por segundo
    }
  }
  // si la tormenta se lleva a varios a la vez, queda mejor puesto el que tenía más vida
  for (const p of caen.sort((a, b) => a.hp - b.hp)) if (room.phase === 'playing') caer(room, p, null, 'storm');
});
setInterval(tick, TICK_MS);

// Munición y materiales se agarran solos al pasar cerca (personas y bots por igual): a menos de RECOGER_SOLO.radio
// en horizontal y RECOGER_SOLO.alto en altura, sin una pared en el medio, si todavía entra algo y si el objeto ya
// terminó de salir del cofre. Lo que no entra queda en el piso. Armas y curaciones siguen con la tecla (pickup).
function cabeAlgo(p, it) {
  if (it.kind === 'ammo') return p.ammo[it.a] < AMMO[it.a].max;
  if (it.kind === 'mat') return p.mats[it.m] < MAX_MATS;
  return false;
}
function recogerSolo(room, now) {
  const R = RECOGER_SOLO.radio, espera = RECOGER_SOLO.espera * 1000;
  for (const p of room.players.values()) {
    if (!p.alive || p.caido || p.state !== 'ground') continue;
    const [px, py, pz] = p.pos;
    let del = null, add = null, tomados = null;
    for (const it of room.items.values()) {
      const dx = px - it.x, dz = pz - it.z;
      if (dx > R || dx < -R || dz > R || dz < -R || Math.abs(it.y - py) > RECOGER_SOLO.alto) continue;
      const d = Math.hypot(dx, dz);
      if (d > R || !seRecogeSolo(it) || now - (it.nace || 0) < espera || !cabeAlgo(p, it)) continue;
      // sin pared, vidrio ni construcción entre el objeto y los pies
      if (d > 0.2 && trayectoLoot(room.world, it.x, it.y, it.z, Math.atan2(dz, dx), d, 0.1).d < d - 0.15) continue;
      room.items.delete(it.id);
      const rest = addToInventory(p, stripItem(it));
      (del ||= []).push(it.id);
      (tomados ||= []).push({ ...stripItem(it), count: it.count - (rest ? rest.count : 0) });
      if (rest) (add ||= []).push(spawnItem(room, rest, it.x, it.y, it.z));
    }
    if (!del) continue;
    broadcast(room, { t: 'itemsDel', ids: del });
    if (add) broadcast(room, { t: 'itemsAdd', items: add });
    send(p.ws, { ...invMsg(p), auto: tomados });
  }
}

// ---------- Bots ----------
function busPos(room, now) {
  const b = room.bus, k = Math.max(0, Math.min(1.4, (now - b.start) / b.duration));
  return { x: b.from[0] + (b.to[0] - b.from[0]) * k, y: b.from[1] + (b.to[1] - b.from[1]) * k, z: b.from[2] + (b.to[2] - b.from[2]) * k };
}
const moverBots = seguro('bots', actualizarBots);
let ultimoBots = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.1, (now - ultimoBots) / 1000);
  ultimoBots = now;
  for (const room of rooms.values()) {
    if ((room.phase !== 'bus' && room.phase !== 'playing') || !room.nav) continue;
    moverBots(room, { now, dt, handleGame, broadcast, stormAt, busPos });
  }
}, BOT_MS);

// ---------- Movimiento ----------
// Cada uno simula su personaje; el servidor revisa que lo que dice sea posible (servidor/trampas.js).
const LIMITE_MAPA = ISLAND_SIZE * 0.75 + 5;             // el cliente no deja salir de size * 0,75
const elegirEstado = (pide, actual) => (['falling', 'glider', 'ground'].includes(pide) ? pide : actual);
// Daño por caída: se acuerda del punto más alto mientras está en el aire (bit 8 de k) y al tocar el piso saca la cuenta.
// Trepar (64), el paracaídas, un auto y el agua no lastiman.
function caida(room, p, k) {
  if (p.state !== 'ground' || k & 64) { p.pico = null; return; }
  if (k & 8 || (!p.bot && enElAire(p))) { p.pico = Math.max(p.pico ?? -Infinity, p.pos[1]); return; }
  if (p.pico === null || p.pico === undefined) return;
  const volo = p.volo && Date.now() - p.volo < 15000; // lo mandó a volar una granada de impulso: esa caída no lastima
  p.volo = 0;
  const dmg = volo || p.pos[1] <= MOV.AGUA + 0.1 ? 0 : danioCaida(p.pico - p.pos[1]);
  p.pico = null;
  if (!dmg) return;
  p.hp -= dmg;
  if (p.hp <= 0) caer(room, p, null, 'fall'); else send(p.ws, invMsg(p));
}
function saltarDelBus(room, p, now) {
  const b = busPos(room, now);
  p.state = 'falling';
  p.pos = [b.x, b.y - 3, b.z];
  margenBus(p, now);
}

// ---------- Acciones de juego ----------
function addToInventory(p, item) {
  // Devuelve el resto que no entró (o null si entró todo).
  if (item.kind === 'ammo') {
    // lo que no entra (munición al máximo) queda en el piso
    const take = Math.min(AMMO[item.a].max - p.ammo[item.a], item.count);
    p.ammo[item.a] += Math.max(0, take);
    return item.count - Math.max(0, take) > 0 ? { ...item, count: item.count - Math.max(0, take) } : null;
  }
  if (item.kind === 'mat') {
    const room = MAX_MATS - p.mats[item.m];
    const take = Math.min(room, item.count);
    p.mats[item.m] += take;
    return item.count - take > 0 ? { ...item, count: item.count - take } : null;
  }
  if (item.kind === 'consumable') {
    const def = CONSUMABLES[item.c];
    let left = item.count;
    for (const s of p.slots) {
      if (s && s.kind === 'consumable' && s.c === item.c && s.count < def.stack) {
        const take = Math.min(def.stack - s.count, left);
        s.count += take; left -= take;
        if (!left) return null;
      }
    }
    const free = p.slots.indexOf(null);
    if (free >= 0) { p.slots[free] = { kind: 'consumable', c: item.c, count: Math.min(left, def.stack) }; left -= Math.min(left, def.stack); }
    return left > 0 ? { ...item, count: left } : null;
  }
  if (item.kind === 'weapon') {
    const free = p.slots.indexOf(null);
    if (free < 0) return item;
    p.slots[free] = { kind: 'weapon', w: item.w, rarity: item.rarity, mag: item.mag };
    return null;
  }
  return item;
}

function stripItem(it) {
  const { id, x, y, z, nace, ...rest } = it; // eslint-disable-line no-unused-vars
  return rest;
}

// Derribado solo se puede mover, marcar en el mapa y esperar. Y levantar a alguien se corta con cualquier otra acción.
const DERRIBADO_PUEDE = new Set(['state', 'puerta', 'marca', 'sel', 'fall', 'chestCancel', 'useCancel', 'levantarNo']);
const NO_CORTA = new Set(['state', 'marca', 'fall', 'chestCancel', 'useCancel', 'levantar', 'levantarNo']);
function handleGame(room, player, msg) {
  const now = Date.now();
  if (player.caido && !DERRIBADO_PUEDE.has(msg.t)) return;
  if (player.levanta && !NO_CORTA.has(msg.t)) equipos.soltar(room, player, CTX);
  switch (msg.t) {
    case 'jump':
      if (room.phase === 'playing' && player.state === 'bus') {
        saltarDelBus(room, player, now);
        broadcast(room, { t: 'jumped', id: player.id });
      }
      break;
    case 'state': {
      if (!player.alive || player.state === 'bus') break;
      const a = player.auto && room.autos[player.auto.a];
      const p = a ? [a.x, a.y + 0.6, a.z] : punto(msg.p, LIMITE_MAPA); // en un auto está donde está el auto
      if (!p) break;
      const estado = player.auto ? 'auto' : player.bot || PRUEBAS ? elegirEstado(msg.s, player.state) : siguienteEstado(player.state, msg.s, player, now);
      const mal = player.auto || player.bot || PRUEBAS ? null : revisarMovimiento(room, player, p, estado, now);
      if (mal) {
        // no puede ser: se lo devuelve a donde estaba (a lo sumo 4 veces por segundo)
        player.pos = mal.a;
        if (now - (player.tCorregido || 0) > 250) { player.tCorregido = now; send(player.ws, { t: 'corregir', p: player.pos }); }
        break;
      }
      // velocidad aproximada (la usan los bots para saber si el blanco se mueve)
      if (player.tState) player.velEst = Math.min(30, Math.hypot(p[0] - player.pos[0], p[2] - player.pos[2]) / Math.max(0.03, (now - player.tState) / 1000));
      player.tState = now;
      player.pos = p;
      if (estado === 'ground' && player.state !== 'ground' && player.state !== 'auto') player.tPiso = now; // recién cae: los bots le pegan menos un rato
      player.state = estado;
      if (!player.bot) caida(room, player, numero(msg.k, 0, 255));
      if (!player.alive) break;
      const rl = numero(msg.rl, 0, 8);
      // parámetros de animación de la caída, el paracaídas y el deslizamiento (caida.js): 4 enteros chicos
      const x = Array.isArray(msg.x) ? msg.x.slice(0, 4).map((v) => Math.round(numero(v, -100, 100))) : undefined;
      broadcast(room, { t: 'state', id: player.id, c: Number.isFinite(msg.c) ? Math.round(numero(msg.c, 0, 1e12)) : undefined, p, r: numero(msg.r, -100, 100), s: player.state, a: !!msg.a, h: enMano(msg.h), sw: !!msg.sw, b: baileValido(player.sk, msg.b), rl, x,
        i: Math.round(numero(msg.i, -160, 160)),                                // adónde mira de arriba a abajo (rad × 100)
        k: Number.isInteger(msg.k) ? msg.k & 255 : undefined }, player.id);     // qué está haciendo, en bits (main.js estadoBits)
      break;
    }
    case 'pickup': {
      if (!player.alive || player.state !== 'ground') break;
      const it = room.items.get(msg.id);
      if (!it || dist3(player.pos, [it.x, it.y, it.z]) > PICKUP_RANGE + 1 || !aMano(room, player, it)) break;
      // Inventario lleno: se cambia por lo que tenga en la mano. Con el pico en la mano no se cambia nada (antes
      // tiraba lo del primer lugar sin avisar).
      const slot = indice(msg.slot, SLOTS);
      const entra = player.slots.includes(null) || (it.kind !== 'weapon' && it.kind !== 'consumable')
        || (it.kind === 'consumable' && player.slots.some((s) => s?.kind === 'consumable' && s.c === it.c && s.count < CONSUMABLES[it.c].stack));
      if (!entra && slot < 0) { send(player.ws, { t: 'lleno' }); break; }
      room.items.delete(it.id);
      let rest = addToInventory(player, stripItem(it));
      const removed = [it.id];
      const added = [];
      if (rest && !entra) {
        const old = player.slots[slot];
        player.slots[slot] = rest;
        if (player.recarga?.slot === slot) player.recarga = null;
        player.use = null;
        rest = old;
      }
      if (rest) added.push(spawnItem(room, rest, it.x, it.y, it.z));
      broadcast(room, { t: 'itemsDel', ids: removed });
      if (added.length) broadcast(room, { t: 'itemsAdd', items: added });
      send(player.ws, { ...invMsg(player), picked: stripItem(it) });
      break;
    }
    case 'drop': {
      if (!player.alive) break;
      const slot = indice(msg.slot, SLOTS);
      const it = player.slots[slot];
      if (!it) break;
      player.slots[slot] = null;
      if (player.recarga?.slot === slot) player.recarga = null;
      spawnAround(room, [it], player.pos[0], player.pos[1], player.pos[2]);
      send(player.ws, invMsg(player));
      break;
    }
    // Cofres: se mantiene la tecla CHEST_HOLD segundos. chestStart al apretar, chestCancel al soltar o alejarse y
    // chest al terminar; el servidor sólo lo abre si pasó el tiempo desde chestStart (con margen por la latencia).
    case 'puerta': {
      // abrir (a distinto de 0) o cerrar una puerta de la isla o de una construcción (puertas.js)
      const d = room.world.puertas.porId.get(typeof msg.id === 'string' ? msg.id : Number.isInteger(msg.id) ? msg.id : -1);
      if (!d) break;
      const [x, y, z] = player.pos;
      if (!player.alive || player.state !== 'ground' || !alcanza(d, { x, y, z }, 1.5) || !gastar(player.puertas ||= {}, now, 5, 6)) { if (!player.bot) send(player.ws, { t: 'puerta', id: d.id, a: d.a }); break; }
      // se abre para el lado contrario a donde está el que la abre: vale el que vio él, si estaba parado en el vano
      const a = !msg.a ? 0 : player.bot || distanciaVano(d, x, z) > 1 ? aperturaPara(d, x, z) : msg.a > 0 ? 1 : -1;
      if (room.world.puertas.poner(d.id, a)) {
        d.cambio = now; // trampas.js: un tiro que ya venía no choca con la que se acaba de cerrar
        broadcast(room, { t: 'puerta', id: d.id, a, por: player.id, ...(msg.c ? { c: 1 } : {}) });
      }
      break;
    }
    case 'chestStart': {
      const c = elegir(room.chests, msg.idx);
      if (!c || c.open || !player.alive || player.state !== 'ground' || dist3(player.pos, [c.x, c.y, c.z]) > PICKUP_RANGE + 1 || !aMano(room, player, c)) break;
      player.abriendo = { idx: msg.idx, t: now };
      break;
    }
    case 'chestCancel':
      player.abriendo = null;
      break;
    // Suministros: igual que los cofres, con su propio tiempo (SUMINISTRO.abrir).
    case 'sumStart': {
      const s = suministros.buscar(room, msg.id);
      if (suministros.alcanza(player, s, now)) player.abriendo = { sum: s.id, t: now };
      break;
    }
    case 'sum': {
      const s = suministros.buscar(room, msg.id), a = player.abriendo, paso = s && a?.sum === s.id ? now - a.t : -1;
      if (!suministros.alcanza(player, s, now) || paso < SUMINISTRO.abrir * 1000 - 250 || paso > SUMINISTRO.abrir * 1000 + 5000) break;
      player.abriendo = null;
      spawnAround(room, suministros.abrir(room, s, CTX), s.x, s.piso, s.z);
      desafio(player, 'suministro');
      break;
    }
    // Canjeadoras y bancos de mejoras (servidor/puestos.js): se mantiene la tecla, como en los cofres.
    case 'puestoStart': puestos.empezar(room, player, msg.id, indice(msg.slot, SLOTS), now); break;
    case 'puesto': puestos.terminar(room, player, msg.id, indice(msg.slot, SLOTS), now, CTX); break;
    // Levantar a un compañero derribado: se mantiene la tecla y el servidor cuenta el tiempo (servidor/equipos.js).
    case 'trampa': pinchos.colocar(room, player, msg, now, CTX); break;
    case 'rebote': pinchos.rebotar(room, player, msg.key, now, CTX); break;
    case 'levantar': equipos.ayudar(room, player, msg.id, now, CTX); break;
    case 'levantarNo': equipos.soltar(room, player, CTX); break;
    case 'lanzar':
      granadas.tirar(room, player, msg, now, CTX);
      if (!player.bot) send(player.ws, invMsg(player));
      break;
    case 'chest': {
      const c = elegir(room.chests, msg.idx);
      if (!c || c.open || !player.alive || player.state !== 'ground' || dist3(player.pos, [c.x, c.y, c.z]) > PICKUP_RANGE + 1 || !aMano(room, player, c)) break;
      const a = player.abriendo, paso = a && a.idx === msg.idx ? now - a.t : -1;
      if (paso < CHEST_HOLD * 1000 - 250 || paso > CHEST_HOLD * 1000 + 5000) break;
      player.abriendo = null;
      c.open = true;
      broadcast(room, { t: 'chestOpen', idx: msg.idx });
      desafio(player, 'cofre');
      // acceso a la tienda pirata: 1 en 500 por cofre, solo con cuenta (queda guardado en la cuenta, no en la partida)
      const cu = player.cuenta && !player.bot ? cuentas.usuario(player.cuenta) : null;
      if (cu && cuentas.tirarPirata(cu)) {
        broadcast(room, { t: 'cofrePirata', idx: msg.idx, id: player.id }); // el cofre larga un haz dorado para todos
        send(player.ws, { t: 'pirata', idx: msg.idx, cuenta: cuentas.publica(cu) });
      }
      const w = randomWeapon(true);
      const loot = [w, randomAmmo(Math.random, WEAPONS[w.w].ammo), randomConsumable(), randomMat()];
      if (Math.random() < 0.4) loot.push(randomAmmo());
      spawnAround(room, loot, c.x, c.y, c.z);
      break;
    }
    case 'sel': {
      // cambió lo que tiene en la mano: se corta la recarga y el consumible, y hay que esperar a sacar el arma
      player.recarga = null;
      player.use = null;
      const it = player.slots[indice(msg.slot, SLOTS)];
      player.sacaHasta = it?.kind === 'weapon' ? now + WEAPONS[it.w].saca * 700 : 0; // con margen por la red
      break;
    }
    case 'reload': {
      const slot = indice(msg.slot, SLOTS), it = player.slots[slot];
      if (!player.alive || !it || it.kind !== 'weapon') break;
      const def = WEAPONS[it.w];
      if (Math.min(def.mag - it.mag, player.ammo[def.ammo]) <= 0) break;
      // cada recarga es un objeto nuevo: un temporizador viejo no puede terminar una recarga que se volvió a empezar
      const rec = player.recarga = { slot, it };
      player.use = null;
      const sigue = () => player.alive && player.recarga === rec && player.slots[slot] === it;
      if (def.cartucho) {
        // de a un cartucho: cada uno que entra ya se puede tirar (tirar corta la recarga)
        const uno = seguro('cartucho', () => {
          if (!sigue()) return;
          it.mag++; player.ammo[def.ammo]--;
          if (it.mag < def.mag && player.ammo[def.ammo] > 0) setTimeout(uno, porCartucho(it) * 1000);
          else player.recarga = null;
          send(player.ws, invMsg(player));
        });
        setTimeout(uno, (CARTUCHO_ANTES + porCartucho(it) * 0.9) * 1000);
      } else {
        setTimeout(seguro('recarga', () => {
          if (!sigue()) return;
          const n = Math.min(def.mag - it.mag, player.ammo[def.ammo]);
          it.mag += n; player.ammo[def.ammo] -= n;
          player.recarga = null;
          send(player.ws, invMsg(player));
        }), weaponReload(it) * 1000 * 0.95);
      }
      break;
    }
    case 'shoot': {
      // Cada tiro lleva un número (n): el inventario que manda el servidor dice hasta cuál contó (invMsg), y con eso el
      // cliente no ve saltar la munición mientras hay tiros en viaje.
      if (Number.isInteger(msg.n)) player.nTiro = msg.n;
      const slot = indice(msg.slot, SLOTS), it = player.slots[slot];
      const no = () => { if (!player.bot) send(player.ws, invMsg(player)); }; // tiro que no vale: que vuelva a ver su munición
      if (!player.alive || room.phase !== 'playing' || player.state !== 'ground') { no(); break; }
      if (!it || it.kind !== 'weapon' || it.mag <= 0) { no(); break; }
      const def = WEAPONS[it.w];
      const from = punto(msg.from), to = punto(msg.to);
      if (!from || !to || dist3(from, player.pos) > 6 || now < player.sacaHasta) { no(); break; }
      // cadencia por arma, con lugar para tiros que llegan amontonados
      const g = player.gatillo[it.w] || (player.gatillo[it.w] = {});
      if (!gastar(g, now, 1.05 * tirosPorSegundo(def), def.rafaga ? def.rafaga[0] + 1 : def.cooldown < 0.3 ? 4 : 1.3)) { no(); break; }
      player.recarga = null;
      player.use = null;
      it.mag--;
      if (!def.rocket) player.tiros++;
      const tiro = { w: it.w, rarity: it.rarity }; // el arma puede cambiar de manos antes de que la bala llegue
      if (def.vel && !player.bot) {
        // bala o cohete que viaja: lo simula el que tira y avisa con 'impacto' dónde pegó. Acá queda anotado.
        const v = punto(msg.v, def.vel * 1.1);
        if (!v || !bocaValida(room, player, from, now)) { no(); break; }
        for (const [k, o] of player.enVuelo) if (now - o.t > 15000) player.enVuelo.delete(k);
        player.enVuelo.set(player.nTiro, { it: tiro, from, v, t: now });
        broadcast(room, { t: 'shot', id: player.id, from, to, w: it.w, v }, player.id);
        break;
      }
      broadcast(room, { t: 'shot', id: player.id, from, to, w: it.w }, player.id);
      if (def.rocket) {
        // cohete de un bot: va derecho a donde apuntó
        if (dist3(to, player.pos) > def.range + 5) break;
        const n = room.partida;
        setTimeout(seguro('cohete', () => { if (rooms.has(room.code) && room.partida === n) explode(room, player, to, def, weaponDamage(tiro)); }), dist3(to, player.pos) / def.vel * 1000);
        break;
      }
      // Impactos: lista de { pid | key | pz | auto, n (perdigones), nh (cuántos de esos fueron a la cabeza) }
      let quedan = def.pellets, acerto = false;
      for (const h of Array.isArray(msg.hits) ? msg.hits.slice(0, def.pellets) : []) {
        if (!h || typeof h !== 'object' || quedan <= 0) continue;
        const n = Math.min(quedan, Math.max(1, Math.round(numero(h.n, 1, def.pellets, 1))));
        quedan -= n;
        if (aplicarImpacto(room, player, tiro, h, n)) acerto = true;
      }
      if (acerto) player.aciertos++;
      break;
    }
    case 'impacto': {
      // una bala o un cohete propio llegó: { n (número de tiro), at, y lo mismo que un impacto de 'shoot' }
      const o = player.enVuelo?.get(msg.n), at = punto(msg.at);
      if (!o || !at || room.phase !== 'playing') break;
      player.enVuelo.delete(msg.n);
      const def = WEAPONS[o.it.w];
      if (!vueloValido(room, o, at, def, now)) break; // tiene que haber podido llegar: a esa velocidad, por ese camino y sin atravesar nada
      if (def.rocket) explode(room, player, at, def, weaponDamage(o.it));
      else if (msg.h && typeof msg.h === 'object') { if (aplicarImpacto(room, player, o.it, msg.h, 1, at)) player.aciertos++; }
      break;
    }
    case 'swing': {
      // Golpe de pico: a jugador, construcción o recurso.
      if (!player.alive || player.state !== 'ground' || now - player.lastSwing < PICKAXE.cooldown * 800) break;
      player.lastSwing = now;
      broadcast(room, { t: 'swing', id: player.id }, player.id);
      if (msg.pid) {
        const target = room.players.get(msg.pid);
        if (target && target.alive && target !== player && dist3(target.pos, player.pos) < PICKAXE.range + 2 && (player.bot || seVen(room, player, target, now))) {
          avisarGolpe(room, player, target, PICKAXE.damage);
          damagePlayer(room, target, PICKAXE.damage, player, 'pico');
        }
      } else if (msg.key) {
        const s = room.world.structs.get(msg.key);
        if (!s || distStruct(s, player.pos) > PICKAXE.range + 2) break;
        const o = { key: s.key }, at = puntoGolpe(room, player, o, msg.at);
        const crit = esCritico(player, o, at, now);
        damageStruct(room, s, PICKAXE.struct * (crit ? PUNTO_DEBIL.mult : 1));
        avisarDebil(room, player, o, at, msg.n, crit, now);
      } else if (Number.isInteger(msg.auto)) {
        // los autos se pican como el metal
        const a = elegir(room.autos, msg.auto);
        if (!a || a.rota || dist3([a.x, a.y + 0.8, a.z], player.pos) > PICKAXE.range + 4) break;
        const rompio = danarAuto(room, a, PICKAXE.struct, player);
        const [gainMat, base] = PICKAXE.gain.metal;
        const amount = rompio ? base * 2 : base;
        player.mats[gainMat] = Math.min(MAX_MATS, player.mats[gainMat] + amount);
        desafio(player, 'material', amount);
        send(player.ws, { ...invMsg(player), gained: [gainMat, amount] });
      } else if (Number.isInteger(msg.pz)) {
        const pz = room.world.piezas[msg.pz];
        if (!pz || pz.fija || pz.rota || distPieza(room, msg.pz, player.pos) > PICKAXE.range + 2) break;
        const o = { pz: msg.pz }, at = puntoGolpe(room, player, o, msg.at);
        const crit = esCritico(player, o, at, now);
        const rompio = damagePieza(room, msg.pz, PICKAXE.struct * (crit ? PUNTO_DEBIL.mult : 1));
        avisarDebil(room, player, o, at, msg.n, crit, now);
        const [gainMat, base] = PICKAXE.gain[pz.clase];
        const amount = rompio ? base * 2 : base;
        player.mats[gainMat] = Math.min(MAX_MATS, player.mats[gainMat] + amount);
        desafio(player, 'material', amount);
        send(player.ws, { ...invMsg(player), gained: [gainMat, amount] });
      } else if (msg.res === 'tree' || msg.res === 'rock') {
        let gainMat, amount;
        {
          const list = msg.res === 'tree' ? room.trees : room.rocks;
          const info = elegir(msg.res === 'tree' ? room.world.trees : room.world.rocks, msg.idx);
          if (!info || list[msg.idx] <= 0) break;
          if (Math.hypot(info.x - player.pos[0], info.z - player.pos[2]) > PICKAXE.range + info.s * 2 + 2) break;
          const o = { res: msg.res, idx: msg.idx }, at = puntoGolpe(room, player, o, msg.at);
          const crit = esCritico(player, o, at, now);
          list[msg.idx] -= PICKAXE.struct * (crit ? PUNTO_DEBIL.mult : 1);
          [gainMat, amount] = PICKAXE.gain[msg.res];
          if (list[msg.idx] <= 0) {
            room.world.destroyResource(msg.res, msg.idx);
            broadcast(room, { t: 'resGone', res: msg.res, idx: msg.idx });
            amount *= 2;
          } else broadcast(room, { t: 'resHit', res: msg.res, idx: msg.idx }, player.id);
          avisarDebil(room, player, o, at, msg.n, crit, now);
        }
        player.mats[gainMat] = Math.min(MAX_MATS, player.mats[gainMat] + amount);
        desafio(player, 'material', amount);
        send(player.ws, { ...invMsg(player), gained: [gainMat, amount] });
      }
      break;
    }
    case 'build': {
      // el cliente ya la muestra puesta: si no va, buildNo (con el número de pedido) para que la saque
      const no = () => { if (!player.bot) send(player.ws, { t: 'buildNo', n: Number.isInteger(msg.n) ? msg.n : 0 }); };
      if (!player.alive || ['bus', 'falling', 'glider', 'auto'].includes(player.state) || room.phase !== 'playing') { no(); break; }
      const { type, i, j, y, dir, mat, e = 0 } = msg; // e: la forma, si se la editó antes de ponerla
      if (!TIPOS.includes(type) || !Object.hasOwn(MATERIALS, mat)) { no(); break; }
      if (![i, j, y * 2, dir].every(Number.isInteger) || dir < 0 || dir > 3 || !editValida(type, e)) { no(); break; }
      if (player.mats[mat] < BUILD_COST || !gastar(player.obra, now, 1100 / TURBO_MS, 12)) { no(); break; }
      const cx = i * GRID + GRID / 2, cz = j * GRID + GRID / 2;
      if (Math.hypot(cx - player.pos[0], cz - player.pos[2]) > GRID * 3 || Math.abs(y - player.pos[1]) > GRID * 2.5) { no(); break; }
      const s = normalizar({ type, i, j, y, dir, mat, e });
      s.key = structKey(s);
      // grilla de encastre (construccion.js): lugar libre, misma grilla que lo que toca y apoyada en el piso,
      // en el mapa o en el borde de otra construcción. Lo mismo que pinta de verde la vista previa.
      if (motivoNoEncaja(room.world, s)) { no(); break; }
      player.mats[mat] -= BUILD_COST;
      desafio(player, 'construir');
      construir(room, player, s);
      send(player.ws, invMsg(player));
      break;
    }
    case 'edit': {
      // Editar una construcción propia: pared 3x3, piso 2x2, rampa (dirección y carriles) y techo (esquinas).
      if (!player.alive || room.phase !== 'playing') break;
      const s = room.world.structs.get(msg.key);
      if (!s || s.owner !== player.id) break;
      const como = () => send(player.ws, { t: 'structEdit', key: s.key, e: s.e, dir: s.dir }); // no va: que vuelva a verla como está
      const b = cajaPieza(s);
      if (dist3([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], [player.pos[0], player.pos[1] + 1, player.pos[2]]) > ALCANCE_EDICION + 2) { como(); break; }
      if (!editValida(s.type, msg.e) || s.tr) { como(); break; } // con una trampa puesta no se edita
      const dir = s.type === 'rampa' && Number.isInteger(msg.dir) && msg.dir >= 0 && msg.dir <= 3 ? msg.dir : s.dir;
      room.world.editStruct(s.key, msg.e, dir);
      broadcast(room, { t: 'structEdit', key: s.key, e: s.e, dir: s.dir });
      acomodarItems(room, [cajaPieza(s)]); // al cerrar un hueco el loot que estaba ahí sale para su lado
      break;
    }
    case 'useStart': {
      const slot = indice(msg.slot, SLOTS), it = player.slots[slot];
      if (!player.alive || !it || it.kind !== 'consumable' || CONSUMABLES[it.c].tira || CONSUMABLES[it.c].pone) break;
      player.recarga = null;
      player.use = { slot, c: it.c, start: now };
      break;
    }
    case 'useCancel': player.use = null; break;
    case 'useEnd': {
      const u = player.use;
      player.use = null;
      if (!u || !player.alive) break;
      const it = player.slots[u.slot];
      if (!it || it.kind !== 'consumable' || it.c !== u.c) break;
      const def = CONSUMABLES[it.c];
      if (now - u.start < def.time * 1000 * 0.85) break;
      if (def.heal) {
        if (player.hp >= def.max) break;
        player.hp = Math.min(def.max, player.hp + def.heal);
      } else {
        if (player.shield >= def.max) break;
        player.shield = Math.min(def.max, player.shield + def.shield);
      }
      it.count--;
      if (it.count <= 0) player.slots[u.slot] = null;
      send(player.ws, invMsg(player));
      desafio(player, 'curar');
      break;
    }
    // ---------- Autos ----------
    case 'subir': {
      // si no se puede, se avisa por qué (el cliente lo muestra)
      const a = elegir(room.autos, msg.a);
      const no = (por) => send(player.ws, { t: 'autoNo', a: msg.a, por });
      if (!a || !player.alive || player.auto || room.phase !== 'playing') break;
      if (a.rota) { no('roto'); break; }
      if (player.state !== 'ground') { no('estado'); break; }
      if (Math.hypot(a.x - player.pos[0], a.z - player.pos[2]) > AUTO.ALCANCE + 1 || Math.abs(a.y - player.pos[1]) > 3) { no('lejos'); break; }
      const k = asientoLibre(a);
      if (k < 0) { no('lleno'); break; }
      if (player.use) player.use = null;
      a.seats[k] = player.id;
      player.auto = { a: a.id, k };
      player.state = 'auto';
      if (k === 0) a.ctrl = player.id;
      avisarAsientos(room, a);
      desafio(player, 'auto');
      break;
    }
    case 'bajar':
      if (player.auto) bajarDelAuto(room, player);
      break;
    case 'asiento': {
      if (!player.auto || !player.alive) break;
      const a = room.autos[player.auto.a];
      const k = asientoLibre(a, player.auto.k);
      if (k < 0 || k === player.auto.k) break;
      a.seats[player.auto.k] = null;
      a.seats[k] = player.id;
      player.auto.k = k;
      if (k === 0) a.ctrl = player.id;
      avisarAsientos(room, a);
      break;
    }
    case 'auto': {
      // estado del auto que simula este jugador (el conductor, o el último que lo manejó mientras frena solo)
      const a = elegir(room.autos, msg.a);
      if (!a || a.ctrl !== player.id || !player.alive) break;
      const antes = [a.x, a.y, a.z];
      const prueba = { ...a };
      if (!aplicarRed(prueba, msg)) break;
      // sin teletransportes: a lo sumo lo que se puede recorrer a toda velocidad
      if (!PRUEBAS && !autoValido(a, dist3(antes, [prueba.x, prueba.y, prueba.z]), now)) break;
      a.vAntes = rapidez(a); // para validar las embestidas (la velocidad pudo bajar justo al chocar)
      aplicarRed(a, msg);
      a.tRed = now;
      for (const id of a.seats) {
        const q = id !== null && room.players.get(id);
        if (q) q.pos = [a.x, a.y + 0.6, a.z];
      }
      broadcast(room, { t: 'auto', a: a.id, ...estadoRed(a) }, player.id);
      break;
    }
    case 'bocina':
      if (player.auto) broadcast(room, { t: 'bocina', a: player.auto.a }, player.id);
      break;
    case 'atropello': {
      // el conductor pisó a alguien: el daño sale de la velocidad que conoce el servidor
      const a = player.auto && player.auto.k === 0 ? room.autos[player.auto.a] : null;
      const target = room.players.get(msg.pid);
      if (!a || !target || !target.alive || target === player || target.auto || target.state !== 'ground') break;
      if (Math.hypot(target.pos[0] - a.x, target.pos[2] - a.z) > 4.5) break;
      const v = Math.min(45, rapidez(a));
      if (v < AUTO.ATROPELLO || now - (target.atropellado || 0) < 700) break;
      target.atropellado = now;
      const dmg = Math.round(Math.min(80, 10 + (v - AUTO.ATROPELLO) * 3));
      const dx = target.pos[0] - a.x, dz = target.pos[2] - a.z, d = Math.hypot(dx, dz) || 1;
      darMargen(target, 45);
      send(target.ws, { t: 'empujon', v: [+(dx / d * v * 0.45 + a.vx * 0.35).toFixed(2), 7, +(dz / d * v * 0.45 + a.vz * 0.35).toFixed(2)] });
      avisarGolpe(room, player, target, dmg);
      damagePlayer(room, target, dmg, player, 'auto');
      break;
    }
    case 'choque': {
      // golpe fuerte contra algo: el auto se abolla (el que lo simula avisa, el servidor limita)
      const a = elegir(room.autos, msg.a);
      const v = numero(msg.v, 0, 40);
      if (!a || a.ctrl !== player.id || a.rota || v < 12 || now - (a.tChoque || 0) < 400) break;
      a.tChoque = now;
      danarAuto(room, a, (v - 12) * 9, null);
      break;
    }
    case 'mira': {
      // quedó eliminado y mira a otro: las posiciones se le mandan según dónde está ese (reparto.js)
      if (!player.alive) player.mira = numero(msg.id, 0, 1e12);
      break;
    }
    case 'marca': {
      // marca en el mapa (mapaHud.js): [x, y, z] o null para sacarla; se le pasa al resto de la sala
      if (!player.alive) break;
      // límite de mensajes: hasta 8 seguidos y después uno cada 125 ms
      player.marcaFichas = Math.min(8, (player.marcaFichas ?? 8) + (now - (player.marcaT || now)) / 125);
      player.marcaT = now;
      if (player.marcaFichas < 1) break;
      player.marcaFichas--;
      let p = null;
      if (msg.p !== null) {
        if (!Array.isArray(msg.p) || msg.p.length !== 3 || !msg.p.every(Number.isFinite)) break;
        const lim = ISLAND_SIZE / 2 + 5;
        if (Math.abs(msg.p[0]) > lim || Math.abs(msg.p[2]) > lim || msg.p[1] < -20 || msg.p[1] > 400) break;
        p = msg.p.map((v) => Math.round(v * 10) / 10);
      }
      player.marca = p;
      for (const q of room.players.values()) if (q !== player && veMarca(room, q, player)) send(q.ws, { t: 'marca', id: player.id, p });
      break;
    }
    case 'embestida': {
      // el auto le pegó a algo rompible (autos.js, embestir): el servidor decide con la vida de verdad y con la
      // velocidad que conoce si lo daña o lo rompe, y cuánto se daña el auto al atravesarlo
      const a = elegir(room.autos, msg.a);
      if (!a || a.ctrl !== player.id || a.rota || !player.alive || room.phase !== 'playing') break;
      const o = cosaEmbestida(msg.o);
      const m = o && materialChoque(room.world, o);
      if (!m) break;
      // a lo sumo un poco más que la velocidad de los últimos estados (llegan 15 por segundo)
      const v = Math.min(numero(msg.v, 0, 200), Math.max(rapidez(a), a.vAntes || 0) + 3, AUTO.TURBO_MAX + 3);
      if (!(v > 0) || distEmbestida(room, o, a) > AUTO.LARGO / 2 + AUTO.RADIO + 1.5 + v * 0.15) break;
      if (!a.embestidas) a.embestidas = new Map();
      const id = claveChoque(o);
      if (now - (a.embestidas.get(id) || 0) < 250) break;
      a.embestidas.set(id, now);
      if (a.embestidas.size > 40) for (const [k, t] of a.embestidas) if (now - t > 1000) a.embestidas.delete(k);
      const hp = vidaEmbestida(room, o, now);
      const r = impacto(m.mat, hp, v, m.esc);
      if (!(r.dano > 0)) break;
      if (o.pz !== undefined) damagePieza(room, o.pz, r.dano);
      else if (o.key) damageStruct(room, room.world.structs.get(o.key), r.dano);
      else danarRecurso(room, o.res, o.idx, r.dano);
      if (r.rompe) danarAuto(room, a, r.danoAuto, null);
      break;
    }
    case 'fall': {
      // el daño por caída lo calcula 'state' (caida); esto queda solo para las pruebas
      if (!PRUEBAS) break;
      const dmg = numero(msg.dmg, 0, 100);
      if (player.alive && dmg > 0 && player.state === 'ground') {
        player.hp -= dmg;
        if (player.hp <= 0) caer(room, player, null, 'fall');
        else send(player.ws, invMsg(player));
      }
      break;
    }
  }
}

// En equipos, las marcas del mapa las ven solo los compañeros.
const veMarca = (room, quien, de) => room.modo === MODOS[0].id || equipos.esAliado(room, quien, de);

// Un impacto de bala: { pid | key | pz | auto, nh } con n perdigones. at: dónde pegó, si es una bala que viajó.
// Devuelve true si le pegó a alguien.
function aplicarImpacto(room, player, it, h, n, at = null) {
  const def = WEAPONS[it.w], alcance = def.range + 5, parte = def.struct * RARITIESmul(it) * (n / def.pellets);
  if (h.auto !== undefined && h.auto !== null) {
    const a = elegir(room.autos, h.auto);
    if (a && dist3([a.x, a.y, a.z], player.pos) <= alcance + 3) danarAuto(room, a, parte, player);
  } else if (h.key) {
    const s = room.world.structs.get(h.key);
    if (s && distStruct(s, player.pos) <= alcance) damageStruct(room, s, parte);
  } else if (h.pz !== undefined && h.pz !== null) {
    if (Number.isInteger(h.pz) && distPieza(room, h.pz, player.pos) <= alcance) damagePieza(room, h.pz, parte);
  } else if (h.sum !== undefined) {
    const s = suministros.buscar(room, h.sum);
    if (s && dist3([s.x, player.pos[1], s.z], player.pos) <= alcance) suministros.golpearGlobo(room, s, parte, Date.now(), CTX);
  } else if (h.pid) {
    const target = room.players.get(h.pid);
    if (!target || !target.alive || target === player || target.state === 'bus' || equipos.esAliado(room, player, target)) return;
    const dist = dist3(target.pos, player.pos);
    if (dist > alcance ) return;
    // que lo pueda tener a la vista (o que haya estado donde pegó la bala)
    if (!player.bot && !(at ? estabaAhi(target, at, Date.now()) : seVen(room, player, target, Date.now()))) return;
    // solo los perdigones que dieron en la cabeza cuentan como cabeza
    const nh = Math.min(n, Math.round(numero(h.nh, 0, n, h.head ? n : 0)));
    const dmg = Math.round(danioTiro(it, n, nh, dist));
    if (dmg <= 0) return;
    avisarGolpe(room, player, target, dmg, nh > 0, it.rarity);
    damagePlayer(room, target, dmg, player, it.w);
    return true;
  }
}

// Pone una construcción ya validada y la avisa.
function construir(room, player, s) {
  const sube = superficie(s, player.pos[0], player.pos[2]);
  if (sube !== null && sube > player.pos[1]) darMargen(player, GRID + 1); // la pieza lo levanta
  s.born = Date.now(); s.dano = 0;
  s.owner = player.id;
  room.world.addStruct(s);
  broadcast(room, { t: 'structAdd', s: structPublic(s) });
  acomodarItems(room, [cajaPieza(s)]); // el loot que quedó adentro de la pieza nueva sale para su lado
  return s;
}

// Lo que necesitan de acá granadas.js, suministros.js, pinchos.js y puestos.js.
const CTX = {
  broadcast: (room, m) => broadcast(room, m),
  explode: (...a) => explode(...a),
  enviar: (p, m) => send(p.ws, m),
  inventario: (p, mas = null) => send(p.ws, mas ? { ...invMsg(p), ...mas } : invMsg(p)),
  agregar: (...a) => addToInventory(...a),
  soltar: (room, items, pos) => spawnAround(room, items, ...pos),
  morir: (room, p) => killPlayer(room, p, null, p.caido.causa),
  construir: (...a) => construir(...a),
  reaparecer: (...a) => reaparecer(...a),
  zona: (room, now) => stormAt(room.storm, now),
  aliado: (...a) => equipos.esAliado(...a),
  danar(room, p, dmg, de, causa) { if (de) avisarGolpe(room, de, p, dmg); damagePlayer(room, p, dmg, de, causa); },
  planear(p) { p.volo = Date.now(); dejarPlanear(p); }, // trampolín: va más rápido que corriendo, abre el paracaídas y al caer no se lastima
  empujar(room, p, v) {
    p.volo = Date.now();
    darMargen(p, 70); // va mucho más rápido que corriendo
    if (p.bot) Object.assign(p.bot.vel, { x: v[0], y: v[1], z: v[2] }); else send(p.ws, { t: 'empujon', v });
  },
};

// causa: con qué fue ('lanzacohetes' o 'granada'); g: número de la granada que explotó.
function explode(room, attacker, at, def, base, causa = 'lanzacohetes', g = undefined) {
  if (room.phase !== 'playing') return;
  broadcast(room, { t: 'boom', at, g });
  // a quién le llega se decide antes de romper nada: una pared cubre aunque la explosión la voltee
  const llega = new Set([...room.players.values()].filter((p) => p.alive && p.state !== 'bus' && dist3(p.pos, at) < def.splash + 2 && granadas.llega(room, at, p.pos)));
  for (const target of room.players.values()) {
    if (!target.alive || target.state === 'bus') continue;
    const d = dist3(target.pos, [at[0], at[1] - 0.9, at[2]]);
    if (d > def.splash || !llega.has(target)) continue;
    const dmg = base * (1 - (d / def.splash) * 0.6);
    if (target !== attacker) avisarGolpe(room, attacker, target, dmg);
    damagePlayer(room, target, target === attacker ? dmg * 0.5 : dmg, attacker, causa);
  }
  const rotas = []; // todo lo que rompe la explosión se derrumba y se avisa junto
  for (const s of [...room.world.structs.values()]) {
    const c = [s.i * GRID + GRID / 2, s.y + GRID / 2, s.j * GRID + GRID / 2];
    if (dist3(c, at) < def.splash + GRID * 0.6) damageStruct(room, s, def.struct, rotas);
  }
  avisarRotas(room, rotas);
  // piezas del mapa dentro del radio (cada una una sola vez, con menos daño cuanto más lejos)
  const golpes = new Map();
  room.world.sol.near(at[0], at[2], def.splash, (s) => {
    if (!(s.pz >= 0) || s.dead) return;
    const d = s.cyl
      ? Math.max(0, Math.hypot(at[0] - s.x, at[2] - s.z) - s.r, s.y0 - at[1], at[1] - s.y1)
      : Math.hypot(Math.max(s.x0 - at[0], 0, at[0] - s.x1), Math.max(s.y0 - at[1], 0, at[1] - s.y1), Math.max(s.z0 - at[2], 0, at[2] - s.z1));
    if (d < def.splash && d < (golpes.get(s.pz) ?? Infinity)) golpes.set(s.pz, d);
  });
  const sanas = [];
  for (const [id, d] of golpes) if (!damagePieza(room, id, def.struct * (1 - (d / def.splash) * 0.5), false)) sanas.push(id);
  const vivas = sanas.filter((id) => !room.world.piezas[id].rota && !room.world.piezas[id].fija);
  if (vivas.length) broadcast(room, { t: 'pzHp', ids: vivas, hp: vivas.map((id) => Math.ceil(room.pzHp[id])) });
  for (const a of room.autos) {
    const d = dist3([a.x, a.y + 0.8, a.z], at);
    if (d < def.splash + 2.3) danarAuto(room, a, def.struct * (1 - Math.max(0, d - 2.3) / def.splash * 0.5), attacker);
  }
}

// ---------- Autos ----------
function avisarAsientos(room, a) {
  broadcast(room, { t: 'autoSeats', a: a.id, seats: a.seats, ctrl: a.ctrl });
}
function bajarDelAuto(room, p) {
  const a = room.autos[p.auto.a];
  if (a && a.seats[p.auto.k] === p.id) a.seats[p.auto.k] = null;
  p.auto = null; p.margen = null;
  if (p.state === 'auto') p.state = 'ground';
  if (a) avisarAsientos(room, a);
}
// Daño a un auto. Al romperse explota: lastima a los de adentro y a los de al lado, y los saca. Devuelve true si se rompió.
function danarAuto(room, a, dmg, atacante) {
  if (a.rota || !(dmg > 0)) return false;
  a.hp -= dmg;
  if (a.hp > 0) { broadcast(room, { t: 'autoHp', a: a.id, hp: Math.ceil(a.hp) }); return false; }
  a.hp = 0; a.rota = true; a.vx = a.vy = a.vz = 0;
  broadcast(room, { t: 'autoBoom', a: a.id });
  for (const id of a.seats) {
    const q = id !== null && room.players.get(id);
    if (q && q.auto) bajarDelAuto(room, q);
  }
  for (const target of room.players.values()) {
    if (!target.alive || target.state === 'bus') continue;
    const d = dist3(target.pos, [a.x, a.y + 0.6, a.z]);
    if (d > 7) continue;
    const golpe = Math.round(70 * (1 - d / 7) + 10);
    if (atacante && target !== atacante) avisarGolpe(room, atacante, target, golpe);
    damagePlayer(room, target, golpe, atacante && atacante !== target ? atacante : null, 'auto');
  }
  return true;
}


// ---------- Embestidas (autos que rompen lo que chocan) ----------
// Cosa chocada que manda el cliente, validada: { pz } | { key } | { res, idx }, o null.
function cosaEmbestida(o) {
  if (!o || typeof o !== 'object') return null;
  if (Number.isInteger(o.pz) && o.pz >= 0) return { pz: o.pz };
  if (typeof o.key === 'string' && o.key.length < 40) return { key: o.key };
  if ((o.res === 'tree' || o.res === 'rock') && Number.isInteger(o.idx) && o.idx >= 0) return { res: o.res, idx: o.idx };
  return null;
}
// Distancia (horizontal) del centro del auto a la cosa.
function distEmbestida(room, o, a) {
  const W = room.world;
  const caja = (b) => Math.hypot(Math.max(b[0] - a.x, 0, a.x - b[3]), Math.max(b[2] - a.z, 0, a.z - b[5]));
  if (o.pz !== undefined) {
    const p = W.piezas[o.pz];
    return p && a.y + 1.6 > p.aabb[1] && a.y < p.aabb[4] ? caja(p.aabb) : Infinity;
  }
  if (o.key) {
    const s = W.structs.get(o.key);
    return s?.boxes?.length ? Math.min(...s.boxes.map((b) => caja([b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ]))) : Infinity;
  }
  const r = (o.res === 'tree' ? W.trees : W.rocks)[o.idx];
  return r ? Math.max(0, Math.hypot(r.x - a.x, r.z - a.z) - (r.circle?.r || 0)) : Infinity;
}
function vidaEmbestida(room, o, now) {
  if (o.pz !== undefined) return room.pzHp[o.pz];
  if (o.key) { const s = room.world.structs.get(o.key); return s ? vidaDe(s, now) : 0; }
  return (o.res === 'tree' ? room.trees : room.rocks)[o.idx] ?? 0;
}
// Daño a un árbol o una roca (sin dar materiales: los da el pico). Devuelve true si se rompió.
function danarRecurso(room, res, idx, dmg) {
  const list = res === 'tree' ? room.trees : room.rocks;
  if (!(list[idx] > 0)) return false;
  list[idx] -= dmg;
  if (list[idx] > 0) { broadcast(room, { t: 'resHit', res, idx }); return false; }
  room.world.destroyResource(res, idx);
  broadcast(room, { t: 'resGone', res, idx });
  return true;
}

// Distancia de un punto a una construcción.
function distStruct(s, p) {
  const b = cajaPieza(s);
  return Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.y0 - p[1], 0, p[1] - b.y1), Math.max(b.z0 - p[2], 0, p[2] - b.z1));
}

// Distancia de un punto a la caja de una pieza del mapa.
function distPieza(room, id, p) {
  const a = room.world.piezas[id]?.aabb;
  if (!a) return Infinity;
  return Math.hypot(Math.max(a[0] - p[0], 0, p[0] - a[3]), Math.max(a[1] - p[1], 0, p[1] - a[4]), Math.max(a[2] - p[2], 0, p[2] - a[5]));
}

// Daño a una pieza del mapa. Si se rompe, se caen también las piezas de su estructura que quedan sin apoyo,
// y lo que estaba arriba (loot, cofres) baja hasta el piso nuevo. Devuelve true si se rompió.
function damagePieza(room, id, dmg, avisar = true) {
  const pz = room.world.piezas[id];
  if (!pz || pz.fija || pz.rota || !(dmg > 0)) return false;
  room.pzHp[id] -= dmg;
  if (room.pzHp[id] > 0) {
    // la vida nueva a todos: con eso cada uno dibuja las grietas (y el que pega, la barra)
    if (avisar) broadcast(room, { t: 'pzHp', ids: [id], hp: [Math.ceil(room.pzHp[id])] });
    return false;
  }
  const rotas = [id];
  room.world.romperPieza(id);
  for (const c of room.world.piezasSinApoyo(id)) if (room.world.romperPieza(c)) rotas.push(c);
  room.pzRotas.push(...rotas);
  broadcast(room, { t: 'pzRota', ids: rotas });
  // las rutas de los bots que pasaban por ahí se vuelven a calcular
  if (room.nav) for (const r of rotas) room.nav.invalidar(room.world.piezas[r].aabb);
  // construcciones de jugadores que se apoyaban en lo que se rompió
  const cajasCaidas = [];
  const caidas = derrumbar(room, cajasCaidas);
  if (caidas.length) broadcast(room, { t: 'structDel', key: null, caidas });
  // lo que quedó en el aire cae (y lo que estaba sobre construcciones que se cayeron)
  const dentro = (p, a) => p[0] > a[0] - 0.3 && p[0] < a[3] + 0.3 && p[2] > a[2] - 0.3 && p[2] < a[5] + 0.3 && p[1] > a[1] - 0.3 && p[1] < a[4] + 1.5;
  const zonas = rotas.map((r) => room.world.piezas[r].aabb);
  acomodarItems(room, [...zonas.map(cajaDeAabb), ...cajasCaidas]);
  room.chests.forEach((c, idx) => {
    if (!zonas.some((a) => dentro([c.x, c.y, c.z], a))) return;
    const g = room.world.groundHeight(c.x, c.z, c.y + 0.3);
    if (g < c.y - 0.05) { c.y = +g.toFixed(2); c.movido = true; room.world.moveChest(idx, c.y); broadcast(room, { t: 'chestMove', idx, y: c.y }); }
  });
  return true;
}

const RARITIESmul = (it) => 1 + it.rarity * 0.05;

// ---------- Punto débil del pico (golpe crítico) ----------
// El servidor elige dónde aparece (cerca del golpe, sobre la misma cosa) y decide si un golpe fue crítico:
// el punto del golpe que manda el cliente tiene que estar a PUNTO_DEBIL.radio del punto débil que eligió.
const idDe = (o) => (o.pz !== undefined ? `z${o.pz}` : o.key ? `s${o.key}` : `${o.res}${o.idx}`);
const finito = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
function distSolido(s, p) {
  if (s.cyl) return Math.max(0, Math.hypot(p[0] - s.x, p[2] - s.z) - s.r, s.y0 - p[1], p[1] - s.y1);
  return Math.hypot(Math.max(s.x0 - p[0], 0, p[0] - s.x1), Math.max(s.y0 - p[1], 0, p[1] - s.y1), Math.max(s.z0 - p[2], 0, p[2] - s.z1));
}
// ¿El punto p está sobre la cosa o (con margen m)?
function sobre(room, o, p, m) {
  const W = room.world;
  if (o.pz !== undefined) return W.piezas[o.pz].solids.some((s) => !s.dead && distSolido(s, p) <= m);
  if (o.key) {
    const s = W.structs.get(o.key);
    if (!s) return false;
    if (s.type === 'pared') return (s.boxes || []).some((b) => distSolido({ x0: b.minX, x1: b.maxX, y0: b.minY, y1: b.maxY, z0: b.minZ, z1: b.maxZ }, p) <= m);
    const y = superficie(s, p[0], p[2]);
    return y !== null && p[1] >= y - DEBAJO[s.type] - m && p[1] <= y + m;
  }
  const info = (o.res === 'tree' ? W.trees : W.rocks)[o.idx];
  if (!info) return false;
  if (o.res === 'tree') return Math.hypot(p[0] - info.x, p[2] - info.z) <= 0.45 * info.s + 0.8 + m && p[1] > info.y - 0.5 && p[1] < info.y + 9 * info.s;
  return Math.hypot(p[0] - info.x, p[1] - info.y, p[2] - info.z) <= info.s * 1.7 + 0.6 + m;
}
// Punto del golpe que manda el cliente, si es creíble (cerca del jugador y sobre la cosa); si no, null.
function puntoGolpe(room, player, o, at) {
  if (!finito(at) || dist3(at, player.pos) > PICKAXE.range + 3.2) return null;
  return sobre(room, o, at, 0.5) ? at : null;
}
function esCritico(player, o, at, now) {
  const d = player.debil;
  if (!at || !d || d.id !== idDe(o) || now > d.hasta) return false;
  return dist3(at, d.p) <= PUNTO_DEBIL.radio;
}
// Elige un punto débil nuevo cerca de at (o null si no encuentra uno que quede sobre la cosa).
function nuevoDebil(room, o, at, nCliente) {
  const W = room.world, [d0, d1] = PUNTO_DEBIL.dist;
  if (o.res) {
    const info = (o.res === 'tree' ? W.trees : W.rocks)[o.idx];
    if (!info) return null;
    for (let k = 0; k < 12; k++) {
      const r = d0 + Math.random() * (d1 - d0), ang = Math.random() * Math.PI * 2;
      if (o.res === 'tree') {
        // alrededor del tronco, a la altura de la mano
        const R = Math.min(Math.max(0.2, Math.hypot(at[0] - info.x, at[2] - info.z)), 0.45 * info.s + 0.25);
        const a = Math.atan2(at[2] - info.z, at[0] - info.x) + Math.max(-0.9, Math.min(0.9, (Math.cos(ang) * r) / R));
        const y = Math.max(info.y + 0.5, Math.min(info.y + 2.4, at[1] + Math.sin(ang) * r));
        return { p: [info.x + Math.cos(a) * R, y, info.z + Math.sin(a) * R], n: [Math.cos(a), 0, Math.sin(a)] };
      }
      // roca: se gira el punto del golpe alrededor del centro
      const v = [at[0] - info.x, at[1] - info.y, at[2] - info.z], R = Math.hypot(...v) || 1;
      const n = v.map((c) => c / R), t1 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : norm([-n[2], 0, n[0]]), t2 = cruz(n, t1);
      const q = norm(n.map((c, i) => c * R + (t1[i] * Math.cos(ang) + t2[i] * Math.sin(ang)) * r));
      const p = [info.x + q[0] * R, info.y + q[1] * R, info.z + q[2] * R];
      if (p[1] > W.terrainHeight(p[0], p[2]) + 0.25) return { p, n: q };
    }
    return null;
  }
  // pieza del mapa o construcción: se mueve sobre el plano de la cara golpeada
  let n = finito(nCliente) ? norm(nCliente) : null;
  if (!n) return null;
  const t1 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : norm([-n[2], 0, n[0]]), t2 = cruz(n, t1);
  for (let k = 0; k < 16; k++) {
    const r = (k < 12 ? d0 + Math.random() * (d1 - d0) : 0.35 + Math.random() * 0.2), ang = Math.random() * Math.PI * 2;
    const p = at.map((c, i) => c + (t1[i] * Math.cos(ang) + t2[i] * Math.sin(ang)) * r);
    const fuera = p.map((c, i) => c + n[i] * 0.22);
    if (sobre(room, o, p, 0.06) && !sobre(room, o, fuera, 0) && p[1] > W.terrainHeight(p[0], p[2]) + 0.3) return { p, n };
  }
  return null;
}
function norm(v) { const l = Math.hypot(...v); return l > 1e-6 ? v.map((c) => c / l) : null; }
function cruz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
const r3 = (v) => v.map((c) => +c.toFixed(3));

// Después de un golpe de pico: el punto débil aparece con el primer golpe, se queda mientras se le siga pegando
// a lo mismo y se mueve cuando se le pega (crítico). Al que pega le llega dónde quedó y la vida (árboles y rocas).
function avisarDebil(room, player, o, at, nCliente, crit, now) {
  const id = idDe(o);
  let vida = null, max = 0;
  if (o.pz !== undefined) vida = room.world.piezas[o.pz].rota ? 0 : room.pzHp[o.pz];
  else if (o.key) { const s = room.world.structs.get(o.key); vida = s ? vidaDe(s, now) : 0; }
  else {
    vida = Math.max(0, (o.res === 'tree' ? room.trees : room.rocks)[o.idx]);
    max = o.res === 'tree' ? 150 : Math.round(150 + room.world.rocks[o.idx].s * 120);
  }
  const msg = { t: 'debil', o, crit, hp: Math.ceil(vida), max };
  const d = player.debil;
  if (!(vida > 0) || !at) {
    if (!(vida > 0) && d?.id === id) player.debil = null;
    msg.p = !(vida > 0) || !d || d.id !== id ? null : d.p;
    if (msg.p) msg.n = d.n;
  } else if (crit || !d || d.id !== id || now > d.hasta) {
    const nuevo = nuevoDebil(room, o, at, nCliente);
    player.debil = nuevo ? { id, p: nuevo.p, n: nuevo.n, hasta: now + PUNTO_DEBIL.dura * 1000 } : null;
    msg.p = nuevo ? r3(nuevo.p) : null;
    if (nuevo) msg.n = r3(nuevo.n);
  } else {
    d.hasta = now + PUNTO_DEBIL.dura * 1000; // le siguió pegando a lo mismo: el punto se queda
    msg.p = r3(d.p); msg.n = r3(d.n);
  }
  send(player.ws, msg);
}

// rotas: si viene, lo que se rompe se junta ahí y después se avisa todo junto (avisarRotas).
function damageStruct(room, s, dmg, rotas = null) {
  if (!room.world.structs.has(s.key) || !(dmg > 0)) return;
  s.dano = (s.dano || 0) + dmg;
  const hp = vidaDe(s, Date.now());
  if (hp <= 0) {
    room.world.removeStruct(s.key);
    if (rotas) rotas.push(s); else avisarRotas(room, [s]);
  } else broadcast(room, { t: 'structHp', key: s.key, hp: Math.ceil(hp), dano: Math.round(s.dano) });
}

function avisarRotas(room, rotas) {
  if (!rotas.length) return;
  const cajas = rotas.map(cajaPieza);
  broadcast(room, { t: 'structDel', key: rotas[0].key, caidas: [...rotas.slice(1).map((s) => s.key), ...derrumbar(room, cajas)] });
  acomodarItems(room, cajas);
}

// Saca las construcciones que quedaron sin apoyo (como en el género: lo que no llega al piso se cae). Devuelve sus claves.
// cajas: si viene, se le agregan las cajas de lo que se cayó (para acomodar el loot que tenía arriba).
function derrumbar(room, cajas = null) {
  if (!room.world.structs.size) return [];
  const caidas = sinApoyo(room.world);
  for (const k of caidas) {
    const s = room.world.structs.get(k);
    if (cajas && s) cajas.push(cajaPieza(s));
    room.world.removeStruct(k);
  }
  return caidas;
}

// ---------- WebSocket ----------
// permessage-deflate (SF_WS_COMPRIMIR=1): los mensajes viajan comprimidos y gastan unas 5 veces menos ancho de banda (medido con 8 jugadores), pero
// comprimir para cada jugador cuesta CPU: con 0,1 CPU (Render gratis) la partida se traba, por eso viene apagado.
const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024, perMessageDeflate: process.env.SF_WS_COMPRIMIR === '1' ? { threshold: 64, zlibDeflateOptions: { level: 1 } } : false });
latido(wss);
// Cada juego tiene su dirección: /ws/<id> va al juego <id> (servidor/juegos/indice.js) y cualquier otra a Fortnine.
const wssJuegos = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024, perMessageDeflate: false });
latido(wssJuegos);
const conexiones = new Map(); // ip → cuántas tiene abiertas
server.on('upgrade', (req, socket, head) => {
  const ip = ipDe(req), n = conexiones.get(ip) || 0;
  if (n >= CONEXIONES_POR_IP) { socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n'); return; }
  conexiones.set(ip, n + 1);
  socket.once('close', () => { const q = conexiones.get(ip) - 1; if (q > 0) conexiones.set(ip, q); else conexiones.delete(ip); });
  const id = juegoDe(req.url);
  if (id === null) return wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  const juego = juegos.get(id);
  if (!juego) { socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'); return; }
  wssJuegos.handleUpgrade(req, socket, head, (ws) => { wssJuegos.emit('connection', ws, req); juego.conectar(ws, req); });
});

wss.on('connection', (ws) => {
  let player = null;
  let room = null;
  const mensajes = {}, chat = {}, entradas = {}; // límites por conexión (validar.js gastar)

  ws.on('error', () => ws.terminate()); // mensaje gigante o mal armado: se corta esa conexión (sin esto se cerraba el servidor)
  ws.on('message', seguro('mensaje', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (typeof msg !== 'object' || !msg || typeof msg.t !== 'string') return;
    if (!gastar(mensajes, Date.now(), 90, 240)) return; // jugando se mandan unos 30 por segundo

    if (msg.t === 'create' || msg.t === 'join') {
      if (room) return;
      if (msg.t === 'create') {
        if (rooms.size >= SALAS_MAX) return send(ws, { t: 'error', message: 'Hay demasiadas salas abiertas. Probá en un rato.' });
        room = createRoom();
      } else {
        if (!gastar(entradas, Date.now(), 0.5, 6)) return send(ws, { t: 'error', message: 'Demasiados intentos seguidos: esperá unos segundos.' });
        room = rooms.get(texto(msg.code, 12).toUpperCase().trim());
        if (!room) return send(ws, { t: 'error', message: 'No existe una sala con ese código.' });
        if (personas(room).length >= MAX_PLAYERS) { room = null; return send(ws, { t: 'error', message: 'La sala está llena.' }); }
      }
      // con sesión iniciada: el nombre es el de la cuenta y se ponen sus skins; sin sesión, invitado con lo básico
      const cu = cuentas.deToken(texto(msg.token, 200) || undefined);
      let name = nombreLimpio(msg.name);
      if (cu) name = nombreDeCuenta(cu.usuario);
      else if (cuentas.usuario(name)) name = `${name.slice(0, 15)}*`; // un invitado no puede usar el nombre de una cuenta
      const used = new Set([...room.players.values()].map((p) => p.color));
      player = {
        cuenta: cu ? cu.usuario.toLowerCase() : null, sk: cu ? cuentas.publica(cu).equipo : { ...EQUIPO_INICIAL },
        id: nextId++, ws, bin: msg.bin === 1, vuelta: crypto.randomBytes(12).toString('hex'), ausente: 0, name, color: COLORS.find((c) => !used.has(c)) || COLORS[0],
        hp: 100, shield: 0, alive: room.phase === 'lobby', kills: 0,
        state: room.phase === 'lobby' ? 'lobby' : 'dead', pos: [0, 0, 0],
        slots: Array(SLOTS).fill(null), ammo: { ligera: 0, media: 0, pesada: 0, cartuchos: 0, cohetes: 0 }, mats: { madera: 0, piedra: 0, metal: 0 },
      };
      room.players.set(player.id, player);
      if (!room.hostId) room.hostId = player.id;
      if (room.phase === 'lobby') equipos.repartir(room);
      send(ws, { t: 'welcome', id: player.id, vuelta: player.vuelta, version: VERSION, viejo: codigoViejo(), room: roomInfo(room), snap: room.world && room.phase !== 'lobby' ? matchSnapshot(room, player) : null, ...(cu ? { cuenta: cuentas.publica(cu) } : {}) });
      broadcast(room, { t: 'room', room: roomInfo(room) }, player.id);
      return;
    }
    if (msg.t === 'volver') {
      // se le había cortado: sigue con el mismo personaje si todavía está en la sala
      if (room) return;
      const sala = rooms.get(texto(msg.code, 12)), clave = texto(msg.vuelta, 40);
      const p = clave && sala && [...sala.players.values()].find((q) => !q.bot && q.vuelta === clave);
      if (!p) return send(ws, { t: 'noVuelve', sala: !!sala });
      room = sala; player = p;
      const vieja = p.ws;
      p.ws = ws; p.bin = msg.bin === 1; p.visto = p.vistoAutos = null; p.ausente = 0; p.pico = null;
      if (vieja && vieja !== ws) vieja.terminate(); // la conexión anterior seguía a medio cerrar
      send(ws, { t: 'volviste', id: p.id, room: roomInfo(room), snap: room.world && room.phase !== 'lobby' ? matchSnapshot(room, p) : null, yo: { p: p.pos, s: p.state, vivo: p.alive } });
      if (room.phase !== 'lobby') send(ws, invMsg(p));
      if (p.vuelve && !p.alive) send(ws, { t: 'vuelve', id: p.id, en: p.vuelve });
      broadcast(room, { t: 'ausente', id: p.id, si: false }, p.id);
      return;
    }
    if (!player || !room) return;
    if (msg.t === 'start') {
      if (player.id === room.hostId && room.phase === 'lobby') empezar(room);
      return;
    }
    if (msg.t === 'modo') {
      // el anfitrión elige solos, dúos o escuadrones
      if (player.id !== room.hostId || room.phase !== 'lobby' || !MODOS.some((m) => m.id === msg.modo) || msg.modo === room.modo) return;
      room.modo = msg.modo;
      equipos.repartir(room);
      broadcast(room, { t: 'room', room: roomInfo(room) });
      return;
    }
    if (msg.t === 'equipo') {
      if (room.phase === 'lobby' && equipos.elegir(room, player, msg.eq)) broadcast(room, { t: 'room', room: roomInfo(room) });
      return;
    }
    if (msg.t === 'bots') {
      // el anfitrión elige hasta cuántos jugadores completan los bots y su dificultad
      if (player.id !== room.hostId || room.phase !== 'lobby') return;
      const total = Number(msg.total), dif = texto(msg.dif, 20) || room.bots.dif;
      if (!totalValido(total) || !dificultadValida(dif)) return;
      room.bots = { total: BOTS_MAX == null ? total : Math.min(total, BOTS_MAX), dif };
      broadcast(room, { t: 'room', room: roomInfo(room) });
      return;
    }
    if (msg.t === 'chat') {
      const text = texto(msg.text, 120);
      if (text && gastar(chat, Date.now(), 1, 5)) broadcast(room, { t: 'chat', id: player.id, name: player.name, text });
      return;
    }
    if (room.world && room.phase !== 'lobby') handleGame(room, player, msg);
  }));

  ws.on('close', seguro('desconexión', (codigo) => {
    if (!player || !room || player.ws !== ws) return; // (ya volvió por otra conexión)
    if (enPartida(room) && CORTE.has(codigo)) ausentar(room, player); else salir(room, player);
  }));
});

// última red: un error que se haya escapado queda en la consola y las salas siguen (en este proceso están todas)
server.on('error', (e) => { console.error(`No se pudo abrir el puerto ${PORT}: ${e.message}`); process.exit(1); });
process.on('uncaughtException', (e) => console.error('Error sin atrapar:', e));
process.on('unhandledRejection', (e) => console.error('Promesa sin atrapar:', e));

server.listen(PORT, () => { console.log(`Fortnine en http://localhost:${PORT}`); setTimeout(islaLista, 20); if (cdn.info) setTimeout(cdn.calentar, 30000).unref(); });

export { DIRS };
