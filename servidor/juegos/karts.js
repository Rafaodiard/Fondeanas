// Kartazo: carreras de karts por salas. Cada persona mueve su propio kart en el navegador y manda dónde está 15 veces por
// segundo; acá se controla que el avance sea posible, se reparten los poderes, se manejan los rivales de la compu, se
// decide el orden de llegada y se arma la copa. Las salas, el chat y los cortes de conexión están en salas.js.
//
// Fases: sala → cargando → carrera → resultados → (siguiente de la copa, o sala)
import { crearSalas } from './salas.js';
import { nombreBot } from './kartsBots.js';
import { seguro } from '../validar.js';
import { PISTAS, pistaDe } from '../../public/juegos/karts/js/pistas.js';
import { PILOTOS, KARTS, combinar } from '../../public/juegos/karts/js/catalogo.js';
import { CILINDRADAS, chocarKarts, darTurbo, golpear, mover, nuevoKart, prestaciones, ubicarKart } from '../../public/juegos/karts/js/fisica.js';
import { DIFICULTADES, manejar, nuevaMente, pensar } from '../../public/juegos/karts/js/piloto.js';
import { porEsquivar, tocarMoviles } from '../../public/juegos/karts/js/moviles.js';
import { BYTES, CAJA_VUELVE, DURA, M, PODERES, RADIO_CAJA, RULETA, RADIO_CHARCO, escribir, leer, moverTiro, nuevoTiro, sortear, tocaCharco, tocaTiro } from '../../public/juegos/karts/js/poderes.js';

const MAX = 12, HZ = 15, PASO_MS = 1000 / HZ;
const PUNTOS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 1];
const RAPIDO = process.env.SF_PRUEBAS === '1'; // las pruebas acortan las esperas
const T = {
  cargar: 25000, intro: 7200, // la largada es a los 7,2 s: paneo por la pista y 3, 2, 1
  resultados: RAPIDO ? 1500 : 14000, cierre: 40000, // cuánto se espera a los que faltan desde que llegó la primera persona
  rapida: RAPIDO ? 800 : 18000, tope: 7 * 60000,
};
const VMAX = 62; // m/s que nadie puede pasar (bondi con todo a favor)
const OPCIONES = { modo: 'carrera', pista: 'votar', cilindrada: 'normal', corredores: 8, dificultad: 'normal', poderes: true, vueltas: 3 };
const idPista = (v) => PISTAS.some((p) => p.id === v), azarDe = (l) => l[Math.floor(Math.random() * l.length)];
const PUBLICO = (o) => ({ ...o });

let api; // lo que devuelve crearSalas

// ---------- sala ----------
/** Suma o saca rivales de la compu hasta llegar a la cantidad elegida. */
function completar(sala) {
  const d = sala.datos;
  if (d.fase !== 'sala') return;
  const quiere = Math.max(0, Math.min(MAX, d.op.corredores) - sala.personas.length);
  while (sala.bots.length > quiere) api.sacar(sala, sala.bots.pop());
  while (sala.bots.length < quiere) {
    const enUso = new Set(sala.lista.map((j) => j.datos.piloto)), libres = PILOTOS.filter((p) => !enUso.has(p.id));
    const j = api.agregarBot(sala, { nombre: nombreBot(new Set(sala.lista.map((q) => q.nombre))), datos: { piloto: azarDe(libres.length ? libres : PILOTOS).id, kart: azarDe(KARTS).id, puntos: 0 } });
    if (!j) break;
  }
}
/** En partida rápida la carrera sale sola: cuando todos están listos, o a los 18 s. */
function apurar(sala) {
  const d = sala.datos;
  if (!sala.abierta || d.fase !== 'sala' || !sala.personas.length) return;
  if (!d.sale) { d.sale = Date.now() + T.rapida; d.reloj = setTimeout(seguro('karts: salida', () => empezar(sala)), T.rapida); }
}
function soltar(sala) { const d = sala.datos; clearTimeout(d.reloj); clearInterval(d.bucle); d.reloj = d.bucle = null; d.sale = 0; }
const reloj = (sala, ms, f) => { clearTimeout(sala.datos.reloj); sala.datos.reloj = setTimeout(seguro('karts: reloj', () => f(sala)), ms); };

function elegirPista(sala) {
  const d = sala.datos;
  if (d.op.modo === 'copa') return PISTAS[d.copa.n % PISTAS.length].id;
  if (idPista(d.op.pista)) return d.op.pista;
  const votos = sala.personas.map((j) => j.datos.voto).filter(idPista);
  if (votos.length) return azarDe(votos); // cada voto es un número en el sorteo
  const otras = PISTAS.filter((p) => p.id !== d.ultima);
  return azarDe(otras).id;
}

// ---------- carrera ----------
function empezar(sala) {
  const d = sala.datos;
  if (d.fase === 'cargando' || d.fase === 'carrera' || !sala.personas.length) return;
  soltar(sala);
  if (d.fase === 'sala') { completar(sala); d.copa = d.op.modo === 'copa' ? { n: 0, de: PISTAS.length } : null; for (const j of sala.lista) j.datos.puntos = 0; }
  d.fase = 'cargando';
  const id = d.ultima = elegirPista(sala), pista = pistaDe(id);
  // largada: en la copa, primero el que va último; si no, al azar con las personas atrás
  const orden = sala.lista.map((j) => ({ j, k: (d.copa?.n ? j.datos.puntos : j.bot ? 0 : 5) + Math.random() })).sort((a, b) => a.k - b.k).map((o) => o.j).slice(0, MAX);
  const c = d.carrera = { n: ++d.corridas, pista: id, vueltas: d.op.vueltas, cilindrada: d.op.cilindrada, poderes: d.op.poderes, corredores: [], larga: 0, inicio: 0, llegaron: 0, primera: 0, tiros: [], charcos: [], cajas: new Float64Array(pista.cajas.length), proximo: 1, fin: false };
  c.meta = c.vueltas * pista.largo;
  orden.forEach((j, slot) => {
    const st = prestaciones(combinar(j.datos.piloto, j.datos.kart), c.cilindrada), k = nuevoKart(st), dd = j.datos;
    ubicarKart(k, pista, pista.grilla(slot));
    k.avance = -((pista.sLargada - k.sEje + pista.largo * 1.5) % pista.largo - pista.largo / 2);
    Object.assign(dd, { listo: false, cargo: j.bot, slot, k, mente: nuevaMente(d.op.dificultad, j.datos.piloto), lugar: slot + 1, tope: 0, avTope: k.avance + 3, poder: null, usos: 0, desde: 0, llego: 0, tiempo: 0, usa: 0, vio: 0, burbujaHasta: 0 });
    c.corredores.push(j);
  });
  sala.todos({ t: 'carrera', carrera: publicoCarrera(sala) });
  sala.avisar();
  reloj(sala, T.cargar, largar);
  if (c.corredores.every((j) => j.datos.cargo)) largar(sala);
}
function publicoCarrera(sala) {
  const c = sala.datos.carrera;
  return c && { n: c.n, pista: c.pista, vueltas: c.vueltas, cilindrada: c.cilindrada, poderes: c.poderes, larga: c.larga, copa: sala.datos.copa, grilla: c.corredores.map((j) => ({ id: j.id, nombre: j.nombre, color: j.color, piloto: j.datos.piloto, kart: j.datos.kart, ...(j.bot ? { bot: true } : {}) })) };
}
function largar(sala) {
  const d = sala.datos, c = d.carrera;
  if (d.fase !== 'cargando') return;
  d.fase = 'carrera';
  c.larga = Date.now() + (RAPIDO ? 1500 : T.intro); c.ultimo = Date.now();
  sala.todos({ t: 'largada', larga: c.larga });
  sala.avisar();
  clearTimeout(d.reloj); d.reloj = null;
  d.bucle = setInterval(seguro('karts: paso', () => paso(sala)), PASO_MS);
}

/** Orden actual: primero los que llegaron, después por avance. */
const orden = (c) => c.corredores.slice().sort((a, b) => (a.datos.llego || 1e9) - (b.datos.llego || 1e9) || b.datos.k.avance - a.datos.k.avance);
const conduce = (j) => j.bot || j.ausente || j.seFue; // lo maneja el servidor

function paso(sala) {
  const d = sala.datos, c = d.carrera, ahora = Date.now(), pista = pistaDe(c.pista), dt = Math.min(0.2, (ahora - c.ultimo) / 1000);
  c.ultimo = ahora;
  const corre = ahora >= c.larga, lista = orden(c);
  lista.forEach((j, i) => { j.datos.lugar = i + 1; });
  if (corre) {
    if (!c.inicio) { c.inicio = c.larga; for (const j of c.corredores) { j.datos.k.bloqueado = false; if (conduce(j) && Math.random() < 0.5) darTurbo(j.datos.k, 0.5 + Math.random() * 0.5, 1.25); } }
    const vivos = c.corredores.filter((j) => !conduce(j) && !j.datos.llego), todos = c.corredores.map((j) => j.datos.k), rivales = c.corredores.filter(conduce);
    const n = Math.max(1, Math.round(dt * 30)), h = dt / n;
    rivales.forEach((j, i) => conducir(sala, c, j, pista, h, n, vivos.length ? vivos[i % vivos.length].datos.k : null, (i + 0.5) / rivales.length, todos, ahora));
    tirosYCharcos(sala, c, pista, dt, ahora);
  }
  // un solo mensaje con todos los karts
  const buf = Buffer.alloc(6 + c.corredores.length * BYTES), v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  v.setUint8(0, 1); v.setUint8(1, c.corredores.length); v.setUint32(2, ahora % 4294967296);
  c.corredores.forEach((j, i) => { const k = j.datos.k; escribir(v, 6 + i * BYTES, i, k, conduce(j) ? ahora : k.hora ?? ahora); });
  sala.todos(buf, null, true);
  // ¿terminó?
  const faltan = c.corredores.filter((j) => !conduce(j) && !j.datos.llego);
  if (corre && (!faltan.length || (c.primera && ahora - c.primera > T.cierre) || ahora - c.larga > T.tope)) terminar(sala);
}

/** `persona`: el kart de la persona con la que le toca pelear; `puesto` (0 a 1): qué tan adelante suyo le toca andar. */
function conducir(sala, c, j, pista, h, n, persona, puesto, todos, ahora) {
  const dd = j.datos, k = dd.k, m = dd.mente, dif = DIFICULTADES[m.dif] || DIFICULTADES.normal;
  // Cada rival corre alrededor de una persona: unos un poco adelante y otros atrás, así siempre hay alguien con quien pelear.
  // Hacia el final los de adelante aflojan y los de atrás aprietan: la carrera se define en la última vuelta.
  let ritmo = 1;
  if (persona && !dd.llego) {
    const u = Math.max(0, Math.min(1, persona.avance / c.meta)), suelta = 1 - 0.65 * u * u, largada = Math.min(1, Math.max(0, persona.avance) / 160);
    const lugar = persona.avance + (dif.adelante - (dif.adelante + dif.atras) * puesto) * suelta * largada;
    ritmo = Math.max(0.88, Math.min(1.16, 1 + (lugar - k.avance) * 0.0025));
  }
  pensar(k, m, pista, h * n, todos, { poder: !!dd.poder || !c.poderes, cajaLista: (i) => c.cajas[i] < ahora, empuje: !!dd.poder?.startsWith('nitro') });
  const esquivar = porEsquivar(k, pista, ahora, c.charcos.slice());
  for (let i = 0; i < n; i++) { k.marcas = undefined; mover(k, manejar(k, m, pista, h, ritmo, esquivar), h, pista); }
  if (tocarMoviles(k, pista, ahora)?.efecto === 'trompo' && !dd.llego) pegarle(sala, j, 1, 0, 'obstaculo');
  k.eventos.length = 0;
  for (const cc of ['burbuja', 'espuma']) if (k[cc] > 0) k[cc] = Math.max(0, k[cc] - h * n);
  k.alfajores = Math.min(10, k.alfajores + h * n * 0.09);
  for (const o of c.corredores) {
    if (o === j) continue; const q = o.datos.k;
    if (Math.abs(q.x - k.x) > 3 || Math.abs(q.z - k.z) > 3) continue;
    const sn = Math.sin(q.ang), cs = Math.cos(q.ang), murga = conduce(o) ? q.murga > 0 : !!(q.marcas & (M.MURGA | M.BONDI));
    if (chocarKarts(k, { x: q.x, y: q.y, z: q.z, vx: sn * q.v + cs * q.lat, vz: cs * q.v - sn * q.lat, peso: q.st.peso }, h * n) >= 0 && murga && Math.hypot(q.x - k.x, q.z - k.z) < 2.1) pegarle(sala, j, 1, o.id, 'bombo');
  }
  if (dd.llego) return;
  if (k.avance >= c.meta) return llegar(sala, j, ahora - c.larga);
  if (!c.poderes) return;
  if (!dd.poder) { const i = pista.cajas.findIndex((q, x) => c.cajas[x] < ahora && (q.x - k.x) ** 2 + (q.z - k.z) ** 2 < RADIO_CAJA ** 2 && Math.abs(q.y - k.y) < 2.5); if (i >= 0) darPoder(sala, j, i, ahora); } else if (ahora > dd.usa) usarBot(sala, c, j, ahora);
}

// ---------- poderes ----------
function darPoder(sala, j, caja, ahora) {
  const c = sala.datos.carrera, dd = j.datos;
  c.cajas[caja] = ahora + CAJA_VUELVE * 1000;
  sala.todos({ t: 'caja', i: caja });
  if (dd.poder || dd.llego) return;
  const total = c.corredores.length, puntero = Math.max(...c.corredores.map((o) => o.datos.k.avance));
  dd.poder = sortear(total > 1 ? (dd.lugar - 1) / (total - 1) : 0.5, puntero - dd.k.avance);
  dd.usos = PODERES[dd.poder].usos; dd.desde = ahora + (RULETA - 0.25) * 1000;
  dd.usa = ahora + (RULETA + 0.4 + Math.random() * (DIFICULTADES[sala.datos.op.dificultad] || DIFICULTADES.normal).poder) * 1000;
  if (!j.bot) sala.a(j, { t: 'poder', p: dd.poder, n: dd.usos });
}
function usarBot(sala, c, j, ahora) {
  const k = j.datos.k, p = j.datos.poder, recto = Math.abs(k.dir) < 0.35 && !k.derrape && k.suelo;
  if (k.golpe > 0 || k.caido > 0) return;
  // los tiros se guardan hasta tener a alguien a mano
  if (p.startsWith('bombucha')) { const cerca = c.corredores.some((o) => { if (o === j || o.datos.llego) return false; const q = o.datos.k, dx = q.x - k.x, dz = q.z - k.z, ad = dx * Math.sin(k.ang) + dz * Math.cos(k.ang), co = Math.abs(dx * Math.cos(k.ang) - dz * Math.sin(k.ang)); return ad > 3 && ad < 42 && co < 2.6; }); if (!cerca && ahora < j.datos.usa + 7000) return; }
  if (p === 'dulce') { const cerca = c.corredores.some((o) => o !== j && k.avance - o.datos.k.avance > 2 && k.avance - o.datos.k.avance < 28); if (!cerca && ahora < j.datos.usa + 6000) return; }
  if (p.startsWith('nitro') && !(recto && (k.cor > 0 || !j.datos.mente.rama)) && ahora < j.datos.usa + 4000) return; // en la recta, o adentro del atajo
  if ((p === 'barrilete' || p === 'espuma') && j.datos.lugar === 1) return;
  usar(sala, j, false, ahora);
  j.datos.usa = ahora + 900 + Math.random() * 1600;
}
function usar(sala, j, atras, ahora) {
  const c = sala.datos.carrera, dd = j.datos, k = dd.k, p = dd.poder, auto = conduce(j);
  if (--dd.usos <= 0) dd.poder = null;
  const msg = { t: 'uso', id: j.id, p, n: dd.usos };
  if (p.startsWith('nitro')) { if (auto) darTurbo(k, DURA.nitro, 1.45); } else if (p === 'burbuja') { dd.burbujaHasta = ahora + DURA.burbuja * 1000; if (auto) k.burbuja = DURA.burbuja; } else if (p === 'bombo') { if (auto) k.murga = DURA.bombo; } else if (p === 'bondi') { if (auto) k.bondi = DURA.bondi; } else if (p === 'espuma') {
    msg.a = c.corredores.filter((o) => o.datos.lugar < dd.lugar && !o.datos.llego).map((o) => o.id);
    for (const o of c.corredores) if (conduce(o) && msg.a.includes(o.id) && !(o.datos.k.murga > 0)) { o.datos.k.espuma = DURA.espuma; o.datos.k.lento = Math.max(o.datos.k.lento, 1.6); }
  } else if (p === 'dulce') {
    const s = Math.sin(k.ang), q = Math.cos(k.ang), ch = { id: c.proximo++, de: j.id, x: k.x - s * 2.6, y: k.y, z: k.z - q * 2.6, r: RADIO_CHARCO, nace: ahora };
    c.charcos.push(ch); if (c.charcos.length > 40) sala.todos({ t: 'fin', id: c.charcos.shift().id });
    msg.charco = ch;
  } else {
    const tipo = p === 'barrilete' ? 'barrilete' : 'bombucha', previo = c.corredores.find((o) => o.datos.lugar === dd.lugar - 1);
    const tiro = nuevoTiro(c.proximo++, tipo, j.id, k, atras && tipo === 'bombucha', tipo === 'barrilete' && previo && !previo.datos.llego ? previo.id : 0);
    c.tiros.push(tiro); msg.tiro = { ...tiro };
  }
  sala.todos(msg);
}
/** Le pegaron a un kart que maneja el servidor. */
function pegarle(sala, j, tipo, de, con) {
  const k = j.datos.k;
  if (k.burbuja > 0) { k.burbuja = 0; j.datos.burbujaHasta = 0; k.inmune = 0.8; sala.todos({ t: 'golpe', id: j.id, de, con, burbuja: true }); return true; }
  if (!golpear(k, tipo)) return false;
  k.alfajores = Math.max(0, k.alfajores - 3);
  sala.todos({ t: 'golpe', id: j.id, de, con });
  return true;
}
function tirosYCharcos(sala, c, pista, dt, ahora) {
  for (const p of c.tiros) {
    const n = Math.max(1, Math.round(dt * 30)), meta = p.objetivo ? c.corredores.find((o) => o.id === p.objetivo)?.datos.k : null;
    for (let i = 0; i < n && !p.fin; i++) {
      moverTiro(p, dt / n, pista, meta);
      for (const j of c.corredores) if (conduce(j) && !p.fin && !j.datos.k.caido && tocaTiro(p, j.datos.k, j.id)) { p.fin = true; pegarle(sala, j, p.tipo === 'barrilete' ? 2 : 1, p.de, p.tipo); sala.todos({ t: 'fin', id: p.id }); }
    }
  }
  c.tiros = c.tiros.filter((p) => !p.fin);
  c.charcos = c.charcos.filter((q) => {
    if (ahora - q.nace > DURA.dulce * 1000) { sala.todos({ t: 'fin', id: q.id }); return false; }
    for (const j of c.corredores) { const k = j.datos.k; if (conduce(j) && tocaCharco(q, k, j.id, ahora) && !(k.murga > 0) && !(k.bondi > 0)) { if (pegarle(sala, j, 3, q.de, 'dulce')) k.lento = 1.6; sala.todos({ t: 'fin', id: q.id }); return false; } }
    return true;
  });
}

// ---------- llegada ----------
function llegar(sala, j, tiempo) {
  const c = sala.datos.carrera, dd = j.datos;
  if (dd.llego) return;
  dd.llego = ++c.llegaron; dd.tiempo = Math.round(tiempo); dd.k.llego = true; dd.poder = null;
  if (!j.bot && !j.seFue && !c.primera) c.primera = Date.now();
  sala.todos({ t: 'llego', id: j.id, lugar: dd.llego, tiempo: dd.tiempo, ...(c.primera === Date.now() || (!j.bot && c.primera) ? { cierre: c.primera + T.cierre } : {}) });
}
function terminar(sala) {
  const d = sala.datos, c = d.carrera, ahora = Date.now(), v = 24;
  clearInterval(d.bucle); d.bucle = null;
  // a los que no llegaron se les calcula el tiempo por lo que les falta
  const fin = orden(c);
  for (const j of fin) if (!j.datos.llego) { const falta = Math.max(0, c.meta - j.datos.k.avance); j.datos.estimado = conduce(j); j.datos.tiempo = conduce(j) ? Math.round(ahora - c.larga + (falta / v) * 1000) : 0; }
  fin.sort((a, b) => (a.datos.llego || 99) - (b.datos.llego || 99) || (a.datos.tiempo || 1e12) - (b.datos.tiempo || 1e12) || b.datos.k.avance - a.datos.k.avance);
  d.fase = 'resultados';
  fin.forEach((j, i) => { j.datos.suma = d.copa ? PUNTOS[i] || 0 : 0; j.datos.puntos += j.datos.suma; });
  const tabla = fin.map((j) => ({ id: j.id, nombre: j.nombre, color: j.color, piloto: j.datos.piloto, kart: j.datos.kart, bot: j.bot || undefined, tiempo: j.datos.tiempo, puntos: j.datos.puntos, suma: j.datos.suma }));
  const ultima = !d.copa || d.copa.n + 1 >= d.copa.de;
  const espera = T.resultados + (d.copa && ultima ? 6000 : 0);
  d.res = { n: c.n, pista: c.pista, tabla, copa: d.copa && { ...d.copa, ultima }, sigue: ahora + espera };
  sala.todos({ t: 'resultados', ...d.res });
  fin.forEach((j, i) => { if (!j.bot && !j.seFue && !j.ausente && j.datos.k.avance > c.meta * 0.5) api.premiar(sala, j, { partida: `${sala.codigo}-${sala.nacio}-${c.n}`, puesto: i + 1, detras: fin.slice(i + 1) }); });
  sala.avisar();
  reloj(sala, espera, seguir);
}
function seguir(sala) {
  const d = sala.datos;
  if (d.fase !== 'resultados') return;
  clearTimeout(d.reloj); d.reloj = null;
  if (d.copa && d.copa.n + 1 < d.copa.de) { d.copa.n++; return empezar(sala); }
  d.fase = 'sala'; d.copa = null; d.carrera = null; d.res = null;
  for (const j of sala.lista) Object.assign(j.datos, { listo: false, voto: null, k: null, slot: undefined });
  completar(sala); apurar(sala);
  sala.avisar();
}

// ---------- mensajes ----------
function mensaje(sala, j, m) {
  const d = sala.datos, dd = j.datos, c = d.carrera, ahora = Date.now(), anfi = sala.anfitrion === j.id;
  switch (m.t) {
    case 'elegir': // piloto y kart
      if (d.fase === 'cargando' || d.fase === 'carrera') return;
      if (PILOTOS.some((p) => p.id === m.piloto)) dd.piloto = m.piloto;
      if (KARTS.some((k) => k.id === m.kart)) dd.kart = m.kart;
      return sala.avisar();
    case 'voto': if (d.fase === 'sala' && idPista(m.pista)) { dd.voto = m.pista; sala.avisar(); } return;
    case 'listo':
      if (d.fase !== 'sala') return;
      dd.listo = !!m.si; sala.avisar();
      if (sala.abierta && sala.personas.every((p) => p.datos.listo)) empezar(sala);
      return;
    case 'opciones': {
      if (d.fase !== 'sala' || !anfi || sala.abierta || typeof m.op !== 'object' || !m.op) return;
      const o = m.op, op = d.op;
      if (o.modo === 'carrera' || o.modo === 'copa') op.modo = o.modo;
      if (o.pista === 'votar' || idPista(o.pista)) op.pista = o.pista;
      if (Object.hasOwn(CILINDRADAS, o.cilindrada)) op.cilindrada = o.cilindrada;
      if (Object.hasOwn(DIFICULTADES, o.dificultad)) op.dificultad = o.dificultad;
      if (Number.isInteger(o.corredores)) op.corredores = Math.max(1, Math.min(MAX, o.corredores));
      if (Number.isInteger(o.vueltas)) op.vueltas = Math.max(1, Math.min(5, o.vueltas));
      if (typeof o.poderes === 'boolean') op.poderes = o.poderes;
      completar(sala);
      return sala.avisar();
    }
    case 'empezar': if (d.fase === 'sala' && anfi && !sala.abierta) empezar(sala); return;
    case 'seguir': // todos tocaron seguir: no hace falta esperar
      if (d.fase !== 'resultados') return;
      dd.sigue = d.res.n;
      if (sala.personas.filter((p) => p.ws).every((p) => p.datos.sigue === d.res.n)) seguir(sala);
      return;
    case 'cargue':
      if (d.fase !== 'cargando' || m.n !== c.n) return;
      dd.cargo = true;
      if (c.corredores.every((p) => p.datos.cargo || conduce(p))) largar(sala);
      return;
  }
  if (d.fase !== 'carrera' || !c.corredores.includes(j) || !c.inicio) return;
  const k = dd.k, pista = pistaDe(c.pista);
  switch (m.t) {
    case 'caja': {
      const q = c.poderes && pista.cajas[m.i];
      if (!q || c.cajas[m.i] > ahora || (q.x - k.x) ** 2 + (q.z - k.z) ** 2 > 14 * 14) return; // con la demora de la red puede estar unos metros más allá
      return darPoder(sala, j, m.i, ahora);
    }
    case 'usar': if (dd.poder && ahora >= dd.desde && !dd.llego) usar(sala, j, !!m.atras, ahora); return;
    case 'pego': { // le pegó algo a su kart (lo decide su navegador, que es lo que ve)
      if (ahora - (dd.ultimoGolpe || 0) < 700) return;
      dd.ultimoGolpe = ahora;
      const con = ['bombucha', 'barrilete', 'dulce', 'bombo', 'obstaculo'].includes(m.con) ? m.con : 'bombucha', de = c.corredores.find((o) => o.id === m.de);
      if (Number.isInteger(m.id)) { c.tiros = c.tiros.filter((p) => p.id !== m.id); c.charcos = c.charcos.filter((p) => p.id !== m.id); sala.todos({ t: 'fin', id: m.id }, j.id); }
      const burbuja = !!m.burbuja && dd.burbujaHasta > ahora; if (burbuja) dd.burbujaHasta = 0;
      return sala.todos({ t: 'golpe', id: j.id, de: de?.id ?? 0, con, ...(burbuja ? { burbuja } : {}) }, j.id);
    }
    case 'llegue': {
      if (dd.llego || typeof m.tiempo !== 'number') return;
      const real = ahora - c.larga;
      if (k.avance < c.meta - 45 || real < (c.meta / VMAX) * 1000) return;
      return llegar(sala, j, Math.abs(m.tiempo - real) < 2500 ? m.tiempo : real);
    }
  }
}
/** Dónde está el kart de una persona. */
function binario(sala, j, buf) {
  const d = sala.datos, c = d.carrera, dd = j.datos;
  if (d.fase !== 'carrera' || !c.inicio || buf.length !== BYTES + 1 || buf[0] !== 2 || !c.corredores.includes(j)) return;
  const k = dd.k, ahora = Date.now(), av = k.avance;
  leer(new DataView(buf.buffer, buf.byteOffset, buf.byteLength), 1, k);
  // el avance no puede crecer más rápido de lo que anda un kart
  dd.avTope = Math.min(dd.avTope + ((ahora - (dd.vio || c.larga)) / 1000) * VMAX, Math.max(av, 0) + 90);
  dd.vio = ahora;
  if (k.avance > dd.avTope) k.avance = dd.avTope;
  if (dd.llego) k.marcas |= M.LLEGO;
}

export function crear({ cuentas } = {}) {
  api = crearSalas({
    id: 'karts', max: MAX, mensajesPorSegundo: 45,
    alCrear(sala) { sala.datos = { fase: 'sala', op: { ...OPCIONES }, corridas: 0, carrera: null, copa: null, res: null, reloj: null, bucle: null, sale: 0 }; },
    alEntrar(sala, j, msg) {
      j.datos = { piloto: PILOTOS.some((p) => p.id === msg.piloto) ? msg.piloto : azarDe(PILOTOS).id, kart: KARTS.some((k) => k.id === msg.kart) ? msg.kart : 'clasico', listo: false, voto: null, puntos: 0 };
      completar(sala); apurar(sala);
    },
    alSalir(sala, j) {
      const d = sala.datos;
      if (d.fase === 'sala') { completar(sala); return; }
      j.seFue = true; // su kart sigue en la carrera, manejado por la compu
      heredar(sala, j);
      if (d.fase === 'cargando' && d.carrera.corredores.every((p) => p.datos.cargo || conduce(p))) largar(sala);
    },
    alAusentar(sala, j) { heredar(sala, j); },
    alVolver(sala, j) { const k = j.datos.k; if (k) { k.hora = Date.now(); j.datos.vio = Date.now(); j.datos.avTope = k.avance + 60; } },
    alCerrar: soltar,
    mensaje, binario,
    enPartida: (sala) => sala.datos.fase !== 'sala',
    admite: (sala, rapida) => (rapida && sala.datos.fase !== 'sala' ? 'Esa carrera ya empezó.' : null),
    publico: (sala) => { const d = sala.datos; return { fase: d.fase, op: PUBLICO(d.op), sale: d.sale, copa: d.copa }; },
    publicoJugador: (j) => { const { piloto, kart, listo, voto, puntos } = j.datos; return { piloto, kart, listo, voto, puntos }; },
    foto(sala, j) {
      const d = sala.datos, c = d.carrera;
      if (d.fase === 'sala' || !c) return null;
      const mio = c.corredores.includes(j) ? { avance: j.datos.k.avance, llego: j.datos.llego, poder: j.datos.poder, n: j.datos.usos, x: j.datos.k.x, y: j.datos.k.y, z: j.datos.k.z, ang: j.datos.k.ang } : null;
      return { carrera: publicoCarrera(sala), fase: d.fase, charcos: c.charcos, llegaron: c.corredores.filter((o) => o.datos.llego).map((o) => ({ id: o.id, lugar: o.datos.llego, tiempo: o.datos.tiempo })), res: d.res, mio };
    },
  }, { cuentas });
  return api;
}
/** El kart de quien se fue (o se le cortó) lo sigue manejando la compu desde donde estaba. */
function heredar(sala, j) {
  const c = sala.datos.carrera, dd = j.datos;
  if (!c || !dd.k) return;
  const k = dd.k, m = k.marcas || 0;
  k.marcas = undefined; k.bloqueado = !c.inicio; k.suelo = true; k.cor = 0; k.corte = null; k.derrape = 0; k.nivel = 0; k.golpe = 0; k.turbo = 0; k.vy = 0; k.lat = 0; k.caido = 0;
  const o = pistaDe(c.pista).ubicar(k.x, k.z, k.y, k); k.s = o.s; k.d = o.d; k.sEje = pistaDe(c.pista).avance(o.c, o.s); k.y = o.y; k.sBien = o.s; k.corBien = o.c.id;
  k.llego = !!(m & M.LLEGO);
}
