// Lo que se mueve en cada pista sin que nadie lo maneje: los obstáculos (moviles.js decide dónde están), el público que salta,
// los pájaros, los globos y los barriletes. Todo en mallas repetidas: unas pocas llamadas de dibujo.
import * as THREE from 'three';
import { material, unir } from './modelos.js';
import { lugarMovil } from './moviles.js';
import { BANDERAS as F } from './pista.js';
import * as TX from './texturas.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), e = new THREE.Euler(), CERO = new THREE.Matrix4().makeScale(0, 0, 0), Y = new THREE.Vector3(0, 1, 0), O = {};
const col = new THREE.Color();

/** Pieza con color por vértice compatible con material(). pintar(x, y, z) → color css, o '*' para el color de cada copia. */
function pieza(g, pintar, luz = 0) {
  const s = g.index ? g.toNonIndexed() : g, a = s.attributes.position, n = a.count, c = new Uint8Array(n * 3), m = new Uint8Array(n * 3), no = new Int8Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const x = (a.getX(i) + a.getX(i + 1) + a.getX(i + 2)) / 3, y = (a.getY(i) + a.getY(i + 1) + a.getY(i + 2)) / 3, z = (a.getZ(i) + a.getZ(i + 1) + a.getZ(i + 2)) / 3; const pinta = typeof pintar === 'string' ? pintar : pintar(x, y, z); col.set(pinta === '*' ? '#ffffff' : pinta);
    for (let k = 0; k < 3; k++) { c[(i + k) * 3] = col.r * 255; c[(i + k) * 3 + 1] = col.g * 255; c[(i + k) * 3 + 2] = col.b * 255; m[(i + k) * 3] = pinta === '*' ? 255 : 0; m[(i + k) * 3 + 2] = luz ? 0 : 200; }
  }
  for (let i = 0; i < n * 3; i++) no[i] = s.attributes.normal.array[i] * 127;
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(a.array), 3)); o.setAttribute('normal', new THREE.BufferAttribute(no, 3, true)); o.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); o.setAttribute('mat', new THREE.BufferAttribute(m, 3, true));
  const ix = new Uint16Array(n); for (let i = 0; i < n; i++) ix[i] = i; o.setIndex(new THREE.BufferAttribute(ix, 1)); return o;
}
const mover = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const juntar = (...l) => { const g = unir(l.map(([g, m]) => ({ g, m }))); l.forEach(([q]) => q.dispose()); g.computeBoundingBox(); return g; };
const GAJOS = ['#ff4b55', '#ffffff', '#2fa8ff', '#ffffff', '#ffd23f', '#ffffff'];
const FORMAS = {
  pelota: () => pieza(new THREE.SphereGeometry(1.7, 24, 12), (x, y, z) => (Math.abs(y) > 1.5 ? '#ffffff' : GAJOS[Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 1) * 6) % 6])),
  roca: () => { const g = new THREE.IcosahedronGeometry(1.6, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), f = 0.92 + 0.13 * Math.sin(x * 5.1 + y * 3.3) * Math.cos(z * 4.7); a.setXYZ(i, x * f, y * f, z * f); } g.computeVertexNormals(); return pieza(g, (x, y, z) => (Math.sin(y * 5 + x) > 0.35 ? '#e08a50' : Math.sin(z * 4 - y * 3) > 0.5 ? '#a8475a' : '#b5533c')); },
  nieve: () => { const g = new THREE.IcosahedronGeometry(1.6, 1); return pieza(g, (x, y, z) => (Math.sin(x * 7 + z * 5) > 0.3 ? '#dcecfb' : '#ffffff')); },
  auto: () => juntar([pieza(new THREE.CylinderGeometry(1.35, 1.35, 0.42, 20), '#23233a'), mover(0, 0.36, 0)], [pieza(new THREE.SphereGeometry(1.12, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), '*'), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.5, 0), new THREE.Quaternion(), new THREE.Vector3(1, 0.62, 1.05))], [pieza(new THREE.BoxGeometry(1, 0.7, 0.24), '#ffd23f'), mover(0, 1.15, -0.5)], [pieza(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), '#c9ccd8'), mover(0, 1.9, -0.85)], ...[-0.45, 0.45].map((x) => [pieza(new THREE.SphereGeometry(0.17, 8, 6), '#fff6c8', 1), mover(x, 0.72, 0.98)])),
  gente: (simple) => juntar([pieza(new THREE.CylinderGeometry(0.2, 0.32, 0.85, simple ? 5 : 7, 1, true), '*'), mover(0, 0.55, 0)], [pieza(simple ? new THREE.IcosahedronGeometry(0.27, 0) : new THREE.SphereGeometry(0.25, 8, 6), (x, y) => (y > 0.08 ? '#4a2f22' : '#f0b98a')), mover(0, 1.22, 0)], ...[-1, 1].map((l) => [pieza(new THREE.BoxGeometry(0.11, 0.62, 0.11), '#f0b98a'), new THREE.Matrix4().compose(new THREE.Vector3(0.34 * l, 1.2, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.45 * l), new THREE.Vector3(1, 1, 1))])),
  // alas en V: con la escala vertical de 1 a -1 suben y bajan
  pajaro: (claro, oscuro) => { const g = new THREE.BufferGeometry(), v = [], t = (...q) => v.push(...q); for (const l of [-1, 1]) { t(0, 0, 0.35, 0, 0, -0.25, 0.9 * l, 0.42, 0.05); t(0.9 * l, 0.42, 0.22, 0.9 * l, 0.42, -0.12, 1.7 * l, 0.5, -0.2); t(0, 0, 0.35, 0.9 * l, 0.42, 0.05, 0.9 * l, 0.42, 0.22); } t(0, 0.03, 0.75, 0.12, 0, 0, -0.12, 0, 0); t(0.12, 0, 0, 0, 0, -0.7, -0.12, 0, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return pieza(g, (x) => (Math.abs(x) > 1 ? oscuro : claro)); },
  globo: () => { const g = new THREE.SphereGeometry(5, 16, 12), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), f = y < 0 ? 1 - 0.55 * (y / 5) ** 2 : 1; a.setXYZ(i, a.getX(i) * f, y * (y < 0 ? 1.35 : 1), a.getZ(i) * f); } g.computeVertexNormals(); return juntar([pieza(g, (x, y, z) => ['#ff4b55', '#ffd23f', '#2f9e94', '#fff6e2'][Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 1) * 8) % 4]), mover(0, 8, 0)], [pieza(new THREE.BoxGeometry(1.7, 1.3, 1.7), '#8a5a36'), mover(0, -1.6, 0)], ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [pieza(new THREE.BoxGeometry(0.09, 3, 0.09), '#5a3a22'), mover(x * 0.8, 0.4, z * 0.8)])); },
};
const CHAPAS = ['#ff4fa0', '#2fa8ff', '#ffc72e', '#35c86b', '#ff5a3c', '#a45bff'];
const REMERAS = ['#ff4b55', '#2fa8ff', '#ffd23f', '#35c86b', '#a45bff', '#ff8a3c', '#ffffff', '#5fe0d0'];

/** El color de cada copia tiñe solo las partes marcadas con '*' (la remera, la chapa del autito), no la malla entera. */
function porCopia(m) {
  const antes = m.onBeforeCompile;
  m.onBeforeCompile = (s) => { antes(s); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\nif (mat.x > .5) vColor = instanceColor;\n#endif'); };
  m.customProgramCacheKey = () => 'por copia';
  return m;
}

export class Vida {
  constructor(escena, mundo, calidad) {
    Object.assign(this, { escena, mundo, calidad, pista: mundo.pista, tema: mundo.tema, grupos: [], quitar: [], t: 0 });
    const simple = calidad.simple, mv = this.pista.moviles, porTipo = new Map();
    this.mat = porCopia(material({ simple: true })); this.mat.userData.luz.value = this.tema.noche ? 1.2 : 0.5; this.matDoble = material({ simple: true, side: THREE.DoubleSide }); this.quitar.push(this.mat, this.matDoble);
    for (const m of mv) { if (!porTipo.has(m.tipo)) porTipo.set(m.tipo, []); porTipo.get(m.tipo).push(m); }
    for (const [tipo, l] of porTipo) { const de = { llama: 'llama1', pingui: 'pingui' }[tipo]; this.grupos.push({ tipo, l, o: this.malla(de ? mundo.dec[de] : this.propia(FORMAS[tipo]()), l.length) }); const { o } = this.grupos.at(-1); if (tipo === 'auto') l.forEach((x, i) => o.setColorAt(i, col.set(CHAPAS[i % CHAPAS.length]))); }
    if (mv.length) { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.MeshBasicMaterial({ map: TX.punto(), color: 0, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); this.quitar.push(g, m); this.sombra = this.malla(g, mv.length, m); this.sombra.renderOrder = 2; }
    this.publico(simple ? 0.5 : 1); this.aire(simple ? 0.6 : 1);
  }
  propia(g) { this.quitar.push(g); return g; }
  malla(g, n, m = this.mat) { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) o.setMatrixAt(i, CERO); this.escena.add(o); this.quitar.push(o); return o; }

  /** Gente saltando atrás de las paredes: en la largada y donde se aterriza. Una malla por lugar, así la que no se ve no se dibuja. */
  publico(cuanto) {
    const e = this.pista.eje, zonas = [[this.pista.sLargada - 38, this.pista.sLargada + 34, 1.25]], geo = this.propia(FORMAS.gente(this.calidad.simple)); this.gente = [];
    for (const r of this.pista.rampas) if (r.planeo) zonas.push([r.s - 34, r.s - 4, 1.7]);
    for (const [a, b, sep] of zonas) {
      const l = [];
      for (const lado of [-1, 1]) for (let s = a; s < b; s += sep / cuanto) {
        const i = e.corte(s); if (e.f[i] & (F.HUECO | F.PUENTE)) continue;
        const q = e.punto(s + Math.random() * 0.6, lado * (e.w[i] + (lado < 0 ? e.mi[i] : e.md[i]) + 1.5 + Math.random() * 1.3));
        if (this.pista.corredores.some((c) => c.id && !c.ubicar(q.x, q.z, null, O).fuera && Math.abs(O.d) < O.w + 1.5)) continue; // no en la boca de un atajo
        const y = this.mundo.altura(q.x, q.z); if (Math.abs(y - q.y) > 2.2) continue;
        l.push({ x: q.x, y, z: q.z, ang: Math.atan2(q.tz * lado, -q.tx * lado), f: Math.random() * 9, v: 5 + Math.random() * 4, h: 0.86 + Math.random() * 0.3 });
      }
      if (!l.length) continue;
      const g = { l, o: this.malla(geo, l.length) }; this.gente.push(g); l.forEach((p, i) => { g.o.setColorAt(i, col.set(REMERAS[i % REMERAS.length])); this.saltar(g.o, p, i, 0); }); g.o.computeBoundingSphere(); g.o.frustumCulled = true;
      g.x = l.reduce((v, p) => v + p.x, 0) / l.length; g.z = l.reduce((v, p) => v + p.z, 0) / l.length;
    }
  }
  saltar(o, p, i, salto) { o.setMatrixAt(i, M.compose(P.set(p.x, p.y + salto, p.z), Q.setFromAxisAngle(Y, p.ang), E.setScalar(p.h * 1.25))); }

  /** Pájaros, globos y barriletes según la pista. */
  aire(cuanto) {
    const id = this.pista.id, r = Math.random, n = (v) => Math.max(1, Math.round(v * cuanto)); this.pajaros = null; this.altos = null;
    if (id === 'costanera' || id === 'quebrada') { const mar = id === 'costanera', centros = mar ? [[-60, -170], [-30, 150], [150, -30], [60, 60], [-120, -20]] : [[20, -110], [-100, 20], [110, 0], [0, 60]]; const l = Array.from({ length: n(mar ? 20 : 8) }, (_, i) => { const c = centros[i % centros.length]; return { x: c[0] + r() * 20, z: c[1] + r() * 20, R: 14 + r() * 22, y: (mar ? 17 : 44) + r() * 12, v: (0.28 + r() * 0.2) * (i % 2 ? 1 : -1), f: r() * 9, esc: mar ? 0.8 : 1.9 }; }); this.pajaros = { l, mar, o: this.malla(this.propia(mar ? FORMAS.pajaro('#ffffff', '#4a5568') : FORMAS.pajaro('#2a2a33', '#e8e2d8')), l.length, this.matDoble) }; }
    if (id === 'quebrada') { const l = [[-40, 30, 58], [60, 70, 44], [170, -20, 62], [-160, -40, 78], [0, -190, 74], [100, 170, 52]].slice(0, n(6)).map(([x, z, y]) => ({ x, z, y, f: r() * 9 })); this.altos = { l, o: this.malla(this.propia(FORMAS.globo()), l.length) }; }
  }

  /** ms: hora del servidor. */
  mover(dt, ms, cam) {
    const t = this.t += dt, eje = this.pista.eje, cp = cam.position; let k = 0;
    for (const g of this.grupos) {
      g.l.forEach((m, i) => {
        lugarMovil(m, eje, ms, O); if (!O.ve) { g.o.setMatrixAt(i, CERO); this.sombra.setMatrixAt(k++, CERO); return; }
        const suelto = m.tipo === 'pelota' || m.tipo === 'roca' || m.tipo === 'nieve'; P.set(O.x, O.y + (suelto ? m.r : 0), O.z);
        if (suelto) { Q.setFromAxisAngle(E.set(O.tx, 0, O.tz), O.giro); } else if (m.tipo === 'pingui') { e.set(1.25, O.ang, Math.sin(t * 6 + i) * 0.1, 'YXZ'); Q.setFromEuler(e); P.y += 0.45; } else if (m.tipo === 'llama') { const b = Math.abs(Math.sin(t * 7 + i)); P.y += b * 0.22; e.set((b - 0.5) * 0.12, O.ang, 0, 'YXZ'); Q.setFromEuler(e); } else { e.set(0, O.ang + Math.sin(t * 3 + i) * 0.25, 0, 'YXZ'); Q.setFromEuler(e); }
        g.o.setMatrixAt(i, M.compose(P, Q, E.setScalar(m.tipo === 'llama' || m.tipo === 'pingui' ? 1.15 : 1)));
        const s = m.r * 3 * Math.max(0.4, 1 - O.pisa * 0.12); this.sombra.setMatrixAt(k++, M.compose(P.set(O.x, O.y - O.pisa + 0.06, O.z), Q.identity(), E.set(s, 1, s)));
      }); g.o.instanceMatrix.needsUpdate = true;
    }
    if (this.sombra) this.sombra.instanceMatrix.needsUpdate = true;
    for (const g of this.gente) if ((g.x - cp.x) ** 2 + (g.z - cp.z) ** 2 < 8100) { g.l.forEach((p, i) => this.saltar(g.o, p, i, Math.max(0, Math.sin(t * p.v + p.f)) * 0.42)); g.o.instanceMatrix.needsUpdate = true; }
    if (this.pajaros) { const { l, o, mar } = this.pajaros; l.forEach((p, i) => { const a = t * p.v + p.f, c = Math.sin(t * (mar ? 0.7 : 0.35) + p.f) > (mar ? -0.2 : 0.75); e.set(0, -a + (p.v > 0 ? 0 : Math.PI), p.v > 0 ? 0.3 : -0.3, 'YXZ'); o.setMatrixAt(i, M.compose(P.set(p.x + Math.cos(a) * p.R, p.y + Math.sin(t * 0.5 + p.f) * 2, p.z + Math.sin(a) * p.R), Q.setFromEuler(e), E.set(p.esc, p.esc * (c ? Math.sin(t * (mar ? 11 : 6) + p.f) : 0.45), p.esc))); }); o.instanceMatrix.needsUpdate = true; }
    if (this.altos) { const { l, o } = this.altos; l.forEach((p, i) => o.setMatrixAt(i, M.compose(P.set(p.x + Math.sin(t * 0.06 + p.f) * 9, p.y + Math.sin(t * 0.3 + p.f) * 1.8, p.z + Math.cos(t * 0.05 + p.f) * 9), Q.setFromAxisAngle(Y, t * 0.05 + p.f), E.setScalar(1.15)))); o.instanceMatrix.needsUpdate = true; }
  }
  soltar() { for (const x of this.quitar) { x.removeFromParent?.(); x.dispose?.(); } }
}
