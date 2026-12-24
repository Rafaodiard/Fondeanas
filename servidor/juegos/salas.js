// Salas por código para los juegos de la portada (los que viven en /juegos/<id>/). Fortnine tiene las suyas en
// server.js. Acá está lo que se repite en todos: crear, unirse, partida rápida, anfitrión, chat, volver después de un
// corte, bots sin conexión y límites de mensajes. Las reglas de cada juego vienen en un objeto `juego`:
//
//   max                      cuántos entran por sala, contando bots
//   maxPersonas              (opcional) cuántas personas; si no, `max`
//   mensajesPorSegundo       (opcional) límite por conexión (60 por defecto)
//   alCrear(sala)            preparar sala.datos
//   alEntrar(sala, j, msg)   entró alguien (j.datos para lo suyo). msg es su mensaje de entrada
//   alSalir(sala, j)         se fue del todo (ya no está en sala.jugadores)
//   alAusentar(sala, j)      se le cortó y puede volver (opcional)
//   alVolver(sala, j)        volvió después de un corte (opcional)
//   alCerrar(sala)           no queda ninguna persona: soltar temporizadores (opcional)
//   mensaje(sala, j, msg)    cualquier mensaje que no sea de los de acá
//   binario(sala, j, buf)    mensajes binarios (opcional)
//   publico(sala)            lo propio del juego que ven todos en 'sala'
//   publicoJugador(j, sala)  lo propio de cada jugador que ven todos
//   foto(sala, j)            (opcional) estado completo para quien entra o vuelve con la partida empezada
//   enPartida(sala)          true mientras se juega: a quien se le corta se le guarda el lugar
//   admite(sala, rapida)     (opcional) motivo por el que ahora no se puede entrar, o null (rapida: buscando partida rápida)
//
// Pavos: crearSalas devuelve premiar(sala, j, { partida, puesto, detras }) para llamar una vez por persona al terminar.
//   partida  número o texto que cambia en cada partida (la misma no paga dos veces)
//   puesto   1 = ganó
//   detras   los jugadores (bots incluidos) que quedaron atrás
// Lo que se gana sale de premioJuego (public/js/tienda.js); se guarda en la cuenta y le llega un 'pavos'. A un bot o a un
// invitado no le hace nada (null).
//
// Mensajes del cliente: crear, unirse {codigo}, rapida, volver {codigo, vuelta}, chat {texto}, ping {c}, salir.
// Mensajes del servidor: hola {id, vuelta, sala, foto}, sala {sala}, chat, ausente {id, si}, error, noVuelve, pong {c, s},
// pavos {ganados, detalle: [[texto, pavos]…], tope, pavos, cuenta}, cuenta {cuenta} (cambió: compró, equipó…).
import crypto from 'crypto';
import { gastar, seguro, texto } from '../validar.js';
import { JUEGOS } from '../../public/portada/juegos.js';
import { nombreDeCuenta, nombreLimpio } from '../nombres.js';

export const COLORES = ['#ff5a5f', '#3fa7ff', '#ffd23f', '#5ad65a', '#c77dff', '#ff9f1c', '#2ec4b6', '#f15bb5',
  '#9b5de5', '#00bbf9', '#fee440', '#00f5d4', '#e76f51', '#8ac926', '#ff006e', '#8338ec'];
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GRACIA_MS = 25000; // cuánto se le guarda el lugar a quien se le cortó en plena partida
const CORTE = new Set([1006, 4000]); // se perdió sin avisar / el cliente dejó de recibir y se reconecta
const ATASCADO = 64 * 1024; // bytes sin salir: a esa conexión no se le suman más posiciones, que ya van a ser viejas

export const mandar = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(Buffer.isBuffer(msg) ? msg : JSON.stringify(msg)); };

export class Sala {
  constructor(codigo, juego) {
    Object.assign(this, { codigo, juego, jugadores: new Map(), anfitrion: null, abierta: false, datos: {}, nacio: Date.now() });
  }

  get lista() { return [...this.jugadores.values()]; }
  get personas() { return this.lista.filter((j) => !j.bot); }
  get bots() { return this.lista.filter((j) => j.bot); }

  a(j, msg) { mandar(j.ws, msg); }
  /** A todos los conectados. `apurado`: posiciones, que se saltean a quien tiene la conexión atascada. */
  todos(msg, menosId = null, apurado = false) {
    const data = Buffer.isBuffer(msg) ? msg : JSON.stringify(msg);
    for (const j of this.jugadores.values()) {
      if (j.id === menosId || !j.ws || j.ws.readyState !== 1 || (apurado && j.ws.bufferedAmount > ATASCADO)) continue;
      j.ws.send(data);
    }
  }
  publicoJugador(j) {
    return { id: j.id, nombre: j.nombre, color: j.color, sk: j.sk, ...(j.bot ? { bot: true } : {}), ...(j.cuenta ? { cuenta: true } : {}), ...(j.ausente ? { ausente: true } : {}), ...this.juego.publicoJugador?.(j, this) };
  }
  publico() {
    return { codigo: this.codigo, anfitrion: this.anfitrion, abierta: this.abierta, max: this.juego.max, jugadores: this.lista.map((j) => this.publicoJugador(j)), ...this.juego.publico?.(this) };
  }
  avisar() { this.todos({ t: 'sala', sala: this.publico() }); }
}

/** Las salas de un juego. Devuelve lo que necesita server.js: conectar(ws) y estado() para /salud. */
export function crearSalas(juego, { cuentas = null } = {}) {
  const salas = new Map();
  let proximo = 1, conectados = 0;

  function codigoNuevo() {
    let c;
    do c = Array.from({ length: 5 }, () => LETRAS[crypto.randomInt(LETRAS.length)]).join(''); while (salas.has(c));
    return c;
  }
  function crear(abierta) {
    const sala = new Sala(codigoNuevo(), juego);
    sala.abierta = abierta;
    salas.set(sala.codigo, sala);
    juego.alCrear?.(sala);
    return sala;
  }
  const color = (sala) => { const usados = new Set(sala.lista.map((j) => j.color)); return COLORES.find((c) => !usados.has(c)) || COLORES[sala.jugadores.size % COLORES.length]; };
  function motivoNo(sala, rapida = false) {
    if (sala.personas.length >= (juego.maxPersonas ?? juego.max)) return 'La sala está llena.';
    return juego.admite?.(sala, rapida) || null;
  }

  // Un bot es un jugador sin conexión (ws null): no se le manda nada. Si la sala está llena no entra (null).
  function agregarBot(sala, { nombre = 'Bot', sk = null, datos = {} } = {}) {
    if (sala.jugadores.size >= juego.max) return null;
    const j = { id: proximo++, ws: null, bot: true, vuelta: null, ausente: 0, nombre, color: color(sala), cuenta: null, sk, datos };
    sala.jugadores.set(j.id, j);
    return j;
  }
  function sacar(sala, j) {
    if (!sala.jugadores.delete(j.id)) return;
    clearTimeout(j.gracia);
    if (j.bot) return;
    const quedan = sala.personas;
    if (!quedan.length) { salas.delete(sala.codigo); juego.alCerrar?.(sala); return; } // sin personas la sala se cierra, aunque haya bots
    if (sala.anfitrion === j.id) sala.anfitrion = (quedan.find((p) => p.ws) || quedan[0]).id;
    juego.alSalir?.(sala, j);
    sala.avisar();
  }
  function ausentar(sala, j) {
    j.ws = null; j.ausente = Date.now();
    if (sala.anfitrion === j.id) { const otro = sala.personas.find((p) => p.ws); if (otro) sala.anfitrion = otro.id; }
    juego.alAusentar?.(sala, j);
    sala.todos({ t: 'ausente', id: j.id, si: true });
    sala.avisar();
    j.gracia = setTimeout(seguro('gracia', () => { if (!j.ws) sacar(sala, j); }), GRACIA_MS);
    j.gracia.unref?.();
  }

  // ---------- cuentas ----------
  function premiar(sala, j, { partida, puesto, detras = [] }) {
    const u = !j.bot && j.cuenta && cuentas?.usuario(j.cuenta);
    if (!u || j.premiada === partida) return null;
    j.premiada = partida;
    // otra pestaña con la misma cuenta no es un rival
    const rivales = detras.filter((r) => r !== j && (r.bot || r.cuenta !== j.cuenta)), bots = rivales.filter((r) => r.bot).length;
    const r = cuentas.premiarJuego(u, { juego: juego.id, nombre: JUEGOS.find((x) => x.id === juego.id)?.nombre, puesto, bots, personas: rivales.length - bots });
    sala.a(j, { t: 'pavos', ganados: r.total, detalle: r.detalle, tope: r.tope, pavos: u.pavos, cuenta: cuentas.publica(u) });
    return r;
  }
  /** Cambió una cuenta (compró, equipó…): se le avisa y, si no están jugando, los demás ven el traje nuevo. */
  function cambioCuenta(cuenta) {
    const u = cuentas?.usuario(cuenta);
    if (!u) return;
    for (const sala of salas.values()) for (const j of sala.personas) {
      if (j.cuenta !== cuenta) continue;
      const c = cuentas.publica(u);
      sala.a(j, { t: 'cuenta', cuenta: c });
      if (!juego.enPartida?.(sala) && JSON.stringify(j.sk) !== JSON.stringify(c.equipo)) { j.sk = c.equipo; sala.avisar(); }
    }
  }
  /** Las cuentas que están en una sala: [cuenta, { sala, entra }] */
  const lugares = () => [...salas.values()].flatMap((s) => { const l = { sala: s.codigo, entra: !motivoNo(s) }; return s.personas.filter((j) => j.cuenta).map((j) => [j.cuenta, l]); });

  function conectar(ws) {
    let sala = null, j = null;
    const mensajes = {}, chat = {}, entradas = {};
    conectados++;
    const hola = (volvio) => mandar(ws, { t: 'hola', id: j.id, vuelta: j.vuelta, volvio, s: Date.now(), sala: sala.publico(), foto: juego.foto?.(sala, j) ?? null });

    function entrar(msg) {
      if (sala) return;
      if (!gastar(entradas, Date.now(), 0.5, 6)) return mandar(ws, { t: 'error', error: 'Esperá un momento y probá de nuevo.' });
      let destino;
      if (msg.t === 'crear') destino = crear(false);
      else if (msg.t === 'rapida') {
        // la sala abierta con más gente donde todavía se puede entrar
        destino = [...salas.values()].filter((s) => s.abierta && !motivoNo(s, true)).sort((a, b) => b.personas.length - a.personas.length)[0] || crear(true);
      } else {
        destino = salas.get(texto(msg.codigo, 12).toUpperCase().trim());
        if (!destino) return mandar(ws, { t: 'error', error: 'No existe una sala con ese código.' });
        const no = motivoNo(destino);
        if (no) return mandar(ws, { t: 'error', error: no });
      }
      // con sesión iniciada el nombre es el de la cuenta y trae sus skins; un invitado no puede usar el nombre de otro
      const cu = cuentas?.deToken(texto(msg.token, 200) || undefined);
      let nombre = nombreLimpio(msg.nombre);
      if (cu) nombre = nombreDeCuenta(cu.usuario);
      else if (cuentas?.usuario(nombre)) nombre = `${nombre.slice(0, 15)}*`;
      sala = destino;
      // si estaba completa con bots, uno le deja el lugar
      if (sala.jugadores.size >= juego.max) { const b = sala.bots.pop(); if (b) { sacar(sala, b); juego.alSalir?.(sala, b); } }
      j = { id: proximo++, ws, bot: false, vuelta: crypto.randomBytes(12).toString('hex'), ausente: 0, nombre, color: color(sala), cuenta: cu ? cu.usuario.toLowerCase() : null, sk: cu ? cuentas.publica(cu).equipo : null, datos: {} };
      sala.jugadores.set(j.id, j);
      sala.anfitrion ??= j.id;
      juego.alEntrar?.(sala, j, msg);
      hola(false);
      sala.todos({ t: 'sala', sala: sala.publico() }, j.id);
    }
    function volver(msg) {
      if (sala) return;
      const s = salas.get(texto(msg.codigo, 12)), clave = texto(msg.vuelta, 40);
      const p = clave && s?.personas.find((q) => q.vuelta === clave);
      if (!p) return mandar(ws, { t: 'noVuelve' });
      sala = s; j = p;
      const vieja = p.ws;
      clearTimeout(p.gracia);
      p.ws = ws; p.ausente = 0;
      if (vieja && vieja !== ws) vieja.terminate(); // la conexión anterior seguía a medio cerrar
      juego.alVolver?.(sala, j);
      hola(true);
      sala.todos({ t: 'ausente', id: j.id, si: false }, j.id);
      sala.avisar();
    }

    ws.on('error', () => ws.terminate());
    ws.on('message', seguro(`${juego.id}: mensaje`, (raw, esBinario) => {
      if (!gastar(mensajes, Date.now(), juego.mensajesPorSegundo || 60, 180)) return;
      if (esBinario) { if (sala && j?.ws === ws) juego.binario?.(sala, j, raw); return; }
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (typeof msg !== 'object' || !msg || typeof msg.t !== 'string') return;
      if (msg.t === 'ping') return mandar(ws, { t: 'pong', c: msg.c, s: Date.now() });
      if (msg.t === 'crear' || msg.t === 'unirse' || msg.t === 'rapida') return entrar(msg);
      if (msg.t === 'volver') return volver(msg);
      if (!sala || j.ws !== ws) return;
      if (msg.t === 'salir') { const s = sala, q = j; sala = null; j = null; q.ws = null; return sacar(s, q); }
      if (msg.t === 'chat') {
        const tx = texto(msg.texto, 120).trim();
        if (tx && gastar(chat, Date.now(), 1, 5)) sala.todos({ t: 'chat', id: j.id, nombre: j.nombre, texto: tx });
        return;
      }
      juego.mensaje?.(sala, j, msg);
    }));
    ws.on('close', seguro(`${juego.id}: desconexión`, (codigo) => {
      conectados--;
      if (!sala || j.ws !== ws) return; // no había entrado, o ya volvió por otra conexión
      if (CORTE.has(codigo) && juego.enPartida?.(sala)) ausentar(sala, j); else sacar(sala, j);
    }));
  }

  return { salas, conectar, agregarBot, sacar, premiar, cambioCuenta, lugares, estado: () => ({ salas: salas.size, conectados }) };
}
