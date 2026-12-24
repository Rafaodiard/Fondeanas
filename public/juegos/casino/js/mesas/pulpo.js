import { h, plata, pausa } from '../util.js';
import { pulpo, MANO } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { MANOS, subio } from '../reglas/pulpo.js';

const NOMBRE = { piedra: 'Piedra', papel: 'Papel', tijera: 'Tijera' };
const veces = (x) => `×${String(x).replace('.', ',')}`;
const svg = (k) => `<svg viewBox="0 0 64 64" aria-hidden="true">${MANO[k]}</svg>`;

export default function montar(mesa) {
  const bicho = h('div.pulpo', { html: pulpo }), suya = h('div.jugada', { html: svg('duda') }), mia = h('div.jugada.mia', { html: svg('duda') }), escalera = h('ol.escalera', {}, ...Array.from({ length: 10 }, (_, i) => h('li', {}, veces(subio(i + 1)))));
  mesa.pano.classList.add('acuario');
  mesa.pano.append(escalera, h('div.duelo', {}, bicho, suya, h('span.contra', {}, 'contra'), mia));
  const manos = MANOS.map((k) => h('button.segundo.mano3', { type: 'button', onclick: () => hacer(k), html: `${svg(k)}<span>${NOMBRE[k]}</span>` })), cobrar = h('button.principal', { type: 'button', onclick: () => hacer('cobrar') }, 'Cobrar');
  const barra = mesa.barra({ boton: 'Desafiar', alJugar: empezar }), turno = mesa.turnos(barra, ...manos, cobrar), botones = [...manos, cobrar];
  let monto = 0;
  const marcar = (n) => [...escalera.children].forEach((li, i) => { li.classList.toggle('es', i < n); });

  async function empezar(m) {
    monto = m; barra.trabar(true); marcar(0); suya.innerHTML = mia.innerHTML = svg('duda'); bicho.dataset.cara = '';
    const r = await mesa.jugar({ monto });
    if (!r) { barra.trabar(false); return; }
    for (const b of manos) b.disabled = false;
    cobrar.disabled = true; cobrar.textContent = 'Cobrar';
    turno(true); mesa.decir('¿Qué sacás?');
  }
  async function hacer(a) {
    for (const b of botones) b.disabled = true;
    const r = await mesa.accion(a);
    if (r) await mostrar(r);
  }
  async function mostrar(r) {
    const v = r.vista;
    if (v.yo) {
      mia.innerHTML = svg('piedra'); suya.innerHTML = svg('piedra');
      for (const el of [mia, suya]) { el.classList.remove('sacude'); el.getBoundingClientRect(); el.classList.add('sacude'); }
      for (let i = 0; i < 3; i++) { sonido.tocar('tic'); await pausa(210); }
      for (const el of [mia, suya]) el.classList.remove('sacude');
      mia.innerHTML = svg(v.yo); suya.innerHTML = svg(v.pulpo); sonido.tocar('plop');
      bicho.dataset.cara = v.res === 'gana' ? 'triste' : v.res === 'pierde' ? 'contento' : '';
      marcar(v.n);
      await pausa(450);
    }
    if (r.devuelve === undefined) {
      for (const b of manos) b.disabled = false;
      cobrar.disabled = !v.n; cobrar.textContent = v.n ? `Cobrar ${plata(Math.floor(monto * v.x + 1e-6))}` : 'Cobrar';
      mesa.decir(v.res === 'empate' ? 'Empate. Otra vez.' : `¡Le ganaste! Si seguís y ganás, ${veces(v.sigue)}.`, v.res === 'gana' ? 'gana' : '');
      if (v.res === 'gana') sonido.tocar('sube');
      return;
    }
    await mesa.cobrar(r, v.res === 'pierde' ? `${NOMBRE[v.pulpo]} le gana a ${NOMBRE[v.yo].toLowerCase()}` : v.n ? `Le ganaste ${v.n} ${v.n === 1 ? 'vez' : 'veces'}` : '');
    turno(false); barra.trabar(false);
  }
  mesa.alEmpujon = mostrar;
}
