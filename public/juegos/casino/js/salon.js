// El salón: el ascensor con los pisos abiertos y las mesas del piso. Cada piso tiene las de los anteriores y suma las suyas.
import { h, plata } from './util.js';
import { ICONO } from './dibujos.js';
import { PISOS, JUEGOS } from './reglas.js';
import { sonido } from './sonido.js';

export function crearSalon({ alSentarse }) {
  const el = h('section.salon'), ascensor = h('nav.ascensor', { 'aria-label': 'Ascensor' }), titulo = h('h2'), lema = h('p.nota'), mesas = h('ul.mesas');
  el.append(ascensor, h('div.sala', {}, h('header', {}, titulo, lema), mesas));
  let piso = 0, abiertos = 0;

  return {
    el, get piso() { return piso; },
    irA(n) { piso = n; },
    ver(E, gente) {
      const ab = PISOS.filter((p) => p.noche <= E.noche).length;
      if (!piso || ab > abiertos) piso = ab;          // la primera vez y cuando se abre uno, al más alto
      piso = Math.min(piso, ab); abiertos = ab;
      const P = PISOS[piso - 1];
      document.body.dataset.piso = piso;
      ascensor.replaceChildren(...[...PISOS].reverse().map((p) => {
        const abierto = p.n <= ab;
        return h('button.boton-piso', { type: 'button', disabled: !abierto, 'aria-current': p.n === piso ? 'true' : null, title: abierto ? p.nombre : `Se abre en la noche ${p.noche}`, onclick: () => { piso = p.n; sonido.tocar('sube'); this.ver(E, gente); } },
          h('b', {}, String(p.n)), h('span', {}, abierto ? p.nombre : `Noche ${p.noche}`));
      }));
      ascensor.hidden = PISOS.length < 2;
      titulo.textContent = PISOS.length > 1 ? `Piso ${P.n} · ${P.nombre}` : P.nombre;
      lema.textContent = P.lema;
      mesas.replaceChildren(...JUEGOS.filter((j) => j.piso <= piso).sort((a, b) => b.piso - a.piso).map((j) => {
        const aca = gente.filter((g) => g.donde === j.id);
        return h('li', {}, h(`button.mesita${j.piso === piso && piso > 1 ? '.propia' : ''}`, { type: 'button', 'data-juego': j.id, onclick: () => alSentarse(j) },
          h('span.dib', { html: ICONO[j.id] }), h('b', {}, j.nombre), h('small', {}, j.lema),
          E.juegoNoche === j.id ? h('em', {}, 'Juego de la noche: +10 %') : null,
          aca.length ? h('span.aca', {}, ...aca.map((g) => h('i', { style: { '--c': g.color }, title: g.nombre }, g.nombre.slice(0, 1).toUpperCase()))) : null));
      }));
    },
  };
}
export const textoObjetivo = (E) => (E.plata >= E.objetivo ? `Llegaste a ${plata(E.objetivo)}` : `Faltan ${plata(E.objetivo - E.plata)} para ${plata(E.objetivo)}`);
