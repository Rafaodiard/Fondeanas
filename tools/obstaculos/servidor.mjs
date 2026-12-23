// Pruebas del servidor de Gran Tropezón con conexiones de verdad: node tools/obstaculos/servidor.mjs (~1 min)
// Las personas de la prueba corren con el mismo cerebro que los bots, pero de este lado y mandando su posición.
import WebSocket from 'ws';
import { levantar, espera } from '../util_servidor.mjs';
import { crearMundo, crearCorredor, mover, reaparecer } from '../../public/juegos/obstaculos/js/fisica.js';
import { crearRecorrido, fondo } from '../../public/juegos/obstaculos/js/recorridos.js';
import { estadoDe, escribir, LARGO, planRondas } from '../../public/juegos/obstaculos/js/reglas.js';
import { crearCerebro, pensar } from '../../servidor/juegos/obstaculosBots.js';

let mal = 0;
const ok = (c, q) => { console.log(`${c ? '  ok ' : 'FALLA'} ${q}`); if (!c) mal++; };

export function persona(PORT, { corre = true, dif = 'dificil' } = {}) {
  return new Promise((listo, no) => {
    const ws = new WebSocket(`ws://localhost:${PORT}/ws/obstaculos`), p = { ws, id: 0, msgs: [], estados: 0, bytes: 0, desfase: 0 };
    p.de = (t) => p.msgs.filter((m) => m.t === t);
    p.hasta = async (f, ms = 5000) => { const fin = Date.now() + ms; let i = 0; while (Date.now() < fin) { for (; i < p.msgs.length; i++) if (f(p.msgs[i])) return p.msgs[i]; await espera(15); } return null; };
    p.manda = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
    let R, M, j, b, reloj, vivo = false, punto = 0;
    const parar = () => { clearInterval(reloj); vivo = false; };
    ws.on('message', (raw, bin) => {
      p.bytes += raw.length;
      if (bin) { p.estados++; return; }
      const m = JSON.parse(raw); p.msgs.push(m);
      if (m.t === 'hola') { p.id = m.id; p.codigo = m.sala.codigo; p.vuelta = m.vuelta; }
      if (m.t === 'ronda') {
        parar(); const yo = m.corren.find((q) => q[0] === p.id);
        R = crearRecorrido(m.id, m.semilla); M = crearMundo(R); punto = 0; vivo = !!yo;
        for (const [i, t] of R.caidas) M.caidas.set(i, t);
        if (yo) { const s = R.salidas[yo[1]]; j = crearCorredor(s[0], s[1], s[2], s[3] || 0); b = crearCerebro(dif); }
        p.manda({ t: 'listo', ronda: m.n });
      }
      if (m.t === 'larga' && vivo && corre) {
        let t = 0; const ent = {}, dv = new DataView(new ArrayBuffer(LARGO + 4)); let n = 0;
        reloj = setInterval(() => {
          const a = (Date.now() - m.t0) / 1000;
          if (a - t > 0.5) t = a - 0.1;
          while (t + 1 / 30 <= a) {
            t += 1 / 30; pensar(M, R, b, j, t, 1 / 30, ent); mover(M, j, ent, t, 1 / 30);
            j.ev.forEach((e, k) => { if (e === 'puerta') p.manda({ t: 'puerta', i: j.ev[k + 1] }); if (e === 'pisa' && R.pisa && !M.caidas.has(j.ev[k + 1])) { M.caidas.set(j.ev[k + 1], t + R.pisa); p.manda({ t: 'pisa', i: j.ev[k + 1] }); } });
            if (R.puntos[punto + 1] && j.piso && j.z < R.puntos[punto + 1].p[2]) punto++;
            if (R.tipo === 'carrera' && j.y < fondo(R, b.tramo)) { const q = R.puntos[punto].p; reaparecer(j, q[0], q[1] + 0.4, q[2] - 0.6); b.mMax = 0; }
          }
          if (++n % 2 === 0 || j.y < R.vacio) { dv.setUint32(0, Math.max(0, t * 1000), true); escribir(dv, 4, estadoDe(M, j)); if (ws.readyState === 1) ws.send(Buffer.from(dv.buffer)); }
        }, 40);
      }
      if (m.t === 'finRonda' || m.t === 'podio') parar();
      if (m.t === 'puerta') M?.rotas.add(m.i);
    });
    ws.on('open', () => listo(p)); ws.on('error', no); ws.on('close', parar);
  });
}

if (process.argv[1].endsWith('servidor.mjs')) {
  ok(planRondas(24).join() === '15,10,6,1' && planRondas(1).join() === '1,1' && planRondas(2).at(-1) === 1, `plan de rondas ${[24, 16, 8, 4, 2, 1].map((n) => planRondas(n).join('-')).join(' · ')}`);
  const s = await levantar({ SF_TROPEZON_RAPIDO: '0.06', SF_TROPEZON: 'puertas,merienda', SF_TROPEZON_AGUANTE: '14' });
  ok(s.vivo, 'arranca el servidor');
  const a = await persona(s.PORT), c = await persona(s.PORT);
  a.manda({ t: 'crear', nombre: 'Ana' });
  await a.hasta((m) => m.t === 'hola');
  ok(/^[A-Z2-9]{5}$/.test(a.codigo), `sala con código ${a.codigo}`);
  c.manda({ t: 'unirse', codigo: a.codigo.toLowerCase(), nombre: 'Beto' });
  const h = await c.hasta((m) => m.t === 'hola');
  ok(h?.sala.jugadores.length === 2, 'se une por código');
  c.manda({ t: 'empezar' }); await espera(150);
  ok(!a.de('ronda').length, 'solo empieza el anfitrión');
  a.manda({ t: 'opciones', total: 8, dif: 'dificil' });
  ok((await c.hasta((m) => m.t === 'sala' && m.sala.opciones.total === 8))?.sala.opciones.dif === 'dificil', 'el anfitrión elige los bots');
  a.manda({ t: 'empezar' });
  const r1 = await a.hasta((m) => m.t === 'ronda');
  ok(r1?.corren.length === 8 && r1.de === 3 && r1.id === 'puertas', `primera ronda: ${r1?.corren.length} corredores, pasan ${r1?.clasifican}`);
  ok(!!(await c.hasta((m) => m.t === 'larga')), 'larga cuando cargaron todos');
  a.ws.send(Buffer.alloc(3)); a.ws.send(Buffer.alloc(15, 255)); a.manda({ t: 'puerta', i: 'x' }); a.manda({ t: 'puerta', i: 1e9 }); a.manda({ t: 'pisa', i: -4 }); a.manda({ t: 'agarra', id: 99999 }); a.manda({ t: 'gesto', g: {} });
  const f1 = await a.hasta((m) => m.t === 'finRonda', 90000);
  ok(f1 && f1.pasan.length === r1.clasifican && f1.pasan.length + f1.quedan.length === 8, `termina la ronda: pasan ${f1?.pasan.length}, quedan ${f1?.quedan.length}`);
  ok(a.de('puerta').length > 0, `se rompen puertas (${a.de('puerta').length})`);
  ok(a.de('llega').every((m, i) => m.puesto === i + 1), 'los puestos de llegada van en orden');
  const p = await a.hasta((m) => m.t === 'podio', 200000);
  ok(p && a.de('finRonda').length >= 1 && (p.gana === null || p.orden[0] === p.gana), `podio después de ${a.de('finRonda').length} rondas, gana ${p?.gana}`);
  ok(new Set(p?.orden).size === 8, 'la tabla tiene a los 8');
  const v = await a.hasta((m) => m.t === 'sala' && m.sala.fase === 'sala' && a.msgs.indexOf(m) > a.msgs.indexOf(p), 5000);
  ok(v?.sala.jugadores.length === 2, 'vuelve a la sala sin los bots');
  ok(s.vivo && !/Error|TypeError/.test(s.salida), 'sin errores en el servidor' + (/Error/.test(s.salida) ? s.salida.slice(-600) : ''));
  console.log(`  bajada por persona: ${(a.bytes / 1024).toFixed(0)} KB en toda la partida, ${a.estados} mensajes de posiciones`);
  s.cerrar();
  console.log(mal ? `${mal} FALLAS` : 'todo OK');
  process.exit(mal ? 1 : 0);
}
