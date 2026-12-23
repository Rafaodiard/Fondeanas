// Los archivos pesados (modelos y sonidos) pueden salir de jsDelivr en vez de este servidor. Render gratis incluye 5 GB de
// salida por mes y la primera visita baja unos 11 MB: en una escuela, donde las compus se limpian, 50 chicos eran medio giga
// por día. jsDelivr es una red gratis que sirve los archivos de los repositorios públicos de GitHub, por versión exacta.
//
// Cómo funciona: la página prueba si llega a jsDelivr (public/juegos/comun/cdn.js, con lo que dice GET /cdn.json) y, si llega,
// guarda la cookie `cdn` con la versión. Solo a quien la trae se lo redirige; al resto (la escuela lo bloquea, está caído, la
// versión todavía no está) el archivo se lo da este servidor, como siempre. Los juegos no tienen que hacer nada.
// Prendido solo en Render, que dice de qué repo y commit es lo que está corriendo. CDN=0 lo apaga; SF_CDN=<dirección> lo cambia.
import fs from 'node:fs';
import path from 'node:path';

const PESADO = new Set(['.glb', '.mp3', '.ogg', '.wav']);
const MINIMO = 20 * 1024; // más chico que esto no vale la pena

export function crearCdn(publico, env = process.env) {
  const commit = /^[0-9a-f]{7,40}$/.test(env.RENDER_GIT_COMMIT || '') ? env.RENDER_GIT_COMMIT : null;
  const repo = /^[\w.-]+\/[\w.-]+$/.test(env.RENDER_GIT_REPO_SLUG || '') ? env.RENDER_GIT_REPO_SLUG : null;
  const base = env.CDN === '0' ? null : env.SF_CDN || (commit && repo ? `https://cdn.jsdelivr.net/gh/${repo}@${commit}/public` : null);
  if (!base) return { base: null, info: null, redirigir: () => null };
  const version = (commit || 'local').slice(0, 12);
  const tamanos = new Map(); // archivo → bytes
  for (const f of fs.readdirSync(publico, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !PESADO.has(path.extname(f.name))) continue;
    const ruta = path.join(f.parentPath ?? f.path, f.name), n = fs.statSync(ruta).size;
    if (n >= MINIMO) tamanos.set(ruta, n);
  }
  const url = (ruta) => base + '/' + path.relative(publico, ruta).split(path.sep).map(encodeURIComponent).join('/');
  const [chico, bytes] = [...tamanos].sort((a, b) => a[1] - b[1])[0] || [];
  const cookie = new RegExp(`(?:^|;\\s*)cdn=${version}(?:;|$)`);
  return {
    base, version,
    /** Lo que necesita la página para probar: el archivo más chico y cuánto pesa. */
    info: chico ? { version, prueba: url(chico), bytes } : null,
    /** Dirección en jsDelivr del archivo, o null si lo tiene que dar este servidor. "?local" pide siempre el de acá. */
    redirigir: (req, ruta) => (tamanos.has(ruta) && cookie.test(req.headers.cookie || '') && !/[?&]local\b/.test(req.url) ? url(ruta) : null),
    /** Pide cada archivo una vez, de a uno, para que jsDelivr ya los tenga cuando entren todos juntos. */
    async calentar() { for (const ruta of tamanos.keys()) { try { await fetch(url(ruta), { method: 'HEAD', signal: AbortSignal.timeout(20000) }); } catch { return; } } },
  };
}
