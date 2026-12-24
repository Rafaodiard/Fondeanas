import { h, plata, pausa } from '../util.js';
import { TAROT } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { CARTAS, MAXIMO } from '../reglas/tarot.js';

const veces = (x) => `×${String(x).replace('.', ',')}`;
const cara = (c) => `<b>${veces(CARTAS[c].x)}</b><svg viewBox="0 0 64 64" aria-hidden="true">${TAROT[CARTAS[c].id]}</svg><span>${CARTAS[c].nombre}</span>`;

export default function montar(mesa) {
  const cartas = CARTAS.map((_, i) => h('button.destino', { type: 'button', disabled: true, 'aria-label': `Carta ${i + 1}, tapada`, onclick: () => hacer('vuelta', { i }) }, h('span.adentro', {}, h('span.atras'), h('span.frente'))));
  const lista = h('ul.quedan', { 'aria-label': 'Lo que hay en el mazo' }, ...CARTAS.map((c) => h('li', { 'data-t': c.x > 1 ? 'bien' : c.x === 1 ? '' : 'mal' }, h('span', {}, c.nombre), h('b', {}, veces(c.x)))));
  const total = h('b.veces', {}, '×1');
  mesa.pano.classList.add('vidente');
  mesa.pano.append(h('div.tirada', {}, ...cartas), h('div.costado', {}, total, lista));
  const barra = mesa.barra({ boton: 'Mezclar', alJugar: empezar }), cobrar = h('button.principal', { type: 'button', onclick: () => hacer('cobrar') }, 'Cobrar'), turno = mesa.turnos(barra, cobrar);
  let monto = 0, ocupado = false;

  function ver(v) {
    const vista = new Map(v?.vueltas || []);
    cartas.forEach((b, i) => {
      const c = vista.get(i) ?? v?.mazo?.[i];
      b.classList.toggle('vuelta', c !== undefined); b.classList.toggle('elegida', vista.has(i));
      if (c !== undefined) { b.querySelector('.frente').innerHTML = cara(c); b.setAttribute('aria-label', `${CARTAS[c].nombre}, ${veces(CARTAS[c].x)}`); } else b.setAttribute('aria-label', `Carta ${i + 1}, tapada`);
      b.disabled = !v || c !== undefined || !!v.mazo;
      if (b.disabled) delete b.dataset.sigue; else b.dataset.sigue = '';
    });
    const salieron = new Set([...vista.values()]);
    [...lista.children].forEach((li, c) => li.classList.toggle('salio', salieron.has(c)));
    total.textContent = veces(v?.x ?? 1);
    cobrar.disabled = !vista.size; cobrar.textContent = vista.size ? `Cobrar ${plata(Math.floor(monto * v.x + 1e-6))}` : 'Elegí una carta';
  }
  ver(null);
  async function empezar(m) {
    monto = m; barra.trabar(true); ver(null);
    for (const b of cartas) b.classList.add('mezcla');
    sonido.tocar('carta');
    const r = await mesa.jugar({ monto });
    await pausa(450);
    for (const b of cartas) b.classList.remove('mezcla');
    if (!r) { barra.trabar(false); return; }
    ver(r.vista); turno(true); mesa.decir(`Da vuelta hasta ${MAXIMO} cartas. Lo apostado se multiplica por todas.`);
  }
  async function hacer(a, d) {
    if (ocupado) return;
    ocupado = true;
    const r = await mesa.accion(a, d);
    if (r) await mostrar(r);
    ocupado = false;
  }
  async function mostrar(r) {
    const v = r.vista;
    ver({ ...v, mazo: undefined }); sonido.tocar('carta');
    if (r.devuelve === undefined) { const quedan = MAXIMO - v.vueltas.length; mesa.decir(`Vas ${veces(v.x)}. ${quedan === 1 ? 'Queda' : 'Quedan'} ${quedan}.`); return; }
    for (const b of cartas) b.disabled = true;
    cobrar.disabled = true;
    await pausa(700);
    ver(v); cobrar.disabled = true;
    await pausa(400);
    await mesa.cobrar(r, v.vueltas.length ? (v.x === 0 ? 'Salió la Muerte' : `Terminaste con ${veces(v.x)}`) : '');
    turno(false); barra.trabar(false);
  }
  mesa.alEmpujon = mostrar;
}
