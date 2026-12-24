// La Última Ficha en el navegador: menú, sala, noches y HUD. La plata y los sorteos los lleva el servidor
// (servidor/juegos/casino.js); acá se dibuja lo que manda. Cada juego de azar está en mesas/<id>.js.
import { crearRed } from '/juegos/comun/red.js';
import { sesion } from '/cuenta/sesion.js';
import { montarCuenta } from '/cuenta/panel.js';
import { h, poner, plata, conSigno, guardado, ritmo, pausa, animar, suave } from './util.js';
import { sonido } from './sonido.js';
import { crearMesa } from './mesa.js';
import { crearSalon, textoObjetivo } from './salon.js';
import { MESAS } from './mesas/indice.js';
import { fachada, cuarto, vereda } from './escenas.js';
import { ID, JUEGOS, juegoDe, objetivoDe, pisoNuevo } from './reglas.js';

const $ = (id) => document.getElementById(id);
const red = crearRed(ID);
let sala = null, yo = null, E = null, fase = 'menu', mesa = null, modo = 'solo', ocupada = false, avisoObjetivo = false, plataVista = 0;

// ---------- pantallas ----------
function ver(f) {
  if (fase !== f || f === 'menu') { window.scrollTo(0, 0); $('aviso').hidden = true; }
  fase = f;
  document.body.dataset.fase = f;
  for (const id of ['menu', 'sala', 'casa', 'derrota']) $(id).hidden = id !== f;
  $('juego').hidden = f !== 'casino';
  if (f === 'menu') verMenu();
}
let quienFondo = '';
function fondo(cual) {
  if (quienFondo === cual) return;
  quienFondo = cual;
  $('fondo').className = '';
  $('fondo').innerHTML = { fachada, cuarto, vereda }[cual]?.() || '';
}
let relojAviso = 0;
function avisar(t, dura = 3200) { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(relojAviso); relojAviso = setTimeout(() => { a.hidden = true; }, dura); }

// ---------- menú ----------
const partidaGuardada = () => { const g = guardado.leer('partida'); return g?.plata > 0 && g.noche > 0 ? g : null; };
function verMenu() {
  fondo('fachada');
  const g = partidaGuardada(), r = guardado.leer('record');
  $('continuar').hidden = !g;
  if (g) $('continuar').textContent = `Seguir: noche ${g.noche}, ${plata(g.plata)}`;
  $('solo').className = g ? 'segundo grande' : 'principal grande';
  $('solo').textContent = g ? 'Empezar de cero' : 'Jugar solo';
  $('record').textContent = r ? `Tu mejor partida: ${r.noches} ${r.noches === 1 ? 'noche superada' : 'noches superadas'}, con ${plata(r.plata)} como máximo.` : '';
}
async function entrar(msg, m) {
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
  cerrarMesa();
  history.replaceState(null, '', location.pathname);
  sala = E = null;
  ver('menu');
}

// ---------- sala de espera ----------
const enlace = () => `${location.origin}/juegos/casino/?sala=${sala.codigo}`;
const manda = () => sala?.anfitrion === yo;
const persona = (id) => sala?.jugadores.find((j) => j.id === id);
function verSala() {
  fondo('fachada');
  $('salaCodigo').textContent = sala.codigo;
  $('salaGente').replaceChildren(...sala.jugadores.map((j) => h('li', { style: { '--c': j.color } }, h('i'), h('span', {}, j.nombre), j.id === sala.anfitrion ? h('small', {}, 'arma la sala') : null)));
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
const salon = crearSalon({ alSentarse: abrirMesa });
$('escena').append(salon.el);

function abrirMesa(j) {
  cerrarMesa();
  mesa = crearMesa({ juego: j, red, estado: () => E, alGanar: festejar, alOcupar(si) { ocupada = si; verHud(); } });
  $('escena').append(mesa.el);
  salon.el.hidden = true;
  MESAS[j.id](mesa);
  red.mandar({ t: 'donde', juego: j.id });
  document.body.dataset.mesa = j.id;
  sonido.tocar('boton');
  window.scrollTo(0, 0);
  verHud();
}
function cerrarMesa() {
  if (!mesa) return;
  mesa.cerrar(); mesa = null; ocupada = false;
  delete document.body.dataset.mesa;
  salon.el.hidden = false;
  if (red.conectado) red.mandar({ t: 'donde', juego: null });
}
$('atras').onclick = () => { if (ocupada) return; if (mesa) { cerrarMesa(); salon.ver(E, sala.jugadores); verHud(); } else salir(); };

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
  $('hNoche').textContent = E.noche;
  $('hObjetivo').textContent = textoObjetivo(E);
  const k = Math.max(0, Math.min(1, E.plata / E.objetivo));
  $('hBarra').firstElementChild.style.transform = `scaleX(${k})`;
  $('hBarra').setAttribute('aria-valuenow', Math.round(k * 100));
  const llego = E.plata >= E.objetivo, voto = E.votos.includes(yo), otros = sala.jugadores.length > 1;
  $('juego').classList.toggle('llego', llego);
  const b = $('aCasa');
  b.disabled = !llego || ocupada || E.yendo;
  b.classList.toggle('votado', voto);
  b.textContent = E.yendo ? 'Volviendo…' : voto ? `Esperando (${E.votos.length} de ${sala.jugadores.length})` : otros && E.votos.length ? `Volver a casa (${E.votos.length} de ${sala.jugadores.length})` : 'Volver a casa';
  $('atras').textContent = mesa ? '← Salón' : '← Salir';
  $('atras').disabled = ocupada;
}
$('aCasa').onclick = () => red.mandar({ t: 'volverCasa', si: !E.votos.includes(yo) });
$('sonido').onclick = () => verSonido(sonido.cambiar());
const verSonido = (si) => { $('sonido').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${si ? '<path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'}</svg>`; $('sonido').setAttribute('aria-pressed', String(si)); };
verSonido(sonido.prendido);
const ponerRapido = (si) => { ritmo.valor = si ? 0.4 : 1; $('rapido').setAttribute('aria-pressed', String(si)); guardado.poner('rapido', si); };
$('rapido').onclick = () => ponerRapido(ritmo.valor === 1);
ponerRapido(guardado.leer('rapido', false));

function verGente() {
  $('lado').hidden = modo === 'solo' && sala.jugadores.length < 2;
  $('juego').classList.toggle('conLado', !$('lado').hidden);
  $('gente').replaceChildren(...sala.jugadores.map((j) => h('li', { style: { '--c': j.color }, 'data-id': j.id }, h('i'), h('span', {}, j.id === yo ? `${j.nombre} (vos)` : j.nombre, h('small', {}, j.ausente ? 'se le cortó' : j.donde ? juegoDe(j.donde)?.nombre : 'en el salón')), h('b', { 'data-va': Math.sign(j.neto) }, conSigno(j.neto)))));
}
function novedad(...que) { const l = $('novedades'); l.append(h('li', {}, ...que)); while (l.children.length > 40) l.firstChild.remove(); l.scrollTop = l.scrollHeight; }
$('chat').onsubmit = (e) => { e.preventDefault(); const i = e.target.firstElementChild, tx = i.value.trim(); i.value = ''; if (tx) red.mandar({ t: 'chat', texto: tx }); };

/** Fichas que saltan desde la mesa hasta la plata. */
function festejar(neto, grande) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const de = mesa.pano.getBoundingClientRect(), a = $('hPlata').getBoundingClientRect(), n = grande ? 26 : 9;
  for (let i = 0; i < n; i++) {
    const f = h('i.vuela', { style: { '--cf': ['#c3202e', '#e3b554', '#2f6fb2', '#1f2624'][i % 4] } });
    document.body.append(f);
    const x = de.left + de.width / 2 + (Math.random() - 0.5) * de.width * 0.5, y = Math.min(innerHeight * 0.7, de.top + de.height * 0.6);
    f.animate([{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 0 }, { transform: `translate(${x + (Math.random() - 0.5) * 160}px,${y - 90 - Math.random() * 120}px) scale(1)`, opacity: 1, offset: 0.35 }, { transform: `translate(${a.left + a.width / 2}px,${a.top + a.height / 2}px) scale(.5)`, opacity: 0.9 }],
      { duration: 700 + Math.random() * 400, delay: i * 25, easing: 'cubic-bezier(.3,.1,.4,1)', fill: 'backwards' }).onfinish = () => f.remove();
  }
}

// ---------- en casa ----------
function verCasa() {
  cerrarMesa(); fondo('cuarto');
  const sig = E.noche + 1, nuevo = pisoNuevo(sig), gano = E.plata - E.llego, mejor = [...sala.jugadores].sort((a, b) => b.neto - a.neto)[0];
  const panel = h('section.entrada.panel'), pasar = () => { red.mandar({ t: 'salirDeCasa' }); };
  const dormir = h('button.principal.grande', { type: 'button', onclick: async () => {
    dormir.disabled = true;
    $('fondo').classList.add('durmiendo'); panel.classList.add('ido'); sonido.tocar('dormir');
    await pausa(2600);
    if (fase !== 'casa') return;
    $('fondo').classList.remove('durmiendo'); $('fondo').classList.add('manana');
    panel.replaceChildren();
    poner(panel, h('p.nota', {}, 'Dormiste bien.'), h('h2', {}, `Noche ${sig}`),
      h('dl.datos', {}, h('div', {}, h('dt', {}, 'Tenés'), h('dd', {}, plata(E.plata))), h('div', {}, h('dt', {}, 'Objetivo de esta noche'), h('dd', {}, plata(objetivoDe(sig, E.plata))))),
      nuevo ? h('p.nuevoPiso', {}, h('b', {}, `Se abrió el piso ${nuevo.n}: ${nuevo.nombre}`), ` ${JUEGOS.filter((j) => j.piso === nuevo.n).map((j) => j.nombre).join(', ')}.`) : null,
      h('button.principal.grande', { type: 'button', onclick: pasar }, 'Ir al casino'));
    panel.classList.remove('ido');
    panel.querySelector('button').focus({ preventScroll: true });
  } }, 'Dormir');
  poner(panel, h('p.nota', {}, `Terminó la noche ${E.noche}`), h('h2', {}, 'En casa'),
    h('dl.datos', {}, h('div', {}, h('dt', {}, sala.jugadores.length > 1 ? 'Volvieron con' : 'Volviste con'), h('dd', {}, plata(E.plata))), h('div', {}, h('dt', {}, 'Ganancia de la noche'), h('dd', {}, conSigno(gano)))),
    sala.jugadores.length > 1 && mejor.neto > 0 ? h('p.nota', {}, `Quien más ganó: ${mejor.nombre}, ${conSigno(mejor.neto)}.`) : null, dormir);
  $('casa').replaceChildren(panel);
  dormir.focus({ preventScroll: true });
  anotarRecord();
}
function anotarRecord() {
  const r = guardado.leer('record', { noches: 0, plata: 0 }), noches = E.historia.length ? (E.fase === 'casa' ? E.noche : E.noche - 1) : 0;
  const nuevo = { noches: Math.max(r.noches, noches), plata: Math.max(r.plata, E.plata, ...E.historia) };
  if (nuevo.plata > 0) guardado.poner('record', nuevo);
  return noches > r.noches;
}

// ---------- sin plata ----------
function verDerrota() {
  cerrarMesa(); fondo('vereda'); sonido.tocar('derrota');
  anotarRecord();
  const n = E.noche - 1, maximo = Math.max(1000, ...E.historia);
  $('derrota').replaceChildren(h('section.entrada.panel', {}, h('h2', {}, sala.jugadores.length > 1 ? 'Se quedaron sin plata' : 'Te quedaste sin plata'),
    h('p.bajada', {}, n ? `Aguantaste ${n} ${n === 1 ? 'noche' : 'noches'} y perdiste en la ${E.noche}.` : 'Se fue todo en la primera noche.'),
    h('dl.datos', {}, h('div', {}, h('dt', {}, 'Lo más que llevaste a casa'), h('dd', {}, n ? plata(maximo) : '$0')), h('div', {}, h('dt', {}, 'Mejor golpe'), h('dd', {}, conSigno(E.mejorGolpe))), h('div', {}, h('dt', {}, 'Jugadas'), h('dd', {}, String(E.rondas)))),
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
  const antes = E?.fase;
  sala = E = s;
  if (s.fase === 'sala') { if (modo === 'solo') { red.mandar({ t: 'empezar' }); return; } ver('sala'); verSala(); return; }
  guardar();
  if (s.fase === 'casa') { if (fase !== 'casa') { ver('casa'); verCasa(); } return; }
  if (s.fase === 'derrota') { if (fase !== 'derrota' || antes !== 'derrota') { ver('derrota'); verDerrota(); } else verDerrota(); return; }
  if (fase !== 'casino') {
    cerrarMesa(); fondo(''); plataVista = E.plata; avisoObjetivo = E.plata >= E.objetivo;
    ver('casino');
    $('novedades').replaceChildren();
    const j = juegoDe(E.juegoNoche);
    avisar(`Noche ${E.noche}. Objetivo: ${plata(E.objetivo)}.${j ? ` Hoy ${j.nombre} paga un 10 % más.` : ''}`, 5000);
  }
  contarPlata(); verHud(); verGente();
  if (!mesa) salon.ver(E, sala.jugadores);
  mesa?.actualizar();
}
red.en('hola', (m) => { yo = m.id; if (m.volvio) { $('corte').hidden = true; cerrarMesa(); } history.replaceState(null, '', modo === 'solo' ? location.pathname : `?sala=${m.sala.codigo}`); recibirSala(m.sala); });
red.en('sala', (m) => recibirSala(m.sala));
red.en('plata', (m) => {
  if (!E) return;
  E.plata = m.plata;
  const j = persona(m.id);
  if (m.neto !== undefined && j) {
    j.neto = m.total; verGente();
    E.rondas++; E.mejorGolpe = Math.max(E.mejorGolpe, m.neto);
    if (m.neto) novedad(h('b', { style: { '--c': j.color } }, j.nombre), ` ${m.neto > 0 ? 'ganó' : 'perdió'} ${plata(Math.abs(m.neto))} en ${juegoDe(m.juego).nombre}`);
  }
  contarPlata(); verHud(); mesa?.actualizar(); guardar();
  if (E.plata >= E.objetivo && !avisoObjetivo) { avisoObjetivo = true; sonido.tocar('objetivo'); avisar(sala.jugadores.length > 1 ? '¡Llegaron al objetivo! Pueden volver a casa o arriesgar un poco más.' : '¡Llegaste al objetivo! Podés volver a casa o arriesgar un poco más.', 3600); }
});
red.en('voto', (m) => { if (!E) return; Object.assign(E, { votos: m.ids, hasta: m.hasta, yendo: m.yendo }); verHud(); if (m.ids.length && !m.ids.includes(yo) && E.fase === 'casino') avisar(m.hasta ? 'La mayoría quiere volver a casa: se van en 20 segundos.' : `${persona(m.ids.at(-1))?.nombre} quiere volver a casa.`); });
red.en('ronda', (m) => mesa?.recibir(m));
red.en('no', (m) => mesa?.recibir(m));
red.en('chat', (m) => novedad(h('b', { style: { '--c': persona(m.id)?.color || '#fff' } }, m.nombre), `: ${m.texto}`));
red.en('error', (m) => { $('error').textContent = m.error; if (fase !== 'menu') avisar(m.error); });
red.en('corte', () => { $('corte').hidden = false; });
red.en('perdido', () => { $('corte').hidden = true; cerrarMesa(); history.replaceState(null, '', location.pathname); sala = E = null; ver('menu'); $('error').textContent = 'Se cortó la conexión y no se pudo volver. Tu partida quedó guardada.'; });

// ---------- arranque ----------
ver('menu');
const p = new URLSearchParams(location.search);
if (p.get('sala')) { $('codigo').value = p.get('sala').slice(0, 5).toUpperCase(); if (p.get('amigo') === '1') sesion.lista.then(() => { if (sesion.cuenta || $('nombre').value) $('unirse').requestSubmit(); }); }
window.CASINO = { red, get E() { return E; }, get sala() { return sala; }, get mesa() { return mesa; }, get fase() { return fase; }, abrir: (id) => abrirMesa(juegoDe(id)), ritmo };
