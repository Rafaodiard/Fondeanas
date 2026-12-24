import { h, plata, pausa } from '../util.js';
import { carta } from '../dibujos.js';
import { sonido } from '../sonido.js';

const RES = { gana: 'Gana', empata: 'Empate', pierde: 'Pierde', paso: 'Se pasó', blackjack: '¡Blackjack!' };
const NOMBRE = { pedir: 'Pedir', plantarse: 'Plantarse', doblar: 'Doblar', dividir: 'Dividir' };

export default function montar(mesa) {
  const casa = h('div.mano'), tCasa = h('span.total'), manos = h('div.manos'), acciones = h('div.acciones');
  mesa.pano.classList.add('cartas');
  mesa.pano.append(h('div.fila', {}, h('h3', {}, 'La casa ', tCasa), casa), h('p.lema', {}, 'El blackjack paga 3 a 2 · la casa se planta en 17'), manos);
  const barra = mesa.barra({ boton: 'Repartir', alJugar: empezar });
  mesa.pie.append(barra.el, acciones);
  acciones.hidden = true;
  let puestas = [];                          // cartas ya en la mesa, por mano, para animar solo las nuevas

  function dibujarMano(donde, cartas, clave) {
    const hay = puestas[clave] || [], nuevas = [];
    donde.replaceChildren(...cartas.map((c, i) => { const el = carta(c, hay[i] === c ? '' : '.nueva'); if (hay[i] !== c) nuevas.push(el); return el; }));
    nuevas.forEach((el, i) => { el.style.setProperty('--d', `${i * 0.12}s`); });
    puestas[clave] = [...cartas];
    if (nuevas.length) sonido.tocar('carta');
    return nuevas.length;
  }
  function verManos(v) {
    while (manos.children.length > v.manos.length) manos.lastChild.remove();
    v.manos.forEach((m, i) => {
      let f = manos.children[i];
      if (!f) { f = h('div.fila', {}, h('div.mano'), h('h3')); manos.append(f); }
      f.classList.toggle('activa', v.i === i && v.manos.length > 1);
      f.dataset.res = m.res || '';
      f.lastChild.replaceChildren(h('span.total', {}, `${m.blanda && m.total < 21 ? `${m.total - 10}/` : ''}${m.total}`), ` ${m.res ? RES[m.res] : ''} `, h('small', {}, plata(m.ap)));
      dibujarMano(f.firstChild, m.c, i + 1);
    });
  }
  async function empezar(monto) {
    barra.trabar(true);
    puestas = []; manos.replaceChildren(); casa.replaceChildren(); tCasa.textContent = '';
    const r = await mesa.jugar({ monto });
    if (!r) { barra.trabar(false); return; }
    await mostrar(r);
  }
  async function mostrar(r) {
    const v = r.vista;
    acciones.hidden = true;
    verManos(r.devuelve === undefined ? v : { ...v, manos: v.manos.map((m) => ({ ...m, res: undefined })) });
    if (r.devuelve === undefined) {
      if (!casa.children.length) { dibujarMano(casa, v.casa, 0); tCasa.textContent = v.totalCasa; }
      acciones.replaceChildren(...['pedir', 'plantarse', 'doblar', 'dividir'].filter((a) => v.puede.includes(a)).map((a) => h(a === 'pedir' ? 'button.principal' : 'button.segundo', { type: 'button', onclick: () => hacer(a) }, NOMBRE[a])));
      barra.el.hidden = true; acciones.hidden = false;
      acciones.firstChild.focus({ preventScroll: true });
      return;
    }
    // se da vuelta la carta tapada y la casa pide de a una
    await pausa(450);
    for (let n = 2; n <= v.casa.length; n++) { dibujarMano(casa, v.casa.slice(0, n), 0); await pausa(n === v.casa.length ? 350 : 650); }
    tCasa.textContent = v.totalCasa;
    verManos(v);
    await mesa.cobrar(r, v.manos.length > 1 ? '' : v.manos[0].res === 'blackjack' ? '¡Blackjack!' : v.totalCasa > 21 ? 'La casa se pasó' : v.manos[0].res === 'paso' ? 'Te pasaste' : `La casa tiene ${v.totalCasa}`);
    barra.el.hidden = false; barra.trabar(false);
  }
  async function hacer(a) {
    for (const b of acciones.children) b.disabled = true;
    const r = await mesa.accion(a);
    if (r) return mostrar(r);
    for (const b of acciones.children) b.disabled = false;
  }
  mesa.alEmpujon = mostrar;
}
