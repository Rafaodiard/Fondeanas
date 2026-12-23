// Las islas chicas (pocos jugadores, ver public/js/zonaJuego.js) sin frenar a las demás salas. Armar una tarda de 150 a
// 250 ms de procesador: en el servidor gratis (0,1 de CPU) son unos 2 segundos con TODAS las partidas congeladas. Por
// eso se arman de a poco (World.pasos()), unos milisegundos por vez, y mientras la sala espera en el lobby: cuando el
// anfitrión toca Empezar, casi siempre ya está lista. De a una por vez, entre todas las salas.
import { World } from '../public/js/world.js';

const TRANQUILO = { trabajo: 2, pausa: 80 }; // ms: la sala todavía está en el lobby
const APURADO = { trabajo: 5, pausa: 10 };   // ms: ya tocaron Empezar
const QUIETA_MS = 1500;                      // recién cuando la cantidad de jugadores lleva esto sin cambiar
const MAX_LISTAS = 4;                        // cada una ocupa de 10 a 20 MB: las demás salas la arman al empezar

// planear(room, n): el plan de la partida ({ mapa, bus, fases }) para n jugadores. contar(room): cuántos van a jugar.
export function crearIslas({ semilla = 0, tam, planear, contar, ahora = Date.now }) {
  const cola = []; // preparaciones pendientes; la primera es la que se está armando
  let reloj = null, listas = 0;

  function soltar(prep) {
    if (!prep || prep.suelta) return;
    prep.suelta = true;
    if (prep.contada) listas--;
    const i = cola.indexOf(prep);
    if (i >= 0) cola.splice(i, 1);
  }
  function terminar(prep) {
    const i = cola.indexOf(prep);
    if (i >= 0) cola.splice(i, 1);
    const f = prep.alTerminar;
    prep.alTerminar = null;
    if (f) f();
  }
  function trabajar() {
    reloj = null;
    // si alguien ya tocó Empezar, pasa adelante
    const prep = cola.find((p) => p.alTerminar) || cola[0];
    if (!prep) return;
    const { trabajo, pausa } = prep.alTerminar ? APURADO : TRANQUILO;
    const t = performance.now();
    try {
      do if (prep.pasos.next().done) { prep.lista = true; break; } while (performance.now() - t < trabajo);
    } catch (e) {
      // que no quede la sala esperando para siempre: startMatch la arma de una
      console.error('No se pudo armar la isla de a poco:', e);
      prep.world = null; prep.lista = true;
    }
    if (prep.lista) terminar(prep);
    if (cola.length && !reloj) reloj = setTimeout(trabajar, pausa);
  }
  function preparar(room, n) {
    const plan = planear(room, n);
    const world = plan.mapa.isla ? new World(semilla, tam, plan.mapa.isla, true) : null; // isla entera: ya está armada
    const prep = { n, plan, world, pasos: world?.pasos(), lista: !world, contada: !!world, alTerminar: null, suelta: false };
    if (world) { listas++; cola.push(prep); if (!reloj) reloj = setTimeout(trabajar, 0); }
    return prep;
  }

  return {
    // Se llama seguido para cada sala: la va preparando mientras esperan en el lobby.
    esperar(room) {
      if (room.phase !== 'lobby' || room.empezando) return;
      const n = contar(room), t = ahora();
      if (room.prep && room.prep.n !== n) { soltar(room.prep); room.prep = null; }
      if (room.prepN !== n) { room.prepN = n; room.prepT = t; return; }
      if (room.prep || t - room.prepT < QUIETA_MS || listas >= MAX_LISTAS) return;
      room.prep = preparar(room, n);
    },
    // Tocaron Empezar: llama a `seguir` apenas está la isla. Devuelve true si ya estaba (y ya siguió).
    empezar(room, seguir) {
      const n = contar(room);
      if (room.prep && room.prep.n !== n) { soltar(room.prep); room.prep = null; }
      room.prep ||= preparar(room, n);
      if (room.prep.lista) { seguir(); return true; }
      room.prep.alTerminar = seguir;
      clearTimeout(reloj);
      reloj = setTimeout(trabajar, 0);
      return false;
    },
    // Lo preparado para esta sala ({ plan, world }); world es null si toca la isla entera. Queda para la partida.
    usar(room) {
      const prep = room.prep;
      room.prep = null; room.prepN = -1;
      soltar(prep);
      return prep?.lista ? prep : null;
    },
    // La sala se cerró
    olvidar(room) { soltar(room.prep); room.prep = null; },
  };
}
