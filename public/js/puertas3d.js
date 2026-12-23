// Dibujo de las puertas (puertas.js), solo en el cliente.
// Las de la isla van juntas en pocas mallas por zona: girar una hoja es reescribir sus vértices durante un cuarto de
// segundo, así no hay un objeto (ni una llamada de dibujo) por puerta. La de una pared construida es parte de esa pared.
import * as THREE from 'three';
import { Lote } from './mallas.js';
import { PUERTA } from './puertas.js';

const ZONA = 200;
const I = new THREE.Matrix4();
const _v = new THREE.Vector3();

// Partes de la hoja cerrada: s a lo largo (desde la bisagra), w a lo ancho (hacia adentro), y desde abajo.
function partesHoja(L, h) {
  const g = PUERTA.GROSOR / 2, m = Math.min(0.16, L * 0.13);
  return [
    { a: [0, 0, -g, L, h, g], m: 0 },
    { a: [m, 0.2, -g - 0.022, L - m, 0.92, g + 0.022], m: 1 }, // tableros con el canto oscuro
    { a: [m, 1.2, -g - 0.022, L - m, h - 0.22, g + 0.022], m: 1 },
    { a: [L - 0.15, 1.0, -g - 0.075, L - 0.075, 1.1, g + 0.075], m: 2 }, // picaporte
  ];
}

export class Puertas3d {
  constructor(scene, world, mats) {
    this.world = world;
    this.girando = new Set();
    this.hojas = new Map(); // id -> { L: Lote, base: [{ malla, v0, v1, pos, nor }] }
    this.mallas = [];
    const zonas = new Map();
    for (const d of world.puertas.porId.values()) {
      if (d.key !== undefined) continue;
      const k = `${Math.floor(d.hx / ZONA)},${Math.floor(d.hz / ZONA)}`;
      if (!zonas.has(k)) zonas.set(k, []);
      zonas.get(k).push(d);
    }
    for (const lista of zonas.values()) {
      const lote = new Lote();
      for (const d of lista) {
        lote.marca = d.id; lote.piso = d.y0;
        const [ux, uz] = d.u, [nx, nz] = d.n, eje = ux ? 'z' : 'x';
        for (const { a, m } of partesHoja(d.L, d.y1 - d.y0)) {
          const x = [a[0] * ux + a[2] * nx, a[3] * ux + a[5] * nx], z = [a[0] * uz + a[2] * nz, a[3] * uz + a[5] * nz];
          const q = { t: 'box', a: [d.hx + Math.min(...x), d.y0 + a[1], d.hz + Math.min(...z), d.hx + Math.max(...x), d.y0 + a[4], d.hz + Math.max(...z)], m: [d.mat, 'marco_osc', 'dorado'][m] };
          if (m === 1) q.caras = { ['+' + eje]: d.mat, ['-' + eje]: d.mat };
          lote.part(q, I, 0);
        }
      }
      for (const m of lote.meshes(mats)) {
        m.geometry.boundingSphere.radius += 2; // la hoja abierta se sale de la caja de las cerradas
        scene.add(m);
        this.mallas.push(m);
      }
      for (const d of lista) {
        const base = lote.rangos.get(d.id).map(([k, i0, i1]) => {
          // el rango es del índice (mallas.js, geometria): los vértices de una hoja quedan seguidos
          const { attributes: at, index } = lote.mallas[k].geometry, pos = [], nor = [];
          let v0 = Infinity, v1 = 0;
          for (let i = i0; i < i1; i++) { const v = index.getX(i); if (v < v0) v0 = v; if (v >= v1) v1 = v + 1; }
          for (let i = v0; i < v1; i++) {
            _v.fromBufferAttribute(at.position, i); pos.push(_v.x - d.hx, _v.y, _v.z - d.hz);
            _v.fromBufferAttribute(at.normal, i); nor.push(_v.x, _v.y, _v.z);
          }
          return { at, v0, v1, pos, nor };
        });
        this.hojas.set(d.id, { lote, base });
      }
    }
    world.puertas.alCambiar = (d) => this.girando.add(d);
  }

  /** Mueve las hojas que están girando. */
  actualizar(dt) {
    for (const d of this.girando) {
      const paso = dt / PUERTA.TIEMPO, falta = d.a - d.giro;
      // arranca rápido y frena al final
      d.giro = Math.abs(falta) <= 0.02 ? d.a : d.giro + falta * Math.min(1, paso * 3.2);
      if (d.giro === d.a) this.girando.delete(d);
      this.dibujar(d);
    }
  }
  /** Deja las hojas donde van, sin animar (al entrar a una partida empezada). */
  asentar() { for (const d of this.girando) { d.giro = d.a; this.dibujar(d); } this.girando.clear(); }

  dibujar(d) {
    const ang = d.giro * Math.PI / 2;
    if (d.key !== undefined) { const h = this.world.structs.get(d.key)?.mesh?.userData.hoja; if (h) h.rotation.y = -ang; return; }
    const hoja = this.hojas.get(d.id);
    if (!hoja) return;
    // de u hacia n: el sentido del giro depende de cómo mira la pared
    const s = Math.sin(ang) * (d.u[0] * d.n[1] - d.u[1] * d.n[0]), c = Math.cos(ang);
    for (const { at, v0, v1, pos, nor } of hoja.base) {
      for (let i = v0, k = 0; i < v1; i++, k += 3) {
        at.position.setXYZ(i, d.hx + pos[k] * c - pos[k + 2] * s, pos[k + 1], d.hz + pos[k] * s + pos[k + 2] * c);
        at.normal.setXYZ(i, nor[k] * c - nor[k + 2] * s, nor[k + 1], nor[k] * s + nor[k + 2] * c);
      }
      for (const a of [at.position, at.normal]) { a.addUpdateRange(v0 * a.itemSize, (v1 - v0) * a.itemSize); a.needsUpdate = true; }
    }
  }

  /** La pared que la tenía se rompió. */
  sacar(d) {
    this.girando.delete(d);
    const hoja = this.hojas.get(d.id);
    if (hoja) { hoja.lote.ocultar(d.id); this.hojas.delete(d.id); }
  }
}
