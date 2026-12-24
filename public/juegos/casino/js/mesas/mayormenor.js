import { h, plata, pausa } from '../util.js';
import { carta } from '../dibujos.js';
import { sonido } from '../sonido.js';

const veces = (x) => `×${x.toFixed(2).replace('.', ',')}`;

export default function montar(mesa) {
  const fila = h('div.mano.larga'), marcador = h('b.veces', {}, '×1,00');
  mesa.pano.classList.add('cartas');
  mesa.pano.append(marcador, fila, h('p.lema', {}, 'El as es la más baja · si sale el mismo número, no cuenta'));
  const boton = (a) => h('button.segundo.flecha', { type: 'button', 'data-a': a, onclick: () => hacer(a) }), mayor = boton('mayor'), menor = boton('menor'), cobrar = h('button.principal', { type: 'button', onclick: () => hacer('cobrar') }, 'Cobrar');
  const barra = mesa.barra({ boton: 'Dar carta', alJugar: empezar }), turno = mesa.turnos(barra, menor, mayor, cobrar), botones = [mayor, menor, cobrar];
  let monto = 0;
  fila.append(carta(null));

  function ver(v, nuevas = 1) {
    fila.replaceChildren(...v.cartas.map((c, i) => carta(c, i >= v.cartas.length - nuevas ? '.nueva' : '')));
    sonido.tocar('carta');
    marcador.textContent = veces(v.x);
    mayor.innerHTML = `Mayor <small>${v.mayor ? veces(v.mayor) : 'imposible'}</small>`; menor.innerHTML = `Menor <small>${v.menor ? veces(v.menor) : 'imposible'}</small>`;
    mayor.disabled = !v.mayor; menor.disabled = !v.menor; cobrar.disabled = !v.aciertos;
    cobrar.textContent = v.aciertos ? `Cobrar ${plata(Math.floor(monto * v.x + 1e-6))}` : 'Cobrar';
  }
  async function empezar(m) {
    monto = m; barra.trabar(true);
    const r = await mesa.jugar({ monto });
    if (!r) { barra.trabar(false); return; }
    ver(r.vista); turno(true); mesa.decir('¿La próxima es más alta o más baja?');
  }
  async function hacer(a) {
    for (const b of botones) b.disabled = true;
    const r = await mesa.accion(a);
    if (r) await mostrar(r, a === 'cobrar' ? 0 : 1);
  }
  async function mostrar(r, nuevas = 0) {
    const v = r.vista;
    ver(v, nuevas);
    if (r.devuelve === undefined) { mesa.decir(v.igual ? 'El mismo número: no cuenta. Elegí de nuevo.' : `¡Bien! Llevás ${v.aciertos}. ¿Seguís?`, v.igual ? '' : 'gana'); if (!v.igual) sonido.tocar('sube'); return; }
    for (const b of botones) b.disabled = true;
    await pausa(500);
    await mesa.cobrar(r, v.mal ? 'No era' : `Cobraste con ${v.aciertos} ${v.aciertos === 1 ? 'acierto' : 'aciertos'}`);
    turno(false); barra.trabar(false);
  }
  mesa.alEmpujon = (r) => mostrar(r);
}
