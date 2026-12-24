import { h, pausa } from '../util.js';
import { carta } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { PAGOS } from '../reglas/poker.js';

export default function montar(mesa) {
  const tabla = h('ul.pagos', {}, ...PAGOS.map(([id, n, x]) => h('li', { 'data-id': id }, h('span', {}, n), h('b', {}, `×${x}`))));
  const cartas = h('div.cinco'), cambiar = h('button.principal', { type: 'button', onclick: cambio }, 'Cambiar');
  mesa.pano.classList.add('cartas');
  mesa.pano.append(tabla, cartas);
  const barra = mesa.barra({ boton: 'Repartir', alJugar: empezar }), accion = h('div.acciones', {}, cambiar);
  accion.hidden = true;
  mesa.pie.append(barra.el, accion);
  let guardar = [], actuales = [];

  const marcar = (id) => { for (const li of tabla.children) li.classList.toggle('es', li.dataset.id === id); };
  function ver(c, activas) {
    cartas.replaceChildren(...c.map((x, i) => {
      const nueva = actuales[i] !== x, el = carta(x, nueva ? '.nueva' : '');
      el.style.setProperty('--d', `${i * 0.07}s`);
      const b = h('button.guarda', { type: 'button', disabled: !activas, 'aria-pressed': String(!!guardar[i]), onclick: () => { guardar[i] = !guardar[i]; b.setAttribute('aria-pressed', String(guardar[i])); sonido.tocar('boton'); textoBoton(); } }, el, h('span', {}, 'Guardar'));
      return b;
    }));
    actuales = [...c];
    sonido.tocar('carta');
  }
  const textoBoton = () => { const n = guardar.filter((x) => !x).length; cambiar.textContent = n ? `Cambiar ${n}` : 'Quedarse con todas'; };
  ver([null, null, null, null, null], false);

  async function empezar(monto) {
    barra.trabar(true); marcar(null); guardar = [0, 0, 0, 0, 0]; actuales = [];
    const r = await mesa.jugar({ monto });
    if (!r) { barra.trabar(false); return; }
    ver(r.vista.c, true); marcar(r.vista.mano);
    mesa.decir('Tocá las cartas que querés guardar.');
    textoBoton();
    barra.el.hidden = true; accion.hidden = false; cambiar.disabled = false;
  }
  async function cambio() {
    cambiar.disabled = true;
    const r = await mesa.accion('cambiar', { guardar: guardar.map((x) => (x ? 1 : 0)) });
    if (r) await terminar(r); else cambiar.disabled = false;
  }
  async function terminar(r) {
    ver(r.vista.c, false);
    await pausa(600);
    marcar(r.vista.mano);
    accion.hidden = true; barra.el.hidden = false;
    await mesa.cobrar(r, PAGOS.find((p) => p[0] === r.vista.mano)?.[1] || 'Nada esta vez');
    barra.trabar(false);
  }
  mesa.alEmpujon = terminar;
}
