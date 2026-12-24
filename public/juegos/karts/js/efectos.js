// Efectos de la carrera: chispas, humo, polvo, papelitos y salpicaduras (con el motor de partículas que comparten los tres
// juegos, /js/particulas.js, y los estilos de /js/estallidos.js), huellas de derrape, llamas de turbo, sombras, burbujas,
// cajas, alfajores, charcos y lo que vuela por el aire.
import * as THREE from 'three';
import { aliviar, cargar, material } from './modelos.js';
import * as TX from './texturas.js';
import { F, Particulas, estilo, mezcla, rgb } from '/js/particulas.js';
import { E as B } from '/js/estallidos.js';

const rnd = (a = 1, b = 0) => b + (a - b) * Math.random();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), UNO = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), CERO = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color();
const COLORES = new Map(), C = (h) => { if (!COLORES.has(h)) COLORES.set(h, new THREE.Color(h)); return COLORES.get(h); };
export const COLOR_NIVEL = ['#ffffff', '#4fc3ff', '#ff9a1f', '#ff4fd8'];
const PAPEL = ['#ff5f9a', '#ffd23f', '#5fe0ff', '#8cff7a', '#ffffff', '#c77dff'];
const RGB = new Map(), K = (h) => { if (!RGB.has(h)) RGB.set(h, rgb(h)); return RGB.get(h); };
const BLANCO = K('#ffffff'), TAU = Math.PI * 2;
// Estilos propios de los karts; los demás salen de B
const S = {
  chispa: estilo({ forma: F.chispa, tam: [0.07, 0.12], crece: 0.4, vida: [0.22, 0.5], g: 17, roce: 0.5, suma: 0.85, estira: 0.032, nucleo: 0.45 }),
  rueda: estilo({ forma: F.brillo, tam: [0.9, 1.2], crece: 0.8, vida: [0.07, 0.11], suma: 1, alfa: 0.5, nucleo: 0.15 }),
  humo: estilo({ forma: [F.humo, F.humo2], tam: [0.4, 0.65], crece: [2.6, 3.8], vida: [0.45, 0.85], g: -0.6, roce: 1.8, alfa: 0.42, ero: 1, luz: 0.5, giro: [0, 1.2] }),
  tierra: estilo({ forma: [F.humo, F.humo2], tam: [0.4, 0.7], crece: [2.4, 3.4], vida: [0.45, 0.8], g: 1.5, roce: 1.6, alfa: 0.55, ero: 1, luz: 0.6, giro: [0, 1] }),
  estela: estilo({ forma: F.haz, crece: 0.3, vida: [0.26, 0.32], suma: 0.7, alfa: 0.5, nucleo: 0.1, modo: 'tramo', rot: 0 }),
  veloz: estilo({ forma: F.haz, tam: [0.05, 0.09], crece: 1, vida: [0.18, 0.3], suma: 0.25, alfa: 0.6, modo: 'tramo', rot: 0 }), // rayitas de aire quietas en el mundo: pasan solas al avanzar
};

export class Efectos {
  constructor(escena, calidad) {
    this.escena = escena; this.calidad = calidad; this.quitar = []; this.t = 0;
    this.q = Math.min(1, (calidad.particulas ?? 700) / 700); this.antes = [];
    this.P = new Particulas({ max: Math.round((calidad.particulas ?? 700) * 2.2), lado: calidad.simple ? 64 : 96, orden: 6, sesgo: 0.4 }); escena.add(this.P.obj);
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
  T(e, x, y, z, vx, vy, vz, c, cf = c, esc = 1, demora = 0, alfa = 1) { this.P.tirar(e, x, y, z, vx, vy, vz, c, cf, esc, demora, alfa); }
  /** Cuántas van según la calidad: de un golpe (n) o por segundo (tasa). */
  cant(n) { return Math.max(1, Math.round(n * this.q)); }
  veces(tasa, dt) { const n = Math.min(12, tasa * dt * this.q); return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); }
  /** n partículas que salen en abanico. f: para los costados, arriba: hacia arriba (m/s). colores: uno o varios (css). */
  abanico(e, x, y, z, n, f, arriba, colores, esc = 1, fin = null) { for (let i = this.cant(n); i > 0; i--) { const a = rnd(TAU), v = rnd(f, f * 0.3), c = K(colores[i % colores.length]); this.T(e, x, y, z, Math.cos(a) * v, rnd(arriba, arriba * 0.25), Math.sin(a) * v, c, fin ? K(fin) : c, esc); } }
  /** Algo cae en el agua (o revienta una bombucha). */
  salpicar(x, y, z) {
    this.abanico(B.gota, x, y + 0.4, z, 30, 7, 8, ['#e9f9ff', '#8fdcff', '#4fc0ff'], 1.5, '#5cc4f5'); this.abanico(B.espuma, x, y + 0.4, z, 9, 4, 3.5, ['#f4fbff'], 1.5, '#cdeefb');
    this.T(B.anillo, x, y + 0.8, z, 0, 0, 0, K('#dff6ff'), K('#5cc4f5'), 0.8); for (const [d, k] of [[0, 1.6], [0.14, 1.1]]) this.T(B.ondaAgua, x, y + 0.1, z, 0, 1, 0, BLANCO, K('#8fd3f7'), k, d);
  }
  papelitos(x, y, z, n = 40, f = 6) { this.abanico(B.papel, x, y, z, n, f, 9, PAPEL, 1.25); }
  /** Nube al ras del piso, del color de lo que se levanta. */
  polvo(x, y, z, color, n = 6) { const c = K(color), cl = mezcla(c, '#ffffff', 0.35); for (let i = this.cant(n * 1.6), t = i; i > 0; i--) { const a = i / t * TAU + rnd(0.2, -0.2), v = rnd(6.5, 3.5); this.T(B.polvo, x + Math.cos(a) * 0.7, y + 0.2, z + Math.sin(a) * 0.7, Math.cos(a) * v, rnd(1, 0.1), Math.sin(a) * v, cl, c, 1.7); } }
  estrellas(x, y, z) { this.abanico(B.destellito, x, y, z, 14, 5, 6, ['#ffe36b', '#ffffff', '#ffb52e'], 1.9); this.T(B.anillo, x, y, z, 0, 0, 0, K('#fff3b8'), K('#ffb52e'), 0.5); }
  /** Golpe contra algo o contra otro kart. fuerza de 0 a 1. */
  choque(x, y, z, fuerza = 0.5) {
    const f = 0.5 + Math.min(1, fuerza); this.T(B.estrella, x, y, z, 0, 0, 0, K('#fff6d8'), K('#ffb52e'), 1.7 * f); this.T(B.destello, x, y, z, 0, 0, 0, K('#ffe7a8'), K('#ffb52e'), 1.5 * f, 0, 0.7);
    this.abanico(S.chispa, x, y, z, 14 * f, 9 * f, 6, ['#fff3c4', '#ffd36b'], 1, '#ff8f2e'); this.abanico(B.polvo, x, y - 0.2, z, 4, 2.5, 1.5, ['#f0ece4'], 1.4, '#c9c4bb');
  }
  /** Una caja de poder que se rompe: vidrios de colores, papelitos y un anillo. */
  caja(x, y, z) {
    this.T(B.destello, x, y, z, 0, 0, 0, K('#fff1b8'), K('#ff5fb8'), 3); this.T(B.anillo, x, y, z, 0, 0, 0, BLANCO, K('#ff8ad0'), 0.85);
    this.abanico(B.vidrio, x, y, z, 24, 8, 7, ['#ff7ac4', '#ffe07a', '#8cecff', '#ffffff'], 1.7); this.abanico(B.papel, x, y, z, 10, 6, 6, PAPEL, 1.1); this.abanico(B.destellito, x, y, z, 8, 5, 5, ['#fff3b8'], 1.4);
  }
  alfajor(x, y, z) { this.T(B.anillo, x, y, z, 0, 0, 0, K('#fff3c9'), K('#ffbf4a'), 0.34); this.abanico(B.destellito, x, y, z, 8, 3.5, 5, ['#ffe39a', '#ffffff'], 1.2, '#ffb52e'); }
  /** Alguien recibió un golpe: el agua de la bombucha, el dulce de leche o los papelitos del barrilete, y estrellas. */
  golpe(con, x, y, z) {
    if (con === 'bombucha') this.salpicar(x, y, z); else if (con === 'dulce') { this.abanico(B.gota, x, y + 0.4, z, 18, 5, 6, ['#b8692c', '#d98a43'], 2, '#8f4a1a'); this.polvo(x, y, z, '#b0632a', 8); } else this.papelitos(x, y, z, 26);
    this.T(B.estrella, x, y + 0.9, z, 0, 0, 0, BLANCO, K('#ffd23f'), 3.4); this.estrellas(x, y + 1.4, z);
  }
  /** La burbuja se rompe. */
  pop(x, y, z) { this.T(B.anillo, x, y + 0.9, z, 0, 0, 0, K('#e6fbff'), K('#ff9be8'), 0.75); this.abanico(B.gota, x, y + 0.9, z, 16, 6, 4, ['#d8f7ff', '#ffc9f2', '#ffffff'], 1.1); }
  /** Pasó la meta: fuegos artificiales y papelitos que caen un rato delante de la cámara. */
  meta(x, y, z) { this.papelitos(x, y, z, 80, 10); this.fiesta = 6; this.tFuego = 0; }
  fuego(x, y, z, color) { const c = K(color), cl = mezcla(c, '#ffffff', 0.45); this.T(B.destello, x, y, z, 0, 0, 0, cl, c, 5); for (let i = this.cant(40); i > 0; i--) { const u = rnd(1, -1), a = rnd(TAU), h = Math.sqrt(1 - u * u), v = rnd(13, 9); this.T(B.chispaLarga, x, y, z, Math.cos(a) * h * v, u * v, Math.sin(a) * h * v, cl, c, 1.6); } }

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
  /** Lo que se ve alrededor de un kart en este cuadro. k = { x,y,z, raiz (Kart3D), v, suelo, normal, turbo, nivel, derrape, burbuja, murga, color, piso, afuera, yPiso, propio, rebufo, nitro, planea } */
  kart(i, k, dt) {
    const { K: G } = k; let y = k.yPiso;
    // sombra pegada al piso
    if (y > -900 && k.visible !== false) { const alto = Math.max(0, k.y - y), s = Math.max(0.35, 1 - alto * 0.12); N.set(-k.nx || 0, 1, -k.nz || 0).normalize(); Q.setFromUnitVectors(Y, N); Q2.setFromAxisAngle(Y, k.rumbo); Q.multiply(Q2); this.sombras.setMatrixAt(i, M.compose(P.set(k.x, y + 0.045, k.z), Q, E.setScalar(k.grande ? s * 1.9 : s))); } else this.sombras.setMatrixAt(i, CERO);
    const cerca = k.lejos < (this.calidad.lejos ?? 55), esc = G.A.escapes;
    for (let l = 0; l < 2; l++) {
      if (!k.turbo || k.visible === false) { this.llamas.setMatrixAt(i * 2 + l, CERO); continue; }
      G.aMundo(esc[l], P); G.cuerpo.getWorldQuaternion(Q); const L = rnd(1.5, 0.8) * (k.nitro ? 1.35 : 1); this.llamas.setMatrixAt(i * 2 + l, M.compose(P, Q, E.set(rnd(1.5, 1.1), rnd(1.5, 1.1), L))); this.llamas.setColorAt(i * 2 + l, C(k.colorTurbo || '#ffb13f'));
    }
    if (k.burbuja) this.burb.setMatrixAt(i, M.compose(P.set(k.x, k.y + 0.85, k.z), Q.identity(), E.setScalar(1 + Math.sin(this.t * 5 + i) * 0.03))); else this.burb.setMatrixAt(i, CERO);
    if (!cerca) return;
    const u = this.antes[i] || (this.antes[i] = { nivel: 0, turbo: false, aire: 0, burbuja: false, r: [null, null] }), q = K(k.colorPiso);
    const sn = Math.sin(k.rumbo), cs = Math.cos(k.rumbo), av = k.v * 0.45, adx = sn * av, adz = cs * av; // lo que sale del kart lo sigue un poco
    const [rx, , rz] = G.A.ruedas[1], turbo = k.turbo && k.visible !== false, ct = K(k.colorTurbo || '#ffb13f');
    if (turbo) {
      if (!u.turbo) { // arranca: anillo, destello y una bocanada para atrás
        G.aMundo([0, 0.5, rz - 0.4], P); this.T(B.anillo, P.x, P.y, P.z, 0, 0, 0, mezcla(ct, '#ffffff', 0.4), ct, 0.7); this.T(B.destello, P.x, P.y, P.z, 0, 0, 0, mezcla(ct, '#ffffff', 0.4), ct, 3);
        for (let n = this.cant(9); n > 0; n--) this.T(S.humo, P.x, P.y, P.z, -sn * rnd(6, 1) + rnd(5, -5), rnd(1.2), -cs * rnd(6, 1) + rnd(5, -5), BLANCO, K('#c9cfd8'), 1.15);
        for (let n = this.cant(16); n > 0; n--) this.T(S.chispa, P.x, P.y, P.z, -sn * rnd(8, 2) + rnd(6, -6), rnd(6, 1), -cs * rnd(8, 2) + rnd(6, -6), mezcla(ct, '#ffffff', 0.5), ct, 1.3);
      }
      for (let n = this.veces(k.nitro ? 85 : 55, dt); n > 0; n--) { G.aMundo(esc[Math.random() < 0.5 ? 0 : 1], P); const d = rnd(dt) * k.v; this.T(B.llama, P.x - sn * d, P.y, P.z - cs * d, adx + rnd(0.8, -0.8), rnd(0.8), adz + rnd(0.8, -0.8), K('#ffd75e'), k.nitro ? K('#ff4a10') : k.colorTurbo ? ct : K('#ff7a1a'), 1.7); }
      for (let n = this.veces(22, dt); n > 0; n--) { G.aMundo(esc[Math.random() < 0.5 ? 0 : 1], P); this.T(S.chispa, P.x, P.y, P.z, adx + rnd(3, -3), rnd(3), adz + rnd(3, -3), BLANCO, ct); }
      // cintas de luz que dejan las ruedas de atrás
      for (let l = 0; l < 2; l++) { G.aMundo([l ? rx : -rx, 0.35, rz], P); const a = u.r[l]; if (a && u.turbo) { const dx = P.x - a[0], dy = P.y - a[1], dz = P.z - a[2], L = Math.hypot(dx, dy, dz); if (L < 0.4) continue; if (L < 6) this.T(S.estela, a[0], a[1], a[2], dx * 1.05, dy * 1.05, dz * 1.05, ct, ct, 0.5); } u.r[l] = [P.x, P.y, P.z]; }
      if (k.propio && this.cam) { const c = this.cam.position; this.cam.getWorldDirection(E); for (let n = this.veces(k.nitro ? 75 : 48, dt); n > 0; n--) { const a = rnd(TAU), R = rnd(7.5, 3.2), f = rnd(26, 9); this.T(S.veloz, c.x + E.x * f + cs * Math.cos(a) * R, c.y + E.y * f + Math.sin(a) * R * 0.8, c.z + E.z * f - sn * Math.cos(a) * R, sn * 3.4, 0, cs * 3.4, BLANCO); } }
    }
    u.turbo = turbo;
    // cayó de un salto (el propio ya avisa por su lado)
    if (!k.suelo) u.aire += dt; else { if (u.aire > 0.4 && !k.propio) this.polvo(k.x, y, k.z, k.colorPiso, 7); u.aire = 0; }
    if (u.burbuja && !k.burbuja) this.pop(k.x, k.y, k.z); u.burbuja = !!k.burbuja;
    const nivel = k.derrape ? k.nivel : 0;
    if (k.suelo && (k.derrape || k.patina)) {
      const c = nivel ? K(COLOR_NIVEL[nivel]) : null, cl = c && mezcla(c, '#ffffff', 0.55);
      for (const l of [-1, 1]) {
        G.aMundo([rx * l, 0.03, rz], P); const X = P.x, Z = P.z, h = P.y + 0.12;
        this.huella(`${i}${l}`, X, y + (P.y - k.y) * 0.4, Z, cs, -sn, k.blando ? k.colorPiso : '#101218', k.blando ? 0.25 : 0.38, 0.12);
        if (c) {
          if (nivel > u.nivel) { this.T(B.anillo, X, h + 0.15, Z, 0, 0, 0, cl, c, 0.34); this.T(B.destello, X, h, Z, 0, 0, 0, cl, c, 2.2); for (let n = this.cant(12); n > 0; n--) this.T(S.chispa, X, h, Z, adx + rnd(6, -6), rnd(8, 3), adz + rnd(6, -6), cl, c, 1.5); }
          for (let n = this.veces(34 + nivel * 18, dt); n > 0; n--) { const f = rnd(5.5, 0.8) * l, a = rnd(1, 0.3); this.T(S.chispa, X, h, Z, adx * a + cs * f, rnd(4 + nivel, 1.5), adz * a - sn * f, cl, c, 0.85 + nivel * 0.2); }
          for (let n = this.veces(26, dt); n > 0; n--) this.T(S.rueda, X, h, Z, adx * 2, 0, adz * 2, c, c, 0.7 + nivel * 0.25);
          if (nivel === 3) for (let n = this.veces(9, dt); n > 0; n--) this.T(B.electrico, X + rnd(0.3, -0.3), h + rnd(0.4), Z + rnd(0.3, -0.3), adx * 2, 0, adz * 2, cl, c, 1.2);
        }
        for (let n = this.veces(k.blando ? 30 : 20, dt); n > 0; n--) this.T(k.blando ? S.tierra : S.humo, X, h, Z, adx * 0.3 + cs * l * rnd(1.8), rnd(1.6, 0.2), adz * 0.3 - sn * l * rnd(1.8), k.blando ? mezcla(q, '#ffffff', 0.25) : BLANCO, k.blando ? q : K('#d3d8e0'));
      }
    } else if (k.suelo && k.blando && Math.abs(k.v) > 7) {
      for (let n = this.veces(Math.min(46, Math.abs(k.v) * 2), dt); n > 0; n--) { G.aMundo([rx * (Math.random() < 0.5 ? 1 : -1), 0.1, rz], P); this.T(S.tierra, P.x, P.y, P.z, adx * 0.25 + rnd(1.5, -1.5), rnd(3, 0.8), adz * 0.25 + rnd(1.5, -1.5), mezcla(q, '#ffffff', 0.25), q); if (Math.random() < 0.35) this.T(B.cascote, P.x, P.y, P.z, adx * 0.4 + rnd(2, -2), rnd(5, 2), adz * 0.4 + rnd(2, -2), q, mezcla(q, '#2a2420', 0.35), 1.1); }
    }
    u.nivel = nivel;
    if (k.planea) for (let n = this.veces(40, dt); n > 0; n--) { const l = Math.random() < 0.5 ? -1 : 1, f = rnd(1, -1.5); this.T(S.veloz, k.x + cs * l * rnd(1.9, 1.3) - sn * f, k.y + rnd(2.4, 0.4), k.z - sn * l * rnd(1.9, 1.3) - cs * f, -sn * 1.6, 0, -cs * 1.6, BLANCO); }
    if (k.murga) for (let n = this.veces(26, dt); n > 0; n--) this.T(B.papel, k.x + rnd(1, -1), k.y + rnd(1.6, 0.3), k.z + rnd(1, -1), adx + rnd(2, -2), rnd(5, 1.5), adz + rnd(2, -2), K(PAPEL[Math.floor(rnd(6))]));
    if (k.rebufo) for (let n = this.veces(34, dt); n > 0; n--) { const a = rnd(TAU), R = rnd(2.1, 1.3), f = rnd(6, 2); this.T(S.veloz, k.x + sn * f + cs * Math.cos(a) * R, k.y + 0.9 + Math.sin(a) * R * 0.7, k.z + cs * f - sn * Math.cos(a) * R, sn * 1.8, 0, cs * 1.8, K('#eefaff')); }
  }
  esconder(i) { this.sombras.setMatrixAt(i, CERO); this.llamas.setMatrixAt(i * 2, CERO); this.llamas.setMatrixAt(i * 2 + 1, CERO); this.burb.setMatrixAt(i, CERO); delete this.antes[i]; }

  // ---------- charcos y tiros ----------
  charco(c) { if (this.charcos.has(c.id)) return; const m = new THREE.Mesh(this.modelos.charco, this.mPod), o = {}; const y = this.pista.piso(this.pista.ubicar(c.x, c.z, c.y, { cor: 0, corte: null })); m.position.set(c.x, (y > -900 ? y : c.y) + 0.03, c.z); m.rotation.y = c.id; m.userData = { c, t: 0, ...o }; m.scale.setScalar(0.1); this.escena.add(m); this.charcos.set(c.id, m); }
  tiro(p) { const m = new THREE.Mesh(this.modelos[p.tipo], this.mPod); m.position.set(p.x, p.y, p.z); this.escena.add(m); this.tiros.set(p.id, { p, m }); }
  sacar(id) { const c = this.charcos.get(id) || this.tiros.get(id)?.m; if (!c) return null; const pos = c.position.clone(), t = this.tiros.get(id)?.p; c.removeFromParent(); this.charcos.delete(id); this.tiros.delete(id); return { pos, tipo: t?.tipo || 'dulce' }; }

  mover(dt, camara, alto) {
    this.t += dt; const t = this.t; this.cam = camara;
    if (this.fiesta > 0) {
      this.fiesta -= dt; camara.getWorldDirection(E); const c = camara.position, l = Math.hypot(E.x, E.z) || 1, ax = E.x / l, az = E.z / l;
      for (let n = this.veces(34, dt); n > 0; n--) { const f = rnd(18, 5), d = rnd(9, -9); this.T(B.papel, c.x + ax * f - az * d, c.y + rnd(6, 1.5), c.z + az * f + ax * d, rnd(1, -1), 0, rnd(1, -1), K(PAPEL[Math.floor(rnd(6))]), undefined, 1.1); }
      if ((this.tFuego -= dt) <= 0) { this.tFuego = rnd(0.6, 0.25); const f = rnd(42, 26), d = rnd(20, -20); this.fuego(c.x + ax * f - az * d, c.y + rnd(13, 6), c.z + az * f + ax * d, PAPEL[Math.floor(rnd(6))]); }
    }
    this.P.update(dt, camara, alto, this.escena.fog);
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
      for (let n = this.veces(34, dt); n > 0; n--) if (q.tipo === 'bombucha') this.T(B.gota, m.position.x, m.position.y, m.position.z, rnd(1, -1), rnd(2), rnd(1, -1), K('#dff6ff'), K('#6fcdf5')); else this.T(B.destellito, m.position.x, m.position.y, m.position.z, rnd(1, -1), rnd(1), rnd(1, -1), K('#ffe07a'), K('#ff9a2e'), 1.3);
    }
  }
  soltar() { this.P.soltar(); this.huellas.removeFromParent(); for (const m of this.charcos?.values() || []) m.removeFromParent(); for (const t of this.tiros?.values() || []) t.m.removeFromParent(); for (const o of this.quitar) { o.removeFromParent?.(); o.dispose?.(); } }
}
const eu = new THREE.Euler();
