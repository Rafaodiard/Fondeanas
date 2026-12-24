// Lo que se ve en la partida con el mouse suelto (#clickToPlay):
// - la primera vez, "Hacé clic para jugar";
// - después de haber jugado (Esc), la pausa: seguir, configuración, mapa, salir, los desafíos del día y las teclas.
// La partida no se frena: es de a muchos, y el panel lo avisa. main.js decide cuándo mostrarla.
import { DESAFIO } from './desafios.js';
import { ICONOS } from './hud.js';
import { teclaDe } from './controles.js';

const TECLAS = [
  [['recargar'], 'Recargar'], [['interactuar'], 'Usar y levantar'], [['construirPared', 'construirPiso', 'construirRampa', 'construirTecho'], 'Construir'],
  [['editar'], 'Editar'], [['bailar'], 'Bailar'], [['marcar'], 'Marcar'], [['mapa'], 'Mapa'],
];

/** caja: #clickToPlay. seguir(), config(), abrirMapa() y salir() hacen lo de cada botón; sesion.cuenta trae los desafíos. */
export function crearPausa({ caja, sesion, sfx, seguir, config, abrirMapa, salir }) {
  const $ = (s) => caja.querySelector(s);
  const desafios = $('.p-desafios'), teclas = $('.p-teclas'), btnSalir = $('#btnSalirPartida'), textoSalir = btnSalir.textContent;
  let jugo = false, seguroT = 0;

  const boton = (b, fn) => b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  boton($('#btnSeguir'), seguir);
  boton($('#btnPausaConfig'), config);
  boton($('#btnPausaMapa'), abrirMapa);
  // salir pide un segundo clic: está al lado de los otros botones y no se puede deshacer
  boton(btnSalir, () => {
    if (btnSalir.classList.contains('seguro')) { salir(); return; }
    btnSalir.classList.add('seguro');
    btnSalir.textContent = '¿Seguro? Clic otra vez';
    seguroT = setTimeout(noSalir, 3500);
  });
  function noSalir() {
    clearTimeout(seguroT);
    btnSalir.classList.remove('seguro');
    btnSalir.textContent = textoSalir;
  }

  function nodo(tag, clase, texto, ...hijos) {
    const e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto) e.textContent = texto;
    e.append(...hijos);
    return e;
  }
  function pintar() {
    const lista = sesion.cuenta?.desafios?.lista || [];
    desafios.classList.toggle('hidden', !lista.length);
    desafios.replaceChildren(nodo('h3', '', 'Desafíos del día'), ...lista.filter((x) => DESAFIO[x.id]).map((x) => {
      const def = DESAFIO[x.id], listo = x.n >= def.meta;
      const ico = nodo('i', 'ico'), barra = nodo('i');
      ico.innerHTML = ICONOS[def.icono] || '';
      barra.style.transform = `scaleX(${Math.min(1, x.n / def.meta).toFixed(3)})`;
      return nodo('div', `p-desafio${listo ? ' listo' : ''}`, '', ico, nodo('div', '', '', nodo('b', '', def.texto), nodo('span', 'avance', '', barra)),
        nodo('em', '', listo ? 'Listo' : `${x.n}/${def.meta}`));
    }));
    teclas.replaceChildren(nodo('h3', '', 'Teclas'), nodo('dl', '', '', ...TECLAS.flatMap(([ids, que]) => [
      nodo('dt', '', '', ...ids.map((id) => nodo('kbd', '', teclaDe(id)))), nodo('dd', '', que),
    ])));
  }

  return {
    /** Se capturó el mouse: desde ahora, con el mouse suelto se ve la pausa. */
    jugando() { jugo = true; },
    /** Partida nueva: vuelve a "Hacé clic para jugar". */
    reiniciar() { jugo = false; },
    mostrar(si) {
      if (si) { caja.classList.toggle('pausa', jugo); if (jugo) { pintar(); if (caja.classList.contains('hidden')) sfx.abre(); } } else noSalir();
      caja.classList.toggle('hidden', !si);
    },
  };
}
