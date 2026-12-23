// Pruebas de los bailes: catálogo, clips del GLB, música, ruleta de la cuenta, tienda, y el baile por red.
// Uso: node tools/bailes/pruebas.mjs
// 1) catálogo (public/js/skins.js) y clips de public/models/animaciones_bailes.glb (nombres y duración, leyendo el JSON
//    del GLB): cada baile tiene su clip y la duración cierra justo con los tiempos del tema (así la música no se corre)
// 2) música (public/js/musica.js): mismo tempo que el baile, compases completos, notas que existen
// 3) ruleta en la cuenta (servidor/cuentas.js equiparBaile): lugares, cambiar de lugar, vaciar, vender, validación
// 4) tienda (public/js/tienda.js): siempre hay un baile en los diarios y la Caja Fiesta solo da bailes
// 5) el servidor de verdad (server.js en otro puerto): el baile que manda un jugador lo ven los demás, solo si lo
//    tiene en la ruleta; los bots salen con bailes
// Las pruebas en el navegador (ruleta con B, clips cargados, baile visible para el otro) están en pruebas_navegador.mjs.
import { abrir } from '../util_servidor.mjs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';
import { Cuentas } from '../../servidor/cuentas.js';
import { SKIN, SKINS, PRECIOS, precio, equipoValido, EQUIPO_INICIAL, RANURAS_BAILE, clipBaile, baileValido, puesta, TIPOS, ORDEN_TIPOS } from '../../public/js/skins.js';
import { CAJA, poolCaja, rotacion, rng } from '../../public/js/tienda.js';
import { TEMAS, eventos, frecuencia } from '../../public/js/musica.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : 'FALLA', m); if (!c) fallas++; };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sf-bailes-'));
const BAILES = SKINS.filter((s) => s.tipo === 'baile');

// clips de un GLB: { nombre: duración en segundos } (la duración es el máximo de los tiempos de sus canales)
function clipsDe(archivo) {
  const b = fs.readFileSync(path.join(RAIZ, 'public/models', archivo));
  const largo = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + largo).toString('utf8'));
  const out = {};
  for (const a of json.animations || []) out[a.name] = Math.max(...a.samplers.map((s) => json.accessors[s.input].max[0]));
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
console.log('Catálogo');
{
  ok(TIPOS.baile && ORDEN_TIPOS.includes('baile'), 'los bailes son un tipo de la tienda y del casillero');
  ok(BAILES.length >= 10, `hay ${BAILES.length} bailes`);
  ok(BAILES.filter((s) => s.gratis).map((s) => s.id).join() === 'paso_basico', 'el único gratis es el paso básico');
  ok([0, 1, 2, 3, 4].every((r) => BAILES.some((s) => s.rareza === r)), 'hay bailes de todas las rarezas');
  ok(BAILES.every((s) => s.gratis || precio(s) === PRECIOS.baile[s.rareza]) && PRECIOS.baile.every((p, i, l) => !i || p > l[i - 1]), 'cada rareza cuesta más que la anterior');
  ok(BAILES.every((s) => s.clip && s.bpm > 60 && s.bpm < 200 && s.foto >= 0 && s.foto <= 1 && s.nombre && s.desc), 'todos tienen clip, tempo, cuadro para la foto, nombre y descripción');
  ok(new Set(BAILES.map((s) => s.clip)).size === BAILES.length, 'cada baile tiene su propio clip');
  ok(EQUIPO_INICIAL.bailes.length === RANURAS_BAILE && EQUIPO_INICIAL.bailes[0] === 'paso_basico' && Object.isFrozen(EQUIPO_INICIAL.bailes), 'la ruleta inicial tiene 6 lugares con el paso básico (y no se puede modificar)');
  ok(clipBaile('cumbia') === 'Cumbia' && clipBaile('paso_basico') === 'Baile' && clipBaile(true) === 'Baile' && !clipBaile(false) && !clipBaile('recluta'), 'clipBaile da el clip del baile (true es el paso básico)');
}

console.log('Clips de los bailes (GLB)');
{
  const nuevos = clipsDe('animaciones_bailes.glb');
  const todos = { ...clipsDe('personaje.glb'), ...clipsDe('animaciones_armas.glb'), ...clipsDe('animaciones_caida.glb'), ...nuevos };
  ok(BAILES.every((s) => todos[s.clip] > 0), `todos los bailes tienen su clip (${BAILES.map((s) => s.clip).join(', ')})`);
  ok(Object.keys(nuevos).every((n) => BAILES.some((s) => s.clip === n)), 'animaciones_bailes.glb no trae clips que no se usen');
  const peso = fs.statSync(path.join(RAIZ, 'public/models/animaciones_bailes.glb')).size;
  ok(peso < 600 * 1024, `animaciones_bailes.glb pesa ${Math.round(peso / 1024)} KB (comprimido con meshopt)`);
  for (const s of BAILES) {
    const dur = todos[s.clip];
    const tiempos = dur * s.bpm / 60;
    const tema = 4 * TEMAS[s.id].compases; // el tema es de compases de 4 tiempos
    // la vuelta del baile dura un número entero de tiempos y entra justa en la vuelta del tema
    const enteros = Math.abs(tiempos - Math.round(tiempos)) < 0.05 && Math.abs(tema / Math.round(tiempos) - Math.round(tema / Math.round(tiempos))) < 1e-9;
    ok(enteros, `${s.nombre}: ${dur.toFixed(2)} s a ${s.bpm} bpm = ${tiempos.toFixed(2)} tiempos, el tema da ${tema}`);
  }
}

console.log('Música');
{
  ok(BAILES.every((s) => TEMAS[s.id]), 'cada baile tiene su tema');
  ok(Object.keys(TEMAS).every((id) => SKIN[id]?.tipo === 'baile'), 'no hay temas de bailes que no existen');
  for (const s of BAILES) {
    const T = TEMAS[s.id];
    const pasos = 16 * T.compases;
    const perc = ['bombo', 'caja', 'palmas', 'hat', 'platillo', 'tom', 'guiro'].filter((k) => T[k]);
    const pistasBien = (T.pistas || []).every((p) => p.notas.every((c) => c.trim().split(/\s+/).length === 16));
    const notasBien = (T.pistas || []).every((p) => p.notas.join(' ').split(/\s+/).every((f) => f === '-' || f === '.' || f.split('+').every((n) => frecuencia(n) > 20)));
    const ev = eventos(s.id);
    ok(T.bpm === s.bpm && perc.every((k) => pasos % T[k].length === 0) && pistasBien && notasBien && ev.ev.some((e) => e.length) && ev.pasos === pasos,
      `${s.nombre}: ${T.bpm} bpm como el baile, compases de 16 pasos y notas válidas`);
  }
}

console.log('Ruleta en la cuenta');
{
  const carpeta = tmp();
  const c = new Cuentas({ carpeta, rand: rng(5), log: { warn() {} } });
  const r = await c.registrar('Bailarina', 'secreto123');
  const u = c.deToken(r.token);
  const eq = () => c.publica(u).equipo.bailes;
  ok(JSON.stringify(eq()) === JSON.stringify(EQUIPO_INICIAL.bailes), 'una cuenta nueva tiene el paso básico en la ruleta');
  ok(!c.equipar(u, 'baile', 'cumbia').ok, 'no se puede poner un baile que no tenés');
  for (const id of ['cumbia', 'twist', 'trompo', 'disco', 'ola', 'rockero', 'malambo']) c.darSkin(u, id);
  ok(c.equipar(u, 'baile', 'cumbia').ok && eq()[1] === 'cumbia', 'sin lugar elegido va al primer lugar libre');
  ok(c.equipar(u, 'baile', 'cumbia').ok && eq().filter((x) => x === 'cumbia').length === 1, 'ponerlo de nuevo no lo repite');
  ok(c.equipar(u, 'baile', 'trompo', 4).ok && eq()[4] === 'trompo', 'se puede elegir el lugar');
  ok(c.equipar(u, 'baile', 'trompo', 1).ok && eq()[1] === 'trompo' && eq()[4] === 'cumbia', 'ponerlo en otro lugar cambia los dos de lugar');
  ok(c.equipar(u, 'baile', null, 4).ok && eq()[4] === null, 'se puede vaciar un lugar');
  ok(!c.equipar(u, 'baile', 'twist', 6).ok && !c.equipar(u, 'baile', 'twist', -1).ok && !c.equipar(u, 'baile', 'recluta').ok && !c.equipar(u, 'baile', null).ok, 'lugares que no existen, algo que no es un baile o vaciar sin decir cuál: error');
  ok(!c.equipar(u, 'bailes', ['trompo']).ok, 'no se puede mandar la ruleta entera por el tipo de skin');
  for (const id of ['twist', 'disco', 'ola', 'rockero']) c.equipar(u, 'baile', id);
  ok(eq().every(Boolean) && new Set(eq()).size === RANURAS_BAILE, `la ruleta se llena con 6 distintos (${eq().join(', ')})`);
  c.equipar(u, 'baile', 'malambo');
  ok(eq()[0] === 'malambo' && eq().length === RANURAS_BAILE, 'con la ruleta llena, uno nuevo va al primer lugar');
  ok(puesta(c.publica(u).equipo, SKIN.malambo) && !puesta(c.publica(u).equipo, SKIN.paso_basico), 'puesta() sabe qué bailes están en la ruleta');
  const vendido = c.vender(u, 'twist');
  ok(vendido.ok && !eq().includes('twist') && eq().length === RANURAS_BAILE, 'al vender un baile sale de la ruleta');
  ok(!c.vender(u, 'paso_basico').ok, 'el paso básico no se vende');
  ok(EQUIPO_INICIAL.bailes[0] === 'paso_basico' && EQUIPO_INICIAL.bailes.slice(1).every((x) => x === null), 'la ruleta inicial compartida no cambió');
  // equipo guardado con basura (versión vieja o archivo tocado a mano)
  const raro = equipoValido({ personaje: 'recluta', bailes: ['cumbia', 'cumbia', 'xx', 'recluta', null, null, 'twist'] }, (id) => id === 'cumbia');
  ok(JSON.stringify(raro.bailes) === JSON.stringify(['cumbia', null, null, null, null, null]), 'una ruleta con basura (repetidos, de más, ajenos, que no son bailes) se limpia lugar por lugar');
  ok(JSON.stringify(equipoValido({ personaje: 'recluta' }).bailes) === JSON.stringify(EQUIPO_INICIAL.bailes), 'un equipo de antes de los bailes recibe la ruleta inicial');
  // reinicio: la ruleta queda guardada
  c.guardarYa();
  const c2 = new Cuentas({ carpeta, log: { warn() {} } });
  await c2.cargar?.();
  ok(JSON.stringify(c2.publica(c2.usuario('Bailarina')).equipo.bailes) === JSON.stringify(eq()), 'la ruleta se guarda en la cuenta');
  fs.rmSync(carpeta, { recursive: true, force: true });
}

console.log('Tienda');
{
  let siempre = true;
  for (let i = 0; i < 300; i++) if (!rotacion(1000 + i).diarios.some((id) => SKIN[id].tipo === 'baile')) siempre = false;
  ok(siempre, 'en 300 días seguidos siempre hay un baile en los diarios');
  const f = CAJA.fiesta;
  ok(f && poolCaja(f).length === BAILES.length - 1 && poolCaja(f).every((s) => s.tipo === 'baile'), `la ${f?.nombre} solo da bailes (los ${BAILES.length - 1} que no son gratis)`);
}

console.log('baileValido (servidor)');
{
  const eq = { ...EQUIPO_INICIAL, bailes: ['paso_basico', 'cumbia', null, null, null, null] };
  ok(baileValido(eq, 'cumbia') === 'cumbia', 'un baile de tu ruleta pasa');
  ok(baileValido(eq, 'trompo') === false, 'uno que no está en tu ruleta no');
  ok(baileValido(EQUIPO_INICIAL, 'paso_basico') === 'paso_basico' && baileValido(null, true) === 'paso_basico', 'el paso básico siempre (true de los clientes viejos también)');
  ok([false, 0, null, undefined, 'recluta', 'xx', 5, {}, ['cumbia']].every((b) => baileValido(eq, b) === false), 'cualquier otra cosa: no baila');
}

// ---------------------------------------------------------------------------------------------------------------
console.log('Servidor (el baile por red)');
const PORT = 3990 + Math.floor(Math.random() * 9);
const datos = tmp();
const BASE = `http://127.0.0.1:${PORT}`;
function arrancar() {
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: datos, SF_ADMIN_USUARIO: 'Admin', SF_ADMIN_CLAVE: 'clave-admin-123', SF_LIMITE_LOGIN: '1000' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((res, rej) => {
    let out = '';
    srv.stdout.on('data', (d) => { out += d; if (out.includes('Salto Final en')) res(srv); });
    srv.stderr.on('data', (d) => { out += d; });
    srv.on('exit', () => rej(new Error(`el servidor se cerró:\n${out}`)));
  });
}
const pedir = async (metodo, ruta, cuerpo, token) => {
  const r = await fetch(BASE + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  return { status: r.status, ...(await r.json()) };
};
const srv = await arrancar();
try {
  const reg = await pedir('POST', '/api/registro', { usuario: 'Bailarin', clave: 'mi-clave-1' });
  const tk = reg.token;
  const adm = await pedir('POST', '/api/entrar', { usuario: 'admin', clave: 'clave-admin-123' });
  await pedir('POST', '/api/admin/dar', { usuario: 'bailarin', skin: 'cumbia' }, adm.token);
  const eqp = await pedir('POST', '/api/equipar', { tipo: 'baile', id: 'cumbia', ranura: 2 }, tk);
  ok(eqp.ok && eqp.cuenta.equipo.bailes[2] === 'cumbia', 'POST /api/equipar pone el baile en el lugar pedido de la ruleta');
  ok((await pedir('POST', '/api/equipar', { tipo: 'baile', id: 'trompo' }, tk)).status === 403, 'un baile que no tenés: 403');

  const conectar = () => new Promise((res) => { const w = new WebSocket(`ws://127.0.0.1:${PORT}`); w.msgs = []; w.on('message', (d) => w.msgs.push(...abrir(JSON.parse(d)))); w.on('open', () => res(w)); });
  const esperar = async (w, f, ms = 3000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = w.msgs.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 30)); } return null; };
  const a = await conectar();
  a.send(JSON.stringify({ t: 'create', name: 'x', token: tk }));
  const wa = await esperar(a, (m) => m.t === 'welcome');
  ok(wa.room.players.find((p) => p.id === wa.id).sk.bailes[2] === 'cumbia', 'en la sala el jugador lleva su ruleta');
  const b = await conectar();
  b.send(JSON.stringify({ t: 'join', code: wa.room.code, name: 'Invitado' }));
  const wb = await esperar(b, (m) => m.t === 'welcome');
  a.send(JSON.stringify({ t: 'bots', total: 4, dif: 'facil' }));
  a.send(JSON.stringify({ t: 'start' }));
  const ms = await esperar(a, (m) => m.t === 'matchStart', 5000);
  const bots = ms.room.players.filter((p) => p.bot);
  ok(bots.length && bots.every((p) => JSON.stringify(equipoValido(p.sk).bailes) === JSON.stringify(p.sk.bailes) && p.sk.bailes.filter(Boolean).length === RANURAS_BAILE),
    'los bots salen con una ruleta de 6 bailes');
  await esperar(a, (m) => m.t === 'phase' && m.phase === 'playing', 6000);
  a.send(JSON.stringify({ t: 'jump' }));
  b.send(JSON.stringify({ t: 'jump' }));
  await new Promise((r) => setTimeout(r, 250));
  const estado = (w, bv) => w.send(JSON.stringify({ t: 'state', p: [10, 5, 10], r: 0, s: 'ground', b: bv }));
  const recibe = async (w, de, bv) => {
    w.msgs.length = 0;
    estado(de === wa.id ? a : b, bv);
    const m = await esperar(w, (x) => x.t === 'state' && x.id === de, 2000);
    return m ? m.b || false : 'nada'; // el servidor no manda b cuando es false (compactarEstado)
  };
  ok(await recibe(b, wa.id, 'cumbia') === 'cumbia', 'el otro jugador ve el baile que está en tu ruleta (cumbia)');
  ok(await recibe(b, wa.id, 'trompo') === false, 'uno que no tenés no le llega a nadie');
  ok(await recibe(b, wa.id, false) === false, 'sin bailar: false');
  ok(await recibe(a, wb.id, 'cumbia') === false && await recibe(a, wb.id, 'paso_basico') === 'paso_basico', 'un invitado solo puede bailar el paso básico');
  ok(await recibe(a, wb.id, true) === 'paso_basico', 'true (cliente viejo) llega como el paso básico');
  a.close(); b.close();
} catch (e) {
  console.error(e);
  fallas++;
} finally {
  if (srv.exitCode === null) { srv.kill('SIGTERM'); await new Promise((r) => srv.on('exit', r)); }
  fs.rmSync(datos, { recursive: true, force: true });
}

console.log(fallas ? `\n${fallas} FALLAS` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
