// Pruebas de seguridad de cuentas y nombres: pavos infinitos, sesiones robadas, contraseñas a lo bruto y malas palabras.
// Uso: node tools/seguridad/cuentas.mjs  → tiene que terminar con "todo OK".
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Cuentas } from '../../servidor/cuentas.js';
import { nombreFeo, nombreLimpio } from '../../servidor/nombres.js';
import { ipDe } from '../../servidor/hosting.js';
import { levantar, cliente } from '../util_servidor.mjs';

let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-seg-'));
const RAROS = ['constructor', 'toString', '__proto__', 'hasOwnProperty'];

console.log('Malas palabras en los nombres');
{
  const feos = ['puto', 'PUTO', 'Puto123', 'elputoamo', 'pvto'.replace('v', 'u'), 'p.u.t.o', 'p_u_t_o', 'pu_to', 'puuutooo', 'put0', 'Pût0', 'h1j0deputa', 'laPUTAmadre', 'reputamadre', 'Culo', 'elCulo', 'culo_roto', 'kulo', 'c u l o', 'mierda', 'm13rd4',
    'pelotudo', 'b0lud0', 'conchudo', 'laconchadetumadre', 'pijas', 'la_pija', 'Verga', 'vergas12', 'forro', 'mogolico', 'mogólico', 'maricon', 'trolo', 'hdp', 'H.D.P', 'orto', 'Hitler', 'nazi', 'fuck', 'FuCkYou', 'n1gger', 'bitch', 'shit', 'dick', 'porno', 'violador', 'рutо' /* con letras cirílicas */, 'ｐｕｔｏ', 'pu\u200Bto', 'garcha', 'sorete', 'pajero'];
  const mal = feos.filter((n) => !nombreFeo(n));
  ok(!mal.length, `rechaza ${feos.length} nombres feos, con números, puntos, letras repetidas o parecidas ${mal.length ? '→ pasaron: ' + mal.join(', ') : ''}`);
  const buenos = ['Rafael', 'Rafa_1', 'Jugadora', 'Computadora', 'ElComputo', 'Diputado', 'Disputa', 'Reputacion', 'Calculo', 'Circulo', 'Articulo', 'Musculos', 'Ridiculo', 'Vehiculo', 'Penelope', 'Pijama', 'Pajarito', 'Vergara', 'Controla', 'Petrolero', 'Porto', 'Corto', 'Ortografia', 'Tomate', 'Recoger', 'Dickens', 'Yamashita',
    'Cockpit', 'Peacock', 'Violeta', 'Ana', 'Anonimo', 'Pera', 'Tetris', 'Mandarina', 'Nazareno', 'Ignacio', 'xXx_Dark_xXx', 'Pro2012', 'Juan Perez', 'Zoe 🦊', 'Ñandu', 'José', 'Agustina', 'Facundo', 'Assassin', 'Class', 'Grape', 'Terapista', 'Analia', 'Document', 'Cucumber', 'Negro', 'Kong', 'P1', 'Camila', 'Tito', 'Pachu', 'Gaston', 'Sebastian', 'Therapist', 'Coca', 'Pablo Dybala', 'Messi10'];
  const malos = buenos.filter((n) => nombreFeo(n));
  ok(!malos.length, `deja pasar ${buenos.length} nombres normales ${malos.length ? '→ rechazó: ' + malos.join(', ') : ''}`);
  ok(nombreLimpio('  Ra\u200Bfa\u202Eel\n<b>  X ') === 'Rafaelb X', `saca letras invisibles, saltos y < > (${JSON.stringify(nombreLimpio('  Ra\u200Bfa\u202Eel\n<b>  X '))})`);
  ok([...nombreLimpio('Z' + '\u0335\u0336\u0337'.repeat(20) + 'algo')].length <= 6, 'saca los acentos apilados (texto zalgo)');
  ok(nombreLimpio('🦊'.repeat(30)) === '🦊'.repeat(16) && nombreLimpio({}) === 'Jugador' && nombreLimpio('') === 'Jugador', 'corta a 16 letras sin partir un emoji, y sin nombre queda Jugador');
  ok(/^Jugador \d+$/.test(nombreLimpio('puto')), 'un invitado con mala palabra entra como "Jugador NN"');
}

console.log('Pavos y cuentas');
let t = Date.UTC(2026, 11, 23, 15);
const c = new Cuentas({ carpeta, ahora: () => t, log: { warn() {}, log() {} } });
{
  const r = await c.registrar('Tramposo', 'clave-larga-1'), u = c.usuario('tramposo');
  for (const k of RAROS) { try { c.abrirCaja(u, k); } catch { /* lo que importa es el saldo */ } }
  ok(u.pavos === 1000, `pedir una caja con un nombre interno de JavaScript no rompe el saldo (${u.pavos})`);
  for (const k of RAROS) { try { c.comprar(u, k); c.vender(u, k); c.equipar(u, k, k); c.equipar(u, 'personaje', k); c.contrato(u, [k, k, k, k, k]); } catch (e) { ok(false, `${k}: ${e.message}`); } }
  ok(u.pavos === 1000 && !u.skins.length, 'ni comprar, vender, equipar o entregar');
  ok(RAROS.every((k) => c.usuario(k) === null), 'esos nombres no son cuentas');
  ok(!(await c.registrar('constructor', 'clave-larga-1')).ok && !(await c.registrar('toString', 'clave-larga-1')).ok, 'y no se pueden registrar');
  ok(!(await c.registrar('Moderador', 'clave-larga-1')).ok && !(await c.registrar('admin', 'clave-larga-1')).ok, 'tampoco nombres que parecen del equipo del juego');
  const feo = await c.registrar('puto_amo', 'clave-larga-1');
  ok(!feo.ok && /nombre/i.test(feo.error), `una mala palabra no se puede registrar (${feo.error})`);
  ok(!(await c.registrar('Pepe', '123456')).ok && !(await c.registrar('Pepe22', 'pepe22')).ok, 'no acepta contraseñas de las primeras que se prueban');
  // cuentas viejas: siguen entrando
  c.datos.usuarios.puto_viejo = { ...structuredClone(u), usuario: 'Puto_viejo' };
  ok((await c.entrar('Puto_viejo', 'clave-larga-1')).ok, 'una cuenta vieja con nombre feo puede seguir entrando');
  ok(c.deToken(r.token) === u, 'y la sesión de siempre sigue valiendo');
  // saldo roto guardado por la trampa vieja
  c.datos.usuarios.roto = { ...structuredClone(u), usuario: 'Roto', pavos: NaN };
  await c.guardarYa();
  const c2 = new Cuentas({ carpeta, ahora: () => t, log: { warn() {} } });
  ok(c2.usuario('roto').pavos === 0 && c2.usuario('tramposo').pavos === 1000, 'un saldo que había quedado roto arranca en 0 y los demás no cambian');
}

console.log('Sesiones y contraseñas');
{
  // alguien registra el nombre del admin antes de que exista
  const ladron = await c.registrar('Jefa', 'clave-ladron');
  const adm = await c.asegurarAdmin('Jefa', 'clave-de-verdad');
  ok(adm.admin && !c.deToken(ladron.token), 'al darle admin a una cuenta se cierran las sesiones que tenía');
  const s = await c.entrar('Jefa', 'clave-de-verdad');
  await c.asegurarAdmin('Jefa', 'clave-de-verdad');
  ok(c.deToken(s.token)?.admin, 'reiniciar con la misma clave no cierra la sesión');
  await c.asegurarAdmin('Jefa2', 'otra-clave-1');
  ok(!c.usuario('jefa').admin && c.usuario('jefa2').admin, 'si cambia la cuenta admin, la anterior deja de serlo');

  const a = await c.registrar('Victima', 'clave-vieja-1'), u = c.usuario('victima');
  const robada = (await c.entrar('Victima', 'clave-vieja-1')).token;
  ok(!(await c.cambiarClave(u, 'mala', 'clave-nueva-1', a.token)).ok, 'cambiar la contraseña pide la actual');
  ok((await c.cambiarClave(u, 'clave-vieja-1', 'clave-nueva-1', a.token)).ok && c.deToken(a.token) === u && !c.deToken(robada), 'al cambiarla se cierran las otras sesiones y la propia sigue');
  ok(!(await c.entrar('Victima', 'clave-vieja-1')).ok && (await c.entrar('Victima', 'clave-nueva-1')).ok, 'la vieja ya no sirve');
  const jefa = c.usuario('jefa2');
  ok(!(await c.ponerClave(u, 'Jefa2', 'hackeada-1')).ok, 'una cuenta común no le pone contraseña a otra');
  ok((await c.ponerClave(jefa, 'Victima', 'clave-olvidada')).ok && !c.deToken(a.token) && (await c.entrar('Victima', 'clave-olvidada')).ok, 'el admin le pone una nueva a quien se la olvidó');
  for (let i = 0; i < 25; i++) await c.entrar('Victima', 'clave-olvidada');
  ok(Object.values(c.datos.sesiones).filter((x) => x.u === 'victima').length <= 10, 'cada cuenta guarda a lo sumo 10 sesiones');
}
await c.guardarYa();
fs.rmSync(carpeta, { recursive: true, force: true });

console.log('IP de verdad');
{
  const req = (h, dir = '10.0.0.1') => ({ headers: h, socket: { remoteAddress: dir } });
  ok(ipDe(req({ 'x-forwarded-for': '1.1.1.1', 'cf-connecting-ip': '2.2.2.2' }), {}) === '10.0.0.1', 'en una PC no se cree lo que diga el navegador');
  ok(ipDe(req({ 'x-forwarded-for': '1.1.1.1, 9.9.9.9', 'cf-connecting-ip': '2.2.2.2' }), { RENDER: 'true' }) === '2.2.2.2', 'en Render usa la que pone Cloudflare');
  ok(ipDe(req({ 'x-forwarded-for': '1.1.1.1, 9.9.9.9' }), { RENDER: 'true' }) === '1.1.1.1' && ipDe(req({}), { RENDER: 'true' }) === '10.0.0.1', 'y si no está, la primera de la lista');
}

console.log('Servidor');
const S = await levantar({ SF_ADMIN_USUARIO: 'Jefe', SF_ADMIN_CLAVE: 'clave-admin-9', RENDER: 'true' });
const pedir = async (ruta, cuerpo, { token, ip = '5.5.5.5' } = {}) => {
  const r = await fetch(`http://localhost:${S.PORT}/api/${ruta}`, { method: cuerpo ? 'POST' : 'GET', headers: { 'cf-connecting-ip': ip, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  return { status: r.status, ...(await r.json()) };
};
{
  // un curso entero detrás de la misma IP
  const curso = await Promise.all(Array.from({ length: 50 }, (_, i) => pedir('registro', { usuario: `Alumno${i}`, clave: `clave-alumno-${i}` })));
  ok(curso.every((r) => r.ok), `50 chicos de la misma escuela se registran a la vez (${curso.filter((r) => r.ok).length} de 50)`);
  const entran = await Promise.all(curso.map((_, i) => pedir('entrar', { usuario: `Alumno${i}`, clave: `clave-alumno-${i}` })));
  ok(entran.every((r) => r.ok), `y entran a la vez (${entran.filter((r) => r.ok).length} de 50)`);
  let frenado = 0;
  for (let i = 0; i < 20; i++) if ((await pedir('entrar', { usuario: 'Jefe', clave: `prueba${i}` }, { ip: '6.6.6.6' })).status === 429) frenado++;
  ok(frenado >= 10, `probar contraseñas a lo bruto se frena (${frenado} de 20)`);
  ok((await pedir('entrar', { usuario: 'Jefe', clave: 'clave-admin-9' }, { ip: '7.7.7.7' })).ok, 'sin dejar afuera al dueño desde otra conexión');
  ok((await pedir('entrar', { usuario: 'Alumno1', clave: 'clave-alumno-1' }, { ip: '6.6.6.6' })).ok, 'ni a los demás de esa misma conexión');
  let de = 0;
  for (let i = 0; i < 60; i++) if ((await pedir('entrar', { usuario: 'Alumno2', clave: `x${i}` }, { ip: `8.8.8.${i}` })).status === 429) de++;
  ok(de >= 15, `cambiar de IP en cada intento también se frena (${de} de 60)`);

  const tk = entran[3].token, adm = (await pedir('entrar', { usuario: 'Jefe', clave: 'clave-admin-9' }, { ip: '7.7.7.7' })).token;
  for (const [ruta, cuerpo] of [['admin/usuarios'], ['admin/usuario?u=Jefe'], ['admin/dar', { usuario: 'Alumno3', pavos: 1e6 }], ['admin/quitar', { usuario: 'Alumno4', skin: 'x' }], ['admin/clave', { usuario: 'Jefe', clave: 'hackeada-1' }]]) {
    const r = await pedir(ruta, cuerpo, { token: tk });
    ok(r.status === 403, `una cuenta común no puede usar ${ruta} (${r.status})`);
  }
  await pedir('cajas/abrir', { caja: 'constructor' }, { token: tk });
  ok((await pedir('cuenta', null, { token: tk })).cuenta.pavos === 1000, 'la trampa de la caja no anda por la web');
  ok((await pedir('clave', { actual: 'clave-alumno-3', nueva: 'clave-nueva-33' }, { token: tk })).ok, 'POST /api/clave cambia la propia');
  ok((await pedir('admin/clave', { usuario: 'Alumno4', clave: 'nueva-del-admin' }, { token: adm })).ok && (await pedir('entrar', { usuario: 'Alumno4', clave: 'nueva-del-admin' })).ok, 'POST /api/admin/clave le pone una a otro');
  const h = (await fetch(`http://localhost:${S.PORT}/`)).headers;
  ok(h.get('x-content-type-options') === 'nosniff' && h.get('x-frame-options') === 'SAMEORIGIN' && !!h.get('referrer-policy'), 'la página manda los encabezados de seguridad');

  const a = await cliente(S.PORT);
  a.send({ t: 'create', name: 'p.u.t.o' });
  const w = await a.hasta((m) => m.t === 'welcome');
  ok(/^Jugador \d+$/.test(w.room.players[0].name), `en la sala un invitado con mala palabra aparece como ${w.room.players[0].name}`);
  a.ws.close();
  ok(S.vivo && !S.salida.includes('Error'), 'sin errores en la consola' + (S.salida.match(/Error[\s\S]{0,300}/)?.[0] || ''));
}
S.cerrar();
console.log(fallas ? `\n${fallas} FALLAS` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
