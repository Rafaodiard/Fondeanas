// Cosas chicas que usan todas las pantallas del casino.
const NS = 'http://www.w3.org/2000/svg';

/** h('div.clase#id', { onclick, style: {…}, … }, ...hijos): crea un elemento. */
export function h(que, props = {}, ...hijos) {
  const [, etiqueta, resto] = /^([a-z0-9]*)(.*)$/i.exec(que), el = document.createElement(etiqueta || 'div');
  for (const [, tipo, x] of resto.matchAll(/([.#])([\w-]+)/g)) if (tipo === '.') el.classList.add(x); else el.id = x;
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k.startsWith('on')) el[k] = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  return poner(el, ...hijos);
}
/** Agrega hijos salteando los que no van (null, false). */
export function poner(el, ...hijos) { el.append(...hijos.flat().filter((x) => x !== null && x !== undefined && x !== false)); return el; }
export const s = (que, props = {}, ...hijos) => { const el = document.createElementNS(NS, que); for (const [k, v] of Object.entries(props)) el.setAttribute(k, v); el.append(...hijos); return el; };

const miles = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
export const plata = (n) => `${n < 0 ? '−' : ''}$${miles.format(Math.abs(n))}`;
export const conSigno = (n) => (n > 0 ? `+${plata(n)}` : plata(n));

export const quieto = matchMedia('(prefers-reduced-motion: reduce)');
// velocidad de las animaciones: 1 normal, 0.4 con el botón de rápido (y para las pruebas, 0)
export const ritmo = { valor: 1 };
export const ms = (n) => n * ritmo.valor;
export const pausa = (n) => new Promise((ok) => setTimeout(ok, ms(n)));
/** Llama a f(0…1) en cada cuadro durante `dura` ms. */
export function animar(dura, f) {
  const total = ms(dura), t0 = performance.now();
  return new Promise((ok) => {
    if (total < 20) { f(1); ok(); return; }
    // con la pestaña en segundo plano no hay cuadros: el reloj igual tiene que terminar
    let listo = false;
    const fin = () => { if (!listo) { listo = true; clearTimeout(red); f(1); ok(); } };
    const red = setTimeout(fin, total + 250);
    const cuadro = () => { if (listo) return; const k = (performance.now() - t0) / total; if (k >= 1) return fin(); f(k); requestAnimationFrame(cuadro); };
    requestAnimationFrame(cuadro);
  });
}
export const suave = (k) => 1 - (1 - k) ** 3;

export const guardado = {
  leer(k, si = null) { try { return JSON.parse(localStorage.getItem(`casino-${k}`)) ?? si; } catch { return si; } },
  poner(k, v) { try { if (v === null) localStorage.removeItem(`casino-${k}`); else localStorage.setItem(`casino-${k}`, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
};
