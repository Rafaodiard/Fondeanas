// Lo que necesita el servidor para correr en un hosting en la nube (Render u otro), separado de server.js:
// - archivos estáticos con ETag (el navegador vuelve a pedir el archivo, pero si no cambió recibe un 304 vacío)
//   y comprimidos con gzip, para gastar poco ancho de banda (Render gratis da 5 GB por mes);
// - /salud para el health check del hosting;
// - latido de los WebSocket: un ping cada 25 s mantiene viva la conexión a través de proxies (como los de una
//   escuela) que cortan las conexiones calladas, y cierra las que ya no contestan.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { JUEGOS } from '../public/portada/juegos.js';

// Los .glb van comprimidos con meshopt, pero gzip igual les saca entre 15 % y 85 %.
export const COMPRIMIBLE = new Set(['.html', '.js', '.css', '.json', '.glb', '.svg', '.txt']);
// Versiones en brotli hechas al armar el deploy (tools/hosting/comprimir.mjs), por huella del contenido. Pueden no estar.
export const COMPRIMIDOS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../.comprimidos');
export const etagDe = (data) => crypto.createHash('sha1').update(data).digest('base64url').slice(0, 20);
const cache = new Map(); // ruta → { mtime, size, data, etag, gz: Promise<Buffer> | null }

function leer(file, cb) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return cb(err || new Error('no es un archivo'));
    const c = cache.get(file);
    if (c && c.mtime === st.mtimeMs && c.size === st.size) return cb(null, c);
    fs.readFile(file, (err2, data) => {
      if (err2) return cb(err2);
      const etag = `"${etagDe(data)}"`;
      const e = { mtime: st.mtimeMs, size: st.size, data, etag, gz: null };
      cache.set(file, e);
      cb(null, e);
    });
  });
}

// gzip en segundo plano (no frena el bucle del juego) y una sola vez por versión del archivo
function comprimido(e) {
  if (!e.gz) {
    e.gz = new Promise((ok) => zlib.gzip(e.data, { level: 9 }, (err, buf) => ok(err ? null : buf)));
  }
  return e.gz;
}

// el brotli guardado de ese contenido, o null
function enBrotli(e) {
  return (e.br ||= new Promise((ok) => fs.readFile(path.join(COMPRIMIDOS, `${e.etag.slice(1, -1)}.br`), (err, buf) => ok(err ? null : buf))));
}

const coincide = (h, etag) => !!h && h.split(',').some((t) => t.trim().replace(/^W\//, '') === etag);

// Sin caché fija (Cache-Control: no-cache): después de un git pull o un deploy el navegador trae lo nuevo,
// pero lo que no cambió no se vuelve a bajar gracias al ETag.
export function servirArchivo(req, res, file, tipo) {
  leer(file, (err, e) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    const headers = { 'Content-Type': tipo, 'Cache-Control': 'no-cache', ETag: e.etag, Vary: 'Accept-Encoding' };
    if (coincide(req.headers['if-none-match'], e.etag)) { res.writeHead(304, headers); return res.end(); }
    const enviar = (body, codigo) => {
      if (codigo) headers['Content-Encoding'] = codigo;
      headers['Content-Length'] = body.length;
      res.writeHead(200, headers);
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const acepta = req.headers['accept-encoding'] || '';
    if (!COMPRIMIBLE.has(path.extname(file)) || e.data.length < 1024) return enviar(e.data);
    const conGzip = () => (/\bgzip\b/.test(acepta) ? comprimido(e).then((gz) => (gz && gz.length < e.data.length ? enviar(gz, 'gzip') : enviar(e.data))) : enviar(e.data));
    if (!/\bbr\b/.test(acepta)) return conGzip();
    enBrotli(e).then((br) => (br ? enviar(br, 'br') : conGzip()));
  });
}

// Health check: el hosting lo pide cada pocos segundos; contesta rápido y sin tocar las salas.
export function salud(res, datos) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ ok: true, ...datos, uptime: Math.round(process.uptime()) }));
}

// La IP de quien se conecta. En Render todos llegan por su proxy: la verdadera viene en un encabezado que pone Cloudflare
// (CF-Connecting-IP) y que el navegador no puede inventar. Fuera de un proxy esos encabezados no se creen.
// SF_PROXY=1: para otro hosting con proxy adelante.
export function ipDe(req, env = process.env) {
  const directa = req.socket?.remoteAddress || '?';
  if (!env.RENDER && env.SF_PROXY !== '1') return directa;
  const h = req.headers;
  return String(h['cf-connecting-ip'] || h['true-client-ip'] || String(h['x-forwarded-for'] || '').split(',')[0] || directa).trim().slice(0, 45) || directa;
}

// Que ninguna otra página muestre el juego adentro de la suya ni el navegador adivine el tipo de un archivo.
export function encabezadosSeguros(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

export function latido(wss, ms = 25000) {
  wss.on('connection', (ws) => {
    ws.vivo = true;
    ws.on('pong', () => { ws.vivo = true; });
  });
  const t = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.vivo) { ws.terminate(); continue; } // no contestó el ping anterior: se cerró sin avisar
      ws.vivo = false;
      ws.ping();
    }
  }, ms);
  t.unref();
  wss.on('close', () => clearInterval(t));
}

// Tope de bots por sala para servidores chicos (SF_BOTS_MAX): el mayor total de la lista que no lo pase.
// Sin la variable no hay tope. En Render gratis (0,1 CPU) 16 bots usan más CPU de la que hay.
export function topeBots(totales, valor) {
  const max = Number(valor);
  if (!valor || !Number.isFinite(max)) return null;
  return Math.max(0, ...totales.filter((n) => n <= max));
}

// ---------- Rutas de las páginas ----------
// "/" es la portada con la lista de juegos (public/index.html) y cada juego vive en la ruta que dice
// public/portada/juegos.js. Fortnine está en /salto-final (public/salto-final.html): sus archivos (js/, models/,
// style.css…) siguen en la raíz de public/, por eso la dirección va SIN barra final ("/salto-final/" redirige) para
// que las rutas relativas del HTML sigan apuntando a la raíz. Un juego nuevo con su propia carpeta
// (public/juegos/<id>/index.html) anda solo con ruta "/juegos/<id>/".
// Antes Fortnine estaba en "/": los links de invitación viejos (/?sala=ABCDE) siguen entrando a la sala.
export const JUEGO_CON_SALAS = '/salto-final';

// url: la ruta ya decodificada y sin "?…"; crudo: req.url tal cual (para conservar el "?…" al redirigir).
// Devuelve { url } con el archivo a servir dentro de public/, o { redirigir } con la dirección a donde mandar.
export function rutaPagina(url, crudo = url, juegos = JUEGOS) {
  const i = crudo.indexOf('?');
  const q = i >= 0 ? crudo.slice(i) : '';
  if (url === '/') {
    if (new URLSearchParams(q).has('sala')) return { redirigir: JUEGO_CON_SALAS + q };
    return { url: '/index.html' };
  }
  for (const j of juegos) {
    if (!j.pagina || !j.ruta) continue;
    if (url === j.ruta) return { url: '/' + j.pagina };
    if (url === j.ruta + '/') return { redirigir: j.ruta + q };
  }
  if (url.endsWith('/')) return { url: url + 'index.html' }; // carpeta → su index.html
  return { url };
}
