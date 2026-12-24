import { h, pausa, ms } from '../util.js';
import { dado } from '../dibujos.js';
import { sonido } from '../sonido.js';

export default function montar(mesa) {
  const dados = h('div.dados', {}, ...[3, 4].map((n) => h('div.uno', { html: dado(n) })));
  const puntos = h('ol.marcas', { 'aria-label': 'Número marcado' }, ...[4, 5, 6, 8, 9, 10].map((n) => h('li', { 'data-n': n }, String(n))));
  const tiros = h('ol.salieron', { 'aria-label': 'Tiros de esta ronda' });
  let lado = 'pase';
  const op = (id, t, sub) => h('button.eleccion', { type: 'button', 'data-lado': id, 'aria-pressed': String(id === lado), onclick: () => { lado = id; for (const b of lados.children) b.setAttribute('aria-pressed', String(b.dataset.lado === id)); sonido.tocar('boton'); } }, h('b', {}, t), h('small', {}, sub));
  const lados = h('div.elecciones', {}, op('pase', 'Pase', 'Primer tiro: 7 u 11 gana; 2, 3 o 12 pierde. Con otro número, tiene que repetirse antes que un 7.'), op('nopase', 'No pase', 'Al revés: 2 o 3 gana, 7 u 11 pierde y 12 empata. Con un número marcado, gana con el 7.'));
  mesa.pano.classList.add('craps');
  mesa.pano.append(puntos, dados, tiros, lados);
  const barra = mesa.barra({ boton: 'Tirar', alJugar: empezar }), tirar = h('button.principal', { type: 'button', onclick: seguir }, 'Tirar otra vez'), accion = h('div.acciones', {}, tirar);
  accion.hidden = true;
  mesa.pie.append(barra.el, accion);
  const trabar = (si) => { barra.trabar(si); for (const b of lados.children) b.disabled = si; };
  const marcar = (n) => { for (const li of puntos.children) li.classList.toggle('es', Number(li.dataset.n) === n); };

  async function rodar([a, b]) {
    sonido.tocar('dado');
    dados.classList.add('rueda'); dados.style.setProperty('--t', `${ms(800)}ms`);
    for (let i = 0; i < 7; i++) { for (const d of dados.children) d.innerHTML = dado(1 + Math.floor(Math.random() * 6)); await pausa(110); }
    dados.classList.remove('rueda');
    dados.children[0].innerHTML = dado(a); dados.children[1].innerHTML = dado(b);
    tiros.prepend(h('li', {}, String(a + b)));
    if (tiros.children.length > 9) tiros.lastChild.remove();
  }
  async function mostrar(r) {
    const { d, marca, gana } = r.vista, suma = d[0] + d[1];
    tirar.disabled = true;
    await rodar(d);
    if (r.devuelve === undefined) {
      marcar(marca);
      mesa.decir(lado === 'pase' ? `Salió ${suma}. Tiene que volver a salir el ${marca} antes que un 7.` : `Salió ${suma}. Tiene que salir un 7 antes que el ${marca}.`);
      barra.el.hidden = true; accion.hidden = false; tirar.disabled = false; tirar.focus({ preventScroll: true });
      return;
    }
    accion.hidden = true; barra.el.hidden = false;
    await mesa.cobrar(r, `Salió ${suma}: ${gana === 'nadie' ? 'empate' : gana === 'pase' ? 'gana el pase' : 'gana el no pase'}`);
    marcar(0); trabar(false);
  }
  async function empezar(monto) {
    trabar(true); marcar(0); tiros.replaceChildren();
    const r = await mesa.jugar({ monto, lado });
    if (r) await mostrar(r); else trabar(false);
  }
  async function seguir() { tirar.disabled = true; const r = await mesa.accion('tirar'); if (r) await mostrar(r); else tirar.disabled = false; }
  mesa.alEmpujon = mostrar;
}
