// Servidor de La Última Ficha (public/juegos/casino/): una partida es una serie de noches en el casino. Todos los de la sala
// comparten la misma plata: cuando llegan al objetivo de la noche pueden volver a casa, y si la plata llega a cero pierden.
// Los sorteos y la plata se deciden acá. Las reglas están en public/juegos/casino/js/reglas.js y reglas/<juego>.js.
//
// Fases: sala → casino ⇄ casa → … → derrota → sala
//
// Del cliente: opciones { tope }, empezar, donde { juego, piso }, jugar { juego, n, op }, accion { n, a, d }, cobrar { n },
//   volverCasa { si }, salirDeCasa, otra, pos { l, x, y, z, g }. Al crear: guardada { noche, plata, … } para seguir una partida.
// Del servidor: ronda { n, vista, devuelve?, extra?, puso } (solo a quien juega), no { n, error }, plata { plata, id, neto,
//   juego }, voto { ids, hasta }, pos { id, … } (dónde anda cada uno), mira { id, … } (la jugada de otro, para verla en su mesa),
//   ocupada { juego } y la sala entera cuando cambia la fase o alguien se mueve de mesa.
//
// Quien juega se entera del resultado en 'ronda', pero la plata recién se mueve cuando su navegador terminó la animación y
// manda 'cobrar' (o a los COBRO_MS): si no, los demás verían el resultado antes que él.
import crypto from 'crypto';
import { crearSalas } from './salas.js';
import { ID, MAX, PISOS, PLATA_INICIAL, TOPES, juegoDe, juegosAbiertos, objetivoDe, maximo, extraNoche } from '../../public/juegos/casino/js/reglas.js';
import { REGLAS } from '../../public/juegos/casino/js/reglas/indice.js';
import { gastar } from '../validar.js';

const COBRO_MS = 20000;      // lo más que se espera a que termine la animación
const QUIETO_MS = 90000;     // una ronda a medio jugar sin noticias se termina sola
const MAYORIA_MS = 20000;    // la mayoría ya quiere volver: los demás tienen esto para terminar
const LUGARES = new Set(['calle', 'casa', ...PISOS.map((p) => `piso${p.n}`)]);
const PRUEBAS = process.env.SF_PRUEBAS === '1';

export const azar = {
  entero: (n) => crypto.randomInt(n),
  real: () => crypto.randomInt(2 ** 40) / 2 ** 40,
  mezclar(l) { for (let i = l.length - 1; i > 0; i--) { const k = crypto.randomInt(i + 1); [l[i], l[k]] = [l[k], l[i]]; } return l; },
};
const entero = (v, min, max, si) => (Number.isSafeInteger(v) && v >= min && v <= max ? v : si);

function partidaNueva() { return { noche: 1, plata: PLATA_INICIAL, llego: PLATA_INICIAL, objetivo: objetivoDe(1, PLATA_INICIAL), juegoNoche: null, historia: [], rondas: 0, mejorGolpe: 0 }; }
/** Una partida guardada en el navegador de alguien. La plata no vale nada afuera de la partida: alcanza con que sea coherente. */
function partidaGuardada(g) {
  const noche = entero(g?.noche, 1, 9999, 0), plata = entero(g?.plata, 1, 1e12, 0);
  if (!noche || !plata) return null;
  const llego = entero(g.llego, 1, 1e12, plata);
  return { ...partidaNueva(), noche, plata, llego, objetivo: objetivoDe(noche, llego), juegoNoche: juegoDe(g.juegoNoche)?.id ?? null, rondas: entero(g.rondas, 0, 1e9, 0), mejorGolpe: entero(g.mejorGolpe, 0, 1e12, 0),
    historia: (Array.isArray(g.historia) ? g.historia : []).slice(-60).map((n) => entero(n, 0, 1e12, 0)) };
}

export function crear(contexto) {
  const juego = {
    id: ID, max: MAX, mensajesPorSegundo: 45,
    alCrear(sala) { sala.datos = { fase: 'sala', tope: 1, P: partidaNueva(), sigue: false, votos: new Set(), hasta: 0, yendo: false, visto: '|0', timer: null }; },
    alEntrar(sala, j, msg) {
      j.datos = { donde: null, piso: 0, lugar: 'calle', neto: 0, ronda: null, reloj: null };
      const g = msg.t === 'crear' && partidaGuardada(msg.guardada);
      if (g) { sala.datos.P = g; sala.datos.sigue = true; }
    },
    alSalir(sala, j) { soltar(sala, j); sala.datos.votos.delete(j.id); revisarVotos(sala); },
    alAusentar(sala, j) { soltar(sala, j); j.datos.donde = null; revisarVotos(sala); },
    alCerrar(sala) { clearTimeout(sala.datos.timer); for (const j of sala.lista) clearTimeout(j.datos.reloj); sala.datos.fase = 'cerrada'; },
    enPartida: (sala) => sala.datos.fase !== 'sala',
    publico({ datos: D }) { const P = D.P; return { fase: D.fase, tope: D.tope, sigue: D.sigue, ...P, votos: [...D.votos], hasta: D.hasta, yendo: D.yendo }; },
    publicoJugador: (j) => ({ donde: j.datos.donde, piso: j.datos.piso, neto: j.datos.neto }),
    mensaje(sala, j, m) {
      const D = sala.datos, manda = j.id === sala.anfitrion;
      switch (m.t) {
        case 'opciones': if (manda && D.fase === 'sala' && TOPES.includes(m.tope)) { D.tope = m.tope; sala.avisar(); } break;
        case 'empezar': if (manda && D.fase === 'sala') entrarAlCasino(sala); break;
        case 'donde': {
          if (D.fase !== 'casino' || j.datos.ronda) break;
          const id = m.juego && abierto(sala, m.juego) ? m.juego : null, piso = entero(m.piso, 1, PISOS.length, 1);
          if (id && sala.lista.some((x) => x !== j && x.datos.donde === id && x.datos.piso === piso)) { sala.a(j, { t: 'ocupada', juego: id }); break; }
          if (id !== j.datos.donde || piso !== j.datos.piso) { j.datos.donde = id; j.datos.piso = piso; sala.avisar(); }
          break;
        }
        case 'pos':
          if (LUGARES.has(m.l) && [m.x, m.y, m.z, m.g].every((v) => Number.isFinite(v) && Math.abs(v) < 100)) sala.todos({ t: 'pos', id: j.id, l: m.l, x: m.x, y: m.y, z: m.z, g: m.g }, j.id, true);
          break;
        case 'jugar': if (gastar(j.datos.ritmo ||= {}, Date.now(), 5, 8)) jugar(sala, j, m); else no(sala, j, m.n, 'Más despacio.'); break;
        case 'accion': { const r = j.datos.ronda; if (r && r.n === m.n && !r.fin) accion(sala, j, m.a, m.d); break; }
        case 'cobrar': if (j.datos.ronda?.fin && j.datos.ronda.n === m.n) cobrar(sala, j); break;
        case 'volverCasa':
          if (D.fase !== 'casino' || D.yendo) break;
          if (m.si && D.P.plata >= D.P.objetivo) D.votos.add(j.id); else D.votos.delete(j.id);
          revisarVotos(sala);
          break;
        case 'salirDeCasa': if (D.fase === 'casa') { D.P.noche++; entrarAlCasino(sala); } break;
        case 'otra': if (manda && D.fase === 'derrota') { D.P = partidaNueva(); D.sigue = false; entrarAlCasino(sala); } break;
        case 'prueba': if (PRUEBAS) { Object.assign(D.P, m.p); for (const x of sala.lista) sala.a(x, { t: 'plata', plata: D.P.plata }); sala.avisar(); } break;
        default:
      }
    },
  };
  const S = crearSalas(juego, contexto);
  const abierto = (sala, id) => juegosAbiertos(sala.datos.P.noche).some((j) => j.id === id);

  // ---------- las noches ----------
  function entrarAlCasino(sala) {
    const D = sala.datos, P = D.P, nueva = !D.sigue || D.fase !== 'sala';
    if (nueva) {
      P.llego = P.plata;
      P.objetivo = objetivoDe(P.noche, P.plata);
      const l = juegosAbiertos(P.noche).filter((j) => j.id !== P.juegoNoche);
      P.juegoNoche = P.noche > 1 ? l[azar.entero(l.length)].id : null; // la primera noche, sin nada raro
    }
    D.fase = 'casino'; D.sigue = false;
    limpiarVotos(D);
    for (const j of sala.lista) Object.assign(j.datos, { donde: null, neto: 0 });
    sala.avisar();
  }
  const limpiarVotos = (D) => { D.votos.clear(); D.hasta = 0; D.yendo = false; D.visto = '|0'; clearTimeout(D.timer); };
  const jugando = (sala) => sala.lista.some((j) => j.datos.ronda);

  function revisarVotos(sala) {
    const D = sala.datos;
    if (D.fase !== 'casino') return;
    if (D.P.plata < D.P.objetivo && !jugando(sala)) { const habia = D.votos.size; limpiarVotos(D); if (habia) D.visto = ''; } // con una ronda en curso puede faltar plata que todavía vuelve
    else if (D.votos.size) {
      const estan = sala.personas.filter((p) => p.ws), si = estan.filter((p) => D.votos.has(p.id)).length;
      if (si === estan.length) D.yendo = true;
      else if (si * 2 > estan.length) {
        if (!D.hasta) { D.hasta = Date.now() + MAYORIA_MS; D.timer = setTimeout(() => { D.yendo = true; irseTodos(sala); }, MAYORIA_MS); }
      } else { D.hasta = 0; clearTimeout(D.timer); }
    } else { D.hasta = 0; clearTimeout(D.timer); }
    if (D.yendo) return irseTodos(sala);
    const ahora = `${[...D.votos]}|${D.hasta}`;
    if (D.visto === ahora) return;
    D.visto = ahora;
    sala.todos({ t: 'voto', ids: [...D.votos], hasta: D.hasta, yendo: D.yendo });
  }
  function irseTodos(sala) {
    const D = sala.datos;
    if (D.fase !== 'casino') return;
    if (jugando(sala)) return sala.todos({ t: 'voto', ids: [...D.votos], hasta: D.hasta, yendo: true }); // se van cuando termine la última ronda
    if (D.P.plata < D.P.objetivo) { limpiarVotos(D); return sala.avisar(); }
    D.P.historia.push(D.P.plata);
    if (D.P.historia.length > 60) D.P.historia.shift();
    D.fase = 'casa';
    limpiarVotos(D);
    for (const j of sala.lista) j.datos.donde = null;
    sala.avisar();
  }

  // ---------- las rondas ----------
  const no = (sala, j, n, error) => sala.a(j, { t: 'no', n, error });
  const contexto_ = (extra) => ({ azar, ahora: Date.now(), ...extra });

  function poner(sala, j, cuanto) {
    sala.datos.P.plata -= cuanto;
    sala.todos({ t: 'plata', plata: sala.datos.P.plata, id: j.id, puso: cuanto });
  }
  function jugar(sala, j, m) {
    const D = sala.datos, P = D.P, d = j.datos, reglas = Object.hasOwn(REGLAS, String(m.juego)) ? REGLAS[m.juego] : null;
    if (D.fase !== 'casino' || d.ronda || !reglas || !abierto(sala, m.juego)) return no(sala, j, m.n, 'Ahora no se puede jugar acá.');
    if (D.yendo) return no(sala, j, m.n, 'Ya se están yendo a casa.');
    if (d.donde !== m.juego) { // sin sentarse antes: cuenta como sentarse en el piso donde está ese juego
      const piso = d.piso || juegoDe(m.juego).piso;
      if (sala.lista.some((x) => x !== j && x.datos.donde === m.juego && x.datos.piso === piso)) return no(sala, j, m.n, 'Esa mesa está ocupada.');
      d.piso = piso;
    }
    const op = m.op && typeof m.op === 'object' ? m.op : {};
    const total = reglas.total ? reglas.total(op) : entero(op.monto, 1, 1e12, 0);
    if (!Number.isSafeInteger(total) || total <= 0) return no(sala, j, m.n, 'Poné una apuesta.');
    if (total > P.plata) return no(sala, j, m.n, 'No alcanza la plata.');
    if (total > maximo(P.plata, D.tope)) return no(sala, j, m.n, `En esta sala, hasta $${maximo(P.plata, D.tope)} por vez.`);
    if (D.votos.delete(j.id)) revisarVotos(sala);
    d.donde = m.juego;
    d.ronda = { n: m.n, juego: m.juego, reglas, puso: total, monto: total, op: mostrable(op), e: null, fin: null };
    P.rondas++;
    poner(sala, j, total);
    mostrar(sala, j, reglas.jugar(contexto_({ monto: total, op })));
  }
  function accion(sala, j, a, datos) {
    const r = j.datos.ronda, d = datos && typeof datos === 'object' ? datos : {};
    if (r.reglas.puede && !r.reglas.puede(r.e, a, d)) return no(sala, j, r.n, 'Eso ahora no se puede.');
    const cuesta = r.reglas.cuesta?.(r.e, a, d) || 0;
    if (cuesta > sala.datos.P.plata) return no(sala, j, r.n, 'No alcanza la plata.');
    if (cuesta) { r.puso += cuesta; poner(sala, j, cuesta); }
    mostrar(sala, j, r.reglas.accion(r.e, a, d, contexto_()), a, d);
  }
  /** Lo que se apostó, para que los demás lo vean en la mesa. Las fichas ya las revisaron las reglas. */
  const mostrable = ({ lado, fichas }) => ({ ...(typeof lado === 'string' ? { lado: lado.slice(0, 20) } : Number.isInteger(lado) ? { lado } : Array.isArray(lado) ? { lado: lado.slice(0, 5).filter(Number.isInteger) } : {}), ...(fichas && typeof fichas === 'object' ? { fichas: Object.fromEntries(Object.entries(fichas).slice(0, 50).filter(([k, n]) => k.length < 8 && Number.isSafeInteger(n))) } : {}) });
  function mostrar(sala, j, R, a = null, datos = null) {
    const r = j.datos.ronda, D = sala.datos;
    clearTimeout(j.datos.reloj);
    r.e = R.e;
    const termino = R.devuelve !== undefined;
    if (termino) { r.fin = { devuelve: R.devuelve, extra: r.juego === D.P.juegoNoche ? extraNoche(R.devuelve, r.puso) : 0 }; }
    sala.a(j, { t: 'ronda', n: r.n, vista: R.vista, puso: r.puso, ...(r.fin || {}) });
    if (sala.lista.length > 1) sala.todos({ t: 'mira', id: j.id, juego: r.juego, piso: j.datos.piso, primera: !r.vista, a, d: a && Number.isInteger(datos?.i) ? { i: datos.i } : null, op: r.op, monto: r.monto, puso: r.puso, vista: R.vista, ...(r.fin || {}) }, j.id);
    r.vista = true;
    const luego = (ms, f) => { j.datos.reloj = setTimeout(() => { if (j.datos.ronda !== r || D.fase === 'cerrada') return; try { f(); } catch (e) { console.error('Casino:', e); } }, ms); };
    if (termino) luego(COBRO_MS, () => cobrar(sala, j));
    else if (R.luego) luego(R.luego.ms, () => mostrar(sala, j, r.reglas.accion(r.e, R.luego.a, {}, contexto_())));
    else luego(QUIETO_MS, () => mostrar(sala, j, r.reglas.dejar(r.e, contexto_())));
  }
  function cobrar(sala, j) {
    const D = sala.datos, P = D.P, r = j.datos.ronda;
    clearTimeout(j.datos.reloj);
    j.datos.ronda = null;
    const vuelve = r.fin.devuelve + r.fin.extra, neto = vuelve - r.puso;
    P.plata += vuelve;
    P.mejorGolpe = Math.max(P.mejorGolpe, neto);
    j.datos.neto += neto;
    sala.todos({ t: 'plata', plata: P.plata, id: j.id, neto, juego: r.juego, total: j.datos.neto });
    if (P.plata <= 0 && !jugando(sala)) { D.fase = 'derrota'; limpiarVotos(D); return sala.avisar(); }
    revisarVotos(sala);
  }
  /** Se fue o se le cortó: su ronda termina sola y lo que gane queda para todos. */
  function soltar(sala, j) {
    const r = j.datos.ronda;
    if (!r) return;
    if (!r.fin) { mostrar(sala, j, r.reglas.dejar(r.e, contexto_())); }
    if (r.fin) cobrar(sala, j);
  }

  return S;
}
