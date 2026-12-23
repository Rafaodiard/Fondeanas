// Simula muchos jugadores de verdad (personas, sin bots) repartidos en varias salas de Fortnine contra el servidor real,
// y mide si aguanta: CPU, memoria, datos que salen, cuánto tardan en llegar las posiciones y si se corta alguien.
// Uso: node tools/carga/jugadores.mjs [--n 50] [--salas 4] [--seg 90] [--cpu 0.1] [--mem 512] [--letal] [--json]
//   --cpu 0.1 --mem 512   los límites de Render gratis (hace falta Linux y root; ver medidor.mjs). Sin eso, sin límite.
//   --letal               los tiros pegan: hay eliminados, las partidas terminan y se vuelve a empezar
//   --visitas 50           además, en un tramo aparte, esa cantidad de personas abre la página a la vez (primera vez y repetida)
//   --arranques           además, dos salas nuevas empiezan su partida mientras los demás juegan: ¿se frenan los otros?
//   --perfil              corre el servidor con --cpu-prof de Node (deja un .cpuprofile en la carpeta actual)
// Cada jugador simulado manda lo mismo que el juego (15 estados por segundo, salta del bus, camina, pica, construye,
// abre cofres, tira, maneja): no usa SF_PRUEBAS, así que también prueba que el freno a los teletransportes no moleste.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { World } from '../../public/js/world.js';
import { WEAPONS } from '../../public/js/items.js';
import { crearLector } from '../../public/js/estados.js';
import { RAIZ, espera } from '../util_servidor.mjs';
import { archivosDe, visitar } from './pagina.mjs';
import { limitar, uso, pct } from './medidor.mjs';

const arg = (k, def) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? def : typeof def === 'boolean' ? true : Number(process.argv[i + 1]); };
const N = arg('n', 50), SALAS = arg('salas', Math.ceil(N / 13)), SEG = arg('seg', 90), CPU = arg('cpu', 0), MEM = arg('mem', 0);
const LETAL = arg('letal', false), JSON_ = arg('json', false), PERFIL = arg('perfil', false), VISITAS = arg('visitas', 0), ARRANQUES = arg('arranques', false);
const azar = (a, b) => a + Math.random() * (b - a), ahora = () => performance.now();
const mundos = new Map(); // las salas con pocos juegan en islas distintas (zonaJuego.js)
function mundoDe(isla) {
  const k = JSON.stringify(isla || 0);
  if (!mundos.has(k)) mundos.set(k, new World(0, 1200, isla || null));
  return mundos.get(k);
}
mundoDe(null);

// ---------- Lo que se mide ----------
const M = { retraso: [], cerca: [], hueco: [], eco: [], bytes: 0, msgs: 0, tipos: {}, cortes: 0, corregidos: 0, midiendo: false, partidas: 0, sinSitio: 0, espera: [] };
const jugadores = new Map(); // id → Jugador (para saber cuándo mandó cada estado)

class Jugador {
  constructor(i) { Object.assign(this, { i, id: 0, pos: [0, 0, 0], estado: 'lobby', r: 0, hace: 'nada', hasta: 0, tiro: 0, ultS: 0, slots: [], vivo: true }); }
  conectar(puerto, codigo) {
    return new Promise((ok, mal) => {
      const t0 = ahora();
      this.ws = new WebSocket(`ws://127.0.0.1:${puerto}`);
      this.lector = crearLector();
      this.ws.on('open', () => this.manda(codigo ? { t: 'join', code: codigo, name: `P${this.i}`, bin: 1 } : { t: 'create', name: `P${this.i}`, bin: 1 }));
      this.ws.on('message', (d, bin) => {
        if (M.midiendo) { M.bytes += d.length + (d.length < 126 ? 2 : 4); M.msgs++; }
        if (bin) { if (M.midiendo) M.tipos.binario = (M.tipos.binario || 0) + d.length; for (const m of this.lector(d)) if (m.t === "S") this.estados(m.l); return; }
        const m = JSON.parse(d);
        if (M.midiendo) M.tipos[m.t] = (M.tipos[m.t] || 0) + d.length;
        if (m.t === 'welcome') { this.id = m.id; this.codigo = m.room.code; jugadores.set(m.id, this); M.espera.push(ahora() - t0); ok(this); }
        if (m.t === 'S') this.estados(m.l); else this.recibe(m);
      });
      this.ws.on('close', () => { if (!cerrando && !this.sale) M.cortes++; });
      this.ws.on('error', mal);
    });
  }
  manda(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  estados(l) {
    const t = ahora();
    if (M.midiendo && this.ultS && this.estado !== 'fuera') M.hueco.push(t - this.ultS);
    this.ultS = t;
    if (M.midiendo) for (const e of l) if (e.id !== this.id && e.c) {
      const d = ((t - e.c) % 65536 + 65536) % 65536, o = jugadores.get(e.id);
      if (!o || d > 60000) continue;
      if (Math.hypot(o.pos[0] - this.pos[0], o.pos[2] - this.pos[2]) < 70) M.cerca.push(d); else M.retraso.push(d);
    }
  }
  recibe(m) {
    if (m.t === 'room') this.sala = m.room;
    else if (m.t === 'matchStart') { this.sala = m.room; this.W = mundoDe(m.room.mapa?.isla); this.vivo = true; this.estado = 'bus'; this.salta = azar(0.1, 0.9); this.hace = 'nada'; this.objetivo = null; this.auto = null; this.ultS = 0; if (this.jefe) M.partidas++; this.desfase = Date.now() - m.room.serverTime; }
    else if (m.t === 'inv') this.slots = m.slots;
    else if (m.t === 'forceJump' && m.id === this.id) this.caer();
    else if (m.t === 'corregir') { this.pos = [...m.p]; if (M.midiendo) M.corregidos++; }
    else if (m.t === 'death' && m.id === this.id) { this.vivo = false; this.estado = 'fuera'; }
    else if (m.t === 'matchEnd') this.estado = 'fuera';
    else if (m.t === "autoSeats" && m.seats[0] === this.id && !this.auto) this.auto = { ...W.autoSpawns[m.a], a: m.a, v: 0 };
    else if (m.t === 'structAdd' && this.obra && (m.c ? m.c[6] : m.s.owner) === this.id) { if (M.midiendo) M.eco.push(ahora() - this.obra); this.obra = 0; }
  }
  caer() {
    const b = this.sala.bus, k = Math.max(0, Math.min(1, (Date.now() - this.desfase - b.start) / b.duration));
    this.pos = b.from.map((v, i) => v + (b.to[i] - v) * k); this.pos[1] -= 3;
    this.estado = 'falling';
    const f = this.sala.storm.phases[1] || this.sala.storm.phases[0], a = azar(0, 6.28), d = azar(0, f.r * 0.8);
    this.objetivo = [f.x + Math.cos(a) * d, f.z + Math.sin(a) * d];
    if (this.i % 8 === 3) { // los que manejan caen al lado de un auto
      const c = this.W.autoSpawns.map((o) => [Math.hypot(o.x - f.x, o.z - f.z), o]).sort((x, y) => x[0] - y[0])[Math.floor(this.i / 8) % 3][1];
      this.objetivo = [c.x + 1, c.z];
    }
  }
  piso(x, z, y) { return this.W.groundHeight(x, z, y); }
  // hacia el objetivo a v m/s; true si llegó
  ir(dt, v) {
    const dx = this.objetivo[0] - this.pos[0], dz = this.objetivo[1] - this.pos[2], d = Math.hypot(dx, dz);
    if (d < 0.5) return true;
    const p = Math.min(d, v * dt);
    this.pos[0] += dx / d * p; this.pos[2] += dz / d * p; this.r = Math.atan2(dx, dz);
    return false;
  }
  paso(dt) {
    if (!this.sala || !this.vivo || this.sala.phase === 'lobby') return;
    const t = Date.now() - this.desfase;
    if (this.estado === 'bus') {
      const b = this.sala.bus;
      if (t > b.start + 300 + b.duration * this.salta * 0.95) { this.manda({ t: 'jump' }); this.caer(); }
      return;
    }
    if (this.estado === 'fuera' || this.estado === 'lobby') return;
    const k = { k: 0, h: ['pico'], a: false, x: [0, 0, 0, 0] };
    if (this.estado === 'falling' || this.estado === 'glider') {
      const abre = this.estado === 'glider';
      this.ir(dt, abre ? 13 : 22);
      const y = this.piso(this.pos[0], this.pos[2], this.pos[1]);
      this.pos[1] -= (abre ? 9 : 38) * dt;
      k.x = [abre ? 0 : 40, Math.round(azar(-30, 30)), 0, 0];
      if (!abre && this.pos[1] < y + 55) this.estado = 'glider';
      if (this.pos[1] <= y) { this.pos[1] = y; this.estado = 'ground'; }
    } else if (this.auto) this.manejar(dt);
    else this.jugar(dt, k);
    this.manda({ t: 'state', c: Math.round(ahora()), p: this.pos.map((v) => +v.toFixed(2)), r: +this.r.toFixed(3), s: this.auto ? 'auto' : this.estado, x: k.x, a: k.a, h: k.h, b: k.b || false, rl: 0, i: Math.round(azar(-20, 20)), k: k.k });
  }
  manejar(dt) {
    const a = this.auto;
    a.v = Math.min(22, a.v + 6 * dt); a.yaw += 0.35 * dt;
    a.x -= Math.sin(a.yaw) * a.v * dt; a.z -= Math.cos(a.yaw) * a.v * dt; a.y = this.W.terrainHeight(a.x, a.z) + 0.1;
    this.pos = [a.x, a.y + 0.6, a.z];
    this.manda({ t: 'auto', a: a.a, p: [a.x, a.y, a.z], q: [a.yaw, 0, 0], v: [-Math.sin(a.yaw) * a.v, 0, -Math.cos(a.yaw) * a.v], g: 0.2, f: 4 });
    if ((a.dura = (a.dura ?? 25) - dt) < 0) { this.manda({ t: 'bajar' }); this.auto = null; }
  }
  jugar(dt, k) {
    const t = ahora();
    if (t > this.hasta || (this.hace === 'andar' && this.llego)) this.pensar(t);
    if (this.hace === 'andar') this.llego = this.ir(dt, 7.5);
    else if (this.hace === 'picar' && t - (this.golpe || 0) > 500) { this.golpe = t; const o = this.arbol; this.manda({ t: 'swing', res: 'tree', idx: o.i, at: [this.pos[0], this.pos[1] + 1.2, this.pos[2]], n: [1, 0, 0] }); }
    else if (this.hace === 'pelear') this.pelear(t, k, dt);
    else if (this.hace === 'bailar') k.b = 'paso_basico';
    if (this.hace === 'picar') k.k = 0;
    this.pos[1] = this.piso(this.pos[0], this.pos[2], this.pos[1] + 0.6);
  }
  pensar(t) {
    this.llego = false;
    const s = this.sala.storm, seg = (Date.now() - this.desfase - s.start) / 1000, f = s.phases.find((p) => p.t > seg) || s.phases.at(-1);
    const lejos = Math.hypot(this.pos[0] - f.x, this.pos[2] - f.z) > f.r * 0.85;
    const q = this.i % 8 === 3 ? 1 : Math.random(); // uno de cada ocho busca un auto
    if (!lejos && q < 0.25) {
      // el árbol más cerca, si hay uno al lado; si no, camina hasta él
      let m = null, md = 60; this.W.trees.forEach((o, i) => { const d = Math.hypot(o.x - this.pos[0], o.z - this.pos[2]); if (d < md) { md = d; m = { i, x: o.x, z: o.z }; } });
      if (m && md < 3.5) { this.arbol = m; this.hace = 'picar'; this.hasta = t + 4000; return; }
      if (m) { this.hace = 'andar'; this.objetivo = [m.x + 1.6, m.z]; this.hasta = t + 9000; return; }
    }
    if (!lejos && q < 0.55) { this.hace = 'pelear'; this.hasta = t + azar(3000, 7000); this.arma = 1 + Math.floor(Math.random() * 2); this.manda({ t: 'sel', slot: this.arma }); this.objetivo = [this.pos[0] + azar(-20, 20), this.pos[2] + azar(-20, 20)]; return; }
    if (!lejos && q < 0.6) { this.hace = 'bailar'; this.hasta = t + 3000; return; }
    if (!lejos && q < 0.68) { this.hace = 'quieto'; this.hasta = t + azar(2000, 6000); return; }
    if (this.i % 8 === 3 && !lejos && this.sala.phase === 'playing') { // algunos agarran un auto
      const a = this.W.autoSpawns.findIndex((o) => Math.hypot(o.x - this.pos[0], o.z - this.pos[2]) < 4);
      if (a >= 0) this.manda({ t: 'subir', a });
      else { const c = this.W.autoSpawns.map((o) => [Math.hypot(o.x - this.pos[0], o.z - this.pos[2]), o]).sort((x, y) => x[0] - y[0])[0]; if (c[0] < 300) { this.hace = 'andar'; this.objetivo = [c[1].x + 1, c[1].z]; this.hasta = t + 45000; return; } }
    }
    const a = azar(0, 6.28), d = lejos ? azar(0, f.r * 0.6) : azar(8, 45);
    this.hace = 'andar'; this.hasta = t + 8000;
    this.objetivo = lejos ? [f.x + Math.cos(a) * d, f.z + Math.sin(a) * d] : [this.pos[0] + Math.cos(a) * d, this.pos[2] + Math.sin(a) * d];
  }
  pelear(t, k, dt) {
    const it = this.slots[this.arma];
    this.ir(dt, 5);
    k.a = true; k.h = [it?.w || 'rifle', '#ffb02e'];
    if (it?.kind === 'weapon') {
      const def = WEAPONS[it.w];
      if (it.mag <= 0) { if (t - (this.rec || 0) > 3500) { this.rec = t; this.manda({ t: 'reload', slot: this.arma }); } }
      else if (t - this.tiro > def.cooldown * 1000) {
        this.tiro = t;
        let cerca = null, cd = 90;
        for (const j of jugadores.values()) { if (j === this || j.codigo !== this.codigo || !j.vivo || j.estado !== 'ground') continue; const d = Math.hypot(j.pos[0] - this.pos[0], j.pos[2] - this.pos[2]); if (d < cd) { cd = d; cerca = j; } }
        const from = [this.pos[0], this.pos[1] + 1.5, this.pos[2]], to = cerca ? [...cerca.pos] : [this.pos[0] + 60, this.pos[1] + 2, this.pos[2] + 20];
        const hits = LETAL && cerca && Math.random() < 0.2 ? [{ pid: cerca.id, n: 1, nh: 0 }] : [];
        it.mag--; this.n = (this.n || 0) + 1;
        this.manda({ t: 'shoot', slot: this.arma, n: this.n, from, to, hits });
      }
    }
    if (t - (this.puso || 0) > 900) {
      this.puso = t; this.obra = t;
      this.manda({ t: 'build', type: 'pared', i: Math.floor(this.pos[0] / 4), j: Math.floor(this.pos[2] / 4), y: Math.round(this.pos[1] * 2) / 2, dir: Math.floor(Math.random() * 4), mat: 'madera', n: 1 });
    }
  }
}

// ---------- Servidor ----------
let cerrando = false;
const puerto = 5000 + Math.floor(Math.random() * 4000), datos = fs.mkdtempSync(path.join(os.tmpdir(), 'carga-'));
const t0 = ahora();
const srv = spawn(process.execPath, [...(PERFIL ? ['--cpu-prof', '--cpu-prof-dir=' + process.cwd()] : []), 'server.js'], { cwd: RAIZ, env: { ...process.env, PORT: String(puerto), SF_DATOS: datos, SF_ARMAS: '1', SF_MATS: '500' }, stdio: ['ignore', 'pipe', 'pipe'] });
const caja = limitar(srv.pid, { cpu: CPU, mem: MEM });
let salida = '', errores = '';
srv.stdout.on('data', (d) => { salida += d; });
srv.stderr.on('data', (d) => { errores += d; });
let murio = null;
srv.on('exit', (c, s) => { murio = s || c; if (!cerrando) { console.log(`EL SERVIDOR SE CAYÓ (${murio})\n${errores.slice(-2000)}`); process.exit(1); } });
process.on('exit', () => { srv.kill(); });
while (!salida.includes('http://localhost')) await espera(20);
const arranque = ahora() - t0;
await espera(CPU ? 8000 : 1500); // la isla se arma apenas abre

const todos = [];
const porSala = Array.from({ length: SALAS }, (_, i) => Math.floor(N / SALAS) + (i < N % SALAS ? 1 : 0));
let i = 0;
const antes = uso(srv.pid), tEntrar = ahora();
await Promise.all(porSala.map(async (n) => {
  const jefe = new Jugador(i++); jefe.jefe = true; todos.push(jefe);
  const resto = Array.from({ length: n - 1 }, () => new Jugador(i++)); todos.push(...resto);
  await jefe.conectar(puerto);
  await Promise.all(resto.map((j) => j.conectar(puerto, jefe.codigo)));
}));
const entrar = ahora() - tEntrar, cpuEntrar = uso(srv.pid).cpu - antes.cpu;

// cada jugador a su ritmo de 15 por segundo, corridos entre sí como en la vida real
todos.forEach((j, n) => setTimeout(() => { let ult = ahora(); setInterval(() => { const t = ahora(); try { j.paso(Math.min(0.2, (t - ult) / 1000)); } catch (e) { console.error(e); } ult = t; }, 1000 / 15); }, (n * 37) % 67));
// los jefes arrancan casi a la vez, que es lo peor; y vuelven a arrancar cuando termina
const jefes = todos.filter((j) => j.jefe);
setInterval(() => { for (const j of jefes) if (!j.arranco || (j.sala?.phase === 'lobby' && ahora() - j.arranco > 5000)) { j.arranco = ahora(); j.manda({ t: 'start' }); } }, 1000);
await espera(1500);

// ping cada 50 ms por una conexión aparte: cuánto tarda el servidor en atender cualquier cosa
const tubo = new WebSocket(`ws://127.0.0.1:${puerto}`), pings = [];
await new Promise((r) => tubo.on('open', r));
tubo.on('pong', (d) => { if (M.midiendo) pings.push(ahora() - Number(String(d))); });
setInterval(() => tubo.ping(String(ahora())), 50);

async function medir(nombre, seg) {
  Object.assign(M, { retraso: [], cerca: [], hueco: [], eco: [], bytes: 0, msgs: 0, tipos: {}, corregidos: 0, midiendo: true }); pings.length = 0;
  todos.forEach((j) => { j.ultS = 0; });
  const a = uso(srv.pid), f0 = caja.frenado(), t = ahora(); let mb = 0;
  for (let s = 0; s < seg; s++) { await espera(1000); mb = Math.max(mb, uso(srv.pid).mb); }
  M.midiendo = false;
  const dt = (ahora() - t) / 1000, b = uso(srv.pid), f1 = caja.frenado();
  const r = {
    tramo: nombre, cpu: (b.cpu - a.cpu) / dt * 100, mb, kBs: M.bytes / dt / 1000, msgs: M.msgs / dt, gbHora: M.bytes / dt * 3600 / 1e9,
    cerca: [pct(M.cerca, 0.5), pct(M.cerca, 0.95), pct(M.cerca, 0.99)], retraso: [pct(M.retraso, 0.5), pct(M.retraso, 0.95), pct(M.retraso, 0.99)], hueco: [pct(M.hueco, 0.95), pct(M.hueco, 0.999), Math.max(0, ...pings.length ? [pct(M.hueco, 1)] : [])],
    ping: [pct(pings, 0.5), pct(pings, 0.95), pct(pings, 1)], eco: [pct(M.eco, 0.5), pct(M.eco, 0.95)], frenado: f1[1] > f0[1] ? (f1[0] - f0[0]) / (f1[1] - f0[1]) * 100 : 0,
    corregidos: M.corregidos, vivos: todos.filter((j) => j.vivo && j.estado !== 'fuera').length,
    tipos: Object.entries(M.tipos).sort((x, y) => y[1] - x[1]).slice(0, 9).map(([k, v]) => `${k} ${(v / dt / 1000).toFixed(1)}`).join(', '),
  };
  if (!JSON_) {
    const ms = (l) => l.map((v) => (Number.isFinite(v) ? v.toFixed(0) : '-')).join(' / ');
    console.log(`\n${nombre} (${seg} s, ${r.vivos} jugando)`);
    console.log(`  CPU ${r.cpu.toFixed(1)} % de un núcleo${CPU ? ` (tope ${CPU * 100} %, frenado el ${r.frenado.toFixed(0)} % de los ciclos)` : ''} · memoria ${mb.toFixed(0)} MB`);
    console.log(`  salida ${r.kBs.toFixed(0)} kB/s (${r.gbHora.toFixed(2)} GB por hora) · ${r.msgs.toFixed(0)} mensajes/s · kB/s por tipo: ${r.tipos}`);
    console.log(`  posición de los que están cerca: ${ms(r.cerca)} ms, lejos: ${ms(r.retraso)} ms (mitad / 95 % / 99 %) · hueco entre posiciones: ${ms(r.hueco)} ms (95 % / 99,9 % / peor)`);
    console.log(`  ping: ${ms(r.ping)} ms (mitad / 95 % / peor) · pared puesta: ${ms(r.eco)} ms · posiciones corregidas: ${r.corregidos}`);
  }
  return r;
}
if (!JSON_) {
  console.log(`${N} jugadores en ${SALAS} salas (${porSala.join(', ')})${CPU ? `, ${CPU} CPU` : ''}${MEM ? `, ${MEM} MB` : ''}`);
  console.log(`arranque ${(arranque / 1000).toFixed(1)} s · entrar los ${N}: ${(entrar / 1000).toFixed(1)} s (el peor ${(Math.max(...M.espera) / 1000).toFixed(1)} s, ${cpuEntrar.toFixed(2)} s de CPU)`);
}
const res = [await medir('bus y caída', 30), await medir('partida', SEG)];
if (ARRANQUES) {
  // dos salas nuevas de 2 mientras los demás juegan: una espera en el lobby (la isla se arma de a poco) y otra empieza apenas entran
  for (const [nombre, esperan] of [['otra sala empieza después de esperar', 12000], ['otra sala empieza de una', 0]]) {
    const dos = [new Jugador(1001), new Jugador(1002)];
    const midiendo = medir(nombre, 20);
    await dos[0].conectar(puerto); await dos[1].conectar(puerto, dos[0].codigo);
    await espera(esperan);
    const t = ahora(); dos[0].manda({ t: 'start' });
    while (!dos[0].W && ahora() - t < 15000) await espera(5);
    const tarda = ahora() - t;
    res.push(await midiendo);
    console.log(`  la partida arrancó ${dos[0].W ? `${tarda.toFixed(0)} ms después de tocar Empezar` : 'NUNCA'}`);
    dos.forEach((j) => { jugadores.delete(j.id); j.sale = true; j.ws.close(); });
  }
}
if (VISITAS) {
  const archivos = await archivosDe(puerto);
  for (const [nombre, op] of [['primera vez, modelos por jsDelivr', { sinModelos: true }], ['ya la tenían guardada', { repetida: true }]]) {
    const todas = Promise.all(Array.from({ length: VISITAS }, (_, k) => espera(k * 100).then(() => visitar(puerto, archivos, op)))); // entran en 5 segundos
    res.push(await medir(`${VISITAS} abren la página (${nombre})`, 20));
    const v = await todas, ms = v.map((x) => x.ms);
    console.log(`  la página tardó ${(pct(ms, 0.5) / 1000).toFixed(1)} s (la peor ${(pct(ms, 1) / 1000).toFixed(1)} s) · ${v[0].pedidos} pedidos y ${(v[0].bytes / 1e6).toFixed(2)} MB cada una`);
  }
}
if (JSON_) console.log(JSON.stringify({ n: N, salas: SALAS, arranque, entrar, res }));
console.log(`${M.partidas} partidas · conexiones cortadas: ${M.cortes} · errores en el servidor: ${errores.trim() ? '\n' + errores.slice(0, 1500) : 'ninguno'}`);
cerrando = true;
srv.kill('SIGINT'); await espera(500); caja.soltar();
fs.rmSync(datos, { recursive: true, force: true });
process.exit(M.cortes || errores.trim() ? 1 : 0);
