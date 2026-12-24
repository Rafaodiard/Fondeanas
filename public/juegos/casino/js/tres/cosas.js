// Lo que se usa sobre las mesas: cartas, fichas y dados de verdad, en 3D.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { movil } from './obra.js';
import { lienzo, aTextura, letrero, TITULO, TEXTO } from './texturas.js';
import { palo, letra, valor } from '../reglas/cartas.js';
import { colorFicha, corto, PALOS } from '../dibujos.js';

const PI = Math.PI;
// ---------- cartas ----------
const CW = 128, CH = 182, COL = 11, FIL = 5;
let mazo = null; const caras = new Map();
export const CARTA = [0.17, 0.242];
function pintarMazo() {
  const [c, g] = lienzo(CW * COL, CH * FIL), t = aTextura(c), P = PALOS.map((d) => new Path2D(/d="([^"]+)"/.exec(d)[1]));
  const trazo = (p, x, y, w, giro = 0) => { g.save(); g.translate(x, y); g.rotate(giro); g.scale(w / 32, w / 32); g.translate(-16, -16); g.fill(P[p]); g.restore(); };
  for (let i = 0; i < 53; i++) {
    const x = (i % COL) * CW, y = Math.floor(i / COL) * CH;
    g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip(); g.translate(x, y);
    if (i === 52) {
      g.fillStyle = '#fffaf0'; g.fillRect(0, 0, CW, CH); g.fillStyle = '#8c1a2b'; g.fillRect(8, 8, CW - 16, CH - 16); g.strokeStyle = '#d9a94a'; g.lineWidth = 2; g.save(); g.beginPath(); g.rect(8, 8, CW - 16, CH - 16); g.clip(); for (let k = -CH; k < CW + CH; k += 14) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + CH, CH); g.moveTo(k + CH, 0); g.lineTo(k, CH); g.stroke(); } g.restore();
      g.fillStyle = '#8c1a2b'; g.beginPath(); g.arc(CW / 2, CH / 2, 30, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#f2d27c'; g.font = `38px ${TITULO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', CW / 2, CH / 2 + 3);
    } else {
      const p = palo(i), l = letra(i); g.fillStyle = '#fffcf4'; g.fillRect(0, 0, CW, CH); g.fillStyle = p % 2 ? '#c01d2c' : '#1a211f'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const a of [0, 1]) { g.save(); if (a) { g.translate(CW, CH); g.rotate(PI); } g.font = `700 ${l === '10' ? 38 : 44}px ${TEXTO}`; g.fillText(l, 25, 30); trazo(p, 25, 62, 24); g.restore(); }
      if (valor(i) > 10) { g.font = `88px ${TITULO}`; g.fillText(l, CW / 2 + 4, CH / 2 + 8); } else trazo(p, CW / 2 + 4, CH / 2 + 6, 70);
    }
    g.restore();
  }
  mazo = new THREE.MeshBasicMaterial({ map: t }); return mazo;
}
function cara(i) {
  if (caras.has(i)) return caras.get(i);
  const r = 0.014, [w, h] = CARTA, f = new THREE.Shape(); f.moveTo(-w / 2 + r, -h / 2); f.lineTo(w / 2 - r, -h / 2); f.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); f.lineTo(w / 2, h / 2 - r); f.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); f.lineTo(-w / 2 + r, h / 2); f.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); f.lineTo(-w / 2, -h / 2 + r); f.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new THREE.ShapeGeometry(f, 3), p = g.attributes.position, u = g.attributes.uv, x = i % COL, y = Math.floor(i / COL);
  for (let k = 0; k < p.count; k++) u.setXY(k, (x + p.getX(k) / w + 0.5) / COL, 1 - (y + 0.5 - p.getY(k) / h) / FIL);
  g.userData.comun = true; caras.set(i, g); return g;
}
/** Una carta: acostada boca arriba con rotation.x = -PI/2; boca abajo, +PI/2. poner(c) cambia la cara (null: dorso de los dos lados). */
export function carta3d(c = null, escala = 1) {
  const m = mazo || pintarMazo(), g = new THREE.Group(), frente = new THREE.Mesh(cara(c ?? 52), m), dorso = new THREE.Mesh(cara(52), m);
  frente.position.z = 0.0012; dorso.position.z = -0.0012; dorso.rotation.y = PI; g.add(frente, dorso); g.scale.setScalar(escala);
  g.poner = (n) => { g.c = n; frente.geometry = cara(n ?? 52); return g; }; g.c = c; g.frente = frente;
  return g;
}

// ---------- fichas ----------
const discos = new Map(), etiquetas = new Map();
function disco(color) {
  if (discos.has(color)) return discos.get(color);
  const g = movil((o) => { o.tubo(0.05, 0.05, 0.015, 0, 0, 0, color, { mat: 'laca', lados: 22 }).tubo(0.036, 0.036, 0.0158, 0, 0, 0, '#fff3d9', { lados: 18 }).tubo(0.033, 0.033, 0.0166, 0, 0, 0, color, { mat: 'laca', lados: 18 }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; o.caja(0.016, 0.0156, 0.02, Math.sin(a) * 0.0425, 0, Math.cos(a) * 0.0425, '#fff3d9', { ry: a }); } });
  g.traverse((m) => { if (m.geometry) m.geometry.userData.comun = true; }); discos.set(color, g); return g;
}
export function etiquetaFicha(n, w = 0.066) {
  const t = corto(n), k = `${t}`; let m = etiquetas.get(k);
  if (!m) { const l = letrero(0.066, 0.066, { px: 64, borde: '#0008' }).poner(t); l.material.userData.propio = false; l.geometry.userData.comun = true; m = l; etiquetas.set(k, m); if (etiquetas.size > 400) etiquetas.clear(); }
  const c = new THREE.Mesh(m.geometry, m.material); c.scale.setScalar(w / 0.066); c.rotation.x = -PI / 2; return c;
}
export function ficha3d(n, conNumero = true) { const g = disco(colorFicha(n)).clone(); if (conNumero) { const e = etiquetaFicha(n); e.position.y = 0.0095; g.add(e); } return g; }
/** Una pila de fichas que suma `monto` (a lo sumo 10), con el total arriba. */
export function pila(monto, escala = 1) {
  const g = new THREE.Group(); let queda = monto; const l = [];
  for (const v of [50000, 10000, 5000, 1000, 500, 100, 50, 10, 1]) while (queda >= v && l.length < 10) { l.push(v); queda -= v; }
  l.forEach((v, i) => { const d = disco(colorFicha(v)).clone(); d.position.set(Math.sin(i * 2.3) * 0.0025, 0.008 + i * 0.0158, Math.cos(i * 1.7) * 0.0025); d.rotation.y = i * 0.7; g.add(d); });
  const e = etiquetaFicha(monto, 0.085); e.position.y = 0.0185 + (l.length - 1) * 0.0158 + 0.004; g.add(e); g.scale.setScalar(escala); g.alto = l.length * 0.0158; return g;
}

// ---------- dados ----------
const GIRO = { 1: [0, 0, 0], 6: [PI, 0, 0], 2: [0, 0, PI / 2], 5: [0, 0, -PI / 2], 3: [-PI / 2, 0, 0], 4: [PI / 2, 0, 0] }; // qué giro deja ese número arriba
const CARA = [2, 5, 1, 6, 3, 4];
/** Un dado de lado `t`. pintar(g, cara 1…6, tam) dibuja cada cara; sin eso, puntitos. */
export function dado3d(t = 0.12, { fondo = '#c3202e', tinta = '#fff6df', pintar = null } = {}) {
  const [c, g] = lienzo(6 * 96, 96);
  for (let i = 0; i < 6; i++) { g.save(); g.translate(i * 96, 0); g.fillStyle = fondo; g.fillRect(0, 0, 96, 96); g.fillStyle = tinta; if (pintar) pintar(g, i + 1, 96); else ({ 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] })[i + 1].forEach(([x, y]) => { g.beginPath(); g.arc(24 + x * 24, 24 + y * 24, 9.5, 0, 7); g.fill(); }); g.restore(); }
  const G = new RoundedBoxGeometry(t, t, t, 3, t * 0.14), u = G.attributes.uv, n = u.count / 6, luz = new Float32Array(u.count * 3), nn = G.attributes.normal;
  for (let i = 0; i < u.count; i++) { const f = CARA[Math.floor(i / n)] - 1; u.setXY(i, (f + 0.02 + u.getX(i) * 0.96) / 6, u.getY(i)); const k = 0.72 + 0.28 * Math.abs(nn.getY(i)) + 0.08 * nn.getX(i); luz.set([k, k, k], i * 3); }
  G.setAttribute('color', new THREE.BufferAttribute(luz, 3));
  const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: aTextura(c), vertexColors: true })); m.material.userData.propio = true; m.t = t;
  return m;
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const cuaternionDado = (n, yaw = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)).multiply(_q.setFromEuler(_e.set(...GIRO[n])).clone());
