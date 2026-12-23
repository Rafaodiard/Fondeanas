// Para las pruebas contra el servidor de verdad: lo levanta en otro puerto y da clientes por WebSocket.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function levantar(env = {}) {
  const PORT = 4000 + Math.floor(Math.random() * 5000);
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-'));
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, PORT: String(PORT), SF_DATOS: datos, SF_PRUEBAS: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  const s = { PORT, srv, salida: '', vivo: true, cerrar: () => { srv.kill('SIGKILL'); fs.rmSync(datos, { recursive: true, force: true }); } };
  srv.stdout.on('data', (d) => { s.salida += d; });
  srv.stderr.on('data', (d) => { s.salida += d; });
  srv.on('exit', () => { s.vivo = false; });
  process.on('exit', () => srv.kill());
  for (let i = 0; i < 100 && !s.salida.includes('http://localhost'); i++) await espera(100);
  return s;
}

// Las posiciones llegan juntas en un mensaje 'S': se abren en un 'state' por jugador (sin el propio), más cómodo para probar.
export const abrir = (m, yo) => (m.t === 'S' ? m.l.filter((e) => e.id !== yo).map((e) => ({ t: 'state', ...e })) : [m]);

export function cliente(PORT) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${PORT}`);
    const c = { ws, id: 0, msgs: [], inv: null, cerrado: false };
    c.send = (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m));
    c.limpiar = () => { c.msgs.length = 0; };
    c.de = (t) => c.msgs.filter((m) => m.t === t);
    // próximo mensaje que cumpla f, o null
    c.hasta = async (f, ms = 4000) => { const fin = Date.now() + ms; let i = 0; while (Date.now() < fin) { for (; i < c.msgs.length; i++) if (f(c.msgs[i])) return c.msgs[i]; await espera(10); } return null; };
    ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.t === 'welcome') c.id = m.id; if (m.t === 'inv') c.inv = m; if (m.t === 'matchStart') c.partida = m; if (m.t === 'welcome') c.vuelta = m.vuelta; for (const x of abrir(m, c.id)) c.msgs.push(x); });
    ws.on('open', () => resolve(c));
    ws.on('close', () => { c.cerrado = true; });
    ws.on('error', reject);
  });
}

/** Sala con n clientes ya en el piso, cerca de (x, z) y separados `sep` metros en x. modo: 'duos' o 'escuadrones' (van de a equipos, en orden). */
export async function partida(PORT, n, { x = 0, y = 60, z = 0, sep = 2, modo = null } = {}) {
  const cs = [];
  for (let i = 0; i < n; i++) {
    const c = await cliente(PORT);
    c.send(i ? { t: 'join', code: cs[0].code, name: `P${i}` } : { t: 'create', name: 'P0' });
    const w = await c.hasta((m) => m.t === 'welcome');
    c.code = w.room.code;
    cs.push(c);
  }
  if (modo) cs[0].send({ t: 'modo', modo });
  cs[0].send({ t: 'start' });
  for (const c of cs) await c.hasta((m) => m.t === 'phase', 12000);
  cs.forEach((c, i) => { c.pos = [x + i * sep, y, z]; c.send({ t: 'jump' }); c.send({ t: 'state', p: c.pos, r: 0, s: 'ground' }); });
  await espera(150);
  return cs;
}
