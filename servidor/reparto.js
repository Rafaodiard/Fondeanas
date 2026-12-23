// Quién se entera de la posición de quién, y cada cuánto. Es lo que más datos gasta: con 50 jugadores en 4 salas salían
// 4 GB por hora mandando todo a todos. Acá cada uno recibe:
// - a los que tiene cerca (o adelante cuando apunta), todos los estados: 15 por segundo;
// - a los de más lejos, menos seguido (el cliente los recorre igual de parejo, interpolar.js);
// - a los que están quietos, dos veces por segundo; al moverse va también el último estado quieto, para que arranque a tiempo;
// - nunca lo propio. Si no hay nada nuevo, igual le llega un mensaje vacío por segundo: así sabe que la conexión sigue viva.
// Los tiros viajan en el mismo mensaje, a los que los pueden oír. Todo en binario (public/js/estados.js).
// Los clientes que no piden binario (`bin` al entrar: las pruebas y pestañas viejas) reciben todo en JSON como antes (server.js).
import { escribirEstado, escribirTiro, juntar, ESTADOS_POR_MENSAJE } from '../public/js/estados.js';

export const CERCA = 70, MEDIO = 160;      // metros
export const CADA_MEDIO = 110, CADA_LEJOS = 210, CADA_QUIETO = 500, VACIO = 1000; // ms
const MIRA = Math.cos(0.3);                 // apuntando, todo lo que está a menos de ~17° de la mira va completo
const OYE = { francotirador: 520 }, OYE_TIRO = 360; // m: hasta dónde suena un tiro (audio.js DIST)
const ATASCADO = 64 * 1024; // bytes sin salir: a esa conexión no se le suman más posiciones, que ya van a ser viejas

// ¿Cambió algo que se vea? (todo menos el reloj)
const igual = (a, b) => a.p[0] === b.p[0] && a.p[1] === b.p[1] && a.p[2] === b.p[2] && a.r === b.r && a.s === b.s && a.a === b.a && a.k === b.k
  && a.i === b.i && a.b === b.b && !a.rl && !b.rl && a.h?.[0] === b.h?.[0] && a.h?.[1] === b.h?.[1] && !a.x?.some((v) => v) && !b.x?.some((v) => v);

/** Llegó un estado nuevo del jugador p. */
export function anotar(p, m) {
  const v = p.red, n = p.nRed = (p.nRed || 0) + 1; // la cuenta no vuelve a cero aunque se olvide lo anterior
  const quieto = v && igual(v.m, m);
  // antes: el estado anterior, por si hay que mandarlo cuando deja de estar quieto
  p.red = { n, m, bytes: null, cambio: quieto ? v.cambio : n, antes: quieto ? v.antes : v ? { n: v.n, m: v.m, bytes: v.bytes } : null };
}
export function anotarTiro(room, m) { (room.tiros ||= []).push(m); }
/** Murió o empieza otra partida: no queda ninguna posición vieja por mandar. */
export function olvidar(p) { p.red = null; }

// Autos: el estado de cada uno (JSON) también va menos seguido a los que están lejos, pero el último siempre llega.
/** Estado nuevo del auto m.a; `de`: quién lo simula (no le hace falta). */
export function anotarAuto(room, m, de) {
  const todos = (room.autosRed ||= new Map()), v = todos.get(m.a);
  todos.set(m.a, { n: (v?.n || 0) + 1, texto: JSON.stringify(m), p: m.p, de });
}
/** Manda ya lo que falte de un auto (antes de avisar que explotó o que cambió quién va). */
export function autoYa(room, a) {
  const r = room.autosRed?.get(a);
  if (r) for (const q of room.players.values()) mandarAuto(q, a, r, 0);
}
function mandarAuto(q, a, r, ahora) {
  if (!q.ws || q.ws.readyState !== 1 || q.id === r.de) return;
  const visto = (q.vistoAutos ||= new Map());
  let v = visto.get(a);
  if (!v) visto.set(a, v = { n: 0, t: 0 });
  if (v.n >= r.n) return;
  v.n = r.n; if (ahora) v.t = ahora;
  q.ws.send(r.texto);
}

const bytes = (r) => (r.bytes ||= escribirEstado(r.m));

/** Desde dónde mira q: su lugar, el del que está mirando si quedó eliminado, o el bus. */
function lugar(room, q, ahora, busPos) {
  if (q.state === 'bus') { const b = busPos(room, ahora); return [b.x, b.y, b.z]; }
  if (!q.alive && q.mira) { const o = room.players.get(q.mira); if (o?.alive) return o.pos; }
  return q.pos;
}
/** Cada cuántos ms le llega a q (que está en `yo`) lo que pasa en p. */
export function cadaCuanto(q, yo, p) {
  const dx = p[0] - yo[0], dz = p[2] - yo[2], d = Math.hypot(dx, p[1] - yo[1], dz);
  if (d < CERCA) return 0;
  const m = q.alive && q.red?.m;
  if (m?.a && (-Math.sin(m.r) * dx - Math.cos(m.r) * dz) > MIRA * Math.hypot(dx, dz)) return 0;
  return d < MEDIO ? CADA_MEDIO : CADA_LEJOS;
}

/** Manda a cada conexión binaria lo que le toca. Se llama 20 veces por segundo por sala. */
export function repartir(room, ahora, busPos) {
  if (room.autosRed?.size) {
    for (const q of room.players.values()) {
      if (!q.ws || q.ws.bufferedAmount > ATASCADO) continue;
      const yo = lugar(room, q, ahora, busPos);
      for (const [a, r] of room.autosRed) if (ahora - (q.vistoAutos?.get(a)?.t || 0) >= cadaCuanto(q, yo, r.p) - 12) mandarAuto(q, a, r, ahora);
    }
  }
  const tiros = room.tiros?.length ? room.tiros.map((m) => ({ m, b: escribirTiro(m), oye: OYE[m.w] || OYE_TIRO })) : null;
  room.tiros = null;
  for (const q of room.players.values()) {
    if (!q.ws || !q.bin || q.ws.readyState !== 1 || q.ws.bufferedAmount > ATASCADO) continue;
    const yo = lugar(room, q, ahora, busPos), visto = (q.visto ||= new Map()), l = [];
    for (const p of room.players.values()) {
      const r = p.red;
      if (p === q || !r) continue;
      let v = visto.get(p.id);
      if (!v) visto.set(p.id, v = { n: 0, t: 0 });
      if (v.n > r.n) v.n = 0;
      if (r.n === v.n) continue;
      const quieto = r.cambio <= v.n, pasaron = ahora - v.t;
      if (pasaron < (quieto ? CADA_QUIETO : cadaCuanto(q, yo, r.m.p)) - 12) continue; // 12: que un tic adelantado no espere al siguiente
      // venía quieto y se le salteaban estados: sin el último, el cliente creería que se fue moviendo todo ese rato
      if (!quieto && v.quieto && r.antes?.n > v.n) l.push(bytes(r.antes));
      l.push(bytes(r));
      v.n = r.n; v.t = ahora; v.quieto = quieto;
    }
    const oidos = tiros ? tiros.filter(({ m, oye }) => m.id !== q.id && Math.hypot(m.from[0] - yo[0], m.from[1] - yo[1], m.from[2] - yo[2]) < oye).map((x) => x.b) : [];
    if (!l.length && !oidos.length && ahora - (q.tVacio || 0) < VACIO) continue;
    q.tVacio = ahora;
    q.ws.send(juntar(l.slice(-ESTADOS_POR_MENSAJE), oidos));
  }
}
