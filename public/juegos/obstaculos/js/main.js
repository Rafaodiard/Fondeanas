// Gran Tropezón en el navegador: menú, sala, carrera, resultados y podio. El servidor (servidor/juegos/obstaculos.js) dice
// qué ronda viene, cuándo larga, quién pasa y quién queda afuera; acá cada persona mueve a su corredor con fisica.js y ve
// a los demás un instante atrás (ATRASO), para que se muevan parejo aunque la conexión salte.
import * as THREE from 'three';
import { crearRed } from '/juegos/comun/red.js';
import { sesion } from '/cuenta/sesion.js';
import { montarCuenta } from '/cuenta/panel.js';
import { crearMundo, crearCorredor, mover, reaparecer, ponerCuerpo, pisoDebajo, choca, PIE, ZAMBULLIDA, GOLPEADO, APLASTADO, TREPA, empujar, MOV } from './fisica.js';
import { crearRecorrido, RECORRIDOS, avance, fondo, mareaEn, memoEn, DIBUJOS } from './recorridos.js';
import { ID, TOTALES, DIFICULTAD, TIEMPOS, COLA, LARGO, AIRE, AGARRA, FESTEJA, escribir, leer, aMundo, estadoDe } from './reglas.js';
import { crearMundoVisual } from './mundo.js';
import { crearCalidad, NIVELES } from './calidad.js';
import { Corredor, cargarTodo, prepararPersonajes, dibujarCorredores, GESTOS } from './corredores.js';
import { crearEntrada, AYUDA } from './entrada.js';
import { crearSonido } from './sonido.js';
import * as hud from './hud.js';
import { dibujo } from './dibujos.js';
import { crearColas } from './colas.js';

const $ = (id) => document.getElementById(id), DT = 1 / 60, ATRASO = 0.16, ENVIOS = 1000 / 15;
const suave = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const nombreCorto = (n) => n.replace(/^Bot /, '');

// ---------- opciones ----------
const opciones = { efectos: 0.8, musica: 0.6, sensibilidad: 1, calidad: 'auto', invertir: false, fps: false };
try { Object.assign(opciones, JSON.parse(localStorage.getItem('tropezon-opciones') || '{}')); } catch { /* sin almacenamiento */ }
const guardar = () => { try { localStorage.setItem('tropezon-opciones', JSON.stringify(opciones)); } catch { /* sin almacenamiento */ } };

// ---------- lo que se dibuja ----------
const canvas = $('juego'), calidad = crearCalidad(opciones);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: calidad.id !== 'minima', powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camara = new THREE.PerspectiveCamera(62, 1, 0.1, 700);
const sonido = crearSonido(opciones); sonido.oir(camara);
const red = crearRed(ID);
let W = null, ancho = 1, alto = 1, corrimiento = 0;

function medidas() {
  ancho = innerWidth; alto = innerHeight;
  const N = calidad.nivel;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, N.pr) * N.escala); renderer.setSize(ancho, alto, false);
  camara.aspect = ancho / alto; camara.fov = camara.aspect < 1 ? 78 : 62;
  if (corrimiento && ancho > 760 && camara.aspect > 1) camara.setViewOffset(ancho, alto, -ancho * corrimiento, 0, ancho, alto); else camara.clearViewOffset();
  camara.updateProjectionMatrix();
}
addEventListener('resize', medidas);
calidad.alCambiar = (a, b) => { medidas(); if (W && (NIVELES[a].pbr !== NIVELES[b].pbr || NIVELES[a].adornos !== NIVELES[b].adornos || NIVELES[a].sombra !== NIVELES[b].sombra)) W.rearmar(); };

// ---------- estado ----------
let fase = 'menu', yo = 0, sala = null;
let R = null, M = null, t0 = 0, ronda = null;            // t0: hora del servidor en la que larga (0: todavía no se sabe)
let j = null, tFis = 0, tramo = 0, punto = 0, corro = false, llegue = false, cai = false, antesFis = null;
let lentoHasta = 0, tiraDe = null, ultimoEnvio = 0, ultimoAgarre = 0, mirando = null, cuenta = 99, cerrada = false, final = null, tFase = 0, ganados = null, orden = [], tCae = 0, llegadas = 0, ultimoPaso = 0;
const colas = new Set(); let ponerColas = null;          // La Cola del Zorro: quiénes tienen una
const gente = new Map();                                 // id → { v: Corredor, hist: [], vivo, llego, cayo, nombre, color }
const camEst = { yaw: 0, pitch: 0.3, x: 0, y: 0, z: 0, libre: 0, dist: 7.2, golpe: 0, fov: 0 };
const ahoraT = () => (t0 ? (red.ahora() - t0) / 1000 : -99);
const jugador = (id) => sala?.jugadores.find((q) => q.id === id);

// ---------- pantallas ----------
function pantalla(p) {
  for (const id of ['menu', 'sala', 'hud', 'resultados', 'podio']) hud.ver(id, id === p);
  hud.ver('pausa', p !== 'menu' && p !== 'sala'); $('pausa').classList.toggle('arribaDer', p === 'podio' || p === 'resultados'); hud.ver('gestos', p === 'podio'); hud.ver('chatJuego', p !== 'menu' && p !== 'sala');
  $('nombres').textContent = ''; if (p !== 'hud') hud.limpiarAvisos();
  if (p !== 'hud' && document.pointerLockElement) document.exitPointerLock();
  corrimiento = p === 'menu' ? 0.17 : p === 'sala' ? 0.13 : 0; medidas();
  $('opSalir').hidden = p === 'menu';
}
function cortina(r) {
  const c = $('cortina');
  if (!r) { c.classList.add('fuera'); setTimeout(() => { if (c.classList.contains('fuera')) c.hidden = true; }, 520); return; }
  const D = RECORRIDOS[r.id];
  $('cRonda').textContent = r.final ? 'La final' : `Ronda ${r.n + 1} de ${r.de}`; $('cNombre').textContent = D.nombre; $('cPista').textContent = D.pista;
  $('cPasan').textContent = r.final ? 'Gana uno solo' : r.colas ? `Pasan los ${r.clasifican} que terminen con cola` : D.tipo === 'aguante' ? `Pasan los últimos ${r.clasifican} que queden en pie` : r.clasifican === 1 ? 'Pasa uno solo' : `Pasan los primeros ${r.clasifican}`;
  c.hidden = false; c.classList.remove('fuera');
  sonido.tocar('cortina');
}
// La plaza del menú y de la sala: la largada del valle, con los molinos atrás
const PLAZA = 1.6;
let plazaLista = false;
function plaza() {
  if (!plazaLista) { R = crearRecorrido('molinos', 5); M = crearMundo(R); W.nuevaRonda(); W.armar(R, M); plazaLista = true; }
  t0 = 0; ronda = null;
}
function vaciarGente() { for (const g of gente.values()) g.v?.sacar(); gente.clear(); }
function entraGente(p) {
  let g = gente.get(p.id);
  const clave = JSON.stringify(p.sk) + p.color;
  if (g && g.clave !== clave) { g.v.sacar(); g = null; }
  if (!g) { g = { id: p.id, clave, hist: [], v: new Corredor(W.escena, { id: p.id, nombre: p.nombre, sk: p.sk, color: p.color }) }; gente.set(p.id, g); }
  Object.assign(g, { nombre: p.nombre, color: p.color, bot: !!p.bot });
  g.v.nombre = p.nombre;
  return g;
}

function irAlMenu(error = '') {
  fase = 'menu'; sala = null; yo = 0; vaciarGente(); plaza(); pantalla('menu'); cortina(null);
  hud.ver('corte', false); $('error').textContent = error; sonido.poner('menu', { vol: 0.8 }); sonido.apurar(false);
  vestirMenu();
}
function vestirMenu() {
  if (fase !== 'menu' || !W) return;
  const c = sesion.cuenta;
  $('cajaNombre').hidden = !!c;
  const g = entraGente({ id: -1, nombre: '', color: '#ff5a5f', sk: c?.equipo || null });
  g.v.pose = 'Posa1'; g.v.poner(0, 0, PLAZA, Math.PI + 0.15); Object.assign(g.v, { modo: PIE, aire: false, vel: 0 });
}
sesion.alCambiar(vestirMenu);

const LUGARES = [0, 1, -1, 2, -2, 3, -3, 4, -4];
function verSala() {
  if (!sala) return;
  if (fase !== 'sala') { fase = 'sala'; vaciarGente(); plaza(); pantalla('sala'); cortina(null); sonido.poner('menu', { vol: 0.7 }); sonido.apurar(false); }
  const soy = sala.anfitrion === yo, l = [...sala.jugadores].sort((a, b) => (b.id === yo) - (a.id === yo));
  $('salaTipo').textContent = sala.abierta ? 'Partida abierta' : 'Código de la sala'; $('salaCodigo').textContent = sala.codigo;
  $('empezar').hidden = !soy; $('optTotal').disabled = $('optDif').disabled = !soy;
  $('optTotal').value = sala.opciones.total; $('optDif').value = sala.opciones.dif;
  $('salaLista').replaceChildren(...l.map((p) => { const li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('small'); i.style.background = p.color; s.textContent = [p.id === yo ? 'vos' : '', p.id === sala.anfitrion ? 'anfitrión' : ''].filter(Boolean).join(' · '); li.append(i, p.nombre, s); return li; }));
  const estan = new Set(l.map((p) => p.id));
  for (const [id, g] of gente) if (!estan.has(id)) { g.v.sacar(); gente.delete(id); }
  l.forEach((p, i) => {
    const nuevo = !gente.has(p.id), g = entraGente(p), f = Math.floor(i / 9), k = LUGARES[i % 9];
    g.v.poner(k * 1.75 + (f % 2) * 0.85, 0, PLAZA - f * 1.9, Math.PI - k * 0.06); g.v.pose = ['Posa1', 'Posa2', 'Posa3'][p.id % 3]; if (nuevo) g.v.hacerGesto(0);
    Object.assign(g.v, { modo: PIE, aire: false, vel: 0 });
  });
}

// ---------- rondas ----------
let armando = 0, pedido = -1, avisoMarea = false;
async function empezarRonda(r, foto = null) {
  const turno = ++armando;
  fase = 'vuelo'; ronda = r; t0 = foto?.t0 || 0; cerrada = false; final = null; cuenta = 99; tFase = 0; llegadas = foto?.llegaron.length || 0; ganados = r.n === 0 ? null : ganados;
  cortina(r); sonido.prepararTema(r.final || RECORRIDOS[r.id].tipo === 'aguante' ? 'final' : 'carrera');
  await new Promise((s) => setTimeout(s, 560));
  if (turno !== armando) return;
  pantalla('hud'); hud.poner('hNombre', RECORRIDOS[r.id].nombre); hud.poner('hRonda', r.final ? 'Final' : `Ronda ${r.n + 1} de ${r.de}`);
  hud.ver('espectar', false);
  R = crearRecorrido(r.id, r.semilla); M = crearMundo(R); plazaLista = false;
  for (const [i, t] of R.caidas) M.caidas.set(i, t);
  for (const i of foto?.rotas || []) M.rotas.add(i);
  for (const [i, t] of foto?.caidas || []) M.caidas.set(i, t);
  W.nuevaRonda(); W.armar(R, M);
  colas.clear(); for (const id of r.colas || []) colas.add(id);
  const corren = new Map(r.corren);
  for (const [id, g] of gente) if (!corren.has(id)) { g.v.sacar(); gente.delete(id); }
  corro = corren.has(yo); llegue = cai = false; festeja = 0; tramo = punto = 0; mirando = null; j = null; antesFis = null;
  for (const [id, lugar] of corren) {
    const p = jugador(id); if (!p) continue;
    const g = entraGente(p), s = R.salidas[lugar];
    Object.assign(g, { hist: [], vivo: true, llego: !!foto?.llegaron.includes(id), cayo: !!foto?.cayeron.includes(id), aireAntes: false, modoAntes: PIE });
    g.v.poner(s[0], s[1], s[2], s[3] || 0); Object.assign(g.v, { pose: null, gesto: null, modo: PIE, aire: false, vel: 0, vy: 0, visible: !g.cayo, tumbo: 0, gira: 0 });
    if (id === yo) { j = crearCorredor(s[0], s[1], s[2], s[3] || 0); llegue = g.llego; cai = g.cayo; camEst.yaw = s[3] || 0; }
  }
  hud.ver('pedido', false); pedido = -1; avisoMarea = false; $('marea').style.opacity = 0;
  Object.assign(camEst, { pitch: R.mira?.pitch ?? 0.3, libre: 0, golpe: 0 }); if (j) Object.assign(camEst, { x: j.x, y: j.y, z: j.z });
  hud.poner('hPuesto', ''); $('hPuesto').className = 'hPuesto'; clasificados();
  // se preparan los shaders con la cortina puesta, así no se traba al arrancar
  camara.position.set(0, 6, 14); camara.lookAt(0, 0, -20); camara.updateMatrixWorld();
  W.actualizar(-5, 0.016, camara, null); dibujarCorredores([...gente.values()].map((g) => g.v), 0.016, camara, renderer, calidad);
  try { await renderer.compileAsync(W.escena, camara); } catch { /* sin la extensión: se compilan al dibujar */ }
  if (turno !== armando) return;
  red.mandar({ t: 'listo', ronda: r.n });
  if (t0) largar();
}
function largar() {
  fase = 'carrera'; cortina(null); tFis = Math.max(0, ahoraT());
  sonido.poner(ronda.final || R.tipo === 'aguante' ? 'final' : 'carrera', { vol: 0.75 });
}
function clasificados() {
  const r = ronda; if (!r) return;
  if (R?.cola) { $('hPasan').firstElementChild.textContent = 'Colas'; hud.poner('hCuantos', String(colas.size)); $('hBarra').style.setProperty('--k', `${(colas.size / Math.max(1, r.corren.length)) * 100}%`); return; }
  if (R?.tipo === 'aguante') { const en = [...gente.values()].filter((g) => g.vivo && !g.cayo).length; $('hPasan').firstElementChild.textContent = 'En pie'; hud.poner('hCuantos', String(en)); $('hBarra').style.setProperty('--k', `${(en / Math.max(1, r.corren.length)) * 100}%`); return; }
  $('hPasan').firstElementChild.textContent = r.final ? 'Gana el primero' : 'Clasificados'; hud.poner('hCuantos', `${llegadas}/${r.clasifican}`); $('hBarra').style.setProperty('--k', `${(llegadas / r.clasifican) * 100}%`);
}

// ---------- mensajes ----------
red.en('hola', (m) => {
  yo = m.id; sala = m.sala; hud.ver('corte', false); $('error').textContent = '';
  const f = m.foto;
  if (!f) return verSala();
  if (f.fase === 'podio') return verPodio(f.podio);
  if (!f.ronda) return;
  if (m.volvio && ronda && ronda.n === f.ronda.n && ronda.semilla === f.ronda.semilla && fase !== 'resultados') { // un corte corto: se sigue donde estaba
    llegadas = f.llegaron.length; colas.clear(); for (const id of f.ronda.colas || []) colas.add(id);
    for (const id of f.llegaron) { const g = gente.get(id); if (g) g.llego = true; } for (const id of f.cayeron) { const g = gente.get(id); if (g) { g.cayo = true; g.v.visible = false; } }
    for (const i of f.rotas) M.rotas.add(i); for (const [i, t] of f.caidas) if (!M.caidas.has(i)) M.caidas.set(i, t);
    if (f.t0 && !t0) { t0 = f.t0; largar(); }
    return clasificados();
  }
  empezarRonda(f.ronda, f);
});
red.en('sala', (m) => {
  const antes = sala; sala = m.sala;
  if (sala.fase === 'sala') return verSala();
  for (const g of gente.values()) { const p = jugador(g.id); if (!p && g.id > 0 && antes) g.vivo = false; }
});
red.en('ronda', (m) => empezarRonda(m));
red.en('larga', (m) => { t0 = m.t0; if (j || gente.size) largar(); });
red.en('llega', (m) => {
  const g = gente.get(m.id); llegadas = m.puesto; clasificados();
  if (!g) return; g.llego = true;
  if (m.id === yo) {
    llegue = true; const f = ronda.final;
    hud.centro(f ? '¡Es tuyo!' : '¡Clasificaste!', { chico: f ? '' : `Llegaste ${m.puesto}.º`, clase: f ? 'oro' : 'bien', dura: 2.4 });
    sonido.tocar('clasifica'); sonido.tocar('papelitos'); W.fx.llega(j.x, j.y + 2, j.z, true); festeja = 3; U_fiesta(1);
  } else { hud.aviso(`${nombreCorto(g.nombre)} ${ronda.final ? 'tocó el pochoclo de oro' : 'clasificó'}`, 'bien'); sonido.tocar('llega'); if (camara.position.distanceTo(g.v.g.position) < 45) W.fx.llega(g.v.x, g.v.y + 2, g.v.z, false); }
});
red.en('cae', (m) => {
  const g = gente.get(m.id); if (!g) return;
  g.cayo = true; if (!m.sale && g.v.visible) W.caida(g.v.x, g.v.y, g.v.z, ahoraT()); if (m.id !== yo) g.v.visible = false;
  if (m.sale) { hud.aviso(`${nombreCorto(g.nombre)} se fue`); g.vivo = false; } else if (m.id === yo) { cai = true; g.v.visible = false; hud.centro('¡Te caíste!', { clase: 'mal', dura: 2 }); sonido.tocar('afuera'); } else hud.aviso(`${nombreCorto(g.nombre)} se cayó`, 'mal');
  if (mirando === m.id) mirando = null;
  clasificados();
});
red.en('cola', (m) => {
  colas.delete(m.de); colas.add(m.a);
  if (m.a === yo) { hud.centro('¡Tenés una cola!', { chico: 'Que no te la saquen', clase: 'bien', dura: 1.3 }); sonido.tocar('punto'); } else if (m.de === yo) { hud.centro('¡Te la robaron!', { clase: 'mal', dura: 1.3 }); sonido.tocar('afuera', { vol: 0.55, vel: 1.3 }); camEst.golpe = 0.4; } else { const v = gente.get(m.a)?.v; if (v?.g.visible) sonido.tocar('agarra', { pos: v, max: 25 }); }
  for (const id of [m.de, m.a]) { const v = gente.get(id)?.v; if (!v) continue; v.estira = id === m.a ? 0.8 : -0.8; if (id === m.de && v.g.visible) W.fx.papelitos(v.x, v.y + 1, v.z, 14, { abre: 3, sube: 4, tam: 0.13, colores: ['#ff8a2b', '#e8641b', '#fff3e0'] }); }
});
red.en('puerta', (m) => romperPuerta(m.i));
red.en('agarrado', (m) => { lentoHasta = performance.now() + 280; const g = gente.get(m.por); tiraDe = g ? g.v : null; if (performance.now() - ultimoAgarre > 700) { ultimoAgarre = performance.now(); sonido.tocar('agarra'); } });
red.en('gesto', (m) => gente.get(m.id)?.v.hacerGesto(m.g));
red.en('chat', (m) => { hud.mensajeChat(m, jugador(m.id)?.color); if (m.id !== yo) sonido.tocar('pasar'); });
red.en('finRonda', (m) => {
  cerrada = true; final = m; sonido.apurar(false);
  hud.ver('espectar', false);
  if (!corro) return hud.centro(m.gana ? `Ganó ${nombreCorto(jugador(m.gana)?.nombre || '')}` : '¡Fin de la ronda!', { dura: 3 });
  if (m.gana === yo) { hud.centro('¡Ganaste!', { clase: 'oro', dura: 3 }); sonido.tocar('gana'); festeja = 6; if (j) W.fx.llega(j.x, j.y + 2, j.z, true); } else if (m.pasan.includes(yo)) { if (!llegue) { hud.centro('¡Clasificaste!', { clase: 'bien', dura: 3 }); sonido.tocar('clasifica'); } } else { hud.centro('Quedaste afuera', { chico: m.motivo === 'tiempo' ? 'Se acabó el tiempo' : '', clase: 'mal', dura: 3 }); sonido.tocar('afuera'); }
});
red.en('resultados', () => verResultados());
red.en('podio', (m) => verPodio(m));
red.en('pavos', (m) => { ganados = m; listaPavos(); });
red.en('error', (m) => { if (fase === 'menu') { $('error').textContent = m.error; ocupado(false); } });
red.en('corte', () => hud.ver('corte', true));
red.en('perdido', () => irAlMenu('Se cortó la conexión y no se pudo volver. Probá de nuevo.'));
let U_fiesta = () => {}, festeja = 0;                       // festeja: segundos de fuegos artificiales que quedan

// las posiciones de los demás (obstaculos.js, mandarEstados)
red.en('binario', (buf) => {
  if (!R || !ronda) return;
  const v = new DataView(buf); if (v.getUint8(0) !== 1) return;
  const n = v.getUint8(1), t = v.getInt32(2, true) / 1000; let o = 6;
  for (let k = 0; k < n; k++, o += LARGO + 3) {
    const g = gente.get(v.getUint16(o, true)); if (!g || g.id === yo) continue;
    const e = leer(v, o + 3), h = g.hist; e.t = t - v.getUint8(o + 2) * 0.008;
    if (h.length && e.t <= h[h.length - 1].t) { if (e.t < h[h.length - 1].t - 1) h.length = 0; else continue; }
    h.push(e); if (h.length > 14) h.shift();
  }
  const p = v.getUint8(o++); for (let k = 0; k < p; k++, o += 4) { const i = v.getUint16(o, true); if (!M.caidas.has(i)) pisada(i, v.getUint16(o + 2, true) / 100); }
});
function pisada(i, t) { M.caidas.set(i, t); const c = M.cuerpos[i].p; W.pisada(i); sonido.tocar('crujido', { pos: { x: c[0], y: c[1], z: c[2] }, max: 30, junto: 0.04 }); }
function romperPuerta(i) {
  if (!M?.cuerpos[i]?.puerta) return;
  M.rotas.add(i); const c = M.cuerpos[i], p = { x: c.p[0], y: c.p[1] + 1.8, z: c.p[2] };
  sonido.tocar('puerta', { pos: p, max: 70 }); W.fx.puerta(p.x, p.y, p.z, ['#ff9d5c', '#2ec4ff', '#ffffff']);
}

// ---------- mi corredor ----------
const ent = { x: 0, z: 0, salta: false, zambulle: false, aprieta: false, lento: 1 }, buf = new ArrayBuffer(4 + LARGO), vista = new DataView(buf);
const entrada = crearEntrada({
  canvas, opciones, activa: () => (fase === 'carrera' || fase === 'resultados' || fase === 'podio') && $('opciones').hidden && $('chatEscribir').hidden,
  alGirar(dx, dy) { camEst.yaw -= dx; camEst.pitch = Math.max(-0.35, Math.min(1.25, camEst.pitch + dy)); camEst.libre = 2.2; },
  alGesto(k) { const g = gente.get(yo); if (!g) return; g.v.hacerGesto(k); red.mandar({ t: 'gesto', g: k }); },
  alChat: () => { hud.ver('chatEscribir', true); $('chatEscribir').firstElementChild.focus(); if (document.pointerLockElement) document.exitPointerLock(); },
});
function pasoFisico(t) {
  ent.salta = pideSalto; ent.zambulle = pideZamb; pideSalto = pideZamb = false;
  antesFis = { x: j.x, y: j.y, z: j.z };
  const ahora = performance.now();
  ent.lento = (ahora < lentoHasta ? 0.5 : agarrando ? 0.72 : 1) * (colas.has(yo) ? COLA.LENTO : 1);
  mover(M, j, ent, t, DT);
  // los demás ocupan lugar: se chocan y se pasan la velocidad
  for (const g of gente.values()) if (g.id !== yo && g.v.visible && g.vivo && !g.llego) empujar(j, g.v.x, g.v.y, g.v.z, g.v.vx || 0, g.v.vz || 0, g.v.modo);
  if (ahora < lentoHasta && tiraDe) { const x = tiraDe.x - j.x, z = tiraDe.z - j.z, d = Math.hypot(x, z) || 1; if (d > 0.9) { j.vx += (x / d) * 9 * DT; j.vz += (z / d) * 9 * DT; } }
  eventos(t);
  // hasta dónde llegó, puntos y caídas
  if (R.tipo === 'carrera') {
    tramo = avance(R, j.x, j.y, j.z, tramo)[1];
    const s = R.puntos[punto + 1];
    if (s && j.piso && j.z < s.p[2] && j.z > s.p[2] - 25 && Math.abs(j.y - s.p[1]) < 14) { punto++; sonido.tocar('punto'); hud.aviso('Punto de control', 'bien'); W.fx.punto(j.x, j.y + 1.6, j.z); }
    if (R.marea && !llegue && j.y < mareaEn(R, t)) { if (!tCae) { tCae = t; sonido.tocar('cae'); W.caida(j.x, j.y, j.z, t); } return; }
    const f = fondo(R, tramo);
    if (j.y < f + 3 && !tCae) { tCae = t; sonido.tocar('cae'); }
    if (j.y < f && !llegue) volver();
  } else if (R.cola) { if (j.y < -4 && !tCae) { tCae = t; sonido.tocar('cae'); } if (j.y < R.vacio - 2) { punto = Math.floor(Math.random() * R.puntos.length); volver(); } } else if (j.y < -9 && !tCae && !M.recorrido.pisa) { tCae = t; sonido.tocar('cae'); }
}
function volver() {
  const p = R.puntos[punto], x = p.p[0] + (Math.random() * 2 - 1) * p.a * 0.55;
  reaparecer(j, x, p.p[1] + 1.4, p.p[2] - 0.4, 0); tCae = 0; antesFis = null; tramo = Math.max(0, tramo - 6);
  tramo = tramoDe(p.p[2]);
  const v = gente.get(yo).v; v.tumbo = 0; v.gira = 0; v.estira = 1.4;
  sonido.tocar('vuelve'); W.fx.vuelve(x, p.p[1] + 0.1, p.p[2] - 0.4);
  Object.assign(camEst, { x: j.x, y: j.y, z: j.z, yaw: 0, pitch: R.mira?.pitch ?? 0.3, libre: 0 });
}
const tramoDe = (z) => { let k = 0; for (let i = 0; i < R.ruta.length; i++) if (R.ruta[i][2] >= z - 0.5) k = i; return k; };
function eventos() {
  const v = gente.get(yo).v, l = j.ev;
  for (let k = 0; k < l.length; k++) switch (l[k]) {
    case 'salto': sonido.tocar('salto'); v.estira = 1; W.fx.salto(j.x, j.y, j.z); break;
    case 'zambulle': sonido.tocar('zambulle'); v.estira = 0.5; break;
    case 'piso': { const f = l[k + 1]; sonido.tocar('piso', { vol: 0.4 + f }); v.estira = -0.6 - f; W.fx.aterriza(j.x, j.y, j.z, f); break; }
    case 'golpe': { const f = l[k + 1]; sonido.tocar('golpe', { vol: 0.6 + f * 0.5 }); W.fx.golpe(j.x, j.y + 1, j.z, f, j.giraX, j.giraZ); v.gx = j.giraX; v.gz = j.giraZ; v.tumbo = 0; camEst.golpe = 0.5 + f * 0.5; break; }
    case 'rebote': sonido.tocar('rebote'); W.golpear(l[k + 1]); W.fx.rebote(j.x, j.y + 0.9, j.z, j.vx, j.vz); v.estira = -1; camEst.golpe = 0.25; break;
    case 'trepa': sonido.tocar('agarra', { vol: 0.8 }); W.fx.trepa(j.x - Math.sin(j.rumbo) * 0.45, j.y + 1.5, j.z - Math.cos(j.rumbo) * 0.45); break;
    case 'resbala': sonido.tocar('zambulle', { vol: 0.5, vel: 0.7 }); break;
    case 'choca': { const f = l[k + 1]; sonido.tocar('tope', { vol: 0.35 + f * 0.7 }); W.fx.choca(j.x - Math.sin(j.rumbo) * 0.5, j.y + 1.1, j.z - Math.cos(j.rumbo) * 0.5, f); v.estira = -0.4 * f; camEst.golpe = Math.max(camEst.golpe, f * 0.35); break; }
    case 'trampolin': sonido.tocar('trampolin'); W.golpear(l[k + 1]); W.fx.trampolin(j.x, j.y, j.z); v.estira = 1.6; break;
    case 'aplasta': sonido.tocar('aplasta'); W.fx.aplasta(j.x, j.y, j.z); camEst.golpe = 0.8; break;
    case 'puerta': romperPuerta(l[k + 1]); red.mandar({ t: 'puerta', i: l[k + 1] }); break;
    case 'pisa': if (R.pisa && !cerrada) { const i = l[k + 1]; pisada(i, tFis + R.pisa); red.mandar({ t: 'pisa', i }); } break;
    default:
  }
}
let pideSalto = false, pideZamb = false, agarrando = false;
function miTurno(t, dt) {
  const g = gente.get(yo); if (!g || !j) return;
  const v = g.v, c = Math.cos(camEst.yaw), s = Math.sin(camEst.yaw);
  if (corro && !cai && t > 0) {
    if (llegue || cerrada) {
      // ya llegó: sigue unos pasos y festeja
      const sigue = llegue && !cerrada && R.meta && !R.corona && j.z > R.meta.p[2] - 4.5 && j.piso; ent.x = 0; ent.z = sigue ? -0.55 : 0; ent.aprieta = false; pideSalto = pideZamb = false; agarrando = false;
      if (llegue && j.piso && Math.hypot(j.vx, j.vz) < 0.5) v.pose = 'Victoria';
    } else {
      ent.x = entrada.x * c - entrada.z * s; ent.z = -entrada.x * s - entrada.z * c; ent.aprieta = entrada.aprieta;
      if (entrada.salta()) pideSalto = true; if (entrada.zambulle()) pideZamb = true;
      agarrando = false; if (entrada.agarra) agarrar();
    }
    if (t - tFis > 0.3) tFis = t - DT * 2;                // la pestaña estuvo tapada: no se recupera de golpe
    while (tFis + DT <= t) { tFis += DT; pasoFisico(tFis); if (!j) return; }
    const k = Math.max(0, Math.min(1, (t - tFis) / DT)), a = antesFis || j, lejos = Math.abs(a.x - j.x) + Math.abs(a.y - j.y) + Math.abs(a.z - j.z) > 3;
    v.poner(lejos ? j.x : a.x + (j.x - a.x) * k, lejos ? j.y : a.y + (j.y - a.y) * k, lejos ? j.z : a.z + (j.z - a.z) * k, j.rumbo);
    v.modo = j.modo; v.aire = !j.piso && j.tAire > 0.05; v.vy = j.vy; v.vel = Math.hypot(j.vx - (j.piso ? j.svx : j.cx), j.vz - (j.piso ? j.svz : j.cz));
    if (v.vel > 0.6) v.pose = null;
    if (j.piso && v.vel > 3 && performance.now() - ultimoPaso > 1900 / v.vel) { ultimoPaso = performance.now(); sonido.tocar('paso'); }
    const ahora = performance.now();
    if (ahora - ultimoEnvio >= ENVIOS) { ultimoEnvio = ahora; vista.setUint32(0, Math.max(0, Math.round(tFis * 1000)), true); escribir(vista, 4, estadoDe(M, j, (llegue ? FESTEJA : 0) | (agarrando ? AGARRA : 0))); red.mandar(buf); }
  } else if (corro && !cai) { entrada.salta(); entrada.zambulle(); }
}
function agarrar() {
  let mejor = null, d0 = R.cola ? COLA.LEJOS : 1.9; const fx = -Math.sin(j.rumbo), fz = -Math.cos(j.rumbo);
  for (const g of gente.values()) { if (g.id === yo || !g.v.visible || g.llego || !g.vivo || (R.cola && !colas.has(g.id))) continue; const x = g.v.x - j.x, z = g.v.z - j.z, d = Math.hypot(x, z); if (d < d0 && Math.abs(g.v.y - j.y) < 1.5 && x * fx + z * fz > d * 0.25) { mejor = g; d0 = d; } }
  if (!mejor || j.modo !== PIE || (R.cola && colas.has(yo))) return;       // el que tiene cola no agarra: escapa
  agarrando = !R.cola;
  const ahora = performance.now(); if (ahora - (agarrar.t || 0) > 190) { if (ahora - (agarrar.t || 0) > 900) sonido.tocar('agarra'); agarrar.t = ahora; red.mandar({ t: 'agarra', id: mejor.id }); }
}

// ---------- los demás ----------
const _w = [0, 0, 0];
function dondeEsta(e, t) { const c = e.sobre > 0 ? M.cuerpos[e.sobre] : null; if (c && !c.fijo) { ponerCuerpo(M, e.sobre, t); return aMundo(c, e.x, e.y, e.z); } _w[0] = e.x; _w[1] = e.y; _w[2] = e.z; return [..._w]; }
function losDemas(t, dt) {
  const tr = t - ATRASO;
  for (const g of gente.values()) {
    if (g.id === yo || !g.hist.length || g.cayo) continue;
    const h = g.hist, v = g.v; let k = h.length - 1; while (k > 0 && h[k].t > tr) k--;
    const a = h[k], b = h[Math.min(h.length - 1, k + 1)], f = b === a ? 0 : Math.max(0, Math.min(1, (tr - a.t) / (b.t - a.t)));
    const A = dondeEsta(a, t), B = b === a ? A : dondeEsta(b, t), salto = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) > 5;
    const x = salto ? B[0] : A[0] + (B[0] - A[0]) * f, y = salto ? B[1] : A[1] + (B[1] - A[1]) * f, z = salto ? B[2] : A[2] + (B[2] - A[2]) * f;
    const dr = Math.atan2(Math.sin(b.rumbo - a.rumbo), Math.cos(b.rumbo - a.rumbo));
    const e = f > 0.5 ? b : a, vy = b === a ? 0 : (B[1] - A[1]) / Math.max(0.03, b.t - a.t);
    const modo = e.marcas & 7, aire = !!(e.marcas & AIRE), pos = { x, y, z }, cerca = v.g.visible;
    if (salto) { if (cerca) W.fx.vuelve(x, y, z); v.tumbo = 0; v.gira = 0; }
    if (modo === GOLPEADO && g.modoAntes !== GOLPEADO) { const l = Math.hypot(x - v.x, z - v.z) || 1; v.gx = (x - v.x) / l; v.gz = (z - v.z) / l; v.tumbo = 0; if (cerca) { sonido.tocar('golpe', { pos, vol: 0.8 }); W.fx.golpe(x, y + 1, z, 0.5, v.gx, v.gz); } }
    if (cerca && modo === ZAMBULLIDA && g.modoAntes !== ZAMBULLIDA) sonido.tocar('zambulle', { pos, vol: 0.6, max: 25 });
    if (cerca && modo === APLASTADO && g.modoAntes !== APLASTADO) { sonido.tocar('aplasta', { pos, max: 45 }); W.fx.aplasta(x, y, z); }
    if (cerca && aire && !g.aireAntes && vy > 3) { sonido.tocar('salto', { pos, vol: 0.45, max: 18 }); v.estira = 1; if (v.d < 30) W.fx.salto(x, y, z); } if (!aire && g.aireAntes) { v.estira = -0.8; if (cerca && v.d < 30) W.fx.aterriza(x, y, z, Math.min(0.5, -(v.vy || 0) / 22)); }
    g.modoAntes = modo; g.aireAntes = aire;
    if (b !== a && !salto) { v.vx = (B[0] - A[0]) / Math.max(0.03, b.t - a.t); v.vz = (B[2] - A[2]) / Math.max(0.03, b.t - a.t); } else v.vx = v.vz = 0;
    v.poner(x, y, z, a.rumbo + dr * f); v.modo = modo; v.aire = aire; v.vy += (vy - v.vy) * Math.min(1, dt * 14); v.vel = a.vel + (b.vel - a.vel) * f;
    v.pose = g.llego && !aire && v.vel < 0.6 ? 'Victoria' : null; v.visible = true;
  }
}

// ---------- cámara ----------
const _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
function camaraVuelo(k) {
  // recorre toda la pista, de la largada a la meta, y vuelve con el corredor
  if (R.tipo === 'aguante') { const a = 0.6 + k * 3.2, r = 34 - 9 * k; camara.position.set(Math.sin(a) * r, 17 - 6 * k, Math.cos(a) * r); camara.lookAt(0, R.pisa ? -4 : 0, 0); return; }
  const s = suave(k) * (R.largo - 14), en = (m, v) => { m = Math.max(0, Math.min(R.largo, m)); let i = 1; while (i < R.hasta.length - 1 && R.hasta[i] < m) i++; const a = R.ruta[i - 1], b = R.ruta[i], f = (m - R.hasta[i - 1]) / Math.max(0.01, R.hasta[i] - R.hasta[i - 1]); return v.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); };
  // promedio de varios puntos: la línea de la ruta tiene quiebres y la cámara no
  _a.set(0, 0, 0); _b.set(0, 0, 0); for (let q = 0; q < 6; q++) { _a.add(en(s - 14 + q * 5, _d)); _b.add(en(s + 14 + q * 5, _d)); } _a.multiplyScalar(1 / 6); _b.multiplyScalar(1 / 6);
  camara.position.set(_a.x + Math.sin(k * 5) * 9, _a.y + 12, _a.z + 8); camara.lookAt(_b.x, _b.y + 1.5, _b.z);
}
function camaraDe(v, dt, { piso = true } = {}) {
  const e = camEst;
  if (e.libre > 0) e.libre -= dt; else if (v.vel > 2 && fase === 'carrera') {
    // sin tocar el mouse, la cámara se acomoda sola: en las carreras mira para adelante; en los aguantes, detrás del corredor
    const fija = R.tipo === 'carrera' || !!R.mira, q = fija ? 0 : v.rumbo, d = Math.atan2(Math.sin(q - e.yaw), Math.cos(q - e.yaw));
    e.yaw += d * Math.min(1, dt * (fija ? 1.6 : Math.abs(d) > 2.4 ? 0 : 0.9)); e.pitch += ((R.mira?.pitch ?? 0.3) - e.pitch) * Math.min(1, dt * 0.8);
  }
  const f = 1 - Math.exp(-dt * 22), fy = 1 - Math.exp(-dt * (v.aire && v.y > e.y - 1.5 ? 5 : 11));
  e.x += (v.x - e.x) * f; e.z += (v.z - e.z) * f; e.y += (v.y - e.y) * fy;
  const cp = Math.cos(e.pitch), dx = Math.sin(e.yaw) * cp, dy = Math.sin(e.pitch), dz = Math.cos(e.yaw) * cp, y0 = e.y + 1.75, t = Math.max(-5, ahoraT());
  // si hay una pared en el medio, la cámara se acerca enseguida y se aleja de a poco
  let d = 7.4; for (let k = 1; k <= 9; k++) { const q = (k / 9) * 7.4; if (choca(M, e.x + dx * q, y0 + dy * q, e.z + dz * q, 0.32, t)) { d = Math.max(1.4, q - 0.9); break; } }
  e.dist += (d - e.dist) * (d < e.dist ? Math.min(1, dt * 18) : Math.min(1, dt * 3.5));
  e.golpe = Math.max(0, e.golpe - dt * 2.6); const g = e.golpe * e.golpe * 0.35, r = performance.now() / 1000;
  // más rápido, más campo de visión: se siente la velocidad al resbalar, volar o zambullirse
  const rapido = Math.max(0, Math.min(1, ((v === gente.get(yo)?.v && j ? Math.hypot(j.vx, j.vz) : v.vel) - 7.8) / 8)); e.fov += (rapido * 13 + e.golpe * 4 - e.fov) * Math.min(1, dt * 6);
  const fov = (camara.aspect < 1 ? 78 : 62) + e.fov; if (Math.abs(camara.fov - fov) > 0.05) { camara.fov = fov; camara.updateProjectionMatrix(); }
  camara.position.set(e.x + dx * e.dist + Math.sin(r * 61) * g, y0 + dy * e.dist + Math.sin(r * 73) * g, e.z + dz * e.dist); camara.lookAt(e.x - dx * 2.5, y0 + 0.35 - dy * 1.2, e.z - dz * 2.5);
}
const vivosParaVer = () => [...gente.values()].filter((g) => g.id !== yo && g.vivo && !g.cayo && !g.llego && g.hist.length);
function elegirMirado(paso = 0) {
  const l = vivosParaVer(); if (!l.length) { mirando = null; return null; }
  let i = l.findIndex((g) => g.id === mirando);
  if (i < 0) i = R.tipo === 'carrera' ? l.reduce((m, g, k) => (g.v.z < l[m].v.z ? k : m), 0) : 0; else i = (i + paso + l.length) % l.length;
  if (mirando !== l[i].id) { mirando = l[i].id; Object.assign(camEst, { x: l[i].v.x, y: l[i].v.y, z: l[i].v.z }); }
  return l[i];
}
$('espAntes').onclick = () => elegirMirado(-1); $('espDespues').onclick = () => elegirMirado(1); $('espSalir').onclick = () => salir();

// ---------- resultados: los que no pasan caen por la trampa ----------
function escenario(tema, cuerpos, deco = []) { return { id: 'escenario', semilla: 1, nombre: '', tipo: 'aguante', tema, cuerpos, zonas: [], ruta: [[0, 0, 0, 5]], hasta: [0], largo: 0, puntos: [], salidas: [], deco, caidas: [], pisa: 0, vacio: -40, filas: [], centro: [0, 0, 0, 20] }; }
function verResultados() {
  if (!final || !ronda) return;
  const tema = R.tema, f = final, l = [...f.pasan, ...f.quedan].map((id) => gente.get(id)).filter(Boolean);
  fase = 'resultados'; tFase = performance.now(); mirando = null;
  pantalla('resultados'); $('rTitulo').textContent = corro ? (f.pasan.includes(yo) ? '¡Seguís en carrera!' : 'Quedaste afuera') : 'Clasificados';
  $('rTexto').textContent = `Quedan ${f.pasan.length}. ${!f.quedan.length ? 'Esta vez no se va nadie.' : f.quedan.length === 1 ? 'Se va 1 corredor.' : `Se van ${f.quedan.length} corredores.`}`;
  // mezclados en la grilla, así hay suspenso; el orden es el mismo para todos
  const m = l.map((g) => [((g.id * 7919) % 104729) / 104729, g]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), C = m.length > 16 ? 8 : m.length > 8 ? 6 : Math.min(5, m.length), filas = Math.ceil(m.length / C);
  const cuerpos = [{ p: [0, 0, 0], partes: [] }];
  m.forEach((g, i) => { const fi = Math.floor(i / C), en = fi === filas - 1 ? m.length - fi * C : C, x = ((i % C) - (en - 1) / 2) * 2.5, z = -fi * 2.6; cuerpos.push({ p: [x, fi * 1.25, z], cae: true, partes: [{ f: 'caja', p: [0, -0.3, 0], d: [2.2, 0.6, 2.2], c: i % 2 ? 'acento' : 'acento2', pat: 'marco', c2: 'blanco', b: 0.14 }] }); g.lugar = [x, fi * 1.25, z]; g.pasa = f.pasan.includes(g.id); g.trampa = i + 1; });
  R = escenario(tema, cuerpos); M = crearMundo(R); plazaLista = false; W.nuevaRonda(); W.armar(R, M);
  m.forEach((g, i) => { g.cayo = false; g.sono = false; if (!g.pasa) M.caidas.set(g.trampa, 2.9 + (i % 5) * 0.13); g.v.visible = true; g.v.poner(...g.lugar, Math.PI); Object.assign(g.v, { modo: PIE, aire: false, vel: 0, vy: 0, tumbo: 0, gira: 0, pose: 'Posa' + (1 + (g.id % 3)), gesto: null }); });
  sonido.poner('menu', { vol: 0.5 });
}
function cuadroResultados(t) {
  const n = R.cuerpos.length - 1, filas = Math.ceil(n / (n > 16 ? 8 : n > 8 ? 6 : 5));
  for (const g of gente.values()) {
    if (!g.trampa || !g.lugar) continue; const h = M.caidas.get(g.trampa), d = t - h;
    if (!g.pasa && d > 0) { if (!g.sono) { g.sono = true; sonido.tocar('cae', { vol: 0.8, junto: 0.1 }); W.fx.polvo(g.lugar[0], g.lugar[1], g.lugar[2], 0.6); } g.v.aire = true; g.v.pose = null; g.v.vy = -14 * d; g.v.y = g.lugar[1] - 14 * d * d; if (d > 1.7) g.v.visible = false; } else if (g.pasa && t > 3.7) g.v.pose = 'Victoria'; else if (!g.pasa && d > -1.1) { g.v.pose = null; }
  }
  if (t > 3.6 && !tFase.fiesta && final?.pasan.length) { if (!cuadroResultados.hizo || cuadroResultados.hizo !== tFase) { cuadroResultados.hizo = tFase; sonido.tocar('papelitos'); for (const g of gente.values()) if (g.pasa) W.fx.papelitos(g.v.x, g.v.y + 2.4, g.v.z, 12); if (final.pasan.includes(yo)) { sonido.tocar('gente'); festeja = 3; } } }
  const k = suave(t / 5), an = camara.aspect < 1.2 ? 1.6 : 1;
  camara.position.set(Math.sin(0.3 - k * 0.55) * 9 * an, 3 + filas * 0.55, (8.6 + filas * 0.7) * an); camara.lookAt(0, 1.2 + filas * 0.45, -filas * 1.1);
}

// ---------- podio ----------
function verPodio(m) {
  armando++;
  const tema = ['valle', 'playa', 'feria', 'canon'][(m.gana || 0) % 4]; orden = m.orden; fase = 'podio'; tFase = performance.now();
  vaciarGente(); pantalla('podio'); cortina(null); sonido.apurar(false);
  const cuerpos = [{ p: [0, 0, 0], partes: [{ f: 'cilindro', p: [0, -0.62, 0], d: [13, 1.2], c: 'piso', pat: 'ruleta', c2: 'piso2', b: 0.25 }] }];
  R = escenario(tema, cuerpos, [{ m: 'podio', p: [0, 0, 0], r: 0, s: 1 }, { m: 'canon', p: [-6.6, 0, 2.6], r: -0.7 + Math.PI, s: 1.1 }, { m: 'canon', p: [6.6, 0, 2.6], r: 0.7 + Math.PI, s: 1.1 }, { m: 'tribuna', p: [0, 0.1, -9.5], r: 0, s: 0.95 }]);
  M = crearMundo(R); plazaLista = false; W.nuevaRonda(); W.armar(R, M);
  const lugares = [[0, 3.12, 0], [-3.35, 1.9, 0], [3.35, 1.5, 0]];
  orden.slice(0, 11).forEach((id, i) => {
    const p = jugador(id); if (!p) return; const g = entraGente(p), k = i - 3, l = lugares[i] || [(k - 3.5) * 2.3, 0, 5.2 + Math.abs(k - 3.5) * -0.5];
    if (i < 3) { const y = alturaPodio(l[0]); if (y > 0) l[1] = y; }
    g.v.poner(l[0], l[1], l[2], Math.PI); g.v.visible = true; g.hist = []; g.cayo = false; if (i === 0) g.v.hacerGesto(3 + (id % 4)); else g.v.pose = i < 3 ? 'Victoria' : 'Posa' + (1 + (i % 3)); if (i > 2) g.v.gesto = GESTOS[2];
  });
  const gana = jugador(m.gana ?? orden[0]); $('pGana').textContent = gana ? nombreCorto(gana.nombre) : 'Nadie';
  const mio = orden.indexOf(yo); $('pPuesto').textContent = mio === 0 ? '¡Ganaste la partida!' : mio > 0 ? `Saliste ${mio + 1}.º de ${orden.length}` : 'Terminó la partida';
  $('pSigue').textContent = sala?.abierta ? 'Enseguida empieza otra partida.' : 'Enseguida volvés a la sala.'; listaPavos();
  sonido.poner('menu', { vol: 0.9 }); sonido.tocar('gana'); sonido.tocar('gente', { vol: 0.9 }); sonido.tocar('papelitos'); verPodio.tiro = 0;
}
// altura de cada escalón, leída del modelo
function alturaPodio(x) { const p = W.modelos.podio.attributes.position; let y = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < 1 && Math.abs(p.getZ(i)) < 1.3) y = Math.max(y, p.getY(i)); return y; }
function listaPavos() {
  const l = $('pPavos'); l.textContent = '';
  const li = (a, b, c) => { const e = document.createElement('li'), s = document.createElement('span'), n = document.createElement('b'); s.textContent = a; n.textContent = b; if (c) e.className = c; e.append(s, n); l.append(e); };
  if (ganados) { for (const [tx, n] of ganados.detalle || []) li(tx, `${n > 0 ? '+' : ''}${n}`); li('Pavos', `+${ganados.ganados}`, 'total'); if (ganados.tope) li('Llegaste al tope de pavos de hoy', ''); } else if (!sesion.cuenta && corroAlguna()) li('Entrá con tu cuenta para ganar pavos', '');
}
const corroAlguna = () => orden.includes(yo);
function cuadroPodio(t) {
  if (t > (verPodio.tiro || 0)) { verPodio.tiro = t + 1.5; for (const s of [-1, 1]) W.fx.papelitos(s * 6.4, 2, 2, 45, { abre: 4, sube: 13 }); if (t > 1) sonido.tocar('papelitos', { vol: 0.4 }); }
  const a = Math.sin(t * 0.22) * 0.28, d = (camara.aspect < 1.2 ? 21 : 13.6) - 1.5 * suave(t / 4); camara.position.set(Math.sin(a) * d, 4.3, Math.cos(a) * d); camara.lookAt(0, 3, 0);
}

// ---------- cada cuadro ----------
let ultimo = performance.now(), fpsN = 0, fpsT = 0;
const manchas = [], etiquetas = [];
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  paso(Math.min(0.1, (ahora - ultimo) / 1000), ahora); const real = (ahora - ultimo) / 1000; ultimo = ahora;
  if (fase !== 'menu') calidad.medir(real);
  if (opciones.fps) { fpsN++; fpsT += real; if (fpsT > 0.5) { $('fps').textContent = `${Math.round(fpsN / fpsT)} FPS · ${calidad.nivel.nombre} · ${renderer.info.render.calls} dibujos · ${Math.round(red.ping)} ms`; fpsN = fpsT = 0; } }
}
function paso(dt, ahora = performance.now()) {
  entrada.leer(dt);
  entrada.mostrarTactil(fase === 'carrera' && corro && !llegue && !cai && !cerrada);
  let t = ahoraT(), propio = null, tMundo = t;
  if (fase === 'menu' || fase === 'sala') {
    const s = ahora / 1000; tMundo = s; const m = fase === 'menu', an = camara.aspect < 1.2 ? 1.7 : 1;
    camara.position.set(Math.sin(s * 0.12) * 0.5 + (m ? 0 : 0), m ? 1.6 : 2.3, PLAZA + (m ? 4.3 : 6.8) * an); camara.lookAt(0, m ? 1.25 : 1.3, PLAZA);
  } else if (fase === 'vuelo') { tMundo = -6; camara.position.set(0, 6, 14); camara.lookAt(0, 1, -20); } else if (fase === 'carrera') {
    const largada = -TIEMPOS.LARGADA / 1000, vuelo = largada - TIEMPOS.VUELO / 1000;
    const aguante = R.tipo === 'aguante'; tMundo = aguante ? Math.max(0, t) : t;
    miTurno(t, dt); if (t > 0) losDemas(t, dt);
    const g = gente.get(yo);
    if (t < largada) camaraVuelo((t - vuelo) / (largada - vuelo));
    else if (g && corro && !cai && (!llegue || t - (camEst.llego ||= t) < 3.2 || !vivosParaVer().length)) { propio = g.v; camaraDe(g.v, dt); } else { const q = elegirMirado(); if (q) camaraDe(q.v, dt); else if (g) camaraDe(g.v, dt); }
    if (!llegue) camEst.llego = 0;
    hudCarrera(t, dt);
  } else if (fase === 'resultados') { tMundo = (ahora - tFase) / 1000; cuadroResultados(tMundo); } else if (fase === 'podio') { tMundo = (ahora - tFase) / 1000; cuadroPodio(tMundo); }
  camara.updateMatrixWorld();
  const foco = propio || (mirando && gente.get(mirando)?.v) || null;
  const l = [...gente.values()].map((g) => g.v);
  if (fase === 'podio') W.fx.fiesta(dt, 26, 5); else if (festeja > 0) { festeja -= dt; W.fx.fiesta(dt); }
  if (fase === 'carrera' && t > 0) for (const v of l) if (v.g.visible && !(v.d > 30)) W.fx.corredor(v, dt, { piso: !v.aire, corre: v.vel > 4, resbala: v.vel > 3 && !v.aire && (v.modo === ZAMBULLIDA || (v === propio && !!j?.resbala)), mareado: v.modo === GOLPEADO, propio: v === propio });
  W.actualizar(tMundo, dt, camara, foco || FOCO0);
  dibujarCorredores(l, dt, camara, renderer, calidad, propio);
  if (fase !== 'menu' && fase !== 'sala') ponerColas(R?.cola && fase === 'carrera' ? l.filter((v) => colas.has(v.id)) : [], Math.max(0, t));
  // sombra redonda debajo de cada uno (con sombras de verdad queda para marcar dónde va a caer)
  manchas.length = 0; etiquetas.length = 0;
  for (const v of l) {
    if (!v.g.visible || v.d > 48) continue;
    const y = fase === 'podio' && v.y > 0 ? v.y : pisoDebajo(M, v.x, v.y + 0.35, v.z, tMundo, 13); if (y > -900) manchas.push([v.x, y, v.z, (calidad.nivel.sombra ? 0.4 : 0.62) * Math.max(0.35, 1 - (v.y - y) / 11)]);
  }
  W.ponerManchas(manchas);
  if (fase === 'sala' || fase === 'podio' || fase === 'resultados' || (fase === 'carrera' && t > -3.2)) {
    const lejos = fase === 'carrera' ? 24 : 40;
    for (const v of l) if (v.g.visible && v !== propio && v.d < lejos && v.nombre) etiquetas.push({ id: v.id, nombre: nombreCorto(v.nombre), x: v.x, y: v.y, z: v.z, yo: v.id === yo, grande: fase !== 'carrera', d: v.d, alto: 2.25, cola: fase === 'carrera' && colas.has(v.id) });
    etiquetas.sort((a, b) => a.d - b.d); if (fase === 'carrera') etiquetas.length = Math.min(etiquetas.length, 9);
  }
  hud.nombres(etiquetas, camara, ancho, alto);
  renderer.render(W.escena, camara);
}
const FOCO0 = { x: 0, y: 0, z: 0 };
function hudCarrera(t) {
  if (t > -3.05 && t < 1.5) { const c = t < 0 ? Math.ceil(-t) : 0; if (c !== cuenta && c <= 3) { cuenta = c; if (c) { hud.centro(String(c), { dura: 0.9 }); sonido.tocar('cuenta'); } else { hud.centro('¡Ya!', { clase: 'oro', dura: 0.8 }); sonido.tocar('ya'); } } }
  const queda = R.dura - Math.max(0, t); hud.poner('hReloj', hud.reloj(queda)); $('hReloj').classList.toggle('poco', queda < 15 && !cerrada); if (!cerrada) sonido.apurar(queda < 25 || (R.tipo === 'carrera' && !ronda.final && ronda.clasifican - llegadas <= 2 && ronda.clasifican > 3));
  // El Memotest: qué hay que buscar y cuánto falta
  if (R.memo && t > -1) {
    const m = memoEn(R, Math.max(0, t)), clave = m ? `${m.turno.i}${m.etapa}${cai || cerrada}` : '';
    if (clave !== pedido) {
      pedido = clave; const e = $('pedido'); hud.ver('pedido', !!m && !cerrada && !cai && m.etapa !== 'cae');
      if (m) { const busca = m.etapa === 'busca'; e.classList.toggle('busca', busca); e.firstElementChild.replaceChildren(...(busca ? [dibujo(m.turno.pide)] : [])); $('pedidoTxt').textContent = busca ? `¡${DIBUJOS[m.turno.pide][0].toUpperCase()}${DIBUJOS[m.turno.pide].slice(1)}!` : m.etapa === 'mira' ? 'Memorizá los dibujos' : 'Se taparon…'; if (!cai && !cerrada) sonido.tocar(busca ? 'ya' : m.etapa === 'cae' ? 'prensa' : 'punto', { vol: busca ? 0.7 : 0.6 }); }
    }
    if (m && !$('pedido').hidden) { $('pedidoBarra').style.transform = `scaleX(${Math.max(0, m.falta / (m.etapa === 'busca' ? m.turno.cae - m.turno.pregunta : m.etapa === 'mira' ? m.turno.tapa - m.turno.desde : 1.3)).toFixed(3)})`; }
  }
  // La Marea Dulce: avisa cuando empieza a subir y se tiñen los bordes cuando está cerca
  if (R.marea) {
    if (!avisoMarea && t > R.marea.desde) { avisoMarea = true; hud.centro('¡Sube el caramelo!', { clase: 'mal', dura: 1.6 }); sonido.tocar('afuera', { vol: 0.5 }); }
    const cerca = corro && !llegue && !cai && j && t > 0 ? Math.max(0, Math.min(1, 1 - (j.y - mareaEn(R, t) - 1) / 6)) : 0, op = cerca.toFixed(1); if ($('marea').style.opacity !== op) $('marea').style.opacity = op;
  }
  if (R.cola) {
    const e = $('hPuesto'), mia = colas.has(yo), tx = corro && !cerrada && t > -3 ? (mia ? 'Tenés cola: ¡escapá!' : '¡Robá una cola!') : '';
    if (e.textContent !== tx) { e.textContent = tx; e.className = `hPuesto cola${mia ? ' pasa' : ''}`; }
  } else
  // en qué puesto va
  if (corro && !llegue && !cai && !cerrada && R.tipo === 'carrera' && t > 0) {
    const mio = avance(R, j.x, j.y, j.z, tramo)[0]; let p = 1;
    for (const g of gente.values()) { if (g.id === yo || !g.vivo) continue; if (g.llego) { p++; continue; } g.tr = avance(R, g.v.x, g.v.y, g.v.z, g.tr || 0); const m = g.tr[0]; g.tr = g.tr[1]; if (m > mio) p++; }
    const tx = `${p}.º`; if (hudCarrera.p !== tx || !$('hPuesto').textContent) { hudCarrera.p = tx; $('hPuesto').textContent = tx; } $('hPuesto').classList.toggle('pasa', p <= ronda.clasifican);
  } else if ($('hPuesto').textContent) $('hPuesto').textContent = '';
  const mira = mirando && (!corro || cai || (llegue && t - camEst.llego > 3.2)) && !cerrada; hud.ver('espectar', !!mira); hud.ver('gestos', !entrada.tactil && t < 0 && t > -3.2 && corro); if (mira) hud.poner('espNombre', nombreCorto(gente.get(mirando)?.nombre || ''));
}

// ---------- botones ----------
const ocupado = (si) => { for (const id of ['jugar', 'crear']) $(id).disabled = si; $('unirse').lastElementChild.disabled = si; };
async function entrar(msg) {
  const nombre = $('nombre').value.trim(); try { localStorage.setItem('br-name', nombre); } catch { /* sin almacenamiento */ }
  $('error').textContent = ''; ocupado(true);
  try { await red.entrar({ ...msg, nombre }); } catch (e) { $('error').textContent = e.message; }
  setTimeout(() => ocupado(false), 700);
}
function salir() { red.salir(); hud.ver('opciones', false); history.replaceState(null, '', location.pathname); irAlMenu(); }
$('jugar').onclick = () => entrar({ t: 'rapida' }); $('crear').onclick = () => entrar({ t: 'crear' });
$('unirse').onsubmit = (e) => { e.preventDefault(); const c = $('codigo').value.trim().toUpperCase(); if (c.length < 4) { $('error').textContent = 'Escribí el código de la sala.'; $('codigo').focus(); return; } entrar({ t: 'unirse', codigo: c }); };
$('salir').onclick = salir; $('opSalir').onclick = salir; $('empezar').onclick = () => red.mandar({ t: 'empezar' });
$('copiar').onclick = async () => { const u = `${location.origin}/juegos/${ID}/?sala=${sala.codigo}`; try { await navigator.clipboard.writeText(u); $('copiar').textContent = '¡Copiado!'; } catch { prompt('Copiá el enlace:', u); } setTimeout(() => { $('copiar').textContent = 'Copiar enlace'; }, 1600); };
const elegir = () => red.mandar({ t: 'opciones', total: Number($('optTotal').value), dif: $('optDif').value }); $('optTotal').onchange = $('optDif').onchange = elegir;
for (const f of document.querySelectorAll('.formChat')) f.onsubmit = (e) => { e.preventDefault(); const i = f.firstElementChild, tx = i.value.trim(); i.value = ''; if (tx) red.mandar({ t: 'chat', texto: tx }); if (f.id === 'chatEscribir') { hud.ver('chatEscribir', false); i.blur(); } };
$('chatEscribir').firstElementChild.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); hud.ver('chatEscribir', false); } };
for (const b of document.querySelectorAll('[data-abre=opciones]')) b.onclick = () => { hud.ver('opciones', true); if (document.pointerLockElement) document.exitPointerLock(); $('opCerrar').focus(); };
$('opCerrar').onclick = () => hud.ver('opciones', false); $('opciones').onpointerdown = (e) => { if (e.target.id === 'opciones') hud.ver('opciones', false); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('opciones').hidden) hud.ver('opciones', false); });
document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && e.target.closest?.('.boton, .volver, .redondo')) sonido.tocar('pasar'); }); document.addEventListener('click', (e) => { if (e.target.closest?.('button, .volver')) sonido.tocar('boton'); });
$('optTotal').append(...TOTALES.map((n) => new Option(n ? `Hasta ${n}` : 'Sin bots', n))); $('optDif').append(...Object.entries(DIFICULTAD).map(([k, v]) => new Option(v, k)));
$('optCalidad').append(new Option('Automática', 'auto'), ...Object.entries(NIVELES).map(([k, v]) => new Option(v.nombre, k)));
for (const i of document.querySelectorAll('[data-op]')) {
  const k = i.dataset.op, tilde = i.type === 'checkbox'; if (tilde) i.checked = opciones[k]; else i.value = opciones[k];
  i.oninput = () => { opciones[k] = tilde ? i.checked : i.type === 'range' ? Number(i.value) : i.value; guardar(); if (k === 'calidad') calidad.fijar(opciones.calidad); sonido.volumen(); hud.ver('fps', opciones.fps); };
}
hud.ver('fps', opciones.fps);
const tecla = ([k, tx]) => { const d = document.createElement('span'), b = document.createElement('kbd'); b.textContent = k; d.append(b, tx); return d; };
$('ayudaTeclas').append(...AYUDA.slice(0, 4).map(tecla)); $('teclas').append(...AYUDA.map(tecla));
$('gestos').append(...GESTOS.map(([n], i) => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = i + 1; s.append(b, n); return s; }));
setInterval(() => {
  if (fase !== 'sala' || !sala) return;
  const falta = sala.arranca ? Math.ceil((sala.arranca - red.ahora()) / 1000) : 0, n = sala.jugadores.length;
  $('salaEstado').textContent = sala.abierta && falta > 0 ? `Empieza en ${falta} s. ${n === 1 ? 'Los lugares que falten los completan bots.' : `Ya son ${n}.`}` : sala.anfitrion === yo ? (n === 1 ? 'Mandale el enlace a tus amigos o empezá contra bots.' : `Son ${n}. Empezá cuando quieras.`) : 'Esperando que el anfitrión empiece.';
}, 250);
try { $('nombre').value = localStorage.getItem('br-name') || ''; } catch { /* sin almacenamiento */ }

// ---------- arranque ----------
const adornos = await cargarTodo((k) => { $('cargaBarra').style.width = `${Math.round(k * 100)}%`; });
prepararPersonajes(renderer);
const { U } = await import('./materiales.js'); U_fiesta = (v) => { U.uFiesta.value = v; };
try { await Promise.race([document.fonts.load('100px Anton', 'SALIDA'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* sigue con la de respaldo */ }
W = crearMundoVisual({ renderer, modelos: adornos, calidad }); ponerColas = crearColas(W.escena);
montarCuenta($('cuentaMenu')); montarCuenta($('cuentaSala'), { soloAmigos: true, texto: 'Invitar amigos' });
irAlMenu();
if (new URLSearchParams(location.search).has('pruebas')) window.__tropezon = { red, W, camara, renderer, calidad, sonido, entrada, camEst, gente, opciones, paso, ent, get fase() { return fase; }, get j() { return j; }, get R() { return R; }, get M() { return M; }, get t() { return ahoraT(); }, get yo() { return yo; }, get sala() { return sala; }, get punto() { return punto; }, colas, empezarRonda, verPodio };
else requestAnimationFrame(cuadro);
document.body.classList.remove('cargando');
if (window.__tropezon && !new URLSearchParams(location.search).has('quieto')) requestAnimationFrame(cuadro);
setTimeout(() => sonido.preparar().then(() => sonido.prepararTema('menu')).catch((e) => console.warn('Sin sonido', e)), 400);
{ // enlace para entrar directo a una sala
  const q = new URLSearchParams(location.search), c = (q.get('sala') || '').toUpperCase().slice(0, 5);
  if (c) { $('codigo').value = c; await sesion.lista; if (q.has('amigo') || sesion.cuenta || $('nombre').value) entrar({ t: 'unirse', codigo: c }); else $('nombre').focus(); }
}
