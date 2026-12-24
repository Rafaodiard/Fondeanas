// HUD de la partida: vida y escudo, inventario, munición, materiales, golpes, números de daño, avisos de eliminación,
// lo que se agarra, tarjeta de interacción, pantalla de eliminado y pantalla final. Estilos en public/hud.css.
//   crearHud({ camera, me, nameOf, infoDe, foto, teclaDe, anunciar })
// Reglas para compus flojas: los nodos se crean una vez, solo se escribe lo que cambió y se anima con transform y
// opacity (nada de innerHTML por cuadro). Las medidas van en rem: 1rem = 10 px en una pantalla de 1600 × 900 y se
// achica o agranda con la ventana y con la opción "Tamaño del HUD".
import * as THREE from 'three';
import { WEAPONS, CONSUMABLES, MATERIALS, RARITIES, AMMO, SLOTS, itemLabel, itemColor, weaponDamage, tirosPorSegundo } from './items.js';
import { opcion, registrarOpcion, alCambiar } from './controles.js';
import { iconoDe, iconoPico } from './iconos.js';
import { DESAFIO } from './desafios.js';
import { sfx } from './audio.js';

registrarOpcion({ id: 'tamanoHud', nombre: 'Tamaño del HUD', ayuda: 'Vida, inventario, mapa y avisos de la partida', grupo: 'Juego', tipo: 'rango', min: 0.7, max: 1.3, paso: 0.05, def: 1, fmt: (v) => `${Math.round(v * 100)} %` });
registrarOpcion({ id: 'sumarDanio', nombre: 'Sumar el daño seguido', ayuda: 'Un solo número por rival que va creciendo, en lugar de uno por golpe', grupo: 'Juego', tipo: 'si-no', def: true });

const $ = (id) => document.getElementById(id);
const trazo = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" ${extra}/></svg>`;
export const ICONOS = {
  vida: trazo('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'),
  escudo: trazo('M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z'),
  reloj: trazo('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1.3 4.5v5l3.7 2.2-1.3 2.2-5-3V6.5z', 'fill-rule="evenodd"'),
  tormenta: trazo('M13 1L4 14h6l-2 9 11-14h-7z'),
  gente: trazo('M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-9 10c0-5 4-8 9-8s9 3 9 8z'),
  baja: trazo('M11 1h2v4.1A7 7 0 0 1 18.9 11H23v2h-4.1A7 7 0 0 1 13 18.9V23h-2v-4.1A7 7 0 0 1 5.1 13H1v-2h4.1A7 7 0 0 1 11 5.1zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z', 'fill-rule="evenodd"'),
  bala: trazo('M12 1c3 3 4 6 4 9v8H8v-8c0-3 1-6 4-9zM8 19.5h8V23H8z'),
  madera: trazo('M2 6h20v5H2zM2 13h20v5H2zM5 8h7v1H5zM11 15h8v1h-8z', 'fill-rule="evenodd"'),
  piedra: trazo('M2 5h9v6H2zM13 5h9v6h-9zM2 13h5v6H2zM9 13h7v6H9zM18 13h4v6h-4z'),
  metal: trazo('M3 4h18v16H3zM6 6a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm12 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM6 16a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm12 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z', 'fill-rule="evenodd"'),
  auto: trazo('M5 6h14l3 7v6h-3v2h-3v-2H8v2H5v-2H2v-6zm2 2l-1.7 4h13.4L17 8zM6 14a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm12 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z', 'fill-rule="evenodd"'),
  caida: trazo('M9 2h6v10h5l-8 10-8-10h5z'),
  salida: trazo('M3 3h11v5h-3V6H6v12h5v-2h3v5H3zM15 7l6 5-6 5v-3.5H9v-3h6z'),
  cabeza: trazo('M12 2a8 8 0 0 0-8 8c0 3 1.5 5 3 6.5V21h10v-4.5c1.5-1.5 3-3.5 3-6.5a8 8 0 0 0-8-8zM8.5 9.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z', 'fill-rule="evenodd"'),
  puerta: trazo('M5 2h11l3 2v18h-3V5H8v17H5zM10 7h4v15h-4z'),
  cofre: trazo('M4 5h16l2 5h-8V9h-4v1H2zM2 12h8v3h4v-3h8v8H2z'),
  canje: trazo('M8 2l1.5 1.5L7 6h14v3H7l2.5 2.5L8 13 2.5 7.5zM16 11l5.5 5.5L16 22l-1.5-1.5L17 18H3v-3h14l-2.5-2.5z'),
  mejora: trazo('M12 1l9 9h-5v5H8v-5H3zM8 17h8v2.5H8zM8 21h8v2H8z'),
};

/** Crea un nodo: h('b', 'clase', 'texto', hijo, hijo…). El texto va siempre como texto, nunca como HTML. */
function h(tag, clase = '', texto = '', ...hijos) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== '') e.textContent = texto;
  if (hijos.length) e.append(...hijos.filter(Boolean));
  return e;
}
const icono = (nombre, clase = '') => { const e = h('i', `ico ${clase}`); e.innerHTML = ICONOS[nombre] || ''; return e; };
// escribe solo si cambió
const previo = new WeakMap();
function poner(e, texto) { const t = String(texto); if (previo.get(e) !== t) { previo.set(e, t); e.textContent = t; } }
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const reloj = (seg) => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, '0')}`;

const ENTORNO = { storm: ['tormenta', 'la tormenta'], fall: ['caida', 'una caída'], auto: ['auto', 'un auto'], salio: ['salida', ''] };
const RACHAS = ['', '', 'Doble', 'Triple', 'Cuádruple'];

export function crearHud({ camera, me, nameOf, infoDe, foto, teclaDe, anunciar }) {
  const raiz = $('hud');
  const escala = () => document.documentElement.style.setProperty('--hud', opcion('tamanoHud'));
  escala();
  alCambiar((tipo) => { if (tipo === 'opcion') escala(); });
  const luego = new Set(); // temporizadores de avisos, para cortarlos al empezar otra partida
  const enUnRato = (ms, fn) => { const t = setTimeout(() => { luego.delete(t); fn(); }, ms); luego.add(t); };

  // ---------- Vida y escudo ----------
  const barra = (id, ico) => {
    const caja = $(id), lleno = h('i', 'lleno'), rastro = h('i', 'rastro'), futuro = h('i', 'futuro'), num = h('b', 'num');
    caja.append(icono(ico), h('span', 'caja', '', futuro, rastro, lleno), num);
    return { caja, lleno, rastro, futuro, num, v: -1 };
  };
  const bEscudo = barra('shieldbar', 'escudo'), bVida = barra('hpbar', 'vida');
  const energia = $('energia'), energiaI = energia.firstElementChild;
  let energiaV = 100;
  function llenar(b, v) {
    v = Math.max(0, Math.min(100, v));
    if (v === b.v) return;
    const baja = v < b.v, primera = b.v < 0;
    b.v = v;
    b.lleno.style.transform = `scaleX(${v / 100})`;
    b.rastro.classList.toggle('sube', !baja); // al bajar, lo perdido queda en blanco un momento
    b.rastro.style.transform = `scaleX(${v / 100})`;
    poner(b.num, Math.ceil(v));
    b.caja.classList.toggle('cero', v <= 0);
    if (!primera) b.caja.animate([{ filter: `brightness(${baja ? 1.9 : 1.5})` }, { filter: 'brightness(1)' }], { duration: baja ? 260 : 450, easing: 'ease-out' });
  }
  function vida() {
    llenar(bVida, me.hp); llenar(bEscudo, me.shield);
    bVida.caja.classList.toggle('media', me.hp <= 50 && me.hp > 25);
    bVida.caja.classList.toggle('poca', me.hp <= 25);
  }

  // ---------- Inventario ----------
  const slots = $('slots'), mano = $('itemMano'), manoN = h('span'), manoR = h('small');
  mano.append(manoN, ' ', manoR);
  const municion = $('municion'), munB = h('b'), munR = h('span');
  municion.append(munB, munR, icono('bala'));
  const lugares = [];
  for (let i = -1; i < SLOTS; i++) {
    const e = { clave: '', cosa: '', nodo: h('div', 'slot'), k: h('span', 'k'), rar: h('span', 'rar'), ic: null, a: h('span', 'a'), n: h('span', 'n'), cortina: h('i', 'cortina') };
    e.nodo.append(e.rar, e.cortina, e.a, e.n, e.k);
    slots.append(e.nodo);
    lugares.push(e);
  }
  const mats = [...document.querySelectorAll('.mat')].map((e) => ({ m: e.dataset.m, e, num: e.querySelector('span') }));
  for (const x of mats) x.e.prepend(icono(x.m));
  function inventario() {
    lugares.forEach((e, k) => {
      const i = k - 1, it = i < 0 ? null : me.slots[i];
      const activo = me.sel === i && !me.build;
      const def = it?.kind === 'weapon' ? WEAPONS[it.w] : null;
      const cant = def ? it.mag : it ? it.count : '';
      const tecla = teclaDe(i < 0 ? 'pico' : `ranura${i + 1}`);
      const cosa = i < 0 ? 'pico' : it ? `${it.kind}:${it.w || it.c}:${it.rarity ?? ''}` : '';
      const url = i < 0 ? iconoPico() : iconoDe(it);
      const clave = `${cosa}|${url ? 1 : 0}|${cant}|${activo}|${tecla}`;
      if (clave === e.clave) return;
      e.clave = clave;
      e.nodo.classList.toggle('active', activo);
      e.nodo.classList.toggle('vacio', !cosa);
      e.nodo.classList.toggle('seca', !!def && it.mag <= 0);
      poner(e.k, tecla); poner(e.a, cant);
      if (cosa !== e.cosa || !!url !== !!e.ic) {
        const nuevo = i >= 0 && cosa && cosa !== e.cosa;
        e.cosa = cosa;
        e.nodo.dataset.r = def ? it.rarity : it ? 'c' : '';
        e.nodo.style.setProperty('--c', it ? itemColor(it) : 'transparent');
        e.nodo.title = i < 0 ? 'Pico' : it ? itemLabel(it) : '';
        poner(e.n, i < 0 ? 'Pico' : def ? def.name : it ? CONSUMABLES[it.c].name : '');
        e.nodo.classList.toggle('foto', !!url);
        if (!url) { e.ic?.remove(); e.ic = null; } else {
          if (!e.ic) { e.ic = h('img', 'ic'); e.ic.alt = ''; e.ic.draggable = false; e.rar.after(e.ic); }
          e.ic.src = url;
        }
        if (nuevo) e.nodo.animate([{ scale: 1.16 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
      }
    });
    // lo que tenés en la mano: nombre, rareza y munición
    const it = me.sel >= 0 ? me.slots[me.sel] : null, def = it?.kind === 'weapon' ? WEAPONS[it.w] : null;
    $('manoFila').classList.toggle('hidden', !!me.build);
    poner(manoN, !it ? 'Pico' : def ? def.name : CONSUMABLES[it.c].name);
    poner(manoR, def ? RARITIES[it.rarity].name : '');
    manoR.dataset.r = def ? it.rarity : '';
    municion.classList.toggle('hidden', !def);
    if (def) {
      const resto = me.ammo[def.ammo] || 0;
      poner(munB, it.mag); poner(munR, resto);
      municion.style.setProperty('--c', AMMO[def.ammo].color);
      municion.classList.toggle('baja', it.mag > 0 && it.mag <= Math.ceil(def.mag * 0.25) && def.mag > 2);
      municion.classList.toggle('vacia', it.mag <= 0);
      municion.classList.toggle('sin', resto <= 0);
    }
    for (const x of mats) {
      const n = me.mats[x.m] || 0;
      if (previo.get(x.num) !== String(n)) {
        const sube = n > Number(previo.get(x.num) ?? n);
        poner(x.num, n);
        if (sube) x.e.animate([{ scale: 1.12 }, { scale: 1 }], { duration: 220, easing: 'ease-out' });
      }
      x.e.classList.toggle('active', x.m === me.mat);
    }
  }
  // cortina que baja sobre el arma que se está recargando
  let recTotal = 0, recSlot = -1, recAntes = 0;
  function recarga() {
    const i = me.reloading > 0 ? me.reloadSlot : -1;
    if (i !== recSlot) {
      if (recSlot >= 0) lugares[recSlot + 1].cortina.style.transform = 'scaleY(0)';
      recSlot = i; recAntes = 0;
    }
    if (i < 0) return;
    if (me.reloading > recAntes) recTotal = me.reloading; // empezó (o entró otro cartucho)
    recAntes = me.reloading;
    lugares[i + 1].cortina.style.transform = `scaleY(${Math.min(1, me.reloading / recTotal).toFixed(3)})`;
  }

  // ---------- Debajo de la mira: recargar o sin munición ----------
  const avisoMira = $('avisoMira'), amTecla = h('kbd'), amTxt = h('span');
  avisoMira.append(amTecla, amTxt);
  function mira() {
    const it = me.state === 'ground' && !me.build && me.sel >= 0 ? me.slots[me.sel] : null;
    const def = it?.kind === 'weapon' && it.mag <= 0 && !(me.reloading > 0) ? WEAPONS[it.w] : null;
    avisoMira.classList.toggle('hidden', !def);
    if (!def) return;
    const hay = (me.ammo[def.ammo] || 0) > 0;
    poner(amTxt, hay ? 'Recargá' : 'Sin munición');
    avisoMira.classList.toggle('sin', !hay);
    if (hay) poner(amTecla, teclaDe('recargar'));
    amTecla.classList.toggle('hidden', !hay);
  }

  // ---------- Golpes que acertás ----------
  const marca = $('hitmarker');
  let animMarca = null, hastaBaja = 0;
  /** tipo: 'cuerpo' | 'escudo' | 'cabeza' | 'baja'; roto = le rompiste el escudo */
  function golpe(tipo, roto = false) {
    const t = performance.now();
    if (tipo === 'baja') hastaBaja = t + 450; else if (t < hastaBaja) return; // la cruz roja no se pisa
    marca.className = tipo + (roto ? ' roto' : '');
    animMarca?.cancel();
    const base = 'translate(-50%, -50%)', grande = tipo === 'baja' ? 1.55 : tipo === 'cabeza' ? 1.3 : 1.15;
    animMarca = marca.animate([
      { opacity: 1, transform: `${base} scale(${grande})` },
      { opacity: 1, transform: `${base} scale(1)`, offset: 0.35 },
      { opacity: 0, transform: `${base} scale(.92)` },
    ], { duration: tipo === 'baja' ? 520 : roto ? 420 : 240, easing: 'ease-out' });
  }

  // ---------- Números de daño ----------
  const NUMEROS = 14, capa = $('dmgnums'), numeros = [];
  for (let i = 0; i < NUMEROS; i++) { const e = h('div'); e.style.opacity = 0; capa.append(e); numeros.push({ e, vida: 0, clave: '', total: 0, pos: new THREE.Vector3(), salto: 0, lado: 0 }); }
  const _p = new THREE.Vector3();
  /** clave: a quién (los golpes seguidos al mismo se suman si la opción está prendida) */
  function danio(pos, cuanto, { color = '#fff', clase = '', clave = '' } = {}) {
    if (!opcion('numerosDanio')) return;
    const junta = clave && opcion('sumarDanio');
    let n = junta ? numeros.find((x) => x.vida > 0 && x.clave === clave) : null;
    if (n) { n.total += cuanto; n.pos.lerp(pos, 0.5); } else {
      n = numeros.reduce((a, b) => (b.vida < a.vida ? b : a)); // el más viejo
      n.total = cuanto; n.pos.copy(pos); n.clave = clave;
      n.lado = junta ? 26 : (Math.random() - 0.5) * 50;
    }
    n.vida = n.dura = junta ? 1.3 : 0.9;
    n.salto = 1;
    n.e.className = clase;
    n.e.style.color = color;
    poner(n.e, Math.round(n.total));
  }
  function moverNumeros(dt) {
    const w = innerWidth, a = innerHeight;
    for (const n of numeros) {
      if (n.vida <= 0) continue;
      n.vida -= dt; n.salto = Math.max(0, n.salto - dt * 6);
      if (n.vida <= 0) { n.e.style.opacity = 0; n.clave = ''; continue; }
      _p.copy(n.pos).project(camera);
      const sube = (1 - n.vida / n.dura) * 46;
      const tam = 1 + Math.min(0.55, n.total / 260) + n.salto * 0.45;
      n.e.style.opacity = _p.z < 1 ? Math.min(1, n.vida * 3) : 0;
      n.e.style.transform = `translate3d(${((_p.x * 0.5 + 0.5) * w + n.lado).toFixed(1)}px, ${((-_p.y * 0.5 + 0.5) * a - sube).toFixed(1)}px, 0) translate(-50%, -50%) scale(${tam.toFixed(2)})`;
    }
  }

  // ---------- Avisos: lo que se agarra y mensajes ----------
  const recogidos = $('pickupFeed'), avisoCaja = $('avisoHud');
  const enLista = new Map(); // clave → { e, num, n, t }
  function sacarRecogido(clave) { const x = enLista.get(clave); if (!x) return; clearTimeout(x.t); luego.delete(x.t); x.e.remove(); enLista.delete(clave); }
  /** Un objeto agarrado. La munición y los materiales seguidos se suman en un solo renglón. */
  function recogido(it, cantidad = it.count) {
    const suma = it.kind !== 'weapon', clave = suma ? `${it.kind}:${it.a || it.m || it.c}` : `arma:${Math.random()}`;
    const x = enLista.get(clave), n = (x?.n || 0) + (cantidad || 0);
    if (x) { x.n = n; poner(x.num, `+${n}`); clearTimeout(x.t); luego.delete(x.t); x.e.animate([{ scale: 1.08 }, { scale: 1 }], { duration: 180 }); }
    else {
      const nombre = it.kind === 'weapon' ? itemLabel(it) : (AMMO[it.a] || MATERIALS[it.m] || CONSUMABLES[it.c])?.name || '';
      const url = iconoDe(it), num = suma ? h('b', '', `+${n}`) : null;
      let dibujo;
      if (url) { dibujo = h('img'); dibujo.src = url; dibujo.alt = ''; } else dibujo = icono(it.kind === 'ammo' ? 'bala' : it.m || 'cofre');
      const e = h('div', '', '', dibujo, num, h('span', '', nombre));
      e.style.setProperty('--c', itemColor(it));
      recogidos.append(e);
      enLista.set(clave, { e, num, n });
      while (enLista.size > 5) sacarRecogido(enLista.keys().next().value);
    }
    const y = enLista.get(clave);
    if (y) { y.t = setTimeout(() => sacarRecogido(clave), 3000); luego.add(y.t); }
  }
  let avisoT = 0;
  /** Mensaje corto arriba de la vida ("Ya tenés la vida al máximo") */
  function aviso(texto, color = '#fff') {
    poner(avisoCaja, texto);
    avisoCaja.style.setProperty('--c', color);
    avisoCaja.classList.remove('hidden');
    avisoCaja.animate([{ opacity: 0, transform: 'translate(-50%, 40%)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 140 });
    clearTimeout(avisoT);
    avisoT = setTimeout(() => avisoCaja.classList.add('hidden'), 2600);
  }

  // ---------- Desafíos del día: cuánto avanzó, a la izquierda ----------
  const cajaD = $('desafioHud'), dIco = h('i', 'ico'), dTit = h('small'), dTxt = h('b'), dBarra = h('i'), dNum = h('em');
  cajaD.append(dIco, h('div', '', '', dTit, dTxt, h('span', 'avance', '', dBarra)), dNum);
  const colaD = [];
  let dT0 = 0;
  /** Aviso del servidor: { id, n, meta, pavos?, bono? } (con pavos: se cumplió) */
  function desafio(m) {
    const i = colaD.findIndex((x) => x.id === m.id); // si todavía no se mostró, alcanza con el último
    if (i >= 0) colaD[i] = m; else colaD.push(m);
    if (!dT0) otroDesafio();
  }
  function otroDesafio() {
    const m = colaD.shift(), def = m && DESAFIO[m.id];
    cajaD.classList.toggle('hidden', !def);
    if (!def) { dT0 = 0; return; }
    const listo = m.pavos !== undefined;
    dIco.innerHTML = ICONOS[def.icono] || '';
    poner(dTit, listo ? (m.bono ? '¡Los tres desafíos cumplidos!' : '¡Desafío cumplido!') : 'Desafío del día');
    poner(dTxt, def.texto);
    poner(dNum, listo ? `+${m.pavos} pavos` : `${m.n} de ${m.meta}`);
    cajaD.classList.toggle('listo', listo);
    dBarra.style.transform = `scaleX(${(m.n / m.meta).toFixed(3)})`;
    cajaD.animate([{ opacity: 0, transform: 'translateX(-3rem)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    if (listo) sfx.desafio();
    dT0 = setTimeout(otroDesafio, listo ? 4200 : 2600);
  }

  // ---------- Tarjeta de interacción ----------
  const tarjeta = $('prompt');
  let claveT = null, cargaI = null;
  /** d: null la esconde. { tecla, titulo, sub, color, rareza, url, icono, datos: [[nombre, valor, mejor(-1|0|1)]], carga (0 a 1) } */
  function interaccion(d) {
    const clave = d ? `${d.tecla}|${d.titulo}|${d.sub || ''}|${d.rareza ?? ''}|${JSON.stringify(d.datos || 0)}|${d.carga !== undefined}` : null;
    if (clave !== claveT) {
      claveT = clave; cargaI = null;
      tarjeta.classList.toggle('hidden', !d);
      if (!d) return;
      let dibujo = null;
      if (d.url) { dibujo = h('img'); dibujo.src = d.url; dibujo.alt = ''; } else if (d.icono) dibujo = icono(d.icono);
      const datos = d.datos ? h('div', 'datos', '', ...d.datos.map(([n, v, m]) => h('span', m > 0 ? 'mejor' : m < 0 ? 'peor' : '', `${n} `, h('b', '', `${v}${m > 0 ? ' ▲' : m < 0 ? ' ▼' : ''}`)))) : null;
      const texto = h('div', 'txt', '', h('small', '', d.sub || ''), h('strong', '', d.titulo), datos);
      if (!d.sub) texto.firstChild.remove();
      if (d.carga !== undefined) { cargaI = h('i'); texto.append(h('span', 'avance', '', cargaI)); }
      tarjeta.dataset.r = d.rareza ?? '';
      tarjeta.style.setProperty('--c', d.color || '#fff');
      tarjeta.replaceChildren(h('kbd', '', d.tecla), ...(dibujo ? [h('span', 'dibujo', '', dibujo)] : []), texto);
    }
    if (cargaI) cargaI.style.width = `${Math.min(100, d.carga * 100).toFixed(1)}%`;
  }
  /** Datos de un arma del piso comparada con la de la mano */
  function comparar(it) {
    if (it.kind !== 'weapon') return null;
    const otra = me.sel >= 0 && me.slots[me.sel]?.kind === 'weapon' ? me.slots[me.sel] : null;
    const d = (x) => Math.round(weaponDamage(x)), porSeg = (x) => Math.round(d(x) * tirosPorSegundo(WEAPONS[x.w]));
    const cmp = (a, b) => (!otra || a === b ? 0 : a > b ? 1 : -1);
    return [['Daño', d(it), otra ? cmp(d(it), d(otra)) : 0], ['Por segundo', porSeg(it), otra ? cmp(porSeg(it), porSeg(otra)) : 0], ['Cargador', WEAPONS[it.w].mag, 0]];
  }

  // ---------- Curarse o ponerse escudo ----------
  const uso = $('usebar'), usoLleno = $('usefill'), usoTxt = $('usetext');
  const usoFoto = h('img'); usoFoto.alt = ''; uso.prepend(usoFoto);
  let usoC = null;
  function usar() {
    const u = me.use;
    if ((u?.c || null) !== usoC) {
      usoC = u?.c || null;
      uso.classList.toggle('hidden', !u);
      for (const b of [bVida, bEscudo]) b.futuro.style.transform = 'scaleX(0)';
      if (u) {
        const def = CONSUMABLES[u.c];
        uso.style.setProperty('--c', def.color);
        usoFoto.src = iconoDe({ kind: 'consumable', c: u.c }) || '';
        // hasta dónde va a llegar la barra
        if (def.heal) bVida.futuro.style.transform = `scaleX(${Math.min(def.max, me.hp + def.heal) / 100})`;
        if (def.shield) bEscudo.futuro.style.transform = `scaleX(${Math.min(def.max, me.shield + def.shield) / 100})`;
      }
    }
    if (!u) return;
    usoLleno.style.transform = `scaleX(${Math.min(1, u.t / u.total).toFixed(3)})`;
    poner(usoTxt, `${CONSUMABLES[u.c].name} · ${Math.max(0, u.total - u.t).toFixed(1)} s`);
  }

  // ---------- Mensaje del centro (bus, caída, conexión) ----------
  const centro = $('center-msg'), cT = h('b'), cL = h('small'), cK = h('kbd'), cS = h('span');
  cL.append(cK, cS); centro.append(cT, cL);
  let claveC = '';
  /** titulo grande, sub más chico y, si va, la tecla que hay que apretar (queda abajo, para no tapar la vista) */
  function decir(titulo = '', sub = '', { tecla = '', abajo = false } = {}) {
    const clave = `${titulo}|${sub}|${tecla}|${abajo}`;
    if (clave === claveC) return;
    claveC = clave;
    poner(cT, titulo); poner(cS, sub); poner(cK, tecla);
    cK.classList.toggle('hidden', !tecla);
    cS.parentNode.classList.toggle('hidden', !sub && !tecla); // sin texto quedaba el globito vacío
    centro.className = `${abajo ? 'abajo' : ''}${titulo || sub ? '' : ' hidden'}`;
  }

  // ---------- Tormenta, vivos y eliminaciones ----------
  const dT = $('stormInfo'), dV = $('alive'), dB = $('kills'), datoT = dT.parentNode, datoTxt = datoT.querySelector('small');
  datoT.prepend(icono('reloj', 'quieta'), icono('tormenta', 'avanza'));
  dV.before(icono('gente')); dB.before(icono('baja'));
  let esperaAntes = Infinity;
  function tormenta(s) {
    const seg = Math.max(0, Math.ceil(s.wait)), final = !s.moving && !(s.wait > 0);
    poner(dT, final ? '–' : reloj(seg));
    poner(datoTxt, final ? 'zona final' : s.moving ? 'avanza' : 'se cierra en');
    datoT.classList.toggle('moviendo', s.moving);
    datoT.classList.toggle('pronto', !s.moving && !final && seg <= 10);
    if (!s.moving && !final && me.state !== 'bus') for (const n of [30, 10]) if (esperaAntes > n && seg <= n && seg > n - 4 && esperaAntes < Infinity) anunciar?.(`La tormenta avanza en ${n} s`, n === 30 ? 'Mirá en el mapa dónde queda la zona segura' : 'Movete a la zona segura');
    esperaAntes = s.moving || final ? Infinity : seg;
  }
  function topes(vivos, bajas) {
    poner(dV, vivos);
    if (previo.get(dB) !== String(bajas)) { poner(dB, bajas); if (bajas) dB.parentNode.animate([{ scale: 1.25 }, { scale: 1 }], { duration: 300, easing: 'ease-out' }); }
  }

  // ---------- Lista de eliminaciones ----------
  const lista = $('killfeed');
  /** foto del arma (con su rareza) o el dibujo de la causa */
  function dibujoCausa(causa, rareza) {
    const def = WEAPONS[causa];
    if (CONSUMABLES[causa]) { const e = h('img'); e.src = iconoDe({ kind: 'consumable', c: causa }); e.alt = CONSUMABLES[causa].name; return e; }
    const url = causa === 'pico' ? iconoPico() : def ? iconoDe({ kind: 'weapon', w: causa, rarity: def.rarities.includes(rareza) ? rareza : def.rarities[0] }) : '';
    if (url) { const e = h('img'); e.src = url; e.alt = def?.name || 'Pico'; return e; }
    return icono((ENTORNO[causa] || ['baja'])[0]);
  }
  function anotar(m, miId) {
    const solo = !m.by || m.by === m.id || m.cause === 'salio';
    const e = h('div', m.by === miId && !solo ? 'mia' : m.id === miId ? 'yo' : '');
    if (!solo) e.append(h('b', m.by === miId ? 'soy' : '', nameOf(m.by)));
    e.append(dibujoCausa(m.cause, m.rareza));
    if (m.head) e.append(icono('cabeza', 'cab'));
    e.append(h('b', m.id === miId ? 'soy' : '', nameOf(m.id)));
    if (m.cause === 'salio') e.append(h('span', '', 'salió'));
    lista.prepend(e);
    while (lista.children.length > 5) lista.lastChild.remove();
    enUnRato(7000, () => e.remove());
  }

  /** Renglón de "derribó a" */
  function derribo(m, miId) {
    const solo = !m.by || m.by === m.id, e = h('div', `piso${m.by === miId && !solo ? ' mia' : m.id === miId ? ' yo' : ''}`);
    if (!solo) e.append(h('b', m.by === miId ? 'soy' : '', nameOf(m.by)));
    e.append(dibujoCausa(m.cause, m.rareza));
    if (m.head) e.append(icono('cabeza', 'cab'));
    e.append(h('span', '', solo ? 'derribado:' : 'derribó a'), h('b', m.id === miId ? 'soy' : '', nameOf(m.id)));
    lista.prepend(e);
    while (lista.children.length > 5) lista.lastChild.remove();
    enUnRato(7000, () => e.remove());
  }

  // ---------- "Eliminaste a" ----------
  const carteles = $('elimCartel');
  let racha = 0, ultimaBaja = 0;
  /** que: 'Eliminaste a' o 'Derribaste a' (los derribos no cuentan para la racha) */
  function eliminaste(m, que = 'Eliminaste a') {
    const t = performance.now(), baja = que === 'Eliminaste a';
    if (baja) { racha = t - ultimaBaja < 12000 ? racha + 1 : 1; ultimaBaja = t; }
    const def = WEAPONS[m.cause];
    const detalle = [def?.name || CONSUMABLES[m.cause]?.name || (m.cause === 'pico' ? 'Pico' : m.cause === 'auto' ? 'Auto' : ''), m.dist >= 3 ? `${Math.round(m.dist)} m` : '', m.head ? 'a la cabeza' : ''].filter(Boolean).join(' · ');
    const e = h('div', '', '', h('small', '', baja && racha > 1 ? `${RACHAS[racha] || `Racha de ${racha}`} · eliminaste a` : que), h('strong', '', nameOf(m.id)), detalle ? h('span', '', '', dibujoCausa(m.cause, m.rareza), h('em', '', detalle)) : null);
    carteles.append(e);
    while (carteles.children.length > 3) carteles.firstChild.remove();
    enUnRato(3200, () => e.remove());
    return baja ? racha : 1;
  }

  // ---------- Eliminado ----------
  const panel = $('eliminado');
  let muertoEn = 0;
  const dato = (n, v) => h('span', '', '', h('b', '', v), h('small', '', n));
  const misDatos = (m) => [dato('Eliminaciones', me.kills), m.danio !== undefined ? dato('Daño hecho', m.danio) : null, m.seg ? dato('Tiempo', reloj(m.seg)) : null].filter(Boolean);
  let puestoE = null; // el renglón del puesto, que en equipos cambia cuando cae el último
  const textoPuesto = (m, enEquipo) => (m.sigue ? ['Tu equipo sigue: ', h('b', '', `${plural(m.sigue, 'compañero', 'compañeros')} en pie`)] : [enEquipo ? 'Tu equipo quedó ' : 'Quedaste ', h('b', '', `#${m.puesto}`), m.total ? ` de ${m.total}` : '']);
  function eliminado(m, miId, enEquipo = false) {
    muertoEn = performance.now();
    raiz.classList.add('muerto');
    interaccion(null);
    const solo = !m.by || m.by === miId;
    const partes = [h('h2', '', 'Eliminado'), (puestoE = h('p', 'puesto', '', ...textoPuesto(m, enEquipo)))];
    if (solo) partes.push(h('p', 'quien', m.by === miId ? 'Te eliminó tu propia explosión' : `Te eliminó ${(ENTORNO[m.cause] || ['', 'el entorno'])[1]}`));
    else {
      const info = infoDe(m.by), img = h('img'); img.alt = '';
      if (info?.sk?.personaje) foto(info.sk.personaje).then((u) => { if (u) img.src = u; }).catch(() => {});
      const def = WEAPONS[m.cause];
      const como = [def?.name || CONSUMABLES[m.cause]?.name || (m.cause === 'pico' ? 'Pico' : 'Auto'), m.dist >= 3 ? `${Math.round(m.dist)} m` : '', m.head ? 'a la cabeza' : ''].filter(Boolean).join(' · ');
      const resto = m.porHp !== undefined ? h('div', 'resto', 'Le quedaba ', h('b', 'v', `${m.porHp} de vida`), m.porEscudo ? h('b', 'e', `${m.porEscudo} de escudo`) : null) : null;
      partes.push(h('div', 'rival', '', h('div', 'cara', '', img), h('div', '', '', h('small', '', 'Te eliminó'), h('strong', '', nameOf(m.by)), h('div', 'como', '', dibujoCausa(m.cause, m.rareza), h('span', '', como)), resto)));
    }
    partes.push(h('div', 'stats', '', ...misDatos(m)));
    panel.replaceChildren(...partes);
    panel.classList.remove('hidden');
    enUnRato(7000, cerrarEliminado);
  }
  /** Cayó el último del equipo después que yo: ahora se sabe el puesto */
  function equipoFuera(m) {
    if (!panel.classList.contains('hidden')) puestoE?.replaceChildren(...textoPuesto(m, true).filter(Boolean));
    else aviso(`Tu equipo quedó #${m.puesto} de ${m.total}`, '#ffd23f');
  }
  function cerrarEliminado() { panel.classList.add('hidden'); }
  /** Vuelve a la partida (equipos): se va todo lo de eliminado */
  function volver() { cerrarEliminado(); raiz.classList.remove('muerto'); mirando.classList.add('hidden'); decir(); bVida.v = bEscudo.v = -1; }

  // ---------- Franja de espectador ----------
  const mirando = $('mirando'), mNom = h('b'), mBajas = h('span', 'n');
  mirando.append(h('small', '', 'Mirando a'), mNom, h('span', 'bajas', '', icono('baja'), mBajas), h('small', 'pista', 'Clic: otro jugador'));
  function espectador() {
    const ver = me.state === 'dead' && !!me.spectate && final.classList.contains('hidden');
    mirando.classList.toggle('hidden', !ver);
    if (!ver) return;
    poner(mNom, nameOf(me.spectate)); poner(mBajas, infoDe(me.spectate)?.kills || 0);
  }

  // ---------- Fin de la partida ----------
  const final = $('fin');
  let finVuelve = 0, finReloj = null, premio = null, cuentaP = null;
  // Lo que se ganó en la partida: los pavos suben contando y la barra de nivel se llena (y pega la vuelta si se subió).
  function bloquePremio() {
    if (!premio) return null;
    const { ganados, detalle: d, tope, antes, ahora } = premio, sube = ahora.nivel > antes.nivel;
    const num = h('b', '', '+0'), nivel = h('b', 'nivel', antes.nivel), relleno = h('i');
    const texto = h('small', '', `${antes.xp} de ${antes.falta} XP`);
    const caja = h('div', 'premio', '', h('div', 'gan-pavos', '', h('i', 'pavo'), num, h('small', '', 'pavos')),
      h('div', 'gan-nivel', '', nivel, h('div', '', '', h('div', 'gan-barra', '', relleno), texto)),
      h('p', '', tope ? 'Llegaste al máximo de pavos de hoy' : [d.partida && `Partida +${d.partida}`, d.kills && `Eliminaciones +${d.kills}`, d.victoria && `Victoria +${d.victoria}`].filter(Boolean).join(' · ')));
    relleno.style.transform = `scaleX(${antes.xp / antes.falta})`;
    cuentaP = { num, hasta: ganados, t0: performance.now() + 500 };
    enUnRato(700, () => { relleno.style.transform = `scaleX(${sube ? 1 : ahora.xp / ahora.falta})`; if (!sube) poner(texto, `${ahora.xp} de ${ahora.falta} XP`); });
    if (sube) enUnRato(1500, () => {
      caja.classList.add('subio'); sfx.desafio();
      poner(nivel, ahora.nivel); poner(texto, `¡Subiste al nivel ${ahora.nivel}!`);
      relleno.style.transition = 'none'; relleno.style.transform = 'scaleX(0)'; void relleno.offsetWidth; relleno.style.transition = '';
      relleno.style.transform = `scaleX(${ahora.xp / ahora.falta})`;
    });
    return caja;
  }
  function contarPremio() {
    const k = Math.max(0, Math.min(1, (performance.now() - cuentaP.t0) / 900));
    poner(cuentaP.num, `+${Math.round(cuentaP.hasta * (1 - (1 - k) ** 3))}`);
    if (k === 1) cuentaP = null;
  }
  function fin(m, miId) {
    const mostrar = () => {
      cerrarEliminado();
      raiz.classList.add('termino');
      const tabla = m.tabla || [];
      const yo = tabla.find((p) => p.id === miId);
      const ganan = m.ganan || [], gane = m.winner === miId || ganan.includes(miId), enEquipo = !!yo?.eq || ganan.length > 1;
      const nombres = ganan.map((id) => tabla.find((p) => p.id === id)?.name || nameOf(id));
      final.className = gane ? 'gane' : '';
      const titulo = gane ? (ganan.length > 1 ? '¡Ganó tu equipo!' : '¡Último en pie!') : ganan.length > 1 ? `${nombres.slice(0, 2).join(' y ')}${nombres.length > 2 ? ` y ${nombres.length - 2} más` : ''}` : m.winner ? nombres[0] || tabla.find((p) => p.id === m.winner)?.name || nameOf(m.winner) : 'Fin de la partida';
      const arriba = gane ? (ganan.length > 1 ? 'Último equipo en pie' : 'Ganaste la partida') : ganan.length > 1 ? 'Ganó el equipo de' : m.winner ? 'Ganó la partida' : m.botsVivos ? `${m.botsVivos === 1 ? 'Quedaba' : 'Quedaban'} ${plural(m.botsVivos, 'bot', 'bots')} en pie` : 'No quedó nadie en pie';
      const partes = [h('div', 'rayos')];
      if (gane && opcion('efectos') !== 'bajos') {
        const papel = h('div', 'papelitos');
        for (let i = 0; i < 28; i++) { const e = h('i'); e.style.cssText = `left:${Math.random() * 100}%;--c:${['#ffd23f', '#ff5c7a', '#4de8ff', '#7cf27c', '#b14dff'][i % 5]};--g:${Math.random() * 720 - 360}deg;animation-delay:${(Math.random() * 2.2).toFixed(2)}s;animation-duration:${(2.6 + Math.random() * 1.8).toFixed(2)}s`; papel.append(e); }
        partes.push(papel);
      }
      const cab = h('div', 'cab', '', h('small', '', arriba), h('h2', '', titulo), !gane && yo ? h('p', 'puesto', enEquipo ? 'Tu equipo quedó ' : 'Vos quedaste ', h('b', '', `#${yo.puesto}`)) : null);
      const stats = yo ? h('div', 'stats', '', dato('Eliminaciones', yo.kills), dato('Daño hecho', yo.danio), yo.tiros ? dato('Puntería', `${Math.round((yo.aciertos / yo.tiros) * 100)} %`) : null, dato('Tiempo', reloj(yo.seg || 0))) : null;
      const filas = tabla.slice(0, 5);
      if (yo && !filas.includes(yo)) filas.push(yo);
      const cuadro = filas.length > 1 ? h('div', 'tabla', '', h('div', 'fila tit', '', h('span', '', '#'), h('span', '', 'Jugador'), h('span', '', 'Elim.'), h('span', '', 'Daño')),
        ...filas.map((p, i) => { const f = h('div', `fila${p.id === miId ? ' yo' : enEquipo && yo && p.eq === yo.eq ? ' comp' : ''}`, '', h('span', '', p.puesto), h('span', '', p.name), h('span', '', p.kills), h('span', '', p.danio)); f.style.animationDelay = `${0.5 + i * 0.08}s`; return f; })) : null;
      finReloj = h('p', 'vuelve');
      partes.push(h('div', 'cuerpo', '', cab, stats, bloquePremio(), cuadro, finReloj));
      final.replaceChildren(...partes);
      previo.delete(finReloj);
    };
    finVuelve = performance.now() + (m.vuelveMs || 9000);
    // si te acaban de eliminar, primero se ve quién fue
    const falta = me.state === 'dead' ? 2600 - (performance.now() - muertoEn) : 0;
    if (falta > 0) enUnRato(falta, mostrar); else mostrar();
  }

  return {
    vida, inventario, golpe, danio, recogido, aviso, interaccion, comparar, decir, tormenta, topes, anotar, derribo, eliminaste, eliminado, equipoFuera, cerrarEliminado, volver, fin, usar, desafio,
    /** Lo que se ganó en la partida (menu.js, avisoPavos): se muestra en la pantalla final */
    premio(p) { premio = p; },
    /** En cada cuadro de la partida */
    update(dt) {
      recarga(); mira(); usar(); moverNumeros(dt); espectador();
      // energía para correr (si el juego la usa): solo se ve cuando no está llena
      if (me.energia !== undefined && me.energia !== energiaV) {
        energiaV = me.energia;
        energia.classList.toggle('lista', energiaV >= 100);
        energiaI.style.transform = `scaleX(${Math.max(0, energiaV / 100).toFixed(3)})`;
      }
      if (cuentaP) contarPremio();
      if (finReloj) poner(finReloj, `Volvés a la sala en ${Math.max(0, Math.ceil((finVuelve - performance.now()) / 1000))}`);
    },
    /** Al empezar otra partida o volver a la sala */
    reiniciar() {
      for (const t of luego) clearTimeout(t);
      luego.clear(); enLista.clear();
      lista.replaceChildren(); recogidos.replaceChildren(); carteles.replaceChildren(); final.replaceChildren();
      final.className = 'hidden'; panel.classList.add('hidden'); mirando.classList.add('hidden'); avisoCaja.classList.add('hidden');
      raiz.classList.remove('muerto', 'termino');
      for (const n of numeros) { n.vida = 0; n.clave = ''; n.e.style.opacity = 0; }
      racha = 0; ultimaBaja = 0; muertoEn = 0; finReloj = null; premio = null; cuentaP = null; esperaAntes = Infinity;
      interaccion(null); decir();
      bVida.v = bEscudo.v = -1;
    },
  };
}
