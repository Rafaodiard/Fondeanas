// La Última Ficha en el navegador: menú, sala, noches y lo que se ve encima del casino en 3D. La plata y los sorteos los lleva
// el servidor (servidor/juegos/casino.js). El mundo está en tres/motor.js y cada juego de azar en mesas3d/<id>.js.
import { crearRed } from '/juegos/comun/red.js';
import { sesion } from '/cuenta/sesion.js';
import { montarCuenta } from '/cuenta/panel.js';
import { h, plata, conSigno, guardado, ritmo, animar, suave } from './util.js';
import { sonido } from './sonido.js';
import { corto, colorFicha } from './dibujos.js';
import { crearMotor } from './tres/motor.js';
import { especieDe } from './tres/gente.js';
import { ID, JUEGOS, juegoDe, pisoNuevo } from './reglas.js';

const $ = (id) => document.getElementById(id);
const red = crearRed(ID);
const $body = document.body;
let sala = null, yo = null, E = null, fase = 'menu', modo = 'solo', ocupada = false, avisoObjetivo = false, plataVista = 0, motor = null, pausado = false, tapada = false;
const opciones = { sensibilidad: 1, invertir: false, balanceo: true, calidad: 'auto', ...guardado.leer('opciones', {}) };

// ---------- pantallas ----------
function ver(f) {
  fase = f;
  $body.dataset.fase = f;
  for (const id of ['menu', 'sala', 'derrota']) $(id).hidden = id !== f;
  $('juego').hidden = f !== 'casino' && f !== 'casa';
  if (f === 'menu' || f === 'sala' || f === 'derrota') { pausar(false); motor?.mirarCalle(f === 'derrota' ? 'vereda' : 'frente'); motor?.telon(false); }
  if (f === 'menu') { if (motor) motor.dormido = false; verMenu(); }
}
let relojAviso = 0;
function avisar(t, dura = 3200) { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(relojAviso); relojAviso = setTimeout(() => { a.hidden = true; }, dura); }
let relojDice = 0;
/** El cartelito de arriba: qué pasó en la mesa, qué hay que hacer. */
function decir(t, tipo = '') {
  const d = $('dice'); clearTimeout(relojDice);
  if (!t) { d.hidden = true; $body.classList.remove('conDicho'); return; }
  d.textContent = t; d.className = tipo; d.hidden = false; $body.classList.add('conDicho');
  const dura = 2600 + t.length * 45;
  relojDice = setTimeout(() => { d.classList.add('ido'); relojDice = setTimeout(() => { d.hidden = true; $body.classList.remove('conDicho'); }, 500); }, dura);
}
/** Una tarjeta sobre negro entre una cosa y la otra. Se va sola o con un toque. */
let cerrarTarjeta = null;
function tarjeta(dura, ...hijos) {
  cerrarTarjeta?.();
  const t = $('tarjeta'); t.className = ''; t.replaceChildren(h('div', {}, ...hijos)); t.hidden = false; tapada = true; motor.caminar.soltarMouse();
  return new Promise((ok) => {
    let reloj = 0;
    const fin = () => { clearTimeout(reloj); if (cerrarTarjeta !== fin) return; cerrarTarjeta = null; tapada = false; t.classList.add('ido'); setTimeout(() => { if (!cerrarTarjeta) t.hidden = true; }, ritmo.valor ? 350 : 0); ok(); };
    cerrarTarjeta = fin; reloj = setTimeout(fin, ritmo.valor ? dura : 0); t.onclick = () => { fin(); motor.caminar.tomar(); };
  });
}

// ---------- menú ----------
const partidaGuardada = () => { const g = guardado.leer('partida'); return g?.plata > 0 && g.noche > 0 ? g : null; };
function verMenu() {
  const g = partidaGuardada(), r = guardado.leer('record');
  $('continuar').hidden = !g;
  if (g) $('continuar').textContent = `Seguir: noche ${g.noche}, ${plata(g.plata)}`;
  $('solo').className = g ? 'segundo grande' : 'principal grande';
  $('solo').textContent = g ? 'Empezar de cero' : 'Jugar solo';
  $('record').textContent = r ? `Tu mejor partida: ${r.noches} ${r.noches === 1 ? 'noche superada' : 'noches superadas'}, con ${plata(r.plata)} como máximo.` : '';
}
let hayMotor = null; const conMotor = new Promise((ok) => { hayMotor = ok; });
async function entrar(msg, m) {
  await conMotor;
  const nombre = sesion.cuenta?.usuario || $('nombre').value.trim();
  if (!nombre && m !== 'solo') { $('nombre').focus(); $('error').textContent = 'Poné tu nombre para que te reconozcan.'; return; }
  if (nombre) guardado.poner('nombre', nombre);
  modo = m; $('error').textContent = '';
  try { await red.entrar({ ...msg, nombre: nombre || 'Jugador' }); } catch (e) { $('error').textContent = e.message; }
}
$('solo').onclick = () => entrar({ t: 'crear' }, 'solo');
$('amigos').onclick = () => entrar({ t: 'crear' }, 'amigos');
$('continuar').onclick = () => { const g = partidaGuardada(); entrar({ t: 'crear', guardada: g }, g.solo === false ? 'amigos' : 'solo'); };
$('unirse').onsubmit = (e) => { e.preventDefault(); const c = $('codigo').value.trim(); if (c) entrar({ t: 'unirse', codigo: c }, 'amigos'); };
$('nombre').value = guardado.leer('nombre', '');
montarCuenta($('cuentaMenu')); montarCuenta($('cuentaSala'), { soloAmigos: true, texto: 'Invitar amigos' });
const conCuenta = (c) => { $('cajaNombre').hidden = !!c; };
sesion.lista.then(() => conCuenta(sesion.cuenta)); sesion.alCambiar(conCuenta);

function salir() {
  red.salir();
  cerrarTarjeta?.();
  motor?.gente.vaciar();
  history.replaceState(null, '', location.pathname);
  sala = E = null;
  ver('menu');
}

// ---------- sala de espera ----------
const enlace = () => `${location.origin}/juegos/casino/?sala=${sala.codigo}`;
const manda = () => sala?.anfitrion === yo;
const persona = (id) => sala?.jugadores.find((j) => j.id === id);
const NOMBRE_BICHO = { zorro: 'va de zorro', gato: 'va de gato', conejo: 'va de conejo', rana: 'va de rana', pinguino: 'va de pingüino', carpincho: 'va de carpincho' };
function verSala() {
  $('salaCodigo').textContent = sala.codigo;
  $('salaGente').replaceChildren(...sala.jugadores.map((j) => h('li', { style: { '--c': j.color } }, h('i'), h('span', {}, j.nombre), h('small', {}, `${NOMBRE_BICHO[especieDe(j)]}${j.id === sala.anfitrion ? ', arma la sala' : ''}`))));
  $('tope').value = String(sala.tope); $('tope').disabled = !manda();
  $('salaSigue').hidden = !sala.sigue;
  $('salaSigue').textContent = `Siguen la partida guardada: noche ${sala.noche}, ${plata(sala.plata)}.`;
  $('empezar').hidden = !manda();
  $('salaEstado').textContent = manda() ? 'La plata es de todos: arrancan con una sola billetera.' : `Esperando a que ${persona(sala.anfitrion)?.nombre} arranque.`;
}
$('empezar').onclick = () => red.mandar({ t: 'empezar' });
$('tope').onchange = () => red.mandar({ t: 'opciones', tope: Number($('tope').value) });
$('salirSala').onclick = salir;
$('copiar').onclick = async () => { try { await navigator.clipboard.writeText(enlace()); $('copiar').textContent = 'Copiado'; } catch { prompt('Copiá el enlace:', enlace()); } setTimeout(() => { $('copiar').textContent = 'Copiar enlace'; }, 1800); };

// ---------- el casino ----------
const activa = () => (fase === 'casino' || fase === 'casa') && !pausado && !tapada && !motor.dormido;
function textoRemis() {
  if (!E || E.fase !== 'casino') return '';
  if (E.plata < E.objetivo) return `Volver a casa: faltan ${plata(E.objetivo - E.plata)}`;
  if (E.yendo) return 'Saliendo…';
  const n = sala.jugadores.length;
  return E.votos.includes(yo) ? `Esperando a los demás (${E.votos.length} de ${n})` : E.votos.length ? `Volver a casa (${E.votos.length} de ${n})` : 'Volver a casa a dormir';
}
function remis() {
  if (E.fase !== 'casino') return;
  if (E.plata < E.objetivo) return decir(`Todavía no: faltan ${plata(E.objetivo - E.plata)} para el objetivo de esta noche.`, 'pierde');
  red.mandar({ t: 'volverCasa', si: !E.votos.includes(yo) });
}
async function dormir() {
  if (fase !== 'casa' || motor.dormido) return;
  motor.dormido = true; sonido.tocar('dormir'); decir('');
  await motor.telon(true);
  red.mandar({ t: 'salirDeCasa' });
}

function contarPlata() {
  const de = plataVista, a = E.plata;
  if (de === a) { $('hPlata').textContent = plata(a); return; }
  plataVista = a;
  animar(450, (k) => { if (plataVista === a) $('hPlata').textContent = plata(Math.round(de + (a - de) * suave(k))); });
  $('hPlata').dataset.va = a > de ? 'sube' : 'baja';
  setTimeout(() => { delete $('hPlata').dataset.va; }, 600);
}
function verHud() {
  if (!E) return;
  const k = Math.max(0, Math.min(1, E.plata / E.objetivo)), llego = E.plata >= E.objetivo;
  $('hNoche').textContent = E.noche;
  $('hObjetivo').textContent = E.fase === 'casa' ? 'En casa' : llego ? 'Objetivo cumplido' : `Faltan ${plata(E.objetivo - E.plata)}`;
  $('hObjetivo').title = `Objetivo: ${plata(E.objetivo)}`;
  $('hBarra').firstElementChild.style.transform = `scaleX(${k})`;
  $('hBarra').setAttribute('aria-valuenow', Math.round(k * 100));
  $('juego').classList.toggle('llego', llego);
  $('aCasa').hidden = !(llego && E.fase === 'casino' && !motor.juegos.actual && !ocupada && motor.lugar?.id !== 'calle');
  $('alChat').hidden = $('chat').hidden;
  $('levantar').hidden = !motor.juegos.actual; $('levantar').disabled = ocupada;
  $body.classList.toggle('sentado', !!motor.juegos.actual);
}
$('aCasa').onclick = () => { motor.ir('calle', 'remis'); };
$('levantar').onclick = () => { if (motor.juegos.levantarse()) motor.caminar.tomar(); };
$('usar').onclick = () => motor.usar();
$('sonido').onclick = () => verSonido(sonido.cambiar());
const verSonido = (si) => { $('sonido').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${si ? '<path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'}</svg>`; $('sonido').setAttribute('aria-pressed', String(si)); };
verSonido(sonido.prendido);
const ponerRapido = (si) => { ritmo.valor = si ? 0.4 : 1; $('rapido').setAttribute('aria-pressed', String(si)); $('oRapido').checked = si; guardado.poner('rapido', si); };
$('rapido').onclick = () => ponerRapido(ritmo.valor === 1);
ponerRapido(guardado.leer('rapido', false));

/** En el celular, los botones de la mesa en grande. Son los mismos de la consola: tocarlos aprieta el de verdad. */
function verTeclas(c) {
  const d = $('teclas'); d.hidden = !c; if (!c) return;
  const boton = (t, clase, texto = t.texto, estilo = {}) => h(`button${clase}`, { type: 'button', disabled: !t.si, style: estilo, 'aria-label': texto === t.texto ? null : t.texto, 'data-clave': t.clave || null, onclick: () => c.apretar(t) }, ...String(texto).split('\n').map((x, i) => (i ? h('small', {}, x) : h('span', {}, x))));
  const l = c.teclas, op = l.filter((t) => t.op), fichas = l.filter((t) => /^ficha/.test(t.clave || '')), resto = l.filter((t) => !t.op && !fichas.includes(t) && t.clave !== 'jugar'), jugar = c.tecla('jugar'), [que, cuanto] = c.dicho.split('\n');
  const suelta = motor.juegos.actual?.def.sueltas, valores = fichas.map((t) => Number(t.texto.replace(/\D/g, '')));
  d.replaceChildren(...[
    op.length ? h('div.filaOp', { style: { '--n': op.length > 4 ? 3 : op.length } }, ...op.map((t) => { const b = boton(t, '.op'); b.setAttribute('aria-pressed', String(t.valor === c.elegida)); return b; })) : null,
    h('div.apuesta', {}, h('span', {}, que), h('b', {}, cuanto || '')),
    fichas.length ? h('div.filaFichas', {}, ...fichas.map((t, i) => { const b = boton(t, '.fichita', corto(valores[i]), { '--cf': colorFicha(valores[i]) }); if (suelta) b.setAttribute('aria-pressed', String(valores[i] === motor.juegos.valor)); return b; })) : null,
    resto.length ? h(`div.${jugar ? 'filaMas' : 'filaTurno'}`, {}, ...resto.map((t) => boton(t, t.clave === 'principal' ? '.principal' : '.segundo'))) : null,
    jugar ? boton(jugar, '.principal.grande', jugar.texto.replace('\n', ' ')) : null].filter(Boolean));
}
$('alChat').onclick = () => { $body.classList.add('escribiendo'); $('chat').firstElementChild.focus(); };
$('chat').addEventListener('focusout', () => setTimeout(() => { if (!$('chat').contains(document.activeElement)) $body.classList.remove('escribiendo'); }, 150));

// opciones: con Escape o con el botón
function pausar(si) { if (pausado === si) return; pausado = si; $('pausa').hidden = !si; if (si) { motor.caminar.soltarMouse(); $('seguir').focus({ preventScroll: true }); } else guardado.poner('opciones', opciones); }
$('pausar').onclick = () => pausar(true);
$('seguir').onclick = () => { pausar(false); if (!motor.juegos.actual) motor.caminar.tomar(); };
$('irse').onclick = () => { pausar(false); salir(); };
$('oMirar').value = opciones.sensibilidad; $('oMirar').oninput = (e) => { opciones.sensibilidad = Number(e.target.value); };
$('oInvertir').checked = opciones.invertir; $('oInvertir').onchange = (e) => { opciones.invertir = e.target.checked; };
$('oBalanceo').checked = opciones.balanceo; $('oBalanceo').onchange = (e) => { opciones.balanceo = e.target.checked; };
$('oRapido').onchange = (e) => ponerRapido(e.target.checked);
$('oCalidad').value = opciones.calidad; $('oCalidad').onchange = (e) => { opciones.calidad = e.target.value; motor.calidad.fijar(e.target.value); };
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || (fase !== 'casino' && fase !== 'casa')) return;
  if ($('chat').contains(document.activeElement)) return document.activeElement.blur();
  if (pausado) return pausar(false);
  if (motor.juegos.actual) motor.juegos.levantarse(); else if (!tapada) pausar(true);
});
// Escape con el mouse tomado no llega como tecla: el navegador suelta el mouse. Si se camina, se muestra cómo seguir.
document.addEventListener('pointerlockchange', () => verClic());
const verClic = () => { $('clic').hidden = !activa() || !!motor.juegos.actual || motor.caminar.tomado || motor.caminar.tactil; };

function verGente() {
  const varios = sala.jugadores.length > 1;
  $('lado').hidden = !varios; $('chat').hidden = !varios && modo === 'solo';
  motor.gente.lista(sala.jugadores.filter((j) => j.id !== yo));
  $('gente').replaceChildren(...sala.jugadores.map((j) => h('li', { style: { '--c': j.color }, 'data-id': j.id }, h('i'), h('span', {}, j.id === yo ? 'Vos' : j.nombre, h('small', {}, j.ausente ? 'se le cortó' : j.donde ? `${juegoDe(j.donde)?.nombre}, piso ${j.piso}` : 'dando vueltas')), h('b', { 'data-va': Math.sign(j.neto) }, conSigno(j.neto)))));
}
function novedad(...que) { const l = $('novedades'), li = h('li', {}, ...que); l.append(li); while (l.children.length > 7) l.firstChild.remove(); setTimeout(() => { li.classList.add('viejo'); setTimeout(() => li.remove(), 1300); }, 9000); }
$('chat').onsubmit = (e) => { e.preventDefault(); const i = e.target.firstElementChild, tx = i.value.trim(); i.value = ''; i.blur(); if (tx) red.mandar({ t: 'chat', texto: tx }); if (!motor.juegos.actual) motor.caminar.tomar(); };

// ---------- las noches ----------
const dato = (que, cuanto) => h('div', {}, h('dt', {}, que), h('dd', {}, cuanto));
async function empezarNoche() {
  motor.dormido = false; avisoObjetivo = E.plata >= E.objetivo; plataVista = E.plata; contarPlata(); decir('');
  const nuevo = pisoNuevo(E.noche), j = juegoDe(E.juegoNoche), n = E.noche;
  motor.telon(true);
  const t = tarjeta(nuevo ? 7000 : 4200, h('p.nota', {}, n === 1 ? 'Esta noche, al casino' : 'Dormiste bien. Otra vez al casino.'), h('h2', {}, `Noche ${n}`), h('dl.datos', {}, dato(sala.jugadores.length > 1 ? 'Tienen entre todos' : 'Tenés', plata(E.plata)), dato('Para volver a casa', plata(E.objetivo)), j ? dato('Paga un 10 % más', j.nombre) : null),
    nuevo ? h('p.nuevoPiso', {}, h('b', {}, `Abrió el piso ${nuevo.n}: ${nuevo.nombre}`), `${JUEGOS.filter((x) => x.piso === nuevo.n).map((x) => x.nombre).join(', ')}.`) : null);
  const listo = motor.ir('calle', 'casa');
  await t; await listo;
  if (fase !== 'casino' || E.noche !== n) return;
  verHud(); verClic();
  if (!guardado.leer('sabe', false)) { $('ayuda').hidden = false; const p = { x: motor.caminar.x, z: motor.caminar.z }, r = setInterval(() => { if (fase === 'menu' || motor.lugar.id !== 'calle' || Math.hypot(motor.caminar.x - p.x, motor.caminar.z - p.z) > 4) { clearInterval(r); $('ayuda').hidden = true; guardado.poner('sabe', true); } }, 500); }
  decir(n === 1 ? 'El casino está enfrente. Entrá y elegí una mesa.' : `Objetivo de esta noche: ${plata(E.objetivo)}.`);
}
async function llegarACasa() {
  const mejor = [...sala.jugadores].sort((a, b) => b.neto - a.neto)[0], varios = sala.jugadores.length > 1, n = E.noche;
  sonido.tocar('coche'); decir('');
  motor.telon(true);
  const t = tarjeta(3800, h('p.nota', {}, `Terminó la noche ${n}`), h('h2', {}, 'A casa'), h('dl.datos', {}, dato(varios ? 'Volvieron con' : 'Volviste con', plata(E.plata)), dato('Ganancia de la noche', conSigno(E.plata - E.llego)), varios && mejor.neto > 0 ? dato('Quien más ganó', `${mejor.nombre}, ${conSigno(mejor.neto)}`) : null));
  anotarRecord();
  const listo = motor.ir('casa');
  await t; await listo;
  if (fase === 'casa') { verHud(); verClic(); decir('Acostate cuando quieras.'); }
}
function anotarRecord() {
  const r = guardado.leer('record', { noches: 0, plata: 0 }), noches = E.historia.length ? (E.fase === 'casa' ? E.noche : E.noche - 1) : 0;
  const nuevo = { noches: Math.max(r.noches, noches), plata: Math.max(r.plata, E.plata, ...E.historia) };
  if (nuevo.plata > 0) guardado.poner('record', nuevo);
}

// ---------- sin plata ----------
function verDerrota(primera) {
  if (primera) { sonido.tocar('derrota'); anotarRecord(); }
  const n = E.noche - 1, maximo = Math.max(1000, ...E.historia);
  $('derrota').replaceChildren(h('section.entrada.panel', {}, h('h2', {}, sala.jugadores.length > 1 ? 'Se quedaron sin plata' : 'Te quedaste sin plata'),
    h('p.bajada', {}, n ? `Aguantaste ${n} ${n === 1 ? 'noche' : 'noches'} y perdiste en la ${E.noche}.` : 'Se fue todo en la primera noche.'),
    h('dl.datos', {}, dato('Lo más que llevaste a casa', n ? plata(maximo) : '$0'), dato('Mejor golpe', conSigno(E.mejorGolpe)), dato('Jugadas', String(E.rondas))),
    manda() ? h('button.principal.grande', { type: 'button', onclick: () => red.mandar({ t: 'otra' }) }, 'Empezar de nuevo') : h('p.nota', {}, `Esperando a que ${persona(sala.anfitrion)?.nombre} arranque otra.`),
    h('button.segundo', { type: 'button', onclick: salir }, 'Volver al menú')));
}

// ---------- lo que llega ----------
function guardar() {
  if (E.fase === 'derrota' || (E.fase === 'casino' && E.plata <= 0 && !ocupada)) guardado.poner('partida', null);
  else if (E.fase === 'casa') guardado.poner('partida', { noche: E.noche + 1, plata: E.plata, llego: E.plata, juegoNoche: null, historia: E.historia, rondas: E.rondas, mejorGolpe: E.mejorGolpe, solo: modo === 'solo' });
  else if (E.fase === 'casino') guardado.poner('partida', { noche: E.noche, plata: E.plata, llego: E.llego, juegoNoche: E.juegoNoche, historia: E.historia, rondas: E.rondas, mejorGolpe: E.mejorGolpe, solo: modo === 'solo' });
}
function recibirSala(s) {
  const antes = fase;
  sala = E = s;
  if (s.fase === 'sala') { if (modo === 'solo') { red.mandar({ t: 'empezar' }); return; } if (fase !== 'sala') ver('sala'); verSala(); return; }
  guardar();
  if (s.fase === 'derrota') { if (antes !== 'derrota') { cerrarTarjeta?.(); ver('derrota'); } verDerrota(antes !== 'derrota'); return; }
  verGente();
  if (antes !== s.fase) { ver(s.fase); if (s.fase === 'casa') llegarACasa(); else { $('novedades').replaceChildren(); empezarNoche(); } } else contarPlata();
  motor.actualizar(); verHud();
}
red.en('hola', (m) => { yo = m.id; if (m.volvio) { $('corte').hidden = true; motor.reponer(); ocupada = false; } history.replaceState(null, '', modo === 'solo' ? location.pathname : `?sala=${m.sala.codigo}`); recibirSala(m.sala); });
red.en('sala', (m) => recibirSala(m.sala));
red.en('plata', (m) => {
  if (!E) return;
  E.plata = m.plata;
  const j = persona(m.id);
  if (m.neto !== undefined && j) {
    j.neto = m.total; verGente();
    E.rondas++; E.mejorGolpe = Math.max(E.mejorGolpe, m.neto);
    if (m.neto && sala.jugadores.length > 1) novedad(h('b', { style: { '--c': j.color } }, j.nombre), ` ${m.neto > 0 ? 'ganó' : 'perdió'} ${plata(Math.abs(m.neto))} en ${juegoDe(m.juego).nombre}`);
  }
  contarPlata(); verHud(); motor.juegos.actualizar(); guardar();
  if (E.plata >= E.objetivo && !avisoObjetivo) { avisoObjetivo = true; sonido.tocar('objetivo'); setTimeout(() => { if (E?.fase === 'casino') decir(sala.jugadores.length > 1 ? '¡Llegaron al objetivo! El remís espera en la calle, o pueden arriesgar un poco más.' : '¡Llegaste al objetivo! El remís te espera en la calle, o podés arriesgar un poco más.', 'gana'); }, ritmo.valor * 2200); }
});
red.en('voto', (m) => { if (!E) return; Object.assign(E, { votos: m.ids, hasta: m.hasta, yendo: m.yendo }); verHud(); if (m.ids.length && !m.ids.includes(yo) && E.fase === 'casino') decir(m.hasta ? 'La mayoría quiere volver a casa: el remís sale en 20 segundos.' : `${persona(m.ids.at(-1))?.nombre} ya está en el remís.`); });
red.en('ronda', (m) => motor.juegos.recibir(m));
red.en('no', (m) => motor.juegos.recibir(m));
red.en('mira', (m) => { if (motor.lugar?.n === m.piso) motor.juegos.mirar(m); });
red.en('ocupada', () => { motor.juegos.levantarse(true); decir('Esa mesa se acaba de ocupar.', 'pierde'); });
red.en('pos', (m) => motor.gente.recibir(m));
red.en('chat', (m) => novedad(h('b', { style: { '--c': persona(m.id)?.color || '#fff' } }, m.nombre), `: ${m.texto}`));
red.en('error', (m) => { $('error').textContent = m.error; if (fase !== 'menu') avisar(m.error); });
red.en('corte', () => { $('corte').hidden = false; });
red.en('perdido', () => { $('corte').hidden = true; cerrarTarjeta?.(); motor.gente.vaciar(); history.replaceState(null, '', location.pathname); sala = E = null; ver('menu'); $('error').textContent = 'Se cortó la conexión y no se pudo volver. Tu partida quedó guardada.'; });

// ---------- arranque ----------
ver('menu');
await Promise.race([Promise.all(['40px Limelight', '700 40px "Josefin Sans"'].map((f) => document.fonts.load(f))), new Promise((ok) => setTimeout(ok, 3000))]); // los carteles se dibujan con estas letras
try {
  motor = crearMotor({
    canvas: $('lienzo'), telon: $('telon'), red, opciones, activa, decir, textoRemis, remis, dormir, estado: () => E, yo: () => yo, jugadores: () => sala?.jugadores || [],
    textoPlata: () => (E ? `Los ahorros: ${plata(E.plata)}` : ''),
    alTeclas: verTeclas, altoPanel: () => $('teclas').offsetHeight, anchoPanel: () => $('teclas').offsetWidth,
    alPista(t) { $('usar').hidden = !t; $body.classList.toggle('conPista', !!t); if (t) $('usar').lastElementChild.textContent = t; },
    alOcupar(si) { ocupada = si; verHud(); }, alSentar() { verHud(); verClic(); }, alLugar() { decir(''); verHud(); },
    alChat() { if ($('chat').hidden) return; motor.caminar.soltarMouse(); $('chat').firstElementChild.focus(); },
    alTecla(c) { if (c === 'KeyM') $('sonido').click(); if (c === 'KeyR' && !$('aCasa').hidden) $('aCasa').click(); },
  });
} catch (e) {
  console.error(e);
  $('error').textContent = 'Este navegador no puede dibujar en 3D. Probá con otro o activá la aceleración por hardware.';
  for (const id of ['solo', 'amigos', 'continuar']) $(id).disabled = true;
  throw e;
}
motor.caminar.golpe = ((f) => (n) => { f(n); if (!motor.viaje) { $body.classList.add('golpe'); setTimeout(() => $body.classList.remove('golpe'), 260); } })(motor.caminar.golpe);
ver('menu'); motor.arrancar(); hayMotor();
$body.dataset.listo = '1';
const p = new URLSearchParams(location.search);
if (p.get('sala')) { $('codigo').value = p.get('sala').slice(0, 5).toUpperCase(); if (p.get('amigo') === '1') sesion.lista.then(() => { if (sesion.cuenta || $('nombre').value) $('unirse').requestSubmit(); }); }
window.CASINO = { red, motor, get E() { return E; }, get sala() { return sala; }, get juegos() { return motor.juegos; }, get fase() { return fase; }, ritmo };
