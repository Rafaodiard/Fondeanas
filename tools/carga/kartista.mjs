// Una persona simulada de Kartazo para carrera.mjs: maneja con el piloto automático y manda lo mismo que el navegador (su
// kart 15 veces por segundo, las cajas que agarra, los poderes que usa y cuándo llega).
import WebSocket from 'ws';
import { espera } from '../util_servidor.mjs';
import { pistaDe } from '../../public/juegos/karts/js/pistas.js';
import { mover, nuevoKart, prestaciones, ubicarKart } from '../../public/juegos/karts/js/fisica.js';
import { manejar, nuevaMente } from '../../public/juegos/karts/js/piloto.js';
import { BYTES, RADIO_CAJA, escribir } from '../../public/juegos/karts/js/poderes.js';
import { combinar } from '../../public/juegos/karts/js/catalogo.js';

export function kartista(PORT) {
  return new Promise((listo, no) => {
    const ws = new WebSocket(`ws://localhost:${PORT}/ws/karts`), p = { ws, id: 0, msgs: [], bytes: 0 };
    let c = null, reloj = null;
    p.de = (t) => p.msgs.filter((m) => m.t === t);
    p.manda = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
    p.hasta = async (f, ms = 5000) => { const fin = Date.now() + ms; let i = 0; while (Date.now() < fin) { for (; i < p.msgs.length; i++) if (f(p.msgs[i])) return p.msgs[i]; await espera(15); } return null; };
    function correr(larga) {
      const pista = pistaDe(c.pista), slot = c.grilla.findIndex((g) => g.id === p.id), g = c.grilla[slot];
      if (!g) return;
      const k = nuevoKart(prestaciones(combinar(g.piloto, g.kart), c.cilindrada)), mente = nuevaMente('normal'), buf = Buffer.alloc(BYTES + 1), v = new DataView(buf.buffer, buf.byteOffset, buf.length);
      ubicarKart(k, pista, pista.grilla(slot)); buf[0] = 2;
      k.avance = -((pista.sLargada - k.sEje + pista.largo * 1.5) % pista.largo - pista.largo / 2);
      let antes = Date.now(), caja = 0, fin = false;
      clearInterval(reloj);
      reloj = setInterval(() => {
        const a = Date.now(); let dt = Math.min(0.2, (a - antes) / 1000); antes = a;
        if (a < larga) return;
        k.bloqueado = false;
        for (; dt > 0; dt -= 1 / 60) mover(k, manejar(k, mente, pista, 1 / 60), 1 / 60, pista);
        k.eventos.length = 0;
        escribir(v, 1, slot, k, a); if (ws.readyState === 1) ws.send(buf);
        const i = pista.cajas.findIndex((q) => Math.hypot(q.x - k.x, q.z - k.z) < RADIO_CAJA);
        if (i >= 0 && a - caja > 1000) { caja = a; p.manda({ t: 'caja', i }); }
        if (!fin && k.avance >= c.vueltas * pista.largo) { fin = true; p.manda({ t: 'llegue', tiempo: a - larga }); }
      }, 1000 / 15);
    }
    ws.on('message', (d, bin) => {
      p.bytes += d.length;
      if (bin) return;
      const m = JSON.parse(d); p.msgs.push(m);
      if (m.t === 'hola') { p.id = m.id; p.codigo = m.sala.codigo; } else if (m.t === 'carrera') { c = m.carrera; pistaDe(c.pista); p.manda({ t: 'cargue', n: c.n }); } else if (m.t === 'largada') correr(m.larga); else if (m.t === 'poder') setTimeout(() => p.manda({ t: 'usar' }), 1900); else if (m.t === 'resultados') { clearInterval(reloj); p.manda({ t: 'seguir' }); }
    });
    ws.on('open', () => listo(p)); ws.on('error', no); ws.on('close', () => clearInterval(reloj));
  });
}
