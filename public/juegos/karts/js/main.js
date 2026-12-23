// Arranque de Kartazo: menú, sala, carrera y resultados. La red está en /juegos/comun/red.js y la carrera en carrera.js.
import * as THREE from 'three';
import { crearRed } from '../../comun/red.js';
import { montarCuenta } from '/cuenta/panel.js';
import { sesion } from '/cuenta/sesion.js';
import { Carrera } from './carrera.js';
import { Garaje } from './garaje.js';
import { Hud, h, img, reloj } from './hud.js';
import { FOTOS, sacarFotos } from './fotos.js';
import { Entrada, esTactil } from './entrada.js';
import { NIVELES, Ritmo, detectar, elegida, elegir, nivelInicial } from './calidad.js';
import { PISTAS, defPista } from './pistas.js';
import { PILOTOS, KARTS, combinar, kartDe, pilotoDe } from './catalogo.js';
import { despertar, musica, ponerVolumen, sfx, volumen } from './sonido.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const guardado = (() => { try { return JSON.parse(localStorage.getItem('kz-yo')) || {}; } catch { return {}; } })();
const yo = { nombre: guardado.nombre || '', piloto: pilotoDe(guardado.piloto || PILOTOS[Math.floor(Math.random() * 8)].id).id, kart: kartDe(guardado.kart).id };
const guardar = () => { try { localStorage.setItem('kz-yo', JSON.stringify(yo)); } catch { /* sin permiso */ } };
const ROJO = '#ff4b3a';

// ---------- dibujo ----------
const suave = NIVELES[elegida()]?.suave ?? (!matchMedia('(pointer: coarse)').matches && devicePixelRatio < 2);
let render;
try { render = new THREE.WebGLRenderer({ canvas: $('vista'), antialias: suave, alpha: true, powerPreference: 'high-performance' }); } catch { $('cargaTitulo').textContent = 'No se puede dibujar'; $('cargaTexto').textContent = 'Este navegador no tiene activado WebGL. Actualizalo, o activá la aceleración por hardware en su configuración.'; throw new Error('Sin WebGL'); }
render.toneMapping = THREE.ACESFilmicToneMapping; render.shadowMap.type = THREE.PCFSoftShadowMap;
let nivel = nivelInicial(render.getContext()), calidad = NIVELES[nivel], ritmo = new Ritmo(render, nivel);
const red = crearRed('karts'), entrada = new Entrada(), hud = new Hud();
let sala = null, miId = 0, carrera = null, garaje = null, res = null, pavos = null, fotoPend = null, pantalla = 'carga', armando = 0;
const tam = () => { render.setSize(innerWidth, innerHeight, false); carrera?.cam && carrera.tamanio(); };
addEventListener('resize', tam); tam();
let antes = performance.now();
render.setAnimationLoop((t) => {
  const dt = Math.max(0, (t - antes) / 1000); antes = t;
  if (carrera?.lista) { carrera.cuadro(dt); ritmo.cuadro(dt); } else if (garaje?.escena && pantalla !== 'carga') { garaje.cuadro(Math.min(dt, 0.1)); ritmo.cuadro(dt); }
});

// ---------- pantallas ----------
function mostrar(p) {
  pantalla = p; for (const id of ['menu', 'sala', 'resultados']) $(id).hidden = id !== p; $('hud').hidden = p !== 'carrera'; document.body.className = `en-${p}${esTactil() ? ' es-tactil' : ''}`;
  $('tactil').hidden = p !== 'carrera' || !esTactil() || carrera?.mira; entrada.activa = p === 'carrera'; if (p !== 'carrera') cerrarModales();
}
const CONSEJOS = ['Saltá con espacio mientras doblás y no lo sueltes: cuanto más derrapás, más fuerte es el turbo.', 'En una rampa, tocá espacio en el aire. El truco te da turbo al caer.', 'Acelerá justo cuando aparece el 2 y salís disparado.', 'Los alfajores te hacen un poco más rápido. Entran hasta diez.', 'Andá pegado atrás de otro kart y vas a tomar velocidad.', 'La burbuja aguanta un golpe. Guardala si vas primero.', 'La bombucha también sale para atrás: usala con la flecha para abajo.', 'Los atajos de arena y nieve frenan, salvo que entres con turbo.', 'Si vas último, las cajas te dan los mejores poderes.'];
let tConsejo = 0;
function cargando(titulo, texto) { $('cargaTitulo').textContent = titulo; $('cargaTexto').textContent = texto; $('consejo').textContent = CONSEJOS[Math.floor(Math.random() * CONSEJOS.length)]; clearInterval(tConsejo); $('carga').hidden = false; $('carga').classList.remove('chau'); barra(0.02); }
const barra = (v) => { $('cargaBarra').style.transform = `scaleX(${v})`; };
function cargado() { $('carga').classList.add('chau'); setTimeout(() => { if ($('carga').classList.contains('chau')) $('carga').hidden = true; }, 380); }

async function armarGaraje(id) {
  const n = ++armando; if (garaje?.pista?.id === id && garaje.escena) { garaje.preparar(); return; }
  garaje?.soltar(); const g = garaje = new Garaje(render, calidad); await g.armar(id); if (n !== armando && g !== garaje) g.soltar();
}
const miFicha = () => ({ id: 0, ...yo, color: sala?.jugadores.find((j) => j.id === miId)?.color || ROJO });
function escenaMenu() { garaje?.mostrar('menu', [miFicha()]); }

// ---------- elegir piloto y kart ----------
const talleres = [];
function taller(raiz, alElegir) {
  const cp = h('div.caras'), ck = h('div.caras.k'), ficha = h('div.ficha'), bot = (o, tipo) => { const b = h('button', img(FOTOS[tipo][o.id], '')); b.type = 'button'; b.title = `${o.nombre}${o.animal ? `, ${o.animal.toLowerCase()}` : ''}`; b.setAttribute('aria-label', b.title); b.onclick = () => { yo[tipo] = o.id; guardar(); sfx.elegir(); pintarTalleres(o); alElegir(); }; b.onpointerenter = () => sfx.pasar(); b.dataset.id = o.id; return b; };
  cp.append(...PILOTOS.map((p) => bot(p, 'piloto'))); ck.append(...KARTS.map((k) => bot(k, 'kart'))); raiz.replaceChildren(h('div', cp), h('div', ck), ficha); talleres.push({ cp, ck, ficha });
}
function pintarTalleres(ultimo = null) {
  const p = pilotoDe(yo.piloto), k = kartDe(yo.kart), c = combinar(yo.piloto, yo.kart);
  for (const t of talleres) {
    for (const [g, id] of [[t.cp, yo.piloto], [t.ck, yo.kart]]) for (const b of g.children) b.setAttribute('aria-pressed', b.dataset.id === id);
    const t3 = h('h3', `${p.nombre} `, h('span', 'en '), k.nombre), carac = h('div.carac');
    for (const [n, q] of [['Velocidad', 'velocidad'], ['Aceleración', 'aceleracion'], ['Manejo', 'manejo'], ['Peso', 'peso'], ['Todoterreno', 'todoterreno']]) { const i = h('i'); i.style.setProperty('--v', `${(c[q] / 5) * 100}%`); carac.append(h('span', n), i); }
    t.ficha.replaceChildren(t3, h('p', (ultimo && KARTS.includes(ultimo) ? k : p).frase), carac);
  }
}

// ---------- entrar y salir ----------
async function entrar(msg) {
  $('errorMenu').textContent = ''; yo.nombre = $('nombre').value.trim(); guardar(); despertar();
  try { await red.entrar({ ...msg, nombre: yo.nombre || 'Invitado', piloto: yo.piloto, kart: yo.kart }); } catch (e) { $('errorMenu').textContent = e.message; }
}
let solo = false;
$('btnRapida').onclick = () => { solo = false; sfx.boton(); entrar({ t: 'rapida' }); };
$('btnCrear').onclick = () => { solo = false; sfx.boton(); entrar({ t: 'crear' }); };
$('btnSolo').onclick = () => { solo = true; sfx.boton(); entrar({ t: 'crear' }); };
$('formCodigo').onsubmit = (e) => { e.preventDefault(); const c = $('codigo').value.trim(); if (c.length !== 5) { $('errorMenu').textContent = 'El código tiene 5 letras o números.'; return; } solo = false; entrar({ t: 'unirse', codigo: c }); };
function volverAlMenu(aviso = '') {
  red.salir(); sala = null; res = null; terminarCarrera(); history.replaceState(null, '', location.pathname); mostrar('menu'); $('errorMenu').textContent = aviso; musica('menu');
  armarGaraje('costanera').then(escenaMenu); escenaMenu();
}
$('btnSalir').onclick = () => volverAlMenu();
$('nombre').value = yo.nombre;
sesion.alCambiar((c) => { $('campoNombre').hidden = !!c; });

// ---------- red ----------
red.en('error', (m) => { if (pantalla === 'menu' || pantalla === 'carga') { cargado(); if (pantalla === 'carga') mostrar('menu'); $('errorMenu').textContent = m.error; } });
red.en('hola', (m) => {
  miId = m.id; $('corte').hidden = true; const nueva = !sala || sala.codigo !== m.sala.codigo; sala = m.sala;
  history.replaceState(null, '', `?sala=${sala.codigo}`);
  if (nueva) { chat = []; $('chatLista').replaceChildren(); if (solo) red.mandar({ t: 'opciones', op: { corredores: 8 } }); }
  const f = m.foto;
  if (f?.carrera && (f.fase === 'carrera' || f.fase === 'cargando')) { if (carrera?.info.n === f.carrera.n && m.volvio) { carrera.larga = f.carrera.larga || carrera.larga; return; } iniciarCarrera(f.carrera, f); } else if (f?.res && f.fase === 'resultados') verResultados(f.res); else irASala();
});
red.en('sala', (m) => { sala = m.sala; if (sala.fase === 'sala' && pantalla !== 'sala' && pantalla !== 'menu') irASala(); else if (pantalla === 'sala') pintarSala(); });
red.en('carrera', (m) => iniciarCarrera(m.carrera));
red.en('largada', (m) => carrera?.largada(m.larga));
red.en('binario', (b) => carrera?.binario(b));
for (const t of ['caja', 'poder', 'uso', 'fin', 'golpe', 'llego']) red.en(t, (m) => { if (carrera?.karts && carrera.lista) carrera.mensaje(m); });
red.en('resultados', (m) => { const c = carrera; const espera = c && !c.mira && c.llegue ? Math.max(0, 2.6 - (c.t - c.tFin)) * 1000 : c ? 600 : 0; res = m; pavos = null; setTimeout(() => { if (res === m) verResultados(m); }, espera); });
red.en('pavos', (m) => { pavos = m; if (pantalla === 'resultados') pintarPavos(); });
red.en('chat', (m) => { const d = h('div', h('b', `${m.nombre}: `), m.texto), l = $('chatLista'); chat.push(m); l.append(d); while (l.children.length > 40) l.firstChild.remove(); l.scrollTop = 1e6; if (pantalla === 'sala' && m.id !== miId) sfx.pasar(); });
red.en('corte', () => { $('corte').hidden = false; });
red.en('perdido', () => { $('corte').hidden = true; volverAlMenu('Se perdió la conexión con la sala.'); });
let chat = [];
$('chatForm').onsubmit = (e) => { e.preventDefault(); const i = $('chatTexto'); if (i.value.trim()) red.mandar({ t: 'chat', texto: i.value }); i.value = ''; };

// ---------- sala ----------
function irASala() {
  res = null; terminarCarrera(); mostrar('sala'); cargado(); musica('menu'); pintarSala();
  const id = PISTAS.some((p) => p.id === sala.op.pista) ? sala.op.pista : garaje?.pista?.id || 'costanera'; armarGaraje(id).then(() => { if (pantalla === 'sala') pintarEscenaSala(); });
}
let firma = '';
function pintarEscenaSala() { const l = sala.jugadores.map((j) => ({ id: j.id, piloto: j.piloto, kart: j.kart, color: j.color, listo: j.listo })), f = JSON.stringify(l) + garaje?.modo + garaje?.pista?.id; if (f !== firma || garaje?.modo !== 'sala') { firma = f; garaje?.mostrar('sala', l); } }
const REGLAS = [['modo', 'Modo', [['carrera', 'Una carrera'], ['copa', 'Copa de 4']]], ['cilindrada', 'Velocidad', [['tranqui', 'Tranqui'], ['normal', 'Normal'], ['rapido', 'A fondo']]], ['corredores', 'Corredores', [[1, 'Solo'], [4, '4'], [8, '8'], [12, '12']]], ['dificultad', 'Rivales', [['facil', 'Fáciles'], ['normal', 'Normales'], ['dificil', 'Difíciles']]], ['vueltas', 'Vueltas', [[2, '2'], [3, '3'], [5, '5']]], ['poderes', 'Poderes', [[true, 'Sí'], [false, 'No']]]];
function pintarSala() {
  const s = sala, mio = s.jugadores.find((j) => j.id === miId), anfi = s.anfitrion === miId, abre = s.abierta, copa = s.op.modo === 'copa';
  $('verCodigo').textContent = s.codigo; $('cuantos').textContent = `${s.jugadores.length} de ${s.max}`;
  $('listaSala').replaceChildren(...s.jugadores.map((j) => { const li = h('li', img(FOTOS.piloto[j.piloto]), h('div', h('b', j.nombre), h('small', j.bot ? `${kartDe(j.kart).nombre} · compu` : kartDe(j.kart).nombre)), j.bot ? null : abre ? h(`span.marca${j.listo ? '.si' : ''}`, j.listo ? 'Listo' : 'Eligiendo') : j.id === s.anfitrion ? h('span.marca.anfi', 'Anfitrión') : null); li.style.setProperty('--c', j.color); if (j.id === miId) li.classList.add('yo'); return li; }));
  $('tituloPista').textContent = copa ? 'Las cuatro pistas de la copa' : abre || !anfi ? 'Votá la pista' : 'Elegí la pista';
  $('pistas').replaceChildren(...PISTAS.map((p, i) => {
    const votos = s.jugadores.filter((j) => j.voto === p.id), b = h('button', h('b', copa ? `${i + 1}. ${p.nombre}` : p.nombre), h('div.votos', ...votos.slice(0, 5).map((j) => img(FOTOS.piloto[j.piloto], j.nombre)))); b.type = 'button'; b.style.backgroundImage = `url(img/${p.id}.jpg)`; b.setAttribute('aria-pressed', !copa && (abre ? mio?.voto === p.id : s.op.pista === p.id || mio?.voto === p.id)); b.disabled = copa;
    b.onclick = () => { sfx.boton(); if (anfi && !abre) red.mandar({ t: 'opciones', op: { pista: s.op.pista === p.id ? 'votar' : p.id } }); else red.mandar({ t: 'voto', pista: p.id }); }; return b;
  }));
  $('reglas').replaceChildren(...REGLAS.map(([k, n, ops]) => { const g = h('div.opc'); for (const [v, t] of ops) { const b = h('button', t); b.type = 'button'; b.setAttribute('aria-pressed', s.op[k] === v); b.disabled = !anfi || abre; b.onclick = () => { sfx.boton(); red.mandar({ t: 'opciones', op: { [k]: v } }); }; g.append(b); } return h('div.regla', h('span', n), g); }));
  const l = $('btnListo'); l.firstChild.textContent = abre ? (mio?.listo ? 'Esperá, no' : '¡Listo!') : '¡A correr!'; l.disabled = !abre && !anfi; l.onclick = () => { sfx.boton(); red.mandar(abre ? { t: 'listo', si: !mio?.listo } : { t: 'empezar' }); };
  reloj1(); pintarEscenaSala();
}
function reloj1() { if (pantalla !== 'sala' || !sala) return; const s = sala, f = s.sale ? Math.max(0, Math.ceil((s.sale - red.ahora()) / 1000)) : 0; $('avisoSala').textContent = s.abierta ? (s.sale ? `Sale en ${f}` : '') : s.anfitrion === miId ? (s.jugadores.filter((j) => !j.bot).length < 2 ? 'Pasales el código a tus amigos, o largá ya' : 'Cuando estén todos, largá') : 'Esperando que larguen la carrera'; }
setInterval(reloj1, 250);
$('btnCopiar').onclick = async () => { const u = `${location.origin}${location.pathname}?sala=${sala.codigo}`; let ok = false; try { await navigator.clipboard.writeText(u); ok = true; } catch { /* sin permiso: se muestra */ } $('btnCopiar').querySelector('i').textContent = ok ? '¡Copiado!' : u; setTimeout(() => { $('btnCopiar').querySelector('i').textContent = 'Copiar enlace'; }, ok ? 1600 : 9000); };
$('btnTaller').onclick = () => { sfx.boton(); $('modalTaller').hidden = false; };

// ---------- carrera ----------
let numero = 0;
async function iniciarCarrera(info, foto = null) {
  const n = ++numero; res = null; terminarCarrera(); armando++; garaje?.soltar(); garaje = null; firma = '';
  mostrar('carga'); pantalla = 'carga'; musica(null); const d = defPista(info.pista);
  cargando(d.nombre, info.copa ? `Copa, carrera ${info.copa.n + 1} de ${info.copa.de}` : `${info.vueltas} vueltas`);
  nivel = nivelInicial(render.getContext()); calidad = NIVELES[nivel]; ritmo = new Ritmo(render, nivel); tam();
  const c = carrera = new Carrera({ render, red, info, yo: miId, foto, nivel, calidad, hud, entrada });
  await new Promise((r) => setTimeout(r, 30)); // deja que se vea la pantalla de carga
  try { await c.cargar(barra); } catch (e) { console.error(e); if (n === numero) volverAlMenu('No se pudo cargar la pista. Probá de nuevo.'); return; }
  if (n !== numero || carrera !== c) { c.soltar(); return; }
  if (foto?.llegaron) for (const l of foto.llegaron) { const r = c.karts.find((k) => k.id === l.id); if (r) r.llego = l.lugar; }
  red.mandar({ t: 'cargue', n: info.n }); mostrar('carrera'); cargado(); if (c.larga && red.ahora() > c.larga) musica(info.pista);
}
function terminarCarrera() { if (carrera) { const c = carrera; carrera = null; numero++; if (c.lista) c.soltar(); else c.muerta = true; } }

// ---------- resultados ----------
function verResultados(m) {
  res = m; const id = m.pista; terminarCarrera(); mostrar('resultados'); cargado(); musica('menu');
  const i = m.tabla.findIndex((x) => x.id === miId), fin = m.copa?.ultima, tabla = fin ? m.tabla.slice().sort((a, b) => b.puntos - a.puntos) : m.tabla, l = fin ? tabla.findIndex((x) => x.id === miId) : i;
  $('rTitulo').textContent = l < 0 ? 'Resultados' : l === 0 ? (fin ? '¡Ganaste la copa!' : '¡Ganaste!') : `${l + 1}.º puesto`;
  $('rSub').textContent = m.copa ? (fin ? 'Tabla final de la copa' : `${defPista(id).nombre}. Carrera ${m.copa.n + 1} de ${m.copa.de}`) : defPista(id).nombre;
  $('rTabla').replaceChildren(...tabla.map((x, k) => { const li = h('li', h('b', String(k + 1)), img(FOTOS.piloto[x.piloto]), h('span', x.nombre), h('time', fin ? '' : x.tiempo ? reloj(x.tiempo, 2) : 'No llegó'), m.copa ? h('em', fin ? `${x.puntos} pts` : `+${x.suma}`) : h('em', '')); li.style.setProperty('--c', x.color); li.style.setProperty('--i', k); if (x.id === miId) li.classList.add('yo'); return li; }));
  pintarPavos(); const b = $('btnSeguir'); b.disabled = false; b.firstChild.textContent = m.copa && !fin ? 'Siguiente pista' : 'Seguir'; b.onclick = () => { sfx.boton(); b.disabled = true; b.firstChild.textContent = 'Esperando al resto'; red.mandar({ t: 'seguir' }); };
  armarGaraje(id).then(() => { if (pantalla === 'resultados' && res === m) garaje.mostrar('podio', tabla.slice(0, 3)); });
  if (l === 0) sfx.gana();
}
function pintarPavos() { const p = $('rPavos'); p.hidden = !pavos; if (!pavos) return; p.textContent = pavos.ganados > 0 ? `+${pavos.ganados} pavos: ${(pavos.detalle || []).map(([t, n]) => `${t} ${n}`).join(', ')}` : pavos.tope ? 'Llegaste al tope de pavos de hoy' : ''; p.hidden = !p.textContent; if (pavos.ganados > 0) sfx.pavos(); }
setInterval(() => { if (pantalla === 'resultados' && res) $('rSigue').textContent = `${res.copa && !res.copa.ultima ? 'La próxima pista' : 'La sala'} en ${Math.max(0, Math.ceil((res.sigue - red.ahora()) / 1000))}`; }, 250);

// ---------- pausa y opciones ----------
const modales = ['pausa', 'opciones', 'modalTaller'];
function cerrarModales() { for (const m of modales) $(m).hidden = true; }
for (const m of modales) $(m).addEventListener('click', (e) => { if (e.target === $(m) || e.target.closest('[data-cerrar]')) { $(m).hidden = true; sfx.boton(); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && pantalla !== 'carrera') cerrarModales(); });
entrada.al = () => { const a = modales.some((m) => !$(m).hidden); cerrarModales(); if (!a) $('pausa').hidden = false; };
$('tPausa').onclick = () => entrada.al('pausa'); $('pOpciones').onclick = () => { $('pausa').hidden = true; $('opciones').hidden = false; }; $('pSalir').onclick = () => volverAlMenu();
$('btnOpciones').onclick = $('btnOpciones2').onclick = () => { sfx.boton(); $('opciones').hidden = false; };
$('oEfectos').value = volumen.efectos; $('oMusica').value = volumen.musica; $('oCalidad').value = elegida();
$('oEfectos').oninput = (e) => { ponerVolumen('efectos', Number(e.target.value)); }; $('oEfectos').onchange = () => sfx.listo(); $('oMusica').oninput = (e) => ponerVolumen('musica', Number(e.target.value));
$('oCalidad').onchange = (e) => { elegir(e.target.value); if (e.target.value === 'auto') try { localStorage.removeItem('kz-calidad-auto'); } catch { /* nada */ } nivel = nivelInicial(render.getContext()); if (!carrera) { calidad = NIVELES[nivel]; ritmo = new Ritmo(render, nivel); tam(); const id = garaje?.pista?.id || 'costanera', p = garaje?.pedido; garaje?.soltar(); garaje = null; armarGaraje(id).then(() => p && garaje.mostrar(...p)); } };
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, despertar);
entrada.tactil($('tactil'));
window.KZ = { get carrera() { return carrera; }, get sala() { return sala; }, get garaje() { return garaje; }, red, render, entrada, get pantalla() { return pantalla; }, get nivel() { return nivel; }, detectar }; // para las pruebas

// ---------- arranque ----------
(async () => {
  cargando('KARTAZO', 'Calentando motores');
  await sacarFotos(render, (v) => barra(v * 0.6)); tam();
  taller($('tallerMenu'), escenaMenu); taller($('tallerSala'), () => red.mandar({ t: 'elegir', piloto: yo.piloto, kart: yo.kart })); pintarTalleres();
  montarCuenta($('cuentaMenu')); montarCuenta($('invitar'), { soloAmigos: true, texto: 'Invitar amigos' });
  const cod = (Q.get('sala') || '').toUpperCase(); if (cod) $('codigo').value = cod;
  await sesion.lista; $('campoNombre').hidden = !!sesion.cuenta; barra(0.7);
  if (cod && Q.has('amigo') && sesion.cuenta) return entrar({ t: 'unirse', codigo: cod }); // vino desde una invitación
  await armarGaraje('costanera'); barra(1); escenaMenu(); mostrar('menu'); cargado(); musica('menu');
})().catch((e) => { console.error(e); $('cargaTexto').textContent = 'No se pudo cargar el juego. Recargá la página.'; });
