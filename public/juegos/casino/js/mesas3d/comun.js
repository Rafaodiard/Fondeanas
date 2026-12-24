// Lo que comparten las mesas 3D: paños, tableros con texto, crupieres y cómo se reparten las cartas.
import * as THREE from 'three';
import { textura, lienzo, aTextura, svgEn, TITULO, TEXTO } from '../tres/texturas.js';
import { animal, Paseante } from '../tres/bichos.js';
import { carta3d } from '../tres/cosas.js';
import { movil, material } from '../tres/obra.js';
import { plata } from '../util.js';

export { THREE, movil, material, textura, TITULO, TEXTO, plata };
export const PI = Math.PI, TAU = PI * 2, ORO = '#d9a94a', MADERA = '#5a2a16', ALTO = 0.9;
export const veces = (x) => `×${(Number.isInteger(x) ? String(x) : x.toFixed(2).replace(/0$/, '')).replace('.', ',')}`;
export const botonCobrar = (c, x, si = true) => ({ a: 'cobrar', texto: si ? `Cobrar\n${plata(Math.floor((c.puso || c.monto) * x + 1e-6))}` : 'Cobrar', principal: true, si });

/** Una superficie donde se dibuja: .pintar((g, w, h) => …). */
export function pantalla(w, h, px, { luz = false } = {}) {
  const [c, g] = lienzo(Math.round(px * w / h), px), t = aTextura(c), mt = new THREE.MeshBasicMaterial({ map: t, transparent: !luz }); mt.userData.propio = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt);
  m.pintar = (f) => { g.save(); g.clearRect(0, 0, c.width, c.height); f(g, c.width, c.height); g.restore(); t.needsUpdate = true; return m; };
  return m;
}
/** Un dibujo SVG en un plano. Se dibuja una sola vez por nombre. */
export function plancha(nombre, svg, w, h, px = 128) {
  const t = textura(`svg-${nombre}`, px, Math.round(px * h / w), (g, W, H, listo) => svgEn(g, svg, 0, 0, W, H, listo), { alfa: true });
  if (!planos.has(nombre)) planos.set(nombre, new THREE.MeshBasicMaterial({ map: t.t, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide }));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), planos.get(nombre));
}
const planos = new Map();
/** Escribe en un canvas y achica la letra si no entra. */
export function escribir(g, t, x, y, px, { color = '#fff6df', letra = TEXTO, peso = 700, ancho = 0, al = 'center' } = {}) {
  let p = px; g.font = `${letra === TITULO ? 400 : peso} ${p}px ${letra}`; const m = g.measureText(t).width;
  if (ancho && m > ancho) { p *= ancho / m; g.font = `${letra === TITULO ? 400 : peso} ${p}px ${letra}`; }
  g.fillStyle = color; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y + p * 0.06);
}
/** Patas y cuerpo de una mesa de paño. forma: puntos [[x, z]…] del contorno. */
export function mesaPano(o, forma, pano, { alto = ALTO, borde = MADERA, zocalo = 0.72 } = {}) {
  const pts = forma.map(([x, z]) => [x, -z]), chico = forma.map(([x, z]) => [x * zocalo, -z * zocalo]);
  o.losa(pts, 0.09, 0, alto - 0.1, 0, borde, { mat: 'laca', bisel: 0.03 }).losa(chico, alto - 0.12, 0, 0, 0, '#2c140b', { mat: 'laca' });
  o.geo(new THREE.ShapeGeometry(new THREE.Shape(forma.map(([x, z]) => new THREE.Vector2(x * 0.955, -z * 0.955))), 24), 0, alto + 0.026, 0, pano, { rx: -PI / 2 });
}
export const ovalo = (a, b, n = 48) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), p = 0.62; return [Math.sign(c) * Math.abs(c) ** p * a, Math.sign(s) * Math.abs(s) ** p * b]; });
/** Medialuna con el lado recto hacia quien reparte (−z). */
export const medialuna = (r, z0, n = 36) => [...Array.from({ length: n + 1 }, (_, i) => { const t = i / n * PI; return [Math.cos(t) * r, z0 + Math.sin(t) * r * 0.98]; }), [-r, z0 - 0.12], [r, z0 - 0.12]];
/** Un taburete para que la mesa no quede pelada. */
export const banqueta = (o, x, z, color = '#a3172b') => o.tubo(0.19, 0.19, 0.09, x, 0.68, z, color, { mat: 'laca' }).tubo(0.03, 0.03, 0.64, x, 0.33, z, ORO, { mat: 'metal' }).tubo(0.05, 0.2, 0.04, x, 0.03, z, ORO, { mat: 'metal' });
/** El sabot de donde salen las cartas. */
export function sabot(o, x, z, y = ALTO + 0.03) { o.en(x, y, z, -0.35, () => o.caja(0.26, 0.17, 0.42, 0, 0.085, 0, '#1c1210', { mat: 'laca', redondo: 0.03 }).caja(0.2, 0.1, 0.03, 0, 0.075, 0.21, '#fff6df').caja(0.28, 0.02, 0.44, 0, 0.175, 0, ORO, { mat: 'metal' })); }

/** Quien atiende la mesa. gesto() estira el brazo como para repartir. */
export function crupier(m, x, z, { giro = 0, ...op } = {}) {
  const b = animal(op), p = new Paseante(b, [[x, z, giro]], { quieto: true }), ojo = new THREE.Vector3(); m.g.add(b.g);
  let va = 0, cual = 1;
  return {
    b, gesto(i = 1) { va = 1; cual = i; },
    cuadro(dt, camara) { m.g.worldToLocal(ojo.copy(camara)); p.cuadro(dt, ojo); va = Math.max(0, va - dt * 2.6); b.brazos.forEach((q, i) => { const r = -0.55 - (i === cual ? Math.sin(va * PI) * 0.75 : 0); q.rotation.x += (r - q.rotation.x) * Math.min(1, dt * 16); }); },
  };
}
/** Reparte cartas: manos[clave] = lista de cartas puestas. lugar(clave, i, n) → { x, z, giro, y } */
export function repartidor(m, desde, lugar, escala = 1.15, alRepartir) {
  let manos = {};
  const acomodar = (k, menos = -1) => (manos[k] || []).map((q, i) => { if (i === menos) return null; const l = lugar(k, i, manos[k].length); return m.mover(q, { x: l.x, z: l.z, y: (l.y ?? ALTO + 0.032) + i * 0.0035, rz: l.giro || 0 }, 160); });
  return {
    get manos() { return manos; },
    async dar(k, c, tapada = false) {
      const q = carta3d(c, escala); q.position.set(desde[0], desde[1], desde[2]); q.rotation.set(PI / 2, 0, 0.3); m.g.add(q);
      (manos[k] ||= []).push(q); m.suena('carta'); alRepartir?.();
      const i = manos[k].length - 1; acomodar(k, i);
      const l = lugar(k, i, manos[k].length);
      await m.mover(q, { x: l.x, z: l.z, y: (l.y ?? ALTO + 0.032) + i * 0.0035, rx: tapada ? PI / 2 : -PI / 2, rz: l.giro || 0 }, 330, 0.16);
      return q;
    },
    acomodar: (k) => Promise.all(acomodar(k)),
    /** Da vuelta una carta tapada y le pone cara. */
    async mostrar(q, c) { q.poner(c); m.suena('carta'); await m.mover(q, { rx: -PI / 2 }, 300, 0.14); },
    /** Pasa cartas de una mano a otra (dividir). */
    pasar(a, i, b) { const [q] = manos[a].splice(i, 1); (manos[b] ||= []).push(q); },
    limpiar() { for (const l of Object.values(manos)) for (const q of l) q.removeFromParent(); manos = {}; },
  };
}
/** El número de una mano, flotando al lado. */
export const total = (m, w = 0.34) => { const t = m.letrero(w, 0.13, { px: 96, fondo: 'rgba(12,21,18,.88)', color: '#ffd46a' }, 0, 0, 0, -0.9); t.renderOrder = 7; t.visible = false; return t; };

const _eje = new THREE.Vector3();
/** Tira un dado: vuela de `de` a `a` picando `piques` veces y queda con `quat`. */
export function tirarDado(m, d, de, a, quat, { dura = 1100, alto = 0.45, piques = 3 } = {}) {
  const eje = _eje.set(Math.random() - 0.5, 0.2, Math.random() - 0.5).normalize().clone(), vel = 16 + Math.random() * 8, q = new THREE.Quaternion(); let pique = 0;
  return m.animar(dura, (k) => {
    const e = 1 - (1 - k) ** 1.7, t = k * piques, n = Math.min(piques - 1, Math.floor(t)), f = Math.min(1, t - n);
    d.position.set(de[0] + (a[0] - de[0]) * e, a[1] + (de[1] - a[1]) * Math.max(0, 1 - k * piques) + Math.sin(f * PI) * alto * 0.42 ** n, de[2] + (a[2] - de[2]) * e);
    q.setFromAxisAngle(eje, vel * (1 - k) ** 1.5).multiply(quat); d.quaternion.copy(q);
    if (n !== pique) { pique = n; m.suena('dado'); }
  });
}
