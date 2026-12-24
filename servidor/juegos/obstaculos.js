// Servidor de Gran Tropezón (public/juegos/obstaculos/): la partida es una serie de rondas y en cada una quedan afuera los
// últimos. Cada persona mueve a su corredor; acá se decide quién llegó, quién cayó, quién pasa y quién gana, y se mueven
// los bots. Los obstáculos no viajan por la red: dependen solo de la semilla y de la hora de la ronda.
//
// Fases: sala → (vuelo → carrera → resultados) por cada ronda → podio → sala
//
// Del cliente: empezar, opciones { total, dif }, listo { ronda }, puerta { i }, pisa { i }, agarra { id }, gesto { g }
//   y su posición en binario (reglas.js). Del servidor: ronda, larga, llega, cae, puerta, pisa, agarrado, finRonda, podio,
//   cola { de, a } (La Cola del Zorro: quién se la sacó a quién), gesto y las posiciones de todos en un mensaje binario por sala, 12 por segundo.
import { crearSalas } from './salas.js';
import { crearMundo, crearCorredor, mover, reaparecer, empujar, golpear, ponerCuerpo, PIE, GOLPEADO, APLASTADO } from '../../public/juegos/obstaculos/js/fisica.js';
import { crearRecorrido, RECORRIDOS, avance, fondo, mareaEn } from '../../public/juegos/obstaculos/js/recorridos.js';
import { ID, MAX, TOTALES, TIEMPOS, ESTADOS_HZ, COLA, LARGO, AGARRA, FESTEJA, planRondas, elegirRecorridos, escribir, leer, aMundo, estadoDe } from '../../public/juegos/obstaculos/js/reglas.js';
import { crearCerebro, nuevaRonda, pensar, DIFICULTADES } from './obstaculosBots.js';
import { nombresBots } from '../bots.js';
import { SKINS } from '../../public/js/skins.js';
import { numero, indice, elegir, gastar } from '../validar.js';

const TICK = 50, SUB = 1 / 30;
const RAPIDO = Number(process.env.SF_TROPEZON_RAPIDO) || 1;          // pruebas: acorta las esperas (0.1 = diez veces menos)
const FIJOS = (process.env.SF_TROPEZON || '').split(',').filter((k) => RECORRIDOS[k]); // pruebas: SF_TROPEZON=molinos,cumbre
const AGUANTE = Number(process.env.SF_TROPEZON_AGUANTE) || 0;            // pruebas: tope de segundos de las rondas de aguantar
const PRUEBAS = process.env.SF_PRUEBAS === '1';
const TOPE_BOTS = process.env.SF_BOTS_MAX ? 12 : MAX;                  // en un hosting chico, hasta 12 corredores con bots
const espera = (k) => TIEMPOS[k] * RAPIDO;
const TRAJES = SKINS.filter((s) => s.tipo === 'personaje').map((s) => s.id), MOCHILAS = SKINS.filter((s) => s.tipo === 'mochila').map((s) => s.id);
const azar = (l) => l[Math.floor(Math.random() * l.length)];

export function crear(contexto) {
  let carga = 0;                                                        // ms por tick, promedio: si aprieta, los bots piensan menos
  const juego = {
    id: ID, max: MAX, mensajesPorSegundo: 50,
    alCrear(sala) { sala.datos = { fase: 'sala', opciones: { total: Math.min(16, TOPE_BOTS), dif: 'normal' }, partida: 0, vistos: [], reloj: null, timer: null, arranca: 0 }; },
    alEntrar(sala, j) {
      j.datos = { vivo: false, juega: false };
      const D = sala.datos;
      if (sala.abierta && D.fase === 'sala') programar(sala, espera('ARRANCA'));
    },
    alSalir(sala, j) {
      const D = sala.datos;
      if (D.fase !== 'sala' && j.datos.vivo) { j.datos.vivo = false; sala.todos({ t: 'cae', id: j.id, sale: true }); soltarCola(sala, j); revisarFin(sala); }
      if (D.fase === 'sala' && sala.abierta) programar(sala, espera('ARRANCA'));
    },
    alCerrar(sala) { clearInterval(sala.datos.reloj); clearTimeout(sala.datos.timer); sala.datos.fase = 'cerrada'; },
    admite: (sala) => (sala.abierta && sala.datos.fase !== 'sala' ? 'La partida ya empezó. Probá en un ratito.' : null),
    enPartida: (sala) => sala.datos.fase !== 'sala',
    publico: (sala) => ({ fase: sala.datos.fase, opciones: sala.datos.opciones, tope: TOPE_BOTS, arranca: sala.datos.arranca }),
    publicoJugador: (j) => ({ vivo: !!j.datos.vivo, juega: !!j.datos.juega }),
    foto(sala) {
      const D = sala.datos;
      if (D.fase === 'sala') return null;
      return { fase: D.fase, ronda: D.R ? publicarRonda(sala) : null, t0: D.t0, llegaron: D.llegaron, cayeron: D.cayeron, rotas: D.M ? [...D.M.rotas] : [], caidas: D.M ? [...D.M.caidas] : [], podio: D.podio || null };
    },
    mensaje(sala, j, m) {
      const D = sala.datos, d = j.datos;
      switch (m.t) {
        case 'empezar': if (j.id === sala.anfitrion && D.fase === 'sala') empezar(sala); break;
        case 'opciones':
          if (j.id !== sala.anfitrion || D.fase !== 'sala') break;
          if (TOTALES.includes(m.total)) D.opciones.total = Math.min(m.total, TOPE_BOTS);
          if (DIFICULTADES.includes(m.dif)) D.opciones.dif = m.dif;
          sala.avisar();
          break;
        case 'listo': if (D.fase === 'vuelo' && m.ronda === D.n) { d.listo = true; if (sala.personas.every((p) => !p.ws || p.datos.listo)) largar(sala); } break;
        case 'puerta': {
          if (D.fase !== 'carrera' || !d.vivo) break;
          const c = elegir(D.M.cuerpos, m.i);
          if (c?.puerta?.falsa && !D.M.rotas.has(c.i) && d.p && Math.hypot(d.p[0] - c.p[0], d.p[2] - c.p[2]) < 7) { D.M.rotas.add(c.i); sala.todos({ t: 'puerta', i: c.i }, j.id); }
          break;
        }
        case 'pisa': {
          if (D.fase !== 'carrera' || !d.vivo || !D.R.pisa) break;
          const i = indice(m.i, D.M.cuerpos.length);
          if (i > 0) pisar(sala, i);
          break;
        }
        case 'agarra': {
          const o = sala.jugadores.get(m.id);
          if (D.fase !== 'carrera' || !d.vivo || !o?.datos.vivo || o === j || !d.p || !o.datos.p || !gastar(d.fuerza ||= {}, Date.now(), 7, 10)) break;
          if (Math.hypot(d.p[0] - o.datos.p[0], d.p[1] - o.datos.p[1], d.p[2] - o.datos.p[2]) > 3) break;
          if (D.R.cola && robar(sala, j, o, COLA.LEJOS + COLA.MARGEN)) break;
          if (o.bot) { o.datos.lento = Date.now() + 260; o.datos.tira = [d.p[0], d.p[2]]; } else sala.a(o, { t: 'agarrado', por: j.id });
          break;
        }
        case 'gesto': { const g = numero(m.g, 0, 7, -1); if (g >= 0 && gastar(d.gestos ||= {}, Date.now(), 1, 4)) sala.todos({ t: 'gesto', id: j.id, g: Math.floor(g) }, j.id); break; }
        default:
      }
    },
    binario(sala, j, buf) {
      const D = sala.datos, d = j.datos;
      if (D.fase !== 'carrera' || !d.vivo || buf.length !== LARGO + 4) return;
      const v = new DataView(buf.buffer, buf.byteOffset, buf.length), e = leer(v, 4, d.red ||= {});
      const ahora = Date.now() - D.t0, t = Math.max(ahora - 1500, Math.min(ahora + 60, v.getUint32(0, true)));
      d.edad = ahora - t; d.tRed = t;
      let p = [e.x, e.y, e.z];
      const c = e.sobre > 0 ? D.M.cuerpos[e.sobre] : null;
      if (c && !c.fijo) { ponerCuerpo(D.M, e.sobre, t / 1000); p = aMundo(c, e.x, e.y, e.z); }
      d.p = p; d.hay = true;
      if (ahora > 0) seguir(sala, j, (e.marcas & 8) === 0);
    },
  };
  const S = crearSalas(juego, contexto);

  // ---------- la partida ----------
  function programar(sala, ms) {
    const D = sala.datos;
    clearTimeout(D.timer);
    D.arranca = Date.now() + ms;
    D.timer = setTimeout(() => { if (D.fase === 'sala') empezar(sala); }, ms);
  }
  const luego = (sala, ms, f) => { const D = sala.datos; clearTimeout(D.timer); D.timer = setTimeout(() => { if (D.fase !== 'cerrada') try { f(); } catch (e) { console.error('Gran Tropezón:', e); } }, ms); };

  function empezar(sala) {
    const D = sala.datos;
    clearTimeout(D.timer);
    D.arranca = 0; D.partida++;
    sacarBots(sala);
    const faltan = Math.max(0, Math.min(D.opciones.total, TOPE_BOTS, MAX) - sala.jugadores.size), nombres = nombresBots(faltan, new Set(sala.lista.map((j) => j.nombre))), trajes = [...TRAJES].sort(() => Math.random() - 0.5); // sin repetir
    for (let i = 0; i < faltan; i++) S.agregarBot(sala, { nombre: nombres[i], sk: { personaje: trajes[i % trajes.length], mochila: Math.random() < 0.35 ? azar(MOCHILAS) : null }, datos: { cerebro: crearCerebro(D.opciones.dif) } });
    for (const j of sala.lista) { j.datos.vivo = j.datos.juega = true; j.datos.puesto = 0; }
    D.plan = planRondas(sala.jugadores.size);
    D.recorridos = FIJOS.length ? D.plan.map((_, i) => FIJOS[Math.min(i, FIJOS.length - 1)]) : elegirRecorridos(RECORRIDOS, D.plan, D.vistos);
    D.vistos = D.recorridos; D.afuera = []; D.n = -1; D.podio = null;
    siguiente(sala);
  }
  function sacarBots(sala) { for (const b of sala.bots) sala.jugadores.delete(b.id); }

  const publicarRonda = (sala) => { const D = sala.datos; return { n: D.n, de: D.plan.length, id: D.R.id, semilla: D.R.semilla, clasifican: D.clasifican, corren: D.corren, final: D.n === D.plan.length - 1, ...(D.colas ? { colas: [...D.colas.keys()] } : {}) }; };

  function siguiente(sala) {
    const D = sala.datos;
    D.n++;
    const vivos = sala.lista.filter((j) => j.datos.vivo);
    D.R = crearRecorrido(D.recorridos[D.n], 1 + Math.floor(Math.random() * 1e6));
    if (AGUANTE && D.R.tipo === 'aguante') D.R.dura = AGUANTE;
    D.M = crearMundo(D.R);
    for (const [i, t] of D.R.caidas) D.M.caidas.set(i, t);
    D.clasifican = D.n === D.plan.length - 1 ? 1 : Math.min(D.plan[D.n], Math.max(1, vivos.length - (vivos.length > 2 ? 1 : 0)));
    // La Cola del Zorro: hay tantas colas como lugares para pasar, y arrancan repartidas
    if (D.R.cola) D.clasifican = Math.min(D.clasifican, Math.max(1, vivos.length - 1));
    D.colas = D.R.cola ? new Map([...vivos].sort(() => Math.random() - 0.5).slice(0, D.clasifican).map((j) => [j.id, 0])) : null;
    // lugares de salida al azar, los mismos para todos
    const lugares = vivos.map((_, i) => i).sort(() => Math.random() - 0.5);
    D.corren = vivos.map((j, i) => [j.id, lugares[i]]);
    D.fase = 'vuelo'; D.llegaron = []; D.cayeron = []; D.t0 = 0; D.tick = 0; D.cerro = false;
    vivos.forEach((j, i) => {
      const s = D.R.salidas[lugares[i]], d = j.datos;
      Object.assign(d, { p: [s[0], s[1], s[2]], punto: 0, tramo: 0, metros: 0, llego: false, cayo: false, red: null, edad: 0, hay: false, lento: 0, conCola: 0 });
      if (j.bot) { d.j = crearCorredor(s[0], s[1], s[2], s[3] || 0); nuevaRonda(d.cerebro); }
    });
    for (const p of sala.personas) p.datos.listo = false;
    sala.avisar();
    sala.todos({ t: 'ronda', ...publicarRonda(sala) });
    luego(sala, espera('CARGA'), () => largar(sala)); // si alguien no termina de cargar, arranca igual
  }
  function largar(sala) {
    const D = sala.datos;
    if (D.fase !== 'vuelo' || D.t0) return;
    D.t0 = Date.now() + espera('VUELO') + espera('LARGADA');
    sala.todos({ t: 'larga', t0: D.t0 });
    D.tBots = 0; D.tEstados = 0;
    clearInterval(D.reloj);
    D.fase = 'carrera';
    D.reloj = setInterval(() => { try { tick(sala); } catch (e) { console.error('Gran Tropezón:', e); } }, TICK);
    clearTimeout(D.timer);
  }

  const ent = {};
  function tick(sala) {
    const D = sala.datos, ahora = Date.now(), t = (ahora - D.t0) / 1000, a0 = performance.now();
    if (D.fase !== 'carrera') { clearInterval(D.reloj); return; }
    const bots = [];
    for (const j of sala.jugadores.values()) if (j.bot && j.datos.vivo && !j.datos.llego && !j.datos.cayo) bots.push(j);
    if (t > 0 && !D.cerro) {
      if (t - D.tBots > 0.5) D.tBots = t - 0.2;                         // el proceso estuvo frenado: no se recupera todo de golpe
      while (D.tBots + SUB <= t) {
        D.tBots += SUB;
        for (const j of bots) if (j.datos.vivo && !j.datos.llego && !j.datos.cayo) moverBot(sala, j, D.tBots);
      }
      if (D.colas) for (const id of D.colas.keys()) { const o = sala.jugadores.get(id); if (o) o.datos.conCola += TICK; }
      if (t > D.R.dura) cerrar(sala, 'tiempo');
    }
    if (ahora - D.tEstados >= 1000 / ESTADOS_HZ - 4) { D.tEstados = ahora; mandarEstados(sala, t); }
    carga += (performance.now() - a0 - carga) * 0.05;
  }
  function moverBot(sala, j, t) {
    const D = sala.datos, d = j.datos, q = d.j, b = d.cerebro;
    if (D.colas) mirarColas(sala, j);
    pensar(D.M, D.R, b, q, t, SUB / (1 + Math.max(0, carga - 6) * 0.25), ent);
    ent.lento = b.paso * (d.lento > Date.now() ? 0.5 : 1) * (D.colas?.has(j.id) ? COLA.LENTO : 1);
    mover(D.M, q, ent, t, SUB);
    for (let k = 0; k < q.ev.length; k++) {
      if (q.ev[k] === 'puerta') sala.todos({ t: 'puerta', i: q.ev[k + 1] });
      else if (q.ev[k] === 'pisa' && D.R.pisa) pisar(sala, q.ev[k + 1]);
    }
    d.p = [q.x, q.y, q.z]; d.hay = true;
    // se chocan con los demás y se pasan la velocidad
    for (const o of sala.jugadores.values()) {
      if (o === j || !o.datos.vivo || !o.datos.hay || o.datos.llego || o.datos.cayo) continue;
      const p = o.datos.p, e = o.datos.red, w = o.datos.j;
      if (Math.abs(q.x - p[0]) > 1 || Math.abs(q.z - p[2]) > 1) continue;
      if (w) empujar(q, p[0], p[1], p[2], w.vx, w.vz, w.modo); else if (e) empujar(q, p[0], p[1], p[2], -Math.sin(e.rumbo) * e.vel, -Math.cos(e.rumbo) * e.vel, e.marcas & 7);
    }
    seguir(sala, j, q.piso);
    if (d.cayo) return;
    if (D.colas && b.presa && q.modo === PIE && Math.random() < 0.04 + b.hab * 0.12) { const o = sala.jugadores.get(b.presa); if (o) robar(sala, j, o, COLA.LEJOS); }
    if (q.y < fondo(D.R, b.tramo) && (D.R.tipo === 'carrera' || D.colas) && !d.llego) {
      const p = D.R.puntos[D.colas ? Math.floor(Math.random() * D.R.puntos.length) : d.punto];
      reaparecer(q, p.p[0] + (Math.random() * 2 - 1) * p.a * 0.7, p.p[1] + 0.4, p.p[2] - 0.6);
      b.mMax = 0; b.piensa = 0.3 + Math.random() * 0.4;
    }
  }
  // cómo viene alguien: puntos que pasó, cuánto lleva, si llegó o si se cayó
  function seguir(sala, j, piso) {
    const D = sala.datos, d = j.datos, R = D.R, [x, y, z] = d.p;
    if (d.llego || d.cayo || D.cerro) return;
    if (R.tipo === 'aguante') { if (y < R.vacio) if (D.colas) soltarCola(sala, j); else caer(sala, j); return; }
    if (R.marea && y < mareaEn(R, (Date.now() - D.t0 - (d.edad || 0)) / 1000)) return caer(sala, j);
    [d.metros, d.tramo] = avance(R, x, y, z, d.tramo);
    if (!j.bot && !PRUEBAS && d.metros > 25 + (14 * (Date.now() - D.t0)) / 1000) return;   // más rápido de lo que se puede correr: no cuenta
    const sig = R.puntos[d.punto + 1];
    if (sig && piso && z < sig.p[2] && z > sig.p[2] - 25 && Math.abs(y - sig.p[1]) < 14) d.punto++;
    const m = R.meta;
    // a una persona no se le piden los puntos: si se le cortó la conexión en el medio, el servidor no la vio pasar
    if ((!j.bot || d.punto >= R.puntos.length - 1) && Math.abs(x - m.p[0]) < m.d[0] / 2 && Math.abs(z - m.p[2]) < m.d[2] / 2 && y > m.p[1] - 1 && y < m.p[1] + m.d[1]) llegar(sala, j);
  }
  // ---------- La Cola del Zorro ----------
  function robar(sala, j, o, lejos) {
    const D = sala.datos, a = j.datos.p, b = o.datos.p, desde = D.colas?.get(o.id), t = Date.now() - D.t0;
    if (D.cerro || t < 0 || desde === undefined || D.colas.has(j.id) || !a || !b) return false;
    if (t - desde < COLA.SALVO * 1000 || Math.hypot(a[0] - b[0], a[2] - b[2]) > lejos || Math.abs(a[1] - b[1]) > 1.6) return false;
    pasarCola(sala, o, j);
    return true;
  }
  function pasarCola(sala, de, a) {
    const D = sala.datos;
    D.colas.delete(de.id); D.colas.set(a.id, D.t0 ? Math.max(0, Date.now() - D.t0) : 0);
    sala.todos({ t: 'cola', de: de.id, a: a.id });
  }
  /** El que se cae o se va pierde la cola: se la queda el que esté más cerca sin una. */
  function soltarCola(sala, j) {
    const D = sala.datos;
    if (!D.colas?.has(j.id) || D.cerro) return;
    const lejos = (o) => Math.hypot(o.datos.p[0] - j.datos.p[0], o.datos.p[2] - j.datos.p[2]);
    const o = sala.lista.filter((q) => q !== j && q.datos.vivo && q.datos.p && !D.colas.has(q.id)).sort((p, q) => lejos(p) - lejos(q))[0];
    if (o) pasarCola(sala, j, o);
  }
  // lo que ve un bot: quién tiene cola, quién no y a quién ya se le puede sacar
  function mirarColas(sala, j) {
    const D = sala.datos, b = j.datos.cerebro, t = Date.now() - D.t0;
    b.tiene = D.colas.has(j.id); b.otros ||= []; b.otros.length = 0;
    for (const o of sala.jugadores.values()) if (o !== j && o.datos.vivo && o.datos.p) { const c = D.colas.get(o.id); b.otros.push({ id: o.id, p: o.datos.p, cola: c !== undefined, salvo: c !== undefined && t - c < COLA.SALVO * 1000 }); }
  }
  function llegar(sala, j) {
    const D = sala.datos;
    if (D.llegaron.length >= D.clasifican) return;
    j.datos.llego = true;
    D.llegaron.push(j.id);
    sala.todos({ t: 'llega', id: j.id, puesto: D.llegaron.length, seg: +((Date.now() - D.t0) / 1000).toFixed(2) });
    revisarFin(sala);
  }
  function caer(sala, j) {
    const D = sala.datos;
    j.datos.cayo = true;
    D.cayeron.push(j.id);
    sala.todos({ t: 'cae', id: j.id });
    revisarFin(sala);
  }
  function pisar(sala, i) {
    const D = sala.datos, c = D.M.cuerpos[i];
    if (c.cae === undefined || D.M.caidas.has(i)) return;
    const t = +((Date.now() - D.t0) / 1000 + D.R.pisa).toFixed(2);
    D.M.caidas.set(i, t);
    (D.pisadas ||= []).push(i, t);
  }
  function revisarFin(sala) {
    const D = sala.datos;
    if (D.fase !== 'carrera' || D.cerro) return;
    const en = sala.lista.filter((j) => j.datos.vivo && !j.datos.llego && !j.datos.cayo);
    if (D.R.tipo === 'carrera') { if (D.llegaron.length >= D.clasifican || !en.length) return cerrar(sala); } else if (en.length <= D.clasifican) return cerrar(sala);
    // no queda ninguna persona corriendo ni clasificada: no se hace esperar a nadie por los bots
    if (!sala.personas.some((j) => j.datos.vivo && !j.datos.cayo)) cerrar(sala);
  }

  function cerrar(sala, motivo = '') {
    const D = sala.datos;
    if (D.cerro) return;
    D.cerro = true;
    const vivos = sala.lista.filter((j) => j.datos.vivo);
    // de mejor a peor en esta ronda
    let orden;
    if (D.R.tipo === 'carrera') orden = [...D.llegaron.map((id) => sala.jugadores.get(id)).filter(Boolean), ...vivos.filter((j) => !j.datos.llego).sort((a, b) => b.datos.metros - a.datos.metros)];
    else if (D.colas) { const c = (j) => (D.colas.has(j.id) ? 1e9 : 0) + j.datos.conCola; orden = vivos.sort((a, b) => c(b) - c(a)); }   // primero los que tienen cola; después, los que más la tuvieron
    else orden = [...vivos.filter((j) => !j.datos.cayo).sort((a, b) => b.datos.p[1] - a.datos.p[1]), ...D.cayeron.map((id) => sala.jugadores.get(id)).filter((j) => j?.datos.vivo).reverse()];
    // en una carrera común pasa solo el que llegó; en la final siempre hay un ganador
    const final = D.n === D.plan.length - 1;
    let pasan = D.R.tipo === 'carrera' && !final ? orden.slice(0, D.llegaron.length) : orden.slice(0, D.clasifican);
    if (!pasan.length) pasan = orden.slice(0, Math.min(2, orden.length));  // nadie llegó a tiempo: pasan los dos que más avanzaron
    const quedan = orden.slice(pasan.length);
    const gana = final || pasan.length === 1 ? pasan[0] : null;
    for (let k = quedan.length - 1; k >= 0; k--) {
      const j = quedan[k];
      j.datos.vivo = false; j.datos.puesto = pasan.length + k + 1;
      if (!j.bot) S.premiar?.(sala, j, { partida: D.partida, puesto: j.datos.puesto, detras: [...D.afuera] });
      D.afuera.push(j);
    }
    if (gana) { gana.datos.puesto = 1; if (!gana.bot) S.premiar?.(sala, gana, { partida: D.partida, puesto: 1, detras: [...D.afuera] }); }
    sala.todos({ t: 'finRonda', motivo, pasan: pasan.map((j) => j.id), quedan: quedan.map((j) => j.id), gana: gana?.id ?? null });
    const personasVivas = sala.personas.some((j) => j.datos.vivo);
    luego(sala, espera('PAUSA'), () => {
      clearInterval(D.reloj);
      if (gana) return podio(sala, gana);
      D.fase = 'resultados';
      sala.todos({ t: 'resultados' });
      luego(sala, espera('RESULTADOS'), () => (personasVivas ? siguiente(sala) : podio(sala, null)));
    });
  }
  function podio(sala, gana) {
    const D = sala.datos;
    D.fase = 'podio';
    const orden = [...sala.lista.filter((j) => j.datos.vivo), ...[...D.afuera].reverse().filter((j) => sala.jugadores.has(j.id))];
    D.podio = { gana: gana?.id ?? null, orden: orden.map((j) => j.id) };
    sala.todos({ t: 'podio', ...D.podio });
    luego(sala, espera('PODIO'), () => {
      D.fase = 'sala'; D.R = D.M = null;
      sacarBots(sala);
      for (const j of sala.lista) { j.datos.vivo = j.datos.juega = false; }
      if (sala.abierta) programar(sala, espera('ARRANCA'));
      sala.avisar();
    });
  }

  // todas las posiciones en un mensaje: tipo 1 · cuántos · hora de la carrera en ms (4) · [id (2) · demora en 4 ms (1) · estado (11)]…
  // detrás van las galletitas pisadas desde el último mensaje: cuántas · [cuerpo (2) · hora en cs (2)]…
  const N = LARGO + 3;
  function mandarEstados(sala, t) {
    const D = sala.datos, l = [];
    for (const j of sala.jugadores.values()) if (j.datos.vivo && j.datos.hay && !j.datos.cayo) l.push(j);
    const pis = D.pisadas || [], buf = Buffer.alloc(7 + l.length * N + pis.length * 2), v = new DataView(buf.buffer, buf.byteOffset, buf.length);
    v.setUint8(0, 1); v.setUint8(1, l.length); v.setInt32(2, Math.round(t * 1000), true);
    let o = 6;
    for (const j of l) {
      const d = j.datos;
      let edad = 0;
      v.setUint16(o, j.id & 65535, true);
      if (j.bot) { const q = d.j; escribir(v, o + 3, estadoDe(D.M, q, d.llego ? FESTEJA : 0)); edad = Math.max(0, t * 1000 - D.tBots * 1000); } else { escribir(v, o + 3, d.red); edad = Math.max(0, t * 1000 - d.tRed); }
      v.setUint8(o + 2, Math.min(255, Math.round(edad / 8)));
      o += N;
    }
    v.setUint8(o++, pis.length / 2);
    for (let k = 0; k < pis.length; k += 2) { v.setUint16(o, pis[k], true); v.setUint16(o + 2, Math.round(pis[k + 1] * 100), true); o += 4; }
    D.pisadas = null;
    sala.todos(buf, null, !pis.length);
  }
  return S;
}
