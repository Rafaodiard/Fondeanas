// Carteles de la carrera, avisos, chat y nombres. Solo toca la página cuando algo cambió.
import * as THREE from 'three';
const $ = (id) => document.getElementById(id);
const antes = new Map();
export const poner = (id, texto) => { if (antes.get(id) !== texto) { antes.set(id, texto); $(id).textContent = texto; } };
export const ver = (id, si) => { const e = $(id); if (e.hidden === si) e.hidden = !si; };
export const reloj = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

let tCentro = 0;
/** Cartel grande del medio. clase: '' | 'bien' | 'mal' | 'oro' */
export function centro(texto, { chico = '', clase = '', dura = 1.6 } = {}) {
  const e = $('centro');
  e.textContent = texto;
  if (chico) { const s = document.createElement('small'); s.textContent = chico; e.append(s); }
  e.className = clase; void e.offsetWidth; if (texto) e.classList.add('salta');
  clearTimeout(tCentro); if (texto && dura) tCentro = setTimeout(() => { e.textContent = ''; }, dura * 1000);
}
export function aviso(texto, clase = '') {
  const l = $('avisos'), e = document.createElement('li'); e.textContent = texto; e.className = clase; l.append(e);
  while (l.children.length > 5) l.firstChild.remove();
  setTimeout(() => e.remove(), 4200);
}
export const limpiarAvisos = () => { $('avisos').textContent = ''; centro(''); };
export function mensajeChat(m, color) {
  for (const id of ['chatSala', 'chatJuego']) {
    const p = document.createElement('div'), b = document.createElement('b'); b.textContent = m.nombre + ': '; if (id === 'chatJuego') b.style.color = color || '#ffd23f'; p.append(b, m.texto);
    const c = $(id); c.append(p); while (c.children.length > (id === 'chatJuego' ? 5 : 40)) c.firstChild.remove(); c.scrollTop = c.scrollHeight;
    if (id === 'chatJuego') setTimeout(() => p.remove(), 9000);
  }
}

// ---------- nombres arriba de cada corredor ----------
const etiquetas = new Map(), _v = new THREE.Vector3();
/** lista: [{ id, nombre, x, y, z, yo, grande }] ya elegida y ordenada */
export function nombres(lista, camara, w, h) {
  const usados = new Set();
  for (const q of lista) {
    _v.set(q.x, q.y + (q.alto || 2.2), q.z).project(camara);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.15) continue;
    usados.add(q.id);
    let e = etiquetas.get(q.id);
    if (!e) { e = document.createElement('div'); $('nombres').append(e); etiquetas.set(q.id, e); }
    const cl = (q.yo ? 'yo' : '') + (q.grande ? ' grande' : '') + (q.cola ? ' cola' : ''); if (e.className !== cl) e.className = cl;
    if (e.textContent !== q.nombre) e.textContent = q.nombre;
    e.style.transform = `translate(${((_v.x + 1) * w / 2).toFixed(1)}px, ${((1 - _v.y) * h / 2).toFixed(1)}px) translate(-50%, -100%)`;
    if (e.hidden) e.hidden = false;
  }
  for (const [id, e] of etiquetas) if (!usados.has(id)) { e.remove(); etiquetas.delete(id); }
}
