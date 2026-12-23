// Botón de cuenta y amigos, igual en la portada y en todos los juegos.
//
//   montarCuenta(elemento)                       usuario, pavos y amigos (o "Entrar" si es invitado)
//   montarCuenta(elemento, { soloAmigos: true }) nada más el botón de amigos (el battle royale ya muestra lo demás)
//   montarCuenta(elemento, { soloAmigos: true, texto: 'Invitar amigos' })   a todo el ancho, para la sala
//   abrirLogin('entrar' | 'crear')               la ventana para entrar o crear la cuenta
//   abrirCambiarClave()                          la ventana para cambiar la contraseña
//
// Se puede montar en varios lugares (el menú y la sala). Mientras no se ve ninguno (en plena partida) no pregunta nada
// al servidor ni muestra invitaciones.
import { sesion } from './sesion.js';

const CADA_MS = 15_000;
const fmt = (n) => Number(n || 0).toLocaleString('es-AR');
const montados = new Set();
let datos = null, reloj = 0, pidiendo = false, aviso = '', avisoMal = false, porSacar = null;
const avisadas = new Set(); // invitaciones que ya se mostraron

/** Un elemento: h('button.c-boton', { onclick }, 'texto', otro) */
function h(que, props = {}, ...hijos) {
  const [tag, ...clases] = que.split('.'), el = document.createElement(tag);
  el.className = clases.join(' ');
  for (const [k, v] of Object.entries(props)) if (k in el) el[k] = v; else el.setAttribute(k, v);
  el.append(...hijos.filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
const pavo = () => h('i.c-pavo', { 'aria-hidden': 'true' });
const svg = (d) => { const e = h('span.c-icono', { 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`; return e; };
const AMIGOS = 'M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM2 20v-1c0-3 3-5 7-5s7 2 7 5v1ZM16 5a3.5 3.5 0 1 1 0 7ZM18 20v-1c0-2-.8-3.6-2-4.8 3.5 0 6 1.8 6 4.8v1Z';

if (!document.querySelector('link[data-cuenta]')) {
  document.head.append(h('link', { rel: 'stylesheet', href: new URL('./cuenta.css', import.meta.url).href, 'data-cuenta': '' }));
}

// ---------- ventana para entrar ----------
let login = null;
export function abrirLogin(modo = 'entrar') {
  const crear = modo === 'crear';
  ventana({
    titulo: crear ? 'Crear cuenta' : 'Entrar', boton: crear ? 'Crear cuenta' : 'Entrar',
    nota: crear ? 'Una sola cuenta para todos los juegos: tus pavos, tus skins y tus amigos. No pide mail.' : 'Es la misma cuenta en todos los juegos.',
    campos: [['Usuario', { name: 'usuario', autocomplete: 'username', maxLength: 16, spellcheck: false, autocapitalize: 'none' }],
      ['Contraseña', { name: 'clave', type: 'password', autocomplete: crear ? 'new-password' : 'current-password', maxLength: 200 }]],
    enviar: (usuario, clave) => sesion[crear ? 'registrar' : 'entrar'](usuario.trim(), clave),
    links: [[crear ? 'Ya tengo cuenta' : 'Crear una cuenta nueva', () => abrirLogin(crear ? 'entrar' : 'crear')], ['Seguir como invitado', cerrarLogin]],
  });
}
/** Cambiar la contraseña propia. Cierra la sesión en las demás compus. */
export function abrirCambiarClave() {
  ventana({
    titulo: 'Cambiar contraseña', boton: 'Cambiar contraseña', nota: 'Se cierra tu sesión en las demás compus.',
    campos: [['Contraseña actual', { name: 'actual', type: 'password', autocomplete: 'current-password', maxLength: 200 }],
      ['Contraseña nueva', { name: 'nueva', type: 'password', autocomplete: 'new-password', maxLength: 200 }]],
    enviar: (actual, nueva) => sesion.api('clave', { actual, nueva }),
    links: [['Cancelar', cerrarLogin]],
  });
}
function ventana({ titulo, nota, campos, boton, enviar, links }) {
  cerrarLogin();
  const antes = document.activeElement, entradas = campos.map(([, props]) => h('input', props));
  const error = h('p.c-error', { role: 'alert' }), ok = h('button.c-principal', { type: 'submit' }, boton);
  const form = h('form.c-ventana', { role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo, noValidate: true,
    async onsubmit(e) {
      e.preventDefault();
      error.textContent = '';
      ok.disabled = true;
      const j = await enviar(...entradas.map((x) => x.value));
      ok.disabled = false;
      if (j.ok) cerrarLogin(); else error.textContent = j.error || 'No se pudo. Probá de nuevo.';
    } },
  h('h2', {}, titulo), h('p.c-nota', {}, nota), ...campos.map(([texto], i) => h('label', {}, texto, entradas[i])), error, ok,
  ...links.map(([texto, onclick]) => h('button.c-link', { type: 'button', onclick }, texto)));
  login = h('div.c-capa', { onpointerdown: (e) => { if (e.target === login) cerrarLogin(); } }, form);
  login.volver = antes;
  aislar(login, cerrarLogin);
  document.body.append(login);
  entradas[0].focus();
}
function cerrarLogin() { if (!login) return; const v = login.volver; login.remove(); login = null; if (v?.isConnected) v.focus(); }

// Lo que se escribe acá no le llega al juego; Escape cierra
function aislar(el, cerrar) {
  for (const ev of ['keydown', 'keyup', 'keypress']) el.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') cerrar(); });
}

// ---------- panel de amigos ----------
let panel = null;
const campo = h('input', { placeholder: 'Nombre de usuario', 'aria-label': 'Nombre de usuario de tu amigo', maxLength: 16, spellcheck: false, autocomplete: 'off', autocapitalize: 'none' });
const formulario = h('form.c-agregar', { async onsubmit(e) {
  e.preventDefault();
  if (!campo.value.trim()) return campo.focus();
  if (await hacer('pedir', campo.value)) campo.value = '';
} }, campo, h('button.c-principal', { type: 'submit' }, 'Agregar'));
const estado = h('p.c-aviso', { role: 'status' }), cuerpo = h('div.c-listas');

function abrirPanel() {
  if (!sesion.cuenta) return abrirLogin('entrar');
  if (panel) return cerrarPanel();
  const antes = document.activeElement;
  panel = h('aside.c-panel', { role: 'dialog', 'aria-label': 'Amigos' },
    h('header', {}, h('h2', {}, 'Amigos'), h('button.c-cerrar', { type: 'button', 'aria-label': 'Cerrar', onclick: cerrarPanel }, '×')),
    formulario, estado, cuerpo);
  panel.volver = antes;
  aislar(panel, cerrarPanel);
  aviso = ''; porSacar = null;
  document.body.append(panel);
  dibujarPanel();
  campo.focus();
  pedir();
}
function cerrarPanel() { if (!panel) return; const v = panel.volver; panel.remove(); panel = null; if (v?.isConnected) v.focus(); }
document.addEventListener('pointerdown', (e) => {
  if (panel && !panel.contains(e.target) && !login?.contains(e.target) && !e.target.closest?.('.c-cuenta, .c-invitacion')) cerrarPanel();
});

function fila(nombre, detalle, clase, ...botones) {
  return h(`li.c-fila${clase}`, {}, h('span.c-punto', { 'aria-hidden': 'true' }), h('div.c-quien', {}, h('b', {}, nombre), detalle && h('small', {}, detalle)), h('div.c-acciones', {}, ...botones));
}
const boton = (texto, accion, nombre, clase = '') => h(`button.c-chico${clase}`, { type: 'button', 'aria-label': `${texto} ${nombre}`, onclick: () => hacer(accion, nombre) }, texto);
const irA = (lugar, clase = 'c-principal') => h(`a.${clase}`, { href: lugar.ruta }, 'Unirme');
const juntos = (l) => l && datos.lugar && l.sala === datos.lugar.sala && l.juego === datos.lugar.juego;

function dibujarPanel() {
  if (!panel) return;
  estado.textContent = aviso;
  estado.classList.toggle('mal', avisoMal);
  if (!datos) { cuerpo.replaceChildren(h('p.c-nota', {}, 'Buscando a tus amigos…')); return; }
  const foco = document.activeElement?.closest('.c-listas') ? document.activeElement.getAttribute('aria-label') : null;
  const seccion = (titulo, filas) => filas.length > 0 && h('section', {}, h('h3', {}, titulo), h('ul', {}, ...filas));
  const amigo = (a) => {
    const { usuario, lugar, conectado } = a;
    const detalle = juntos(lugar) ? 'En tu sala' : lugar ? `En una sala de ${lugar.nombre}` : conectado ? 'Conectado' : 'Desconectado';
    if (porSacar === usuario) {
      return fila(usuario, '¿Lo sacás de tus amigos?', '', boton('Sacar', 'sacar', usuario, '.peligro'),
        h('button.c-chico', { type: 'button', 'aria-label': `No sacar ${usuario}`, onclick: () => { porSacar = null; dibujarPanel(); } }, 'No'));
    }
    return fila(usuario, detalle, lugar ? '.jugando' : conectado ? '.conectado' : '',
      lugar?.entra && !juntos(lugar) && irA(lugar, 'c-chico.c-unirme'),
      conectado && datos.lugar && !juntos(lugar) && boton('Invitar', 'invitar', usuario),
      h('button.c-chico.c-sacar', { type: 'button', title: 'Sacar de amigos', 'aria-label': `Sacar a ${usuario} de amigos`, onclick: () => { porSacar = usuario; dibujarPanel(); } }, '×'));
  };
  const partes = [
    seccion('Te invitaron', datos.invitaciones.map((i) => fila(i.usuario, `A jugar ${i.lugar.nombre}`, '.jugando', i.lugar.entra && irA(i.lugar, 'c-chico.c-unirme'), boton('No', 'descartar', i.usuario)))),
    seccion('Quieren ser tus amigos', datos.recibidas.map((n) => fila(n, '', '.pedido', boton('Aceptar', 'aceptar', n, '.c-unirme'), boton('Rechazar', 'sacar', n)))),
    seccion(`Tus amigos (${datos.amigos.length})`, datos.amigos.map(amigo)),
    seccion('Esperando que acepten', datos.enviadas.map((n) => fila(n, '', '', boton('Cancelar', 'sacar', n)))),
  ].filter(Boolean);
  if (!datos.amigos.length) partes.push(h('p.c-nota', {}, 'Todavía no tenés amigos acá. Escribí el nombre de usuario de alguien y, cuando acepte, vas a ver en qué juego está y te vas a poder unir a su sala.'));
  cuerpo.replaceChildren(...partes);
  if (foco) [...cuerpo.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === foco)?.focus();
}

async function hacer(accion, nombre) {
  const j = await sesion.api(`amigos/${accion}`, { usuario: nombre });
  porSacar = null;
  aviso = j.ok ? j.aviso || '' : j.error || 'No se pudo. Probá de nuevo.';
  avisoMal = !j.ok;
  if (j.ok) recibir(j); else dibujarPanel();
  return j.ok;
}

// ---------- al día ----------
const seVe = () => !document.hidden && [...montados].some((m) => m.el.isConnected && m.el.offsetParent !== null);
async function pedir() {
  clearTimeout(reloj);
  reloj = setTimeout(pedir, CADA_MS);
  if (pidiendo || !sesion.cuenta || !(seVe() || panel)) return;
  pidiendo = true;
  const de = sesion.token, j = await sesion.api('amigos');
  pidiendo = false;
  if (j.ok && de === sesion.token) recibir(j);
}
function recibir(j) {
  datos = j;
  for (const m of montados) m.contar();
  dibujarPanel();
  dibujarInvitacion();
}

// Cartel cuando un amigo invita: uno por vez, abajo a la derecha
let cartel = null;
function dibujarInvitacion() {
  const inv = !panel && seVe() && datos?.invitaciones.find((i) => i.lugar.entra && !avisadas.has(i.id) && !location.search.includes(`sala=${i.lugar.sala}`)); // si vino por ese link, ya sabe
  if (cartel?.id === inv?.id) return;
  cartel?.el.remove();
  cartel = null;
  if (!inv) return;
  const el = h('div.c-invitacion', { role: 'alert' }, h('p', {}, h('b', {}, inv.usuario), ` te invitó a jugar ${inv.lugar.nombre}`),
    h('div.c-acciones', {}, irA(inv.lugar, 'c-chico.c-unirme'), h('button.c-chico', { type: 'button', onclick: () => { avisadas.add(inv.id); hacer('descartar', inv.usuario); } }, 'Ahora no')));
  cartel = { id: inv.id, el };
  document.body.append(el);
}

// ---------- el botón ----------
export function montarCuenta(donde, { soloAmigos = false, texto = 'Amigos' } = {}) {
  const el = h(`div.c-cuenta${texto !== 'Amigos' ? '.c-ancha' : ''}`), numero = h('b.c-numero'), pavos = h('b');
  const amigos = h('button.c-boton.c-amigos', { type: 'button', title: 'Amigos', onclick: abrirPanel }, svg(AMIGOS), h('span', {}, texto), numero);
  let menu = null;
  const cerrarMenu = () => { menu?.remove(); menu = null; };
  function abrirMenu() {
    if (menu) return cerrarMenu();
    const c = sesion.cuenta;
    menu = h('div.c-menu', {}, h('p.c-nota', {}, 'Tu cuenta vale en todos los juegos.'),
      h('div.c-historial', {}, ...(c.historial || []).slice(0, 6).map((x) => h('div', {}, h('span', {}, x.texto), x.pavos ? h(`b${x.pavos > 0 ? '.mas' : ''}`, {}, `${x.pavos > 0 ? '+' : ''}${fmt(x.pavos)}`) : null))),
      h('button.c-chico', { type: 'button', onclick: () => { cerrarMenu(); abrirCambiarClave(); } }, 'Cambiar contraseña'),
      h('button.c-chico', { type: 'button', onclick: () => { cerrarMenu(); sesion.salir(); } }, 'Cerrar sesión'));
    el.append(menu);
  }
  document.addEventListener('pointerdown', (e) => { if (menu && !el.contains(e.target)) cerrarMenu(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu) { e.stopPropagation(); cerrarMenu(); } });

  const m = { el, contar() {
    const n = datos ? datos.recibidas.length + datos.invitaciones.length : 0, conectados = datos ? datos.amigos.filter((a) => a.conectado).length : 0;
    numero.textContent = n || conectados || '';
    numero.classList.toggle('nuevo', n > 0);
    amigos.setAttribute('aria-label', `${texto}${conectados ? `, ${conectados} conectados` : ''}${n ? `, ${n} sin responder` : ''}`);
  } };
  function dibujar(c) {
    cerrarMenu();
    if (soloAmigos) el.replaceChildren(...(c ? [amigos] : []));
    else if (c) {
      pavos.textContent = fmt(c.pavos);
      el.replaceChildren(h('span.c-pavos', { title: 'Pavos' }, pavo(), pavos), amigos, h('button.c-boton.c-usuario', { type: 'button', title: 'Tu cuenta', onclick: abrirMenu }, c.usuario));
    } else el.replaceChildren(h('button.c-boton', { type: 'button', onclick: () => abrirLogin('entrar') }, 'Entrar'), h('button.c-principal', { type: 'button', onclick: () => abrirLogin('crear') }, 'Crear cuenta'));
    m.contar();
  }
  montados.add(m);
  donde.append(el);
  sesion.lista.then(() => { dibujar(sesion.cuenta); sesion.alCambiar(dibujar); if (montados.size === 1 || !datos) pedir(); });
  return el;
}

let quien = null;
sesion.alCambiar((c) => {
  if (c?.usuario === quien) return;
  quien = c?.usuario; // otra cuenta (o ninguna): lo que había de la anterior se borra
  datos = null;
  if (!c) cerrarPanel();
  cartel?.el.remove(); cartel = null;
  for (const m of montados) m.contar();
  if (c) pedir();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) pedir(); });
