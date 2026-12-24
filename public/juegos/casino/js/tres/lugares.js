// Los lugares por donde se camina: la calle del casino, cada piso y la casa. crearLugar(id, op) arma uno entero y devuelve:
//   grupo                 lo que se dibuja
//   choques, alturas      por dónde no se pasa y dónde hay escalones (ver caminar.js)
//   aparece(desde)        { x, z, giro } según de dónde se viene
//   puntos                cosas que se usan de cerca: { x, z, r, y, texto(), hacer() }
//   mesas                 [{ id, x, z, giro, g }] las mesas del piso; las arma juegos.js
//   cuadro(dt, ojo)       lo que se mueve
import * as THREE from 'three';
import { Obra, movil, material } from './obra.js';
import { textura, neon, letrero, lienzo, aTextura, TITULO, TEXTO } from './texturas.js';
import { animal, Paseante, carpinchoAndando, ESPECIES } from './bichos.js';
import { PLANOS, TAMANO } from './planos.js';
import { PISOS, juegoDe } from '../reglas.js';

const PI = Math.PI, TAU = PI * 2, ORO = '#d9a94a', MADERA = '#5a2f18';
const fijo = (g) => { g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); return g; };
let s0 = 1; const azar = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };

function cartelNeon(grupo, nombre, t, color, w, h, x, y, z, giro = 0, op = {}) {
  neon(nombre, t, color, op);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material(`neon-${nombre}`)); m.position.set(x, y, z); m.rotation.y = giro; m.renderOrder = 6; grupo.add(m); return m;
}
function cielo(grupo, { arriba = '#0b1033', medio = '#2a2358', abajo = '#8a4f6e', estrellas = 420, luna = [-60, 70, -90] } = {}) {
  const a = new THREE.Color(arriba), b = new THREE.Color(medio), c = new THREE.Color(abajo), g = new THREE.SphereGeometry(180, 24, 16), p = g.attributes.position, col = new Float32Array(p.count * 3), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const k = p.getY(i) / 180; if (k < 0.18) q.copy(c).lerp(b, Math.max(0, k) / 0.18); else q.copy(b).lerp(a, Math.min(1, (k - 0.18) / 0.5)); col.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const domo = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false })); domo.renderOrder = -10; domo.material.userData.propio = true; grupo.add(domo);
  s0 = 77;
  const E = new Float32Array(estrellas * 3); for (let i = 0; i < estrellas; i++) { const h = azar() * TAU, v = 0.12 + azar() * 1.4, r = 170; E.set([Math.cos(h) * Math.cos(v) * r, Math.sin(v) * r, Math.sin(h) * Math.cos(v) * r], i * 3); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(E, 3));
  const em = new THREE.PointsMaterial({ color: '#fff3dc', size: 2.2, sizeAttenuation: false, depthWrite: false }); em.userData.propio = true;
  const pts = new THREE.Points(eg, em); pts.renderOrder = -9; grupo.add(pts);
  const o = new Obra({ movil: true }); o.bola(7, ...luna, '#fff0cf', { mat: 'luz' }).bola(1.6, luna[0] + 2, luna[1] + 2, luna[2] + 6, '#e6d2a8', { mat: 'luz' }); o.terminar(grupo);
}
function palmera(o, x, z, alto = 2.6, maceta = '#8a3a24') {
  o.torno([[0.24, 0], [0.32, 0.5], [0.36, 0.52], [0.34, 0.56], [0.28, 0.5]], x, 0, z, maceta, { mat: 'laca' }).tubo(0.05, 0.075, alto - 0.5, x, 0.5 + (alto - 0.5) / 2, z, '#6a4a2c');
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + x, c = 0.35 + (i % 3) * 0.28; o.en(x, alto, z, a, () => { for (let k = 0; k < 4; k++) { const t = k / 4; o.caja(0.26 * (1 - t * 0.7), 0.015, 0.36, 0, Math.sin(c) * t * 0.9 - t * t * 1.1, 0.18 + t * 1.15, k % 2 ? '#2f7a44' : '#3b8f50', { rx: -c + t * 1.5 }); } }); }
  o.redondo(x, z, 0.34).sombra(1.6, 1.6, x, z);
}
function sillon(o, x, z, giro, color) {
  o.en(x, 0, z, giro, () => { o.caja(1.9, 0.36, 0.75, 0, 0.3, 0.05, color, { mat: 'laca', redondo: 0.1 }).caja(1.9, 0.62, 0.24, 0, 0.66, -0.3, color, { mat: 'laca', redondo: 0.1 }); for (const s of [-1, 1]) o.caja(0.24, 0.36, 0.8, s * 0.94, 0.52, 0.02, color, { mat: 'laca', redondo: 0.1 }); o.choque(0, 0, 2.15, 0.95).sombra(2.8, 1.7, 0, 0); });
}
function arana(o, x, y, z, r = 0.9, color = '#ffd998') { // lámpara de caireles
  o.tubo(0.02, 0.02, 1.2, x, y + 0.75, z, ORO, { mat: 'metal' }).torno([[0.05, 0.3], [0.2, 0.18], [0.08, 0.06], [0.24, -0.05], [0, -0.16]], x, y, z, ORO, { mat: 'metal' }).aro(r, 0.035, x, y, z, ORO, { mat: 'metal', rx: PI / 2 }).aro(r * 0.55, 0.03, x, y + 0.25, z, ORO, { mat: 'metal', rx: PI / 2 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; o.bola(0.06, X, y + 0.1, Z, '#fff1c9', { mat: 'luz', lados: 8, filas: 6 }).geo(new THREE.OctahedronGeometry(0.06), X, y - 0.13, Z, '#dfeefc', { mat: 'metal', escala: [0.7, 1.6, 0.7] }); }
  o.plano(r * 4, r * 4, x, y, z, '#5a4420', { mat: 'halo' }).plano(r * 4, r * 4, x, y, z, '#5a4420', { mat: 'halo', ry: PI / 2 });
  o.lampara(x, y - 0.2, z, color, 0.75, 5.5);
}

// ---------- la calle ----------
function calle(op) {
  const grupo = new THREE.Group(), o = new Obra({ ambiente: '#8a92cc', fuerza: 0.46 }), puntos = [], gente = [];
  s0 = 5; cielo(grupo);
  for (const x of [-20, -10, 10, 20]) o.lampara(x, 4.2, 3, '#ffce8a', 0.85, 4.5);
  o.lampara(0, 4.2, -6, '#ffb765', 1.5, 6).lampara(-6, 5, -7, '#ff6a5a', 0.7, 6); o.lampara(6, 5, -7, '#ff6a5a', 0.7, 6); o.lampara(-17, 3, -6.5, '#7ee0c0', 0.6, 4); o.lampara(17, 3, -6.5, '#ffd27a', 0.7, 4);
  o.plano(80, 13.4, 0, 0, -3.3, '#fff', { mat: 'vereda', rx: -PI / 2, seg: [64, 11], rep: [24, 4] });
  o.plano(80, 8.6, 0, -0.14, 7.7, '#fff', { mat: 'asfalto', rx: -PI / 2, seg: [64, 7], rep: [16, 1.7] });
  o.plano(80, 8, 0, 0, 16, '#fff', { mat: 'vereda', rx: -PI / 2, seg: [40, 4], rep: [24, 2.4] });
  o.caja(80, 0.16, 0.24, 0, -0.07, 3.48, '#b9b4aa', { seg: [40, 1, 1] }).caja(80, 0.16, 0.24, 0, -0.07, 11.95, '#b9b4aa', { seg: [40, 1, 1] });
  for (let x = -38; x < 40; x += 4) o.plano(1.8, 0.16, x, -0.13, 7.7, '#f0dca0', { rx: -PI / 2 });
  // la alfombra roja y los escalones
  o.plano(3.4, 7.6, 0, 0.015, -1.3, '#a3172b', { rx: -PI / 2, seg: [3, 8] }); for (const s of [-1, 1]) o.plano(0.12, 7.6, s * 1.62, 0.02, -1.3, ORO, { rx: -PI / 2, seg: [1, 8] });
  o.caja(7, 0.16, 3.5, 0, 0.08, -6.9, '#d8cbb2', { seg: [7, 1, 3] }).caja(6.2, 0.16, 2.9, 0, 0.24, -7.2, '#e4d8c0', { seg: [7, 1, 3] }).plano(3.4, 3.5, 0, 0.165, -6.9, '#a3172b', { rx: -PI / 2 }).plano(3.4, 2.9, 0, 0.325, -7.2, '#a3172b', { rx: -PI / 2, seg: [3, 3] });
  o.altura(0, -6.9, 7, 3.5, 0.16).altura(0, -7.2, 6.2, 2.9, 0.32);
  for (const s of [-1, 1]) for (const z of [-4, -1.6, 0.8]) { o.torno([[0.17, 0], [0.17, 0.03], [0.03, 0.06], [0.03, 0.92], [0.06, 0.96], [0, 1.02]], s * 2.1, 0, z, ORO, { mat: 'metal' }).redondo(s * 2.1, z, 0.12); if (z < 0) for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6; o.caja(0.045, 0.045, 0.42, s * 2.1, 0.86 - Math.sin(t * PI) * 0.2, z + t * 2.4, '#8f1527', { rx: Math.cos(t * PI) * 0.26 }); } }
  // fachada
  const F = -9;
  o.caja(22, 11, 1.2, 0, 5.5, F - 0.6, '#1f5a4d', { seg: [22, 11, 1] }).caja(22.6, 0.5, 1.7, 0, 11.1, F - 0.5, ORO, { mat: 'metal' }).caja(22.4, 0.3, 1.5, 0, 3.95, F - 0.4, ORO, { mat: 'metal' }).caja(22.2, 0.9, 1.4, 0, 0.45, F - 0.5, '#2a1712', { seg: [20, 1, 1] });
  for (let i = 0; i < 8; i++) { const x = [-10.6, -7.6, -4.7, -2.3, 2.3, 4.7, 7.6, 10.6][i], alto = Math.abs(x) < 3 ? 3.8 : 10.9; o.tubo(0.32, 0.36, alto, x, alto / 2, F + 0.18, '#eadcc0', { lados: 18 }).tubo(0.45, 0.36, 0.3, x, alto - 0.1, F + 0.18, ORO, { mat: 'metal' }).tubo(0.42, 0.48, 0.4, x, 0.2, F + 0.18, ORO, { mat: 'metal' }); }
  for (const x of [-9.1, -6.15, 6.15, 9.1]) for (const y of [2.4, 6.4, 9]) { o.caja(1.7, y === 2.4 ? 2.2 : 1.7, 0.08, x, y, F + 0.03, '#ffcf83', { mat: 'luz' }).caja(1.86, 0.1, 0.2, x, y - (y === 2.4 ? 1.15 : 0.9), F + 0.08, ORO, { mat: 'metal' }); for (const k of [-0.42, 0, 0.42]) o.caja(0.05, y === 2.4 ? 2.2 : 1.7, 0.1, x + k, y, F + 0.06, '#2a1712'); o.caja(1.7, 0.05, 0.1, x, y + 0.2, F + 0.06, '#2a1712'); }
  // abanico déco arriba de la puerta
  for (let i = 0; i <= 12; i++) { const a = PI * i / 12; o.caja(0.16, 3.1, 0.1, Math.cos(a) * 2.3, 5.4 + Math.sin(a) * 2.3 * 0.9, F + 0.08, i % 2 ? '#c3202e' : ORO, { mat: i % 2 ? 'laca' : 'metal', rz: a - PI / 2 }); }
  // marquesina con lamparitas
  o.caja(8.4, 0.55, 3.2, 0, 4.0, F + 1.7, '#7a1326', { mat: 'laca', redondo: 0.08 }).caja(8.1, 0.05, 3, 0, 3.72, F + 1.7, '#ffe6b0', { mat: 'luz' }).caja(8.5, 0.09, 3.3, 0, 4.3, F + 1.7, ORO, { mat: 'metal' }).caja(8.5, 0.09, 3.3, 0, 3.72, F + 1.7, ORO, { mat: 'metal' });
  for (const s of [-1, 1]) o.tubo(0.05, 0.05, 3.4, s * 3.6, 5.4, F + 1.4, ORO, { mat: 'metal', rx: 1.02 });
  // puertas
  o.caja(4.2, 3.4, 0.3, 0, 2.02, F + 0.02, ORO, { mat: 'metal' }).caja(3.8, 3.15, 0.34, 0, 1.9, F + 0.03, '#ffd58e', { mat: 'luz' });
  for (const s of [-1, 1]) { o.caja(1.8, 3.1, 0.08, s * 0.93, 1.87, F + 0.25, '#5e1020', { mat: 'laca' }).caja(1.1, 1.9, 0.1, s * 0.93, 2.2, F + 0.26, '#ffdf9f', { mat: 'luz' }).caja(0.06, 0.9, 0.09, s * 0.14, 1.6, F + 0.36, ORO, { mat: 'metal' }); for (const k of [-0.3, 0, 0.3]) o.caja(0.04, 1.9, 0.12, s * 0.93 + k, 2.2, F + 0.265, ORO, { mat: 'metal' }); }
  const bombitas = new Obra({ movil: true }), N = []; for (let i = 0; i <= 24; i++) N.push([-4.2 + i * 0.35, F + 3.36]); for (let i = 1; i < 9; i++) N.push([-4.28, F + 3.3 - i * 0.35], [4.28, F + 3.3 - i * 0.35]);
  N.forEach(([x, z], i) => { if (i % 2) bombitas.bola(0.075, x, 4.0, z, '#fff0c0', { mat: 'luz', lados: 8, filas: 6 }); }); const A = bombitas.terminar(); grupo.add(A);
  N.forEach(([x, z], i) => { if (!(i % 2)) bombitas.bola(0.075, x, 4.0, z, '#fff0c0', { mat: 'luz', lados: 8, filas: 6 }); }); const B = bombitas.terminar(); grupo.add(B);
  cartelNeon(grupo, 'nombre', 'La Última Ficha', '#ff4a3a', 14.5, 2.72, 0, 9.35, F + 0.8);
  cartelNeon(grupo, 'marq', 'Casino', '#ffc04a', 3.8, 0.71, 0, 4.02, F + 3.36);
  // la ficha gigante que gira en el techo
  const fichaza = movil((q) => { q.tubo(1.5, 1.5, 0.34, 0, 0, 0, '#c3202e', { mat: 'laca', rx: PI / 2, lados: 36 }).tubo(1.02, 1.02, 0.38, 0, 0, 0, '#fff3d9', { rx: PI / 2, lados: 30 }).tubo(0.92, 0.92, 0.42, 0, 0, 0, '#c3202e', { mat: 'laca', rx: PI / 2, lados: 30 }); for (let i = 0; i < 8; i++) q.en(0, 0, 0, 0, () => q.caja(0.34, 0.4, 0.37, Math.cos(i * PI / 4) * 1.3, Math.sin(i * PI / 4) * 1.3, 0, '#fff3d9', { rz: i * PI / 4 })); });
  for (const s of [0, PI]) { const t = letrero(1.5, 1.1, { px: 256, letra: TITULO, peso: 400, borde: '#7a1326', color: '#f6dc92' }).poner('1'); t.position.set(0, 0, s ? -0.22 : 0.22); t.rotation.y = s; fichaza.add(t); }
  fichaza.position.set(0, 13.1, F - 0.4); grupo.add(fichaza); o.tubo(0.09, 0.09, 1, 0, 11.4, F - 0.4, ORO, { mat: 'metal' });
  // vecinos
  const casa = (x, w, h, color, tex = 'ladrillo') => o.caja(w, h, 3, x, h / 2, F - 1.5, color, { mat: tex, seg: [Math.ceil(w), Math.ceil(h), 1], uv: [w / 4, h / 4] }).caja(w + 0.3, 0.35, 3.3, x, h + 0.1, F - 1.5, '#4a4550');
  casa(-17.5, 12.6, 7.5, '#c9b7a4'); casa(17.5, 12.6, 9, '#b98f78'); casa(-31, 14, 11, '#8f98b0'); casa(31, 14, 8, '#a89a80');
  for (const [x, y0, n] of [[-17.5, 5.4, 4], [17.5, 5.2, 4], [17.5, 7.4, 4], [-31, 4.5, 4], [-31, 8, 4], [31, 5, 4]]) for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * 2.7; o.caja(1.2, 1.5, 0.06, X, y0, F + 0.03, azar() < 0.55 ? '#ffcf83' : '#141627', { mat: 'luz' }).caja(1.4, 0.1, 0.24, X, y0 - 0.8, F + 0.08, '#d8cbb2'); }
  // kiosco y pizzería, abiertos toda la noche
  for (const [x, luz, toldo, n, t, c] of [[-17, '#c9fff0', ['#1f7a6a', '#f3ead6'], 'kiosco', 'Kiosco 24 hs', '#4affc3'], [17, '#ffdf9a', ['#c3202e', '#f3ead6'], 'pizza', 'Pizzería El Tío', '#ffb03a']]) {
    o.caja(6.4, 2.5, 0.1, x, 1.45, F + 0.03, luz, { mat: 'luz' }).caja(6.8, 0.8, 0.5, x, 0.4, F + 0.2, '#3a2a24', { mat: 'laca' }).caja(6.8, 0.12, 0.7, x, 0.85, F + 0.3, '#d8cbb2'); for (const k of [-3.3, 3.3]) o.caja(0.2, 3, 0.3, x + k, 1.5, F + 0.1, '#3a2a24', { mat: 'laca' });
    for (let i = 0; i < 12; i++) o.caja(0.6, 0.06, 1.7, x - 3.3 + i * 0.6, 3.0, F + 0.8, toldo[i % 2], { rx: 0.42 });
    for (let i = 0; i < 26; i++) o.caja(0.16, 0.2 + azar() * 0.16, 0.12, x - 2.9 + (i % 13) * 0.48, i < 13 ? 1.05 : 1.72, F + 0.12, ['#c3202e', '#e9a63a', '#2f6fb2', '#2f8f5b', '#7a4fb0'][i % 5], { mat: 'laca' });
    cartelNeon(grupo, n, t, c, 5.4, 1.01, x, 3.95, F + 0.3, 0, { letra: TEXTO }); o.choque(x, F + 0.35, 6.9, 1.2);
    const b = animal({ especie: 'carpincho', chaleco: n === 'pizza' ? '#f3ead6' : '#1f7a6a', gorro: n === 'pizza' ? '#fff8ea' : null }); b.g.scale.setScalar(0.98); gente.push(new Paseante(b, [[x + 0.6, F + 0.55, 0]], { quieto: true })); grupo.add(b.g);
  }
  // enfrente y a los lados
  for (let i = 0; i < 9; i++) { const x = -40 + i * 10, h = 9 + azar() * 13; o.caja(9.6, h, 6, x, h / 2 - 0.2, 23, '#9aa0c0', { mat: 'ventanas', uv: [2, Math.round(h / 5)] }).caja(9.9, 0.4, 6.3, x, h, 23, '#33354a'); }
  for (let i = 0; i < 12; i++) { const h = 16 + azar() * 22; o.caja(8, h, 6, -60 + i * 11, h / 2, -34 - azar() * 14, '#5c6494', { mat: 'ventanas', uv: [2, Math.round(h / 5)] }); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) o.caja(5, 14 + i * 6, 9, s * 44, 7, -8 + i * 11, '#7a82ac', { mat: 'ventanas', uv: [2, 3] });
  for (const x of [-20, -10, 10, 20]) { o.torno([[0.16, 0], [0.14, 0.35], [0.06, 0.5], [0.05, 4]], x, 0, 2.9, '#1d2a28', { mat: 'laca' }).caja(0.06, 0.06, 0.9, x, 4, 2.6, '#1d2a28').bola(0.2, x, 4.05, 2.2, '#ffe6b0', { mat: 'luz' }).plano(2.6, 2.6, x, 4.05, 2.25, '#6a4a20', { mat: 'halo' }).redondo(x, 2.9, 0.18); }
  for (const x of [-15, -5.6, 14.8, 25, -26]) { o.tubo(0.13, 0.19, 2.6, x, 1.3, 2.4, '#4a3626').redondo(x, 2.4, 0.25).caja(1.2, 0.05, 1.2, x, 0.02, 2.4, '#3a2c22'); for (let i = 0; i < 6; i++) o.geo(new THREE.IcosahedronGeometry(0.75 + azar() * 0.35, 1), x + azar() * 1.5 - 0.75, 3 + azar() * 1.1, 2.4 + azar() * 1.3 - 0.65, i % 2 ? '#3f6b3a' : '#355f38'); }
  // autos estacionados y el remís
  const coche = (q, color, techo = color) => { q.caja(4.1, 0.55, 1.72, 0, 0.55, 0, color, { mat: 'laca', redondo: 0.18, lados: 3 }).caja(2.2, 0.56, 1.5, -0.12, 1.05, 0, techo, { mat: 'laca', redondo: 0.18, lados: 3 }).caja(1.9, 0.36, 1.54, -0.12, 1.06, 0, '#26323c', { mat: 'laca' }).caja(2.24, 0.34, 1.3, -0.12, 1.06, 0, '#26323c', { mat: 'laca' }); for (const x of [-1.25, 1.25]) for (const z of [-0.8, 0.8]) q.tubo(0.33, 0.33, 0.22, x, 0.33, z, '#15161a', { rx: PI / 2 }).tubo(0.17, 0.17, 0.24, x, 0.33, z, '#c9cdd2', { mat: 'metal', rx: PI / 2 }); for (const z of [-0.6, 0.6]) q.caja(0.06, 0.16, 0.3, 2.05, 0.62, z, '#fff3cf', { mat: 'luz' }).caja(0.06, 0.14, 0.3, -2.05, 0.64, z, '#ff3b30', { mat: 'luz' }); };
  for (const [x, c, d] of [[-12, '#3f6fa8', 0], [-18.5, '#d8d2c4', 0], [17, '#7a2430', PI], [-3, '#4a6a4a', 1]]) { const z = d === 1 ? 10.8 : 4.6; o.en(x, -0.14, z, d === 1 ? PI : d, () => { coche(o, c); o.sombra(5.2, 2.7, 0, 0, 0.02, 0.9); }); o.choque(x, z, 4.3, 1.9); }
  o.en(6.6, -0.14, 4.7, 0, () => { coche(o, '#1b1c20', '#f2c230'); o.caja(0.5, 0.18, 0.26, -0.1, 1.42, 0, '#fff0b8', { mat: 'luz' }).sombra(5.2, 2.7, 0, 0, 0.02, 0.9); }); o.choque(6.6, 4.7, 4.3, 1.9);
  const remis = letrero(0.9, 0.24, { px: 96, fondo: '#f2c230', color: '#1b1c20' }).poner('REMÍS'); remis.position.set(6.5, 1.55, 3.84); remis.rotation.y = PI; grupo.add(remis);
  puntos.push({ x: 0, z: F + 0.3, y: 1.6, r: 2.3, id: 'entrar', texto: () => 'Entrar al casino', hacer: () => op.ir('piso1', 'calle') });
  puntos.push({ x: 6.5, z: 3.6, y: 1, r: 2.4, id: 'remis', texto: op.textoRemis, hacer: op.remis, siempre: true });
  o.choque(0, F - 0.7, 24, 1.7).choque(-31, F, 15, 0.6).choque(31, F, 15, 0.6).choque(0, 12.6, 80, 1).choque(-27, 0, 1, 40).choque(27, 0, 1, 40).choque(-2.3, F + 0.18, 0.9, 0.9).choque(2.3, F + 0.18, 0.9, 0.9);
  o.terminar(grupo); fijo(grupo.children.at(-1));
  // lo que pasa: un colectivo y algún auto; una pareja pasea
  const bondi = movil((q) => { q.caja(9, 2.3, 2.3, 0, 1.55, 0, '#c3202e', { mat: 'laca', redondo: 0.2 }).caja(9.02, 0.6, 2.32, 0, 0.9, 0, '#f3ead6', { mat: 'laca' }).caja(8.2, 0.8, 2.34, -0.2, 2, 0, '#ffe9b5', { mat: 'luz' }); for (let i = 0; i < 7; i++) q.caja(0.1, 0.86, 2.38, -3.9 + i * 1.25, 2, 0, '#7a1326'); for (const x of [-2.7, 2.7]) for (const z of [-1, 1]) q.tubo(0.45, 0.45, 0.3, x, 0.45, z, '#15161a', { rx: PI / 2 }); q.caja(0.06, 0.2, 0.34, 4.5, 0.8, -0.8, '#fff3cf', { mat: 'luz' }).caja(0.06, 0.2, 0.34, 4.5, 0.8, 0.8, '#fff3cf', { mat: 'luz' }); }); bondi.position.set(-60, -0.14, 9.2); grupo.add(bondi);
  const cartelBondi = letrero(2.2, 0.36, { px: 96, fondo: '#111', color: '#ffb03a' }).poner('60 · SUERTE'); cartelBondi.position.set(0, 2.72, -1.2); cartelBondi.rotation.y = PI; bondi.add(cartelBondi);
  const auto = movil((q) => coche(q, '#e4e0d4')); auto.rotation.y = PI; auto.position.set(60, -0.14, 6.2); grupo.add(auto);
  for (const [e, c, p] of [['zorro', '#3f4f7a', [[-13, 1.4], [13, 0.6], [22, 1.8], [-4, 1.2]]], ['gato', '#7a4fb0', [[11, -4.8], [-11, -5], [-22, -3], [5, -3.6]]]]) { const b = animal({ especie: e, chaleco: c }); gente.push(new Paseante(b, p, { vel: 1.1 })); grupo.add(b.g); }
  const portero = animal({ especie: 'carpincho', chaleco: '#8f1527', gorro: '#8f1527', camisa: '#8f1527' }); gente.push(new Paseante(portero, [[-3.1, -5.2, 0.5]], { quieto: true })); grupo.add(portero.g); o.choques.push([-3.1, -5.2, 0.35]);
  let t = 0;
  return {
    id: 'calle', grupo, choques: o.choques, alturas: o.alturas, puntos, mesas: [], gente, fondo: '#2a2358', lejos: 220,
    aparece: (desde) => (desde === 'piso1' ? { x: 0, z: -6.4, giro: PI } : { x: 4.2, z: 2.3, giro: 0.42 }),
    cuadro(dt, ojo) { t += dt; A.visible = Math.floor(t * 3) % 2 === 0; B.visible = !A.visible; fichaza.rotation.y = t * 0.6; bondi.position.x = -70 + (t * 9) % 210; auto.position.x = 70 - (t * 12 + 40) % 260; for (const g of gente) g.cuadro(dt, ojo); },
  };
}

// ---------- los pisos ----------
const TEMA = {
  1: { alfombra: 'alfombra1', rep: 2.6, pared: 'pared1', paredRep: 3.2, zocalo: '#4a2412', filete: ORO, luz: '#ffd49a', amb: '#ffe2bd', fuerza: 0.42, techo: 'techo1', techoRep: 3.75, neon: '#ffb03a' },
  2: { alfombra: 'alfombra2', rep: 4, pared: 'pared2', paredRep: 2.4, zocalo: '#7a3a1a', filete: '#f2c14e', luz: '#ffcf8f', amb: '#ffdcae', fuerza: 0.48, neon: '#ff5a3a' },
  3: { alfombra: 'alfombra3', rep: 4, pared: 'pared3', paredRep: 4, zocalo: '#0d0b18', filete: '#ff3d6e', luz: '#ff86a4', amb: '#a49cf0', fuerza: 0.62, techo: 'techo3', techoRep: 2, neon: '#38d6e8' },
  4: { alfombra: 'alfombra4', rep: 4, pared: 'pared4', paredRep: 4, zocalo: '#3a2414', filete: '#8fc95a', luz: '#ffe9b0', amb: '#d6f2cc', fuerza: 0.6, techo: 'techo4', techoRep: 5, neon: '#8dff6a' },
  5: { alfombra: 'alfombra5', rep: 4.4, pared: null, zocalo: '#2a3060', filete: '#d9b765', luz: '#ffd9a0', amb: '#9aa6ec', fuerza: 0.62, neon: '#8ab6ff' },
};
export const temaDe = (n) => TEMA[n];

function piso(n, op) {
  const P = PLANOS[n], T = TEMA[n], W = P.ancho / 2, D = P.largo / 2, H = P.alto || 5, grupo = new THREE.Group(), o = new Obra({ ambiente: T.amb, fuerza: T.fuerza }), puntos = [], gente = [], mover = [], mesas = [];
  s0 = n * 97 + 3;
  // cada mesa tiene su lámpara: se ve de lejos dónde se juega
  for (const [id, x, z, g] of P.mesas) o.lampara(x, 2.9, z, T.luz, id === 'vaca' || id === 'baldosas' ? 1 : 0.8, id === 'carpinchos' ? 5 : 3.4);
  for (let x = -W + 6; x < W - 3; x += 9) for (let z = -D + 5; z < D - 2; z += 9) o.lampara(x, H - 0.5, z, T.luz, 0.32, 5);
  o.lampara(0, 2.6, -D - 1, '#fff0d0', 0.8, 2.4); o.lampara(0, 3, -D + 1.6, T.luz, 0.5, 3);
  o.plano(P.ancho, P.largo, 0, 0, 0, '#fff', { mat: T.alfombra, rx: -PI / 2, seg: [P.ancho, P.largo], rep: [P.ancho / T.rep, P.largo / T.rep] });
  // paredes: cuatro tramos; al norte queda el hueco del ascensor y, en el primer piso, al sur el de la calle
  const muro = (x0, x1, z, giro) => { // tramo a lo largo de x en el lado `z` (ya girado)
    const w = x1 - x0, c = (x0 + x1) / 2;
    if (T.pared) o.plano(w, H, c, H / 2, z, '#fff', { mat: T.pared, seg: [Math.ceil(w), 5], rep: [w / T.paredRep, H / T.paredRep] }).caja(w, 1.05, 0.09, c, 0.525, z + 0.045, T.zocalo, { seg: [Math.ceil(w), 1, 1], mat: n === 3 ? 'liso' : 'laca' }).caja(w, 0.07, 0.14, c, 1.08, z + 0.07, T.filete, { mat: n === 3 ? 'luz' : 'metal' }).caja(w, 0.26, 0.2, c, H - 0.13, z + 0.1, T.filete === ORO || n === 2 ? ORO : T.zocalo, { mat: 'laca', seg: [Math.ceil(w), 1, 1] });
    else { // la terraza: baranda con luces
      o.caja(w, 0.5, 0.35, c, 0.25, z + 0.18, T.zocalo, { seg: [Math.ceil(w / 2), 1, 1] }).caja(w, 0.08, 0.3, c, 1.12, z + 0.18, T.filete, { mat: 'metal' });
      for (let x = x0 + 0.4; x < x1; x += 0.8) o.tubo(0.05, 0.05, 0.6, x, 0.8, z + 0.18, '#e4dcc8', { lados: 8 });
    }
  };
  o.en(0, 0, 0, 0, () => { muro(-W, -1.7, -D); muro(1.7, W, -D); o.choque(-W / 2 - 0.85, -D - 0.2, W - 1.7, 0.6).choque(W / 2 + 0.85, -D - 0.2, W - 1.7, 0.6); });
  o.en(0, 0, 0, PI, () => { if (n === 1) { muro(-W, -2.1, -D); muro(2.1, W, -D); } else muro(-W, W, -D); });
  o.en(0, 0, 0, PI / 2, () => muro(-D, D, -W)); o.en(0, 0, 0, -PI / 2, () => muro(-D, D, -W));
  o.choque(-W - 0.2, 0, 0.6, P.largo + 1).choque(W + 0.2, 0, 0.6, P.largo + 1).choque(0, D + 0.2, P.ancho, 0.6);

  // ---- el ascensor ----
  const ALTO = 2.9;
  o.en(0, 0, -D, 0, () => {
    o.caja(4.3, 0.55, 0.5, 0, ALTO + 0.27, 0.1, T.zocalo, { mat: 'laca' }); for (const s of [-1, 1]) o.caja(0.46, ALTO, 0.5, s * 1.93, ALTO / 2, 0.1, T.zocalo, { mat: 'laca' }).caja(0.09, ALTO, 0.54, s * 1.68, ALTO / 2, 0.1, ORO, { mat: 'metal' });
    o.caja(3.4, 0.08, 0.54, 0, ALTO, 0.1, ORO, { mat: 'metal' });
    if (!P.alto) o.caja(4.6, 3.6, 3.2, 0, 1.8, -1.72, '#39406e', { seg: [3, 3, 3] }); else o.plano(4.2, H - ALTO, 0, (H + ALTO) / 2, 0.005, '#fff', { mat: T.pared, rep: [4.2 / T.paredRep, (H - ALTO) / T.paredRep], seg: [3, 2] });
    // cabina: espejo, madera y barandas de bronce
    o.plano(3.3, 3, 0, 0.01, -1.5, '#5e1020', { rx: -PI / 2, seg: [3, 3] }).plano(3.3, 3, 0, ALTO - 0.02, -1.5, '#ffefcb', { rx: PI / 2, mat: 'luz' });
    for (const [x, z, g, w] of [[0, -2.98, 0, 3.3], [-1.65, -1.5, PI / 2, 3], [1.65, -1.5, -PI / 2, 3]]) o.en(x, 0, z, g, () => { o.plano(w, ALTO, 0, ALTO / 2, 0, '#6d3a1c', { seg: [3, 3] }).caja(w, 0.05, 0.05, 0, 1, 0.07, ORO, { mat: 'metal' }).caja(w, 0.12, 0.04, 0, 0.06, 0.02, ORO, { mat: 'metal' }); for (let i = 0; i < 3; i++) o.caja(w / 3 - 0.14, 1.5, 0.03, (i - 1) * w / 3, 1.95, 0.02, g === 0 ? '#c4d4d8' : '#84492a', { mat: g === 0 ? 'metal' : 'laca' }); });
    o.choque(-1.95, -1.5, 0.6, 3.2).choque(1.95, -1.5, 0.6, 3.2).choque(0, -3.2, 4, 0.5).choque(-1.93, 0, 0.5, 0.6).choque(1.93, 0, 0.5, 0.6);
  });
  const hojas = [-1, 1].map((s) => { const h = movil((q) => { q.caja(0.86, ALTO, 0.07, 0, ALTO / 2, 0, '#c79a4a', { mat: 'metal' }); for (let i = 0; i < 5; i++) q.caja(0.05, 2.2 - Math.abs(i - 2) * 0.35, 0.09, -0.3 + i * 0.15, ALTO / 2, 0, i % 2 ? '#7a1326' : '#f2d27c', { mat: 'laca' }); }); h.position.set(s * 1.25, 0, -D - 0.12); grupo.add(h); return h; });
  const luces = letrero(1.1, 0.3, { px: 96, letra: TITULO, peso: 400, fondo: '#160a08', color: '#ffc04a' }).poner(`Piso ${n}`); luces.position.set(0, ALTO + 0.3, -D + 0.37); grupo.add(luces);
  const botonera = []; // los botones del ascensor: se tocan mirando
  const tablero = movil((q) => { q.caja(1.42, 1.3, 0.04, 0, 0, 0, ORO, { mat: 'metal', redondo: 0.03 }).caja(1.32, 1.2, 0.045, 0, 0, 0.003, '#2b1408', { mat: 'laca', redondo: 0.02 }); }); tablero.position.set(0, 1.62, -D - 2.9); grupo.add(tablero); // enfrente de quien entra
  PISOS.forEach((q, i) => {
    const y = -0.47 + i * 0.235, m = letrero(0.2, 0.2, { px: 96, letra: TITULO, peso: 400, fondo: '#5a3410', color: '#f2d27c' }).poner(String(q.n)); m.position.set(-0.51, y, 0.04); tablero.add(m);
    const e = letrero(1.0, 0.17, { px: 80 }).poner(''); e.position.set(0.12, y, 0.04); tablero.add(e); botonera.push({ q, m, e });
  });
  const cabina = { x: 0, z: -D - 1.5, abierta: 1, hojas, botonera, luces, dentro: (p) => Math.abs(p.x) < 1.75 && p.z < -D - 0.15 };
  o.choques.puerta = [-1.7, -D - 0.25, 1.7, -D + 0.02];

  // ---- techo y ambiente ----
  if (T.techo) o.plano(P.ancho, P.largo, 0, H, 0, '#fff', { mat: T.techo, rx: PI / 2, seg: [Math.ceil(W), Math.ceil(D)], rep: [Math.round(P.ancho / T.techoRep), Math.round(P.largo / T.techoRep)] });
  const nombre = PISOS[n - 1].nombre;
  const alto = Math.min(H - 0.75, 4.2);
  if (P.alto) { cartelNeon(grupo, `piso${n}`, nombre, T.neon, 5.8, 1.09, -5.4, Math.min(alto, 3.75), -D + 0.16); cartelNeon(grupo, `suerte${n}`, ['', '¡Suerte!', 'Pase y vea', 'Una más y nos vamos', 'No alimentar al crupier'][n], T.neon, 5, 0.94, -W + 0.16, 3.5, n === 2 || n === 1 ? 0 : D - 3, PI / 2); }
  if (n === 1) {
    for (const x of [-10.6, -3.6, 3.6, 10.6]) for (const z of [-10.9, 10.9]) { if (z > 0 && Math.abs(x) < 4) continue; columna(o, x, z, H); }
    for (const [x, z] of [[-7.2, -6], [7.2, -6], [-7.2, 6.2], [7.2, 6.2]]) arana(o, x, 3.5, z, 0.75);
    barra(o, gente, grupo);
    sillon(o, 13.8, -4, -PI / 2, '#7a1a2b'); sillon(o, 13.8, 4, -PI / 2, '#7a1a2b'); palmera(o, 13.9, 0, 2.7); palmera(o, -13.8, 0, 2.7); palmera(o, 13.7, -10.8, 2.7); palmera(o, -13.7, -10.8, 2.7); palmera(o, 13.7, 10.8, 2.7); palmera(o, -13.7, 10.8, 2.7);
    cuadro(grupo, o, W - 0.03, 2.3, -4, -PI / 2, 'carpincho'); cuadro(grupo, o, W - 0.03, 2.3, 4, -PI / 2, 'gato'); cuadro(grupo, o, 8.8, 2.3, -D + 0.03, 0, 'zorro');
    // la puerta a la calle
    o.en(0, 0, D, PI, () => { o.caja(4.4, 3.3, 0.2, 0, 1.65, -0.02, ORO, { mat: 'metal' }).caja(3.9, 3.05, 0.24, 0, 1.55, 0, '#1a2350', { mat: 'luz' }); for (const s of [-1, 1]) { o.caja(1.86, 3, 0.1, s * 0.96, 1.52, 0.1, '#5e1020', { mat: 'laca' }).caja(1.15, 1.9, 0.12, s * 0.96, 1.8, 0.11, '#39508f', { mat: 'luz' }).caja(0.06, 0.9, 0.09, s * 0.13, 1.35, 0.2, ORO, { mat: 'metal' }); } o.plano(4.2, H - 3.3, 0, (H + 3.3) / 2, 0.005, '#fff', { mat: T.pared, rep: [1.3, 0.5] }); });
    cartelNeon(grupo, 'salida', 'Salida', '#6affb0', 1.8, 0.34, 0, 3.62, D - 0.2, PI, { letra: TEXTO });
    puntos.push({ x: 0, z: D - 0.2, y: 1.6, r: 2.4, id: 'salir', texto: () => 'Salir a la calle', hacer: () => op.ir('calle', 'piso1') });
  } else if (n === 2) {
    // la carpa
    const lados = 20, R = Math.hypot(W, D) + 1, cono = new THREE.ConeGeometry(R, 5.5, lados * 2, 6, true); cono.scale(-1, 1, 1);
    o.geo(cono, 0, H + 2.4, 0, (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + 1) * lados * 2 + 0.001) % 2 ? '#c8392f' : '#f3e3c3'));
    for (const [x, z] of [[-14, -8], [14, -8.8], [-14.2, 11.5], [13, 11.5]]) { o.tubo(0.13, 0.15, 7, x, 3.5, z, (a, y) => (Math.floor((y + 10) * 1.6) % 2 ? '#f3e3c3' : '#c8392f')).bola(0.22, x, 1.9, z, ORO, { mat: 'metal' }).redondo(x, z, 0.25); guirnalda(o, x, 5.1, z, 0, 6.4, 1, 14); }
    for (const [a, b] of [[[-14, -8], [14, -8.8]], [[-14.2, 11.5], [13, 11.5]], [[-14, -8], [-14.2, 11.5]], [[14, -8.8], [13, 11.5]]]) guirnalda(o, a[0], 5.2, a[1], b[0], 5.2, b[1], 26);
    calesita(o, grupo, mover, 0, 1); globitos(o, -17, -12.5); globitos(o, 17, 12.5); globitos(o, 16.8, -12.8); palmera(o, -17.6, 13.6, 2.6, '#c8392f');
  } else if (n === 3) {
    for (let x = -W + 5; x < W; x += 8.5) o.caja(0.09, 0.05, P.largo - 3, x, H - 0.05, 0, Math.round(x) % 2 ? '#ff3d6e' : '#38d6e8', { mat: 'luz' });
    for (const s of [-1, 1]) { const y = 2.9; const pts = []; for (let z = -D; z < D; z += 6) pts.push([z, 0], [z + 2, 0], [z + 2.4, 0.35], [z + 2.8, -0.55], [z + 3.3, 0.9], [z + 3.7, -0.4], [z + 4, 0]); for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (b[0] > D) break; o.caja(0.04, 0.045, l + 0.03, s * (W - 0.05), y + (a[1] + b[1]) / 2, (a[0] + b[0]) / 2, s < 0 ? '#ff3d6e' : '#38d6e8', { mat: 'luz', rx: -Math.atan2(b[1] - a[1], b[0] - a[0]) }); } }
    for (const [x, z] of [[-6.4, -9.6], [6, -7.6], [-6.4, 11.5], [6, 12.5]]) { o.caja(0.7, H, 0.7, x, H / 2, z, '#17142a', { seg: [1, 5, 1] }); for (const s of [-1, 1]) for (const q of [-1, 1]) o.caja(0.05, H, 0.05, x + s * 0.36, H / 2, z + q * 0.36, s * q > 0 ? '#ff3d6e' : '#38d6e8', { mat: 'luz' }); o.choque(x, z, 0.8, 0.8); }
    sillon(o, 20.8, -11, -PI / 2, '#3a2f6e'); sillon(o, 0, 16, PI, '#3a2f6e'); sillon(o, -16, 16, PI, '#8a1f45');
    mover.push(reloj(grupo, 0, 3.2, -D + 3.2));
  } else if (n === 4) {
    for (const [x, z] of [[-8, -17.5], [6, -14.5], [-20, 17.5], [20, 17.8], [24, -9.5], [-24, -9.3], [-7, 8.8], [7, 8.8], [-24, 8.2], [24, 12], [6.8, -5.4], [-6.8, -7]]) palmera(o, x, z, 2.8 + azar() * 1.6, ['#8a3a24', '#c08a4a', '#4a6a5a'][Math.floor(azar() * 3)]);
    for (let i = 0; i < 60; i++) { const x = azar() * P.ancho - W, z = azar() * P.largo - D, l = 0.8 + azar() * 1.8; for (let k = 0; k < 5; k++) o.caja(0.16, l / 5, 0.03, x + Math.sin(k) * 0.07, H - l * (k + 0.5) / 5, z, k % 2 ? '#2f7a44' : '#4a9a55', { ry: k }); }
    for (let i = 0; i < 26; i++) { const lado = i % 2 ? 1 : -1, z = -D + 1 + azar() * (P.largo - 2); o.geo(new THREE.IcosahedronGeometry(0.35 + azar() * 0.35, 0), lado * (W - 0.35), 0.2, z, i % 3 ? '#2f7a44' : '#3f9055'); }
    for (let x = -W; x <= W; x += 5.2) o.caja(0.14, 0.3, P.largo, x, H - 0.15, 0, '#2f5a4a', { seg: [1, 1, 20] });
    for (const [x, z, g] of [[-9.4, -7.6, 1], [-8.8, -8.2, 2.4], [9, 6.8, 4]]) flamenco(o, x, z, g);
  } else {
    cielo(grupo, { arriba: '#0a1038', medio: '#1c2a63', abajo: '#7a4a78', estrellas: 620, luna: [70, 80, -110] });
    s0 = 12; for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + azar() * 0.06, r = 62 + azar() * 50, h = 14 + azar() * 30; o.en(Math.cos(a) * r, -26, Math.sin(a) * r, -a + PI / 2, () => o.caja(9 + azar() * 6, h, 9, 0, h / 2, 0, '#8d97cc', { mat: 'ventanas', uv: [2, Math.round(h / 6)] })); }
    o.lampara(0, 3, 2, '#ffb765', 0.9, 5); fogon(o, grupo, mover, 0, 1.5);
    for (const [x, z] of [[-20, -8], [20, -7], [-20, 9], [20, 9], [-7, 5], [7.5, 5]]) { o.tubo(0.06, 0.08, 3.6, x, 1.8, z, '#2a1c14').redondo(x, z, 0.15); }
    for (const [a, b] of [[[-20, -8], [20, -7]], [[-20, 9], [20, 9]], [[-20, -8], [-20, 9]], [[20, -7], [20, 9]], [[-20, -8], [-7, 5]], [[20, -7], [7.5, 5]], [[-7, 5], [7.5, 5]]]) guirnalda(o, a[0], 3.6, a[1], b[0], 3.6, b[1], 24, ['#ffe2a0']);
    for (const [x, z] of [[-27, -20], [27.6, -10.5], [-27, 20.5], [27, 20.5], [6, 21.5], [-6, 21.5], [3.4, -21.6], [-4.4, -21.6]]) palmera(o, x, z, 2.6 + azar(), '#39406e');
    sillon(o, 0, 5.2, PI, '#39508f'); sillon(o, -3.8, 1.5, PI / 2, '#39508f'); sillon(o, 3.8, 1.5, -PI / 2, '#39508f');
    cartelNeon(grupo, 'piso5', nombre, T.neon, 5.4, 1.01, 0, 4.1, -D + 0.42);
  }
  // gente que pasea por los pasillos
  const paseos = { 1: [[[-3.8, 8.5], [-11.4, 0.3], [-3.6, -9], [4.2, -9], [11.4, 1], [4, 9]], [[11.2, -1.5], [4.4, 0.4], [4, 8.6], [11, 9.4]]], 2: [[[-5.2, -7.6], [-14.6, -0.4], [-5.4, 4.6], [-4.6, 11.5]], [[5.4, -8], [5.2, 2.8], [12.8, 1.6], [12.6, -8]], [[4.8, 12], [-14.4, 12.6], [-14.8, 3]]], 3: [[[-5.6, -5], [-16.8, -5.5], [-16.8, 5.8], [-6, 6.2]], [[5.6, -5.6], [16.4, -7], [16, 11.4], [5.4, 11.4]], [[-4, -9.6], [4.4, -9.6], [4.6, -12.8], [-4.6, -13]]], 4: [[[-6, -9.4], [-18.4, -8.6], [-18, 4.6], [-6.6, 4.4]], [[7, -12.4], [18.8, -13], [18.6, 5], [7, 5]], [[-18.6, 14.8], [-6, 16.6], [-5.8, 7.6]]], 5: [[[-4, -6], [-20.6, -5], [-20.8, 6], [-5.6, 6.4]], [[4, -9.4], [14, -9.4], [21, -2.4], [6.6, 6.6]], [[-6, 13], [-21, 17], [-21, 8.6], [-6, 8.4]], [[6, 13], [19.6, 17], [20, 7.4], [6.2, 7.8]]] }[n];
  const ropas = ['#3f4f7a', '#7a4fb0', '#2f8f7a', '#b8652f', '#8f2436', '#4a6a3a'];
  paseos.forEach((p, i) => { const b = animal({ especie: ESPECIES[1 + (i + n) % (ESPECIES.length - 1)], chaleco: ropas[(i * 2 + n) % 6], pantalon: ropas[(i + n + 3) % 6] }); gente.push(new Paseante(b, p, { vel: 0.7 + i * 0.15 })); grupo.add(b.g); });

  // ---- las mesas (las piezas fijas entran en la misma obra) ----
  for (const [id, x, z, giro] of P.mesas) {
    const def = op.juegos[id], g = new THREE.Group(), [w, d] = TAMANO[id];
    g.position.set(x, 0, z); g.rotation.y = giro; grupo.add(g);
    o.en(x, 0, z, giro, () => { def.quieto(o, { piso: n, tema: T, techo: P.alto }); if (!def.sinSombra) o.sombra(w * 1.3, d * 1.4, 0, 0); });
    mesas.push({ id, x, z, giro, w, d, g, def, juego: juegoDe(id) });
  }
  o.terminar(grupo);
  for (const h of grupo.children) if (h.matrixAutoUpdate === false) h.updateMatrix();
  return {
    id: `piso${n}`, n, grupo, choques: o.choques, alturas: o.alturas, puntos, mesas, gente, cabina, fondo: ['', '#1a0d10', '#3a1a12', '#0c0b17', '#12301f', '#1c2a63'][n], lejos: n === 5 ? 200 : 90,
    aparece: (desde) => (desde === 'calle' ? { x: 0, z: D - 2.2, giro: 0 } : { x: 0, z: -D - 1.5, giro: PI }),
    cuadro(dt, ojo) { for (const f of mover) f(dt); for (const g of gente) g.cuadro(dt, ojo); },
  };
}
function columna(o, x, z, H) { o.tubo(0.27, 0.3, H, x, H / 2, z, '#efe2c6', { lados: 18 }).tubo(0.42, 0.28, 0.35, x, H - 0.4, z, ORO, { mat: 'metal' }).tubo(0.38, 0.42, 0.35, x, 0.18, z, ORO, { mat: 'metal' }).redondo(x, z, 0.42).sombra(1.6, 1.6, x, z); }
function guirnalda(o, x0, y0, z0, x1, y1, z1, n, colores = ['#ffd46a', '#ff7a5a', '#7ae0c8', '#fff0c0']) {
  const l = Math.hypot(x1 - x0, z1 - z0); let ax = x0, ay = y0, az = z0;
  for (let i = 1; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t - Math.sin(t * PI) * l * 0.045; const L = Math.hypot(x - ax, y - ay, z - az); o.caja(0.02, 0.02, L, (x + ax) / 2, (y + ay) / 2, (z + az) / 2, '#1c1512', { ry: Math.atan2(x - ax, z - az), rx: -Math.asin((y - ay) / L) }); if (i < n) o.bola(0.065, x, y - 0.09, z, colores[i % colores.length], { mat: 'luz', lados: 7, filas: 5 }); ax = x; ay = y; az = z; }
}
function globitos(o, x, z) { for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.3 + (i % 3) * 0.14, y = 2.1 + (i % 4) * 0.33, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; o.bola(0.24, X, y, Z, ['#c8392f', '#f2c14e', '#2f7f86', '#e88aa0'][i % 4], { mat: 'laca', escala: [1, 1.2, 1] }).caja(0.01, y - 0.4, 0.01, (X + x) / 2, y / 2 + 0.1, (Z + z) / 2, '#f3e3c3', { rz: (x - X) * 0.4, rx: (Z - z) * 0.4 }); } o.caja(0.5, 0.5, 0.5, x, 0.25, z, '#c8392f', { mat: 'laca', redondo: 0.06 }).choque(x, z, 0.6, 0.6); }
function flamenco(o, x, z, g) { o.en(x, 0, z, g, () => { o.tubo(0.018, 0.018, 0.75, 0.05, 0.38, 0, '#c85a6a').tubo(0.018, 0.018, 0.4, -0.05, 0.55, 0.06, '#c85a6a', { rx: 0.5 }).bola(0.2, 0, 0.88, 0, '#f08a9a', { escala: [0.8, 0.75, 1.25] }); for (let i = 0; i < 7; i++) o.bola(0.045, 0, 0.98 + i * 0.075, 0.2 + Math.sin(i * 0.8) * 0.1, '#f29aa8'); o.bola(0.065, 0, 1.5, 0.16, '#f29aa8').geo(new THREE.ConeGeometry(0.03, 0.14, 8), 0, 1.46, 0.25, '#2a1c1c', { rx: 2.2 }); o.redondo(0, 0, 0.25).sombra(0.8, 0.8, 0, 0); }); }

function cuadro(grupo, o, x, y, z, giro, especie) { // un retrato en la pared
  o.en(x, y, z, giro, () => o.caja(1.5, 1.8, 0.08, 0, 0, 0.05, ORO, { mat: 'metal', redondo: 0.03 }).caja(1.22, 1.52, 0.03, 0, 0, 0.09, '#2a4a44').caja(1.5, 0.05, 0.16, 0, 1.12, 0.12, ORO, { mat: 'metal' }));
  const b = animal({ especie, chaleco: '#1d2026', mono: '#c3202e', gorro: especie === 'zorro' ? '#1d2026' : null }); b.g.scale.set(1.02, 1.02, 0.12); b.g.position.set(x, y - 1.32, z); b.g.rotation.y = giro; b.g.translateZ(0.12);
  // solo del pecho para arriba: el marco tapa el resto
  b.g.children[0].visible = false; b.brazos.forEach((q) => { q.visible = false; });
  b.g.add(movil((q) => q.capsula(0.3, 0.2, 0, 0.88, 0, '#1d2026', { lados: 16 }).caja(0.16, 0.3, 0.1, 0, 0.98, 0.26, '#f3ead6').geo(new THREE.ConeGeometry(0.05, 0.1, 8), -0.05, 1.13, 0.33, '#c3202e', { rz: -PI / 2 }).geo(new THREE.ConeGeometry(0.05, 0.1, 8), 0.05, 1.13, 0.33, '#c3202e', { rz: PI / 2 })));
  grupo.add(b.g);
}
function barra(o, gente, grupo) { // la barra redonda del medio
  const R = 2.5; o.geo(new THREE.CylinderGeometry(R, R, 1.05, 40, 1, true), 0, 0.525, 0, '#5a2a16', { mat: 'laca' }).geo(new THREE.CylinderGeometry(R - 0.5, R - 0.5, 1.05, 40, 1, true), 0, 0.525, 0, '#3a1a0e', { escala: [-1, 1, 1] }).geo(new THREE.RingGeometry(R - 0.55, R + 0.12, 48, 1), 0, 1.08, 0, '#c98a4a', { mat: 'laca', rx: -PI / 2 }).aro(R + 0.12, 0.05, 0, 1.06, 0, ORO, { mat: 'metal', rx: PI / 2, lados: 48 }).aro(R + 0.16, 0.035, 0, 0.22, 0, ORO, { mat: 'metal', rx: PI / 2, lados: 48 });
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; o.en(Math.sin(a) * R, 0, Math.cos(a) * R, a, () => o.caja(0.05, 0.7, 0.03, 0, 0.6, 0.01, ORO, { mat: 'metal' })); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3, x = Math.sin(a) * 3.15, z = Math.cos(a) * 3.15; o.tubo(0.2, 0.2, 0.09, x, 0.76, z, '#a3172b', { mat: 'laca' }).tubo(0.03, 0.03, 0.72, x, 0.36, z, ORO, { mat: 'metal' }).tubo(0.05, 0.21, 0.04, x, 0.03, z, ORO, { mat: 'metal' }); }
  o.tubo(0.75, 0.8, 0.9, 0, 0.45, 0, '#5a2a16', { mat: 'laca', lados: 24 }); const col = ['#2f8f5b', '#c98a2b', '#8f1527', '#e9e2cc', '#3f6fa8', '#d9702b'];
  for (let f = 0; f < 3; f++) { const r = 0.72 - f * 0.2, y = 0.92 + f * 0.42, n = 16 - f * 4; o.tubo(r + 0.05, r + 0.05, 0.05, 0, y, 0, ORO, { mat: 'metal', lados: 28 }); for (let i = 0; i < n; i++) { const a = i / n * TAU; o.torno([[0.045, 0], [0.045, 0.2], [0.016, 0.27], [0.016, 0.34], [0, 0.34]], Math.sin(a) * r, y + 0.02, Math.cos(a) * r, col[(i + f) % 6], { mat: 'laca', lados: 8 }); } }
  o.lampara(0, 2.6, 0, '#ffc27a', 1, 3.4); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; if (i % 2) o.torno([[0.05, 0], [0.01, 0.01], [0.01, 0.09], [0.07, 0.18]], Math.sin(a) * 2.25, 1.09, Math.cos(a) * 2.25, '#dfeefc', { mat: 'metal', lados: 10 }); }
  arana(o, 0, 3.55, 0, 1.25); o.redondo(0, 0, 2.62).sombra(8.4, 8.4, 0, 0);
  const b = animal({ chaleco: '#15463b', mono: '#c3202e' }); gente.push(new Paseante(b, [[0.2, 1.4], [1.35, 0.3], [0.2, -1.4], [-1.35, 0.2]], { vel: 0.5 })); grupo.add(b.g);
}
function calesita(o, grupo, mover, x, z) {
  o.tubo(3.7, 3.8, 0.28, x, 0.14, z, '#c8392f', { mat: 'laca', lados: 32 }).aro(3.75, 0.05, x, 0.28, z, ORO, { mat: 'metal', rx: PI / 2, lados: 40 }).redondo(x, z, 3.85).sombra(10, 10, x, z); o.lampara(x, 2.8, z, '#ffd08a', 1, 4);
  const g = movil((q) => {
    q.tubo(3.5, 3.5, 0.06, 0, 0.32, 0, '#e8c98a', { lados: 32 }).tubo(0.55, 0.65, 3, 0, 1.8, 0, (a, y, c) => (Math.floor((Math.atan2(c, a) / TAU + 1) * 12 + 0.01) % 2 ? '#f3e3c3' : '#2f7f86'), { lados: 24 });
    q.geo(new THREE.ConeGeometry(3.9, 1.3, 32, 1, true), 0, 4.1, 0, (a, y, c) => (Math.floor((Math.atan2(c, a) / TAU + 1) * 16 + 0.01) % 2 ? '#f3e3c3' : '#c8392f')).geo(new THREE.CylinderGeometry(3.9, 3.9, 0.4, 32, 1, true), 0, 3.28, 0, '#f2c14e', { mat: 'laca' }).plano(7.6, 7.6, 0, 3.1, 0, '#a8652f', { rx: PI / 2 }).bola(0.22, 0, 4.85, 0, ORO, { mat: 'metal' });
    for (let i = 0; i < 32; i++) q.bola(0.06, Math.cos(i / 32 * TAU) * 3.92, 3.28, Math.sin(i / 32 * TAU) * 3.92, '#fff0c0', { mat: 'luz', lados: 6, filas: 5 });
    for (let i = 0; i < 6; i++) q.tubo(0.035, 0.035, 2.8, Math.cos(i / 6 * TAU) * 2.7, 1.7, Math.sin(i / 6 * TAU) * 2.7, ORO, { mat: 'metal' });
  });
  const bichos = ['#d9862b', '#2f6fb2', '#c3202e', '#2f8f5b', '#7a4fb0', '#e9c23a'].map((c, i) => { const b = carpinchoAndando(c).g, a = i / 6 * TAU; b.scale.setScalar(1.15); b.position.set(Math.cos(a) * 2.7, 0.7, Math.sin(a) * 2.7); b.rotation.y = -a; g.add(b); return b; });
  g.position.set(x, 0, z); grupo.add(g); let t = 0;
  mover.push((dt) => { t += dt; g.rotation.y = -t * 0.35; bichos.forEach((b, i) => { b.position.y = 0.75 + Math.sin(t * 1.6 + i * 2.1) * 0.22; }); });
}
function reloj(grupo, x, y, z) { // el reloj que nunca marca la hora de irse
  const g = movil((o) => { o.tubo(1.15, 1.15, 0.24, 0, 0, 0, '#17142a', { rx: PI / 2, lados: 40 }).aro(1.15, 0.05, 0, 0, 0.12, '#ff3d6e', { mat: 'luz', lados: 48 }).aro(1.15, 0.05, 0, 0, -0.12, '#38d6e8', { mat: 'luz', lados: 48 }); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) o.caja(0.05, i % 3 ? 0.13 : 0.26, 0.02, Math.sin(i / 12 * TAU) * 0.95, Math.cos(i / 12 * TAU) * 0.95, s * 0.13, '#fff3d9', { mat: 'luz', rz: -i / 12 * TAU }); });
  const aguja = (l, w, c) => { const a = movil((o) => { for (const s of [-1, 1]) o.caja(w, l, 0.02, 0, l / 2 - 0.08, s * 0.145, c, { mat: 'luz' }); }); g.add(a); return a; }, h = aguja(0.6, 0.07, '#fff3d9'), m = aguja(0.85, 0.05, '#38d6e8'), s = aguja(0.9, 0.02, '#ff3d6e');
  g.position.set(x, y, z); grupo.add(g); let t = 0;
  return (dt) => { t += dt; g.rotation.y = Math.sin(t * 0.25) * 0.5; s.rotation.z = -Math.floor(t) * TAU / 60; m.rotation.z = t * 0.12; h.rotation.z = -0.5 + Math.sin(t * 0.4) * 0.04; };
}
function fogon(o, grupo, mover, x, z) {
  o.torno([[0, 0], [1.25, 0], [1.3, 0.42], [1.05, 0.46], [1, 0.3], [0, 0.26]], x, 0, z, '#6a6f94', { lados: 28 }).redondo(x, z, 1.4); for (let i = 0; i < 6; i++) o.capsula(0.09, 0.8, x + Math.cos(i * 1.05) * 0.3, 0.42, z + Math.sin(i * 1.05) * 0.3, '#4a2c18', { rz: 1.2, ry: i * 1.05 });
  const l = [0, 1, 2].map((i) => { const f = movil((q) => { q.geo(new THREE.ConeGeometry(0.36 - i * 0.09, 1.15 - i * 0.28, 9), 0, 0.5 - i * 0.12, 0, ['#ff6a2a', '#ffab3a', '#fff0b0'][i], { mat: 'luz' }); }); f.position.set(x, 0.36, z); grupo.add(f); return f; }); let t = 0;
  mover.push((dt) => { t += dt; l.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 9 + i) * 0.1, 1 + Math.sin(t * 13 + i * 2) * 0.16, 1 + Math.cos(t * 8 + i) * 0.1); f.rotation.y = t * (1 + i); }); });
}

// ---------- la casa ----------
function casa(op) {
  const { noche, plata, historia } = op.partida(), grupo = new THREE.Group(), o = new Obra({ ambiente: '#8f9ce0', fuerza: 0.4 }), puntos = [], W = 3.8, D = 3.2, H = 2.8;
  o.lampara(-2.1, 1.35, -2.6, '#ffbf73', 1.15, 2.6); o.lampara(1.6, 2.4, 0.6, '#ffd9a0', 0.75, 3.2); o.lampara(0.7, 2, -3.6, '#8fb0ff', 0.55, 3);
  o.plano(W * 2, D * 2, 0, 0, 0, '#b5794a', { mat: 'madera', rx: -PI / 2, seg: [10, 8], rep: [3, 5] }).plano(W * 2, D * 2, 0, H, 0, '#d8ccb8', { rx: PI / 2, seg: [8, 6] });
  const muro = (w, z, g) => o.en(0, 0, 0, g, () => o.plano(w, H, 0, H / 2, -z, '#5f8076', { seg: [10, 5] }).caja(w, 0.12, 0.04, 0, 0.06, -z + 0.02, '#f0e6d2').caja(w, 0.05, 0.05, 0, H - 0.03, -z + 0.02, '#f0e6d2'));
  muro(W * 2, D, 0); muro(W * 2, D, PI); muro(D * 2, W, PI / 2); muro(D * 2, W, -PI / 2);
  o.choque(0, -D - 0.2, W * 2 + 1, 0.4).choque(0, D + 0.2, W * 2 + 1, 0.4).choque(-W - 0.2, 0, 0.4, D * 2 + 1).choque(W + 0.2, 0, 0.4, D * 2 + 1);
  // ventana a la ciudad
  textura('vista', 512, 384, (g) => { const q = g.createLinearGradient(0, 0, 0, 384); q.addColorStop(0, '#0d1440'); q.addColorStop(1, '#6a4a80'); g.fillStyle = q; g.fillRect(0, 0, 512, 384); g.fillStyle = '#fff0cf'; g.beginPath(); g.arc(390, 80, 30, 0, 7); g.fill(); s0 = 9; for (let i = 0; i < 50; i++) g.fillRect(azar() * 512, azar() * 180, 2, 2); for (let i = 0; i < 9; i++) { const x = i * 60 - 10, h = 90 + azar() * 170; g.fillStyle = ['#161a34', '#1e2342', '#12152b'][i % 3]; g.fillRect(x, 384 - h, 66, h); g.fillStyle = '#ffcf83'; for (let y = 384 - h + 12; y < 380; y += 20) for (let k = 0; k < 4; k++) if (azar() < 0.4) g.fillRect(x + 9 + k * 14, y, 7, 10); } });
  o.plano(1.9, 1.4, 0.9, 1.65, -D + 0.03, '#fff', { mat: 'vista' }); for (const [w, h, x, y] of [[2.1, 0.1, 0.9, 2.4], [2.2, 0.12, 0.9, 0.9], [0.1, 1.5, -0.1, 1.65], [0.1, 1.5, 1.9, 1.65], [0.05, 1.4, 0.9, 1.65], [1.9, 0.05, 0.9, 1.65]]) o.caja(w, h, 0.1, x, y, -D + 0.06, '#f0e6d2');
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) o.capsula(0.07, 1.7, 0.9 + s * (1.12 + i * 0.1), 1.6, -D + 0.14, i % 2 ? '#a83a34' : '#8f2c2a'); o.tubo(0.02, 0.02, 3, 0.9, 2.52, -D + 0.14, ORO, { mat: 'metal', rz: PI / 2 });
  // cama
  o.en(-2.35, 0, -1.1, 0, () => { o.caja(1.9, 0.28, 2.3, 0, 0.24, 0, MADERA, { mat: 'laca', redondo: 0.04 }).caja(1.9, 0.95, 0.12, 0, 0.6, -1.15, MADERA, { mat: 'laca', redondo: 0.05 }).caja(1.75, 0.24, 2.15, 0, 0.47, 0.02, '#f3ead6', { redondo: 0.09 }).caja(1.82, 0.16, 1.45, 0, 0.56, 0.42, '#b8322c', { redondo: 0.07 }).caja(1.84, 0.17, 0.14, 0, 0.565, 0.05, '#f2c14e', { redondo: 0.05 }).caja(1.84, 0.17, 0.14, 0, 0.565, 0.75, '#f2c14e', { redondo: 0.05 }); for (const s of [-1, 1]) o.caja(0.68, 0.17, 0.42, s * 0.42, 0.66, -0.78, '#fffaf0', { redondo: 0.08, lados: 3 }); o.choque(0, 0, 1.9, 2.3).sombra(2.7, 3, 0, 0); });
  o.caja(0.5, 0.5, 0.45, -3.55 + 0.05, 0.25, -2.75, MADERA, { mat: 'laca' }); o.torno([[0.09, 0], [0.1, 0.03], [0.025, 0.08], [0.025, 0.3]], -3.5, 0.5, -2.75, ORO, { mat: 'metal' }).geo(new THREE.CylinderGeometry(0.1, 0.17, 0.22, 16, 1, true), -3.5, 0.9, -2.75, '#ffd58e', { mat: 'luz' }).plano(1.3, 1.3, -3.5, 0.9, -2.7, '#6a4418', { mat: 'halo' });
  // mesa con la plata de todos
  o.en(2.5, 0, 0.4, 0, () => { o.caja(1.5, 0.07, 0.95, 0, 0.76, 0, '#8a5228', { mat: 'laca', redondo: 0.03 }); for (const x of [-0.65, 0.65]) for (const z of [-0.38, 0.38]) o.tubo(0.035, 0.03, 0.74, x, 0.37, z, MADERA, { mat: 'laca' }); o.choque(0, 0, 1.5, 0.95).sombra(2.2, 1.6, 0, 0); const n = Math.min(60, Math.max(1, Math.round(Math.log2(plata / 60) * 4))); for (let i = 0; i < n; i++) { const c = i % 10, f = Math.floor(i / 10); o.caja(0.24, 0.05, 0.11, -0.5 + (c % 5) * 0.25, 0.82 + f * 0.052, -0.22 + Math.floor(c / 5) * 0.16, i % 7 === 3 ? '#c9a35a' : '#6fa06a', { ry: Math.sin(i * 5) * 0.12 }).caja(0.05, 0.053, 0.113, -0.5 + (c % 5) * 0.25, 0.82 + f * 0.052, -0.22 + Math.floor(c / 5) * 0.16, '#f3ead6', { ry: Math.sin(i * 5) * 0.12 }); }
    o.torno([[0.05, 0], [0.075, 0.06], [0.07, 0.12], [0.05, 0.14]], 0.45, 0.8, 0.25, '#7a4a26', { mat: 'laca' }).tubo(0.007, 0.007, 0.2, 0.48, 1, 0.25, '#e8e8e8', { mat: 'metal', rz: -0.3 }); });
  sillon(o, 3.25, -1.9, -PI / 2, '#3f5f8a');
  // puerta
  o.en(1.2, 0, D, PI, () => o.caja(1.15, 2.2, 0.1, 0, 1.1, 0.02, '#f0e6d2').caja(0.95, 2.1, 0.1, 0, 1.05, 0.05, '#7a4322', { mat: 'laca' }).bola(0.045, 0.36, 1.02, 0.14, ORO, { mat: 'metal' }));
  o.plano(2.6, 1.8, 0.4, 0.012, 1, '#8f2c2a', { rx: -PI / 2, seg: [4, 3] }).plano(2.3, 1.5, 0.4, 0.016, 1, '#e3c27a', { rx: -PI / 2 }).plano(2.16, 1.36, 0.4, 0.02, 1, '#a83a34', { rx: -PI / 2, seg: [3, 2] });
  // almanaque con las noches superadas
  const [c, g] = lienzo(512, 640); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 512, 640); g.fillStyle = '#c3202e'; g.fillRect(0, 0, 512, 120); g.fillStyle = '#fff6df'; g.font = `62px ${TITULO}`; g.textAlign = 'center'; g.fillText('Noches', 256, 82);
  for (let i = 0; i < 30; i++) { const x = 58 + (i % 6) * 79, y = 190 + Math.floor(i / 6) * 92; g.fillStyle = '#2b2320'; g.font = `600 36px ${TEXTO}`; g.fillText(String(i + 1), x, y); if (i < noche) { g.strokeStyle = '#c3202e'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - 24, y - 36); g.lineTo(x + 24, y + 10); g.moveTo(x + 24, y - 36); g.lineTo(x - 24, y + 10); g.stroke(); } }
  const mt = new THREE.MeshBasicMaterial({ map: aTextura(c) }); mt.userData.propio = true; const alm = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.9), mt); alm.position.set(-0.95, 1.65, -D + 0.02); grupo.add(alm);
  // lo que se fue comprando con las ganancias
  if (noche >= 2) palmera(o, 3.35, -2.75, 1.6, '#c08a4a');
  if (noche >= 3) { o.caja(1.5, 0.45, 0.4, -0.9 - 2, 0.22, 2.9, MADERA, { mat: 'laca' }).caja(1.25, 0.75, 0.09, -2.9, 0.88, 2.95, '#15161a', { mat: 'laca', redondo: 0.03 }).caja(1.15, 0.65, 0.02, -2.9, 0.88, 2.9, '#5a86c8', { mat: 'luz' }).choque(-2.9, 2.95, 1.5, 0.5); o.lampara(-2.9, 0.9, 2.4, '#7aa0ff', 0.5, 1.6); }
  if (noche >= 4) { o.torno([[0.16, 0], [0.16, 0.04], [0.04, 0.1], [0.04, 0.2], [0.17, 0.32], [0.2, 0.55], [0.17, 0.55]], -3.45, 0, 1.2, ORO, { mat: 'metal' }); }
  if (noche >= 6) { arana(o, 0.4, 2.3, 0.3, 0.32); }
  if (noche >= 5) { o.en(-W + 0.03, 1.75, 1.1, PI / 2, () => o.caja(1.2, 0.85, 0.05, 0, 0, 0.02, ORO, { mat: 'metal' }).caja(1.05, 0.7, 0.02, 0, 0, 0.05, '#8fc0e0').caja(1.05, 0.25, 0.02, 0, -0.22, 0.055, '#5a9a4a').caja(0.34, 0.18, 0.02, 0, -0.05, 0.065, '#fffaf0').caja(0.12, 0.12, 0.02, 0.2, 0.03, 0.07, '#2b2320').caja(0.03, 0.12, 0.02, -0.12, -0.18, 0.065, '#fffaf0').caja(0.03, 0.12, 0.02, 0.1, -0.18, 0.065, '#fffaf0')); }
  if (noche >= 8) { o.tubo(0.3, 0.3, 0.08, 2.95, 0.84, 0.68, '#c3202e', { mat: 'laca', rx: 1.2, lados: 24 }); }
  o.terminar(grupo); fijo(grupo.children.at(-1));
  puntos.push({ x: -1.6, z: -0.6, y: 0.7, r: 2.7, id: 'cama', texto: () => 'Dormir', hacer: op.dormir, siempre: true });
  puntos.push({ x: 1.2, z: D - 0.1, y: 1.2, r: 1.5, id: 'puertaCasa', mirando: true, texto: () => 'Ya es tarde. A la cama.', hacer: () => {} });
  puntos.push({ x: 2.5, z: 0.4, y: 0.9, r: 1.6, id: 'plata', texto: op.textoPlata, hacer: () => {} });
  return { id: 'casa', grupo, choques: o.choques, alturas: o.alturas, puntos, mesas: [], gente: [], fondo: '#1c2036', lejos: 40, aparece: () => ({ x: 1.2, z: D - 0.9, giro: 0.5 }), cuadro() {} };
}

export function crearLugar(id, op) { return id === 'calle' ? calle(op) : id === 'casa' ? casa(op) : piso(Number(id.slice(4)), op); }
