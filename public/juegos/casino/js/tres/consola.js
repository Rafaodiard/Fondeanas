// Los botones de verdad que tiene cada mesa adelante: fichas para sumar, borrar, mitad, doble, todo y jugar; o las acciones del
// turno (pedir, plantarse, cobrar…). Hay una sola consola: se muda a la mesa donde uno se sienta.
import * as THREE from 'three';
import { movil } from './obra.js';
import { letrero, TITULO } from './texturas.js';
import { ficha3d } from './cosas.js';
import { h, plata } from '../util.js';

const PI = Math.PI;
export const INCLINA = 0.62;                       // cuánto se inclina el tablero hacia quien juega
/** Las piezas fijas de la consola, para la obra de cada mesa. */
export function atril(o, y, z, conOpciones = false, e = 1) {
  o.en(0, y, z, 0, () => {
    o.caja(1.34 * e, 0.05, 0.4 * e, 0, -0.035, 0, '#3a1c10', { mat: 'laca', rx: INCLINA, redondo: 0.02 }).caja(1.38 * e, 0.03, 0.44 * e, 0, -0.06, -0.005, '#d9a94a', { mat: 'metal', rx: INCLINA });
    if (conOpciones) o.caja(1.34 * e, 0.04, 0.17 * e, 0, 0.2 * e, -0.25 * e, '#3a1c10', { mat: 'laca', rx: INCLINA + 0.12, redondo: 0.015 });
    for (const s of [-1, 1]) o.tubo(0.03, 0.045, Math.max(0.1, y - 0.12), s * 0.5 * e, -y / 2 - 0.02, -0.06, '#d9a94a', { mat: 'metal' });
    o.caja(1.25 * e, 0.05, 0.28, 0, -y + 0.03, -0.06, '#3a1c10', { mat: 'laca' });
  });
}
const cuerpos = new Map();
function cuerpo(w, d, color) { // la tecla: se comparte entre las del mismo tamaño y color
  const k = `${w}|${d}|${color}`;
  if (!cuerpos.has(k)) { const g = movil((o) => o.caja(w, 0.032, d, 0, 0.016, 0, color, { mat: 'laca', redondo: 0.012 })); g.children[0].geometry.userData.comun = true; cuerpos.set(k, g.children[0]); }
  const b = cuerpos.get(k); return new THREE.Mesh(b.geometry, b.material);
}
export class Tecla {
  constructor(w, d, color, tinta = '#fff6df', titulo = false) { this.g = new THREE.Group(); this.malla = cuerpo(w, d, color); this.g.add(this.malla); this.t = letrero(w * 0.94, d * 0.86, { px: 72, color: tinta, borde: 'rgba(0,0,0,0)', letra: titulo ? TITULO : undefined, peso: titulo ? 400 : 700 }); this.t.rotation.x = -PI / 2; this.t.position.y = 0.0335; this.g.add(this.t); this.malla.tecla = this; this.si = true; this.baja = 0; this.sobre = false; }
  poner(t) { this.texto = t; this.t.poner(t); return this; }
  activa(si) { this.si = si; this.t.material.opacity = si ? 1 : 0.35; return this; }
  cuadro(dt) { this.baja = Math.max(0, this.baja - dt * 5); const y = -0.016 * Math.min(1, this.baja * 1.6) - (this.si ? 0 : 0.012) + (this.sobre && this.si ? 0.006 : 0); this.g.position.y += (this.base + y - this.g.position.y) * Math.min(1, dt * 22); }
}

export function crearConsola({ alSonar }) {
  const g = new THREE.Group(), tablero = new THREE.Group(), atras = new THREE.Group(); let teclas = [];
  g.add(tablero, atras); tablero.rotation.x = INCLINA; atras.rotation.x = INCLINA + 0.12; atras.position.set(0, 0.225, -0.245);
  const pantalla = letrero(0.36, 0.17, { px: 128, fondo: '#0c1512', color: '#ffd46a' }); pantalla.rotation.x = -PI / 2; pantalla.position.set(-0.46, 0.012, 0.075); tablero.add(pantalla);
  const pone = (donde, t, x, z, hacer, clave, y = 0) => { t.base = y; t.g.position.set(x, y, z); t.hacer = hacer; t.clave = clave; donde.add(t.g); teclas.push(t); return t; };
  const c = {
    g, fichas: [], opciones: [], elegida: null,
    get teclas() { return teclas; }, get mallas() { return teclas.map((t) => t.malla); },
    vaciar() { for (const t of teclas) { t.g.traverse((o) => { if (o.material?.userData.propio) { o.material.map.dispose(); o.material.dispose(); o.geometry.dispose(); } }); t.g.removeFromParent(); } teclas = []; c.opciones = []; },
    dicho: '', pantalla(t, color) { c.dicho = t; pantalla.poner(t, color); },
    /** La etapa de apostar. */
    apostar({ boton, valores, alSumar, alBorrar, alMitad, alDoble, alTodo, alJugar, sueltas, valor, alRepetir }) {
      const antes = c.opciones; teclas = teclas.filter((t) => { if (antes.includes(t)) return true; t.g.removeFromParent(); return false; });
      valores.forEach((v, i) => {
        const t = new Tecla(0.115, 0.115, sueltas && v === valor ? '#f2d27c' : '#24110a'); const f = ficha3d(v); f.scale.setScalar(1.08); f.position.y = 0.04; t.g.add(f); t.texto = `${sueltas ? 'Usar fichas de' : 'Sumar'} ${plata(v)}`;
        pone(tablero, t, -0.19 + i * 0.128, -0.075, () => alSumar(v), `ficha${i}`);
      });
      const l = sueltas ? [['Borrar', alBorrar, 'borrar'], ['Repetir', alRepetir, 'repetir']] : [['Borrar', alBorrar, 'borrar'], ['½', alMitad, 'mitad'], ['×2', alDoble, 'doble'], ['Todo', alTodo, 'todo']], w = sueltas ? 0.24 : 0.115;
      l.forEach(([t, f, k], i) => pone(tablero, new Tecla(w, 0.085, '#6b3a20').poner(t), sueltas ? -0.127 + i * 0.257 : -0.19 + i * 0.128, 0.075, f, k));
      pone(tablero, new Tecla(0.29, 0.24, '#c3202e', '#fff6df', true).poner(boton), 0.485, 0, alJugar, 'jugar');
    },
    /** Las acciones de un turno: [{ texto, hacer, si, principal }] */
    acciones(l) {
      const antes = c.opciones; teclas = teclas.filter((t) => { if (antes.includes(t)) return true; t.g.removeFromParent(); return false; });
      const n = l.length, ancho = 0.96 / Math.max(3, n);
      l.forEach((a, i) => pone(tablero, new Tecla(ancho - 0.02, 0.22, a.principal ? '#c3202e' : '#2f6b52', '#fff6df', false).poner(a.texto).activa(a.si !== false), 0.66 - (n - i - 0.5) * ancho, 0, a.hacer, a.principal ? 'principal' : `a${i}`));
    },
    /** La fila de atrás, para elegir a qué se juega: [[valor, título, detalle, color]…] */
    elegir(l, elegida, alElegir) {
      for (const t of c.opciones) t.g.removeFromParent(); teclas = teclas.filter((t) => !c.opciones.includes(t));
      c.opciones = l.map(([v, t, d, color], i) => { const w = 1.3 / l.length, k = new Tecla(w - 0.018, 0.135, color || '#4a2a18').poner(`${t}\n${d}`); k.valor = v; k.op = true; const luz = new THREE.Mesh(k.malla.geometry, MARCA); luz.scale.set(1.05, 0.7, 1.12); luz.position.y = -0.004; k.luz = luz; k.g.add(luz); return pone(atras, k, -0.65 + (i + 0.5) * w, 0, () => { c.marcar(v); alElegir(v); }, `op${i}`); });
      c.marcar(elegida);
    },
    marcar(v) { c.elegida = v; for (const t of c.opciones) t.luz.visible = t.valor === v; },
    trabar(si) { for (const t of teclas) t.activa(!si); },
    tecla: (k) => teclas.find((t) => t.clave === k),
    apretar(t) { t.baja = 1; if (!t.si) return false; alSonar(); t.hacer(); return true; },
    cuadro(dt) { for (const t of teclas) t.cuadro(dt); },
    mudar(grupo, y, z, conOpciones, e = 1) { g.removeFromParent(); c.vaciar(); if (!grupo) return; g.position.set(0, y, z); g.scale.setScalar(e); atras.visible = conOpciones; grupo.add(g); },
  };
  return c;
}
const MARCA = new THREE.MeshBasicMaterial({ color: '#ffd46a' });
export { h };
