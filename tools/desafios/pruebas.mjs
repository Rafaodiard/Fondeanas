// Pruebas de los desafíos del día (public/js/desafios.js y servidor/desafios.js).
// Uso: node tools/desafios/pruebas.mjs  → tiene que terminar con "todo OK". Tarda unos segundos.
// 1) la lógica: tres por día, siempre los mismos ese día, se cuentan, se pagan una sola vez y el bono de los tres
// 2) el servidor de verdad: una cuenta abre un cofre y construye, y le llega el aviso con lo que avanzó
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';
import { Cuentas } from '../../servidor/cuentas.js';
import { desafiosDe, desafiosPublicos, sumar } from '../../servidor/desafios.js';
import { DESAFIOS, DESAFIO, BONO_DESAFIOS } from '../../public/js/desafios.js';
import { CHEST_HOLD } from '../../public/js/items.js';
import { World } from '../../public/js/world.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : 'FALLA', m); if (!c) fallas++; };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sf-desafios-'));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

console.log('Reglas');
{
  let t = Date.UTC(2026, 11, 23, 15);
  const carpeta = tmp();
  const c = new Cuentas({ carpeta, ahora: () => t, log: { warn() {} } });
  await c.registrar('Pepita', 'mi-clave-1');
  const u = c.usuario('pepita');
  ok(new Set(DESAFIOS.map((d) => d.id)).size === DESAFIOS.length && DESAFIOS.every((d) => d.meta > 0 && d.pavos > 0 && d.texto), 'el catálogo está completo y sin ids repetidos');
  const d = desafiosDe(c, u), ids = d.lista.map((x) => x.id);
  ok(ids.length === 3 && ids.every((id, i) => DESAFIO[id].nivel === i), `tres del día, uno de cada nivel (${ids.join(', ')})`);
  ok(desafiosDe(c, u) === d, 'durante el día no cambian');
  let repetidos = 0;
  for (let i = 0; i < 400; i++) { const l = desafiosDe(c, { usuario: `jugador_${i}` }).lista.map((x) => DESAFIO[x.id].que); if (new Set(l).size < 3) repetidos++; }
  ok(repetidos === 0, 'ninguna cuenta recibe dos desafíos que cuenten lo mismo');

  u.desafios.lista = [{ id: 'cofres', n: 0 }, { id: 'danio', n: 0 }, { id: 'victoria', n: 0 }];
  const antes = u.pavos;
  ok(JSON.stringify(sumar(c, u, 'cofre')) === JSON.stringify([{ id: 'cofres', n: 1, meta: 7 }]), 'un cofre: avisa 1 de 7');
  ok(sumar(c, u, 'baja').length === 0 && sumar(c, u, 'danio', -50).length === 0 && sumar(c, u, 'danio', NaN).length === 0, 'lo que no es del desafío, o no es un número válido, no cuenta');
  for (let i = 0; i < 5; i++) sumar(c, u, 'cofre');
  ok(u.pavos === antes, 'antes de la meta no paga');
  const listo = sumar(c, u, 'cofre');
  ok(listo[0]?.pavos === DESAFIO.cofres.pavos && u.pavos === antes + DESAFIO.cofres.pavos, `al llegar paga ${DESAFIO.cofres.pavos}`);
  ok(sumar(c, u, 'cofre').length === 0 && u.pavos === antes + DESAFIO.cofres.pavos, 'seguir abriendo cofres no lo paga otra vez');
  let avisos = 0;
  for (let i = 0; i < 100; i++) avisos += sumar(c, u, 'danio', 8.5).length;
  ok(avisos === 4, `el daño avisa cada cuarto del camino y no en cada golpe (${avisos} avisos en 100 golpes)`);
  const ultimo = sumar(c, u, 'victoria');
  ok(ultimo[0]?.bono && ultimo[0].pavos === DESAFIO.victoria.pavos + BONO_DESAFIOS, `el tercero suma el bono de ${BONO_DESAFIOS}`);
  const total = DESAFIO.cofres.pavos + DESAFIO.danio.pavos + DESAFIO.victoria.pavos + BONO_DESAFIOS;
  ok(u.pavos === antes + total && u.stats.xp === total && desafiosPublicos(c, u).bono, `en total: ${total} pavos y la misma XP`);
  c.guardarYa();
  ok(new Cuentas({ carpeta, ahora: () => t, log: { warn() {} } }).usuario('pepita').desafios.bono, 'queda guardado en la cuenta');
  t += 86400000;
  const nuevos = desafiosPublicos(c, u);
  ok(!nuevos.bono && nuevos.lista.every((x) => x.n === 0) && nuevos.cambia > t, 'al otro día hay desafíos nuevos, en cero');
  delete u.desafios; delete u.stats.xp;
  ok(c.publica(u).desafios.lista.length === 3, 'una cuenta vieja, sin el campo, funciona');
  process.on('exit', () => fs.rmSync(carpeta, { recursive: true, force: true })); // al final: puede quedar un guardado pendiente
}

console.log('Servidor');
const PORT = 4600 + Math.floor(Math.random() * 300), datos = tmp();
const srv = spawn(process.execPath, ['server.js'], {
  cwd: RAIZ, stdio: ['ignore', 'pipe', 'inherit'],
  env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: datos, SF_JUGADORES_MAPA: '30', SF_PIRATA_CHANCE: '0', SF_LIMITE_LOGIN: '1000', SF_ADMIN_USUARIO: '', SF_ADMIN_CLAVE: '' },
});
process.on('exit', () => srv.kill());
await new Promise((r) => srv.stdout.once('data', r));
try {
  // un nombre de usuario al que hoy le toque el desafío de los cofres
  const falsas = { ahora: Date.now };
  let usuario = '';
  for (let i = 0; !usuario; i++) if (desafiosDe(falsas, { usuario: `Abre_${i}` }).lista[0].id === 'cofres') usuario = `Abre_${i}`;
  const r = await (await fetch(`http://127.0.0.1:${PORT}/api/registro`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario, clave: 'mi-clave-1' }) })).json();
  ok(r.ok && r.cuenta.desafios.lista.length === 3, 'la cuenta trae sus desafíos');
  const w = new WebSocket(`ws://127.0.0.1:${PORT}`), msgs = [];
  w.on('message', (d) => msgs.push(JSON.parse(d)));
  await new Promise((ok_) => w.on('open', ok_));
  const manda = (m) => w.send(JSON.stringify(m));
  const llega = async (f, ms = 9000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = msgs.find(f); if (m) return m; await espera(30); } return null; };
  manda({ t: 'create', name: 'x', token: r.token });
  const wm = await llega((m) => m.t === 'welcome');
  manda({ t: 'start' });
  await llega((m) => m.t === 'phase' && m.phase === 'playing');
  const c = new World(wm.room.seed, wm.room.islandSize || 1200).chestSpots[0];
  manda({ t: 'jump' });
  await espera(150);
  manda({ t: 'state', p: [c.x + 1, c.y, c.z], s: 'ground' });
  await espera(150);
  manda({ t: 'chestStart', idx: 0 });
  await espera(CHEST_HOLD * 1000 + 100);
  manda({ t: 'chest', idx: 0 });
  const a = await llega((m) => m.t === 'desafio');
  ok(a && a.id === 'cofres' && a.n === 1 && a.meta === 7, 'abrir un cofre en la partida avisa "1 de 7"');
  const cu = await (await fetch(`http://127.0.0.1:${PORT}/api/cuenta`, { headers: { Authorization: `Bearer ${r.token}` } })).json();
  ok(cu.cuenta.desafios.lista[0].n === 1, 'y la cuenta lo tiene anotado');
  w.close();
} finally {
  srv.kill();
  fs.rmSync(datos, { recursive: true, force: true });
}
console.log(fallas ? `${fallas} FALLAS` : 'todo OK');
process.exit(fallas ? 1 : 0);
