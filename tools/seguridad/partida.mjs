// Pruebas de trampas dentro de la partida. Lo más importante es lo primero: que a quien juega bien NUNCA se lo frene.
// Uso: node tools/seguridad/partida.mjs  → tiene que terminar con "todo OK". SEMILLA=n cambia el azar.
import { World } from '../../public/js/world.js';
import { moverPie, empujar, estadoPie, MOV } from '../../public/js/movimiento.js';
import { estadoCaida, fisicaAire, fisicaDeslizar, empezarDeslizar, terminarDeslizar, puedeDeslizar } from '../../public/js/caida.js';
import { tapado } from '../../public/js/lanzables.js';
import { normalizar, motivoNoEncaja } from '../../public/js/construccion.js';
import { WEAPONS, GRID, structKey } from '../../public/js/items.js';
import { darMargen, revisarMovimiento, siguienteEstado, dejarPlanear, seVen, vueloValido, anotarLugar, pasaBala } from '../../servidor/trampas.js';
import { TRAMPOLIN } from '../../public/js/pinchos.js';
import { centroDe } from '../../public/js/puertas.js';
import { premioPartida, PREMIOS, rng } from '../../public/js/tienda.js';
import { Cuentas } from '../../servidor/cuentas.js';
import { levantar, cliente, partida, espera } from '../util_servidor.mjs';
import * as THREE from 'three';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let fallas = 0;
const ok = (c, m) => { if (c) console.log('  ok ', m); else { fallas++; console.log('  MAL', m); } };
const semilla = Number(process.env.SEMILLA) || 7, rand = rng(semilla), entre = (a, b) => a + (b - a) * rand();
const base = new World(0, 1200);
const jugador = (id, pos, state = 'ground') => ({ id, state, alive: true, pos: [...pos], margen: null, auto: null });
const sala = (world, ps = []) => ({ world, autos: [], players: new Map(ps.map((p) => [p.id, p])), phase: 'playing' });

console.log(`Jugar bien no se frena (semilla ${semilla})`);
{
  // Personas de mentira con la física de verdad del juego: caen del bus, corren, saltan, trepan, se deslizan, nadan, suben
  // rampas y vuelan con granadas de impulso. La red junta y demora los mensajes.
  let mensajes = 0, frenados = 0, enAire = 0, aterrizo = 0, planeo = 0, primero = '';
  for (let n = 0; n < 60; n++) {
    const world = n % 4 ? base : base.copia(), poi = base.pois[n % base.pois.length];
    const x = poi.x + entre(-60, 60), z = poi.z + entre(-60, 60), aire = n % 3 === 0;
    const me = { pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(), yaw: entre(-3, 3), pitch: entre(-1.2, 0.5), state: aire ? 'falling' : 'ground', onGround: false, minVy: 0, ...estadoPie(), ...estadoCaida() };
    me.pos.y = aire ? world.terrainHeight(x, z) + 257 : world.groundHeight(x, z) + 0.01;
    const p = jugador(n + 1, me.pos.toArray(), me.state), room = sala(world, [p]);
    let t = 1e6, llega = t, manda = 0, corre = true, salta = 0, giro = 0, desliza = 0, imp = false, tramp = 0;
    const cola = [], fps = [20, 30, 60, 144][n % 4], dt = 1 / fps;
    for (let k = 0; k < (aire ? 70 : 40) * fps; k++) {
      t += dt * 1000;
      if (rand() < dt * 0.8) giro = entre(-2.5, 2.5);
      me.yaw += giro * dt;
      if (rand() < dt * 0.3) corre = !corre;
      if (rand() < dt * 1.2) salta = 0.13;
      if (rand() < dt * 0.4) desliza = 1.5;
      const fwd = new THREE.Vector3(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)), right = new THREE.Vector3(Math.cos(me.yaw), 0, -Math.sin(me.yaw));
      if (me.state !== 'ground') {
        const g0 = world.groundHeight(me.pos.x, me.pos.z, me.pos.y);
        if (rand() < dt * 0.2) me.pitch = entre(-1.4, 0.4);
        fisicaAire(me, { fwd, right, adelante: rand() < 0.95, atras: false, izq: false, der: false }, dt, me.pos.y - g0);
        world.moveBody(me.pos, me.vel, dt);
        const g = Math.max(world.groundHeight(me.pos.x, me.pos.z, me.pos.y), MOV.AGUA);
        if (me.pos.y <= g) { Object.assign(me, { state: 'ground', minVy: 0, onGround: true, salto: false }); me.pos.y = g; me.vel.y = 0; aterrizo++; }
      } else {
        if (salta > 0) { me.tSalto = salta; salta = 0; }
        if (n % 4 === 0 && me.onGround && rand() < dt * 1.5) {
          // rampa o piso adelante, como construyendo para subir
          const i = Math.floor((me.pos.x + fwd.x * 2) / GRID), j = Math.floor((me.pos.z + fwd.z * 2) / GRID), dir = Math.floor(rand() * 4);
          const s = normalizar({ type: rand() < 0.7 ? 'rampa' : 'piso', i, j, y: Math.round(me.pos.y / 2) * 2, dir, mat: 'madera', e: 0 });
          s.key = structKey(s); s.born = 0; s.dano = 0;
          if (!world.structs.has(s.key) && !motivoNoEncaja(world, s)) world.addStruct(s);
        }
        if (n % 5 === 1 && !imp && k > 20 * fps) { imp = true; const v = [entre(-15, 15), 20, entre(-15, 15)]; empujar(me, v); darMargen(p, 70, t); }
        // un trampolín: para arriba y, en lo más alto, el paracaídas
        if (n % 5 === 2 && !tramp && k > 15 * fps && me.onGround) { tramp = 1; empujar(me, [me.vel.x, TRAMPOLIN.VEL, me.vel.z]); cola.push({ en: llega = Math.max(llega, t + entre(20, 150)), rebote: true }); }
        else if (tramp === 1 && me.vel.y <= 0) { tramp = 2; if (!me.onGround && me.pos.y - world.groundHeight(me.pos.x, me.pos.z, me.pos.y) > 5) { me.state = 'glider'; planeo++; } }
        const nada = world.groundHeight(me.pos.x, me.pos.z, me.pos.y) < MOV.AGUA;
        if (desliza > 0) { desliza -= dt; if (puedeDeslizar(me, nada)) empezarDeslizar(me); }
        const ent = { x: fwd.x, z: fwd.z, fw: 1, lat: 0, corre, tira: false, saltando: false };
        const pend = (ax, az) => { const s = 1.5; return { x: (world.terrainHeight(ax + s, az) - world.terrainHeight(ax - s, az)) / (2 * s), y: (world.terrainHeight(ax, az + s) - world.terrainHeight(ax, az - s)) / (2 * s) }; };
        moverPie(world, me, ent, dt, (h) => { if (!nada && fisicaDeslizar(me, h, pend(me.pos.x, me.pos.z), fwd, desliza > 0)) return; terminarDeslizar(me); });
        if (!me.onGround) enAire++;
      }
      me.pos.x = Math.max(-900, Math.min(900, me.pos.x)); me.pos.z = Math.max(-900, Math.min(900, me.pos.z));
      manda -= dt;
      if (manda <= 0) {
        manda = Math.max(0, manda + 1 / 15);
        // 20 a 150 ms de demora y, cada tanto, un corte de hasta 2 s que después llega todo junto (siempre en orden)
        llega = Math.max(llega, t + entre(20, 150) + (rand() < 0.004 ? entre(500, 2000) : 0));
        cola.push({ en: llega, p: [+me.pos.x.toFixed(2), +me.pos.y.toFixed(2), +me.pos.z.toFixed(2)], s: me.state });
      }
      while (cola.length && cola[0].en <= t) {
        const m = cola.shift();
        if (m.rebote) { dejarPlanear(p, m.en); continue; }
        mensajes++;
        const s = siguienteEstado(p.state, m.s, p, m.en), no = revisarMovimiento(room, p, m.p, s, m.en);
        if (no) { frenados++; primero ||= `${no.por} n=${n} de ${p.pos} a ${m.p} (${p.state} → ${m.s})`; p.margen = null; }
        p.pos = m.p; p.state = s;
        if (s !== m.s) { frenados++; primero ||= `estado ${m.s} → ${s}`; }
      }
    }
  }
  ok(!frenados, `${mensajes} posiciones de 60 personas (${aterrizo} aterrizajes, ${enAire} cuadros en el aire): ${frenados} frenadas ${primero}`);
  ok(mensajes > 30000 && aterrizo >= 15 && enAire > 5000 && planeo >= 8, `y la prueba usa de todo (${planeo} saltos en trampolín)`);
}

console.log('Trampas al moverse');
{
  const [x, z] = [0, 0], w = base, g = Math.max(w.groundHeight(x, z), MOV.AGUA);
  // manda 15 posiciones por segundo durante `seg` y devuelve dónde quedó para el servidor y cuántas le frenaron
  const probar = (p, seg, f, s = 'ground', room = sala(w, [p])) => {
    let t = 1e6, no = 0;
    const N = Math.round(seg * 15);
    for (let k = 1; k <= N; k++) {
      t += 1000 / 15;
      const st = siguienteEstado(p.state, s), q = f(k / 15, p), r = revisarMovimiento(room, p, q, st, t);
      if (r) { no++; if (r.a) p.pos = r.a; } else { p.pos = q; p.state = st; }
    }
    return { p, no };
  };
  const q0 = () => jugador(1, [x, g, z]);
  let r = probar(q0(), 6, (t) => [x, g + 8 * t, z]);
  ok(r.p.pos[1] < g + 8, `subir volando: quedó a ${(r.p.pos[1] - g).toFixed(1)} m del piso (quería 48)`);
  r = probar(q0(), 10, (t, p) => [p.pos[0] + 0.5, g + 3, z]);
  ok(r.no > 30 && r.p.pos[1] <= g + 4.4, `flotar a 3 m: ${r.no} de 150 frenadas`);
  r = probar(q0(), 20, (t, p) => { const X = p.pos[0] + 22 / 15; return [X, Math.max(w.groundHeight(X, z, p.pos[1] + 1), MOV.AGUA), z]; });
  ok(Math.abs(r.p.pos[0] - x) < 340 && r.no, `correr a 22 m/s 20 segundos: avanzó ${Math.abs(r.p.pos[0] - x).toFixed(0)} m (quería 440)`);
  r = probar(q0(), 5, (t) => [x, g - 4, z]);
  ok(r.p.pos[1] >= g - 1.5, 'meterse abajo del piso no se puede');
  ok(siguienteEstado('ground', 'falling') === 'ground' && siguienteEstado('ground', 'glider') === 'ground', 'desde el piso no se vuelve a caer del bus ni a abrir el paracaídas');
  ok(siguienteEstado('falling', 'glider') === 'glider' && siguienteEstado('glider', 'ground') === 'ground' && siguienteEstado('glider', 'xx') === 'glider', 'cayendo, sí');
  const alto = jugador(1, [x, g + 60, z], 'glider');
  r = probar(alto, 40, (t, p) => [p.pos[0] + 2, g + 60, z], 'glider');
  ok(r.no > 100, `planear sin bajar nunca: ${r.no} de 600 frenadas`);
}

console.log('Tirar a través de paredes');
{
  const w = base.copia(), room = sala(w);
  // un pedazo de terreno plano y sin nada
  let c = null;
  for (let i = -100; i < 100 && !c; i++) for (let j = -100; j < 100 && !c; j++) {
    const X = i * GRID, Z = j * GRID, h = w.terrainHeight(X, Z);
    let plano = h > 1;
    for (let dx = -8; dx <= 24 && plano; dx += 2) for (let dz = -8; dz <= 8 && plano; dz += 2) plano = Math.abs(w.terrainHeight(X + dx, Z + dz) - h) < 0.4;
    w.sol.near(X + 8, Z, 22, () => { plano = false; });
    if (plano) c = [X, h, Z];
  }
  const a = jugador(1, [c[0] + 2, c[1], c[2] + 2]), b = jugador(2, [c[0] + 14, c[1], c[2] + 2]);
  ok(seVen(room, a, b, 5000), 'sin nada en el medio, vale');
  const pared = (i, y, j, dir = 1) => { const s = normalizar({ type: 'pared', i, j, y, dir, mat: 'metal', e: 0 }); s.key = structKey(s); s.born = 0; s.dano = 0; w.addStruct(s); return s; };
  const i0 = Math.floor(c[0] / GRID) + 1, j0 = Math.floor(c[2] / GRID), y0 = Math.round(c[1] / 2) * 2 - 2;
  const P = [];
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let y = y0; y <= y0 + 4; y += 4) P.push(pared(i0, y, j));
  ok(!seVen(room, a, b, 5000), 'con una pared construida en el medio, no');
  for (const s of P) s.born = 4900;
  ok(seVen(room, a, b, 5000), 'si la pared recién se puso (el tiro ya venía), vale');
  for (const s of P) s.born = 0;
  // el que recibe acaba de meterse atrás de la pared: el que tira todavía lo veía afuera
  anotarLugar(b, 4600); b.hist[0].p = [c[0] + 1, c[1], c[2] + 6]; anotarLugar(b, 4950);
  ok(seVen(room, a, b, 5000), 'si hace un instante estaba a la vista, vale (demora de la red)');
  ok(!seVen(room, a, b, 9000), 'pero no si pasó hace rato');

  // una puerta: cerrada tapa, abierta o recién cerrada no
  {
    const mundo = base.copia(), libre = (h, antes) => { const m = centroDe(h, 0), [nx, nz] = h.n; return pasaBala(mundo, [m.x - nx * 0.6, m.y, m.z - nz * 0.6], [m.x + nx * 0.6, m.y, m.z + nz * 0.6], antes); };
    const todas = [...mundo.puertas.porId.values()], cerradas = todas.filter((h) => !libre(h, 5000)).length;
    for (const h of todas) { mundo.puertas.poner(h.id, 1); h.cambio = 4000; }
    const abiertas = todas.filter((h) => libre(h, 5000)).length;
    for (const h of todas) { mundo.puertas.poner(h.id, 0); h.cambio = 4900; }
    const recien = todas.filter((h) => libre(h, 4400)).length;
    ok(todas.length > 100 && cerradas === todas.length && abiertas === todas.length && recien === todas.length, `las ${todas.length} puertas: ${cerradas} cerradas tapan, ${abiertas} abiertas y ${recien} recién cerradas dejan pasar`);
  }

  // comparar con una cuenta aparte, más lenta: si algún rayo del que tira está libre, el servidor lo acepta
  let libres = 0, tapadas = 0, mal = 0, ej = '';
  const pt = (q, h, l = 0, d = [0, 0]) => ({ x: q[0] - d[1] * l, y: q[1] + h, z: q[2] + d[0] * l });
  for (let k = 0; k < 500; k++) {
    const poi = base.pois[k % base.pois.length], sitio = () => { const X = poi.x + entre(-35, 35), Z = poi.z + entre(-35, 35); return [X, base.groundHeight(X, Z, base.terrainHeight(X, Z) + (rand() < 0.5 ? 0.5 : 5)), Z]; };
    const A = jugador(1, sitio()), B = jugador(2, sitio()), D = Math.hypot(B.pos[0] - A.pos[0], B.pos[2] - A.pos[2]) || 1, d = [(B.pos[0] - A.pos[0]) / D, (B.pos[2] - A.pos[2]) / D];
    // la cámara: a la altura de la cabeza y corrida al costado, si ahí no hay pared
    const cabeza = pt(A.pos, 1.65), ojo = pt(A.pos, 1.9, 0.8, d), sale = tapado({ ...base, circles: [], terrainHeight: (x, z) => base.terrainHeight(x, z), structsCerca() {}, structs: base.structs, sol: base.sol }, cabeza, ojo) ? cabeza : ojo;
    const W = { circles: [], terrainHeight: (x, z) => base.terrainHeight(x, z), structs: new Map(), sol: base.sol, puertas: base.puertas };
    const ve = [[1.95, 0], [1, 0], [1.3, 0.3], [1.3, -0.3]].some(([h, l]) => !tapado(W, sale, pt(B.pos, h, l, d)));
    const sv = seVen(sala(base), A, B, 0);
    if (ve) { libres++; if (!sv) { mal++; ej ||= JSON.stringify([A.pos, B.pos]); } } else if (!sv) tapadas++;
  }
  ok(!mal && libres > 60, `${libres} tiros con el camino libre en los pueblos: ${mal} rechazados ${ej}`);
  ok(tapadas > 60, `y ${tapadas} imposibles que no valen`);
  const lejos = jugador(1, [0, 60, 0]), otro = jugador(2, [250, 60, 0]);
  const t0 = performance.now(); for (let k = 0; k < 2000; k++) seVen(sala(base), k % 2 ? a : lejos, k % 2 ? b : otro, 5000);
  ok((performance.now() - t0) / 2000 < 1, `cuesta ${((performance.now() - t0) / 2000).toFixed(3)} ms por tiro`);

  // balas y cohetes que viajan
  const F = WEAPONS.francotirador, C = WEAPONS.lanzacohetes, desde = [c[0] + 2, c[1] + 1.5, c[2] + 2];
  for (const s of P) w.removeStruct(s.key);
  // donde pega la bala según el dibujo del cliente (pasos de 1/60 s)
  const volar = (def, v, seg) => { const p = [...desde], q = [...v]; for (let t = 0; t < seg; t += 1 / 60) { p[0] += q[0] / 60; p[1] += q[1] / 60; p[2] += q[2] / 60; q[1] -= def.cae / 60; } return p; };
  const recta = [F.vel, 0, 0];
  ok(vueloValido(room, { from: desde, v: recta, t: 0 }, volar(F, recta, 0.3), F, 300), 'una bala que siguió su camino vale');
  ok(!vueloValido(room, { from: desde, v: recta, t: 0 }, [c[0] + 2, c[1] + 1, c[2] + 60], F, 300), 'una que pegó para otro lado, no');
  const largo = [F.vel * 0.98, F.vel * 0.199, 0];
  ok(vueloValido(room, { from: [0, 90, 0], v: largo, t: 0 }, ((o) => o.map((n, i) => n + [0, 90, 0][i] - desde[i]))(volar(F, largo, 2.2)), F, 2200), 'a 570 m, con la caída, también vale');
  for (const s of P) w.addStruct(s);
  ok(!vueloValido(room, { from: desde, v: [C.vel, 0, 0], t: 1000 }, [desde[0] + 12, desde[1], desde[2]], C, 5000), 'un cohete no atraviesa una pared');
  ok(!vueloValido(room, { from: desde, v: [5, 0, 0], t: 0 }, [desde[0] + 1, desde[1], desde[2]], C, 5000), 'ni va a otra velocidad');
}

console.log('Pavos sin jugar');
{
  ok(premioPartida({ gano: true, contraPersonas: true, seg: 10 }).detalle.victoria === 0, 'ganar porque el otro se fue al toque no da los pavos de la victoria');
  ok(premioPartida({ gano: true, contraPersonas: true, seg: 200 }).total === PREMIOS.partida + PREMIOS.victoria, 'ganar una partida de verdad, sí');
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-seg-'));
  let t = Date.UTC(2026, 11, 23, 15);
  const c = new Cuentas({ carpeta, ahora: () => t, log: { warn() {} } });
  await c.registrar('Vicio', 'clave-larga-1');
  const u = c.usuario('vicio'), D = { killsPersonas: 20, gano: true, contraPersonas: true, seg: 300 };
  let ult; for (let i = 0; i < 30; i++) ult = c.premiar(u, D);
  ok(u.pavos === 1000 + PREMIOS.maxDia && ult.total === 0 && ult.tope, `por día se ganan hasta ${PREMIOS.maxDia} pavos jugando`);
  t += 86400000;
  ok(c.premiar(u, D).total === 670, 'al otro día vuelve a sumar');
  await c.guardarYa(); fs.rmSync(carpeta, { recursive: true, force: true });
}

console.log('Contra el servidor de verdad');
{
  const S = await levantar({ SF_PRUEBAS: '', SF_JUGADORES_MAPA: '30' });
  const [a, b] = await partida(S.PORT, 2, { x: 5000 });
  b.limpiar();
  a.send({ t: 'state', p: [0, 40, 0], r: 0, s: 'ground' });
  ok(await a.hasta((m) => m.t === 'corregir', 2000) && !b.de('state').length, 'teletransportarse: lo devuelve y nadie lo ve');
  const d = await cliente(S.PORT);
  let malas = 0;
  for (let i = 0; i < 40; i++) d.send({ t: 'join', code: `ZZZ${i}Z`, name: 'x' });
  await espera(300);
  malas = d.de('error').filter((m) => /código/.test(m.message)).length;
  ok(malas <= 10 && d.de('error').length > malas, `probar códigos de sala a lo loco: solo contesta ${malas} de 40`);
  ok(!S.salida.includes('Error'), 'sin errores en la consola' + (S.salida.match(/Error[\s\S]{0,300}/)?.[0] || ''));
  for (const c of [a, b, d]) c.ws.close();
  S.cerrar();
}
console.log(fallas ? `\n${fallas} FALLAS` : '\ntodo OK');
process.exit(fallas ? 1 : 0);
