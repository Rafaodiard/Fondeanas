import { h, plata, pausa } from '../util.js';
import { sonido } from '../sonido.js';
import { CASAS, FLOJAS, subio } from '../reglas/baldosas.js';

const veces = (x) => `×${x.toFixed(2).replace('.', ',')}`;

export default function montar(mesa) {
  const piso = h('div.baldosas'), ahora = h('dl.marcador'), cuantas = mesa.opciones(FLOJAS.map((f) => [f, `${f} flojas`, `El primer paso paga ${veces(subio(1, f))}`]));
  const baldosas = Array.from({ length: CASAS }, (_, i) => h('button.baldosa', { type: 'button', 'aria-label': `Baldosa ${i + 1}`, disabled: true, onclick: () => pisar(i) }));
  piso.append(...baldosas);
  mesa.pano.classList.add('camino');
  mesa.pano.append(piso, h('div.costado', {}, ahora, cuantas.el));
  const barra = mesa.barra({ boton: 'Entrar', alJugar: empezar }), cobrar = h('button.principal', { type: 'button', onclick: () => hacer('cobrar') }, 'Cobrar');
  const turno = mesa.turnos(barra, cobrar);
  let monto = 0, ocupado = false;
  const marcar = (v) => ahora.replaceChildren(h('div', {}, h('dt', {}, 'Vas'), h('dd', {}, veces(v?.x ?? 1))), h('div', {}, h('dt', {}, 'Próximo paso'), h('dd', {}, v && !v.flojas ? veces(v.sigue) : '–')));
  marcar();

  function ver(v) {
    baldosas.forEach((b, i) => {
      b.className = 'baldosa'; b.disabled = !!v.flojas || v.pisadas.includes(i);
      if (v.pisadas.includes(i)) b.classList.add('firme');
      if (v.flojas?.includes(i)) b.classList.add(i === v.cayo ? 'cayo' : 'floja');
      if (b.disabled) delete b.dataset.sigue; else b.dataset.sigue = '';
    });
    marcar(v);
    cobrar.disabled = !v.pisadas.length; cobrar.textContent = v.pisadas.length ? `Cobrar ${plata(Math.floor(monto * v.x + 1e-6))}` : 'Pisá una baldosa';
  }
  async function empezar(m) {
    monto = m; barra.trabar(true); cuantas.trabar(true);
    const r = await mesa.jugar({ monto, lado: cuantas.valor });
    if (!r) { barra.trabar(false); cuantas.trabar(false); return; }
    ver(r.vista); turno(true); mesa.decir('Elegí por dónde caminar.');
  }
  const pisar = (i) => hacer('pisar', { i });
  async function hacer(a, d) {
    if (ocupado) return;
    ocupado = true;
    const r = await mesa.accion(a, d);
    ocupado = false;
    if (r) await mostrar(r);
  }
  async function mostrar(r) {
    ver(r.vista);
    if (r.devuelve === undefined) { sonido.tocar('piedra'); return; }
    const cayo = r.vista.cayo >= 0;
    if (cayo) sonido.tocar('explota');
    cobrar.disabled = true;
    await pausa(cayo ? 600 : 200);
    await mesa.cobrar(r, cayo ? 'Pisaste una floja' : r.vista.pisadas.length ? `Saliste con ${veces(r.vista.x)}` : '');
    turno(false); barra.trabar(false); cuantas.trabar(false);
  }
  mesa.alEmpujon = mostrar;
}
