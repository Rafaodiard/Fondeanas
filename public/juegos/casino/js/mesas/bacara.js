import { h, pausa } from '../util.js';
import { carta } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { puntaje } from '../reglas/bacara.js';

const NOMBRE = { punto: 'Punto', banca: 'Banca', empate: 'Empate' };

export default function montar(mesa) {
  let lado = 'punto';
  const manos = {}, totales = {};
  const fila = (id) => { manos[id] = h('div.mano'); totales[id] = h('span.total'); return h('div.fila', { 'data-id': id }, h('h3', {}, `${NOMBRE[id]} `, totales[id]), manos[id]); };
  const filas = h('div.dos', {}, fila('punto'), fila('banca'));
  const lados = h('div.elecciones', {}, ...[['punto', 'Punto', 'Paga 1 a 1'], ['empate', 'Empate', 'Paga 8 a 1'], ['banca', 'Banca', 'Paga 0,95 a 1']].map(([id, t, sub]) => h('button.eleccion', { type: 'button', 'data-lado': id, 'aria-pressed': String(id === lado), onclick: () => { lado = id; for (const b of lados.children) b.setAttribute('aria-pressed', String(b.dataset.lado === id)); sonido.tocar('boton'); } }, h('b', {}, t), h('small', {}, sub))));
  mesa.pano.classList.add('cartas');
  mesa.pano.append(filas, lados);
  const barra = mesa.barra({ boton: 'Repartir', alJugar: jugar });
  mesa.pie.append(barra.el);
  const trabar = (si) => { barra.trabar(si); for (const b of lados.children) b.disabled = si; };

  async function jugar(monto) {
    trabar(true);
    for (const f of filas.children) f.dataset.res = '';
    for (const id of ['punto', 'banca']) { manos[id].replaceChildren(); totales[id].textContent = ''; }
    const r = await mesa.jugar({ monto, lado });
    if (r) {
      const v = r.vista, poner = async (id, n) => {
        if (v[id][n] === undefined) return;
        if (n === 2) await pausa(350);
        manos[id].append(carta(v[id][n], '.nueva')); totales[id].textContent = puntaje(v[id].slice(0, n + 1)); sonido.tocar('carta');
        await pausa(420);
      };
      for (const n of [0, 1, 2]) for (const id of ['punto', 'banca']) await poner(id, n);
      for (const f of filas.children) f.dataset.res = v.gana === f.dataset.id ? 'gana' : v.gana === 'empate' ? 'empata' : 'pierde';
      await mesa.cobrar(r, v.gana === 'empate' ? `Empate en ${v.a}` : `Gana ${v.gana === 'punto' ? 'el punto' : 'la banca'}, ${Math.max(v.a, v.b)} a ${Math.min(v.a, v.b)}`);
    }
    trabar(false);
  }
}
