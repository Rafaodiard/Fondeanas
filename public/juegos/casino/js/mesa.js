// Una mesa abierta: le da a cada juego (mesas/<id>.js) lo que necesita para apostar, seguir la ronda y cobrar. El juego dibuja
// en `mesa.pano` y pone sus botones en `mesa.pie`.
//
//   const r = await mesa.jugar({ monto })      // r = { vista, puso, devuelve?, extra? } del servidor, o null si no se pudo
//   const r = await mesa.accion('pedir')       // sigue la ronda
//   await mesa.cobrar(r, 'Salió el 17')        // después de la animación: recién ahí se mueve la plata de todos
//   mesa.alEmpujon = (r) => …                  // el servidor siguió la ronda solo (tiempo, explotó…)
import { h, plata, pausa } from './util.js';
import { ficha } from './dibujos.js';
import { sonido } from './sonido.js';
import { maximo } from './reglas.js';

const FICHAS = [[10, 50, 100, 500], [50, 100, 500, 1000], [100, 500, 1000, 5000], [500, 1000, 5000, 10000], [1000, 5000, 10000, 50000]];
export const fichasPara = (p) => FICHAS[p < 5000 ? 0 : p < 12000 ? 1 : p < 40000 ? 2 : p < 120000 ? 3 : 4];
let numero = 0;
const ultimoMonto = new Map();           // lo que se venía apostando en cada juego

export function crearMesa({ juego, red, estado, alGanar, alOcupar }) {
  let espera = null, ronda = null;
  const pano = h('div.pano'), pie = h('div.pie'), cartel = h('p.cartel', { role: 'status', 'aria-live': 'polite' });
  const el = h('section.mesa', { 'data-juego': juego.id }, pano, cartel, pie);

  const mesa = {
    el, pano, pie, juego, alEmpujon: null, alPlata: null,
    get plata() { return estado().plata; },
    get maximo() { return maximo(estado().plata, estado().tope); },
    get enRonda() { return ronda !== null; },
    decir(t, tipo = '') { cartel.textContent = t; cartel.className = `cartel ${tipo}`; },
    pedir(msg) { return new Promise((ok) => { espera = ok; red.mandar(msg); }); },
    async jugar(op) {
      if (ronda !== null) return null;
      ronda = ++numero; mesa.empezo = false; alOcupar(true);
      this.decir('');
      return this.pedir({ t: 'jugar', juego: juego.id, n: ronda, op });
    },
    accion(a, d) { return ronda === null ? Promise.resolve(null) : this.pedir({ t: 'accion', n: ronda, a, d }); },
    async cobrar(r, texto = '') {
      const vuelve = r.devuelve + r.extra, neto = vuelve - r.puso;
      red.mandar({ t: 'cobrar', n: ronda });
      ronda = null; alOcupar(false);
      const cuanto = neto > 0 ? `Ganaste ${plata(neto)}${r.extra ? ` (${plata(r.extra)} por el juego de la noche)` : ''}` : neto === 0 ? 'Recuperaste lo apostado' : vuelve > 0 ? `Perdiste ${plata(-neto)}` : `Perdiste ${plata(r.puso)}`;
      this.decir(texto ? `${texto}${/[!?]$/.test(texto) ? '' : '.'} ${cuanto}` : cuanto, neto > 0 ? 'gana' : neto < 0 ? 'pierde' : '');
      sonido.tocar(neto >= r.puso * 4 && neto > 0 ? 'golpe' : neto > 0 ? 'gana' : neto < 0 ? 'pierde' : 'ficha');
      if (neto > 0) alGanar(neto, neto >= r.puso * 4, el);
      await pausa(250);
    },
    // mensajes del servidor (main.js)
    recibir(m) {
      if (m.t === 'no') { if (m.n !== ronda) return; const f = espera; espera = null; mesa.decir(m.error, 'pierde'); if (!mesa.empezo) { ronda = null; alOcupar(false); } f?.(null); return; }
      if (m.n !== ronda) return;
      mesa.empezo = m.devuelve === undefined; // con la ronda empezada, un "no" no la termina
      if (espera) { const f = espera; espera = null; f(m); } else mesa.alEmpujon?.(m);
    },
    actualizar() { mesa.alPlata?.(); },
    cerrar() { ronda = null; espera = null; mesa.limpiar?.(); el.remove(); },

    /** Pone la barra y, en su lugar mientras dura la ronda, estos botones. Devuelve f(si): true = mostrar los botones. */
    turnos(barra, ...botones) {
      const acciones = h('div.acciones', {}, ...botones);
      const ver = (si) => { barra.el.hidden = si; acciones.hidden = !si; };
      pie.append(barra.el, acciones);
      ver(false);
      return ver;
    },
    /** Botones para elegir a qué se apuesta: [[valor, título, detalle, color?]…]. Devuelve { el, valor, trabar(si), marcar(valor) }. */
    opciones(lista, alElegir) {
      const o = { valor: lista[0][0], el: h('div.elecciones'), trabar(si) { for (const b of this.el.children) b.disabled = si; }, marcar(v) { this.valor = v; lista.forEach(([x], i) => this.el.children[i].setAttribute('aria-pressed', String(x === v))); alElegir?.(v); } };
      o.el.append(...lista.map(([v, t, d, color]) => h('button.eleccion', { type: 'button', style: color ? { '--c': color } : {}, 'data-color': !!color, onclick: () => { o.marcar(v); sonido.tocar('boton'); } }, h('b', {}, t), h('small', {}, d))));
      o.marcar(o.valor);
      return o;
    },

    /** Para apostar en varios lugares a la vez (ruleta, vaca): `lugares` es un Map id → botón. Tocar pone una ficha y el botón
     *  derecho la saca. alJugar({ id: monto }) devuelve true si se jugó. Devuelve { ver, alTocar(id), alSacar(id) }. */
    fichasSueltas({ boton, lugares, alJugar }) {
      let fichas = {}, repetir = null, valor = 0, trabada = false;
      const total = () => Object.values(fichas).reduce((a, b) => a + b, 0);
      const elegir = h('div.fichas.elige'), cuanto = h('output.monto', { 'aria-label': 'Apuesta' }), jugar = h('button.principal', { type: 'button', onclick: empezar }, boton);
      const borrar = h('button.chico', { type: 'button', onclick: () => { fichas = {}; ver(); } }, 'Borrar');
      const otra = h('button.chico', { type: 'button', onclick: () => { fichas = { ...repetir }; sonido.tocar('ficha'); if (total() > mesa.maximo) { fichas = {}; mesa.decir('No alcanza la plata para repetir esa apuesta.', 'pierde'); } ver(); } }, 'Repetir');
      function ver() {
        if (!trabada && total() > mesa.maximo) fichas = {};
        const l = fichasPara(mesa.plata);
        if (!l.includes(valor)) valor = l[0];
        elegir.replaceChildren(...l.map((n) => h('button.bficha', { type: 'button', 'aria-pressed': String(n === valor), 'aria-label': `Usar fichas de ${plata(n)}`, disabled: trabada, onclick: () => { valor = n; ver(); } }, ficha(n))));
        for (const [id, b] of lugares) { b.querySelector('.puesta')?.remove(); if (fichas[id]) b.append(ficha(fichas[id], '.puesta')); b.disabled = trabada; }
        cuanto.textContent = plata(total());
        jugar.disabled = trabada || !total(); borrar.disabled = trabada || !total(); otra.disabled = trabada || !repetir;
      }
      async function empezar() {
        const puestas = { ...fichas };
        trabada = true; ver();
        if (await alJugar(puestas)) repetir = puestas;
        fichas = {}; trabada = false; ver();
      }
      mesa.alPlata = () => { if (!trabada) ver(); };
      pie.append(h('div.barra', {}, h('div.apuesta', {}, h('span', {}, 'Apuesta'), cuanto), elegir, h('div.ajustes', {}, borrar, otra), jugar));
      return {
        ver,
        alTocar(id) {
          if (trabada) return;
          const n = Math.min(valor, mesa.maximo - total());
          if (n <= 0) { mesa.decir('No queda plata para poner más fichas.', 'pierde'); return; }
          fichas[id] = (fichas[id] || 0) + n;
          sonido.tocar('ficha'); mesa.decir(''); ver();
        },
        alSacar(id) { if (!trabada && fichas[id]) { delete fichas[id]; ver(); } },
      };
    },

    /** La barra de apuesta de una sola cantidad. Devuelve { el, trabar(si), monto }. */
    barra({ boton = 'Jugar', alJugar, extra = null }) {
      const cuanto = h('output.monto', { 'aria-label': 'Apuesta' });
      let monto = ultimoMonto.get(juego.id) ?? Math.max(10, Math.round(mesa.plata * 0.05 / 10) * 10), trabada = false;
      const fichas = h('div.fichas'), jugar = h('button.principal', { type: 'button', onclick: () => { ultimoMonto.set(juego.id, monto); alJugar(monto); } }, boton);
      const poner = (n) => { monto = Math.max(0, Math.min(mesa.maximo, Math.floor(n))); sonido.tocar('ficha'); ver(); };
      const chico = (t, f, titulo) => h('button.chico', { type: 'button', title: titulo, 'aria-label': titulo, onclick: f }, t);
      const lado = h('div.ajustes', {}, chico('Borrar', () => poner(0), 'Sacar la apuesta'), chico('½', () => poner(monto / 2), 'La mitad'), chico('×2', () => poner(monto * 2), 'El doble'), chico('Todo', () => poner(mesa.maximo), 'Apostar todo lo que se puede'));
      let cuales = '';
      const ver = () => {
        if (!trabada) monto = Math.min(monto, mesa.maximo);
        const l = fichasPara(mesa.plata);
        if (cuales !== l.join()) { cuales = l.join(); fichas.replaceChildren(...l.map((n) => h('button.bficha', { type: 'button', 'aria-label': `Sumar ${plata(n)}`, onclick: () => poner(monto + n) }, ficha(n)))); }
        cuanto.textContent = plata(monto);
        jugar.disabled = trabada || monto <= 0;
        for (const b of [...fichas.children, ...lado.children]) b.disabled = trabada;
      };
      const barra = h('div.barra', {}, h('div.apuesta', {}, h('span', {}, 'Apuesta'), cuanto), fichas, lado, extra, jugar);
      mesa.alPlata = ver;
      ver();
      return { el: barra, trabar(si) { trabada = si; barra.classList.toggle('trabada', si); ver(); }, get monto() { return monto; }, jugar };
    },
  };
  return mesa;
}
