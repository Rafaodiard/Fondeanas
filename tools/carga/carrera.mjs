// Lo mismo que jugadores.mjs, pero para los otros juegos: Gran Tropezón (la carrera de obstáculos) o, con --karts, Kartazo.
// Muchas personas en varias salas contra el servidor de verdad. Mide CPU, memoria, datos por hora, ping y si se corta alguien.
// Uso: node tools/carga/carrera.mjs [--karts] [--n 50] [--salas 3] [--seg 45] [--cpu 0.1] [--mem 512] [--total 0]
//   --total 8   completa cada sala con rivales de la compu hasta esa cantidad (0: solo personas)
import WebSocket from 'ws';
import { levantar, espera } from '../util_servidor.mjs';
import { persona } from '../obstaculos/servidor.mjs';
import { kartista } from './kartista.mjs';
import { limitar, uso, pct } from './medidor.mjs';

const arg = (k, def) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? def : Number(process.argv[i + 1]); };
const N = arg('n', 50), KARTS = process.argv.includes('--karts'), SALAS = arg('salas', Math.ceil(N / (KARTS ? 12 : 24))), TOTAL = arg('total', 0), SEG = arg('seg', 45), CPU = arg('cpu', 0), MEM = arg('mem', 0);
const entrar = KARTS ? kartista : persona, NOMBRE = KARTS ? 'Kartazo' : 'Gran Tropezón';

const s = await levantar({ SF_PRUEBAS: '' }), caja = limitar(s.srv.pid, { cpu: CPU, mem: MEM });
await espera(CPU ? 6000 : 1500);
const todos = [], jefes = [];
let cortes = 0, cerrando = false;
await Promise.all(Array.from({ length: SALAS }, async (_, k) => {
  const n = Math.floor(N / SALAS) + (k < N % SALAS ? 1 : 0), jefe = await entrar(s.PORT);
  todos.push(jefe); jefes.push(jefe);
  jefe.manda({ t: 'crear', nombre: `J${k}` }); await jefe.hasta((m) => m.t === 'hola', 15000);
  jefe.manda(KARTS ? { t: 'opciones', op: { corredores: Math.max(1, TOTAL) } } : { t: 'opciones', total: TOTAL });
  await Promise.all(Array.from({ length: n - 1 }, async (_, i) => { const p = await entrar(s.PORT, { dif: ['facil', 'normal', 'dificil'][i % 3] }); todos.push(p); p.manda({ t: 'unirse', codigo: jefe.codigo, nombre: `P${k}-${i}` }); await p.hasta((m) => m.t === 'hola', 15000); }));
}));
for (const p of todos) p.ws.on('close', () => { if (!cerrando) cortes++; });
const seguir = setInterval(() => { for (const j of jefes) { const u = j.de('sala').at(-1)?.sala; if ((u?.fase ?? 'sala') === 'sala') j.manda({ t: 'empezar' }); } }, 1000);

// de cada persona, cuánto pasa entre un mensaje de posiciones y el siguiente
const huecos = []; let midiendo = false;
for (const p of todos) { let ult = 0; p.ws.on('message', (d, bin) => { if (!bin) { ult = 0; return; } const t = performance.now(); if (midiendo && ult) huecos.push(t - ult); ult = t; }); }
const tubo = new WebSocket(`ws://127.0.0.1:${s.PORT}`), pings = [];
await new Promise((r) => tubo.on('open', r));
tubo.on('pong', (d) => { if (midiendo) pings.push(performance.now() - Number(String(d))); });
setInterval(() => tubo.ping(String(performance.now())), 50);
await jefes[0].hasta((m) => m.t === (KARTS ? 'largada' : 'larga'), 60000);
if (KARTS) await espera(7500); // el paneo y el 3, 2, 1

midiendo = true;
const a = uso(s.srv.pid), f0 = caja.frenado(), b0 = todos.reduce((q, p) => q + p.bytes, 0), t = performance.now(), yo = process.cpuUsage(); let mb = 0;
for (let k = 0; k < SEG; k++) { await espera(1000); mb = Math.max(mb, uso(s.srv.pid).mb); }
midiendo = false;
const dt = (performance.now() - t) / 1000, b = uso(s.srv.pid), f1 = caja.frenado(), kBs = (todos.reduce((q, p) => q + p.bytes, 0) - b0) / dt / 1000, mia = process.cpuUsage(yo);
const ms = (l) => [0.5, 0.95, 1].map((q) => pct(l, q).toFixed(0)).join(' / ');
console.log(`${NOMBRE}: ${N} personas en ${SALAS} salas${TOTAL ? ` (con rivales hasta ${TOTAL})` : ''}${CPU ? `, ${CPU} CPU` : ''}${MEM ? `, ${MEM} MB` : ''}, ${SEG} s`);
console.log(`  CPU ${((b.cpu - a.cpu) / dt * 100).toFixed(1)} % de un núcleo${CPU ? ` (tope ${CPU * 100} %, frenado el ${((f1[0] - f0[0]) / Math.max(1, f1[1] - f0[1]) * 100).toFixed(0)} % de los ciclos)` : ''} · memoria ${mb.toFixed(0)} MB`);
console.log(`  salida ${kBs.toFixed(0)} kB/s (${(kBs * 3600 / 1e6).toFixed(2)} GB por hora)`);
console.log(`  entre posiciones: ${ms(huecos)} ms · ping: ${ms(pings)} ms (mitad / 95 % / peor)`);
console.log(`  rondas: ${jefes.map((j) => (KARTS ? j.de('carrera').map(({ carrera: c }) => `${c.pista} (${c.grilla.length})`) : j.de('ronda').map((r) => `${r.id} (${r.corren.length})`)).join(', ')).join(' | ')} · conexiones cortadas: ${cortes} · errores: ${/Error/.test(s.salida) ? s.salida.slice(-800) : 'ninguno'}`);
console.log(`  (el simulador usó ${((mia.user + mia.system) / 1e4 / dt).toFixed(0)} % de un núcleo: cerca de 100 atrasa sus propios mensajes)`);
cerrando = true; clearInterval(seguir);
s.srv.kill('SIGINT'); await espera(400); caja.soltar(); s.cerrar();
process.exit(cortes || /Error/.test(s.salida) ? 1 : 0);
