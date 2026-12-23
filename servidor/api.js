// API HTTP de cuentas y tienda (JSON). La usa el menú del juego (public/js/menu.js).
//   POST /api/registro {usuario, clave}        POST /api/entrar {usuario, clave}        POST /api/salir
//   GET  /api/cuenta                           POST /api/equipar {tipo, id, ranura?}
//   POST /api/tienda/comprar {id}              POST /api/tienda/reroll                   POST /api/vender {id}
//   POST /api/tienda/pirata (reclama un acceso a la tienda pirata: 14 días todo gratis)
//   POST /api/cajas/abrir {caja}               POST /api/apuestas/moneda {monto, lado}   POST /api/apuestas/contrato {ids}
//   GET  /api/admin/usuarios?q=                GET  /api/admin/usuario?u=
//   POST /api/admin/dar {usuario, pavos?, skin?, pirata?}   POST /api/admin/quitar {usuario, skin}
//   /api/amigos y /api/amigos/… están en servidor/amigos.js
//   POST /api/clave {actual, nueva} (la propia)            POST /api/admin/clave {usuario, clave} (a quien se la olvidó)
// La sesión va en el encabezado Authorization: Bearer <token>.
import { saturado } from './cuentas.js';
import { ipDe } from './hosting.js';

const LIMITE_CUERPO = 8 * 1024;

function responder(res, codigo, obj) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function leerCuerpo(req) {
  return new Promise((ok) => {
    let tam = 0, grande = false;
    const partes = [];
    req.on('data', (c) => {
      tam += c.length;
      if (tam > LIMITE_CUERPO) { grande = true; partes.length = 0; if (tam > LIMITE_CUERPO * 32) req.destroy(); return; } // se descarta el resto sin guardarlo
      partes.push(c);
    });
    req.on('end', () => {
      if (grande) return ok(null);
      if (!partes.length) return ok({});
      try { const j = JSON.parse(Buffer.concat(partes).toString('utf8')); ok(j && typeof j === 'object' ? j : null); } catch { ok(null); }
    });
    req.on('error', () => ok(null));
  });
}

// Cuenta pedidos por clave en una ventana de tiempo: devuelve false cuando se pasa de `max`.
function limitador(max, ventanaMs, ahora) {
  const mapa = new Map();
  const pasa = (clave) => {
    const t = ahora();
    const e = mapa.get(clave);
    if (!e || t - e.t0 > ventanaMs) { mapa.set(clave, { t0: t, n: 1 }); return true; }
    e.n++;
    if (mapa.size > 5000) for (const [k, v] of mapa) if (t - v.t0 > ventanaMs) mapa.delete(k);
    return e.n <= max;
  };
  pasa.perdonar = (clave, todo = false) => { const e = mapa.get(clave); if (e) { if (todo) mapa.delete(clave); else e.n--; } };
  return pasa;
}

export function crearApi(cuentas, { alCambiarCuenta = () => {}, amigos = null } = {}) {
  const ahora = cuentas.ahora;
  // Entrar y registrarse. Una escuela entera sale a internet con la misma IP, así que por IP el tope es alto; lo que se
  // cuida es cada cuenta: pocas contraseñas mal puestas por minuto desde un lugar, y también sumando todos los lugares.
  const malas = limitador(Number(process.env.SF_LIMITE_LOGIN) || 8, 60_000, ahora);
  const malasEnTotal = limitador(Math.max(40, Number(process.env.SF_LIMITE_LOGIN) || 0), 15 * 60_000, ahora);
  const porIp = limitador(400, 60_000, ahora);
  const registros = limitador(150, 10 * 60_000, ahora);
  const acciones = limitador(240, 60_000, ahora);

  const token = (req) => {
    const h = String(req.headers.authorization || '');
    return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  };

  // hace(): algo que comprueba la contraseña de `usuario`. Si estuvo bien, ese intento no cuenta.
  async function conClave(ip, usuario, hace) {
    const u = String(usuario ?? '').trim().toLowerCase().slice(0, 40), lugar = `${ip} ${u}`;
    if (!porIp(ip) || !malas(lugar) || !malasEnTotal(u)) return { ok: false, codigo: 429, error: 'Demasiados intentos. Esperá un minuto.' };
    const r = await hace();
    if (r.ok) { malas.perdonar(lugar, true); malasEnTotal.perdonar(u); }
    return r;
  }

  return async function api(req, res, url) {
    const ruta = url.pathname;
    const ip = ipDe(req);
    if (req.method !== 'GET' && req.method !== 'POST') return responder(res, 405, { ok: false, error: 'Método no permitido.' });
    const cuerpo = req.method === 'POST' ? await leerCuerpo(req) : {};
    if (cuerpo === null) return responder(res, 400, { ok: false, error: 'Pedido inválido.' });
    const r = (resultado) => responder(res, resultado.ok ? 200 : resultado.codigo || 400, resultado);

    if (ruta === '/api/registro' || ruta === '/api/entrar') {
      if (req.method !== 'POST') return responder(res, 405, { ok: false, error: 'Usá POST.' });
      if (saturado()) return responder(res, 503, { ok: false, error: 'Hay mucha gente entrando a la vez. Probá de nuevo en unos segundos.' });
      if (ruta === '/api/entrar') return r(await conClave(ip, cuerpo.usuario, () => cuentas.entrar(cuerpo.usuario, cuerpo.clave)));
      if (!porIp(ip) || !registros(ip)) return responder(res, 429, { ok: false, error: 'Se crearon muchas cuentas desde acá. Esperá unos minutos.' });
      return r(await cuentas.registrar(cuerpo.usuario, cuerpo.clave));
    }

    const tk = token(req);
    const u = cuentas.deToken(tk);
    if (!u) return responder(res, 401, { ok: false, error: 'Tenés que iniciar sesión.' });
    if (!acciones(u.usuario.toLowerCase())) return responder(res, 429, { ok: false, error: 'Demasiados pedidos seguidos.' });
    if (amigos && /^\/api\/amigos(\/|$)/.test(ruta)) return r(amigos.atender(u, req.method, ruta, cuerpo));
    const post = req.method === 'POST';
    let out;
    switch (`${req.method} ${ruta}`) {
      case 'GET /api/cuenta': out = { ok: true, cuenta: cuentas.publica(u) }; break;
      case 'POST /api/salir': out = cuentas.salir(tk); break;
      case 'POST /api/clave': out = await conClave(ip, u.usuario, () => cuentas.cambiarClave(u, cuerpo.actual, cuerpo.nueva, tk)); break;
      case 'POST /api/equipar': out = cuentas.equipar(u, cuerpo.tipo, cuerpo.id, cuerpo.ranura); break;
      case 'POST /api/tienda/comprar': out = cuentas.comprar(u, cuerpo.id); break;
      case 'POST /api/tienda/reroll': out = cuentas.reroll(u); break;
      case 'POST /api/tienda/pirata': out = cuentas.activarPirata(u); break;
      case 'POST /api/vender': out = cuentas.vender(u, cuerpo.id); break;
      case 'POST /api/cajas/abrir': out = cuentas.abrirCaja(u, cuerpo.caja); break;
      case 'POST /api/apuestas/moneda': out = cuentas.moneda(u, cuerpo.monto, cuerpo.lado); break;
      case 'POST /api/apuestas/contrato': out = cuentas.contrato(u, cuerpo.ids); break;
      case 'GET /api/admin/usuarios':
        out = u.admin ? { ok: true, usuarios: cuentas.listar(url.searchParams.get('q')) } : { ok: false, error: 'Solo la cuenta admin puede ver esto.', codigo: 403 };
        break;
      case 'GET /api/admin/usuario':
        out = u.admin ? cuentas.ver(url.searchParams.get('u')) : { ok: false, error: 'Solo la cuenta admin puede ver esto.', codigo: 403 };
        break;
      case 'POST /api/admin/dar': out = cuentas.dar(u, cuerpo.usuario, cuerpo); if (out.ok) alCambiarCuenta(cuerpo.usuario); break;
      case 'POST /api/admin/quitar': out = cuentas.quitar(u, cuerpo.usuario, cuerpo.skin); if (out.ok) alCambiarCuenta(cuerpo.usuario); break;
      case 'POST /api/admin/clave': out = await cuentas.ponerClave(u, cuerpo.usuario, cuerpo.clave); break;
      default: return responder(res, 404, { ok: false, error: post ? 'No existe esa acción.' : 'No encontrado.' });
    }
    if (out.ok && ruta !== '/api/salir') alCambiarCuenta(u.usuario);
    return r(out);
  };
}
