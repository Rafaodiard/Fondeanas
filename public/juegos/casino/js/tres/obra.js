// Arma muebles y edificios con piezas simples y los junta en pocas mallas. La luz se calcula una sola vez, por vértice, con las
// lámparas del lugar: después se dibuja sin ninguna cuenta de luces, que es lo que más pesa en una compu floja.
//
//   const o = new Obra();
//   o.lampara(0, 3, 0, '#ffd9a0', 1.2, 6);
//   o.caja(2, 1, 1, 0, 0.5, 0, '#5a2a16', { mat: 'laca', redondo: 0.05 });
//   o.en(x, y, z, giro, () => { … });      // todo lo de adentro, corrido y girado
//   grupo.add(o.terminar());
//
// Materiales: 'liso' (mate) · 'laca' (madera, cuero, plástico: con brillo) · 'metal' · 'luz' (prendido, no recibe luz) ·
// 'vidrio' · cualquier otro nombre es una textura registrada con `textura(nombre, …)`.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matcap, texturaDe } from './texturas.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
const matriz = (x, y, z, rx = 0, ry = 0, rz = 0, e = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), typeof e === 'number' ? _s.set(e, e, e).clone() : new THREE.Vector3(...e));
const LUZ = new THREE.Vector3(0.35, 0.85, 0.4).normalize();

const materiales = new Map(), SOLOS = new Set(['luz', 'sombra', 'halo', 'ventanas', 'vista']);
export function material(cual) {
  if (materiales.has(cual)) return materiales.get(cual);
  let m;
  if (cual === 'liso' || cual === 'luz') m = new THREE.MeshBasicMaterial({ vertexColors: true });
  else if (cual === 'laca') m = new THREE.MeshMatcapMaterial({ matcap: matcap('laca'), vertexColors: true });
  else if (cual === 'metal') m = new THREE.MeshMatcapMaterial({ matcap: matcap('metal'), vertexColors: true });
  else if (cual === 'vidrio') m = new THREE.MeshMatcapMaterial({ matcap: matcap('vidrio'), vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false });
  else { const t = texturaDe(cual); m = new THREE.MeshBasicMaterial({ map: t.t, vertexColors: cual !== 'cono' && !cual.startsWith('neon-'), transparent: !!t.alfa, depthWrite: !t.alfa, side: t.doble ? THREE.DoubleSide : THREE.FrontSide, blending: t.suma ? THREE.AdditiveBlending : THREE.NormalBlending }); }
  m.name = cual;
  materiales.set(cual, m);
  return m;
}

export class Obra {
  /** movil: para cosas que se mueven; usan una luz pareja en vez de las lámparas. */
  constructor({ movil = false, ambiente = '#ffffff', fuerza = 0.42, piso = 0.6 } = {}) {
    Object.assign(this, { movil, partes: new Map(), lamparas: [], choques: [], alturas: [], pila: [new THREE.Matrix4()], amb: new THREE.Color(ambiente).multiplyScalar(fuerza), piso });
  }
  lampara(x, y, z, color = '#ffd9a0', fuerza = 1, alcance = 5) { const p = _v.set(x, y, z).applyMatrix4(this.pila.at(-1)); this.lamparas.push({ x: p.x, y: p.y, z: p.z, c: new THREE.Color(color).multiplyScalar(fuerza), a: alcance }); return this; }
  en(x, y, z, giro, f) { this.pila.push(this.pila.at(-1).clone().multiply(matriz(x, y, z, 0, giro, 0))); f(this); this.pila.pop(); return this; }
  /** Suma una geometría. color: texto, o función (x, y, z, normal) → texto para pintar por partes. */
  geo(g, x, y, z, color = '#fff', { mat = 'liso', rx = 0, ry = 0, rz = 0, escala = 1, uv = null } = {}) {
    const M = _m.multiplyMatrices(this.pila.at(-1), matriz(x, y, z, rx, ry, rz, escala)).clone();
    if (!this.partes.has(mat)) this.partes.set(mat, []);
    this.partes.get(mat).push({ g, M, color, uv });
    return this;
  }
  caja(w, h, d, x, y, z, color, op = {}) {
    const s = op.seg || [1, 1, 1];
    return this.geo(op.redondo ? new RoundedBoxGeometry(w, h, d, op.lados || 2, op.redondo) : new THREE.BoxGeometry(w, h, d, ...s), x, y, z, color, op);
  }
  tubo(r1, r2, h, x, y, z, color, op = {}) { return this.geo(new THREE.CylinderGeometry(r1, r2, h, op.lados || 16, 1, !!op.abierto, op.desde || 0, op.arco || Math.PI * 2), x, y, z, color, op); }
  bola(r, x, y, z, color, op = {}) { return this.geo(new THREE.SphereGeometry(r, op.lados || 14, op.filas || 10, 0, Math.PI * 2, 0, op.corte || Math.PI), x, y, z, color, op); }
  aro(r, grosor, x, y, z, color, op = {}) { return this.geo(new THREE.TorusGeometry(r, grosor, op.filas || 8, op.lados || 28, op.arco || Math.PI * 2), x, y, z, color, op); }
  capsula(r, h, x, y, z, color, op = {}) { return this.geo(new THREE.CapsuleGeometry(r, h, 4, op.lados || 12), x, y, z, color, op); }
  /** Perfil [[radio, alto]…] girado alrededor del eje vertical. */
  torno(perfil, x, y, z, color, op = {}) { return this.geo(new THREE.LatheGeometry(perfil.map(([a, b]) => new THREE.Vector2(a, b)), op.lados || 24), x, y, z, color, op); }
  /** Plano parado mirando a +z (o acostado, con rx: -Math.PI/2). seg: divisiones, para que la luz se note. rep: veces que se repite la textura. */
  plano(w, h, x, y, z, color, op = {}) { return this.geo(new THREE.PlaneGeometry(w, h, ...(op.seg || [1, 1])), x, y, z, color, { ...op, uv: op.rep ? [op.rep[0], op.rep[1]] : op.uv || null }); }
  /** Figura plana [[x, y]…] con espesor hacia arriba. */
  losa(puntos, alto, x, y, z, color, op = {}) {
    const f = Array.isArray(puntos) ? new THREE.Shape(puntos.map(([a, b]) => new THREE.Vector2(a, b))) : puntos;
    return this.geo(new THREE.ExtrudeGeometry(f, { depth: alto, bevelEnabled: !!op.bisel, bevelSize: op.bisel || 0, bevelThickness: op.bisel || 0, bevelSegments: 2, curveSegments: op.lados || 20 }), x, y, z, color, { rx: -Math.PI / 2, ...op });
  }
  /** Una mancha de sombra en el piso. */
  sombra(w, d, x, z, y = 0.012, fuerza = 0.6) { return this.plano(w, d, x, y, z, `rgb(${Math.round(255 * fuerza)},0,0)`, { mat: 'sombra', rx: -Math.PI / 2 }); }
  /** Por acá no se pasa: rectángulo de w × d (con giros de 90°). alto: si es bajo se puede ver por arriba. */
  choque(x, z, w, d) {
    const M = this.pila.at(-1), a = _v.set(x - w / 2, 0, z - d / 2).applyMatrix4(M).clone(), b = _v.set(x + w / 2, 0, z + d / 2).applyMatrix4(M);
    this.choques.push([Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)]);
    return this;
  }
  redondo(x, z, r) { const p = _v.set(x, 0, z).applyMatrix4(this.pila.at(-1)); this.choques.push([p.x, p.z, r]); return this; }
  /** Un escalón o tarima: dentro del rectángulo el piso está a `y`. */
  altura(x, z, w, d, y) { const n = this.choques.length; this.choque(x, z, w, d); this.alturas.push([...this.choques.splice(n)[0], y]); return this; }

  luzEn(p, n, sale) {
    if (this.movil) { const k = 0.62 + 0.38 * Math.max(0, n.dot(LUZ)) - (n.y < 0 ? 0.16 * -n.y : 0); return sale.setRGB(k, k, k); }
    const cielo = this.piso + (1 - this.piso) * (n.y * 0.5 + 0.5);
    sale.copy(this.amb).multiplyScalar(cielo);
    for (const l of this.lamparas) {
      const dx = l.x - p.x, dy = l.y - p.y, dz = l.z - p.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > l.a * l.a * 16) continue;
      const d = Math.sqrt(d2) || 1, cos = (dx * n.x + dy * n.y + dz * n.z) / d, k = Math.max(0, cos * 0.8 + 0.2) / (1 + (d2 / (l.a * l.a)) * 2);
      sale.r += l.c.r * k; sale.g += l.c.g * k; sale.b += l.c.b * k;
    }
    return sale;
  }
  terminar(grupo = new THREE.Group()) {
    const luz = new THREE.Color(), p = new THREE.Vector3();
    for (const [mat, l] of this.partes) {
      let nv = 0, ni = 0;
      for (const { g } of l) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let v = 0, i = 0;
      const plano = SOLOS.has(mat); // lo que alumbra solo
      for (const { g, M, color, uv } of l) {
        const gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv, base = v;
        _nm.getNormalMatrix(M);
        if (typeof color === 'string') _c.set(color);
        for (let k = 0; k < gp.count; k++, v++) {
          p.fromBufferAttribute(gp, k); _n.fromBufferAttribute(gn, k);
          if (typeof color === 'function') _c.set(color(p.x, p.y, p.z, _n));
          p.applyMatrix4(M); _n.applyMatrix3(_nm).normalize();
          P[v * 3] = p.x; P[v * 3 + 1] = p.y; P[v * 3 + 2] = p.z; N[v * 3] = _n.x; N[v * 3 + 1] = _n.y; N[v * 3 + 2] = _n.z;
          if (plano) luz.setRGB(1, 1, 1); else this.luzEn(p, _n, luz);
          C[v * 3] = _c.r * luz.r; C[v * 3 + 1] = _c.g * luz.g; C[v * 3 + 2] = _c.b * luz.b;
          if (gu) { U[v * 2] = gu.getX(k) * (uv?.[0] ?? 1) + (uv?.[2] ?? 0); U[v * 2 + 1] = gu.getY(k) * (uv?.[1] ?? 1) + (uv?.[3] ?? 0); }
        }
        const espejo = M.determinant() < 0;
        if (g.index) for (let k = 0; k < g.index.count; k++) I[i++] = base + g.index.getX(k); else for (let k = 0; k < gp.count; k++) I[i++] = base + k;
        if (espejo) for (let k = i - (g.index ? g.index.count : gp.count); k < i; k += 3) { const t = I[k]; I[k] = I[k + 1]; I[k + 1] = t; }
        g.dispose();
      }
      const G = new THREE.BufferGeometry();
      G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      G.setIndex(new THREE.BufferAttribute(I, 1)); G.computeBoundingSphere();
      const malla = new THREE.Mesh(G, material(mat));
      if (!this.movil) { malla.matrixAutoUpdate = false; malla.renderOrder = mat === 'sombra' ? 1 : mat === 'vidrio' ? 5 : 0; }
      malla.name = mat;
      grupo.add(malla);
    }
    this.partes.clear();
    return grupo;
  }
}
/** Un objeto que se mueve, armado con piezas: movil((o) => { o.caja(…); }) */
export function movil(f, op = {}) { const o = new Obra({ movil: true, ...op }); f(o); return o.terminar(); }
/** Suelta de la memoria de la placa todo lo de un grupo (las texturas y los materiales compartidos quedan). */
export function soltar(g) { g.traverse((o) => { if (o.geometry && !o.geometry.userData.comun) o.geometry.dispose(); if (o.material?.userData.propio) { o.material.map?.dispose(); o.material.dispose(); } }); g.removeFromParent(); }
