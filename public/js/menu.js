// Menú principal con cuentas: entrar / crear cuenta / invitado, pavos, tienda diaria con reroll, casillero (equipar y
// vender), cajas con ruleta, apuestas (cara o cruz y contrato) y el panel de la cuenta admin.
// Todo lo que cambia pavos o skins lo decide el servidor (servidor/api.js + servidor/cuentas.js): acá solo se muestra.
//   iniciarMenu()            arma todo (después de loadAssets)
//   sesion.token / .cuenta   para mandar el token al entrar a una sala
//   ponerCuenta(c)           cuando el servidor avisa por WebSocket que cambió la cuenta
//   avisoPavos(m)            cartel "+N pavos" al terminar la partida
//   abrirSobreSala()         abre el casillero arriba de la sala de espera
//   salaEnVitrina(lista)     los jugadores de la sala de espera, para mostrarlos en 3D en el fondo de la sala
//   Tienda pirata (pirata.js): con un acceso sin reclamar se abre la pantalla de "acceso desbloqueado" al volver al menú
//   o a la sala; con uno activo la tienda muestra todo GRATIS y cuánto falta.
//   fotoSkin(id)             la miniatura de una skin (la usa la ruleta de bailes de la partida)
import { SKINS, SKIN, RAREZAS, TIPOS, ORDEN_TIPOS, OPCIONALES, EQUIPO_INICIAL, RANURAS_BAILE, precio, vendible, puesta as estaPuesta } from './skins.js';
import { CAJAS, CAJA, probabilidades, poolCaja, MONEDA, CONTRATO, PAVOS_INICIALES, precioVenta } from './tienda.js';
import { crearVitrina } from './vitrina.js';
import { iconoPirata, pantallaDesbloqueo, faltaPirata } from './pirata.js';
import { DESAFIO, BONO_DESAFIOS } from './desafios.js';
import { dibujoCaja } from './cajasDibujo.js';
import { ICONOS } from './hud.js';
import { sfx } from './audio.js';
import { sesion as comun } from '../cuenta/sesion.js'; // la misma sesión que la portada y los demás juegos
import { montarCuenta, abrirCambiarClave } from '../cuenta/panel.js';
import { abierto as configAbierta } from './configuracion.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n || 0).toLocaleString('es-AR');
function guardado(k, v) {
  try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sin almacenamiento */ }
  return null;
}

let cuenta = null;
let vitrina = null;
let pestana = 'jugar';
let monto = 100;          // lo último que se apostó y de qué lado quedó la moneda (se conservan al redibujar)
let ladoMoneda = 'cara';
let tirando = false;
let seleccion = null;      // id de la skin elegida (se prueba en la vitrina)
let tipoCasillero = 'personaje';
let ranuraBaile = null;   // lugar de la ruleta de bailes elegido en el casillero (null = el primero libre)
let elegidasContrato = [];
let adminSel = null;
let colorJugador = '#ff5a5f';
let pirataRecibida = 0;     // performance.now() cuando llegó cuenta.pirata.queda (para la cuenta regresiva)
export const sesion = { get token() { return comun.token; }, get cuenta() { return cuenta; } };
const oyentes = [];
export function alCambiarCuenta(fn) { oyentes.push(fn); }
// la miniatura de una skin (la de la tienda): la usa la ruleta de bailes en la partida
export const fotoSkin = (id) => (vitrina ? vitrina.foto(id) : Promise.resolve(''));

// ---------- API ----------
async function api(ruta, cuerpo, { diferir = false } = {}) {
  const j = await comun.api(ruta, cuerpo);
  if (j.cuenta && !diferir) ponerCuenta(j.cuenta);
  return j;
}

// ---------- cuenta ----------
export function ponerCuenta(c) {
  const antes = cuenta;
  cuenta = c;
  pirataRecibida = performance.now();
  const pav = $('mPavos');
  pav.classList.toggle('hidden', !c);
  $('btnCuenta').querySelector('span').textContent = c ? c.usuario : 'Entrar';
  $('btnCuenta').classList.toggle('logueado', !!c);
  document.querySelector('[data-p="admin"]').classList.toggle('hidden', !c?.admin);
  const nombre = $('name');
  if (c) { nombre.value = c.usuario; nombre.readOnly = true; nombre.title = 'Jugás con el nombre de tu cuenta'; } else { nombre.readOnly = false; nombre.title = ''; }
  dibujarPerfil();
  if (c) contarPavos(antes ? antes.pavos : c.pavos, c.pavos);
  if (!antes || !c || JSON.stringify(antes.equipo) !== JSON.stringify(c.equipo)) vitrina?.mostrar(c ? c.equipo : EQUIPO_INICIAL, colorJugador);
  if (!c && pestana === 'admin') abrir('jugar');
  document.querySelector('#pestanas [data-p="tienda"]').classList.toggle('pirata', !!(c?.pirata?.activa || c?.pirata?.fichas));
  dibujar();
  for (const f of oyentes) f(c);
  comun.poner(c);
  revisarPirata();
}

// ---------- tienda pirata ----------
const pirataActiva = () => !!cuenta?.pirata?.activa && pirataQueda() > 0;
const pirataQueda = () => (cuenta?.pirata ? cuenta.pirata.queda - (performance.now() - pirataRecibida) : 0);
const dePirata = (id) => !!cuenta?.pirata?.reclamadas?.includes(id);
let pantallaPirataAbierta = false;
// Si hay un acceso nuevo sin reclamar y se ve el menú o la sala (no en la partida), se muestra la pantalla una vez.
function revisarPirata() {
  const p = cuenta?.pirata;
  if (!p || pantallaPirataAbierta) return;
  const clave = `sf-pirata-visto-${cuenta.usuario.toLowerCase()}`;
  const visto = Number(guardado(clave)) || 0;
  if (p.fichas < visto) guardado(clave, String(p.fichas));
  if (p.fichas <= visto) return;
  const fuera = (id) => $(id).classList.contains('hidden');
  if (fuera('menu') && fuera('lobby')) return; // en la partida: se muestra al volver
  guardado(clave, String(p.fichas));
  abrirPirata();
}
function abrirPirata() {
  if (!cuenta?.pirata?.fichas || pantallaPirataAbierta) return;
  pantallaPirataAbierta = true;
  pantallaDesbloqueo(cuenta, {
    reclamar: () => api('tienda/pirata', {}),
    alTerminar: (irATienda) => {
      pantallaPirataAbierta = false;
      if (!irATienda) return;
      if ($('menu').classList.contains('hidden')) abrirSobreSala();
      abrir('tienda');
    },
  });
}


let animPavos = 0;
function contarPavos(de, a) {
  const b = $('mPavos').querySelector('b');
  cancelAnimationFrame(animPavos);
  if (de === a) { b.textContent = fmt(a); return; }
  $('mPavos').classList.remove('sube', 'baja');
  void $('mPavos').offsetWidth;
  $('mPavos').classList.add(a > de ? 'sube' : 'baja');
  if (a > de) sfx.moneda();
  const t0 = performance.now(), dur = 700;
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    b.textContent = fmt(Math.round(de + (a - de) * (1 - (1 - k) ** 3)));
    if (k < 1) animPavos = requestAnimationFrame(paso);
  };
  animPavos = requestAnimationFrame(paso);
}

// ---------- quién sos (pestaña Jugar): nivel y números de la cuenta ----------
// El nivel es solo para mostrar: sale de las partidas, eliminaciones, victorias y desafíos que ya guarda la cuenta.
export function nivelDe(st = {}) {
  let xp = (st.partidas || 0) * 40 + (st.kills || 0) * 25 + (st.victorias || 0) * 150 + (st.xp || 0), nivel = 1, falta = 120;
  while (xp >= falta) { xp -= falta; nivel++; falta = Math.min(600, 120 + (nivel - 1) * 30); }
  return { nivel, xp, falta };
}
function dibujarPerfil() {
  const n = $('mNivel'), el = $('jCuenta');
  n.classList.toggle('hidden', !cuenta);
  $('jNivel').parentElement.classList.toggle('hidden', !cuenta);
  dibujarDesafios();
  dibujarDestacada();
  if (!cuenta) {
    el.innerHTML = `<div class="j-invitado"><span>Estás como invitado. Con una cuenta arrancás con ${fmt(PAVOS_INICIALES)} pavos, ganás más en cada partida y guardás tus skins.</span><button type="button" class="chico">Crear cuenta</button></div>`;
    el.querySelector('button').onclick = () => mostrarLogin('crear');
    return;
  }
  const st = cuenta.stats || {}, { nivel, xp, falta } = nivelDe(st);
  n.textContent = $('jNivel').textContent = nivel;
  n.title = `Nivel ${nivel}`;
  el.innerHTML = `<div class="j-xp"><i style="transform:scaleX(${(xp / falta).toFixed(3)})"></i></div>
    <div class="j-xptxt"><span>${fmt(xp)} de ${fmt(falta)} XP</span><span>Nivel ${nivel + 1}</span></div>
    <div class="j-numeros"><span><b>${fmt(st.victorias)}</b>Victorias</span><span><b>${fmt(st.kills)}</b>Eliminaciones</span><span><b>${fmt(st.partidas)}</b>Partidas</span></div>`;
}

// ---------- desafíos del día (servidor/desafios.js) ----------
// cuánto falta para que cambien la tienda y los desafíos: "5 h 12 min"
function faltaPara(cambia) {
  const min = Math.max(0, Math.ceil((cambia - (Date.now() + comun.desfase)) / 60000));
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}
function dibujarDesafios() {
  const el = $('jDesafios'), d = cuenta?.desafios;
  el.classList.toggle('hidden', !d);
  if (!d) return;
  const hechos = d.lista.filter((x) => x.n >= DESAFIO[x.id]?.meta).length;
  el.innerHTML = `<div class="j-tit"><h3>Desafíos del día</h3><span title="A esa hora cambian">${faltaPara(d.cambia)}</span></div>
    ${d.lista.map((x) => {
      const def = DESAFIO[x.id];
      if (!def) return '';
      const listo = x.n >= def.meta;
      return `<div class="j-desafio n${def.nivel}${listo ? ' listo' : ''}"><i class="ico">${ICONOS[def.icono] || ''}</i>
        <div><b>${esc(def.texto)}</b>${listo ? '<small>Cumplido</small>' : `<span class="j-avance"><i style="transform:scaleX(${(x.n / def.meta).toFixed(3)})"></i></span><small>${fmt(x.n)} de ${fmt(def.meta)}</small>`}</div>
        <span class="j-premio">${listo ? '✔' : precioHtml(def.pavos)}</span></div>`;
    }).join('')}
    <div class="j-bono${d.bono ? ' listo' : ''}"><span>${d.bono ? '¡Los tres cumplidos!' : `Los tres: ${hechos} de ${d.lista.length}`}</span>${d.bono ? '' : `<span>+${precioHtml(BONO_DESAFIOS)}</span>`}</div>`;
}
/** El servidor avisó que un desafío avanzó en la partida: { id, n } */
export function avanzoDesafio({ id, n }) {
  const x = cuenta?.desafios?.lista.find((y) => y.id === id);
  if (x) { x.n = n; dibujarDesafios(); }
}
// lo más llamativo de la tienda de hoy que todavía no tenés: lleva a su ficha
function dibujarDestacada() {
  const el = $('jDestacada'), t = cuenta?.tienda;
  const id = t && [...t.destacados, ...t.diarios].filter((x) => !tiene(x)).sort((a, b) => (SKIN[b].tipo === 'personaje') - (SKIN[a].tipo === 'personaje') || SKIN[b].rareza - SKIN[a].rareza)[0];
  el.classList.toggle('hidden', !id);
  if (!id || el.dataset.id === id) return;
  const s = SKIN[id];
  el.dataset.id = id;
  el.className = `j-destacada r${s.rareza}`;
  el.innerHTML = `<img alt=""><span><small>Hoy en la tienda</small><b>${esc(s.nombre)}</b><em>${TIPOS[s.tipo].uno} · ${RAREZAS[s.rareza].name}</em>${precioHtml(precio(s))}</span>`;
  el.onclick = () => { abrir('tienda'); elegir(id); };
  ponerFoto(el.querySelector('img'), id, true);
}

// ---------- entrar / crear cuenta ----------
function mostrarLogin(modo = 'entrar') {
  $('login').classList.remove('hidden');
  $('lgError').textContent = '';
  $('login').dataset.modo = modo;
  $('lgClave').autocomplete = modo === 'crear' ? 'new-password' : 'current-password';
  $('lgTitulo').textContent = modo === 'crear' ? 'Crear cuenta' : 'Entrar';
  $('lgOk').textContent = modo === 'crear' ? 'Crear cuenta' : 'Entrar';
  $('lgCambiar').innerHTML = modo === 'crear' ? '¿Ya tenés cuenta? <b>Entrar</b>' : '¿No tenés cuenta? <b>Creá una</b> y arrancás con 1.000 pavos';
  setTimeout(() => $('lgUsuario').focus(), 30);
}
async function enviarLogin(e) {
  e?.preventDefault();
  const modo = $('login').dataset.modo;
  const usuario = $('lgUsuario').value.trim(), clave = $('lgClave').value;
  $('lgError').textContent = '';
  $('lgOk').disabled = true;
  const j = await (modo === 'crear' ? comun.registrar(usuario, clave) : comun.entrar(usuario, clave));
  $('lgOk').disabled = false;
  if (!j.ok) { $('lgError').textContent = j.error || 'No se pudo.'; sfx.error(); return; }
  $('lgClave').value = '';
  $('login').classList.add('hidden');
  if (modo === 'crear') avisar(`¡Bienvenido, ${j.cuenta.usuario}! Arrancás con ${fmt(j.cuenta.pavos)} pavos.`);
}

// ---------- popover de la cuenta ----------
const ICONO_MOV = { partida: 'baja', desafio: 'reloj', caja: 'cofre', contrato: 'cofre', admin: 'gente', cuenta: 'gente' };
const ICONO_BOLSA = '<svg viewBox="0 0 24 24"><path d="M8 7a4 4 0 0 1 8 0h4l1 15H3L4 7zm2 0h4a2 2 0 0 0-4 0z" fill="currentColor" fill-rule="evenodd"/></svg>';
function haceCuanto(t) {
  const min = Math.floor((Date.now() + comun.desfase - t) / 60000);
  if (!(min >= 1)) return 'Recién';
  if (min < 60) return `Hace ${min} min`;
  if (min < 1440) return `Hace ${Math.floor(min / 60)} h`;
  const d = Math.floor(min / 1440);
  return d === 1 ? 'Ayer' : `Hace ${d} días`;
}
function menuCuenta() {
  const m = $('cuentaMenu');
  if (!cuenta) { mostrarLogin('entrar'); return; }
  if (!m.classList.contains('hidden')) { m.classList.add('hidden'); return; }
  const st = cuenta.stats || {};
  m.innerHTML = `
    <div class="cm-cab"><i class="m-nivel">${nivelDe(st).nivel}</i><b>${esc(cuenta.usuario)}</b>${cuenta.admin ? '<span class="chip adm">ADMIN</span>' : ''}</div>
    <div class="cm-stats"><span><b>${fmt(st.partidas)}</b>partidas</span><span><b>${fmt(st.victorias)}</b>victorias</span><span><b>${fmt(st.kills)}</b>eliminaciones</span><span><b>${fmt(st.ganados)}</b>pavos ganados</span></div>
    <h3>Últimos movimientos</h3>
    <div class="cm-hist">${(cuenta.historial || []).map((h) => `<div><i class="ico">${h.tipo === 'pirata' ? iconoPirata() : ICONOS[ICONO_MOV[h.tipo]] || ICONO_BOLSA}</i><span>${esc(h.texto)}<small>${haceCuanto(h.t)}</small></span>${h.pavos ? `<b class="${h.pavos > 0 ? 'mas' : 'menos'}">${h.pavos > 0 ? '+' : ''}${fmt(h.pavos)}</b>` : ''}</div>`).join('') || '<p class="hint">Todavía no hay nada. Jugá una partida o pasá por la tienda.</p>'}</div>
    <div class="cm-pie"><button id="cmClave" class="chico">Cambiar contraseña</button><button id="cmSalir" class="chico" data-son="volver">Cerrar sesión</button></div>`;
  m.classList.remove('hidden');
  $('cmClave').onclick = () => { m.classList.add('hidden'); abrirCambiarClave(); };
  $('cmSalir').onclick = async () => { m.classList.add('hidden'); await comun.salir(); };
}

// ---------- pestañas ----------
function abrir(p) {
  pestana = p;
  $('menu').dataset.pestana = p; // el CSS acomoda la pestaña Jugar con el personaje grande
  for (const b of document.querySelectorAll('#pestanas [data-p]')) b.classList.toggle('on', b.dataset.p === p);
  for (const s of document.querySelectorAll('#menu .pest')) s.classList.toggle('hidden', s.id !== `p-${p}`);
  document.querySelector('#menu .m-contenido').scrollTop = 0;
  if (vitrina) vitrina.quieto = p === 'jugar';
  elegir(null);
  dibujar();
}

function dibujar() {
  const f = { tienda: dibujarTienda, casillero: dibujarCasillero, cajas: dibujarCajas, apuestas: dibujarApuestas, admin: dibujarAdmin }[pestana];
  if (f) f($(`p-${pestana}`));
  dibujarDetalle();
}

function sinCuenta(el, que) {
  el.innerHTML = `<div class="m-vacio"><b>Para ${que} necesitás una cuenta</b><p>Es gratis y no pide mail: arrancás con ${fmt(PAVOS_INICIALES)} pavos y ganás más jugando partidas.</p>
    <div class="row"><button class="primary" data-login="crear">Crear cuenta</button><button data-login="entrar">Entrar</button></div></div>`;
  for (const b of el.querySelectorAll('[data-login]')) b.onclick = () => mostrarLogin(b.dataset.login);
}

// ---------- tarjetas de skins ----------
const ponerFoto = (img, id, grande = false) => vitrina?.foto(id, { grande }).then((url) => { if (url) { img.src = url; img.classList.add('lista'); } });
function tarjeta(id, { pie = '', clase = '', marca = '', grande = false } = {}) {
  const s = SKIN[id];
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `tarjeta r${s.rareza} ${clase}`;
  el.dataset.id = id;
  el.title = `${s.nombre}: ${TIPOS[s.tipo].uno}, rareza ${RAREZAS[s.rareza].name}`;
  el.innerHTML = `<div class="t-foto"><img alt=""></div>${marca ? `<span class="t-marca">${marca}</span>` : ''}
    <div class="t-info"><b>${esc(s.nombre)}</b><small>${TIPOS[s.tipo].uno} · ${RAREZAS[s.rareza].name}</small>${pie}</div>`;
  ponerFoto(el.querySelector('img'), id, grande);
  el.onclick = () => elegir(id);
  if (seleccion === id) el.classList.add('sel');
  return el;
}
const tiene = (id) => !!cuenta && cuenta.skins.includes(id);
const precioHtml = (n) => `<span class="precio"><i class="pavo"></i>${fmt(n)}</span>`;

function elegir(id) {
  seleccion = id;
  for (const t of document.querySelectorAll('#menu .tarjeta')) t.classList.toggle('sel', t.dataset.id === id);
  if (id) vitrina?.probar(id); else vitrina?.soltar();
  // en la tienda lo elegido se ve a pantalla completa, con el fondo de su rareza
  const ficha = !!id && pestana === 'tienda';
  $('menu').classList.toggle('con-ficha', ficha);
  $('menu').classList.remove('r0', 'r1', 'r2', 'r3', 'r4');
  if (ficha) $('menu').classList.add(`r${SKIN[id].rareza}`);
  dibujarDetalle();
}

// Botón que hay que mantener apretado para confirmar (con el mouse, el dedo, Enter o la barra): así nadie gasta pavos
// de un clic sin querer.
const MANTENER_MS = 600;
function mantener(b, hecho) {
  let t = 0;
  b.style.setProperty('--dura', `${MANTENER_MS}ms`);
  const soltar = () => { clearTimeout(t); t = 0; b.classList.remove('llenando'); };
  const apretar = () => {
    if (t || b.disabled) return;
    b.classList.add('llenando');
    t = setTimeout(() => { soltar(); if (b.isConnected) hecho(); }, MANTENER_MS);
  };
  b.addEventListener('pointerdown', (e) => { if (e.button === 0) apretar(); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) b.addEventListener(ev, soltar);
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) apretar(); } });
  b.addEventListener('keyup', soltar);
}
// Botón que pide tocar dos veces: a los 3 segundos vuelve a como estaba
function seguro(b, texto) {
  if (b.dataset.seguro) return true;
  const antes = b.innerHTML;
  b.dataset.seguro = 1;
  b.textContent = texto;
  setTimeout(() => { if (b.isConnected && b.dataset.seguro) { delete b.dataset.seguro; b.innerHTML = antes; } }, 3000);
  return false;
}

// Qué es la skin elegida y qué se puede hacer con ella: al lado del personaje en el casillero, a pantalla completa en la tienda
function dibujarDetalle() {
  const d = $('detalle');
  const s = seleccion && SKIN[seleccion];
  if (!s) {
    const puestas = pestana === 'casillero' && cuenta ? ORDEN_TIPOS.filter((t) => t !== 'baile' && SKIN[cuenta.equipo[t]]) : [];
    d.innerHTML = `${puestas.length ? `<div class="d-puesto"><b>Llevás puesto</b>${puestas.map((t) => { const q = SKIN[cuenta.equipo[t]]; return `<button type="button" class="r${q.rareza}" data-ir="${t}"><small>${TIPOS[t].uno}</small>${esc(q.nombre)}</button>`; }).join('')}</div>` : ''}
      <p class="hint">Tocá una skin para probártela. Arrastrá para girar.</p>`;
    for (const b of d.querySelectorAll('[data-ir]')) b.onclick = () => { tipoCasillero = b.dataset.ir; ranuraBaile = null; dibujar(); elegir(cuenta.equipo[b.dataset.ir]); };
    return;
  }
  const mia = tiene(s.id), puesta = estaPuesta(cuenta?.equipo, s);
  const enTienda = cuenta && [...cuenta.tienda.destacados, ...cuenta.tienda.diarios].includes(s.id);
  const vender = () => `<button class="chico peligro" data-acc="vender" data-son="click">Vender por ${fmt(precioVenta(s))}</button>`;
  let acciones = '';
  if (cuenta) {
    if (mia && s.tipo === 'baile') {
      const donde = ranuraBaile !== null ? ` en el lugar ${ranuraBaile + 1}` : '';
      acciones += puesta && (ranuraBaile === null || cuenta.equipo.bailes[ranuraBaile] === s.id)
        ? `<span class="chip ok">En la ruleta</span><button class="chico" data-acc="sacarBaile" data-son="volver">Sacar de la ruleta</button>`
        : `<button class="primary chico" data-acc="equipar" data-son="">${puesta ? `Pasar al lugar ${ranuraBaile + 1}` : `Poner en la ruleta${donde}`}</button>`; // ya en otro lugar: se cambian
      if (vendible(s) && !dePirata(s.id)) acciones += vender();
    } else if (mia) {
      acciones += puesta ? '<span class="chip ok">Equipada</span>' : '<button class="primary chico" data-acc="equipar" data-son="">Equipar</button>';
      if (dePirata(s.id)) acciones += '<span class="chip pirata">De la tienda pirata</span>';
      else if (vendible(s) && !SKINS.some((t) => t.incluye === s.id && cuenta.skins.includes(t.id))) acciones += vender();
    } else if (enTienda && pirataActiva()) acciones += `<button class="primary btn-pirata" data-acc="comprar" data-son="">${iconoPirata()} Reclamar gratis</button>`;
    else if (enTienda) {
      const faltan = precio(s) - cuenta.pavos;
      acciones += `<span class="precio d-precio"><i class="pavo"></i>${fmt(precio(s))}</span>` + (faltan > 0
        ? `<button class="primary" disabled>Te faltan ${fmt(faltan)} pavos</button><p class="hint">Ganás pavos jugando partidas, con cada eliminación y con cada victoria.</p>`
        : '<button class="primary mantener" data-acc="comprar" data-son=""><span>Mantené para comprar</span></button>');
    } else {
      const { cajas } = dondeConsigo(s);
      acciones += `<span class="chip">No la tenés</span><p class="hint">${s.gratis ? '' : `Puede aparecer en tu tienda del día${cajas.length ? ` o salir en: ${cajas.map((c) => esc(c.nombre)).join(', ')}` : ''}.`}</p>`;
      if (cajas.length) acciones += '<button class="chico" data-ir="cajas">Ir a las cajas</button>';
    }
  }
  const mochila = s.incluye && SKIN[s.incluye];
  const incluye = mochila ? `<div class="d-incl"><img alt=""><span>Viene con la mochila <b>${esc(mochila.nombre)}</b></span></div>`
    : s.tipo === 'baile' ? '<p class="d-incl"><span>Tiene su propia música. En la partida, mantené <b>B</b> y elegilo en la ruleta.</span></p>' : '';
  d.innerHTML = `${$('menu').classList.contains('con-ficha') ? '<button type="button" class="chico d-volver" data-son="volver">← Volver a la tienda</button>' : ''}
    <div class="d-rar"><span class="chip rar r${s.rareza}">${RAREZAS[s.rareza].name}</span><span>${TIPOS[s.tipo].uno}</span></div>
    <div class="d-cab">${esc(s.nombre)}</div>
    <p class="d-desc">${esc(s.desc || '')}</p>${incluye}<div class="d-acc">${acciones}</div><p id="dError" class="error" role="alert"></p>`;
  if (mochila) ponerFoto(d.querySelector('.d-incl img'), mochila.id);
  const ir = d.querySelector('[data-ir]');
  if (ir) ir.onclick = () => abrir(ir.dataset.ir);
  const volver = d.querySelector('.d-volver');
  if (volver) volver.onclick = () => elegir(null);
  for (const b of d.querySelectorAll('[data-acc]')) {
    if (b.classList.contains('mantener')) {
      mantener(b, () => accion(b.dataset.acc, s, b));
      b.addEventListener('click', () => { if ($('dError')) $('dError').textContent = tiene(s.id) ? '' : 'Mantené apretado el botón hasta que se llene.'; });
    } else b.onclick = () => accion(b.dataset.acc, s, b);
  }
}

async function accion(que, s, boton) {
  if (boton) boton.disabled = true;
  let j;
  if (que === 'equipar') j = await api('equipar', s.tipo === 'baile' ? { tipo: 'baile', id: s.id, ranura: ranuraBaile } : { tipo: s.tipo, id: s.id });
  if (que === 'sacarBaile') j = await api('equipar', { tipo: 'baile', id: null, ranura: cuenta.equipo.bailes.indexOf(s.id) });
  if (j?.ok && s.tipo === 'baile') ranuraBaile = null;
  if (j?.ok && que === 'equipar') sfx.equipar();
  if (que === 'comprar') {
    j = await api('tienda/comprar', { id: s.id });
    if (j.ok) { sfx.compra(); festejar(s, j.gratis ? 'Gratis, de la tienda pirata. Ya está en tu casillero.' : '¡Es tuya! Ya está en tu casillero.'); }
  }
  if (que === 'vender') {
    if (boton) boton.disabled = false;
    if (boton && !seguro(boton, '¿Seguro? Tocá de nuevo')) return;
    j = await api('vender', { id: s.id });
    if (j.ok) { avisar(`Vendiste ${s.nombre}: +${fmt(j.pavos)} pavos`); elegir(null); dibujar(); }
  }
  if (j && !j.ok) { sfx.error(); if ($('dError')) $('dError').textContent = j.error; }
  if (boton) boton.disabled = false;
}

// ---------- tienda ----------
let relojTienda = 0, ultimaVuelta = 0; // al llegar a cero se pide la tienda nueva, como mucho cada 30 segundos
function dibujarTienda(el) {
  clearInterval(relojTienda);
  if (!cuenta) return sinCuenta(el, 'comprar skins');
  const t = cuenta.tienda;
  const pir = cuenta.pirata || { fichas: 0 };
  const gratis = pirataActiva();
  const banda = gratis ? `<div class="pirata-banda"><i class="pb-ico">${iconoPirata()}</i><div><b>Tienda pirata activa</b><small>Todo lo de tu tienda del día es gratis. ¡Saqueala!</small></div>
      <div class="pb-reloj">Termina en<span id="tPirata"></span></div></div>` : '';
  const saquear = pir.fichas > 0 ? `<button id="btnSaquear" class="chico btn-pirata">${iconoPirata()} Saquear la tienda${pir.fichas > 1 ? ` (${pir.fichas})` : ''}</button>` : '';
  el.innerHTML = `${banda}<div class="m-cab"><h2>${gratis ? 'Tienda pirata' : 'Tienda'}</h2><span class="m-reloj">Cambia en <b id="tReloj"></b></span>
      <span class="der"></span>${saquear}<button id="btnReroll" class="chico" title="Volver a sortear las 8 de tu tienda">Sortear otras ${precioHtml(t.costoReroll)}</button></div>
    <p id="tError" class="error" role="alert"></p>
    <div class="t-tienda"><section><h3>Destacadas</h3><div class="t-grande" id="tDest"></div></section>
      <section><h3>Del día</h3><div class="t-dia" id="tDia"></div></section></div>`;
  const pie = (id) => (tiene(id) ? '<span class="chip ok">Ya la tenés</span>'
    : gratis ? `<span class="precio-pirata"><s>${precioHtml(precio(SKIN[id]))}</s><b>GRATIS</b></span>` : precioHtml(precio(SKIN[id])));
  const clase = (id) => (tiene(id) ? 'mia' : gratis ? 'pirata' : '');
  let n = 0;
  const poner = (en, id, grande) => { const c = tarjeta(id, { pie: pie(id), clase: `${clase(id)} t-${SKIN[id].tipo}`, grande }); c.style.setProperty('--i', n++); en.append(c); };
  for (const id of t.destacados) poner($('tDest'), id, true);
  for (const id of t.diarios) poner($('tDia'), id, false);
  if ($('btnSaquear')) $('btnSaquear').onclick = abrirPirata;
  const reloj = () => {
    const ms = Math.max(0, t.cambia - (Date.now() + comun.desfase));
    const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
    if ($('tReloj')) $('tReloj').textContent = `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    if (gratis && $('tPirata')) $('tPirata').textContent = faltaPirata(pirataQueda());
    if (ms <= 0 || (gratis && pirataQueda() <= 0)) { clearInterval(relojTienda); setTimeout(() => { if (pestana === 'tienda') api('cuenta'); }, ultimaVuelta + 30000 > Date.now() ? 30000 : 1000); ultimaVuelta = Date.now(); }
  };
  reloj();
  relojTienda = setInterval(reloj, 1000);
  $('btnReroll').onclick = async () => {
    $('btnReroll').disabled = true;
    const j = await api('tienda/reroll', {});
    if (!j.ok) { sfx.error(); $('tError').textContent = j.error; $('btnReroll').disabled = false; }
  };
}

// ---------- casillero ----------
const ICONO_TIPO = { // lo que se ve cuando no hay nada puesto
  mochila: '<svg viewBox="0 0 32 32"><path d="M11 7a5 5 0 0 1 10 0M7 14a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v13H7zM11 18h10v9H11zM11 22h10"/></svg>',
  envoltorio: '<svg viewBox="0 0 32 32"><path d="M4 6h17v8H4zM21 10h7v7H15v5M12.5 22h5v7h-5z"/></svg>',
  baile: '<svg viewBox="0 0 32 32"><path d="M12 23V7l14-3v16M12 23a4 4 0 1 1-4-4 4 4 0 0 1 4 4zM26 20a4 4 0 1 1-4-4 4 4 0 0 1 4 4z"/></svg>',
};
const CANDADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5zm-2 8V7a2 2 0 0 1 4 0v3z" fill="currentColor"/></svg>';
const ORDENES = [['rareza', 'Rareza'], ['ultimas', 'Últimas'], ['nombre', 'Nombre']];
// cómo se mira el casillero: queda guardado en este navegador
const vistaCas = { orden: 'rareza', rareza: -1, faltan: false };
try { Object.assign(vistaCas, JSON.parse(localStorage.getItem('sf-casillero') || '{}')); } catch { /* guardado roto: como viene de fábrica */ }

/** Dónde se consigue una skin que no tenés: { tienda: true } o { cajas: [...] } (la más barata primero) */
function dondeConsigo(s) {
  if ([...cuenta.tienda.destacados, ...cuenta.tienda.diarios].includes(s.id)) return { tienda: true, cajas: [] };
  return { tienda: false, cajas: CAJAS.filter((c) => salenDe(c).includes(s)).sort((a, b) => a.precio - b.precio) };
}
function dibujarCasillero(el) {
  if (!cuenta) return sinCuenta(el, 'guardar y equipar skins');
  // cada pestaña muestra lo que llevás puesto de ese tipo
  const puestaDe = (t) => (t === 'baile' ? (cuenta.equipo.bailes || []).find(Boolean) : cuenta.equipo[t]);
  const total = (t) => SKINS.filter((s) => s.tipo === t).length;
  const mias = (t) => SKINS.filter((s) => s.tipo === t && tiene(s.id));
  const pasa = (s) => vistaCas.rareza < 0 || s.rareza === vistaCas.rareza;
  const orden = {
    rareza: (a, b) => b.rareza - a.rareza || a.nombre.localeCompare(b.nombre), nombre: (a, b) => a.nombre.localeCompare(b.nombre),
    ultimas: (a, b) => cuenta.skins.indexOf(b.id) - cuenta.skins.indexOf(a.id),
  }[vistaCas.orden] || (() => 0);
  el.innerHTML = `<div class="m-cab"><h2>Casillero</h2><span class="hint">${cuenta.skins.length} de ${SKINS.length} skins</span></div>
    <div class="subpest">${ORDEN_TIPOS.map((t) => `<button type="button" data-t="${t}" class="${SKIN[puestaDe(t)] ? `r${SKIN[puestaDe(t)].rareza}` : 'vacia'} ${t === tipoCasillero ? 'on' : ''}" title="${TIPOS[t].nombre}: ${esc(SKIN[puestaDe(t)]?.nombre || 'nada puesto')}">${puestaDe(t) ? '<img alt="">' : `<i class="s-ico">${ICONO_TIPO[t] || ''}</i>`}<span>${TIPOS[t].nombre} <small>${mias(t).length}/${total(t)}</small></span></button>`).join('')}</div>
    <div class="cas-barra"><div class="c-seg" role="group" aria-label="Orden">${ORDENES.map(([v, n]) => `<button type="button" data-o="${v}" aria-pressed="${v === vistaCas.orden}">${n}</button>`).join('')}</div>
      <div class="c-seg c-rar" role="group" aria-label="Rareza">${RAREZAS.map((r, i) => `<button type="button" data-f="${i}" class="r${i}" aria-pressed="${i === vistaCas.rareza}" title="Solo ${r.name}"><i></i></button>`).join('')}</div>
      <button type="button" class="c-faltan" id="cFaltan" aria-pressed="${vistaCas.faltan}">Ver las que me faltan</button></div>
    <div class="grilla" id="cGrilla"></div>`;
  for (const b of el.querySelectorAll('.subpest [data-t]')) b.onclick = () => { tipoCasillero = b.dataset.t; ranuraBaile = null; elegir(null); dibujar(); };
  for (const b of el.querySelectorAll('.subpest [data-t]')) if (puestaDe(b.dataset.t)) ponerFoto(b.querySelector('img'), puestaDe(b.dataset.t));
  const mirar = (cambio) => { Object.assign(vistaCas, cambio); localStorage.setItem('sf-casillero', JSON.stringify(vistaCas)); dibujar(); };
  for (const b of el.querySelectorAll('[data-o]')) b.onclick = () => mirar({ orden: b.dataset.o });
  for (const b of el.querySelectorAll('[data-f]')) b.onclick = () => mirar({ rareza: vistaCas.rareza === Number(b.dataset.f) ? -1 : Number(b.dataset.f) });
  $('cFaltan').onclick = () => mirar({ faltan: !vistaCas.faltan });
  const g = $('cGrilla');
  if (tipoCasillero === 'baile') el.querySelector('.cas-barra').before(ruletaCasillero());
  if (OPCIONALES.has(tipoCasillero)) {
    const nada = document.createElement('button');
    nada.type = 'button';
    nada.className = `tarjeta nada ${cuenta.equipo[tipoCasillero] ? '' : 'puesta'}`;
    nada.innerHTML = `<div class="t-foto"><i class="s-ico">${ICONO_TIPO[tipoCasillero]}</i></div><div class="t-info"><b>Nada</b><small>Sin ${TIPOS[tipoCasillero].uno.toLowerCase()}</small></div>`;
    nada.onclick = async () => { elegir(null); sfx.equipar(); await api('equipar', { tipo: tipoCasillero, id: null }); };
    g.append(nada);
  }
  const lista = mias(tipoCasillero).filter(pasa).sort(orden);
  for (const s of lista) {
    const puesta = estaPuesta(cuenta.equipo, s);
    const c = tarjeta(s.id, { clase: puesta ? 'puesta' : '', marca: puesta ? (s.tipo === 'baile' ? `Lugar ${cuenta.equipo.bailes.indexOf(s.id) + 1}` : 'Puesta') : '' });
    c.ondblclick = () => { if (!estaPuesta(cuenta.equipo, s)) accion('equipar', s); }; // doble clic: equipar directo
    g.append(c);
  }
  const de = vistaCas.rareza < 0 ? '' : ` de rareza ${RAREZAS[vistaCas.rareza].name}`;
  if (!lista.length) g.insertAdjacentHTML('beforeend', `<p class="hint">Todavía no tenés ${TIPOS[tipoCasillero].nombre.toLowerCase()}${de}. Se consiguen en la tienda y en las cajas.</p>`);
  if (!vistaCas.faltan) return;
  const faltan = SKINS.filter((s) => s.tipo === tipoCasillero && !tiene(s.id) && pasa(s)).sort((a, b) => dondeConsigo(b).tienda - dondeConsigo(a).tienda || a.rareza - b.rareza || a.nombre.localeCompare(b.nombre));
  el.insertAdjacentHTML('beforeend', `<h3 class="c-tit">${faltan.length ? `Te faltan ${faltan.length}` : 'No te falta ninguna'}</h3><div class="grilla" id="cFaltantes"></div>`);
  for (const s of faltan) $('cFaltantes').append(tarjeta(s.id, { clase: 'falta', marca: dondeConsigo(s).tienda ? 'En la tienda' : CANDADO }));
}

// La ruleta de bailes en el casillero: los RANURAS_BAILE lugares. Tocar un lugar lo elige (el próximo baile que se
// ponga va ahí); la ✕ lo vacía.
function ruletaCasillero() {
  const bailes = cuenta.equipo.bailes || [];
  const el = document.createElement('div');
  el.className = 'rl-editor';
  el.innerHTML = `<p class="hint">Tu ruleta de bailes. Elegí un lugar y después un baile. En la partida mantené <b>B</b>, mové el mouse y soltá.</p>
    <div class="rl-ranuras">${Array.from({ length: RANURAS_BAILE }, (_, i) => {
      const s = SKIN[bailes[i]];
      return `<button type="button" data-r="${i}" class="rl-ranura ${i === ranuraBaile ? 'on' : ''} ${s ? `llena r${s.rareza}` : ''}" >
        <small>${i + 1}</small><b>${s ? esc(s.nombre) : 'Vacío'}</b>${s ? `<span class="rl-quitar" data-q="${i}" title="Sacar">✕</span>` : ''}</button>`;
    }).join('')}</div>`;
  for (const b of el.querySelectorAll('[data-r]')) {
    b.onclick = async (e) => {
      const q = e.target.closest('[data-q]');
      if (q) { e.stopPropagation(); await api('equipar', { tipo: 'baile', id: null, ranura: Number(q.dataset.q) }); return; }
      const i = Number(b.dataset.r);
      ranuraBaile = ranuraBaile === i ? null : i;
      if (bailes[i] && ranuraBaile === i) elegir(bailes[i]);
      dibujar();
    };
  }
  return el;
}

// ---------- cajas ----------
function dibujarCajas(el) {
  if (!cuenta) return sinCuenta(el, 'abrir cajas');
  el.innerHTML = `<div class="m-cab"><h2>Cajas</h2><span class="hint">Si sale una que ya tenés, te devolvemos la mitad de lo que vale.</span></div>
    <p id="cjError" class="error"></p><div class="cajas" id="cjLista"></div>`;
  CAJAS.forEach((c, i) => {
    const pr = probabilidades(c);
    const el2 = document.createElement('div');
    el2.className = 'caja';
    el2.style.setProperty('--c', c.color);
    el2.style.setProperty('--i', i);
    const alcanza = cuenta.pavos >= c.precio;
    el2.innerHTML = `<div class="caja-ico"><div class="caja-skins">${asomadas(c).map((s) => `<img alt="" data-foto="${s.id}">`).join('')}</div>${dibujoCaja(c.id)}</div>
      <b>${esc(c.nombre)}</b><p class="hint">${esc(c.desc)} ${salenDe(c).length} skins distintas.</p>
      <div class="caja-barra">${pr.map((p, r) => (p > 0 ? `<i class="r${r}" style="flex:${p.toFixed(4)}"></i>` : '')).join('')}</div>
      <div class="caja-prob">${pr.map((p, r) => (p > 0 ? `<span class="r${r}"><i></i>${RAREZAS[r].name} <b>${porciento(p)}</b></span>` : '')).join('')}</div>
      <div class="caja-pie"><button class="primary" data-abrir data-son="" ${alcanza ? '' : 'disabled title="No te alcanzan los pavos"'}>Abrir ${precioHtml(c.precio)}</button><button class="chico" data-ver>Ver qué trae</button></div>`;
    for (const f of el2.querySelectorAll('[data-foto]')) ponerFoto(f, f.dataset.foto);
    el2.querySelector('[data-abrir]').onclick = (e) => abrirCaja(c, e.currentTarget);
    el2.querySelector('[data-ver]').onclick = () => verCaja(c);
    $('cjLista').append(el2);
  });
}
// lo que de verdad puede salir: sin las rarezas que en esa caja tienen 0 %
const salenDe = (c) => poolCaja(c).filter((s) => c.pesos[s.rareza] > 0);
const porciento = (p) => `${(p * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} %`;
// las tres más llamativas que puede dar, asomadas atrás del cajón; cada caja arranca de otro lugar para no repetir
function asomadas(c) {
  const l = salenDe(c).sort((a, b) => b.rareza - a.rareza || (b.tipo === 'personaje') - (a.tipo === 'personaje'));
  const top = l.filter((s) => s.rareza === l[0].rareza), trajes = top.filter((s) => s.tipo === 'personaje');
  const de = trajes.length >= 3 ? trajes : top.length >= 3 ? top : l, desde = CAJAS.indexOf(c);
  return [0, 1, 2].map((k) => de[de === l ? k : (desde + k) % de.length]).filter(Boolean);
}

function verCaja(c) {
  const capa = $('ruleta');
  capa.className = 'screen capa';
  capa.innerHTML = `<div class="panel ancho"><div class="m-cab"><h2>${esc(c.nombre)}</h2><span class="hint">Todo lo que puede salir. Las que ya tenés están marcadas.</span><span class="der"></span><button class="chico" id="rlCerrar" data-son="volver">Cerrar</button></div><div class="grilla chica" id="rlTodo"></div></div>`;
  for (const s of salenDe(c).sort((a, b) => b.rareza - a.rareza)) {
    const t = tarjeta(s.id, { clase: tiene(s.id) ? 'mia' : '', marca: tiene(s.id) ? '✔' : '' });
    t.onclick = null;
    t.dataset.son = '';
    $('rlTodo').append(t);
  }
  $('rlCerrar').onclick = cerrarCapa;
}
function cerrarCapa() { $('ruleta').className = 'screen capa hidden'; $('ruleta').innerHTML = ''; }

async function abrirCaja(c, boton) {
  boton.disabled = true;
  const j = await api('cajas/abrir', { caja: c.id }, { diferir: true });
  boton.disabled = false;
  if (!j.ok) { sfx.error(); $('cjError').textContent = j.error; return; }
  sfx.compra();
  // los pavos bajan ahora (se pagó la caja); el premio se muestra cuando para la ruleta
  contarPavos(cuenta.pavos, cuenta.pavos - c.precio);
  const capa = $('ruleta');
  capa.className = 'screen capa';
  capa.innerHTML = `<div class="ruleta-caja"><div class="rc-caja" id="rcCaja">${dibujoCaja(c.id)}</div><h2>${esc(c.nombre)}</h2><div class="cinta-marco"><div class="cinta" id="cinta"></div><div class="cinta-flecha"></div></div>
    <button id="rlSaltar" class="chico">Saltar</button></div>`;
  const cinta = $('cinta');
  for (const id of j.cinta) {
    const s = SKIN[id];
    const it = document.createElement('div');
    it.className = `c-item r${s.rareza}`;
    it.innerHTML = `<img alt=""><span>${esc(s.nombre)}</span>`;
    vitrina.foto(id).then((u) => { if (u) it.querySelector('img').src = u; });
    cinta.append(it);
  }
  vitrina.foto(j.premio, { grande: true }); // que la foto del premio ya esté cuando pare
  const paso = cinta.children[1].offsetLeft - cinta.children[0].offsetLeft; // ancho de cada casillero con su separación
  const ancho = cinta.children[0].offsetWidth;
  const centro = capa.querySelector('.cinta-marco').clientWidth / 2;
  const final = j.pos * paso + ancho / 2 - centro + (Math.random() - 0.5) * (ancho * 0.8);
  const dur = 5600, t0 = performance.now();
  let listo = false, casillero = -1;
  const terminar = (enseguida) => {
    if (listo) return;
    listo = true;
    cinta.style.transform = `translateX(${-final}px)`;
    cinta.children[j.pos].classList.add('gano');
    $('rcCaja').classList.add('abierta', `r${SKIN[j.premio].rareza}`);
    $('rlSaltar').disabled = true;
    setTimeout(() => mostrarPremio(j), enseguida ? 0 : 750);
  };
  const cuadro = (t) => {
    if (listo || !cinta.isConnected) return;
    const k = Math.min(1, Math.max(0, (t - t0) / dur));
    const x = final * (1 - (1 - k) ** 4);
    cinta.style.transform = `translateX(${-x}px)`;
    const cual = Math.floor((x + centro) / paso);
    if (cual !== casillero) { casillero = cual; sfx.tic(); }
    if (k < 1) requestAnimationFrame(cuadro); else terminar(false);
  };
  requestAnimationFrame(cuadro);
  $('rlSaltar').onclick = () => terminar(true);
}

function mostrarPremio(j) {
  const s = SKIN[j.premio];
  ponerCuenta(j.cuenta);
  sfx.premio(s.rareza);
  festejar(s, j.repetida ? `Ya la tenías: te devolvemos ${fmt(j.reintegro)} pavos.` : '¡Nueva! Ya está en tu casillero.', { equipar: !j.repetida });
}

// Festejo a pantalla completa con los colores de la rareza: lo que salió de una caja o de un contrato, o lo que compraste.
const PAPELES = [8, 12, 18, 30, 46]; // papelitos según la rareza
function festejar(s, texto, { equipar = true } = {}) {
  const capa = $('ruleta');
  capa.className = `screen capa r${s.rareza}`;
  const colores = ['#ffd23f', '#ffffff', '#5fe06a', '#56a8ff', '#ff6fb1'];
  const papeles = Array.from({ length: PAPELES[s.rareza] }, (_, i) => {
    const a = Math.random() * Math.PI * 2, d = 24 + Math.random() * 46;
    return `<i class="f-papel" style="background:${colores[i % 5]};--x:${(Math.cos(a) * d).toFixed(1)}vw;--y:${(Math.sin(a) * d * 0.7 + 14).toFixed(1)}vh;--g:${Math.round(Math.random() * 1400 - 700)}deg"></i>`;
  }).join('');
  capa.innerHTML = `<div class="fiesta"><i class="f-rayos"></i>${papeles}<div class="f-foto f-${s.tipo}"><img alt=""></div>
    <div id="rlPremio" class="rl-premio ver"><i class="chip rar">${RAREZAS[s.rareza].name} · ${TIPOS[s.tipo].uno}</i><b>${esc(s.nombre)}</b><span>${esc(texto)}</span></div>
    <div class="f-acc">${equipar && !estaPuesta(cuenta?.equipo, s) ? '<button id="rlEquipar" class="primary" data-son="">Equipar</button>' : ''}<button id="rlSaltar" class="chico">Seguir</button></div>
    <i class="f-destello"></i></div>`;
  ponerFoto(capa.querySelector('.f-foto img'), s.id, true);
  $('rlSaltar').onclick = cerrarCapa;
  if ($('rlEquipar')) $('rlEquipar').onclick = async () => { ranuraBaile = null; await accion('equipar', s); cerrarCapa(); };
}

// ---------- apuestas ----------
function dibujarApuestas(el) {
  if (!cuenta) return sinCuenta(el, 'apostar');
  el.innerHTML = `<div class="m-cab"><h2>Apuestas</h2><span class="hint">Solo con pavos del juego. Nada de plata de verdad.</span></div>
    <div class="apuestas">
      <div class="apuesta">
        <h3>Cara o cruz</h3>
        <p class="hint">Duplicás lo que apostás o lo perdés. 50 y 50.</p>
        <div class="moneda-caja"><div class="moneda ${ladoMoneda}" id="moneda"><div class="m-cara"><svg viewBox="0 0 24 24">${Array.from({ length: 8 }, (_, i) => `<rect x="11" y="0.5" width="2" height="5" rx="1" transform="rotate(${i * 45} 12 12)"/>`).join('')}<circle cx="12" cy="12" r="5"/></svg></div><div class="m-cruz"><svg viewBox="0 0 24 24"><path d="M9.200 2h5.600v7.200H22v5.600h-7.200V22H9.200v-7.200H2V9.200h7.200Z"/></svg></div></div></div>
        <p id="apRes" class="ap-res" role="status"></p>
        <label>Apuesta (de ${MONEDA.min} a ${fmt(MONEDA.max)})<input id="apMonto" type="number" min="${MONEDA.min}" max="${MONEDA.max}" step="10" value="${monto}"></label>
        <div class="ap-montos">${[10, 100, 500, 'Todo'].map((m) => `<button type="button" data-monto="${m}">${m}</button>`).join('')}</div>
        <div class="row"><button class="primary" data-lado="cara" data-son="">Cara</button><button class="primary" data-lado="cruz" data-son="">Cruz</button></div>
      </div>
      <div class="apuesta">
        <h3>Contrato</h3>
        <p class="hint">Entregá ${CONTRATO.cantidad} skins de la misma rareza y recibí una de la rareza siguiente.</p>
        <div class="ct-lugares" id="ctLugares"></div>
        <button class="primary" id="ctFirmar" disabled>Firmar contrato (0/${CONTRATO.cantidad})</button>
        <p id="ctRes" class="error" role="alert"></p>
        <div class="grilla chica" id="ctGrilla"></div>
      </div>
    </div>`;
  for (const b of el.querySelectorAll('[data-lado]')) { b.onclick = () => tirarMoneda(b.dataset.lado); b.disabled = tirando; }
  $('apMonto').oninput = () => { monto = Math.floor(Number($('apMonto').value)) || 0; };
  for (const b of el.querySelectorAll('[data-monto]')) b.onclick = () => {
    monto = b.dataset.monto === 'Todo' ? Math.max(MONEDA.min, Math.min(MONEDA.max, cuenta.pavos)) : Number(b.dataset.monto);
    $('apMonto').value = monto;
  };
  elegidasContrato = elegidasContrato.filter((id) => cuenta.skins.includes(id));
  const lista = SKINS.filter((s) => !s.gratis && s.rareza < 4 && tiene(s.id) && !dePirata(s.id) && !SKINS.some((t) => t.incluye === s.id && tiene(t.id)))
    .sort((a, b) => a.rareza - b.rareza || a.nombre.localeCompare(b.nombre));
  const g = $('ctGrilla');
  if (!lista.length) g.innerHTML = '<p class="hint">No tenés skins para entregar todavía.</p>';
  const rarezaSel = elegidasContrato.length ? SKIN[elegidasContrato[0]].rareza : null;
  for (const s of lista) {
    const t = tarjeta(s.id, { clase: elegidasContrato.includes(s.id) ? 'marcada' : (rarezaSel !== null && s.rareza !== rarezaSel ? 'apagada' : ''), marca: elegidasContrato.includes(s.id) ? '✔' : '' });
    t.onclick = () => {
      const i = elegidasContrato.indexOf(s.id);
      if (i >= 0) elegidasContrato.splice(i, 1);
      else {
        if (rarezaSel !== null && s.rareza !== rarezaSel) elegidasContrato = [];
        if (elegidasContrato.length < CONTRATO.cantidad) elegidasContrato.push(s.id);
      }
      const y = g.scrollTop;
      dibujarApuestas(el);
      $('ctGrilla').scrollTop = y;
    };
    g.append(t);
  }
  const n = elegidasContrato.length;
  $('ctLugares').innerHTML = Array.from({ length: CONTRATO.cantidad }, (_, i) => (elegidasContrato[i] ? `<div class="ct-lugar r${rarezaSel}"><img alt="" data-id="${elegidasContrato[i]}"></div>` : `<div class="ct-lugar">${i + 1}</div>`)).join('')
    + `<i>→</i><div class="ct-lugar ${rarezaSel !== null ? `r${rarezaSel + 1}` : ''}">?</div>`;
  for (const im of $('ctLugares').querySelectorAll('img')) ponerFoto(im, im.dataset.id);
  $('ctFirmar').disabled = n !== CONTRATO.cantidad;
  $('ctFirmar').textContent = n === CONTRATO.cantidad ? `Firmar: 5 ${RAREZAS[rarezaSel].name} → 1 ${RAREZAS[rarezaSel + 1].name}` : `Firmar contrato (${n}/${CONTRATO.cantidad})`;
  $('ctFirmar').onclick = async () => {
    const btn = $('ctFirmar');
    if (!seguro(btn, 'Las 5 se van. ¿Seguro?')) return;
    btn.disabled = true;
    const j = await api('apuestas/contrato', { ids: elegidasContrato }, { diferir: true });
    if (!j.ok) { sfx.error(); $('ctRes').textContent = j.error; btn.disabled = false; return; }
    elegidasContrato = [];
    mostrarPremio(j);
  };
}

async function tirarMoneda(lado) {
  if (tirando) return;
  const trabar = (si) => { tirando = si; document.querySelectorAll('#p-apuestas [data-lado]').forEach((b) => { b.disabled = si; }); };
  const decir = (texto, clase) => { const res = $('apRes'); if (res) { res.textContent = texto; res.className = `ap-res ${clase}`; } };
  trabar(true);
  decir('', '');
  const j = await api('apuestas/moneda', { monto, lado }, { diferir: true });
  if (!j.ok) { sfx.error(); decir(j.error, 'error'); trabar(false); return; }
  sfx.moneda();
  const m = $('moneda');
  if (m) {
    m.style.setProperty('--de', ladoMoneda === 'cruz' ? '180deg' : '0deg'); // gira desde el lado que se veía
    m.classList.remove('cara', 'cruz');
    m.classList.add(`gira-${j.salio}`);
  }
  setTimeout(() => {
    ladoMoneda = j.salio;
    tirando = false;
    ponerCuenta(j.cuenta); // redibuja la pestaña: la moneda queda del lado que salió y el monto como estaba
    decir(j.gano ? `Salió ${j.salio}: ¡ganaste ${fmt(j.monto)} pavos!` : `Salió ${j.salio}: perdiste ${fmt(j.monto)} pavos.`, j.gano ? 'gano' : 'perdio');
    if (j.gano) sfx.premio(2); else sfx.error();
  }, 1700);
}

// ---------- admin ----------
let buscarT = 0;
function dibujarAdmin(el) {
  if (!cuenta?.admin) { el.innerHTML = '<p class="hint">Solo la cuenta admin.</p>'; return; }
  if (el.dataset.listo) { cargarUsuarios(); return; }
  el.dataset.listo = 1;
  el.innerHTML = `<div class="m-cab"><h2>Admin</h2><span class="hint">Dar o sacar pavos y skins a cualquier cuenta.</span></div>
    <div class="admin"><div class="adm-lista"><input id="admBuscar" placeholder="Buscar usuario…" autocomplete="off"><div id="admUsuarios"></div></div>
    <div class="adm-ficha" id="admFicha"><p class="hint">Elegí un usuario.</p></div></div>`;
  $('admBuscar').oninput = () => { clearTimeout(buscarT); buscarT = setTimeout(cargarUsuarios, 250); };
  cargarUsuarios();
}
async function cargarUsuarios() {
  const j = await api(`admin/usuarios?q=${encodeURIComponent($('admBuscar')?.value || '')}`);
  const l = $('admUsuarios');
  if (!l) return;
  if (!j.ok) { l.innerHTML = `<p class="error">${esc(j.error)}</p>`; return; }
  l.innerHTML = j.usuarios.map((u) => `<button type="button" class="adm-u ${adminSel === u.usuario ? 'on' : ''}" data-u="${esc(u.usuario)}"><b>${esc(u.usuario)}</b>${u.admin ? '<span class="chip adm">ADMIN</span>' : ''}<span>${precioHtml(u.pavos)} · ${u.skins} skins · ${u.partidas} partidas</span></button>`).join('') || '<p class="hint">No hay usuarios.</p>';
  for (const b of l.querySelectorAll('[data-u]')) b.onclick = () => { adminSel = b.dataset.u; for (const x of l.querySelectorAll('.adm-u')) x.classList.toggle('on', x === b); verUsuario(); };
}
async function verUsuario(msg = '') {
  const f = $('admFicha');
  const j = await api(`admin/usuario?u=${encodeURIComponent(adminSel)}`);
  if (!j.ok) { f.innerHTML = `<p class="error">${esc(j.error)}</p>`; return; }
  const u = j.usuario;
  const opciones = ORDEN_TIPOS.map((t) => `<optgroup label="${TIPOS[t].nombre}">${SKINS.filter((s) => s.tipo === t && !s.gratis && !u.skins.includes(s.id)).map((s) => `<option value="${s.id}">${esc(s.nombre)} (${RAREZAS[s.rareza].name})</option>`).join('')}</optgroup>`).join('');
  f.innerHTML = `<div class="m-cab"><h3>${esc(u.usuario)}</h3>${precioHtml(u.pavos)}</div>
    <p class="hint">${u.stats.partidas} partidas · ${u.stats.victorias} victorias · ${u.stats.kills} eliminaciones</p>
    <div class="row"><input id="admPavos" type="number" placeholder="Pavos (ej: 500 o -200)"><button class="primary chico" id="admDarPavos">Dar pavos</button></div>
    <div class="row"><select id="admSkin">${opciones}</select><button class="primary chico" id="admDarSkin">Dar skin</button></div>
    <div class="row"><span class="hint">Tienda pirata: ${u.pirata?.activa ? `activa (${faltaPirata(u.pirata.queda)})` : 'no activa'} · ${u.pirata?.fichas || 0} sin reclamar</span><button class="chico btn-pirata" id="admDarPirata">${iconoPirata()} Dar acceso pirata</button></div>
    ${u.admin ? '' : '<div class="row"><input id="admClave" type="text" placeholder="Contraseña nueva (si se la olvidó)" autocomplete="off"><button class="chico" id="admPonerClave">Cambiar contraseña</button></div>'}
    <p id="admMsg" class="${msg.startsWith('!') ? 'error' : 'ok'}">${esc(msg.replace(/^!/, ''))}</p>
    <h3>Skins (${u.skins.length})</h3>
    <div class="adm-skins">${u.skins.map((id) => SKIN[id] ? `<span class="chip r${SKIN[id].rareza}">${esc(SKIN[id].nombre)}<button type="button" title="Sacar" data-q="${id}">✕</button></span>` : '').join('') || '<span class="hint">Ninguna</span>'}</div>`;
  const despues = async (r, ok) => {
    if (r.ok && adminSel.toLowerCase() === cuenta.usuario.toLowerCase()) await api('cuenta');
    await verUsuario(r.ok ? ok : `!${r.error}`);
    cargarUsuarios();
  };
  $('admDarPavos').onclick = async () => { const r = await api('admin/dar', { usuario: adminSel, pavos: $('admPavos').value }); despues(r, `Listo: ${r.cambios?.join(', ')}`); };
  $('admDarPirata').onclick = async () => { const r = await api('admin/dar', { usuario: adminSel, pirata: true }); despues(r, `Listo: le diste ${r.cambios?.join(', ')}`); };
  $('admDarSkin').onclick = async () => { const r = await api('admin/dar', { usuario: adminSel, skin: $('admSkin').value }); despues(r, `Listo: le diste ${r.cambios?.join(', ')}`); };
  if ($('admPonerClave')) $('admPonerClave').onclick = async () => {
    if (!seguro($('admPonerClave'), '¿Cambiarla?')) return;
    const r = await api('admin/clave', { usuario: adminSel, clave: $('admClave').value });
    despues(r, 'Listo: ya puede entrar con la contraseña nueva');
  };
  for (const b of f.querySelectorAll('[data-q]')) b.onclick = async () => {
    if (!seguro(b, '¿Sacar?')) return;
    const r = await api('admin/quitar', { usuario: adminSel, skin: b.dataset.q });
    despues(r, `Le sacaste ${SKIN[b.dataset.q].nombre}`);
  };
}

// ---------- avisos ----------
let avisoT = 0;
function avisar(texto, extra = '') {
  const a = $('avisoPavos');
  a.innerHTML = `<b>${esc(texto)}</b>${extra ? `<small>${esc(extra)}</small>` : ''}`;
  a.classList.remove('hidden');
  a.classList.remove('ver');
  void a.offsetWidth;
  a.classList.add('ver');
  clearTimeout(avisoT);
  avisoT = setTimeout(() => a.classList.remove('ver'), 4500);
}
// mensaje del servidor { t: 'pavos', ganados, detalle, cuenta }
// Devuelve lo ganado con el nivel de antes y el de ahora, para la pantalla final de la partida (hud.js).
export function avisoPavos(m) {
  const antes = cuenta && nivelDe(cuenta.stats);
  if (m.cuenta) ponerCuenta(m.cuenta);
  const d = m.detalle || {};
  const partes = [];
  if (d.partida) partes.push(`partida +${d.partida}`);
  if (d.kills) partes.push(`eliminaciones +${d.kills}`);
  if (d.victoria) partes.push(`victoria +${d.victoria}`);
  if (m.tope) partes.push('llegaste al máximo de hoy, mañana seguís sumando');
  avisar(`+${fmt(m.ganados)} pavos`, partes.join(' · '));
  return m.cuenta ? { ganados: m.ganados, detalle: d, tope: !!m.tope, antes: antes || nivelDe(m.cuenta.stats), ahora: nivelDe(m.cuenta.stats) } : null;
}

// el color del jugador en la sala (para el chaleco del Recluta)
export function colorDelJugador(c) {
  if (!c || c === colorJugador) return;
  colorJugador = c;
  vitrina?.mostrar(cuenta ? cuenta.equipo : EQUIPO_INICIAL, colorJugador);
}

// ---------- casillero arriba de la sala de espera ----------
export function abrirSobreSala() {
  $('menu').classList.remove('hidden');
  $('menu').classList.add('sobre-sala');
  abrir(cuenta ? 'casillero' : 'jugar');
}
function cerrarSobreSala() {
  $('menu').classList.remove('sobre-sala');
  $('menu').classList.add('hidden');
}

// ---------- la vitrina en la sala de espera ----------
// El canvas de la vitrina es uno solo: con el menú a la vista va a la derecha del menú; con la sala de espera a la vista
// (y el menú cerrado) se muda al fondo de la sala y muestra a todos en fila (vitrina.sala). En la partida no dibuja.
let listaSala = null;
export function salaEnVitrina(lista) {
  listaSala = lista;
  ubicarVitrina();
}
function ubicarVitrina() {
  if (!vitrina) return;
  const canvas = $('vitrina');
  const menuVisible = !$('menu').classList.contains('hidden');
  const enSala = !menuVisible && !$('lobby').classList.contains('hidden') && !!listaSala;
  const destino = enSala ? $('salaEscena') : document.querySelector('#menu .m-lado');
  if (canvas.parentElement !== destino) destino.prepend(canvas);
  vitrina.sala(enSala ? listaSala : null, $('salaNombres'));
  vitrina.activa(menuVisible || enSala);
}

// ---------- arranque ----------
export async function iniciarMenu() {
  vitrina = crearVitrina($('vitrina'));
  vitrina.mostrar(EQUIPO_INICIAL, colorJugador);
  for (const b of document.querySelectorAll('#pestanas [data-p]')) b.onclick = () => abrir(b.dataset.p);
  $('btnCuenta').onclick = (e) => { e.stopPropagation(); menuCuenta(); };
  document.addEventListener('click', (e) => { if (!$('cuentaMenu').contains(e.target)) $('cuentaMenu').classList.add('hidden'); });
  $('lgForm').onsubmit = enviarLogin;
  $('lgCambiar').onclick = () => mostrarLogin($('login').dataset.modo === 'crear' ? 'entrar' : 'crear');
  $('lgInvitado').onclick = () => { $('login').classList.add('hidden'); guardado('sf-invitado', '1'); };
  $('btnVolverSala').onclick = cerrarSobreSala;
  vitrina.alInvitar = () => $('btnEnlace').click();
  // Esc cierra lo último que se abrió (la configuración tiene lo suyo)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || configAbierta()) return;
    const ver = (id) => !$(id).classList.contains('hidden');
    let cerro = true;
    if (ver('ruleta')) { const b = $('rlCerrar') || $('rlSaltar'); if (b) b.click(); else cerro = false; }
    else if (ver('login')) $('lgInvitado').click();
    else if (ver('cuentaMenu')) $('cuentaMenu').classList.add('hidden');
    else if (ver('menu') && $('menu').classList.contains('con-ficha')) { sfx.volver(); elegir(null); }
    else if (ver('menu') && $('menu').classList.contains('sobre-sala')) { sfx.volver(); cerrarSobreSala(); }
    else cerro = false;
    if (cerro) e.preventDefault();
  });
  // sin vitrina cuando no se ve ni el menú ni la sala (en la partida)
  const obs = new MutationObserver(() => { ubicarVitrina(); revisarPirata(); });
  obs.observe($('menu'), { attributes: true, attributeFilter: ['class'] });
  obs.observe($('lobby'), { attributes: true, attributeFilter: ['class'] });
  ponerCuenta(comun.cuenta); // null si todavía no contestó el servidor
  abrir('jugar');
  const teniaSesion = !!comun.token;
  await comun.lista; // la pidió cuenta/sesion.js al cargar
  if (comun.cuenta !== cuenta) ponerCuenta(comun.cuenta);
  comun.alCambiar((c) => { if (c !== cuenta) ponerCuenta(c); }); // también si entra o sale en otra pestaña
  montarCuenta($('amigosMenu'), { soloAmigos: true });
  montarCuenta($('amigosSala'), { soloAmigos: true, texto: 'Invitar amigos' });
  if (teniaSesion) {
    if (!comun.token) mostrarLogin('entrar');
  } else if (!guardado('sf-invitado')) mostrarLogin('crear');
}

window.__menu = { sesion, abrir, elegir, api, get vitrina() { return vitrina; }, ponerCuenta, avisoPavos, abrirPirata };
