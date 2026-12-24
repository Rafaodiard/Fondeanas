// Equipos en el servidor: quién es compañero de quién, el derribado que pierde vida en el piso y levantarlo. Las reglas y
// los tiempos están en public/js/equipos.js; server.js decide el daño, las eliminaciones y quién gana.
import { DERRIBADO, VUELTA, alLado, hayVuelta, claveEquipo, mismoEquipo, modoDe, repartirEquipos } from '../public/js/equipos.js';

const LISTA_MS = 400; // cada cuánto se revisa si cambió la vida de alguien del equipo

export const esAliado = (room, a, b) => mismoEquipo(room.modo, a, b);
export const deEquipo = (room, p) => (modoDe(room.modo).tam > 1 && p.eq ? [...room.players.values()].filter((q) => q.eq === p.eq) : [p]);
const enPie = (room, p) => deEquipo(room, p).filter((q) => q !== p && q.alive && !q.caido);

/** Equipos con alguien vivo (derribado cuenta). */
export const equiposVivos = (room) => new Set([...room.players.values()].filter((p) => p.alive).map((p) => claveEquipo(room.modo, p)));

export function repartir(room) { return repartirEquipos(room.modo, [...room.players.values()].sort((a, b) => a.id - b.id)); }

/** En la sala: pasarse a otro equipo (o a uno nuevo). */
export function elegir(room, p, eq) {
  const { tam } = modoDe(room.modo);
  if (tam === 1 || !Number.isInteger(eq) || eq < 1 || eq > 24 || eq === p.eq) return false;
  if ([...room.players.values()].filter((q) => q.eq === eq).length >= tam) return false;
  p.eq = eq;
  return true;
}

/** ¿Al quedarse sin vida queda derribado en vez de eliminado? Solo si alguien del equipo sigue en pie para levantarlo. */
export const quedaDerribado = (room, p) => !p.caido && !p.bot && p.state !== 'bus' && enPie(room, p).length > 0;

/** ctx: { broadcast, inventario(p) }. quien: el que lo derribó (o null). */
export function derribar(room, p, quien, causa, now, ctx) {
  const g = quien && p.ultimoGolpe?.de === quien.id ? p.ultimoGolpe : null;
  soltar(room, p, ctx);
  p.caido = { por: quien && quien !== p ? quien.id : null, causa, golpe: g, t: now };
  p.hp = DERRIBADO.vida; p.shield = 0;
  p.use = null; p.recarga = null; p.abriendo = null; p.enVuelo?.clear();
  ctx.broadcast(room, {
    t: 'derribo', id: p.id, by: p.caido.por, cause: causa, ...(g?.head ? { head: true } : {}), ...(g?.rareza !== undefined ? { rareza: g.rareza } : {}),
    ...(p.caido.por ? { dist: Math.round(Math.hypot(...p.pos.map((n, i) => n - quien.pos[i]))) } : {}),
  });
  ctx.inventario(p);
}

/** Empieza a levantar a un compañero (se mantiene la tecla; termina solo a los DERRIBADO.levantar segundos). */
export function ayudar(room, p, id, now, ctx) {
  const q = room.players.get(id);
  if (!q?.caido || !q.alive || q.caido.ayuda || p.caido || !p.alive || p.state !== 'ground' || !esAliado(room, p, q) || !alLado(p.pos, q.pos, 0.6)) return false;
  soltar(room, p, ctx);
  q.caido.ayuda = { id: p.id, t: now };
  p.levanta = q.id;
  p.use = null; p.recarga = null; p.abriendo = null;
  ctx.broadcast(room, { t: 'levantando', id: q.id, by: p.id, dura: DERRIBADO.levantar });
  return true;
}

/** Deja de levantar al que estaba levantando (soltó la tecla, se alejó, hizo otra cosa o cayó). */
export function soltar(room, p, ctx) {
  if (!p.levanta) return;
  const q = room.players.get(p.levanta);
  p.levanta = null;
  if (q?.caido?.ayuda?.id !== p.id) return;
  q.caido.ayuda = null;
  ctx.broadcast(room, { t: 'levantando', id: q.id, by: null });
}

// ---------- Volver ----------
/** Lo acaban de eliminar y su equipo sigue: ¿vuelve? Guarda cuándo en p.vuelve (0 = no). */
export function anotarVuelta(room, p, now) { p.vuelve = !p.bot && hayVuelta(room.modo, room.storm, now) ? now + VUELTA.espera * 1000 : 0; }
/** Una eliminación de `p` acerca la vuelta de sus compañeros. */
export function acercarVuelta(room, p, now, ctx) {
  const eq = deEquipo(room, p);
  for (const q of eq) {
    if (!q.vuelve || q.alive) continue;
    q.vuelve = Math.min(q.vuelve, Math.max(now + VUELTA.minimo * 1000, q.vuelve - VUELTA.baja * 1000));
    for (const x of eq) ctx.enviar(x, { t: 'vuelve', id: q.id, en: q.vuelve });
  }
}
/** Dónde aparece: cerca de un compañero en pie y adentro de la zona. null = todavía no hay al lado de quién. */
export function lugarVuelta(room, p, zona, rand = Math.random) {
  const cerca = enPie(room, p).filter((q) => q.state !== 'bus').sort((a, b) => (b.state === 'ground') - (a.state === 'ground'))[0];
  if (!cerca) return null;
  const ang = rand() * Math.PI * 2, d = VUELTA.lejos[0] + rand() * (VUELTA.lejos[1] - VUELTA.lejos[0]);
  let x = cerca.pos[0] + Math.sin(ang) * d, z = cerca.pos[2] + Math.cos(ang) * d;
  const r = Math.hypot(x - zona.x, z - zona.z), max = Math.max(0, zona.r * 0.85);
  if (r > max) { x = zona.x + (x - zona.x) * max / r; z = zona.z + (z - zona.z) * max / r; }
  return [x, Math.max(0, room.world.groundHeight(x, z, 400)) + VUELTA.alto, z];
}

/** En cada tick. seg: lo que pasó desde el anterior. ctx suma `morir(room, p)`: se quedó sin vida en el piso. */
export function avanzar(room, now, seg, ctx) {
  if (modoDe(room.modo).tam === 1) return;
  for (const p of room.players.values()) {
    const c = p.caido;
    if (!c || !p.alive) continue;
    if (c.ayuda) {
      const q = room.players.get(c.ayuda.id);
      if (!q || !q.alive || q.caido || q.ausente || q.state !== 'ground' || q.levanta !== p.id || !alLado(q.pos, p.pos, 0.6)) {
        if (q) soltar(room, q, ctx); else { c.ayuda = null; ctx.broadcast(room, { t: 'levantando', id: p.id, by: null }); }
      } else if (now - c.ayuda.t >= DERRIBADO.levantar * 1000) {
        p.caido = null; q.levanta = null;
        p.hp = DERRIBADO.queda; p.pico = null;
        ctx.broadcast(room, { t: 'levantado', id: p.id, by: q.id });
        ctx.inventario(p);
      }
      continue; // mientras lo ayudan no pierde vida
    }
    p.hp -= DERRIBADO.sangra * seg;
    if (p.hp <= 0) { ctx.morir(room, p); if (room.phase !== 'playing') return; continue; }
    if (now - (c.aviso || 0) >= 480) { c.aviso = now; ctx.inventario(p); }
  }
  for (const p of room.players.values()) {
    if (!p.vuelve || p.alive || !p.ws || now < p.vuelve) continue; // sin conexión espera a que vuelva
    const pos = lugarVuelta(room, p, ctx.zona(room, now));
    if (pos) ctx.reaparecer(room, p, pos, now);
  }
  if (now - (room.tEquipos || 0) < LISTA_MS) return;
  room.tEquipos = now;
  // la vida de los compañeros, solo cuando cambió
  const listas = new Map();
  for (const p of room.players.values()) {
    if (!p.ws || !p.eq) continue;
    if (!listas.has(p.eq)) listas.set(p.eq, deEquipo(room, p).map((q) => [q.id, q.alive ? Math.max(1, Math.ceil(q.hp)) : 0, Math.ceil(q.shield), q.caido ? 1 : 0]));
    const l = listas.get(p.eq), clave = JSON.stringify(l);
    if (l.length < 2 && !p.claveEq) continue;
    if (clave !== p.claveEq) { p.claveEq = clave; ctx.enviar(p, { t: 'equipo', l }); }
  }
}
