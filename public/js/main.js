import * as THREE from 'three';
import { World, makeStructMesh, MODEL } from './world.js';
import { PUERTA, alcanza, aperturaPara, centroDe, distanciaVano } from './puertas.js';
import { loadAssets, cloneAsset, ASSETS } from './assets.js';
import { alAlcance } from './lugarLoot.js';
import { createChest, abrirCofre, cofrePirata, animarLoot, dibujarLucesLoot, luzLoot, modelosJuntos } from './loot.js';
import { createCharacter, animateCharacter, createBus, createNameTag, createItemMesh, setHeld, weaponAction, stopWeaponAction, weaponShot, vestirPersonaje } from './models.js';
import { avanzarAspecto, energizar } from './aspecto.js';
import { iniciarMenu, sesion, ponerCuenta, avisoPavos, avanzoDesafio, abrirSobreSala, colorDelJugador, salaEnVitrina, fotoSkin } from './menu.js';
import { clipBaile, EQUIPO_INICIAL } from './skins.js';
import { crearRuleta } from './ruletaBailes.js';
import { crearPausa } from './pausa.js';
import { musica } from './musica.js';
import { crearMusicaFondo } from './musicaFondo.js';
import { hallazgo } from './pirata.js';
import {
  WEAPONS, CONSUMABLES, AMMO, MATERIALS, MAT_ORDER, RARITIES, BUILD_COST, PICKAXE, SLOTS, GRID, DIRS, CHEST_HOLD, SUMINISTRO, seRecogeSolo,
  itemLabel, itemColor, weaponReload, structKey,
} from './items.js';
import { sfx, setVolumen, setCanal } from './audio.js';
import { crearSonidoJuego, superficieEn } from './sonidoJuego.js';
import './sonidoMenu.js';
import { setRigEnv, rigSaltear, rigGolpeado } from './rig.js';
import { prepararIconos, iconoDe } from './iconos.js';
import {
  estadoCaida, fisicaAire, abrirParacaidas, puedeCerrar, cerrarParacaidas, PARACAIDAS, DESLIZ,
  puedeDeslizar, empezarDeslizar, terminarDeslizar, fisicaDeslizar, paramsRed, leerParams,
} from './caida.js';
import { accionesDe, activa, presionar, soltar, soltarTodo, teclaDe, listaAcciones, opcion, fijarOpcion, alCambiar, cargarDistribucion } from './controles.js';
import { BOT_TOTALES, BOT_DIFICULTADES, BOT_TOTAL_DEF, cuantosBots } from './opcionesBots.js';
import { tamanoMapa } from './zonaJuego.js';
import { abrirConfig, cerrarConfig, abierto as configAbierta } from './configuracion.js';
import { crearConstruccion } from './construir.js';
import { cajaPieza, piezaLarga } from './construccion.js';
import { crearManejo, ESCAPES } from './manejar.js';
import { AUTO, puntoMundo, avance, derecha } from './autos.js';
import { crearGolpes, objetivoDe, aMensaje } from './golpes.js';
import { crearMapa } from './mapaHud.js';
import { crearEfectos } from './efectos.js';
import { crearPunteria } from './punteria.js';
import { crearGranadas } from './granadas.js';
import { TRAMPOLIN, enZona, objetivoTrampa } from './pinchos.js';
import { crearTrampas3d } from './pinchos3d.js';
import { crearEliminaciones } from './eliminacion.js';
import { crearSuministros } from './suministros3d.js';
import { crearPuestos } from './puestos3d.js';
import { PUESTO, PRECIO_CANJE, armaDe, mejoraDe, totalMats } from './puestos.js';
import { crearEquipo } from './equipoJuego.js';
import { DERRIBADO, MODOS, mismoEquipo, modoDe } from './equipos.js';
import { crearProyectiles } from './proyectiles.js';
import { MOV, estadoPie, agacharse, empujar, moverPie } from './movimiento.js';
import { BOLA } from './lanzables.js';
import { crearPista } from './interpolar.js';
import { crearLector } from './estados.js';
import { crearHud } from './hud.js';
import { acelerar as acelerarRayos } from './rayos.js';
import { precalcularDeAPoco, actualizarDetalle, sinDetalle, estadisticas as detalleStats, DETALLE } from './detalle.js';
import { detectarEquipo, nivelInicial, crearCalidad, texturasALaMitad, matricesDeLoVisible, NIVELES } from './calidad.js';
import { crearAmbiente, prepararTono } from './ambiente.js';

const SWIM_Y = MOV.AGUA;
const PICKUP_RANGE = 3;

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ui = {
  menu: $('menu'), lobby: $('lobby'), hud: $('hud'), name: $('name'), code: $('code'), menuError: $('menuError'),
  roomCode: $('roomCode'), playerList: $('playerList'), btnStart: $('btnStart'), waitHost: $('waitHost'),
  minimap: $('minimap'), damage: $('damage'), chatlog: $('chatlog'), chatInput: $('chatInput'), click: $('clickToPlay'),
  slots: $('slots'), buildbar: $('buildbar'), buildhint: $('buildhint'), structhp: $('structhp'), scope: $('scope'), crosshair: $('crosshair'),
  autohud: $('autohud'), autovel: $('autovel'), autovida: $('autovida'), autoturbo: $('autoturbo'), autohint: $('autohint'),
  btnBots: $('btnBots'), botsResumenMenu: $('botsResumenMenu'), botsElegir: $('botsElegir'), botsTotal: $('botsTotal'), botsDif: $('botsDif'), botsResumen: $('botsResumen'), salaMapa: $('salaMapa'),
};
ui.name.value = storageGet('br-name') || '';
// Modelos de Blender: se cargan antes de habilitar el menú.
const btns = [$('btnCreate'), $('btnJoin'), $('btnBots')];
btns.forEach((b) => { b.disabled = true; });
// Pantalla de carga (#carga): la barra sigue a los modelos y abajo va un consejo al azar.
const CONSEJOS = [
  'La tormenta lastima más en cada cierre: fijate en el minimapa hacia dónde se mueve el círculo.',
  'El frasco azul sube el escudo hasta 50. Para llegar a 100 hace falta un bidón.',
  'Mantené E para abrir un cofre. Si está cerca, lo vas a escuchar zumbar.',
  'Pegale al punto brillante con el pico: rompe el doble de rápido.',
  'La mira se cierra si te quedás quieto y apuntás. Moviéndote o en el aire, los tiros se abren.',
  'Una rampa con una pared adelante te cubre mientras subís.',
  'Tocá M para abrir el mapa y marcar un lugar: lo ve toda la sala.',
  'Los sonidos dicen de dónde vienen: con auriculares se escuchan los pasos de cada lado.',
  'Mantené B para abrir tu ruleta de bailes.',
];
let consejo = Math.floor(Math.random() * CONSEJOS.length);
const otroConsejo = () => { $('cargaDato').textContent = CONSEJOS[consejo++ % CONSEJOS.length]; };
otroConsejo();
const relojConsejos = setInterval(otroConsejo, 6000);
// Qué compu es (calidad.js): con eso arranca la calidad automática y se elige el tamaño de las texturas.
const placa = detectarEquipo();
const nivelArranque = NIVELES[opcion('calidad')] ? opcion('calidad') : nivelInicial(placa);
await loadAssets((k) => {
  $('cargaBarra').style.transform = `scaleX(${k.toFixed(3)})`;
  $('cargaTxt').textContent = `Cargando la isla… ${Math.round(k * 100)} %`;
}, { mitad: texturasALaMitad(nivelArranque, placa) });
// niveles de detalle según la distancia (detalle.js): se calculan de a poco mientras se está en el menú
{
  const t0 = performance.now();
  window.__detalleListo = precalcularDeAPoco([...['cofre', 'armas', 'objetos', 'personaje', 'cuerpos', 'ropa', 'skins', 'cabezas', 'accesorios'].map((n) => ASSETS[n]), ...modelosJuntos()])
    .then(() => { window.__detalleMs = performance.now() - t0; });
}
MODEL.clone = cloneAsset; MODEL.cofre = createChest; MODEL.abrirCofre = abrirCofre; MODEL.cofrePirata = cofrePirata;
btns.forEach((b) => { b.disabled = false; });
await iniciarMenu(); // cuentas, tienda y vitrina (menu.js)
$('carga').classList.add('fuera');
clearInterval(relojConsejos);
setTimeout(() => $('carga').classList.add('hidden'), 450);
$('btnSkinsSala').onclick = abrirSobreSala;
function storageGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function storageSet(k, v) { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } }

// ---------- Three.js ----------
// El suavizado de bordes (antialias) solo se puede elegir al crear el dibujante: se prende si se arranca en calidad media o
// alta. 'high-performance' le pide al navegador la placa de video buena en las notebooks que tienen dos.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: nivelArranque === 'alta' || nivelArranque === 'media', powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
prepararTono(renderer);
setRigEnv(renderer);
luzLoot(renderer);
prepararIconos(renderer); // fotos de las armas y objetos para la barra de items (iconos.js)
renderer.localClippingEnabled = true; // las construcciones se llenan de abajo hacia arriba mientras se levantan

const scene = new THREE.Scene();
matricesDeLoVisible(scene);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 3000);
const ambiente = crearAmbiente(scene); // luces, niebla, cielo y nubes (ambiente.js)
const { sol: sun, nubes } = ambiente;
let calidad = null; // calidad.js (se crea cuando ya están los efectos)
function aplicarOpciones() {
  if (calidad) { calidad.aplicar(); resize(); }
  setVolumen(opcion('volumen'));
  setCanal('efectos', opcion('volEfectos')); setCanal('ambiente', opcion('volAmbiente')); setCanal('interfaz', opcion('volInterfaz')); setCanal('musica', opcion('volMusica'));
  document.documentElement.style.setProperty('--mira', opcion('colorMira'));
  $('fps').classList.toggle('hidden', !opcion('fps'));
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
aplicarOpciones();
alCambiar((tipo) => {
  if (tipo === 'opcion') aplicarOpciones();
  else updateSlots();
});
cargarDistribucion();

// Efectos visuales (efectos.js): partículas, estelas de balas, fogonazos, sacudida, daño direccional y la tormenta
// (pared animada, bruma violeta, viñeta que late con el daño, motas, relámpagos, sonido y aviso).
const fx = crearEfectos({
  scene, camera, renderer, hud: ui.hud, sfx,
  suelo: (x, z, y) => (world ? Math.max(world.groundHeight(x, z, y), SWIM_Y) : 0),
  superficie: (x, y, z) => (world ? (y <= SWIM_Y + 0.05 ? 'Agua' : superficieEn(world, x, y, z)) : 'Pasto'),
});
// Calidad gráfica (calidad.js): niveles, ajuste automático según los FPS y recorte de lo que no se ve.
calidad = crearCalidad({ renderer, scene, camera, sun, fx, nubes, opcion, equipo: placa });
resize();
avisoSinPlaca(placa);

// ---------- Estado ----------
let ws = null, myId = null, room = null, world = null, serverOffset = 0;
const others = new Map();
const items = new Map(); // id -> { it, mesh }
const me = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: -0.2, state: 'lobby',
  hp: 100, shield: 0, kills: 0, onGround: false, aiming: false,
  slots: Array(SLOTS).fill(null), ammo: {}, mats: { madera: 0, piedra: 0, metal: 0 },
  sel: -1, // -1 = pico, 0..4 = slots
  reloading: 0, reloadSlot: -1, lastSwing: 0, use: null,
  build: null, mat: 'madera', mesh: null, spectate: null, minVy: 0, ...estadoPie(),
  ...estadoCaida(), // caída libre, paracaídas y deslizarse (caida.js)
};
let bus = null;
let mouseDown = false, mouseClicked = false, locked = false, rmbDown = false;
let interact = null;
const punteria = crearPunteria({ me }); // dispersión, retroceso, cadencia y cambio de arma (punteria.js)
// Balas y cohetes que viajan (proyectiles.js): los propios avisan al servidor dónde pegaron.
const proyectiles = crearProyectiles({
  scene, camera, fx, sfx, castRay: (...a) => castRay(...a),
  alPegar: (b, res, dir) => {
    const at = b.p.toArray().map((c) => +c.toFixed(2));
    if (!b.def.rocket && !res.pid) { impactoFx(b.p, res); sfx.impacto(claseImpacto(res), b.p); }
    if (!b.mio) return;
    const h = res.pid ? { pid: res.pid, nh: res.head ? 1 : 0 } : res.key ? { key: res.key } : res.auto !== undefined ? { auto: res.auto } : res.pz !== undefined ? { pz: res.pz } : res.sum !== undefined ? { sum: res.sum } : null;
    sendMsg({ t: 'impacto', n: b.n, at, h });
    const o = objetivoDe(res);
    if (o && !b.def.rocket) golpes.mostrar(o);
  },
});
// Trampas de pinchos y trampolines (pinchos3d.js).
const trampas3d = crearTrampas3d({ scene, getWorld: () => world });
// Granadas (granadas.js) y suministros que caen en globo (suministros3d.js).
const granadas = crearGranadas({ scene, camera, me, getWorld: () => world, sfx, sendMsg: (m) => sendMsg(m) });
const suministros = crearSuministros({ scene, camera, me, getWorld: () => world, now: () => now(), fx, sfx, anunciar: (a, b) => fx.anunciar(a, b, 'suministro') });
// Canjeadoras y bancos de mejoras de los pueblos.
const puestos = crearPuestos({ scene, camera, me, getWorld: () => world, fx, sfx });
// Eliminados (eliminacion.js): caen, y un dron se los lleva deshechos en puntitos.
const eliminaciones = crearEliminaciones({ scene, fx });
let mirarDespues = null;  // { t, id }: eliminado, la cámara se queda un rato con vos antes de pasar a otro
let ganadores = new Set(); // ids de los que ganaron la partida (festejan hasta volver a la sala)
// Construcción (construir.js): modo construcción, vista previa, edición y su HUD.
const cons = crearConstruccion({ scene, camera, me, getWorld: () => world, getMyId: () => myId, sendMsg, ui, sfx, feed, alPoner: (s) => piezaPuesta(s) });
// Daño visible (grietas y barra de vida) y punto débil del pico (golpes.js).
// HUD de la partida (hud.js)
const hud = crearHud({
  camera, me, nameOf: (id) => nameOf(id), infoDe: (id) => (id === myId ? me : others.get(id)?.info), foto: fotoSkin,
  teclaDe: (id) => teclaDe(id), anunciar: (titulo, sub) => fx.anunciar(titulo, sub, 'tormenta'),
});
const addDmgNum = (pos, dmg, color, clase = '', clave = '') => hud.danio(pos, dmg, { color, clase, clave });
const golpes = crearGolpes({ scene, camera, me, getWorld: () => world, ui, sfx, cons, rayo: (o, d, r, n) => castRay(o, d, r, n), mirar: mirarPico, addDmgNum, critico: (at, n) => fx.critico(at, n) });
// Autos (manejar.js): manejo, autos de los demás, subir y bajar, pose sentado y su HUD.
const autos = crearManejo({
  scene, camera, me, getWorld: () => world, getMyId: () => myId, sendMsg, ui, sfx, others,
  explosion: (p) => explosionFx(p.clone(), '#ff8a2a', 1.3),
  feed: (texto, color) => feed(texto, color),
  vida: (o) => golpes.vida(o),
  alSubir: () => {
    // al subir se corta lo que se estaba haciendo a pie
    cons.cancelar();
    if (me.use) cancelUse();
    if (me.reloadSlot >= 0) { me.reloading = 0; me.reloadSlot = -1; stopWeaponAction(me.mesh); }
    if (me.desliz) terminarDeslizar(me);
    me.dance = false; mouseDown = false; rmbDown = false; me.aiming = false;
    hud.interaccion(null);
    updateSlots();
  },
  alBajar: () => updateSlots(),
});
// Minimapa, mapa grande (tecla M), brújula y marcas en el mapa y en el mundo (mapaHud.js).
const mapa = crearMapa({
  scene, camera, me, hud: ui.hud, minimapa: ui.minimap, others, autos, sendMsg, sfx,
  getWorld: () => world, getRoom: () => room, getBus: () => bus, getMyId: () => myId,
  rayo: (o, d, r) => castRay(o, d, r, 0.5).dist, suministros: () => suministros.lista.map((e) => e.s), equipo: () => equipo.enMapa(),
  textoTormenta: () => {
    const que = $('stormInfo').parentNode.querySelector('small').textContent, t = $('stormInfo').textContent;
    return que && t ? `Tormenta: ${que} ${t}` : '';
  },
  alAbrir: () => { document.exitPointerLock?.(); pausa.mostrar(false); },
  alCerrar: () => {
    if (PLAYING.includes(me.state)) tomarMouse();
    pausa.mostrar(!locked && PLAYING.includes(me.state));
  },
});
// "Hacé clic para jugar" y la pausa: lo que se ve con el mouse suelto (pausa.js).
const pausa = crearPausa({
  caja: ui.click, sesion, sfx, seguir: () => { sfx.unlock(); if (PLAYING.includes(me.state)) tomarMouse(); },
  config: () => abrirConfigDesdeJuego(), abrirMapa: () => mapa.abrir(),
  salir: () => { saliendo = true; location.assign(location.pathname); },
});
// Compañeros de equipo: su vida, sus nombres en el mundo, el cartel de derribado y levantar (equipoJuego.js).
const equipo = crearEquipo({ me, others, camera, hud: ui.hud, getRoom: () => room, getMyId: () => myId, nameOf: (id) => nameOf(id), sendMsg: (m) => sendMsg(m), sfx, now: () => now() });
// Pasos, recargas, cofres que zumban, bus, ambiente… (sonidoJuego.js): mira lo que pasa y lo hace sonar.
const sonido = crearSonidoJuego({ me, others, camera, sfx, getWorld: () => world, getRoom: () => room, getBus: () => bus, nivel: () => calidad.nivel });
me.cancelUse = () => { if (me.use) cancelUse(); };
me.onBuildChange = () => { if (me.build && opcion('apuntarAlternar')) rmbDown = false; updateSlots(); };

const now = () => Date.now() + serverOffset;

// ---------- Red ----------
function connect(onOpen) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  saliendo = false;
  const s = ws = new WebSocket(`${proto}://${location.host}`);
  s.onopen = onOpen;
  s.binaryType = 'arraybuffer';
  s.onmessage = (e) => {
    sinNoticias = 0;
    if (ws !== s) return;
    if (typeof e.data === 'string') handle(JSON.parse(e.data));
    else for (const m of leerBinario(e.data)) handle(m); // posiciones y tiros (estados.js)
  };
  s.onclose = () => {
    if (ws !== s || saliendo) return;
    if (corte) corte.proximo = performance.now() + 1000; // no se pudo: prueba de nuevo en un segundo
    else if (myId) perdiConexion();
    else ui.menuError.textContent = 'No se pudo conectar con el servidor.';
  };
}
// ---------- Volver después de un corte ----------
// El servidor guarda el personaje 20 s. Mientras tanto queda quieto; al volver se acomoda lo que cambió (volvi).
const leerBinario = crearLector(); // uno solo para todas las conexiones: sigue el reloj de cada jugador después de un corte
let vuelta = null, corte = null, sinNoticias = 0;
function perdiConexion() {
  corte = { desde: performance.now(), proximo: 0, fin: false };
  document.exitPointerLock?.();
  showCenter('Se cortó la conexión', 'Volviendo a entrar…');
}
function reintentar() {
  const t = performance.now();
  if (corte.fin || t < corte.proximo) return;
  if (t - corte.desde > 25000) { corte.fin = true; showCenter('Se perdió la conexión con el servidor', 'Recargá la página para volver a entrar'); return; }
  corte.proximo = t + 6000; // si en este rato no contesta, prueba con otra
  connect(() => sendMsg({ t: 'volver', code: room.code, vuelta, bin: 1 }));
}
// Si la partida sigue pero hace rato que no llega nada, la conexión está muerta aunque el navegador no se haya enterado
// (cambió de red, se durmió la compu): se corta y se vuelve a entrar.
function cuidarConexion(dt) {
  if (corte) { reintentar(); return; }
  if (!['falling', 'glider', 'ground', 'auto'].includes(me.state) || room?.phase !== 'playing') { sinNoticias = 0; return; }
  sinNoticias += Math.min(0.1, dt); // cuenta el tiempo jugado, no el de la pestaña escondida
  if (sinNoticias < 5) return;
  const s = ws;
  ws = null; sinNoticias = 0;
  try { s?.close(4000, 'sin noticias'); } catch { /* ya estaba cerrada */ }
  perdiConexion();
}
function volvi(m) {
  corte = null;
  setRoom(m.room);
  if (room.phase === 'lobby') { showLobby(); return; }
  if (m.snap) ponerAlDia(m.snap);
  cons.cancelar();
  Object.assign(me, { use: null, build: null, desliz: null, trepa: null, reloading: 0, reloadSlot: -1 });
  tirosEnViaje.length = 0;
  for (const o of others.values()) o.pista.reiniciar();
  if (m.yo.vivo) {
    me.state = m.yo.s === 'auto' ? 'ground' : m.yo.s;
    if (me.state !== 'bus') { me.pos.fromArray(m.yo.p); me.vel.set(0, 0, 0); me.minVy = 0; }
    showCenter('');
    feed('Volviste a la partida', '#5ad65a');
    if (!locked) pausa.mostrar(true);
  } else if (me.state !== 'dead') {
    me.state = 'dead'; me.hp = 0;
    startSpectating();
    showCenter('Te eliminaron', 'Fue mientras no tenías conexión');
  } else showCenter('');
}
// El mundo ya está armado: se rompe, se abre, se pone y se saca lo que cambió mientras no había conexión.
function ponerAlDia(snap) {
  const loot = new Map(snap.items.map((it) => [it.id, it]));
  for (const [id, e] of [...items]) { const it = loot.get(id); if (!it || it.x !== e.it.x || it.y !== e.it.y || it.z !== e.it.z) { scene.remove(e.mesh); items.delete(id); } }
  for (const it of snap.items) addItem(it);
  const obras = new Map(snap.structs.map((s) => [s.key, s]));
  for (const s of [...world.structs.values()]) { const n = obras.get(s.key); if (!n || n.e !== s.e || n.dir !== s.dir || n.owner !== s.owner) world.removeStruct(s.key); }
  aplicarSnap(snap);
  autos.iniciar(snap.autos);
}
// Salir de la sala de espera: se corta la conexión (el servidor avisa a los demás y, si eras el anfitrión, pasa a otro)
// y se vuelve al menú. En la partida se recarga la página, así arranca todo limpio.
let saliendo = false;
function salirDeSala() {
  saliendo = true;
  ws?.close();
  ws = null; myId = null; room = null; personasSala = 0;
  for (const id of [...others.keys()]) removeOther(id);
  me.state = 'lobby';
  ui.lobby.classList.add('hidden');
  ui.menu.classList.remove('hidden', 'sobre-sala');
  salaEnVitrina(null);
  $('salaChat').replaceChildren();
  $('avisoServidor').classList.add('hidden');
  history.replaceState(null, '', location.pathname); // sin ?sala=…, para no volver a la misma al recargar
}
$('btnSalirSala').onclick = salirDeSala;
function sendMsg(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

// conBots: "Jugar con bots" crea la sala con bots y la empieza enseguida.
let alCrear = null;
function enter(type, conBots = false) {
  sfx.unlock();
  const name = ui.name.value.trim() || 'Jugador';
  storageSet('br-name', name);
  const code = ui.code.value.trim().toUpperCase();
  if (type === 'join' && code.length < 4) { ui.menuError.textContent = 'Escribí el código de la sala.'; return; }
  ui.menuError.textContent = '';
  // la sala nueva arranca con los bots de Configuración (o con los de "Jugar con bots")
  alCrear = type === 'create' ? { total: conBots ? opcion('botsTotal') || BOT_TOTAL_DEF : opcion('botsTotal'), dif: opcion('botsDificultad'), modo: conBots ? 'solos' : opcion('modoEquipos'), empezar: conBots } : null;
  saliendo = false;
  const go = () => sendMsg({ t: type, name, code, token: sesion.token || undefined, bin: 1 });
  if (ws && ws.readyState === 1) go(); else connect(go);
}
$('btnCreate').onclick = () => enter('create');
$('btnJoin').onclick = () => enter('join');
ui.btnBots.onclick = () => enter('create', true);

// ---------- Bots (opciones de la sala) ----------
ui.botsTotal.innerHTML = BOT_TOTALES.map((n) => `<option value="${n}">${n ? `${n} jugadores` : 'Sin bots'}</option>`).join('');
ui.botsDif.innerHTML = Object.entries(BOT_DIFICULTADES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
function cambiarBots() {
  const total = Number(ui.botsTotal.value), dif = ui.botsDif.value;
  // queda guardado para la próxima sala (es la misma opción de Configuración)
  fijarOpcion('botsTotal', total); fijarOpcion('botsDificultad', dif);
  sendMsg({ t: 'bots', total, dif });
}
ui.botsTotal.onchange = cambiarBots;
ui.botsDif.onchange = cambiarBots;
// en el menú, las mismas opciones arriba del botón Jugar (sin "Sin bots": ese botón es para jugar ya, contra bots)
const mTotal = $('mBotsTotal'), mDif = $('mBotsDif');
mTotal.innerHTML = BOT_TOTALES.filter(Boolean).map((n) => `<option value="${n}">${n}</option>`).join('');
mDif.innerHTML = ui.botsDif.innerHTML;
mTotal.onchange = () => fijarOpcion('botsTotal', Number(mTotal.value));
mDif.onchange = () => fijarOpcion('botsDificultad', mDif.value);
function resumenMenuBots() {
  const total = opcion('botsTotal') || BOT_TOTAL_DEF;
  mTotal.value = String(total);
  mDif.value = opcion('botsDificultad');
  ui.botsResumenMenu.textContent = `Contra bots, empieza ya · ${total} jugadores`;
}
// flechas a los costados de cada lista
for (const b of document.querySelectorAll('.j-pasos button')) b.onclick = () => {
  const lista = b.parentNode.querySelector('select'), i = lista.selectedIndex + Number(b.dataset.paso);
  if (i < 0 || i >= lista.options.length) return;
  lista.selectedIndex = i;
  lista.dispatchEvent(new Event('change'));
};
resumenMenuBots();
alCambiar((tipo, id) => { if (tipo === 'opcion' && (!id || id.startsWith('bots'))) resumenMenuBots(); });
ui.code.addEventListener('keydown', (e) => { if (e.key === 'Enter') enter('join'); });
ui.btnStart.onclick = () => sendMsg({ t: 'start' });
let copiadoT = 0;
ui.roomCode.onclick = () => {
  navigator.clipboard?.writeText(room.code).catch(() => {});
  ui.roomCode.classList.add('copiado'); // cartel "¡Copiado!" (style.css)
  clearTimeout(copiadoT);
  copiadoT = setTimeout(() => ui.roomCode.classList.remove('copiado'), 1400);
};
// enlace para invitar: abre el juego con el código ya puesto
let enlaceT = 0;
$('btnEnlace').onclick = () => {
  const url = `${location.origin}${location.pathname}?sala=${room.code}`, b = $('btnEnlace');
  const decir = (t) => { b.textContent = t; clearTimeout(enlaceT); enlaceT = setTimeout(() => { b.textContent = 'Copiar enlace'; }, 2200); };
  // sin permiso para el portapapeles (o sin https) se muestra para copiarlo a mano
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => decir('¡Enlace copiado!'), () => decir(url)); else decir(url);
};
const urlCode = new URLSearchParams(location.search).get('sala');
if (urlCode) {
  ui.code.value = urlCode.toUpperCase().slice(0, 5);
  const c = document.querySelector('.j-codigo');
  c.classList.add('invitado');
  c.querySelector('label').textContent = 'Te invitaron a esta sala:';
}
// chat de la sala de espera
$('salaChatInput').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const text = e.target.value.trim();
  if (text) sendMsg({ t: 'chat', text });
  e.target.value = '';
});

function handle(m) {
  if (m.t.startsWith('auto') || m.t === 'bocina') { if (world) autos.mensaje(m); return; }
  if (m.t === 'marca') { if (world) mapa.mensaje(m); return; }
  switch (m.t) {
    case 'error': ui.menuError.textContent = m.message; sfx.error(); break;
    case 'cuenta': ponerCuenta(m.cuenta); break;
    case 'pavos': hud.premio(avisoPavos(m)); break;
    case 'desafio': if (m.cuenta) ponerCuenta(m.cuenta); avanzoDesafio(m); hud.desafio(m); break; // desafíos del día
    // tienda pirata: a vos te tocó el acceso (cartel grande) / alguien abrió el cofre que lo tenía (haz dorado)
    case 'pirata': ponerCuenta(m.cuenta); hallazgo(); break;
    case 'cofrePirata': world?.cofrePirata(m.idx); break;
    case 'welcome':
      myId = m.id; vuelta = m.vuelta; corte = null;
      if (m.cuenta) ponerCuenta(m.cuenta);
      // servidor viejo: no manda versión (antes de los autos) o el código cambió en el disco después de arrancarlo
      if (!m.version || m.viejo) {
        $('avisoServidor').textContent = 'El servidor está corriendo una versión vieja del juego: cerralo (Ctrl+C) y volvé a abrirlo con npm start. Mientras tanto los autos y lo nuevo no andan.';
        $('avisoServidor').classList.remove('hidden');
      }
      setRoom(m.room);
      if (alCrear) {
        // sala recién creada: los bots elegidos y, con "Jugar con bots", empezar ya (el servidor los procesa en orden)
        sendMsg({ t: 'bots', total: alCrear.total, dif: alCrear.dif });
        if (alCrear.modo !== room.modo) sendMsg({ t: 'modo', modo: alCrear.modo });
        if (alCrear.empezar) sendMsg({ t: 'start' });
        alCrear = null;
      }
      ensureWorld(!!world?.usado, room.phase === 'lobby' ? null : room.mapa?.isla); // (al volver a entrar a una partida empezada, el mundo ya estaba jugado)
      if (room.phase === 'lobby') showLobby();
      else {
        setupMatch(m.snap);
        me.state = 'dead'; me.hp = 0;
        startSpectating();
        showCenter('Partida en curso', 'Vas a poder jugar en la próxima');
      }
      break;
    case 'volviste': volvi(m); break;
    case 'noVuelve':
      // ya no estaba su lugar: si la sala sigue, entra de nuevo (a mirar, o a la sala de espera)
      if (m.sala) sendMsg({ t: 'join', name: ui.name.value.trim() || 'Jugador', code: room.code, token: sesion.token || undefined, bin: 1 });
      else { corte = { fin: true }; showCenter('La partida se cerró', 'Recargá la página para volver a entrar'); }
      break;
    case 'ausente': {
      const o = others.get(m.id);
      if (o) { o.ausente = m.si; feed(`${escapeHtml(o.info?.name || 'Alguien')} ${m.si ? 'perdió la conexión' : 'volvió'}`, '#9fb3c8'); }
      break;
    }
    case 'room':
      setRoom(m.room);
      if (room.phase === 'lobby') showLobby();
      break;
    case 'armando': // el servidor está terminando de armar la isla de esta partida
      ui.btnStart.disabled = true; ui.btnStart.textContent = 'Armando la isla…'; ui.waitHost.textContent = 'Armando la isla…';
      break;
    case 'matchStart':
      setRoom(m.room);
      ensureWorld(!!world?.usado, room.mapa?.isla); // el que se armó al entrar a la sala todavía está sin jugar (si es la misma isla)
      setupMatch(m.snap);
      break;
    case 'phase': room.phase = m.phase; break;
    case 'forceJump': if (m.id === myId && me.state === 'bus') jumpFromBus(); else markJumped(m.id); break;
    case 'jumped': markJumped(m.id); break;
    // posiciones de todos juntas: van a la pista de cada uno (interpolar.js) y updateOthers las recorre
    case 'S': {
      const t = performance.now();
      for (const e of m.l) if (e.id !== myId) others.get(e.id)?.pista.agregar(e.c, t, e);
      break;
    }
    case 'shot': {
      const so = others.get(m.id);
      if (so) { so.mesh.userData.recoil = 1; weaponShot(so.mesh, m.w, so.aiming); }
      const from = new THREE.Vector3().fromArray(m.from), to = new THREE.Vector3().fromArray(m.to);
      // se lo dibuja un poco atrás en el tiempo: la bala sale del arma que se ve, no de donde ya está él
      if (so?.vis && so.mesh.userData.muzzle && !m.v) { const boca = so.mesh.userData.muzzle.getWorldPosition(new THREE.Vector3()); if (boca.distanceTo(from) < 6) from.copy(boca); }
      if (m.v) {
        const v = new THREE.Vector3().fromArray(m.v);
        proyectiles.lanzar(m.w, from, v);
        if (from.distanceTo(camera.position) < 200) fx.fogonazo(from, v.clone().normalize(), m.w);
      } else if (WEAPONS[m.w]?.rocket) proyectiles.lanzar(m.w, from, to.clone().sub(from).normalize().multiplyScalar(WEAPONS[m.w].vel));
      else {
        fx.estela(from, to, m.w);
        const largo = from.distanceTo(to);
        if (largo > 0.1 && from.distanceTo(camera.position) < 200) fx.fogonazo(from, to.clone().sub(from).divideScalar(largo), m.w);
        // si no llegó al alcance máximo, pegó en algo
        if (largo < (WEAPONS[m.w]?.range || 0) - 1 && to.distanceTo(camera.position) < 150) fx.impacto(to, null);
      }
      sfx.shot(m.w, { pos: from });
      if (from.distanceTo(camera.position) < 70) musicaFondo.pelea();
      if (!WEAPONS[m.w]?.vel) sonido.disparoCerca(from, to); // las que viajan silban al pasar (proyectiles.js)
      break;
    }
    case 'golpe': {
      // a alguien le pegaron: el cuerpo se sacude hacia donde iba el golpe
      const o = m.id === myId ? me : others.get(m.id);
      if (o?.mesh) rigGolpeado(o.mesh, Math.sin(m.d), Math.cos(m.d), m.f);
      break;
    }
    case 'swing': { const o = others.get(m.id); if (o) { o.mesh.userData.swing = 1; sfx.whiff(o.mesh.position); } break; }
    case 'boom': if (m.g) granadas.exploto(m.g); explosionFx(new THREE.Vector3().fromArray(m.at)); break;
    case 'granada': granadas.llega(m, m.by === myId); if (m.by !== myId) { const o = others.get(m.by); if (o) weaponAction(o.mesh, 'lanzar'); } break;
    case 'impulso': granadas.exploto(m.g); fx.impulso(_v.fromArray(m.at)); sfx.impulso(v3arr(m.at)); break;
    case 'empujon':
      // una granada de impulso o un auto que me atropelló
      if (me.state !== 'ground' || !Array.isArray(m.v)) break;
      if (me.desliz) terminarDeslizar(me);
      empujar(me, m.v); me.dance = false;
      break;
    case 'suministro': suministros.llega(m); break;
    case 'puesto': puestos.llega(m); if (m.arma && m.por === myId) mejoreArma(m.arma); break;
    // equipos: derribado, levantar y la vida de los compañeros (equipoJuego.js)
    case 'derribo': onDerribo(m); break;
    case 'levantado':
      equipo.mensaje(m);
      if (m.id === myId) { me.hp = DERRIBADO.queda; updateHp(); updateSlots(); hud.aviso(`${nameOf(m.by)} te levantó`, '#7cf27c'); }
      else if (m.by === myId) hud.aviso(`Levantaste a ${nameOf(m.id)}`, '#7cf27c');
      { const o = m.id === myId ? me : others.get(m.id); if (o?.mesh?.visible) { fx.curar(o.mesh.position, false); if (o.mesh.position.distanceTo(me.pos) < 30) sfx.heal(); } }
      break;
    case 'levantando': case 'equipo': equipo.mensaje(m); break;
    case 'equipoFuera': for (const id of m.ids) equipo.vuelve(id, 0); if (m.ids.includes(myId)) hud.equipoFuera(m); break;
    case 'vuelve': equipo.vuelve(m.id, m.en); break;
    case 'reaparece': onReaparece(m); break;
    case 'hitConfirm':
      musicaFondo.pelea();
      hud.golpe(m.mato || m.cayo ? 'baja' : m.head ? 'cabeza' : m.shield ? 'escudo' : 'cuerpo', m.roto);
      if (m.roto) sfx.escudoRoto(v3arr(m.pos));
      sfx.hit(m.head, m.shield);
      addDmgNum(new THREE.Vector3(m.pos[0], m.pos[1] + 2.2, m.pos[2]), m.dmg, m.head ? '#ffd23f' : m.shield ? '#6ec6ff' : '#ffffff', '', `p${m.id}`);
      fx.golpeJugador(new THREE.Vector3(m.pos[0], m.pos[1] + (m.head ? 1.9 : 1.2), m.pos[2]), m.shield, m.head, m.roto);
      break;
    case 'inv': onInventory(m); break;
    case 'itemsAdd': for (const it of m.items) addItem(it); break;
    case 'itemsDel': for (const id of m.ids) removeItem(id); break;
    case 'chestOpen': world.openChest(m.idx, true); if (world.chestSpots[m.idx]) { const c = world.chestSpots[m.idx]; sfx.chest(c); if (Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < 60) fx.cofre(c); } break;
    case 'resHit': world.shakeResource(m.res, m.idx); sonarRecurso(m, false); recursoFx(m.res, m.idx, false); break;
    case 'resGone': sonarRecurso(m, true); recursoFx(m.res, m.idx, true); world.destroyResource(m.res, m.idx); golpes.alRomper({ tipo: m.res, id: m.idx }); break;
    case 'structAdd':
      if (m.c) m.s = piezaLarga(m.c);
      if (cons.confirmar(m.s)) break; // es mía y ya estaba puesta
      world.addStruct(m.s);
      cons.alAgregar(m.s);
      if (m.s.dano) golpes.vidaStruct(world.structs.get(m.s.key), m.s.dano, false);
      piezaPuesta(m.s);
      break;
    case 'trampa': {
      const s = world.structs.get(m.key);
      if (!s) break;
      s.tr = m.tr; trampas3d.colgar(s);
      const c = centroPieza(s);
      sfx.trampaPone(m.tr.own === myId ? null : c);
      if (me.pos.distanceTo(c) < 60) fx.construir(c.setY(s.y), CONSUMABLES[m.tr.c].color, 3);
      break;
    }
    case 'trampaSalta': {
      const v = trampas3d.accionar(m.key);
      if (v) sfx.trampaSalta(centroPieza(v.s));
      break;
    }
    case 'trampaFuera': { const s = world?.structs.get(m.key); trampas3d.quitar(m.key); if (s) { s.tr = null; fx.construir(centroPieza(s).setY(s.y + 0.3), '#4a4038', 2); } break; }
    case 'rebote': {
      const v = trampas3d.accionar(m.key);
      if (v && m.id !== myId) sfx.trampolin(centroPieza(v.s));
      break;
    }
    case 'buildNo': cons.rechazar(m.n); break;
    case 'structDel': {
      // la pieza rota y las que se cayeron por quedar sin apoyo
      let suena = null; // la más cercana, para el sonido
      for (const key of [m.key, ...(m.caidas || [])]) {
        const s = key && world.structs.get(key);
        if (!s) continue;
        const c = new THREE.Vector3(s.i * GRID + 2, s.y + 2, s.j * GRID + 2);
        if (c.distanceTo(camera.position) < 120) {
          const caja = [c.x - 2, s.y, c.z - 2, c.x + 2, s.y + GRID, c.z + 2];
          fx.romper(caja, MATERIALS[s.mat].color, s.mat);
        }
        if (!suena || c.distanceTo(me.pos) < suena.d) suena = { d: c.distanceTo(me.pos), mat: s.mat, pos: c };
        golpes.alRomper({ tipo: 'key', id: key });
        world.removeStruct(key);
      }
      if (suena) sfx.structBreak(suena.mat, suena.pos);
      break;
    }
    case 'structEdit': cons.alEditar(m); break;
    case 'pzRota': {
      // piezas del mapa rotas (la primera es la que se rompió; las otras se cayeron por quedar sin apoyo)
      let suena = null;
      for (const id of m.ids) {
        const p = world.romperPieza(id);
        golpes.alRomper({ tipo: 'pz', id });
        if (!p) continue;
        const a = p.aabb;
        if (Math.hypot((a[0] + a[3]) / 2 - camera.position.x, (a[2] + a[5]) / 2 - camera.position.z) < 120) fx.romper(a, p.color, p.clase);
        const pos = { x: (a[0] + a[3]) / 2, y: (a[1] + a[4]) / 2, z: (a[2] + a[5]) / 2 }, d = me.pos.distanceTo(pos);
        if (!suena || d < suena.d) suena = { d, mat: p.clase, pos };
      }
      if (suena) sfx.structBreak(suena.mat, suena.pos);
      break;
    }
    case 'puerta': puertaMovida(m); break;
    case 'chestMove': world.moveChest(m.idx, m.y); break;
    case 'pzHp': for (let i = 0; i < m.ids.length; i++) golpes.vidaPieza(m.ids[i], m.hp[i]); break;
    case 'debil': golpes.alDebil(m); break;
    case 'structHp': {
      const s = world.structs.get(m.key);
      if (s) { cons.alCambiarVida(s, m.hp); golpes.vidaStruct(s, m.dano); }
      if (s?.mesh) { s.mesh.scale.setScalar(0.94); setTimeout(() => s.mesh && s.mesh.scale.setScalar(1), 70); }
      break;
    }
    case 'death': onDeath(m); break;
    case 'matchEnd': onMatchEnd(m); break;
    case 'left': removeOther(m.id); mapa.quitar(m.id); break;
    case 'corregir':
      // el servidor no aceptó el movimiento (demasiado lejos de golpe): se vuelve a donde estaba
      if (['falling', 'glider', 'ground'].includes(me.state) && Array.isArray(m.p)) { me.pos.fromArray(m.p); me.vel.set(0, 0, 0); me.minVy = 0; me.trepa = null; }
      break;
    case 'lleno': feed('Inventario lleno: elegí qué cambiar (no el pico)', '#ff9f1c'); break;
    case 'chat': if (m.id !== myId) sfx.mensaje(); addChat(`<b>${escapeHtml(m.name)}:</b> ${escapeHtml(m.text)}`, room?.phase === 'lobby'); break;
  }
}
const v3 = (o) => new THREE.Vector3(o.x, o.y, o.z);
const v3arr = (a) => new THREE.Vector3().fromArray(a);

let nTiro = 0;
const tirosEnViaje = []; // { n, slot, w }
let danioT = 0;
function onInventory(m) {
  const prevHp = me.hp + me.shield;
  if (m.hp + m.shield < prevHp - 0.5) {
    ui.damage.classList.add('show'); clearTimeout(danioT); danioT = setTimeout(() => ui.damage.classList.remove('show'), 120);
    if (m.caido && prevHp - m.hp <= DERRIBADO.sangra) ui.damage.classList.remove('show'); // lo que pierde solo en el piso
    else if (!m.storm) { musicaFondo.pelea(); if (me.shield > 0 && m.shield <= 0) { sfx.escudoRoto(); if (me.mesh) fx.escudoPropio(me.pos); } sfx.hurt(m.shield < me.shield && m.hp >= me.hp); }
  }
  if (m.storm) fx.danioTormenta(performance.now()); // el pulso violeta y el zumbido van una vez por segundo
  else if (m.from && m.hp + m.shield < prevHp) { const o = others.get(m.from); if (o) fx.danioDesde(o.mesh.position, me.pos); }
  if (m.hp > me.hp + 0.5) { sfx.heal(); if (me.mesh) fx.curar(me.pos, false); }
  if (m.shield > me.shield + 0.5) { sfx.shield(); if (me.mesh) fx.curar(me.pos, true); }
  me.hp = m.hp; me.shield = m.shield;
  if (m.caido && !me.caido) alPiso(); else if (!m.caido) me.caido = false; // (también al volver después de un corte)
  me.slots = m.slots; me.ammo = m.ammo; me.mats = m.mats;
  cons.descontarEnViaje();
  // Tiros propios que el servidor todavía no contó (m.nt = el último que sí): se descuentan del cargador que manda, así la
  // munición no sube y baja mientras se tira y se recibe daño a la vez.
  while (tirosEnViaje.length && tirosEnViaje[0].n <= (m.nt || 0)) tirosEnViaje.shift();
  for (const v of tirosEnViaje) { const it = me.slots[v.slot]; if (it?.kind === 'weapon' && it.w === v.w && it.mag > 0) it.mag--; }
  if (m.picked) { weaponAction(me.mesh, 'agarrar'); sfx.pickup(m.picked); hud.recogido(m.picked); }
  // munición y materiales que se agarraron solos al pasar cerca
  if (Array.isArray(m.auto) && m.auto.length) { sfx.pickup(m.auto[0]); for (const it of m.auto) hud.recogido(it); }
  if (m.gained) hud.recogido({ kind: 'mat', m: m.gained[0] }, m.gained[1]);
  if (me.reloadSlot >= 0) {
    const it = me.slots[me.reloadSlot], def = it?.kind === 'weapon' ? WEAPONS[it.w] : null;
    if (!def) { me.reloading = 0; me.reloadSlot = -1; stopWeaponAction(me.mesh); }
    else if (it.mag >= def.mag && !def.cartucho) { me.reloading = 0; me.reloadSlot = -1; }
  }
  cons.autoMaterial(); // si se terminó el material elegido, pasa solo al siguiente que alcance
  updateHp(); updateSlots();
}

let personasSala = 0;
function setRoom(r) {
  room = r;
  serverOffset = r.serverTime - Date.now();
  const ids = new Set(r.players.map((p) => p.id));
  if (r.phase === 'lobby') {
    // entró o salió alguien de la sala (los bots no cuentan)
    const personas = r.players.filter((p) => !p.bot).length;
    if (personasSala && personas > personasSala) sfx.entraJugador(); else if (personas < personasSala) sfx.saleJugador();
    personasSala = personas;
  }
  for (const id of [...others.keys()]) if (!ids.has(id)) removeOther(id);
  const yo = r.players.find((p) => p.id === myId);
  for (const p of r.players) {
    if (p.id === myId) { me.kills = p.kills; me.color = p.color; me.name = p.name; me.sk = p.sk; colorDelJugador(p.color); continue; }
    let o = others.get(p.id);
    if (o && JSON.stringify(o.info?.sk) !== JSON.stringify(p.sk)) vestirPersonaje(o.mesh, p.sk, p.color); // cambió de skins en la sala
    if (!o) {
      const mesh = createCharacter(p.color, p.sk);
      const tag = createNameTag(p.name, p.color);
      mesh.add(tag);
      mesh.visible = false;
      scene.add(mesh);
      o = { mesh, tag, pista: crearPista(), state: p.state, prev: new THREE.Vector3(), speed: 0, seen: false };
      others.set(p.id, o);
    }
    o.info = p;
    o.state = p.state;
    o.caido = !!p.caido;
    o.aliado = mismoEquipo(r.modo, yo, p);
  }
}
function removeOther(id) {
  const o = others.get(id);
  if (!o) return;
  eliminaciones.cortar(o.mesh);
  scene.remove(o.mesh);
  others.delete(id);
}
function markJumped(id) {
  const o = others.get(id);
  if (!o || !bus) return;
  o.state = 'falling';
  o.pista.reiniciar();
  o.mesh.position.copy(bus.position).y -= 3;
  o.seen = true;
}

// isla: la isla chica de la partida (room.mapa.isla, ver zonaJuego.js) o null para la isla entera.
const claveIsla = (isla) => (isla ? `${isla.x},${isla.z},${isla.r}` : 'entera');
function ensureWorld(fresh = false, isla = null) {
  if (world && !fresh && world.clave === claveIsla(isla)) return; // la isla entera es la misma en todas las salas
  if (world) {
    // Partida nueva en la misma sala: rehacer el mundo para resetear árboles, cofres y construcciones.
    const keep = new Set([sun, sun.target, bus, me.mesh, ...[...others.values()].map((o) => o.mesh)]);
    for (const obj of [...scene.children]) if (!keep.has(obj) && !obj.isLight && !obj.userData.keep) scene.remove(obj);
    world.liberar();
    for (const it of items.values()) scene.remove(it.mesh);
    items.clear();
  }
  world = new World(room.seed, room.islandSize, isla);
  world.clave = claveIsla(isla);
  world.build(scene);
  calidad.prepararMundo(world);
  { const t0 = performance.now(); acelerarRayos(world.solidMeshes); window.__bvhMs = performance.now() - t0; } // rayos.js
  mapa.preparar(world);
  if (!bus) { bus = createBus(); bus.visible = false; scene.add(bus); }
}

function addItem(it) {
  if (items.has(it.id)) return;
  const mesh = createItemMesh(it, itemColor(it));
  mesh.position.set(it.x, it.y, it.z);
  mesh.userData.keep = false;
  scene.add(mesh);
  items.set(it.id, { it, mesh });
}
function removeItem(id) {
  const e = items.get(id);
  if (!e) return;
  if (me.mesh && e.mesh.position.distanceTo(me.pos) < 5) fx.recoger(e.mesh.position, itemColor(e.it), e.it.kind === 'weapon' ? e.it.rarity : 0); // lo juntó alguien acá cerca
  scene.remove(e.mesh);
  items.delete(id);
}

// ---------- Modo de la sala: solos, dúos o escuadrones ----------
const modoBotones = MODOS.map((m) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.modo = m.id; b.textContent = m.nombre; b.title = m.ayuda; return b; });
$('modoSala').append(...modoBotones);
// lo mismo en el menú: con qué modo se crea la sala con amigos
const modosMenu = modoBotones.map((m) => m.cloneNode(true));
$('jModos').append(...modosMenu);
const marcarModoMenu = () => { for (const b of modosMenu) { const si = b.dataset.modo === modoDe(opcion('modoEquipos')).id; b.classList.toggle('elegido', si); b.setAttribute('aria-pressed', si); } };
for (const b of modosMenu) b.onclick = () => fijarOpcion('modoEquipos', b.dataset.modo);
marcarModoMenu();
alCambiar((tipo, id) => { if (tipo === 'opcion' && (!id || id === 'modoEquipos')) marcarModoMenu(); });
$('modoSala').onclick = (e) => {
  const modo = e.target.dataset?.modo;
  if (!modo || room?.hostId !== myId || modo === room.modo) return;
  fijarOpcion('modoEquipos', modo); // queda para la próxima sala
  sendMsg({ t: 'modo', modo });
};
ui.playerList.addEventListener('click', (e) => { const b = e.target.closest('button[data-eq]'); if (b) sendMsg({ t: 'equipo', eq: Number(b.dataset.eq) }); });
const soloUnEquipo = (personas) => modoDe(room.modo).tam > 1 && new Set(personas.map((p) => p.eq)).size === 1;
function mostrarModo(host, personas, nBots) {
  const modo = modoDe(room.modo);
  for (const b of modoBotones) { const si = b.dataset.modo === modo.id; b.classList.toggle('elegido', si); b.setAttribute('aria-pressed', si); b.disabled = !host; }
  $('modoResumen').textContent = personas.length > 1 && !nBots && soloUnEquipo(personas) ? 'Están todos en el mismo equipo: para competir, alguien tiene que pasarse a otro.'
    : modo.tam > 1 ? `${modo.ayuda.slice(0, -1)}: si te derriban, te pueden levantar.` : modo.ayuda;
}
// Las personas agrupadas por equipo, con el botón para pasarse a otro.
function listaEquipos(personas, fila) {
  const { tam } = modoDe(room.modo), mio = personas.find((p) => p.id === myId)?.eq;
  const eqs = [...new Set(personas.map((p) => p.eq))].sort((a, b) => a - b);
  let nuevo = 1;
  while (eqs.includes(nuevo)) nuevo++;
  return eqs.map((eq, i) => {
    const g = personas.filter((p) => p.eq === eq);
    return `<li class="equipo${eq === mio ? ' mio' : ''}"><span>${eq === mio ? 'Tu equipo' : `Equipo ${i + 1}`}</span><small>${g.length} de ${tam}</small>${eq !== mio && g.length < tam ? `<button type="button" data-eq="${eq}">Pasarme</button>` : ''}</li>${g.map(fila).join('')}`;
  }).join('') + (personas.filter((p) => p.eq === mio).length > 1 ? `<li class="equipo nuevo"><button type="button" data-eq="${nuevo}">Armar otro equipo</button></li>` : '');
}

// ---------- Pantallas ----------
function showLobby() {
  if (!ui.menu.classList.contains('sobre-sala')) ui.menu.classList.add('hidden'); // salvo si está cambiando de skins
  ui.hud.classList.add('hidden');
  ui.lobby.classList.remove('hidden');
  me.state = 'lobby';
  eliminaciones.reiniciar(); mirarDespues = null; ganadores.clear();
  hud.reiniciar();
  // la isla de la próxima partida se rearma acá, mirando los resultados, y no cuando ya está saliendo el bus
  if (world?.usado) { const w = world; setTimeout(() => { if (world === w && room?.phase === 'lobby') ensureWorld(true); }, 700); }
  if (me.mesh) me.mesh.visible = false;
  for (const o of others.values()) o.mesh.visible = false;
  if (bus) bus.visible = false;
  fx.reiniciar();
  sonido.reiniciar();
  mapa.cerrar();
  document.exitPointerLock?.();
  ui.roomCode.textContent = room.code;
  const personas = room.players.filter((p) => !p.bot);
  const bots = room.bots || { total: 0, dif: 'normal' };
  const nBots = cuantosBots(bots.total, personas.length);
  const dif = BOT_DIFICULTADES[bots.dif] || 'Normal';
  const enEquipos = modoDe(room.modo).tam > 1;
  const filaSala = (p) =>
    `<li${p.id === myId ? ' class="yo"' : ''}><span class="dot" style="background:${p.color}">${escapeHtml([...(p.name || '?')][0].toUpperCase())}</span><span class="pl-nombre">${escapeHtml(p.name)}</span>${p.id === room.hostId ? '<span class="pl-tag host">Anfitrión</span>' : ''}${p.id === myId ? '<span class="pl-tag">Vos</span>' : ''}</li>`;
  ui.playerList.innerHTML = (enEquipos ? listaEquipos(personas, filaSala) : personas.map(filaSala).join('')) +
    (nBots ? `<li class="bot"><span class="dot" style="background:#2f9e44">B</span><span class="pl-nombre">+ ${nBots} ${nBots === 1 ? 'bot' : 'bots'}</span><span class="pl-tag">${dif}</span></li>` : '') +
    // lugares libres a la vista, para que se note que falta gente
    (personas.length < 4 && !nBots && !enEquipos ? '<li class="libre"><span class="dot"></span><span class="pl-nombre">Lugar libre</span></li>'.repeat(4 - personas.length) : '');
  $('salaMas').classList.toggle('hidden', personas.length <= 5 || enEquipos);
  $('salaMas').textContent = `y ${personas.length - 5} más`;
  $('salaCuenta').textContent = `${personas.length} ${personas.length === 1 ? 'persona' : 'personas'}${nBots ? ` + ${nBots} ${nBots === 1 ? 'bot' : 'bots'}` : ''}`;
  // el mapa se agranda o se achica según cuántos juegan (zonaJuego.js)
  const tam = tamanoMapa(personas.length + nBots);
  ui.salaMapa.textContent = tam.nombre;
  ui.salaMapa.dataset.tam = tam.id;
  ui.salaMapa.title = (tam.r ? `Zona de juego de ${tam.r * 2} m de ancho. ` : 'Se juega toda la isla. ') +
    'El mapa depende de cuántos juegan (personas + bots): con menos jugadores la zona es más chica, hay menos loot y la tormenta se cierra antes.';
  // los de la sala, en 3D en el fondo (la vitrina del menú se muda acá)
  salaEnVitrina(personas.map((p) => ({ id: p.id, nombre: p.name, color: p.color, sk: p.sk, yo: p.id === myId, host: p.id === room.hostId })));
  const host = room.hostId === myId;
  ui.btnStart.classList.toggle('hidden', !host);
  ui.btnStart.disabled = false; ui.waitHost.textContent = 'Esperando a que el anfitrión empiece…'; // (ver 'armando')
  ui.waitHost.classList.toggle('hidden', host);
  mostrarModo(host, personas, nBots);
  ui.btnStart.textContent = nBots ? `Empezar con ${nBots} ${nBots === 1 ? 'bot' : 'bots'}` : personas.length > 1 ? (soloUnEquipo(personas) ? 'Explorar la isla juntos' : 'Empezar partida') : 'Explorar la isla solo';
  // el anfitrión elige los bots; los demás ven lo que eligió
  ui.botsElegir.classList.toggle('hidden', !host);
  // un servidor chico (SF_BOTS_MAX, por ejemplo Render gratis) no deja elegir más bots de los que aguanta
  for (const o of ui.botsTotal.options) o.disabled = room.botsMax != null && Number(o.value) > room.botsMax;
  ui.botsTotal.value = String(bots.total);
  ui.botsDif.value = bots.dif;
  ui.botsResumen.textContent = !bots.total ? (host ? 'Sin bots: solo juegan las personas de la sala.' : 'Sin bots.')
    : `Los bots completan la sala hasta ${bots.total} jugadores (${dif}).${nBots ? '' : ' Ya están todos: no entra ninguno.'}`;
}

function setupMatch(snap) {
  ui.lobby.classList.add('hidden');
  ui.menu.classList.add('hidden');
  ui.menu.classList.remove('sobre-sala');
  ui.hud.classList.remove('hidden');
  hud.reiniciar();
  cons.reiniciar();
  golpes.reiniciar();
  eliminaciones.reiniciar(); mirarDespues = null; ganadores.clear();
  Object.assign(me, {
    hp: 100, shield: 0, kills: 0, state: 'bus', spectate: null, sel: -1, build: null, ...estadoCaida(), ...estadoPie(),
    reloading: 0, reloadSlot: -1, use: null, slots: Array(SLOTS).fill(null), mats: { madera: 0, piedra: 0, metal: 0 }, ammo: {},
  });
  nTiro = 0; tirosEnViaje.length = 0;
  punteria.reiniciar(); proyectiles.reiniciar(); granadas.reiniciar(); trampas3d.reiniciar(); planeo = null;
  me.vel.set(0, 0, 0);
  me.yaw = Math.atan2(-(room.bus.to[0] - room.bus.from[0]), -(room.bus.to[2] - room.bus.from[2]));
  if (me.mesh) scene.remove(me.mesh);
  me.mesh = createCharacter(me.color || '#ffffff', me.sk);
  me.mesh.visible = false;
  scene.add(me.mesh);
  for (const o of others.values()) { o.state = 'bus'; o.mesh.visible = false; o.seen = false; o.ausente = false; o.pista.reiniciar(); o.estado = null; }
  if (snap) {
    for (const it of snap.items) addItem(it);
    aplicarSnap(snap);
  }
  world.usado = true;
  autos.iniciar(snap?.autos);
  suministros.reiniciar(snap?.suministros);
  puestos.reiniciar(snap?.puestos);
  mapa.reiniciar(snap?.marcas);
  equipo.reiniciar();
  bus.visible = true;
  fx.reiniciar();
  sonido.reiniciar();
  updateHp(); updateSlots();
  showCenter('');
  pausa.reiniciar();
  if (locked) pausa.jugando(); else pausa.mostrar(true);
}
// Lo que ya pasó en la partida: cofres abiertos, árboles, rocas y piezas rotas, construcciones.
function aplicarSnap(snap) {
  for (const i of snap.chests) world.openChest(i);
  for (const i of snap.trees) world.destroyResource('tree', i);
  for (const i of snap.rocks) world.destroyResource('rock', i);
  for (const s of snap.structs) { world.addStruct(s); trampas3d.colgar(s); cons.alAgregar(s); if (s.dano) golpes.vidaStruct(world.structs.get(s.key), s.dano, false); }
  for (const id of snap.piezas || []) world.romperPieza(id);
  for (const [id, hp] of snap.pzHp || []) golpes.vidaPieza(id, hp, false);
  for (const [i, y] of snap.cofresMovidos || []) world.moveChest(i, y);
  for (const [id, a] of snap.puertas || []) world.puertas.poner(id, a);
  world.puertas3d.asentar();
}

function showCenter(titulo, sub = '') { hud.decir(titulo, sub); }
function updateHp() { hud.vida(); }

function heldItem() { return me.sel >= 0 ? me.slots[me.sel] : null; }


function updateSlots() {
  hud.inventario();
  cons.hud(); // barra de piezas arriba del inventario y ayuda de construcción
  // Lo que tiene en la mano
  if (me.mesh) {
    const it = heldItem();
    if (me.build || cons.editando) setHeld(me.mesh, 'plano');
    else if (!it) setHeld(me.mesh, 'pico');
    else if (it.kind === 'weapon') setHeld(me.mesh, it.w, RARITIES[it.rarity].color);
    else setHeld(me.mesh, it.c, CONSUMABLES[it.c].color);
  }
}

// Mensaje corto para el jugador: algo que no se puede hacer, o un cambio que conviene saber
function feed(text, color) { if (color === '#ff6b6b' || color === '#ff9f1c') sfx.error(); hud.aviso(text, color); }

function nameOf(id) {
  if (id === myId) return me.name || 'Vos';
  return others.get(id)?.info?.name || '???';
}

// ---------- Derribado ----------
// Sin vida pero con un compañero en pie: queda en el piso, arrastrándose, hasta que lo levanten o se le termine la vida.
function onDerribo(m) {
  equipo.mensaje(m);
  hud.derribo(m, myId);
  const o = m.id === myId ? me : others.get(m.id);
  if (m.id === myId) { me.hp = DERRIBADO.vida; me.shield = 0; me.caido = false; alPiso(); updateHp(); sfx.hurt(); }
  else if (m.by === myId) { hud.golpe('baja'); sfx.elim(hud.eliminaste(m, 'Derribaste a')); }
  else if (o?.aliado) { sfx.error(); hud.aviso(`Derribaron a ${nameOf(m.id)}: levantalo`, '#ff8a7d'); }
}
/** Corta todo lo que se estaba haciendo. */
function alPiso() {
  me.caido = true;
  cons.cancelar(); cancelarCofre(); equipo.cortar();
  if (me.desliz) terminarDeslizar(me);
  if (me.reloadSlot >= 0) stopWeaponAction(me.mesh);
  Object.assign(me, { use: null, build: null, reloading: 0, reloadSlot: -1, dance: false, agachado: false, trepa: null, aiming: false, tSalto: 0 });
  mouseDown = false; mouseClicked = false; rmbDown = false; tira = null;
  punteria.olvidarClic();
  if (ruleta.abierta) ruleta.cerrar();
  bApretada = 0;
  updateSlots();
}

function onDeath(m) {
  mapa.quitar(m.id); // la marca de un eliminado se va
  {
    // el eliminado cae para donde iba el golpe y se lo lleva el dron, desarmado en luz de su color
    const o = others.get(m.id), yo = m.id === myId, mesh = yo ? me.mesh : o?.vis ? o.mesh : null;
    if (mesh && mesh.position.distanceTo(camera.position) < 150) {
      const pos = mesh.position, quien = m.by && m.by !== m.id ? (m.by === myId ? me.pos : others.get(m.by)?.mesh.position) : null;
      const dx = quien ? pos.x - quien.x : 0, dz = quien ? pos.z - quien.z : 0;
      if (!mesh.visible && yo) pos.copy(me.pos);
      mesh.rotation.set(0, mesh.rotation.y, 0); // si iba en un auto
      if (eliminaciones.empezar(mesh, { dx, dz, color: yo ? me.color : o.info?.color, cartel: o?.tag })) sfx.dron(pos);
      else fx.eliminado(pos, yo ? me.color : o.info?.color);
      if (!yo) sfx.elimLejos(pos);
    }
  }
  for (const p of m.players) {
    if (p.id === myId) me.kills = p.kills;
    const o = others.get(p.id);
    if (o) o.info = p;
  }
  equipo.sacar(m.id); equipo.vuelve(m.id, m.vuelve);
  hud.anotar(m, myId);
  if (m.by === myId && m.id !== myId) { hud.golpe('baja'); sfx.elim(hud.eliminaste(m)); }
  if (m.id === myId) {
    me.state = 'dead'; me.hp = 0; me.shield = 0; updateHp();
    cons.cancelar(); me.auto = null; me.use = null;
    if (!eliminaciones.activa(me.mesh)) me.mesh.visible = false;
    showCenter('');
    hud.eliminado(m, myId, equipo.hayEquipos());
    sfx.derrota();
    me.spectate = null; mirarDespues = { t: 1.9, id: m.by };
  } else {
    const o = others.get(m.id);
    if (o) o.state = 'dead'; // el cuerpo lo esconde updateOthers, y lo sigue mostrando eliminacion.js mientras cae
    if (me.spectate === m.id) { me.pos.copy(o.mesh.position); me.spectate = null; mirarDespues = { t: 1.9, id: m.by }; }
  }
}

// Un eliminado que vuelve: cae del cielo cerca de un compañero en pie (servidor/equipos.js).
function onReaparece(m) {
  for (const p of m.players) { const o = others.get(p.id); if (o) o.info = p; }
  equipo.vuelve(m.id, 0);
  const pos = v3arr(m.p);
  if (m.id !== myId) {
    const o = others.get(m.id);
    if (!o) return;
    eliminaciones.cortar(o.mesh);
    Object.assign(o, { state: 'falling', caido: false, estado: null, seen: true });
    o.pista.reiniciar();
    o.mesh.position.copy(pos);
    if (o.aliado) { hud.aviso(`${nameOf(m.id)} vuelve a la partida`, '#7cf27c'); sfx.heal(); }
    return;
  }
  eliminaciones.cortar(me.mesh);
  mirarDespues = null;
  Object.assign(me, {
    state: 'falling', spectate: null, sel: -1, build: null, ...estadoCaida(), ...estadoPie(), reloading: 0, reloadSlot: -1, use: null, desliz: null, trepa: null, caido: false, dance: false, hp: 100, shield: 0,
  });
  tirosEnViaje.length = 0; mouseDown = false; rmbDown = false; tira = null; planeo = null;
  punteria.reiniciar();
  me.pos.copy(pos); me.vel.set(0, -10, 0); me.minVy = 0;
  const s = room.storm && stormAt(now()); // mirando a la zona, un poco para abajo
  if (s && Math.hypot(s.x - pos.x, s.z - pos.z) > 5) me.yaw = Math.atan2(-(s.x - pos.x), -(s.z - pos.z));
  me.pitch = -0.5;
  me.mesh.visible = true;
  me.mesh.position.copy(pos);
  hud.volver();
  updateHp(); updateSlots();
  hud.aviso('¡Volviste a la partida!', '#7cf27c'); sfx.glider();
}

function onMatchEnd(m) {
  for (const p of m.players) { const o = others.get(p.id); if (o) o.info = p; }
  if (m.winner === myId || m.ganan?.includes(myId)) sfx.victoria();
  hud.fin(m, myId);
  ganadores = new Set(m.ganan || (m.winner ? [m.winner] : []));
  if (me.state === 'dead') { const o = [...ganadores].find((id) => others.get(id)?.vis); if (o) { mirarDespues = null; me.spectate = o; } return; }
  me.state = 'ended';
  if (me.mesh && !me.auto && ganadores.has(myId)) {
    // el que ganó festeja mirando a la cámara, que da la vuelta hasta ponerse adelante
    me.build = null; cons.cancelar(); me.use = null; me.dance = false;
    updateSlots();
    me.giroFin = Math.atan2(Math.sin(me.mesh.rotation.y + Math.PI - 0.35 - me.yaw), Math.cos(me.mesh.rotation.y + Math.PI - 0.35 - me.yaw));
  }
}

// El que ganó, ya sin controles: baja al piso si estaba en el aire y festeja.
let tPapel = 0;
function festejar(dt) {
  if (!ganadores.has(myId) || !me.mesh || me.auto) return;
  me.pos.y = Math.max(me.pos.y - dt * 14, world.groundHeight(me.pos.x, me.pos.z, me.pos.y), SWIM_Y);
  me.mesh.position.copy(me.pos);
  me.mesh.visible = true;
  if ((tPapel -= dt) <= 0) { tPapel = 0.75; fx.festejo(me.pos); }
  animateCharacter(me.mesh, 'ground', 0, dt, false, { victoria: true });
  const g = me.giroFin * Math.min(1, dt * 2.5);
  me.yaw += g; me.giroFin -= g;
  me.pitch += (-0.08 - me.pitch) * Math.min(1, dt * 2.5);
}

function startSpectating(preferId) {
  mirarDespues = null;
  const vivos = [...others.entries()].filter(([, o]) => o.info?.alive && o.state !== 'dead');
  const equipoVivo = vivos.filter(([, o]) => o.aliado); // mientras el equipo siga, se mira solo a los compañeros
  const alive = (equipoVivo.length ? equipoVivo : vivos).map(([id]) => id);
  if (!alive.length) { me.spectate = null; return; }
  if (preferId && alive.includes(preferId)) me.spectate = preferId;
  else me.spectate = alive[(alive.indexOf(me.spectate) + 1) % alive.length];
}

function addChat(html, enSala = false) {
  const d = document.createElement('div');
  d.innerHTML = html;
  if (enSala) { // en la sala de espera quedan los últimos 8, sin borrarse
    $('salaChat').append(d);
    while ($('salaChat').children.length > 8) $('salaChat').firstChild.remove();
    return;
  }
  ui.chatlog.append(d);
  while (ui.chatlog.children.length > 6) ui.chatlog.firstChild.remove();
  setTimeout(() => d.remove(), 15000);
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ---------- Entrada ----------
// Las teclas salen del registro de controles.js (el jugador las cambia en Configuración).
const PLAYING = ['bus', 'falling', 'glider', 'ground', 'auto'];
const contexto = () => (me.state === 'auto' ? 'vehiculo' : cons.contexto());
canvas.addEventListener('click', () => {
  sfx.unlock();
  if (configAbierta()) return;
  if (me.state === 'dead') { hud.cerrarEliminado(); startSpectating(); return; }
  if (!locked && PLAYING.includes(me.state)) tomarMouse();
});
// Captura el mouse. Sin aceleración si el navegador lo permite (si no, como siempre). Justo después de Esc el navegador
// no deja capturarlo por un segundo: se prueba una vez más, así el clic en "Seguir jugando" no queda en la nada.
function tomarMouse(otraVez = true) {
  const p = canvas.requestPointerLock(opcion('mouseCrudo') ? { unadjustedMovement: true } : undefined);
  p?.catch?.((e) => {
    if (e?.name === 'NotSupportedError') canvas.requestPointerLock()?.catch?.(() => {});
    else if (otraVez) setTimeout(() => { if (!locked && !mapa.abierto && !configAbierta() && PLAYING.includes(me.state)) tomarMouse(false); }, 1300);
  });
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) pausa.jugando(); else soltarEntradas();
  pausa.mostrar(!locked && PLAYING.includes(me.state) && !mapa.abierto && !configAbierta());
});
$('btnConfigMenu').addEventListener('click', () => abrirConfig());
$('btnConfigSala').addEventListener('click', () => abrirConfig());
function abrirConfigDesdeJuego() {
  document.exitPointerLock?.();
  pausa.mostrar(false);
  abrirConfig(() => {
    // al cerrar con un clic o una tecla se vuelve a capturar el mouse
    if (PLAYING.includes(me.state)) tomarMouse();
    pausa.mostrar(!locked && PLAYING.includes(me.state));
  });
}
document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  // con la ruleta de bailes abierta el mouse elige el baile y la cámara queda quieta
  if (ruleta.abierta) { ruleta.mover(e.movementX, e.movementY); return; }
  if (e.movementX || e.movementY) autos.movioMouse();
  const scoped = me.aiming && heldItem()?.kind === 'weapon' && WEAPONS[heldItem().w].scope;
  const sens = 0.0022 * opcion('sens') * (scoped ? opcion('sensMira') : me.aiming ? opcion('sensApunta') : 1);
  me.yaw -= e.movementX * sens;
  const dPitch = -e.movementY * sens * (opcion('invertirY') ? -1 : 1);
  punteria.mouse(dPitch);
  me.pitch = Math.max(-1.35, Math.min(1.2, me.pitch + dPitch));
});
document.addEventListener('mousedown', (e) => {
  if (!locked) return;
  pulsar('Mouse' + e.button, e);
});
document.addEventListener('mouseup', (e) => { liberar('Mouse' + e.button); });
document.addEventListener('wheel', (e) => {
  if (!locked || !e.deltaY) return;
  const code = e.deltaY > 0 ? 'RuedaAbajo' : 'RuedaArriba';
  pulsar(code, e);
  soltar(code);
}, { passive: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => {
  if (configAbierta()) return;
  if (document.activeElement === ui.chatInput) {
    if (e.key === 'Enter') {
      const text = ui.chatInput.value.trim();
      if (text) sendMsg({ t: 'chat', text });
      ui.chatInput.value = '';
      ui.chatInput.classList.add('hidden');
      ui.chatInput.blur();
      tomarMouse();
    } else if (e.key === 'Escape') { ui.chatInput.classList.add('hidden'); ui.chatInput.blur(); }
    return;
  }
  if (document.activeElement?.tagName === 'INPUT') return;
  // con el mapa abierto, Esc lo cierra
  if (e.code === 'Escape' && mapa.abierto) { mapa.cerrar(); return; }
  // Esc con el mouse suelto abre la configuración (con el mouse capturado, el navegador usa Esc para soltarlo)
  if (e.code === 'Escape') { if (!ui.hud.classList.contains('hidden') && !locked) abrirConfigDesdeJuego(); return; }
  if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
  if (e.repeat) return;
  pulsar(e.code, e);
});
document.addEventListener('keyup', (e) => liberar(e.code));
// En partida, cerrar la pestaña sin querer (por ejemplo Ctrl+W mientras se desliza con Ctrl) pide confirmación.
window.addEventListener('beforeunload', (e) => { if (PLAYING.includes(me.state)) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('blur', soltarEntradas);
function soltarEntradas() { soltarTodo(); if (ruleta.abierta) ruleta.cerrar(); bApretada = 0; mouseDown = false; tira = null; if (!opcion('apuntarAlternar')) { rmbDown = false; me.aiming = false; } }

// Una tecla, botón o rueda: dispara las acciones que tenga asignadas en el contexto actual.
function pulsar(code, e) {
  presionar(code);
  for (const a of accionesDe(code, contexto())) hacer(a, e);
}
function liberar(code) {
  soltar(code);
  for (const a of accionesDe(code)) {
    if (a === 'disparar' && !activa('disparar')) mouseDown = false;
    if (a === 'editar') cons.soltarEditar(); // "Confirmar la edición al soltar"
    if (a === 'apuntar' && !opcion('apuntarAlternar') && !activa('apuntar')) { rmbDown = false; me.aiming = false; }
    if (a === 'bailar' && !activa('bailar')) soltarBailar();
  }
}
const DERRIBADO_HACE = new Set(['mapa', 'marcar', 'chat']);
const LEVANTANDO_SIGUE = new Set(['mapa', 'marcar', 'chat', 'interactuar', 'adelante', 'atras', 'izquierda', 'derecha', 'correr']);
function hacer(a, e) {
  // con la ruleta de bailes abierta solo cuenta el clic (baila el elegido)
  if (ruleta.abierta && a !== 'bailar') { if (a === 'disparar') { empezarBaile(ruleta.cerrar()); bApretada = 0; } return; }
  if (me.caido && !DERRIBADO_HACE.has(a)) return;
  if (equipo.levantando && !LEVANTANDO_SIGUE.has(a)) equipo.cortar(); // cualquier otra cosa deja de levantar
  const ranura = /^ranura([1-5])$/.exec(a);
  if (ranura) { selectSlot(Number(ranura[1]) - 1); return; }
  switch (a) {
    case 'disparar': mouseDown = true; mouseClicked = true; punteria.clic(performance.now() / 1000); cons.clic(); break;
    case 'apuntar': rmbDown = opcion('apuntarAlternar') ? !rmbDown : true; me.aiming = rmbDown && canAim(); break;
    case 'saltar': onSpace(); break;
    case 'recargar': startReload(); break;
    case 'interactuar': doInteract(); break;
    case 'tirar': dropHeld(); break;
    case 'bailar': apretarBailar(); break;
    case 'deslizar':
      if (me.state !== 'ground' || !me.onGround) break;
      if (!intentarDeslizar()) agacharse(world, me, opcion('agacharAlternar') ? !me.agachado : true);
      break;
    case 'pico': selectSlot(-1); break;
    case 'ranuraSiguiente': case 'ranuraAnterior':
      if (!me.build) selectSlot(((me.sel + 1 + (a === 'ranuraSiguiente' ? 1 : -1) + SLOTS + 1) % (SLOTS + 1)) - 1);
      break;
    case 'construirPared': case 'construirPiso': case 'construirRampa': case 'construirTecho':
    case 'modoConstruccion': case 'cambiarMaterial': case 'editar': case 'girar':
      cons.accion(a); break;
    case 'bajarAuto': case 'cambiarAsiento': case 'bocina':
      autos.accion(a); break;
    case 'mapa': if (!ui.hud.classList.contains('hidden')) { mapa.alternar(); e?.preventDefault?.(); } break;
    case 'marcar': mapa.marcar(); break;
    case 'chat':
      if (ui.hud.classList.contains('hidden')) break;
      document.exitPointerLock?.();
      ui.chatInput.classList.remove('hidden');
      ui.chatInput.focus();
      e?.preventDefault?.();
      break;
    default: break;
  }
}
// ---------- Bailes: ruleta (ruletaBailes.js) y música (musica.js) ----------
// Mantener B abre la ruleta con los 6 bailes del casillero; al soltar se baila el elegido. Un toque corto repite el
// último (o el primero de la ruleta) y B mientras se baila lo corta. Moverse, saltar o tirar también lo cortan.
const ruleta = crearRuleta($('ruletaBailes'), { alElegir: () => sfx.tic(), foto: fotoSkin });
const TOQUE_BAILE = 220; // ms: más que esto con B apretada abre la ruleta
const OIDO_BAILE = 30;   // m: hasta acá se escucha la música de otro que baila
let bApretada = 0, ultimoBaile = null;
const misBailes = () => me.sk?.bailes || EQUIPO_INICIAL.bailes;
function apretarBailar() {
  if (me.state !== 'ground') return;
  if (me.dance) { me.dance = false; bApretada = 0; return; }
  bApretada = performance.now();
}
function soltarBailar() {
  if (ruleta.abierta) empezarBaile(ruleta.cerrar());
  else if (bApretada) empezarBaile(misBailes().includes(ultimoBaile) ? ultimoBaile : misBailes().find(Boolean));
  bApretada = 0;
}
function empezarBaile(id) {
  if (!id || me.state !== 'ground' || me.desliz) return;
  me.dance = id; me.danceDesde = performance.now(); ultimoBaile = id;
}
// por cuadro: abre la ruleta si B sigue apretada, la cierra si ya no se puede bailar y elige qué música suena
function actualizarBailes() {
  if (bApretada && !ruleta.abierta && performance.now() - bApretada > TOQUE_BAILE && me.state === 'ground') ruleta.abrir(misBailes());
  if (ruleta.abierta && me.state !== 'ground') { ruleta.cerrar(); bApretada = 0; }
  let id = null, clave = null, vol = 1;
  if (room && room.phase !== 'lobby') {
    if (me.dance && me.state === 'ground') { id = me.dance; clave = `juego:yo:${me.danceDesde}`; }
    else {
      // el que baila más cerca (también mirando a otro después de morir)
      const desde = me.state === 'dead' || me.state === 'bus' ? camera.position : me.pos;
      let cerca = OIDO_BAILE;
      for (const [oid, o] of others) {
        if (!o.dance || !o.vis) continue;
        const d = o.mesh.position.distanceTo(desde);
        if (d < cerca) { cerca = d; id = o.dance; clave = `juego:${oid}:${o.danceDesde}`; }
      }
      vol = Math.min(1, 1.25 * (1 - cerca / OIDO_BAILE));
    }
  }
  if (id) musica.tocar(id, { clave, vol }); else musica.parar('juego:');
}

// Música de fondo (musicaFondo.js): el menú y la sala, el vuelo en el bus y, si la partida arrancó con 5 o más, los
// últimos 3 en pie. El resto de la partida va sin música, para oír los pasos.
let vivosAhora = 99;
const musicaFondo = crearMusicaFondo({
  callada: () => !!musica.sonando,
  momento() {
    if (!room) return 'menu';
    if (room.phase === 'lobby') return 'sala';
    if (me.state === 'bus' && room.phase !== 'ended') return 'bus';
    return room.phase === 'playing' && room.players.length >= 5 && vivosAhora <= 3 && me.state !== 'dead' ? 'final' : null;
  },
});

// Solo se apunta con un arma en la mano (con el pico, objetos o construyendo, el clic derecho no hace zoom).
function canAim() {
  const it = heldItem();
  return me.state === 'ground' && !me.caido && !me.build && !cons.editando && it?.kind === 'weapon';
}

function selectSlot(i) {
  if (i === me.sel && !me.build && !cons.editando) return;
  if (me.sel !== i) sendMsg({ t: 'sel', slot: i }); // el servidor corta la recarga y el consumible
  me.sel = i;
  cons.salir(); // confirma la edición si había una y sale del modo construcción
  if (opcion('apuntarAlternar')) rmbDown = false;
  if (me.use) cancelUse();
  if (me.reloadSlot >= 0 && me.reloadSlot !== i) { me.reloading = 0; me.reloadSlot = -1; stopWeaponAction(me.mesh); }
  const it = heldItem(), arma = it?.kind === 'weapon' ? it.w : null;
  punteria.sacar(arma, performance.now() / 1000);
  updateSlots();
  // Recarga automática al sacar un arma vacía.
  if (arma && it.mag === 0) startReload();
}
// Para pruebas: entrar a construir una pieza (o salir con null).
function setBuild(type) {
  if (!type) cons.salir();
  else cons.accion({ pared: 'construirPared', piso: 'construirPiso', rampa: 'construirRampa', techo: 'construirTecho' }[type]);
}

function onSpace() {
  const altura = alturaSuelo();
  if (me.state === 'bus' && room?.bus && now() > room.bus.start) jumpFromBus();
  else if (me.state === 'falling' && altura > PARACAIDAS.MIN) openGlider();
  else if (me.state === 'glider' && puedeCerrar(me, altura)) { cerrarParacaidas(me); sfx.paracaidasCierra(); }
  else if (me.state === 'ground') {
    // el salto lo hace movimiento.js: si todavía no tocó el piso, se acuerda un momento
    me.tSalto = MOV.BUFFER;
  }
}
function jumpFromBus() {
  me.state = 'falling';
  me.pos.copy(bus.position).y -= 3;
  me.vel.set(0, -10, 0);
  me.mesh.visible = true;
  sendMsg({ t: 'jump' });
}
function openGlider() {
  abrirParacaidas(me);
  sfx.glider();
}
function startReload() {
  const it = heldItem();
  if (!it || it.kind !== 'weapon' || me.reloading > 0 || me.state !== 'ground' || me.caido || equipo.levantando) return;
  const def = WEAPONS[it.w];
  if (it.mag >= def.mag) return;
  if (!(me.ammo[def.ammo] > 0)) { if (it.mag === 0) sfx.vacio(); return; }
  // de a un cartucho: dura según cuántos entran, y tirar la corta
  me.reloading = weaponReload(it, Math.min(def.mag - it.mag, me.ammo[def.ammo]));
  me.reloadSlot = me.sel;
  weaponAction(me.mesh, 'reload', me.reloading);
  sendMsg({ t: 'reload', slot: me.sel });
  updateSlots();
}
function dropHeld() {
  if (me.sel < 0 || !heldItem() || me.state !== 'ground') return;
  sfx.tirar();
  sendMsg({ t: 'drop', slot: me.sel });
}

// ---------- Interacción (agarrar / abrir) ----------
// Lo que está del otro lado de una pared no se ofrece (el servidor tampoco lo da). La cuenta se guarda un ratito:
// findInteract corre en cada cuadro y alrededor puede haber varias armas tiradas.
const alcances = new Map(); // clave -> { v, hasta }
function llego(clave, at) {
  const t = performance.now(), a = alcances.get(clave);
  if (a && t < a.hasta) return a.v;
  if (alcances.size > 60) alcances.clear();
  const v = alAlcance(world, me.pos, at);
  alcances.set(clave, { v, hasta: t + 120 });
  return v;
}
function findInteract() {
  if (me.state !== 'ground') return null;
  if (me.caido) return puertaCerca(); // derribado solo puede abrir y cerrar puertas
  const aliado = equipo.cercano(); // levantar a un compañero va antes que cualquier otra cosa
  if (aliado) return { kind: 'levantar', id: aliado.id };
  let best = null, bd = PICKUP_RANGE;
  const camDir = camera.getWorldDirection(new THREE.Vector3());
  for (const [id, e] of items) {
    if (seRecogeSolo(e.it)) continue; // munición y materiales se agarran solos al pasar (servidor)
    const d = Math.hypot(e.it.x - me.pos.x, e.it.z - me.pos.z);
    if (d > PICKUP_RANGE || Math.abs(e.it.y - me.pos.y) > 2.5) continue;
    // Preferir lo que se está mirando.
    const to = new THREE.Vector3(e.it.x - camera.position.x, e.it.y + 0.4 - camera.position.y, e.it.z - camera.position.z).normalize();
    const score = d - to.dot(camDir) * 1.5;
    if (score < bd && llego(id, e.it)) { bd = score; best = { kind: 'item', id, it: e.it }; }
  }
  world.chestSpots.forEach((c, idx) => {
    if (world.chestMeshes[idx].userData.open || cofrePedido(idx)) return;
    const d = Math.hypot(c.x - me.pos.x, c.z - me.pos.z);
    if (d < PICKUP_RANGE && Math.abs(c.y - me.pos.y) < 2.5 && d - 1 < bd && llego(`c${idx}`, c)) { bd = d - 1; best = { kind: 'chest', idx }; }
  });
  const caja = suministros.cercano();
  if (caja && !cofrePedido(`s${caja.id}`) && caja.d - 1 < bd) { bd = caja.d - 1; best = { kind: 'suministro', id: caja.id }; }
  const puesto = puestos.cercano();
  if (puesto && !cofrePedido(`p${puesto.id}`) && puesto.d - 0.6 < bd) { bd = puesto.d - 0.6; best = { kind: 'puesto', ...puesto, ...tratoPuesto(puesto) }; }
  const puerta = puertaCerca();
  if (puerta && puerta.v < bd) { bd = puerta.v; best = puerta; }
  // autos: lo que está al lado gana (un arma tirada al lado del auto se agarra primero)
  const auto = autos.cercano();
  if (auto && (!best || auto.d < bd)) best = { kind: 'auto', i: auto.i, maneja: auto.maneja };
  return best;
}
function doInteract() {
  if (!interact) return;
  if (interact.kind === 'puerta') { usarPuerta(interact.d); return; }
  if (me.caido) return;
  if (interact.kind === 'levantar') { if (me.use) cancelUse(); if (me.reloadSlot >= 0) { me.reloading = 0; me.reloadSlot = -1; stopWeaponAction(me.mesh); } mouseDown = false; equipo.empezar(interact.id); return; }
  if (interact.kind === 'item') sendMsg({ t: 'pickup', id: interact.id, slot: me.sel });
  else if (interact.kind === 'auto') autos.subir(interact.i);
  else if (interact.kind === 'puesto') { if (interact.puede) empezarPuesto(interact); else sfx.noEncaja(); }
  else empezarCofre(interact);
}

// Puertas: un toque de la tecla de interactuar las abre o las cierra. Corriendo contra una cerrada se abre sola.
// Se mueve en el momento y el servidor avisa a los demás; si no la acepta, manda cómo quedó de verdad.
const _aPuerta = new THREE.Vector3();
function puertaCerca() {
  let mejor = null;
  camera.getWorldDirection(_dirPuerta);
  world.puertas.cerca(me.pos.x, me.pos.z, PUERTA.ALCANCE + 0.5, (d) => {
    if (!alcanza(d, me.pos)) return;
    // la que se está mirando: el centro del vano o la hoja, lo que quede más de frente
    let cos = -1;
    for (const a of d.a ? [0, d.a] : [0]) { const c = centroDe(d, a); cos = Math.max(cos, _aPuerta.set(c.x - camera.position.x, c.y - camera.position.y, c.z - camera.position.z).normalize().dot(_dirPuerta)); }
    if (cos < 0.55) return;
    const v = distanciaVano(d, me.pos.x, me.pos.z) - cos * 0.6 + 0.3;
    if (!mejor || v < mejor.v) mejor = { kind: 'puerta', d, v };
  });
  return mejor;
}
const _dirPuerta = new THREE.Vector3();
let tPuerta = 0;
function usarPuerta(d, corriendo = false) {
  const t = performance.now();
  if (t < tPuerta) return;
  tPuerta = t + 220;
  const a = d.a ? 0 : aperturaPara(d, me.pos.x, me.pos.z);
  world.puertas.poner(d.id, a);
  sfx.puertaCasa(!!a, corriendo, materialPuerta(d));
  sendMsg({ t: 'puerta', id: d.id, a, c: corriendo ? 1 : 0 });
}
const materialPuerta = (d) => (d.key !== undefined ? d.mat : d.mat.includes('metal') || d.mat.includes('chapa') ? 'metal' : 'madera');
function puertaMovida(m) {
  const d = world.puertas.poner(m.id, m.a);
  if (d && m.por !== myId) sfx.puertaCasa(!!m.a, !!m.c, materialPuerta(d), v3(centroDe(d, 0)));
}
function embestirPuertas() {
  const v = Math.hypot(me.vel.x, me.vel.z);
  if (!me.sprint || !me.onGround) return;
  world.puertas.cerca(me.pos.x, me.pos.z, 1.6, (d) => {
    if (d.a || distanciaVano(d, me.pos.x, me.pos.z) > PUERTA.EMBESTIR || !alcanza(d, me.pos)) return;
    // de frente y queriendo pasar (al chocar la velocidad cae: manda hacia dónde se aprieta)
    const c = centroDe(d, 0), dx = c.x - me.pos.x, dz = c.z - me.pos.z, l = Math.hypot(dx, dz) || 1;
    const fx = v > 1 ? me.vel.x / v : -Math.sin(me.yaw), fz = v > 1 ? me.vel.z / v : -Math.cos(me.yaw);
    if ((dx * fx + dz * fz) / l > 0.7) usarPuerta(d, true);
  });
}

// Cofres: se abren manteniendo la tecla de interactuar CHEST_HOLD segundos, con una barra que se llena.
// Soltar la tecla, alejarse, dejar de estar en el piso o que otro lo abra primero lo cancela.
// Los suministros (suministros3d.js) se abren igual, pero tardan más.
let abriendo = null;   // { idx | sum | puesto, dura, desde, t }: t = segundos mantenidos (con el reloj real: con pocos FPS tarda lo mismo)
let pedido = null;     // { idx, hasta }: ya se mandó abrir y se espera el chestOpen (no se vuelve a ofrecer)
const cofrePedido = (idx) => pedido && pedido.idx === idx && performance.now() < pedido.hasta;
function empezarCofre({ idx, id }) {
  const dura = id ? SUMINISTRO.abrir : CHEST_HOLD;
  abriendo = { idx, sum: id, dura, desde: performance.now(), t: 0 };
  sfx.cofreForcejeo(dura);
  sendMsg(id ? { t: 'sumStart', id } : { t: 'chestStart', idx });
}
// Puestos (puestos3d.js): qué se puede hacer en este con lo que tengo. arma: lo que me llevo; puede: alcanzan los materiales.
function tratoPuesto({ tipo, oferta }) {
  if (tipo === 'canjeadora') {
    const precio = PRECIO_CANJE[oferta.rarity], lugar = me.slots.includes(null) || me.sel >= 0;
    return { arma: armaDe(oferta), precio, puede: lugar && totalMats(me.mats) >= precio, sinLugar: !lugar };
  }
  const it = me.sel >= 0 ? me.slots[me.sel] : null, m = mejoraDe(it);
  return m ? { arma: { ...it, rarity: m.rarity }, precio: m.precio, puede: totalMats(me.mats) >= m.precio } : { arma: null, puede: false, tope: it?.kind === 'weapon' };
}
function empezarPuesto({ id, tipo }) {
  const dura = PUESTO.segundos[tipo];
  if (me.use) cancelUse();
  mouseDown = false;
  abriendo = { puesto: { id, tipo, slot: me.sel }, dura, desde: performance.now(), t: 0 };
  sfx.cofreForcejeo(dura);
  sendMsg({ t: 'puestoStart', id, slot: me.sel });
}
function mejoreArma(arma) {
  sfx.premio(Math.min(4, arma.rarity)); sfx.cofreSuelta();
  hud.aviso(`${WEAPONS[arma.w].name}: ahora es ${RARITIES[arma.rarity].name.toLowerCase()}`, RARITIES[arma.rarity].color);
}
function cancelarCofre() {
  if (!abriendo) return;
  abriendo = null;
  sfx.cofreSuelta();
  sendMsg({ t: 'chestCancel' });
}
function sigueCerca() {
  if (abriendo.sum) return suministros.cercano()?.id === abriendo.sum;
  if (abriendo.puesto) return puestos.cercano()?.id === abriendo.puesto.id && me.sel === abriendo.puesto.slot;
  const c = world.chestSpots[abriendo.idx];
  return c && Math.hypot(c.x - me.pos.x, c.z - me.pos.z) < PICKUP_RANGE && Math.abs(c.y - me.pos.y) < 2.5 && !world.chestMeshes[abriendo.idx].userData.open && llego(`c${abriendo.idx}`, c);
}
function updateCofre() {
  if (!abriendo) return;
  if (!activa('interactuar') || me.state !== 'ground' || !sigueCerca()) { cancelarCofre(); return; }
  abriendo.t = (performance.now() - abriendo.desde) / 1000;
  if (abriendo.t >= abriendo.dura) {
    const { sum, idx, puesto } = abriendo;
    sendMsg(puesto ? { t: 'puesto', id: puesto.id, slot: puesto.slot } : sum ? { t: 'sum', id: sum } : { t: 'chest', idx });
    pedido = { idx: puesto ? `p${puesto.id}` : sum ? `s${sum}` : idx, hasta: performance.now() + 1500 };
    abriendo = null;
  }
}
function updatePrompt() {
  const tecla = teclaDe('interactuar');
  if (equipo.levantando) { hud.interaccion({ tecla, icono: 'vida', color: '#ffe14d', titulo: `Levantando a ${nameOf(equipo.levantando)}…`, carga: equipo.avance(equipo.levantando) }); return; }
  if (abriendo?.puesto) { const canje = abriendo.puesto.tipo === 'canjeadora'; hud.interaccion({ tecla, icono: canje ? 'canje' : 'mejora', color: canje ? '#ffd23f' : '#ff9d3c', titulo: canje ? 'Canjeando…' : 'Mejorando el arma…', carga: abriendo.t / abriendo.dura }); return; }
  if (abriendo) { hud.interaccion({ tecla, icono: 'cofre', color: '#ffd23f', titulo: abriendo.sum ? 'Abriendo suministro…' : 'Abriendo cofre…', carga: abriendo.t / abriendo.dura }); return; }
  interact = findInteract();
  if (!interact) hud.interaccion(null);
  else if (interact.kind === 'levantar') hud.interaccion({ tecla, icono: 'vida', color: '#ff5a4a', sub: 'Compañero derribado', titulo: `Mantené para levantar a ${nameOf(interact.id)}` });
  else if (interact.kind === 'chest') hud.interaccion({ tecla, icono: 'cofre', color: '#ffd23f', titulo: 'Mantené para abrir el cofre' });
  else if (interact.kind === 'puerta') hud.interaccion({ tecla, icono: 'puerta', titulo: interact.d.a ? 'Cerrar puerta' : 'Abrir puerta' });
  else if (interact.kind === 'suministro') hud.interaccion({ tecla, icono: 'cofre', color: '#5fc4ff', titulo: 'Mantené para abrir el suministro' });
  else if (interact.kind === 'puesto') {
    const { tipo, arma, precio, puede, sinLugar, tope } = interact, canje = tipo === 'canjeadora', tengo = totalMats(me.mats);
    if (!arma) hud.interaccion({ tecla, icono: 'mejora', color: '#ff9d3c', sub: 'Banco de mejoras', titulo: tope ? 'Esta arma ya no sube más' : 'Poné un arma en la mano' });
    else hud.interaccion({
      tecla, color: itemColor(arma), url: iconoDe(arma), rareza: arma.rarity,
      sub: sinLugar ? `Elegí qué arma dejar · ${precio} materiales` : puede ? `${canje ? 'Mantené para canjear' : 'Mantené para mejorar'} · ${precio} materiales` : `Te faltan ${precio - tengo} materiales de ${precio}`,
      titulo: `${WEAPONS[arma.w].name} ${RARITIES[arma.rarity].name.toLowerCase()}`, datos: hud.comparar(arma),
    });
  } else if (interact.kind === 'auto') hud.interaccion({ tecla, icono: 'auto', titulo: interact.maneja ? 'Manejar' : 'Subir al auto' });
  else {
    const it = interact.it, arma = it.kind === 'weapon';
    hud.interaccion({
      tecla, color: itemColor(it), url: iconoDe(it), rareza: arma ? it.rarity : undefined,
      sub: `${arma && me.slots.every(Boolean) ? 'Cambiar por' : 'Agarrar'}${arma ? ` · ${RARITIES[it.rarity].name}` : ''}`,
      titulo: arma ? WEAPONS[it.w].name : itemLabel(it), datos: hud.comparar(it),
    });
  }
}

// ---------- Consumibles ----------
function startUse() {
  const it = heldItem();
  if (!it || it.kind !== 'consumable' || me.use) return;
  const def = CONSUMABLES[it.c];
  if (def.heal && me.hp >= def.max) { feed('Ya tenés la vida al máximo para esto', '#ff6b6b'); return; }
  if (def.shield && me.shield >= def.max) { feed('Ya tenés el escudo al máximo para esto', '#5bc0ff'); return; }
  me.use = { slot: me.sel, c: it.c, t: 0, total: def.time };
  sendMsg({ t: 'useStart', slot: me.sel });
}
function cancelUse() {
  me.use = null;
  sendMsg({ t: 'useCancel' });
}
function updateUse(dt) {
  if (!me.use) return;
  me.use.t += dt;
  if (me.use.t >= me.use.total) { sendMsg({ t: 'useEnd' }); me.use = null; }
}

// ---------- Disparo / pico ----------
const raycaster = new THREE.Raycaster();
const _v = new THREE.Vector3(), _d = new THREE.Vector3();

function rayVsSphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : Infinity;
}

function structOf(obj) {
  while (obj) { if (obj.userData?.structKey) return obj.userData.structKey; obj = obj.parent; }
  return null;
}

// Normal (en el mundo, mirando hacia el rayo) de la cara que tocó un raycast.
const _m4 = new THREE.Matrix4();
function normalDe(h, dir) {
  if (!h.face) return null;
  const n = h.face.normal.clone();
  if (h.object.isInstancedMesh && h.instanceId !== undefined) { h.object.getMatrixAt(h.instanceId, _m4); n.transformDirection(_m4); }
  n.transformDirection(h.object.matrixWorld);
  if (n.dot(dir) > 0) n.negate();
  return n;
}

// Primer impacto a lo largo del rayo: { dist, n (normal de la cara), pid, head, key, res, idx, pz, auto }
// conmigo: también puede pegarme a mí (las balas que viajan de los demás).
const DE_LA_ISLA = (d) => d.key === undefined;
const _cabeza = new THREE.Vector3(), CABEZA = 0.16, CUERPO = [0.18, 0.44, 0.72]; // centro de la cabeza sobre su hueso; y del piso a la cabeza
function castRay(origin, dir, range, near, conmigo = false) {
  let best = { dist: range };
  raycaster.set(origin, dir);
  raycaster.near = near; raycaster.far = range;
  const hits = raycaster.intersectObjects([...world.solidMeshes, ...world.structMeshes], true);
  for (const h of hits) {
    const key = structOf(h.object);
    if (key) { best = { dist: h.distance, key, n: normalDe(h, dir) }; break; }
    // malla de choque del mapa: cada triángulo sabe de qué pieza es (las fijas no se rompen)
    const tp = h.object.userData.triPz;
    if (tp) {
      const pz = tp[h.faceIndex], p = pz >= 0 ? world.piezas[pz] : null;
      best = p && !p.fija && !p.rota ? { dist: h.distance, pz, n: normalDe(h, dir) } : { dist: h.distance, n: normalDe(h, dir), fija: p };
      break;
    }
    const hv = h.object.userData.harvest;
    if (hv) {
      if (h.object.isInstancedMesh) {
        const idx = hv.map ? hv.map[h.instanceId] : h.instanceId;
        const list = hv.kind === 'tree' ? world.trees : world.rocks;
        if (!list[idx]?.alive) continue;
        best = { dist: h.distance, res: hv.kind, idx, n: normalDe(h, dir) };
      } else best = { dist: h.distance, res: hv.kind };
      break;
    }
    best = { dist: h.distance };
    break;
  }
  // hojas de las puertas de la isla (las de las construcciones son parte de su malla): el tiro daña la pared que las sostiene
  const pu = world.puertas.rayo(origin, dir, near, best.dist, false, DE_LA_ISLA);
  if (pu) best = { dist: pu.dist, hoja: true, n: new THREE.Vector3(...pu.n), ...(pu.d.pz >= 0 && !world.piezas[pu.d.pz].fija ? { pz: pu.d.pz } : {}) };
  const tt = world.rayTerrain(origin, dir, best.dist);
  if (tt < best.dist) best = { dist: tt };
  const ra = autos.rayo(origin, dir, near, best.dist);
  if (ra) best = ra;
  best = suministros.rayo(origin, dir, near, best.dist) || best;
  if (conmigo && me.state === 'ground') {
    const t = rayVsSphere(origin, dir, _v.set(me.pos.x, me.pos.y + 1, me.pos.z), 0.8);
    if (t < best.dist) best = { dist: t, pid: myId };
  }
  for (const [id, o] of others) {
    if (!o.vis || o.state === 'dead' || o.state === 'bus') continue;
    // los blancos siguen a la pose que se ve: agachado o deslizándose la cabeza y el cuerpo están más abajo
    const p = o.mesh.position, B = o.mesh.userData.B;
    if (B?.head) _cabeza.setFromMatrixPosition(B.head.matrixWorld).y += CABEZA; else _cabeza.set(p.x, p.y + 1.95, p.z);
    const th = rayVsSphere(origin, dir, _cabeza, 0.3);
    if (th > near && th < best.dist) best = { dist: th, pid: id, head: true };
    for (const k of CUERPO) {
      const t = rayVsSphere(origin, dir, _v.copy(p).lerp(_cabeza, k), 0.42);
      if (t > near && t < best.dist) best = { dist: t, pid: id, head: false };
    }
  }
  return best;
}

// Granadas: con el clic apretado se ve el arco y al soltarlo sale; con el clic derecho (o cambiando de mano) se cancela.
let tira = null; // { slot, desde }: se está apuntando una
let tTiro = 0;
function usarGranada(it) {
  const t = performance.now() / 1000;
  if (mouseClicked && !tira && t - tTiro >= BOLA.CADA) tira = { slot: me.sel };
  if (tira && rmbDown) { tira = null; rmbDown = false; }
  if (tira && !mouseDown) {
    tira = null; tTiro = t;
    me.dance = false;
    granadas.tirar(me.sel, it.c);
    weaponAction(me.mesh, 'lanzar');
    it.count--; // el servidor lo confirma con el inventario
    if (it.count <= 0) me.slots[me.sel] = null;
    updateSlots();
  }
  if (tira) granadas.apuntar(it.c);
}
function tryUseHeld() {
  const it = me.state === 'ground' && !me.caido && !me.trepa && !me.build && !cons.editando ? heldItem() : null;
  if (tira && (tira.slot !== me.sel || !CONSUMABLES[it?.c]?.tira)) tira = null;
  usarMano();
  if (!tira) granadas.apuntar(null);
  usarTrampa(CONSUMABLES[it?.c]?.pone ? it : null);
}
// Trampas y trampolines: con una en la mano se ve dónde va y el clic la pone (en una construcción, o con un piso nuevo).
let tPone = 0, avisoPone = 0;
function usarTrampa(it) {
  let t = null;
  if (it) {
    camera.getWorldDirection(_dirPuerta);
    const o = camera.position, near = Math.max(0, headDepth(_dirPuerta) - 0.8);
    t = objetivoTrampa(world, me, it.c, o, _dirPuerta, near, world.rayTerrain(o, _dirPuerta, near + 9));
  }
  trampas3d.apuntar(it?.c, t);
  if (!it || !mouseClicked) return;
  const ahora = performance.now();
  if (!t.s) { if (ahora - avisoPone > 900) { avisoPone = ahora; feed(t.motivo, '#ff9f1c'); sfx.noEncaja(); } return; }
  if (ahora - tPone < 450) return;
  tPone = ahora;
  me.dance = false;
  weaponAction(me.mesh, 'colocar');
  sendMsg({ t: 'trampa', slot: me.sel, cara: t.cara, ...(t.nueva ? { piso: [t.s.i, t.s.j, t.s.y] } : { key: t.s.key }) });
}
// Pisar un trampolín manda para arriba; al empezar a bajar se abre el paracaídas.
let planeo = null, tRebote = 0;
function trampolines() {
  const ahora = performance.now();
  if (planeo && (me.state !== 'ground' || (me.onGround && ahora - planeo > 300))) planeo = null;
  if (planeo && me.vel.y < 1 && alturaSuelo() > 5) {
    planeo = null;
    me.caida = 0; me.freno = 0;
    abrirParacaidas(me); sfx.glider();
    return;
  }
  if (me.caido || me.trepa || ahora - tRebote < TRAMPOLIN.CADA) return;
  for (const { s } of trampas3d.vivas.values()) {
    if (s.tr.c !== 'trampolin' || !enZona(s, me.pos)) continue;
    tRebote = planeo = ahora;
    if (me.desliz) terminarDeslizar(me);
    if (me.use) cancelUse();
    me.dance = false; me.agachado = false;
    empujar(me, [me.vel.x * 0.6, TRAMPOLIN.VEL, me.vel.z * 0.6]);
    sendMsg({ t: 'rebote', key: s.key });
    trampas3d.accionar(s.key);
    sfx.trampolin(); fx.aterrizar(me.pos, false, 1);
    return;
  }
}
function usarMano() {
  if (me.state !== 'ground' || me.trepa || me.caido || equipo.levantando) return;
  if (me.build || cons.editando) return;
  const it = heldItem();
  if (!it) { if (mouseDown) trySwing(); return; }
  if (CONSUMABLES[it.c]?.tira) { usarGranada(it); return; }
  if (CONSUMABLES[it.c]?.pone) return; // usarTrampa
  if (it.kind === 'consumable') { if (mouseClicked) startUse(); return; }
  const def = WEAPONS[it.w], t = performance.now() / 1000;
  if (it.mag > 0 && punteria.enRafaga(it.w, t)) { // los tiros que faltan de la ráfaga salen solos
    while (it.mag > 0 && me.reloading <= 0 && punteria.tocaRafaga(it.w, t)) tryShoot(it, def, true);
    return;
  }
  if (def.auto ? !mouseDown : !punteria.hayClic(t)) return;
  tryShoot(it, def);
}

// Profundidad de la cabeza del jugador vista desde la cámara: lo que está más cerca que eso queda detrás de él.
function headDepth(camDir) {
  return _v.set(me.pos.x, me.pos.y + 1.68, me.pos.z).sub(camera.position).dot(camDir);
}

function trySwing() {
  const t = performance.now() / 1000;
  if (t - me.lastSwing < PICKAXE.cooldown) return;
  me.lastSwing = t;
  me.mesh.userData.swing = 1;
  const camDir = camera.getWorldDirection(new THREE.Vector3());
  const near = headDepth(camDir);
  const res = castRay(camera.position, camDir, near + PICKAXE.range + 0.7, Math.max(0, near - 0.8));
  if (res.dist >= near + PICKAXE.range + 1) { sfx.whiff(); sendMsg({ t: 'swing' }); return; }
  const at = camera.position.clone().addScaledVector(camDir, res.dist);
  // estructuras, árboles y rocas: el golpe lleva el punto y la normal (para el punto débil) y se ve el daño al toque
  const obj = objetivoDe(res);
  if (obj) {
    const n = res.n || camDir.clone().negate();
    sendMsg({ t: 'swing', ...aMensaje(obj), at: at.toArray().map((v) => +v.toFixed(2)), n: n.toArray().map((v) => +v.toFixed(3)) });
    golpes.golpePico(obj, at, n);
    if (obj.tipo === 'pz') { const p = world.piezas[res.pz]; sfx.pickaxe(p.clase); fx.pico(at, res.n, p.color || '#dddddd', p.clase); return; }
    if (obj.tipo === 'key') sfx.pickaxe(world.structs.get(res.key)?.mat);
    else { sfx.pickaxe(res.res); world.shakeResource(res.res, res.idx); }
  } else if (res.pid) { sendMsg({ t: 'swing', pid: res.pid }); sfx.picoCarne(); }
  else if (res.auto !== undefined) { sendMsg({ t: 'swing', auto: res.auto }); sfx.pickaxe('metal'); }
  else if (res.res) { sendMsg({ t: 'swing', res: res.res, idx: res.idx }); sfx.pickaxe(res.res); }
  else { sfx.paso(superficieEn(world, at.x, at.y, at.z), { fuerza: 2 }); sendMsg({ t: 'swing' }); }
  if (res.pid) fx.chispas(at, '#ffffff', 6);
  else if (obj || res.auto !== undefined || res.res) { fx.pico(at, res.n, res.res === 'tree' ? '#c58b4c' : colorSuperficie(res), claseImpacto(res)); if (res.res) recursoFx(res.res, res.idx, false); }
  else impactoFx(at, res);
}

// Lo que se mira con el pico o construyendo (para mostrar su vida).
function mirarPico() {
  const camDir = camera.getWorldDirection(new THREE.Vector3());
  const near = headDepth(camDir);
  return castRay(camera.position, camDir, near + 10, Math.max(0, near - 0.8));
}

function tryShoot(it, def, sigue = false) {
  const t = performance.now() / 1000;
  if (me.reloading > 0) {
    // de a un cartucho: con algo cargado se puede cortar la recarga y tirar
    if (!def.cartucho || it.mag <= 0) return;
    me.reloading = 0; me.reloadSlot = -1;
    stopWeaponAction(me.mesh);
  }
  if (!sigue && !punteria.puede(it.w, t)) return;
  if (it.mag <= 0) { punteria.olvidarClic(); startReload(); return; }
  it.mag--;
  tirosEnViaje.push({ n: ++nTiro, slot: me.sel, w: it.w });
  const muzzle = (me.mesh.userData.muzzle || me.mesh.userData.gun).getWorldPosition(new THREE.Vector3());
  const camDir = camera.getWorldDirection(new THREE.Vector3());
  fx.fogonazo(muzzle, camDir, it.w);
  me.mesh.userData.recoil = 1;
  weaponShot(me.mesh, it.w, me.aiming);
  me.dance = false;
  crossKick = Math.min(14, crossKick + (def.pellets > 1 ? 10 : def.auto ? 1.5 : 4));
  const near = Math.max(0.1, headDepth(camDir) + 0.3);
  const cm = (v) => v.toArray().map((c) => +c.toFixed(2));
  if (def.vel) {
    // viaja: sale de la boca hacia lo que se está apuntando
    punteria.direccion(def, camDir, 0, _d);
    const fin = camera.position.clone().addScaledVector(_d, castRay(camera.position, _d, def.range, near).dist);
    const v = fin.clone().sub(muzzle);
    if (v.dot(camDir) < 0.5) v.copy(camDir); // apuntando a algo pegado a la cara
    v.normalize().multiplyScalar(def.vel);
    proyectiles.lanzar(it.w, muzzle, v, { n: nTiro, mio: true });
    sendMsg({ t: 'shoot', n: nTiro, slot: me.sel, from: cm(muzzle), to: cm(fin), v: cm(v) });
  } else {
    const tally = new Map();
    let mainEnd = null;
    for (let i = 0; i < def.pellets; i++) {
      punteria.direccion(def, camDir, i, _d);
      const res = castRay(camera.position, _d, def.range, near);
      const end = camera.position.clone().addScaledVector(_d, res.dist);
      if (i === 0) mainEnd = end;
      if (res.pid || res.key || res.pz !== undefined || res.auto !== undefined || res.sum !== undefined) {
        const k = res.pid ? `p${res.pid}` : res.key ? `s${res.key}` : res.auto !== undefined ? `a${res.auto}` : res.sum !== undefined ? `g${res.sum}` : `z${res.pz}`;
        const e = tally.get(k) || { pid: res.pid, key: res.key, pz: res.pz, auto: res.auto, sum: res.sum, n: 0, nh: 0 };
        e.n++; if (res.head) e.nh++; // nh: cuántos perdigones fueron a la cabeza
        tally.set(k, e);
      }
      fx.estela(muzzle, end, it.w);
      if (!res.pid && res.dist < def.range - 0.5) { impactoFx(end, res); if (i === 0) sfx.impacto(claseImpacto(res), end); }
    }
    for (const e of tally.values()) { const o = objetivoDe(e); if (o) { golpes.mostrar(o); break; } }
    sendMsg({ t: 'shoot', n: nTiro, slot: me.sel, from: cm(muzzle), to: cm(mainEnd), hits: [...tally.values()] });
  }
  sfx.shot(it.w, { queda: it.mag / WEAPONS[it.w].mag });
  musicaFondo.pelea();
  punteria.tiro(it.w, t, sigue);
  updateSlots();
  if (it.mag === 0) setTimeout(startReload, 150);
}

// Una construcción que aparece (propia o ajena): sonido y polvo.
const centroPieza = (s) => { const b = cajaPieza(s); return new THREE.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); };
function piezaPuesta(s) {
  const c = new THREE.Vector3(s.i * GRID + GRID / 2, s.y, s.j * GRID + GRID / 2);
  const quien = s.owner === myId ? me.mesh : others.get(s.owner)?.mesh;
  if (quien) weaponAction(quien, 'colocar');
  sfx.build(s.mat, s.owner === myId ? null : { x: c.x, y: c.y + 1, z: c.z });
  if (me.pos.distanceTo(c) < 60) fx.construir(c, MATERIALS[s.mat]?.color || '#c8a27a', GRID);
}

// De qué es lo que se golpeó: madera, piedra o metal (para el sonido).
function claseImpacto(res) {
  if (res.key) return world.structs.get(res.key)?.mat;
  if (res.pz !== undefined) return world.piezas[res.pz]?.clase;
  return res.res === 'tree' ? 'madera' : res.auto !== undefined ? 'metal' : 'piedra';
}
// Árbol o roca que golpea o rompe otro (el golpe propio ya sonó al darlo).
function sonarRecurso(m, roto) {
  const r = (m.res === 'tree' ? world.trees : world.rocks)[m.idx];
  if (!r) return;
  const pos = { x: r.x, y: r.y + 1, z: r.z };
  if (roto) sfx.structBreak(m.res, pos); else if (me.pos.distanceTo(pos) > PICKAXE.range + 2) sfx.pickaxe(m.res, pos);
}

// Color del polvo de un impacto según lo que se golpeó.
function colorSuperficie(res) {
  if (res.key) return MATERIALS[world.structs.get(res.key)?.mat]?.color || '#c8a27a';
  if (res.pz !== undefined) return world.piezas[res.pz]?.color || '#b8b0a2';
  if (res.res === 'tree') return '#8a6a45';
  if (res.res === 'rock') return '#9a978f';
  if (res.auto !== undefined) return '#9aa3ad';
  return '#b9a98a'; // terreno
}

function explosionFx(at, color = '#ff9a3c', scale = 1) {
  fx.explosion(at, color, scale);
  if (scale >= 1) sfx.boom(at.distanceTo(me.pos), at);
}

// Impacto de bala con las partículas de lo que se golpeó. Deja el agujero solo en lo que no se mueve.
function impactoFx(at, res) {
  const piso = !res.fija && res.key === undefined && res.pz === undefined && !res.res && res.auto === undefined && res.sum === undefined;
  if (piso) { const s = at.y <= SWIM_Y + 0.05 ? 'Agua' : superficieEn(world, at.x, at.y, at.z); fx.impacto(at, res.n, COLOR_PISO[s] || '#b9a98a', s === 'Madera' ? 'madera' : s === 'Metal' ? 'metal' : s); return; }
  if (res.fija) { fx.impacto(at, res.n, res.fija.color || '#b8b0a2', res.fija.clase, true); return; }
  fx.impacto(at, res.n, colorSuperficie(res), claseImpacto(res), !res.hoja && (!!res.key || res.pz !== undefined));
}
const COLOR_PISO = { Pasto: '#8a6f4a', Arena: '#dcc48e', Nieve: '#e8f1fa', Piedra: '#a5a097' };
// Árbol o roca golpeado o roto, si está cerca.
function recursoFx(tipo, idx, roto) {
  const r = (tipo === 'tree' ? world.trees : world.rocks)[idx];
  if (!r || Math.hypot(r.x - camera.position.x, r.z - camera.position.z) > (roto ? 110 : 45)) return;
  if (tipo === 'tree') fx.arbol(r, roto); else if (roto) fx.roca(r);
}
// Lo que largan los autos cercanos: humo de las ruedas al derrapar o quemar, tierra afuera del asfalto, fuego del turbo y
// humo del motor cuando están golpeados.
let tAutoFx = 0;
function autosFx(dt) {
  if ((tAutoFx += dt) < 0.035) return;
  tAutoFx = 0;
  for (const { a } of autos.autos) {
    const d = Math.hypot(a.x - camera.position.x, a.z - camera.position.z);
    if (d > 110) continue;
    const grave = a.rota ? 1 : 1 - a.hp / AUTO.VIDA;
    if (grave > 0.55 && Math.random() < (a.rota ? 0.3 : 0.6)) { const [x, y, z] = puntoMundo(a, 0, 0.95, -1.5); fx.motor(x, y, z, (grave - 0.55) / 0.45); }
    if (a.rota || d > 70) continue;
    const v = Math.abs(avance(a)), [rx, rz] = derecha(a), lat = Math.abs(a.vx * rx + a.vz * rz), quema = a.suelo && lat > 3.5;
    if (a.suelo && (quema || v > 9)) for (const l of [-1, 1]) if (quema || Math.random() < 0.4) { const [x, y, z] = puntoMundo(a, l * AUTO.TROCHA, 0.05, AUTO.EJE_T); fx.rueda(x, y, z, a.vx, a.vz, quema); }
    if (a.turbando) for (const l of ESCAPES) { const [x, y, z] = puntoMundo(a, ...l); fx.turbo(x, y, z, a.vx, a.vz); }
  }
}
// Fogatas prendidas: llamas que se sueltan, brasas y humo.
let tFogata = 0;
function fogatasFx(dt) {
  if ((tFogata += dt) < 0.07) return;
  tFogata = 0;
  for (const v of trampas3d.vivas.values()) {
    if (v.s.tr?.c !== 'fogata' || !v.m.parent) continue;
    v.m.getWorldPosition(_v);
    if (_v.distanceTo(camera.position) < 55) fx.fogata(_v.x, _v.y, _v.z);
  }
}

// ---------- Tormenta ----------
function stormAt(t) {
  const storm = room.storm;
  const s = (t - storm.start) / 1000;
  const ph = storm.phases;
  if (s <= ph[0].t) return { ...ph[0], next: ph[1], wait: ph[1].t - s, moving: false };
  for (let i = 0; i < ph.length - 1; i++) {
    const a = ph[i], b = ph[i + 1];
    if (s >= a.t && s <= b.t) {
      const k = (s - a.t) / (b.t - a.t || 1);
      const moving = a.r !== b.r;
      const next = !moving && ph[i + 2] ? ph[i + 2] : b;
      return { r: a.r + (b.r - a.r) * k, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dps: b.dps, next, wait: b.t - s, moving };
    }
  }
  const last = ph[ph.length - 1];
  return { ...last, next: last, wait: 0, moving: false };
}

// ---------- Bucle principal ----------
const clock = new THREE.Clock();
let sendTimer = 0, mirando = null;

function updateBus(t) {
  if (!room?.bus || !bus) return;
  const b = room.bus;
  const k = (t - b.start) / b.duration;
  const from = new THREE.Vector3().fromArray(b.from), to = new THREE.Vector3().fromArray(b.to);
  bus.position.lerpVectors(from, to, Math.max(0, Math.min(1.4, k)));
  bus.position.y += Math.sin(t / 600) * 1.5;
  bus.lookAt(to.x, bus.position.y, to.z);
  bus.rotateY(Math.PI);
  bus.rotation.z += Math.sin(t / 900) * 0.03;
  for (const p of bus.userData.props) p.rotation.z += 0.6;
  bus.visible = room.phase !== 'lobby' && k < 1.4;
}

const _fwd = new THREE.Vector3(), _der = new THREE.Vector3(), _input = new THREE.Vector3();
function updateMe(dt) {
  me.aiming = rmbDown && canAim();
  const fwd = _fwd.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw));
  const right = _der.set(-fwd.z, 0, fwd.x);
  const input = _input.set(0, 0, 0);
  if (activa('adelante')) input.add(fwd);
  if (activa('atras')) input.sub(fwd);
  if (activa('derecha')) input.add(right);
  if (activa('izquierda')) input.sub(right);
  if (input.lengthSq() > 0) input.normalize();
  const ground = world.groundHeight(me.pos.x, me.pos.z, me.pos.y);

  if (me.state === 'falling' || me.state === 'glider') {
    // caída libre (planeo / picada) y paracaídas: caida.js
    const ent = { fwd, right, adelante: activa('adelante'), atras: activa('atras'), izq: activa('izquierda'), der: activa('derecha') };
    if (fisicaAire(me, ent, dt, alturaSuelo()) === 'abrir') sfx.glider();
    // pasos chicos con piso, techo y paredes: no se atraviesan techos ni pisos aunque se caiga rápido
    world.moveBody(me.pos, me.vel, dt);
    const g = Math.max(world.groundHeight(me.pos.x, me.pos.z, me.pos.y), SWIM_Y);
    if (me.pos.y <= g) {
      fx.aterrizar(me.pos, g <= SWIM_Y + 0.01, Math.min(-me.minVy, 40) / 20);
      Object.assign(me, { state: 'ground', minVy: 0, onGround: true, salto: false });
      me.pos.y = g; me.vel.y = 0;
    } else me.onGround = false;
  } else if (me.state === 'ground') {
    // a pie: movimiento.js
    const swimming = ground < SWIM_Y;
    // mantener apretado deslizarse mientras se arranca a correr también vale (una vez por apretada: al terminar un
    // deslizamiento con la tecla apretada no empieza otro hasta soltarla)
    if (!activa('deslizar')) {
      me.deslizSuelta = true;
      if (me.agachado && !opcion('agacharAlternar')) agacharse(world, me, false);
    } else if (me.deslizSuelta && puedeDeslizar(me, swimming)) intentarDeslizar();
    if (me.agachado && (swimming || (activa('correr') && activa('adelante')))) agacharse(world, me, false); // el sprint levanta
    const ent = { x: input.x, z: input.z, fw: (activa('adelante') ? 1 : 0) - (activa('atras') ? 1 : 0), lat: (activa('derecha') ? 1 : 0) - (activa('izquierda') ? 1 : 0),
      corre: activa('correr') !== !!opcion('correrSiempre'), tira: mouseDown && heldItem()?.kind === 'weapon', saltando: activa('saltar') };
    const ev = moverPie(world, me, ent, dt, (h) => {
      // deslizándose: el impulso se gasta con el roce y crece en bajada; al terminar con la tecla apretada queda agachado
      if (!swimming && fisicaDeslizar(me, h, pendiente(me.pos.x, me.pos.z), input, activa('deslizar'))) return;
      terminarDeslizar(me);
      if (!swimming && activa('deslizar') && !ent.corre) me.agachado = true;
    });
    if (ev.salto) me.dance = false;
    embestirPuertas();
    trampolines();
    if (ev.trepa) { me.dance = false; sfx.trepar?.(); }
    // aterrizaje: polvo (o salpicadura en el agua) según lo rápido que venía cayendo. El daño por caída lo pone el servidor.
    if (ev.cayo < -7) fx.aterrizar(me.pos, me.pos.y <= SWIM_Y + 0.01, Math.min(-ev.cayo, 40) / 20);
  }
  const lim = world.size * 0.75;
  me.pos.x = Math.max(-lim, Math.min(lim, me.pos.x));
  me.pos.z = Math.max(-lim, Math.min(lim, me.pos.z));

  if (me.reloading > 0) {
    me.reloading -= dt;
    if (me.reloading <= 0) { me.reloading = 0; updateSlots(); }
  }
  const plano = !!(me.build || cons.editando);
  if (plano !== me.plano) { me.plano = plano; updateSlots(); } // el plano en la mano
  punteria.update(dt, performance.now() / 1000);
  tryUseHeld();
  mouseClicked = false;

  me.mesh.visible = true;
  me.mesh.position.copy(me.pos);
  me.mesh.position.y += me.suaviza; // escalones: el cuerpo los sube de a poco
  const hs = Math.hypot(me.vel.x, me.vel.z);
  const it = heldItem();
  const armado = (me.aiming || mouseDown) && it?.kind === 'weapon';
  // deslizándose el cuerpo mira hacia donde va, salvo que se esté apuntando o tirando
  me.mesh.rotation.y = me.desliz && !armado ? me.desliz.yaw : me.yaw;
  if (me.dance && (hs > 0.5 || me.state !== 'ground' || mouseDown)) me.dance = false;
  // velocidad en los ejes del cuerpo: las piernas van para el lado que se camina
  const cy = Math.cos(me.mesh.rotation.y), sy = Math.sin(me.mesh.rotation.y);
  energizar(me.mesh, me.kills, dt);
  animateCharacter(me.mesh, me.state, hs, dt, armado,
    { air: !me.onGround, vy: me.vel.y, vx: me.vel.x * cy - me.vel.z * sy, vz: -me.vel.x * sy - me.vel.z * cy, pitch: me.pitch, dance: clipBaile(me.dance), caida: me.caida, giro: me.giro, freno: me.freno, desliz: !!me.desliz, agachado: me.agachado, trepando: me.trepa ? me.trepa.t / me.trepa.dur : 0, trepaAlto: me.trepa ? me.trepa.a.y - me.trepa.de.y : 0,
      suelo, nada: nadando(), usando: me.use?.c, edita: !!cons.editando, abreCofre: !!abriendo, tirando: !!tira, derribado: !!me.caido, reviviendo: !!equipo.levantando });
  sfx.viento(me.state === 'falling' ? Math.min(1, -me.vel.y / 70) : me.state === 'glider' ? 0.25 : 0);
  if (me.desliz) sfx.deslizar(hs / DESLIZ.MAX); else sfx.deslizar(0);
  if (me.state === 'ground' && me.mesh.userData.headG) me.mesh.userData.headG.rotation.x = me.pitch * 0.5;
}

// Altura sobre lo que hay abajo (terreno, techo o el agua): manda la apertura del paracaídas.
function alturaSuelo() {
  return me.pos.y - Math.max(world.groundHeight(me.pos.x, me.pos.z, me.pos.y), SWIM_Y);
}
// Pendiente del piso (dh/dx, dh/dz) para deslizarse.
function pendiente(x, z) {
  const e = 0.6;
  const h = (a, b) => world.groundHeight(a, b, me.pos.y + 0.5);
  return new THREE.Vector2((h(x + e, z) - h(x - e, z)) / (2 * e), (h(x, z + e) - h(x, z - e)) / (2 * e));
}
function intentarDeslizar() {
  const ground = world?.groundHeight(me.pos.x, me.pos.z, me.pos.y) ?? 0;
  if (!puedeDeslizar(me, ground < SWIM_Y)) return false;
  empezarDeslizar(me);
  me.deslizSuelta = false;
  if (me.use) cancelUse();
  me.agachado = false;
  sfx.deslizarInicio();
  return true;
}

// Lo que se está haciendo, en bits (campo k del mensaje 'state').
const K_USA = 1, K_EDITA = 2, K_COFRE = 4, K_AIRE = 8, K_NADA = 16, K_AGACHADO = 32, K_TREPA = 64;
const suelo = (x, z, y) => world.groundHeight(x, z, y); // para acomodar los pies (cuerpoVivo.js, vidaPiso)
const nadando = () => me.state === 'ground' && !me.trepa && me.pos.y <= SWIM_Y + 0.1 && world.groundHeight(me.pos.x, me.pos.z, me.pos.y) < SWIM_Y;
function estadoBits() {
  if (me.state !== 'ground') return 0;
  if (me.trepa) return K_TREPA;
  return (me.use ? K_USA : 0) | (cons.editando ? K_EDITA : 0) | (abriendo ? K_COFRE : 0) | (me.onGround ? 0 : K_AIRE) | (nadando() ? K_NADA : 0) | (me.agachado ? K_AGACHADO : 0);
}

// Lo que está haciendo otro jugador cuando su pista llega a un estado nuevo (la posición la pone updateOthers).
function aplicarEstado(o, m) {
  o.state = m.s; o.aiming = m.a; o.x = leerParams(m.x); o.k = m.k;
  // baile: el id (skins.js); true es el de los clientes viejos. Al cambiar arranca de cero, con su música
  const b = typeof m.b === 'string' ? m.b : m.b ? 'paso_basico' : false;
  if (b !== o.dance) o.danceDesde = performance.now();
  o.dance = b;
  if (m.h) { o.enMano = m.h[0]; setHeld(o.mesh, m.h[0] || 'plano', m.h[1]); } // sin nada: está construyendo, con el plano
  // recarga de los demás: empieza cuando aparece el tiempo restante y se corta si desaparece antes
  const rl = m.rl || 0;
  if (rl > 0 && !(o.rl > 0)) weaponAction(o.mesh, 'reload', rl);
  else if (!rl && o.rl > 0.35) stopWeaponAction(o.mesh);
  o.rl = rl;
}
const _otro = { x: 0, y: 0, z: 0, r: 0, i: 0 };
function updateOthers(dt) {
  const ahora = performance.now();
  for (const [id, o] of others) {
    // dónde estaba y qué hacía hace un momento, al ritmo de su reloj (interpolar.js)
    const e = o.info?.alive === false ? null : o.pista.ver(ahora, _otro);
    if (e && !o.seen) { o.mesh.position.set(_otro.x, _otro.y, _otro.z); o.seen = true; }
    if (e && e !== o.estado) { o.estado = e; aplicarEstado(o, e); }
    const dtPos = Math.min(1, Math.max(dt, (ahora - (o.tPos || 0)) / 1000)); // tiempo de verdad desde el cuadro anterior
    o.tPos = ahora;
    const vis = o.seen && o.state !== 'bus' && o.state !== 'dead' && o.info?.alive !== false && room.phase !== 'lobby';
    // o.vis = está en el juego (para disparos, atropellos, música…); mesh.visible además lo apaga calidad.js si no se ve
    const recortado = o.mesh.userData.recorte && o.vis;
    o.vis = vis;
    o.mesh.visible = vis;
    // al que mirás no le hace falta el nombre (está en la franja de abajo), y con el cartel del final taparía el resultado
    // (los compañeros llevan el nombre de equipoJuego.js). Jugando, a los rivales no se les ve: los delataría.
    o.tag.visible = !o.aliado && me.state === 'dead' && me.spectate !== id;
    if (!vis) continue;
    // sentado en un auto: va donde está el asiento (manejar.js)
    if (autos.sentarOtro(id, o.mesh, dt)) { o.speed = 0; o.vy = 0; continue; }
    if (o.mesh.rotation.x || o.mesh.rotation.z) o.mesh.rotation.set(0, o.mesh.rotation.y, 0);
    o.prev.copy(o.mesh.position);
    if (e) { o.mesh.position.set(_otro.x, _otro.y, _otro.z); o.mesh.rotation.y = _otro.r; }
    const dx = (o.mesh.position.x - o.prev.x) / dtPos, dz = (o.mesh.position.z - o.prev.z) / dtPos;
    const sp = Math.hypot(dx, dz);
    o.speed += (sp - o.speed) * Math.min(1, dt * 8);
    // velocidad en los ejes del cuerpo (derecha, adelante), para que las piernas vayan hacia donde camina
    const cy = Math.cos(o.mesh.rotation.y), sy = Math.sin(o.mesh.rotation.y);
    o.vx = (o.vx || 0) + (dx * cy - dz * sy - (o.vx || 0)) * Math.min(1, dt * 8);
    o.vz = (o.vz || 0) + (-dx * sy - dz * cy - (o.vz || 0)) * Math.min(1, dt * 8);
    if (e) o.pitch = _otro.i / 100;
    const vy = (o.mesh.position.y - o.prev.y) / dtPos;
    o.vy = (o.vy || 0) + (vy - (o.vy || 0)) * Math.min(1, dt * 10);
    const x = o.x || {};
    // fuera de la pantalla, lejos o tapado (el cuadro anterior): no se le mueven los 53 huesos, total no se ve
    const d2 = o.mesh.position.distanceToSquared(camera.position);
    o.animDt = (o.animDt || 0) + dt;
    if (recortado && d2 > 15 * 15) { rigSaltear(o.mesh, o.animDt); o.animDt = 0; continue; }
    // de lejos se mueve a menos cuadros por segundo (no se nota y con 50 jugadores es lo que más pesa)
    if (o.animDt < (d2 < 30 * 30 ? 0 : d2 < 70 * 70 ? 1 / 32 : d2 < 140 * 140 ? 1 / 16 : 1 / 9)) continue;
    const k = o.k || 0;
    // en el aire: lo dice el jugador (k); los clientes viejos no lo mandan y se adivina por lo rápido que sube o baja
    const aire = o.k !== undefined ? !!(o.k & K_AIRE) : Math.abs(o.vy) > 1.6;
    energizar(o.mesh, o.info?.kills, o.animDt);
    animateCharacter(o.mesh, o.state, o.speed, o.animDt, o.aiming, { air: !x.desliz && aire, vy: o.vy, vx: o.vx, vz: o.vz, pitch: o.pitch, dance: clipBaile(o.dance), agachado: !!(k & K_AGACHADO), suelo: d2 < 400 ? suelo : null,
      usando: k & K_USA ? o.enMano : null, edita: !!(k & K_EDITA), abreCofre: !!(k & K_COFRE), nada: !!(k & K_NADA), derribado: !!o.caido, reviviendo: equipo.ayudando(id), victoria: ganadores.has(id),
      trepando: k & K_TREPA ? (o.tTrepa = Math.min(1, (o.tTrepa || 0) + o.animDt / 0.45)) : (o.tTrepa = 0), ...x });
    o.animDt = 0;
  }
}

function updateItems(t) {
  animarLoot(items, world.chestMeshes, t, camera, world);
}

const camTarget = new THREE.Vector3();
const camRay = new THREE.Raycaster();
const _cd = new THREE.Vector3();
const _foco = new THREE.Vector3(), _camDir = new THREE.Vector3(), _camDer = new THREE.Vector3(), _camMira = new THREE.Vector3(), _camLista = [];
let camArm = null; // largo actual del brazo de la cámara: entra de golpe si choca y sale suave al despejarse
let camD = null, camS = 0, camU = 0, camAlto = 1.68; // distancia, corrimiento al hombro y altura, suavizados
function updateCamera(dt, t) {
  if (!world) return;
  if (me.state === 'lobby' || !room || room.phase === 'lobby') {
    const a = t / 20000;
    camera.position.set(Math.cos(a) * 520, 220, Math.sin(a) * 520);
    camera.lookAt(0, 20, 0);
    camArm = null; camD = null;
    return;
  }
  let focus, dist, side = 0, up, collide = false;
  const it = heldItem();
  const scoped = me.aiming && me.state === 'ground' && it?.kind === 'weapon' && WEAPONS[it.w].scope && it.w === 'francotirador';
  if (me.state === 'bus') { focus = bus.position; dist = 28; up = 4; }
  else if (me.state === 'dead' || me.state === 'ended') {
    const o = me.spectate && others.get(me.spectate);
    if (o && o.vis) { focus = _foco.copy(o.mesh.position).setY(o.mesh.position.y + 1.6); dist = 4.5; up = 0.3; side = 0.7; collide = true; }
    else if (me.state === 'ended' && ganadores.has(myId)) { focus = _foco.copy(me.pos).setY(me.pos.y + 1.15); dist = 4.2; up = 0.2; side = 0.55; collide = true; } // el festejo
    else if (mirarDespues) { focus = _foco.copy(me.pos).setY(me.pos.y + 1.7); dist = 6; up = 1; collide = true; } // tu eliminación
    else { focus = _foco.copy(me.pos).setY(me.pos.y + 2); dist = 14; up = 2; }
  } else if (me.state === 'falling') {
    focus = _foco.copy(me.pos).setY(me.pos.y + 1.2); dist = 7.5; up = 0.6; collide = true;
  } else if (me.state === 'glider') {
    // más lejos y más alto: entra la vela del paracaídas en la pantalla
    focus = _foco.copy(me.pos).setY(me.pos.y + 2.0); dist = 9; up = 1.1; collide = true;
  } else if (me.state === 'auto' && autos.mio) {
    // en el auto: atrás y arriba, un poco más lejos cuanto más rápido va
    const a = autos.mio.a;
    focus = _foco.set(a.x, a.y + 1.75, a.z);
    dist = 6.6 + Math.min(2.2, Math.hypot(a.vx, a.vz) * 0.07); up = 0.75; collide = true;
  } else {
    // cámara al hombro, cerca del personaje (como en los battle royale en tercera persona); baja al deslizarse
    camAlto += ((me.caido ? 1.15 : me.desliz ? DESLIZ.ALTO_CAMARA : me.agachado ? 1.2 : 1.68) - camAlto) * Math.min(1, dt * 8);
    focus = _foco.copy(me.pos).setY(me.pos.y + camAlto + me.suaviza);
    dist = scoped ? 0.2 : me.aiming ? 1.9 : me.build || cons.editando ? 4.6 : 3.6;
    side = scoped ? 0 : me.aiming ? 0.72 : me.build || cons.editando ? 0.9 : 0.8;
    up = scoped ? 0 : me.aiming ? 0.12 : 0.28;
    collide = !scoped;
  }
  const dir = _camDir.set(-Math.sin(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), -Math.cos(me.yaw) * Math.cos(me.pitch));
  const right = _camDer.set(Math.cos(me.yaw), 0, -Math.sin(me.yaw));
  if (camD === null) { camD = dist; camS = side; camU = up; }
  const k = scoped ? 1 : 1 - Math.exp(-dt * 14);
  camD += (dist - camD) * k; camS += (side - camS) * k; camU += (up - camU) * k;
  camTarget.copy(focus).addScaledVector(dir, -camD).addScaledVector(right, camS);
  camTarget.y += camU;
  if (collide) {
    // brazo con colisión: si entre la cabeza y la cámara hay una casa o una construcción, la cámara se acerca
    _cd.subVectors(camTarget, focus);
    const want = _cd.length();
    _cd.divideScalar(want);
    camRay.set(focus, _cd);
    camRay.near = 0;
    camRay.far = want + 0.35;
    let len = want;
    _camLista.length = 0; _camLista.push(...world.camMeshes, ...world.structMeshes);
    const hits = camRay.intersectObjects(_camLista, true);
    if (hits.length) len = Math.min(len, Math.max(0.2, hits[0].distance - 0.35));
    const pu = world.puertas.rayo(focus, _cd, 0, want + 0.35, true, DE_LA_ISLA);
    if (pu) len = Math.min(len, Math.max(0.2, pu.dist - 0.35));
    const tt = world.rayTerrain(focus, _cd, want + 0.35);
    if (tt < Infinity) len = Math.min(len, Math.max(0.2, tt - 0.35));
    camArm = camArm === null || len < camArm ? len : camArm + (len - camArm) * (1 - Math.exp(-dt * 6));
    camTarget.copy(focus).addScaledVector(_cd, camArm);
  } else camArm = null;
  const minY = world.terrainHeight(camTarget.x, camTarget.z) + 0.4;
  if (camTarget.y < minY) camTarget.y = minY;
  camera.position.copy(camTarget);
  camera.lookAt(_camMira.copy(camera.position).add(dir));
  const fovBase = opcion('fov');
  const enAuto = me.state === 'auto' && autos.mio;
  const fovTarget = scoped ? 18 : me.aiming ? fovBase - 18 : me.state === 'falling' ? fovBase + 8 + 8 * Math.max(0, me.caida) : me.desliz || (me.sprint && Math.hypot(me.vel.x, me.vel.z) > 7.5) ? fovBase + 6
    : enAuto ? fovBase + Math.min(9, Math.hypot(enAuto.a.vx, enAuto.a.vz) * 0.22) + (enAuto.a.turbando ? 5 : 0) : fovBase;
  camera.fov += (fovTarget - camera.fov) * Math.min(1, dt * 12);
  camera.updateProjectionMatrix();
  ui.scope.classList.toggle('hidden', !scoped);
  updateCrosshair(dt, scoped);
  // con la cámara pegada a la cabeza (contra una pared) el personaje se oculta para no verlo por dentro
  if (me.mesh) me.mesh.visible = me.mesh.visible && !scoped && !(camArm !== null && camArm < 0.9 && me.state === 'ground');
  const mirado = (me.state === 'dead' || me.state === 'ended') && camArm !== null && camArm < 0.9 && others.get(me.spectate);
  if (mirado) mirado.mesh.visible = false; // lo mismo con el que se mira después de morir
}

// Mira según lo que hay en la mano; la apertura sigue a la dispersión real del disparo (en píxeles de pantalla)
const CROSS = { rifle: 'rifle', subfusil: 'smg', pistola: 'pistola', escopeta: 'escopeta', francotirador: 'franco', lanzacohetes: 'cohete', tactica: 'escopeta', revolver: 'pistola', rafaga: 'rifle' };
let crossType = '', crossGap = 8, crossKick = 0;
function updateCrosshair(dt, scoped) {
  const it = heldItem();
  let type = me.state !== 'ground' || me.caido || scoped ? 'nada' : me.build || cons.editando ? 'construir' : !it ? 'pico' : it.kind === 'weapon' ? CROSS[it.w] || 'rifle' : 'objeto';
  if (type !== crossType) { ui.crosshair.className = 'ch-' + type; crossType = type; }
  let gap = 5;
  if (it?.kind === 'weapon' && !me.build) {
    const def = WEAPONS[it.w];
    gap = punteria.dispersion(def) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (innerHeight / 2);
    gap = Math.max(def.pellets > 1 ? 12 : def.rocket ? 13 : def.scope ? 10 : 3, gap);
  } else if (type === 'pico') gap = 6;
  crossKick *= Math.exp(-dt * 9);
  crossGap += (gap + crossKick - crossGap) * Math.min(1, dt * 18);
  ui.crosshair.style.setProperty('--gap', crossGap.toFixed(1) + 'px');
}

// La pared, la bruma y el aviso de la tormenta los dibuja efectos.js con lo que devuelve esto.
function updateStorm(t) {
  if (!room?.storm || room.phase === 'lobby') return null;
  const s = stormAt(t);
  hud.tormenta(s);
  return s;
}

let enAire = false; // el cartel del bus o de la altura está puesto
function updateHud(t) {
  const alive = room.players.filter((p) => (p.id === myId ? me.state !== 'dead' && me.hp > 0 : others.get(p.id)?.info?.alive !== false && others.get(p.id)?.state !== 'dead')).length;
  hud.topes(alive, me.kills);
  vivosAhora = alive;
  if (me.state === 'bus') {
    enAire = true;
    const left = (room.bus.start - t) / 1000;
    const mp = room.mapa;
    const sub = mp && !mp.entera ? `${mp.nombre} para ${mp.n} jugadores · Elegí dónde caer mirando el mapa` : 'Elegí dónde caer mirando el mapa';
    if (left > 0) showCenter(`Despegue en ${Math.ceil(left)}`, sub);
    else hud.decir('', 'Saltar del bus', { tecla: teclaDe('saltar'), abajo: true });
  } else if (me.state === 'falling' || me.state === 'glider') {
    // altura y qué hace la tecla de saltar; debajo del límite el paracaídas ya no se cierra
    const alt = Math.round(alturaSuelo());
    const que = me.state === 'falling' ? 'Abrir el paracaídas' : !me.paraBloq && alt >= PARACAIDAS.LIMITE ? 'Cerrar el paracaídas' : '';
    hud.decir(`${alt} m`, que, { tecla: que ? teclaDe('saltar') : '', abajo: true });
    enAire = true;
  } else if (enAire && (me.state === 'ground' || me.state === 'auto')) { enAire = false; showCenter(''); }
  if (me.state === 'ground') updatePrompt(); else { cancelarCofre(); hud.interaccion(null); }
  autos.hud();
}

let fpsN = 0, fpsT = 0, tormentaAhora = null;
function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  avanzarAspecto(dt); // efectos animados de las skins
  fpsN++; fpsT += rawDt;
  // calidad automática: mide los FPS en partida (también en el bus) y baja o sube de nivel
  if (calidad.medir(rawDt, !!(world && room && room.phase !== 'lobby' && me.state !== 'lobby'))) resize();
  if (fpsT >= 0.5) { if (opcion('fps')) $('fps').textContent = `${Math.round(fpsN / fpsT)} FPS · ${NIVELES[calidad.nivel].nombre}`; fpsN = 0; fpsT = 0; }
  const t = now();
  cuidarConexion(rawDt);
  tormentaAhora = null;
  if (world && room && room.phase !== 'lobby') {
    updateBus(t);
    if (corte) { /* sin conexión: el personaje queda quieto hasta volver */ }
    else if (['falling', 'glider', 'ground'].includes(me.state)) { updateMe(dt); cons.update(dt, mouseDown); updateUse(dt); updateCofre(); equipo.mantener(activa('interactuar')); }
    else if (me.state === 'bus') { me.pos.copy(bus.position); me.mesh.visible = false; }
    autos.update(dt); // autos (el propio se simula acá) y yo sentado si voy en uno
    updateOthers(dt);
    if (me.state === 'ended') festejar(dt);
    eliminaciones.update(dt);
    if (mirarDespues && (mirarDespues.t -= dt) <= 0) startSpectating(mirarDespues.id);
    updateItems(t);
    world.updateStructs();
    world.puertas3d.actualizar(dt);
    golpes.update(dt, me.state === 'ground' && (!!me.build || cons.editando || me.sel === -1));
    tormentaAhora = updateStorm(t);
    mapa.update(dt, t, tormentaAhora, NIVELES[calidad.nivel].miniHz);
    updateHud(t);
    hud.update(dt);
    equipo.update(dt);
    sonido.update(dt, t, tormentaAhora);
    // eliminado: el servidor manda más seguido lo que está cerca del que se mira
    if (me.state !== 'dead') mirando = null;
    else if (me.spectate !== mirando) { mirando = me.spectate; if (mirando) sendMsg({ t: 'mira', id: mirando }); }
    sendTimer -= dt;
    if (sendTimer <= 0 && ['falling', 'glider', 'ground', 'auto'].includes(me.state)) {
      sendTimer = Math.max(0, sendTimer + 1 / 15); // sin perder el resto: 15 por segundo parejos a cualquier FPS
      const it = heldItem();
      const h = me.build || cons.editando ? [null] : !it ? ['pico'] : it.kind === 'weapon' ? [it.w, RARITIES[it.rarity].color] : [it.c, CONSUMABLES[it.c].color];
      sendMsg({ t: 'state', c: Math.round(performance.now()), p: [+me.pos.x.toFixed(2), +me.pos.y.toFixed(2), +me.pos.z.toFixed(2)], r: +me.mesh.rotation.y.toFixed(3), s: me.state, x: paramsRed(me), a: (me.aiming || mouseDown) && it?.kind === 'weapon', h, b: me.dance || false, rl: me.reloading > 0 ? +me.reloading.toFixed(2) : 0,
        i: Math.round(me.pitch * 100), k: estadoBits() });
    }
  }
  actualizarBailes();
  if (me.state !== 'ground' && tira) { tira = null; granadas.apuntar(null); }
  if (world) { proyectiles.update(dt); granadas.update(dt); suministros.update(dt); puestos.update(dt); trampas3d.update(); }
  if (world) { autosFx(dt); fogatasFx(dt); }
  const jugando = ['falling', 'glider', 'ground', 'auto'].includes(me.state);
  const hs = Math.hypot(me.vel.x, me.vel.z);
  fx.update(dt, {
    t, tormenta: tormentaAhora, estado: me.state, jugador: jugando ? me.pos : null, vida: me.caido ? Math.min(20, me.hp) : me.hp, vivo: jugando || me.state === 'bus',
    desliza: !!me.desliz, vel: me.state === 'falling' || me.state === 'glider' ? me.vel : null,
    nada: me.state === 'ground' && hs > 1.5 && (world?.groundHeight(me.pos.x, me.pos.z, me.pos.y) ?? 0) < SWIM_Y,
    corriendo: me.state === 'ground' && me.onGround && (hs > 8 || !!me.desliz) && (world?.groundHeight(me.pos.x, me.pos.z, me.pos.y) ?? 0) > SWIM_Y,
  });
  updateCamera(dt, t);
  fx.aplicarCamara(camera);
  const focus = ['ground', 'glider', 'falling', 'auto'].includes(me.state) ? me.pos : camera.position;
  ambiente.actualizar(performance.now() / 1000, focus, fx.k);
  // el menú principal tapa todo el juego (fondo opaco): no se dibuja nada atrás
  if (!ui.menu.classList.contains('hidden')) return;
  const enPartida = !!(world && room && room.phase !== 'lobby');
  camera.updateMatrixWorld();
  { const q = NIVELES[calidad.nivel]; world?.actualizarVista(camera.position, { arboles: q.arboles, pasto: q.pasto, jugador: me.pos }); }
  calidad.recortar(world, enPartida ? gruposRecorte : []);
  if (world) { dibujarLucesLoot(scene, items, world.chestMeshes, t, camera); world.detalleFino(camera, renderer.getDrawingBufferSize(_tamDibujo).y, NIVELES[calidad.nivel].fino); }
  DETALLE.UMBRAL_PX = NIVELES[calidad.nivel].umbral;
  if (world) actualizarDetalle(camera, renderer, raicesDetalle());
  calidad.antesDeDibujar(enPartida);
  renderer.render(scene, camera);
}
// Lo chico que calidad.js recorta (lejos, fuera de la pantalla o tapado por paredes y terreno). lejos = clave del nivel
// (o metros), radio y alto en metros; propio = el juego lo vuelve a prender en cada cuadro.
const _tamDibujo = new THREE.Vector2();
const listaLoot = { *[Symbol.iterator]() { for (const e of items.values()) yield e.mesh; } };
const listaOtros = { *[Symbol.iterator]() { for (const o of others.values()) yield o.mesh; } };
const listaAutos = { *[Symbol.iterator]() { for (const e of autos.autos) yield e.mesh; } };
const gruposRecorte = [
  { lista: { [Symbol.iterator]: () => (world?.chestMeshes || [])[Symbol.iterator]() }, lejos: 'cofres', radio: 1.2, alto: 1.1, tapar: true, propio: false, sinMatriz: true },
  { lista: listaLoot, lejos: 'loot', radio: 0.9, alto: (o) => o.userData.loot?.haz || 0.9, tapar: true, propio: true, sombra: 'sombraLoot', sinMatriz: true },
  { lista: listaAutos, lejos: 'autos', radio: 3, alto: 1.6, tapar: true, propio: true },
  { lista: listaOtros, lejos: 2000, radio: 1.3, alto: 2, tapar: true, propio: true },
];
// El navegador dibuja sin placa de video (aceleración por hardware apagada): el juego va a andar muy lento. Se avisa
// una vez cómo prenderla.
function avisoSinPlaca(eq) {
  if (!eq.software) return;
  try { if (sessionStorage.getItem('sf-aviso-placa')) return; sessionStorage.setItem('sf-aviso-placa', '1'); } catch { /* igual se avisa */ }
  const el = document.createElement('div');
  el.id = 'avisoPlaca';
  // cada navegador tiene su página de ajustes; no se puede abrir desde un enlace, así que va para copiar
  const ua = navigator.userAgent, nav = navigator.brave ? 'brave' : /Edg\//.test(ua) ? 'edge' : /OPR\//.test(ua) ? 'opera' : /Chrome\//.test(ua) ? 'chrome' : '';
  const donde = nav ? `Escribí <code>${nav}://settings/system</code> en la barra de direcciones, prendé la aceleración gráfica (o "por hardware")`
    : 'Prendé la aceleración por hardware en los ajustes del navegador';
  el.innerHTML = `<b>Tu navegador está dibujando el juego sin la placa de video</b>
    <span>Por eso va lento, aunque la compu sea buena y la calidad esté en Mínima. ${donde} y reiniciá el navegador.</span>
    <button type="button">Entendido</button>`;
  el.querySelector('button').onclick = () => el.remove();
  document.body.appendChild(el);
}
// Objetos con detalle según la distancia: cofres, loot del piso, personajes, autos y el bus.
function* raicesDetalle() {
  yield* world.chestMeshes;
  for (const e of items.values()) yield e.mesh;
  for (const o of others.values()) yield o.mesh;
  yield me.mesh;
  for (const e of autos.autos) yield e.mesh;
  yield bus;
}
frame();

// Para pruebas automatizadas.
import * as ITEMS from "./items.js";
window.__WEAPONS = ITEMS.WEAPONS;
window.__game = {
  calidad: () => calidad, fijarOpcion,
  detalle: { stats: detalleStats, DETALLE, actualizar: () => actualizarDetalle(camera, renderer, raicesDetalle()), sin: () => sinDetalle(raicesDetalle()) }, me, others, items, camera, sendMsg, fx, stormAt: (t) => (room?.storm ? stormAt(t ?? now()) : null), selectSlot, setBuild, doInteract, findInteract, trySwing, tryShoot, updateSlots, renderer, scene, cons, pulsar, liberar, pausa, autos, golpes, castRay, mapa, hud,
  ruleta, empezarBaile, musica, musicaFondo, punteria, proyectiles, granadas, suministros, puestos, trampas3d, updateMe, eliminaciones, equipo,
  get ws() { return ws; }, get corte() { return corte; },
  get room() { return room; }, get world() { return world; }, get abriendo() { return abriendo; },
};

// "Unirme" en la lista de amigos (cuenta/panel.js) ya eligió la sala: entra directo, sin tocar otro botón
if (urlCode && sesion.cuenta && new URLSearchParams(location.search).has('amigo')) {
  history.replaceState(null, '', `${location.pathname}?sala=${urlCode}`); // al recargar no vuelve a entrar solo
  enter('join');
}
