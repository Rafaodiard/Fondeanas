// Ruleta de bailes en la partida. Mantener la tecla de bailar (B) la abre con los 6 lugares que el jugador armó en
// el casillero (equipo.bailes, ver skins.js y menu.js); el mouse apunta al sector y al soltar la tecla (o con un
// clic) se baila el elegido. main.js decide cuándo abrirla y qué hacer con lo elegido.
//   crearRuleta(el, { foto })  → { abierta, abrir(bailes), mover(dx, dy), elegido, cerrar() → id | null }
//     foto(id) → Promise<url>  la miniatura del baile (la misma de la tienda, sale de la vitrina)
import { SKIN, RAREZAS, RANURAS_BAILE } from './skins.js';

const RADIO = 35;     // % del ancho de la rueda donde va el centro de cada sector
const MUERTO = 26;    // px de mouse antes de elegir (la ruleta abre sin nada elegido)
const TOPE = 90;      // el vector del mouse no crece más que esto, así cambiar de sector es rápido

export function crearRuleta(el, { foto } = {}) {
  let abierta = false, lugares = [], sel = -1, vx = 0, vy = 0;
  el.innerHTML = '<div class="rb-rueda"><div class="rb-flecha hidden"></div><div class="rb-centro"><b></b><small></small></div></div>';
  const rueda = el.querySelector('.rb-rueda');
  const flecha = el.querySelector('.rb-flecha');
  const centroB = el.querySelector('.rb-centro b'), centroS = el.querySelector('.rb-centro small');
  const sectores = [];
  for (let i = 0; i < RANURAS_BAILE; i++) {
    const a = (i / RANURAS_BAILE) * Math.PI * 2;
    const s = document.createElement('div');
    s.className = 'rb-sector vacio';
    s.style.left = `${50 + Math.sin(a) * RADIO}%`;
    s.style.top = `${50 - Math.cos(a) * RADIO}%`;
    s.innerHTML = '<img alt=""><b></b><small></small>';
    rueda.appendChild(s);
    sectores.push(s);
  }

  function pintar() {
    sectores.forEach((s, i) => s.classList.toggle('on', i === sel));
    flecha.classList.toggle('hidden', sel < 0);
    if (sel >= 0) flecha.style.transform = `rotate(${(sel / RANURAS_BAILE) * 360}deg)`;
    const b = SKIN[lugares[sel]];
    centroB.textContent = sel < 0 ? 'Bailes' : b ? b.nombre : 'Vacío';
    centroS.textContent = sel < 0 ? 'Mové el mouse y soltá B' : b ? RAREZAS[b.rareza].name : 'Poné bailes en el casillero';
  }

  return {
    get abierta() { return abierta; },
    get elegido() { return abierta && sel >= 0 ? lugares[sel] || null : null; },
    abrir(bailes) {
      lugares = Array.from({ length: RANURAS_BAILE }, (_, i) => (SKIN[bailes?.[i]]?.tipo === 'baile' ? bailes[i] : null));
      sectores.forEach((s, i) => {
        const b = SKIN[lugares[i]];
        s.classList.toggle('vacio', !b);
        s.style.setProperty('--r', b ? RAREZAS[b.rareza].color : '#556');
        s.querySelector('b').textContent = b ? b.nombre : '';
        s.querySelector('small').textContent = b ? '' : 'vacío';
        const img = s.querySelector('img');
        img.removeAttribute('src');
        img.style.visibility = 'hidden';
        if (b && foto) foto(b.id).then((u) => { if (u && lugares[i] === b.id) { img.src = u; img.style.visibility = ''; } });
      });
      vx = 0; vy = 0; sel = -1;
      abierta = true;
      el.classList.remove('hidden');
      pintar();
    },
    // movimiento del mouse (con el puntero capturado): elige el sector hacia donde apunta
    mover(dx, dy) {
      if (!abierta) return;
      vx += dx; vy += dy;
      const largo = Math.hypot(vx, vy);
      if (largo > TOPE) { vx *= TOPE / largo; vy *= TOPE / largo; }
      if (largo < MUERTO) return;
      const ang = Math.atan2(vx, -vy); // 0 arriba, en sentido horario
      const i = ((Math.round(ang / (Math.PI * 2 / RANURAS_BAILE)) % RANURAS_BAILE) + RANURAS_BAILE) % RANURAS_BAILE;
      if (i !== sel) { sel = i; pintar(); }
    },
    cerrar() {
      const id = this.elegido;
      abierta = false;
      el.classList.add('hidden');
      return id;
    },
  };
}
