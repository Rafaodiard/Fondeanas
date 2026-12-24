import { h, plata, pausa, ms } from '../util.js';
import { gallina, auto } from '../dibujos.js';
import { sonido } from '../sonido.js';
import { CARRILES, subio } from '../reglas/gallina.js';

const COLOR = ['#c3202e', '#2f6fb2', '#e9a63a', '#efe6d2', '#3f7a4d', '#7a4fb0'];

export default function montar(mesa) {
  const carriles = CARRILES.map((_, i) => h('div.carril', {}, h('b', {}, `×${String(subio(i + 1)).replace('.', ',')}`), h('span.auto', { style: { '--v': `${1.5 + (i * 7 % 5) * 0.28}s`, '--t': `${-(i * 0.67 % 2)}s` }, html: auto(COLOR[i % COLOR.length]) })));
  const ave = h('div.gallina', { html: gallina }), ruta = h('div.ruta', {}, h('div.vereda'), ...carriles, h('div.vereda.meta', {}, h('b', {}, 'Llegó')), ave), ventana = h('div.cruce', {}, ruta);
  mesa.pano.append(ventana);
  const barra = mesa.barra({ boton: 'Salir a la ruta', alJugar: empezar }), cruzar = h('button.segundo', { type: 'button', onclick: () => hacer('cruzar') }, 'Cruzar un carril'), cobrar = h('button.principal', { type: 'button', onclick: () => hacer('cobrar') }, 'Cobrar');
  const turno = mesa.turnos(barra, cruzar, cobrar);
  let monto = 0;
  const poner = (n) => { ruta.style.setProperty('--n', n); ruta.style.setProperty('--corre', Math.max(0, n - 1)); carriles.forEach((c, i) => c.classList.toggle('pasado', i < n)); };
  poner(0);

  async function empezar(m) {
    monto = m; barra.trabar(true); ave.className = 'gallina'; poner(0);
    const r = await mesa.jugar({ monto });
    if (!r) { barra.trabar(false); return; }
    cobrar.textContent = 'Cobrar'; cobrar.disabled = true; cruzar.disabled = false;
    turno(true); mesa.decir('Cuando cobrás, la gallina se queda en ese carril.');
  }
  async function hacer(a) {
    cruzar.disabled = cobrar.disabled = true;
    const r = await mesa.accion(a);
    if (r) await mostrar(r, a);
  }
  async function mostrar(r, a) {
    const v = r.vista;
    if (a === 'cruzar') {
      const c = carriles[v.n - 1];
      if (v.choco) { c.classList.add('peligro'); c.style.setProperty('--ya', `${ms(420)}ms`); }
      ave.classList.add('salta'); sonido.tocar('coco'); poner(v.n);
      await pausa(v.choco ? 330 : 380);
      ave.classList.remove('salta');
      if (v.choco) { ave.classList.add('vuela-lejos'); sonido.tocar('bocina'); await pausa(700); c.classList.remove('peligro'); }
    }
    if (r.devuelve === undefined) {
      cruzar.disabled = false; cobrar.disabled = false; cobrar.textContent = `Cobrar ${plata(Math.floor(monto * v.x + 1e-6))}`;
      cruzar.focus({ preventScroll: true });
      return;
    }
    await mesa.cobrar(r, v.choco ? `La agarró un auto en el carril ${v.n}` : v.n === CARRILES.length ? '¡Cruzó toda la ruta!' : v.n ? `A salvo en el carril ${v.n}` : '');
    turno(false); barra.trabar(false);
  }
  mesa.alEmpujon = (r) => mostrar(r);
}
