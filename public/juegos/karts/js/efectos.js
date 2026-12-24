// Efectos de la carrera: chispas, humo, polvo, papelitos y salpicaduras (un solo sistema de puntos), huellas de derrape,
// llamas de turbo, sombras, burbujas, cajas, alfajores, charcos y lo que vuela por el aire.
import * as THREE from 'three';
import { aliviar, cargar, material } from './modelos.js';
import * as TX from './texturas.js';

const rnd = (a = 1, b = 0) => b + (a - b) * Math.random();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), UNO = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), CERO = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color();
const COLORES = new Map(), C = (h) => { if (!COLORES.has(h)) COLORES.set(h, new THREE.Color(h)); return COLORES.get(h); };
export const COLOR_NIVEL = ['#ffffff', '#4fc3ff', '#ff9a1f', '#ff4fd8'];
const PAPEL = ['#ff5f9a', '#ffd23f', '#5fe0ff', '#8cff7a', '#ffffff', '#c77dff'];

export class Efectos {
  constructor(escena, calidad) {
    this.escena = escena; this.calidad = calidad; this.quitar = []; this.t = 0;
    const n = this.n = calidad.particulas ?? 700;
    this.p = { x: new Float32Array(n * 3), v: new Float32Array(n * 3), c: new Float32Array(n * 4), d: new Float32Array(n * 3), vida: new Float32Array(n), total: new Float32Array(n), g: new Float32Array(n), tam: new Float32Array(n), crece: new Float32Array(n), alfa: new Float32Array(n), roce: new Float32Array(n) };
    this.i = 0;
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.x, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.p.c, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('dat', new THREE.BufferAttribute(this.p.d, 3).setUsage(THREE.DynamicDrawUsage)); // tamaño, forma, suma
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      uniforms: { alto: { value: 500 } }, vertexColors: true,
      vertexShader: 'attribute vec3 dat; varying vec4 vC; varying vec2 vD; uniform float alto; void main(){ vC=color; vD=dat.yz; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; float q=dat.x*alto/max(.4,-m.z); gl_PointSize=min(alto*.22, q); vC.a*=smoothstep(1.2,4.5,-m.z)*(1.-.75*smoothstep(alto*.08,alto*.25,q)); if(dat.x<=0.) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader: `varying vec4 vC; varying vec2 vD; void main(){ vec2 p=gl_PointCoord*2.-1.; float a; float r=length(p);
if(vD.x<.5){ a=max(0.,1.-r); a*=a*1.35; } else if(vD.x<1.5) a=step(r,.92)*(.75+.25*step(length(p-vec2(-.25,.25)),.35)); else if(vD.x<2.5){ float an=atan(p.y,p.x); a=step(r,.42+.42*pow(abs(cos(an*2.)),3.)); } else a=step(max(abs(p.x)*1.7,abs(p.y)),.9);
a*=vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,1.);
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-vD.y)); }` });
    this.puntos = new THREE.Points(g, this.mat); this.puntos.frustumCulled = false; this.puntos.renderOrder = 6; escena.add(this.puntos); this.quitar.push(g, this.mat);
    // huellas: tira de cuadriláteros que se pisan en ronda
    const h = this.nh = calidad.huellas ?? 420, hg = new THREE.BufferGeometry(); this.hp = new Float32Array(h * 12); this.ha = new Float32Array(h * 16); this.hv = new Float32Array(h); this.hi = 0; this.hUlt = new Map();
    const ix = []; for (let k = 0; k < h; k++) { ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2); }
    hg.setAttribute('position', new THREE.BufferAttribute(this.hp, 3).setUsage(THREE.DynamicDrawUsage)); hg.setAttribute('color', new THREE.BufferAttribute(this.ha, 4).setUsage(THREE.DynamicDrawUsage)); hg.setIndex(ix);
    const hm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
    this.huellas = new THREE.Mesh(hg, hm); this.huellas.frustumCulled = false; this.huellas.renderOrder = 1; escena.add(this.huellas); this.quitar.push(hg, hm);
  }
  instancias(g, m, n, orden = 0) { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.renderOrder = orden; for (let i = 0; i < n; i++) o.setMatrixAt(i, CERO); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.escena.add(o); this.quitar.push(o); return o; }
  async armar(pista, corredores, noche) {
    const mo = this.modelos = { ...await cargar('poderes') }; if (this.calidad.simple) for (const n of ['alfajor', 'caja']) if (mo[n]) mo[n] = aliviar(mo[n], 0.075); this.pista = pista;
    this.mPod = material({ simple: true, tinte: '#ffb020' }); this.mPod.userData.luz.value = 0.9; this.quitar.push(this.mPod);
    this.cajas = this.instancias(mo.caja, this.mPod, pista.cajas.length || 1); this.cajaT = new Float32Array(pista.cajas.length).fill(1);
    this.alf = this.instancias(mo.alfajor, this.mPod, pista.alfajores.length || 1); this.alfT = new Float32Array(pista.alfajores.length).fill(1);
    const sg = new THREE.PlaneGeometry(3.4, 4.1).rotateX(-Math.PI / 2), sm = new THREE.MeshBasicMaterial({ map: TX.sombraKart(), color: 0, transparent: true, opacity: noche ? 0.62 : 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.sombras = this.instancias(sg, sm, corredores, 2);
    const lg = new THREE.ConeGeometry(0.16, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2), lm = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.llamas = this.instancias(lg, lm, corredores * 2, 5); this.llamas.setColorAt(0, C('#ffffff'));
    const bg = new THREE.SphereGeometry(1.75, 20, 14), bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); vN=normalize(mat3(viewMatrix*modelMatrix*instanceMatrix)*normal); vV=normalize(-w.xyz); gl_Position=projectionMatrix*w; }', fragmentShader: 'uniform float t; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-max(dot(vN,vV),0.),2.2); vec3 c=mix(vec3(.55,.9,1.),vec3(1.,.6,.95),.5+.5*sin(vN.y*6.+t*2.)); float b=pow(max(dot(vN,normalize(vec3(-.4,.7,.5))),0.),40.); gl_FragColor=vec4(c+b,f*.8+.10+b); \n#include <colorspace_fragment>\n}' });
    this.burb = this.instancias(bg, bm, corredores, 7);
    this.charcos = new Map(); this.tiros = new Map(); this.quitar.push(sg, sm, lg, lm, bg, bm);
  }

  // ---------- partículas ----------
  /** forma: 0 difusa, 1 bolita, 2 estrella, 3 papelito. suma: 1 = brilla. */
  tirar(x, y, z, { vx = 0, vy = 0, vz = 0, color = '#fff', vida = 0.5, tam = 0.3, crece = 0, g = 0, forma = 0, suma = 0, alfa = 1, roce = 1 } = {}) {
    const p = this.p, i = this.i = (this.i + 1) % this.n, j = i * 3, c = C(color);
    p.x[j] = x; p.x[j + 1] = y; p.x[j + 2] = z; p.v[j] = vx; p.v[j + 1] = vy; p.v[j + 2] = vz; p.c[i * 4] = c.r; p.c[i * 4 + 1] = c.g; p.c[i * 4 + 2] = c.b;
    p.d[j + 1] = forma; p.d[j + 2] = suma; p.vida[i] = p.total[i] = vida; p.g[i] = g; p.tam[i] = tam; p.crece[i] = crece; p.alfa[i] = alfa; p.roce[i] = roce;
  }
  estallar(x, y, z, n, o, f = 5, arriba = 3) { n = Math.ceil(n * (this.calidad.particulas ? Math.min(1, this.calidad.particulas / 700) : 1)); for (let i = 0; i < n; i++) { const a = rnd(6.28), v = rnd(f, f * 0.3); this.tirar(x, y, z, { ...o, color: Array.isArray(o.color) ? o.color[i % o.color.length] : o.color, vx: Math.cos(a) * v + (o.vx || 0), vz: Math.sin(a) * v + (o.vz || 0), vy: rnd(arriba, arriba * 0.2), vida: (o.vida || 0.6) * rnd(1.2, 0.6), tam: (o.tam || 0.3) * rnd(1.3, 0.6) }); } }
  salpicar(x, y, z) { this.estallar(x, y + 0.4, z, 34, { color: ['#4fd0ff', '#ffffff', '#1f9fe8'], forma: 1, g: 16, vida: 0.7, tam: 0.24, alfa: 0.95 }, 7, 7); this.estallar(x, y + 0.5, z, 8, { color: '#cdf2ff', vida: 0.45, tam: 1.5, crece: 3, alfa: 0.4 }, 2, 1); }
  papelitos(x, y, z, n = 40, f = 6) { this.estallar(x, y, z, n, { color: PAPEL, forma: 3, g: 5, vida: 1.8, tam: 0.24, roce: 0.96 }, f, 8); }
  polvo(x, y, z, color, n = 6) { this.estallar(x, y + 0.2, z, n, { color, vida: 0.7, tam: 0.8, crece: 2.2, alfa: 0.35 }, 2.5, 1.4); }
  estrellas(x, y, z) { this.estallar(x, y, z, 10, { color: ['#ffe36b', '#ffffff'], forma: 2, vida: 0.6, tam: 0.5, g: 6 }, 5, 4); }

  // ---------- huellas ----------
  /** Una rueda va dejando marca. clave identifica la rueda. (nx, nz) = costado. */
  huella(clave, x, y, z, nx, nz, color = '#15171f', alfa = 0.4, ancho = 0.13) {
    const u = this.hUlt.get(clave), A = [x - nx * ancho, y + 0.035, z - nz * ancho, x + nx * ancho, y + 0.035, z + nz * ancho];
    if (!u || this.t - u.t > 0.12 || Math.hypot(u.p[0] - A[0], u.p[2] - A[2]) > 4) { this.hUlt.set(clave, { p: A, t: this.t }); return; }
    if (Math.hypot(u.p[0] - A[0], u.p[2] - A[2]) < 0.35) { u.t = this.t; return; }
    const i = this.hi = (this.hi + 1) % this.nh, c = C(color); this.hp.set(u.p, i * 12); this.hp.set(A, i * 12 + 6); this.hv[i] = alfa;
    for (let k = 0; k < 4; k++) { this.ha[i * 16 + k * 4] = c.r; this.ha[i * 16 + k * 4 + 1] = c.g; this.ha[i * 16 + k * 4 + 2] = c.b; this.ha[i * 16 + k * 4 + 3] = alfa; }
    this.huellas.geometry.attributes.position.needsUpdate = true; u.p = A; u.t = this.t;
  }

  // ---------- por kart ----------
  /** Lo que se ve alrededor de un kart en este cuadro. k = { x,y,z, raiz (Kart3D), v, suelo, normal, turbo, nivel, derrape, burbuja, murga, color, piso, afuera, yPiso } */
  kart(i, k, dt) {
    const { K } = k; let y = k.yPiso;
    // sombra pegada al piso
    if (y > -900 && k.visible !== false) { const alto = Math.max(0, k.y - y), s = Math.max(0.35, 1 - alto * 0.12); N.set(-k.nx || 0, 1, -k.nz || 0).normalize(); Q.setFromUnitVectors(Y, N); Q2.setFromAxisAngle(Y, k.rumbo); Q.multiply(Q2); this.sombras.setMatrixAt(i, M.compose(P.set(k.x, y + 0.045, k.z), Q, E.setScalar(k.grande ? s * 1.9 : s))); } else this.sombras.setMatrixAt(i, CERO);
    const cerca = k.lejos < (this.calidad.lejos ?? 55), esc = K.A.escapes;
    for (let l = 0; l < 2; l++) {
      if (!k.turbo || k.visible === false) { this.llamas.setMatrixAt(i * 2 + l, CERO); continue; }
      K.aMundo(esc[l], P); K.cuerpo.getWorldQuaternion(Q); const L = rnd(1.5, 0.8) * (k.nitro ? 1.35 : 1); this.llamas.setMatrixAt(i * 2 + l, M.compose(P, Q, E.set(rnd(1.5, 1.1), rnd(1.5, 1.1), L))); this.llamas.setColorAt(i * 2 + l, C(k.colorTurbo || '#ffb13f'));
    }
    if (k.burbuja) this.burb.setMatrixAt(i, M.compose(P.set(k.x, k.y + 0.85, k.z), Q.identity(), E.setScalar(1 + Math.sin(this.t * 5 + i) * 0.03))); else this.burb.setMatrixAt(i, CERO);
    if (!cerca) return;
    const sn = Math.sin(k.rumbo), cs = Math.cos(k.rumbo), cant = dt * 60 * (this.calidad.particulas ? Math.min(1, this.calidad.particulas / 700) : 1);
    if (k.turbo && Math.random() < cant * 0.8) { K.aMundo(esc[Math.random() < 0.5 ? 0 : 1], P); this.tirar(P.x, P.y, P.z, { vx: -sn * 4 + rnd(1, -1), vz: -cs * 4 + rnd(1, -1), vy: rnd(1), color: Math.random() < 0.5 ? (k.colorTurbo || '#ffb13f') : '#ffe9a0', vida: 0.35, tam: 0.55, crece: -1, suma: 1, alfa: 0.8 }); }
    const [rx, ry, rz] = K.A.ruedas[1];
    if (k.suelo && (k.derrape || k.patina)) {
      for (const l of [-1, 1]) {
        K.aMundo([rx * l, 0.03, rz], P);
        this.huella(`${i}${l}`, P.x, y + (P.y - k.y) * 0.4, P.z, cs, -sn, k.blando ? k.colorPiso : '#101218', k.blando ? 0.25 : 0.38, 0.12);
        const c = k.nivel ? COLOR_NIVEL[k.nivel] : null;
        if (c && Math.random() < cant * (0.55 + k.nivel * 0.2)) { this.tirar(P.x, P.y + 0.12, P.z, { vx: -sn * rnd(7, 2) + cs * l * rnd(4), vz: -cs * rnd(7, 2) - sn * l * rnd(4), vy: rnd(5, 1.5), g: 16, color: Math.random() < 0.7 ? c : '#ffffff', vida: rnd(0.4, 0.2), tam: 0.2 + k.nivel * 0.05, forma: Math.random() < 0.25 ? 2 : 0, suma: 1 }); }
        if (c && Math.random() < cant * 0.4) this.tirar(P.x, P.y + 0.15, P.z, { color: c, vida: 0.12, tam: 0.9 + k.nivel * 0.25, suma: 1, alfa: 0.5 });
        if (Math.random() < cant * 0.35) this.tirar(P.x, P.y + 0.15, P.z, { vx: rnd(1, -1), vz: rnd(1, -1), vy: rnd(1.2), color: k.blando ? k.colorPiso : '#dfe4ec', vida: 0.6, tam: 0.45, crece: 1.8, alfa: 0.28 });
      }
    } else if (k.suelo && k.blando && Math.abs(k.v) > 7 && Math.random() < cant * 0.6) { K.aMundo([rx * (Math.random() < 0.5 ? 1 : -1), 0.1, rz], P); this.tirar(P.x, P.y, P.z, { vx: -sn * 2 + rnd(1.5, -1.5), vz: -cs * 2 + rnd(1.5, -1.5), vy: rnd(3, 1), color: k.colorPiso, vida: 0.65, tam: 0.6, crece: 1.8, alfa: 0.5, g: 3 }); }
    if (k.murga && Math.random() < cant * 0.9) this.tirar(k.x + rnd(1, -1), k.y + rnd(1.6, 0.3), k.z + rnd(1, -1), { vx: -sn * 3 + rnd(2, -2), vz: -cs * 3 + rnd(2, -2), vy: rnd(4, 1), g: 6, color: PAPEL[Math.floor(rnd(6))], forma: 3, vida: 1, tam: 0.22, roce: 0.97 });
    if (k.rebufo && Math.random() < cant * 0.5) this.tirar(k.x + rnd(1.6, -1.6) + sn * 3, k.y + rnd(1.8, 0.3), k.z + rnd(1.6, -1.6) + cs * 3, { vx: -sn * 9, vz: -cs * 9, color: '#ffffff', vida: 0.3, tam: 0.14, suma: 1, alfa: 0.6 });
  }
  esconder(i) { this.sombras.setMatrixAt(i, CERO); this.llamas.setMatrixAt(i * 2, CERO); this.llamas.setMatrixAt(i * 2 + 1, CERO); this.burb.setMatrixAt(i, CERO); }

  // ---------- charcos y tiros ----------
  charco(c) { if (this.charcos.has(c.id)) return; const m = new THREE.Mesh(this.modelos.charco, this.mPod), o = {}; const y = this.pista.piso(this.pista.ubicar(c.x, c.z, c.y, { cor: 0, corte: null })); m.position.set(c.x, (y > -900 ? y : c.y) + 0.03, c.z); m.rotation.y = c.id; m.userData = { c, t: 0, ...o }; m.scale.setScalar(0.1); this.escena.add(m); this.charcos.set(c.id, m); }
  tiro(p) { const m = new THREE.Mesh(this.modelos[p.tipo], this.mPod); m.position.set(p.x, p.y, p.z); this.escena.add(m); this.tiros.set(p.id, { p, m }); }
  sacar(id) { const c = this.charcos.get(id) || this.tiros.get(id)?.m; if (!c) return null; const pos = c.position.clone(), t = this.tiros.get(id)?.p; c.removeFromParent(); this.charcos.delete(id); this.tiros.delete(id); return { pos, tipo: t?.tipo || 'dulce' }; }

  mover(dt, camara, alto) {
    this.t += dt; const p = this.p, t = this.t;
    this.mat.uniforms.alto.value = alto * camara.projectionMatrix.elements[5] * 0.5;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3;
      if (p.vida[i] <= 0) { p.d[j] = 0; continue; }
      p.vida[i] -= dt; const f = Math.max(0, p.vida[i] / p.total[i]);
      p.v[j + 1] -= p.g[i] * dt; if (p.roce[i] < 1) { const r = Math.pow(p.roce[i], dt * 60); p.v[j] *= r; p.v[j + 1] *= r; p.v[j + 2] *= r; }
      p.x[j] += p.v[j] * dt; p.x[j + 1] += p.v[j + 1] * dt; p.x[j + 2] += p.v[j + 2] * dt;
      p.d[j] = Math.max(0.01, p.tam[i] + p.crece[i] * (p.total[i] - p.vida[i])); if (p.d[j + 1] === 3) p.d[j] *= 0.6 + 0.4 * Math.abs(Math.sin(t * 9 + i));
      p.c[i * 4 + 3] = p.alfa[i] * Math.min(1, f * 2);
    }
    const a = this.geo.attributes; a.position.needsUpdate = a.color.needsUpdate = a.dat.needsUpdate = true;
    for (let i = 0; i < this.nh; i++) if (this.hv[i] > 0) { this.hv[i] = Math.max(0, this.hv[i] - dt * 0.055); for (let k = 0; k < 4; k++) this.ha[i * 16 + k * 4 + 3] = this.hv[i]; }
    this.huellas.geometry.attributes.color.needsUpdate = true;
    // cajas y alfajores giran; al volver aparecen con un salto
    this.pista.cajas.forEach((c, i) => { const s = this.cajaT[i]; if (s < 1) this.cajaT[i] = Math.min(1, s < 0 ? s + dt : s + dt * 4); const e = s <= 0 ? 0 : s * (1 + 0.25 * Math.sin(s * Math.PI)); Q.setFromEuler(eu.set(0.2, t * 1.3 + i, 0.15)); this.cajas.setMatrixAt(i, M.compose(P.set(c.x, c.y + 1.15 + c.alto + Math.sin(t * 2.2 + i) * 0.12, c.z), Q, E.setScalar(e * 1.12))); });
    this.pista.alfajores.forEach((c, i) => { const s = this.alfT[i]; if (s < 1) this.alfT[i] = Math.min(1, s < 0 ? s + dt : s + dt * 4); const e = Math.max(0, s); Q.setFromAxisAngle(Y, t * 2.6 + i * 0.4); this.alf.setMatrixAt(i, M.compose(P.set(c.x, c.y + 0.75 + c.alto, c.z), Q, E.setScalar(e * 0.82))); });
    for (const o of [this.cajas, this.alf, this.sombras, this.llamas, this.burb]) o.instanceMatrix.needsUpdate = true;
    if (this.llamas.instanceColor) this.llamas.instanceColor.needsUpdate = true;
    this.burb.material.uniforms.t.value = t;
    for (const m of this.charcos.values()) { m.userData.t += dt; const s = Math.min(1, m.userData.t * 4); m.scale.setScalar(s * (1.1 + 0.02 * Math.sin(t * 3))); }
    for (const { p: q, m } of this.tiros.values()) {
      m.position.set(q.x, q.y + (q.tipo === 'bombucha' ? Math.abs(Math.sin(q.edad * 9)) * 0.35 : Math.sin(q.edad * 5) * 0.2), q.z);
      if (q.tipo === 'bombucha') m.rotation.set(q.edad * 11, q.ang, 0, 'YXZ'); else m.rotation.set(1.0 + Math.sin(q.edad * 6) * 0.12, q.ang, Math.sin(q.edad * 8) * 0.3, 'YXZ');
      m.scale.setScalar(1.25);
      if (Math.random() < dt * 30) this.tirar(m.position.x, m.position.y, m.position.z, q.tipo === 'bombucha' ? { color: '#9be8ff', forma: 1, vida: 0.4, tam: 0.16, g: 8 } : { color: '#ffd23f', forma: 2, vida: 0.4, tam: 0.3, suma: 1 });
    }
  }
  soltar() { this.puntos.removeFromParent(); this.huellas.removeFromParent(); for (const m of this.charcos?.values() || []) m.removeFromParent(); for (const t of this.tiros?.values() || []) t.m.removeFromParent(); for (const o of this.quitar) { o.removeFromParent?.(); o.dispose?.(); } }
}
const eu = new THREE.Euler();
