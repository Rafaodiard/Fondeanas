// Portada de juegos: arma el juego destacado y la lista a partir de juegos.js. No hay que tocar este archivo para
// sumar un juego: se agrega en juegos.js.
import { JUEGOS, SITIO } from './juegos.js';
import '../juegos/comun/cdn.js'; // prueba si los modelos pueden bajar de jsDelivr, para cuando entre a un juego
import { montarCuenta } from '../cuenta/panel.js';

const $ = (id) => document.getElementById(id);

// texto seguro para meter en el HTML
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const jugable = (j) => !j.proximamente && !!j.ruta;
const etiquetas = (j) => (j.etiquetas || []).map((e) => `<li>${esc(e)}</li>`).join('');
const imagen = (j, cls, carga = 'lazy') => (j.imagen
  ? `<img class="${cls}" src="${esc(j.imagen)}" alt="" loading="${carga}" decoding="async">`
  : `<div class="${cls} p-sinimg" aria-hidden="true">${esc((j.nombre || '?').slice(0, 1))}</div>`);

function destacado(j) {
  const el = $('destacado');
  if (!j) { el.remove(); return; }
  el.style.setProperty('--acento', j.color || '#ffd23f');
  el.innerHTML = `
    ${imagen(j, 'p-dest-img', 'eager')}
    <div class="p-dest-sombra" aria-hidden="true"></div>
    <div class="p-dest-texto">
      <p class="p-tipo">${esc(j.tipo)}</p>
      <h1 class="p-dest-nombre">${esc(j.nombre)}</h1>
      <p class="p-desc">${esc(j.descripcion)}</p>
      <ul class="p-etiquetas">${etiquetas(j)}</ul>
      ${jugable(j)
        ? `<a class="p-jugar" href="${esc(j.ruta)}" data-juego="${esc(j.id)}">▶ Jugar</a>`
        : '<span class="p-jugar p-pronto">Próximamente</span>'}
    </div>`;
}

function tarjeta(j) {
  const dentro = `
    <div class="p-tar-img">${imagen(j, 'p-img')}${j.proximamente ? '<span class="p-sello">Próximamente</span>' : ''}</div>
    <div class="p-tar-texto">
      <p class="p-tipo">${esc(j.tipo)}</p>
      <h3 class="p-tar-nombre">${esc(j.nombre)}</h3>
      <p class="p-desc">${esc(j.descripcion)}</p>
      <ul class="p-etiquetas">${etiquetas(j)}</ul>
    </div>
    ${jugable(j) ? '<span class="p-tar-jugar" aria-hidden="true">Jugar ▶</span>' : ''}`;
  const li = document.createElement('li');
  li.className = 'p-item';
  li.style.setProperty('--acento', j.color || '#3fa7ff');
  li.innerHTML = jugable(j)
    ? `<a class="p-tarjeta" href="${esc(j.ruta)}" data-juego="${esc(j.id)}">${dentro}</a>`
    : `<div class="p-tarjeta p-apagada" aria-disabled="true">${dentro}</div>`;
  return li;
}

// la tarjeta "Más juegos en camino" siempre va al final: deja claro que la lista va a crecer
function enCamino() {
  const li = document.createElement('li');
  li.className = 'p-item';
  li.innerHTML = `<div class="p-tarjeta p-camino" aria-label="Más juegos en camino">
    <span class="p-mas" aria-hidden="true">+</span><b>Más juegos en camino</b><span>Pronto vas a encontrar acá juegos nuevos.</span></div>`;
  return li;
}

// logo: la última palabra del nombre va en dorado; con una sola palabra se agrega "Juegos" en dorado
const palabras = SITIO.nombre.trim().split(/\s+/);
const variasPalabras = palabras.length > 1;
const dorada = variasPalabras ? palabras.pop() : 'Juegos';
const logo = $('sitioNombre');
logo.innerHTML = `<span>${esc(palabras.join(' '))}</span><b>${esc(dorada)}</b>`;
logo.setAttribute('aria-label', SITIO.nombre);
$('sitioLema').textContent = SITIO.lema;
document.title = variasPalabras ? SITIO.nombre : `${SITIO.nombre} · Juegos`;
const cuantos = JUEGOS.filter(jugable).length;
$('sitioCuenta').textContent = `${cuantos} ${cuantos === 1 ? 'juego' : 'juegos'}`;

destacado(JUEGOS.find((j) => j.destacado) || JUEGOS[0]);
const lista = $('listaJuegos');
for (const j of JUEGOS) lista.append(tarjeta(j));
lista.append(enCamino());

montarCuenta($('cuenta'));

// para las pruebas (tools/portada/pruebas.mjs)
window.PORTADA = { juegos: JUEGOS.map((j) => j.id) };
