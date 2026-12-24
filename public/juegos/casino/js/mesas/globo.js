import { h, plata, pausa } from '../util.js';
import { sonido } from '../sonido.js';
import { infla } from '../reglas/globo.js';

const veces = (x) => `×${x.toFixed(2).replace('.', ',')}`;
const anteriores = [];

export default function montar(mesa) {
  const cuanto = h('b.veces', {}, '×1,00'), globo = h('div.globo', { html: '<svg viewBox="0 0 200 250" aria-hidden="true"><path d="M100 232c-10 8 8 10-2 18" stroke="#fff3d9" stroke-width="2" fill="none"/><path d="M100 6c50 0 84 38 84 88 0 54-46 106-76 126h-16C62 200 16 148 16 94 16 44 50 6 100 6z" fill="#d8402f"/><path d="M90 218l-9 15h38l-9-15z" fill="#a82a1d"/><path d="M52 44c-12 12-18 28-16 46" stroke="#ffb9a6" stroke-width="11" stroke-linecap="round" fill="none"/></svg>' });
  const historia = h('ol.salieron.anchos', { 'aria-label': 'Dónde explotaron los anteriores' }), escena = h('div.inflado', {}, globo, cuanto);
  mesa.pano.append(historia, escena);
  const verHistoria = () => historia.replaceChildren(...anteriores.slice(-7).reverse().map((x) => h('li', { class: x >= 2 ? 'cero' : 'rojo' }, veces(x))));
  verHistoria();
  const barra = mesa.barra({ boton: 'Inflar', alJugar: inflar }), cobrar = h('button.principal', { type: 'button' }, 'Cobrar');
  const turno = mesa.turnos(barra, cobrar);
  mesa.decir('El globo crece solo. Cobrá cuando te animes.');
  let t0 = 0, monto = 0, andando = false;
  const poner = (x) => { cuanto.textContent = veces(x); globo.style.setProperty('--e', Math.min(1.25, 0.34 + Math.log(x) * 0.24)); escena.dataset.nervios = x > 6 ? 3 : x > 3 ? 2 : x > 1.7 ? 1 : 0; };
  poner(1);

  function cuadro() {
    if (!andando) return;
    const x = Math.floor(infla(performance.now() - t0) * 100) / 100;
    poner(x); cobrar.textContent = `Cobrar ${plata(Math.floor(monto * x))}`;
    requestAnimationFrame(cuadro);
  }
  async function inflar(m) {
    monto = m; escena.classList.remove('roto', 'salvado'); poner(1);
    barra.trabar(true);
    const r = await mesa.jugar({ monto });
    if (!r) { barra.trabar(false); return; }
    t0 = performance.now(); andando = true; cobrar.disabled = false; turno(true); cobrar.focus({ preventScroll: true });
    cuadro();
  }
  cobrar.onclick = async () => { cobrar.disabled = true; const r = await mesa.accion('cobrar'); if (r) terminar(r); };
  // explotó solo (o llegó al tope) mientras no se tocaba nada
  mesa.alEmpujon = terminar;
  async function terminar(r) {
    if (!andando) return;
    andando = false;
    const v = r.vista;
    anteriores.push(v.punto); verHistoria();
    poner(v.x);
    if (v.exploto) { escena.classList.add('roto'); sonido.tocar('explota'); } else escena.classList.add('salvado');
    await pausa(v.exploto ? 500 : 150);
    await mesa.cobrar(r, v.exploto ? `Explotó en ${veces(v.x)}` : `Cobraste en ${veces(v.x)}. Iba a explotar en ${veces(v.punto)}`);
    turno(false); barra.trabar(false);
  }
  mesa.limpiar = () => { andando = false; };
}
