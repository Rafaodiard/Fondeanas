// Efectos visuales del juego (lo que se ve y no cambia las reglas):
// - Partículas: chispas, polvo, humo, fuego y destellos en dos sistemas de puntos (uno que suma luz y otro normal), cada
//   uno UNA sola llamada de dibujo con un tope de partículas; si se llena, las nuevas no salen (nunca se traba el juego).
// - Balas: estelas que viajan del arma al impacto (cintas que miran a la cámara, todas en una malla), fogonazo en la boca
//   del arma e impacto con chispas y polvo del color de lo que se golpeó.
// - Explosiones, polvo al construir, escombros al romper, brillo al juntar loot, polvo al aterrizar y al correr,
//   salpicadura en el agua, brillo al curarse o ponerse escudo, desintegración al ser eliminado.
// - Pantalla: indicador de dónde vino el daño, viñeta roja con poca vida y sacudida de cámara cerca de explosiones.
// - Tormenta (lo principal): pared con remolinos y rayas animadas que se ve más fuerte de cerca, bruma violeta que tapa
//   la vista y tiñe el cielo estando adentro, viñeta violeta que late con cada golpe de daño, partículas que vuelan con el
//   viento de la tormenta, relámpagos con trueno, sonido de la tormenta, aviso en pantalla con el daño por segundo y una
//   flecha hacia la zona segura, y anuncio cuando la tormenta empieza a cerrarse.
// main.js crea esto una vez con crearEfectos() y llama update() en cada cuadro y aplicarCamara() después de mover la cámara.
import * as THREE from 'three';
import { registrarOpcion, opcion } from './controles.js';

registrarOpcion({ id: 'efectos', nombre: 'Efectos visuales', ayuda: 'Partículas, estelas de las balas y la bruma de la tormenta. En Bajos salen menos partículas', grupo: 'Video', tipo: 'lista', valores: [['altos', 'Altos'], ['bajos', 'Bajos']], def: 'altos' });
registrarOpcion({ id: 'sacudida', nombre: 'Sacudida de cámara', ayuda: 'La cámara tiembla con las explosiones cercanas', grupo: 'Video', tipo: 'si-no', def: true });

const MAX_SUMA = 1400, MAX_NORMAL = 700; // tope de partículas de cada sistema
const MAX_ESTELAS = 48;
const VIOLETA_NIEBLA = new THREE.Color('#5b2f8f'), VIOLETA_CIELO = new THREE.Color('#3a1c63');

// ---------------------------------------------------------------------------
// Colores: los shaders escriben directo en pantalla, así que van en sRGB (como el CSS).
const _colores = new Map();
function rgb(c) {
  if (c && c.isColor) return [c.r, c.g, c.b];
  let v = _colores.get(c);
  if (!v) {
    const col = new THREE.Color(c || '#ffffff');
    col.convertLinearToSRGB();
    v = [col.r, col.g, col.b];
    _colores.set(c, v);
  }
  return v;
}
const azar = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------------------
// Sistema de partículas: arreglos fijos, las vivas siempre al principio (al morir una, la última ocupa su lugar).
const VERT_P = /* glsl */`
attribute vec4 col;
attribute float tam;
uniform float uEscala;
varying vec4 vCol;
void main() {
  vCol = col;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(tam * uEscala / max(0.1, -mv.z), 0.0, 280.0);
}`;
const FRAG_SUMA = /* glsl */`
varying vec4 vCol;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = dot(c, c);
  if (r > 1.0) discard;
  float a = (1.0 - r); a *= a;
  float nucleo = smoothstep(0.3, 0.0, r);
  gl_FragColor = vec4(vCol.rgb + nucleo * 0.45, a * vCol.a);
}`;
const FRAG_NORMAL = /* glsl */`
varying vec4 vCol;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = dot(c, c);
  if (r > 1.0) discard;
  float a = pow(1.0 - r, 1.6);
  gl_FragColor = vec4(vCol.rgb * (0.85 + 0.15 * (1.0 - r)), a * vCol.a);
}`;

class Particulas {
  constructor(max, suma) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.tam = new Float32Array(max);
    this.dat = new Float32Array(max * 7); // vida, total, tam0, tam1, gravedad, roce, alfa
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.aTam = new THREE.BufferAttribute(this.tam, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('col', this.aCol); g.setAttribute('tam', this.aTam);
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uEscala: { value: 500 } }, vertexShader: VERT_P, fragmentShader: suma ? FRAG_SUMA : FRAG_NORMAL,
      transparent: true, depthWrite: false, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.obj = new THREE.Points(g, this.mat);
    this.obj.frustumCulled = false;
    this.obj.renderOrder = suma ? 3 : 2;
    this.obj.userData.keep = true;
    this.geo = g;
  }
  // x,y,z posición; vx,vy,vz velocidad; c = [r,g,b] (sRGB); a alfa; t0→t1 tamaño en metros; vida en s; grav m/s²; roce 1/s
  emitir(x, y, z, vx, vy, vz, c, a, t0, t1, vida, grav = 0, roce = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = a;
    this.tam[i] = t0;
    const d = this.dat, k = i * 7;
    d[k] = vida; d[k + 1] = vida; d[k + 2] = t0; d[k + 3] = t1; d[k + 4] = grav; d[k + 5] = roce; d[k + 6] = a;
  }
  copiar(de, a) {
    this.pos.copyWithin(a * 3, de * 3, de * 3 + 3);
    this.vel.copyWithin(a * 3, de * 3, de * 3 + 3);
    this.col.copyWithin(a * 4, de * 4, de * 4 + 4);
    this.tam[a] = this.tam[de];
    this.dat.copyWithin(a * 7, de * 7, de * 7 + 7);
  }
  update(dt) {
    const { pos, vel, col, tam, dat } = this;
    for (let i = 0; i < this.n; i++) {
      const k = i * 7;
      dat[k] -= dt;
      if (dat[k] <= 0) { this.n--; if (i < this.n) { this.copiar(this.n, i); i--; } continue; }
      const p = 1 - dat[k] / dat[k + 1];
      vel[i * 3 + 1] -= dat[k + 4] * dt;
      const fr = Math.max(0, 1 - dat[k + 5] * dt);
      vel[i * 3] *= fr; vel[i * 3 + 1] *= fr; vel[i * 3 + 2] *= fr;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      tam[i] = dat[k + 2] + (dat[k + 3] - dat[k + 2]) * p;
      // aparece rápido y se apaga en el último 45 % de su vida
      col[i * 4 + 3] = dat[k + 6] * Math.min(1, p * 12) * (p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45);
    }
    this.geo.setDrawRange(0, this.n);
    if (this.n) {
      for (const [at, s] of [[this.aPos, 3], [this.aCol, 4], [this.aTam, 1]]) {
        at.clearUpdateRanges(); at.addUpdateRange(0, this.n * s); at.needsUpdate = true;
      }
    }
  }
  vaciar() { this.n = 0; this.geo.setDrawRange(0, 0); }
}

// ---------------------------------------------------------------------------
// Estelas de las balas: cintas que miran a la cámara, con la cabeza brillante y la cola que se apaga.
const VERT_E = /* glsl */`
attribute vec3 col;
attribute vec2 ab; // x: -1/1 lado de la cinta, y: 0 cola → 1 cabeza
varying vec3 vCol;
varying vec2 vAb;
void main() { vCol = col; vAb = ab; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG_E = /* glsl */`
varying vec3 vCol;
varying vec2 vAb;
void main() {
  float borde = 1.0 - abs(vAb.x);
  float a = pow(borde, 1.5) * vAb.y * vAb.y;
  gl_FragColor = vec4(vCol + borde * borde * vAb.y * 0.6, a);
}`;
const ESTELA = { // velocidad m/s, largo m, ancho mínimo m, color
  normal: { v: 520, largo: 7, ancho: 0.035, color: '#ffe08a' },
  escopeta: { v: 420, largo: 3.2, ancho: 0.03, color: '#ffb35c' },
  francotirador: { v: 950, largo: 16, ancho: 0.05, color: '#f4f8ff' },
  revolver: { v: 600, largo: 9, ancho: 0.042, color: '#ffd27a' },
};
ESTELA.tactica = ESTELA.escopeta;
const FOGONAZO = { escopeta: 1.5, tactica: 1.4, francotirador: 1.35, revolver: 1.25, pistola: 0.85 }; // tamaño
class Estelas {
  constructor() {
    const n = MAX_ESTELAS;
    this.lista = [];
    this.pos = new Float32Array(n * 4 * 3);
    this.col = new Float32Array(n * 4 * 3);
    const ab = new Float32Array(n * 4 * 2), idx = [];
    for (let i = 0; i < n; i++) {
      ab.set([-1, 0, 1, 0, -1, 1, 1, 1], i * 8);
      const b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('col', this.aCol); g.setAttribute('ab', new THREE.BufferAttribute(ab, 2));
    g.setIndex(idx); g.setDrawRange(0, 0);
    this.geo = g;
    this.obj = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: VERT_E, fragmentShader: FRAG_E, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    this.obj.frustumCulled = false;
    this.obj.renderOrder = 4;
    this.obj.userData.keep = true;
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._l = new THREE.Vector3(); this._m = new THREE.Vector3();
  }
  agregar(a, b, arma) {
    const d = a.distanceTo(b);
    if (d < 1.5) return;
    if (this.lista.length >= MAX_ESTELAS) this.lista.shift();
    const e = ESTELA[arma] || ESTELA.normal;
    this.lista.push({ a: a.clone(), dir: b.clone().sub(a).divideScalar(d), d, t: 0, v: e.v, largo: e.largo, ancho: e.ancho, c: rgb(e.color) });
  }
  update(dt, cam) {
    let n = 0;
    for (let i = this.lista.length - 1; i >= 0; i--) {
      const e = this.lista[i];
      e.t += dt;
      const cabeza = Math.min(e.d, e.v * e.t), cola = Math.max(0, e.v * e.t - e.largo);
      if (cola >= e.d) { this.lista.splice(i, 1); continue; }
      const A = this._a.copy(e.a).addScaledVector(e.dir, cola), B = this._b.copy(e.a).addScaledVector(e.dir, cabeza);
      // de costado respecto de la cámara; más ancha lejos para no quedar en menos de un píxel
      this._m.addVectors(A, B).multiplyScalar(0.5).sub(cam.position);
      const lado = this._l.crossVectors(e.dir, this._m).normalize();
      const wA = Math.max(e.ancho, A.distanceTo(cam.position) * 0.0018), wB = Math.max(e.ancho, B.distanceTo(cam.position) * 0.0018);
      const p = this.pos, o = n * 12;
      p[o] = A.x - lado.x * wA; p[o + 1] = A.y - lado.y * wA; p[o + 2] = A.z - lado.z * wA;
      p[o + 3] = A.x + lado.x * wA; p[o + 4] = A.y + lado.y * wA; p[o + 5] = A.z + lado.z * wA;
      p[o + 6] = B.x - lado.x * wB; p[o + 7] = B.y - lado.y * wB; p[o + 8] = B.z - lado.z * wB;
      p[o + 9] = B.x + lado.x * wB; p[o + 10] = B.y + lado.y * wB; p[o + 11] = B.z + lado.z * wB;
      for (let v = 0; v < 4; v++) this.col.set(e.c, o + v * 3);
      n++;
    }
    this.geo.setDrawRange(0, n * 6);
    if (n) {
      for (const at of [this.aPos, this.aCol]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * 12); at.needsUpdate = true; }
    }
  }
  vaciar() { this.lista.length = 0; this.geo.setDrawRange(0, 0); }
}

// ---------------------------------------------------------------------------
// Pared de la tormenta: ruido 3D en coordenadas del mundo (sin costura), remolinos que suben, rayas verticales y
// ondas; más opaca y brillante cuanto más cerca está la cámara, se apaga hacia arriba.
// LEJOS: la parte que queda más allá de lo que dibuja la cámara (en las calidades bajas, 490 m) se pinta detrás de todo;
// sin eso la pared se cortaba y quedaba un agujero de cielo limpio con forma de arco.
const VERT_T = /* glsl */`
varying vec3 vMundo;
#ifdef LEJOS
varying float vFondo;
#endif
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMundo = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
#ifdef LEJOS
  vFondo = gl_Position.w;
  gl_Position.z = gl_Position.w * 0.9999995;
#endif
}`;
const FRAG_T = /* glsl */`
#ifdef LEJOS
uniform float uFar;
varying float vFondo;
#endif
uniform float uT;
uniform float uFlash;
uniform vec3 uCam;
varying vec3 vMundo;
float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ruido(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
#ifdef LEJOS
  if (vFondo <= uFar) discard;
#endif
  vec3 p = vMundo;
  float n = ruido(p * 0.018 + vec3(0.0, -uT * 0.16, uT * 0.04)) * 0.65 + ruido(p * 0.05 + vec3(uT * 0.1, -uT * 0.5, 0.0)) * 0.35;
  float d = distance(p, uCam);
  float cerca = 1.0 - smoothstep(8.0, 140.0, d);
  // rayas verticales: fuertes de cerca; de lejos la pared se ve como una cortina violeta pareja
  float rayas = pow(ruido(vec3(p.x * 0.45, p.y * 0.012 - uT * 0.9, p.z * 0.45)), 7.0) * (0.3 + 0.7 * cerca);
  float ondas = 0.5 + 0.5 * sin(p.y * 0.09 - uT * 2.2 + n * 5.0);
  float alto = 1.0 - smoothstep(180.0, 750.0, p.y);
  vec3 oscuro = vec3(0.20, 0.07, 0.42), base = vec3(0.52, 0.25, 0.95), claro = vec3(0.90, 0.72, 1.0);
  vec3 c = mix(oscuro, base, smoothstep(0.25, 0.75, n));
  c = mix(c, claro, clamp(smoothstep(0.62, 0.95, n) * 0.7 + rayas * 1.25 + ondas * cerca * 0.18, 0.0, 1.0));
  c += vec3(0.9, 0.8, 1.0) * uFlash * 0.6;
  float a = 0.26 + 0.26 * n + rayas * 0.55 + ondas * 0.08;
  a = mix(a, a * 1.5 + 0.22, cerca);
  a = clamp((a + uFlash * 0.25) * alto, 0.0, 0.88);
  gl_FragColor = vec4(c, a);
}`;

// Motas que vuelan dentro de la tormenta, alrededor de la cámara (todo en la GPU: se repiten en una caja que la sigue).
const VERT_M = /* glsl */`
attribute vec4 semilla;
uniform vec3 uCam;
uniform vec3 uDesp;
uniform float uCaja;
uniform float uEscala;
uniform float uT;
varying float vA;
varying vec3 vCol;
void main() {
  vec3 base = semilla.xyz * uCaja + uDesp;
  vec3 rel = mod(base - uCam, uCaja) - uCaja * 0.5;
  rel.y += sin(uT * 1.7 + semilla.w * 30.0) * 0.6;
  vec4 mv = viewMatrix * vec4(uCam + rel, 1.0);
  gl_Position = projectionMatrix * mv;
  float borde = 1.0 - smoothstep(uCaja * 0.32, uCaja * 0.5, length(rel)); // se apagan en el borde de la caja
  vA = borde;
  vCol = mix(vec3(0.72, 0.45, 1.0), vec3(1.0, 0.9, 1.0), step(0.82, semilla.w));
  gl_PointSize = clamp((0.08 + semilla.w * 0.16) * uEscala / max(0.1, -mv.z), 0.0, 40.0);
}`;
const FRAG_M = /* glsl */`
uniform float uK;
varying float vA;
varying vec3 vCol;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = dot(c, c);
  if (r > 1.0) discard;
  gl_FragColor = vec4(vCol, (1.0 - r) * vA * uK);
}`;

// ---------------------------------------------------------------------------
export function crearEfectos({ scene, camera, renderer, hud, sfx }) {
  const suma = new Particulas(MAX_SUMA, true), normal = new Particulas(MAX_NORMAL, false);
  const estelas = new Estelas();
  scene.add(suma.obj, normal.obj, estelas.obj);
  let pocosForzado = false; // calidad.js: en las calidades más bajas los efectos van reducidos aunque la opción diga altos
  const pocos = () => pocosForzado || opcion('efectos') === 'bajos';
  const cant = (n) => (pocos() ? Math.max(1, Math.round(n * 0.45)) : n);
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _tam = new THREE.Vector2();

  // ---------- Pared de la tormenta ----------
  const uniPared = { uT: { value: 0 }, uFlash: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const pared = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2000, 128, 1, true), new THREE.ShaderMaterial({
    uniforms: uniPared, vertexShader: VERT_T, fragmentShader: FRAG_T, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  pared.visible = false;
  pared.renderOrder = 1;
  pared.frustumCulled = false;
  pared.userData.keep = true;
  scene.add(pared);
  const paredLejos = new THREE.Mesh(pared.geometry, new THREE.ShaderMaterial({
    uniforms: { ...uniPared, uFar: { value: 1000 } }, defines: { LEJOS: 1 }, vertexShader: VERT_T, fragmentShader: FRAG_T, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  Object.assign(paredLejos, { visible: false, renderOrder: 0.9, frustumCulled: false });
  paredLejos.userData.keep = true;
  scene.add(paredLejos);

  // ---------- Motas de la tormenta ----------
  const N_MOTAS = 420, CAJA = 46;
  const semillas = new Float32Array(N_MOTAS * 4);
  for (let i = 0; i < semillas.length; i++) semillas[i] = Math.random();
  const gm = new THREE.BufferGeometry();
  gm.setAttribute('semilla', new THREE.BufferAttribute(semillas, 4));
  gm.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_MOTAS * 3), 3));
  const uniMotas = { uCam: { value: new THREE.Vector3() }, uDesp: { value: new THREE.Vector3() }, uCaja: { value: CAJA }, uEscala: { value: 500 }, uT: { value: 0 }, uK: { value: 0 } };
  const motas = new THREE.Points(gm, new THREE.ShaderMaterial({
    uniforms: uniMotas, vertexShader: VERT_M, fragmentShader: FRAG_M, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  motas.frustumCulled = false; motas.visible = false; motas.renderOrder = 3; motas.userData.keep = true;
  scene.add(motas);

  // ---------- Pantalla (HUD) ----------
  const capa = (id, html = '') => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; hud.prepend(d); return d; };
  const elTormenta = capa('fxTormenta');
  const elRelampago = capa('fxRelampago');
  const elVida = capa('fxVida');
  const elDanio = capa('fxDanio');
  const elAviso = document.createElement('div');
  elAviso.id = 'fxAviso'; elAviso.className = 'oculto';
  elAviso.innerHTML = '<i class="flecha"></i><div><b>Estás en la tormenta</b><span class="det"></span></div>';
  hud.append(elAviso);
  const elAnuncio = document.createElement('div');
  elAnuncio.id = 'fxAnuncio';
  hud.append(elAnuncio);
  const avisoDet = elAviso.querySelector('.det'), avisoFlecha = elAviso.querySelector('.flecha');

  // ---------- Estado ----------
  const T = { k: 0, cerca: 0, pulso: 0, ultGolpe: 0, relampago: azar(3, 7), flash: 0, movia: null, dentroAntes: false, trueno: [] };
  let base = null; // niebla y cielo originales (se guardan fuera de la tormenta)
  let cieloPropio = null;
  const sac = { f: 0, off: new THREE.Vector3() };
  const indicadores = [];
  let vidaBaja = false, pasoT = 0;

  function colorDe(a) { return rgb(a); }

  // ---------- Efectos sueltos ----------
  const fx = {
    // chispas de un golpe (pico, balas contra el mapa)
    chispas(at, color = '#ffe9a8', n = 6) {
      const c = colorDe(color), ch = rgb('#fff1c2');
      for (let i = 0; i < cant(n); i++) {
        suma.emitir(at.x, at.y, at.z, azar(-4, 4), azar(0.5, 5), azar(-4, 4), Math.random() < 0.5 ? ch : c, 1, azar(0.05, 0.1), 0.02, azar(0.25, 0.45), 14, 1.5);
      }
      for (let i = 0; i < cant(2); i++) normal.emitir(at.x, at.y, at.z, azar(-0.6, 0.6), azar(0.3, 1), azar(-0.6, 0.6), c, 0.55, 0.25, 0.9, azar(0.4, 0.7), -0.4, 2);
    },
    // impacto de bala: chispas que rebotan sobre la normal, polvo del color de la superficie y un destello chico
    impacto(at, n, color = '#bdb3a2') {
      const nx = n ? n.x : 0, ny = n ? n.y : 1, nz = n ? n.z : 0;
      const ch = rgb('#ffe7a0'), c = colorDe(color);
      suma.emitir(at.x + nx * 0.05, at.y + ny * 0.05, at.z + nz * 0.05, 0, 0, 0, rgb('#fff4d0'), 1, 0.35, 0.15, 0.06);
      for (let i = 0; i < cant(5); i++) {
        const f = azar(2, 6);
        suma.emitir(at.x, at.y, at.z, nx * f + azar(-2.5, 2.5), ny * f + azar(-1, 3), nz * f + azar(-2.5, 2.5), ch, 1, azar(0.04, 0.07), 0.02, azar(0.15, 0.35), 16, 1);
      }
      for (let i = 0; i < cant(3); i++) {
        normal.emitir(at.x + nx * 0.1, at.y + ny * 0.1, at.z + nz * 0.1, nx * azar(0.4, 1.2) + azar(-0.3, 0.3), ny * azar(0.4, 1.2) + azar(0, 0.4), nz * azar(0.4, 1.2) + azar(-0.3, 0.3),
          c, 0.6, azar(0.15, 0.3), azar(0.7, 1.2), azar(0.45, 0.8), -0.3, 2.5);
      }
    },
    // bala que le pega a un jugador: destello y chispas azules (escudo) o blancas/amarillas (vida, cabeza)
    golpeJugador(at, escudo, cabeza) {
      const c = rgb(escudo ? '#6ec6ff' : cabeza ? '#ffd23f' : '#ffffff');
      suma.emitir(at.x, at.y, at.z, 0, 0, 0, c, 1, escudo ? 0.9 : 0.6, escudo ? 1.3 : 0.9, 0.1);
      for (let i = 0; i < cant(escudo ? 12 : 8); i++) {
        suma.emitir(at.x, at.y, at.z, azar(-4, 4), azar(-1, 4), azar(-4, 4), c, 1, azar(0.05, 0.1), 0.02, azar(0.25, 0.45), 8, 2);
      }
    },
    estela(a, b, arma) { estelas.agregar(a, b, ESTELA[arma] ? arma : 'normal'); },
    // fogonazo en la boca del arma: destello, dos lenguas hacia adelante, chispas y un poquito de humo
    fogonazo(at, dir, arma) {
      const grande = FOGONAZO[arma] || 1;
      const c = rgb('#ffcf6b'), c2 = rgb('#ff9b3d');
      suma.emitir(at.x, at.y, at.z, 0, 0, 0, c, 1, 0.5 * grande, 0.3 * grande, 0.05);
      suma.emitir(at.x + dir.x * 0.25, at.y + dir.y * 0.25, at.z + dir.z * 0.25, dir.x * 3, dir.y * 3, dir.z * 3, c2, 0.9, 0.34 * grande, 0.15, 0.045);
      suma.emitir(at.x + dir.x * 0.5, at.y + dir.y * 0.5, at.z + dir.z * 0.5, dir.x * 4, dir.y * 4, dir.z * 4, c2, 0.7, 0.22 * grande, 0.1, 0.04);
      for (let i = 0; i < cant(3); i++) {
        const f = azar(8, 14);
        suma.emitir(at.x, at.y, at.z, dir.x * f + azar(-1.5, 1.5), dir.y * f + azar(-1, 1.5), dir.z * f + azar(-1.5, 1.5), c, 1, 0.04, 0.02, azar(0.08, 0.14), 6, 1);
      }
      if (!pocos()) normal.emitir(at.x + dir.x * 0.3, at.y + dir.y * 0.3, at.z + dir.z * 0.3, dir.x * 0.8, 0.5, dir.z * 0.8, rgb('#d6d2cc'), 0.22 * grande, 0.15, 0.8, 0.6, -0.5, 2);
    },
    // explosión: destello, bola de fuego, humo que sube, chispas que caen y sacudida si está cerca
    explosion(at, color = '#ff9a3c', escala = 1) {
      const e = escala, cf = colorDe(color), amarillo = rgb('#ffe28a'), gris = rgb('#5d5953'), gris2 = rgb('#8a857d');
      suma.emitir(at.x, at.y, at.z, 0, 0, 0, rgb('#fff3d6'), 1, 5 * e, 9 * e, 0.16);
      for (let i = 0; i < cant(Math.round(16 * e)); i++) {
        const v = _v.set(azar(-1, 1), azar(-0.4, 1), azar(-1, 1)).normalize().multiplyScalar(azar(2, 7) * e);
        suma.emitir(at.x, at.y, at.z, v.x, v.y + 1, v.z, Math.random() < 0.4 ? amarillo : cf, 0.9, azar(1, 1.8) * e, azar(2.5, 4) * e, azar(0.35, 0.7), -1.5, 3);
      }
      for (let i = 0; i < cant(Math.round(12 * e)); i++) {
        const v = _v.set(azar(-1, 1), azar(0, 1), azar(-1, 1)).normalize().multiplyScalar(azar(1, 3.5) * e);
        normal.emitir(at.x + v.x * 0.3, at.y + v.y * 0.3, at.z + v.z * 0.3, v.x, v.y + 1.2, v.z, Math.random() < 0.5 ? gris : gris2, 0.55, azar(1.5, 2.5) * e, azar(4, 7) * e, azar(1.4, 2.6), -0.6, 1.4);
      }
      for (let i = 0; i < cant(Math.round(22 * e)); i++) {
        const v = _v.set(azar(-1, 1), azar(0, 1.2), azar(-1, 1)).normalize().multiplyScalar(azar(6, 16) * e);
        suma.emitir(at.x, at.y, at.z, v.x, v.y, v.z, amarillo, 1, azar(0.06, 0.12), 0.03, azar(0.5, 1.1), 15, 0.5);
      }
      const d = at.distanceTo(camera.position);
      if (d < 45 * e) fx.sacudir((1 - d / (45 * e)) * 0.9 * e);
    },
    // granada de impulso: un anillo de aire que se abre, brillo celeste y chispas hacia afuera (sin fuego ni humo)
    impulso(at, color = '#4fd8ff', radio = 5) {
      const c = colorDe(color), claro = rgb('#d8f6ff');
      suma.emitir(at.x, at.y, at.z, 0, 0, 0, claro, 1, 1.5, radio * 1.9, 0.22);
      suma.emitir(at.x, at.y, at.z, 0, 0, 0, c, 0.8, radio, radio * 2.3, 0.35);
      const n = cant(40);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, v = radio * 4.2;
        suma.emitir(at.x, at.y + 0.1, at.z, Math.cos(a) * v, 0.3, Math.sin(a) * v, c, 0.9, 0.55, 1.1, 0.4, 0, 3.2);
      }
      for (let i = 0; i < cant(24); i++) {
        const v = _v.set(azar(-1, 1), azar(0, 1), azar(-1, 1)).normalize().multiplyScalar(azar(8, 18));
        suma.emitir(at.x, at.y, at.z, v.x, v.y, v.z, claro, 1, 0.14, 0.03, azar(0.25, 0.5), 4, 2);
      }
      for (let i = 0; i < cant(10); i++) {
        const a = Math.random() * Math.PI * 2;
        normal.emitir(at.x, at.y, at.z, Math.cos(a) * azar(3, 7), azar(0.2, 1.2), Math.sin(a) * azar(3, 7), rgb('#e8f4fa'), 0.35, 0.8, 2.6, azar(0.4, 0.8), -0.2, 2.5);
      }
      const d = at.distanceTo(camera.position);
      if (d < 30) fx.sacudir((1 - d / 30) * 0.5);
    },
    // pieza de construcción que aparece: polvo alrededor de la base y unas chispas del material
    construir(centro, color, ancho = 4) {
      const c = colorDe(color), polvo = rgb('#d9d0bf');
      for (let i = 0; i < cant(12); i++) {
        const a = Math.random() * Math.PI * 2, r = ancho * 0.5 * azar(0.6, 1.05);
        normal.emitir(centro.x + Math.cos(a) * r, centro.y + 0.15, centro.z + Math.sin(a) * r, Math.cos(a) * azar(0.5, 1.6), azar(0.2, 0.8), Math.sin(a) * azar(0.5, 1.6),
          Math.random() < 0.6 ? polvo : c, 0.5, azar(0.35, 0.6), azar(1.1, 1.8), azar(0.5, 0.9), -0.2, 2.2);
      }
      for (let i = 0; i < cant(6); i++) {
        suma.emitir(centro.x + azar(-ancho, ancho) * 0.45, centro.y + azar(0.2, 3.5), centro.z + azar(-ancho, ancho) * 0.45, 0, azar(0.3, 1), 0, c, 0.8, 0.12, 0.03, azar(0.35, 0.6));
      }
    },
    // algo que se rompe (construcción o pieza del mapa): pedazos del color que caen y una nube de polvo
    romper(caja, color) {
      const [x0, y0, z0, x1, y1, z1] = caja, c = colorDe(color), polvo = rgb('#cfc6b6');
      const vol = Math.max(1, (x1 - x0) * (y1 - y0) * (z1 - z0));
      for (let i = 0; i < cant(Math.min(26, 8 + Math.round(vol))); i++) {
        normal.emitir(azar(x0, x1), azar(y0, y1), azar(z0, z1), azar(-3, 3), azar(0, 4), azar(-3, 3), c, 1, azar(0.15, 0.3), 0.12, azar(0.6, 1.1), 16, 0.5);
      }
      for (let i = 0; i < cant(Math.min(14, 4 + Math.round(vol / 3))); i++) {
        normal.emitir(azar(x0, x1), azar(y0, (y0 + y1) / 2), azar(z0, z1), azar(-1, 1), azar(0.3, 1), azar(-1, 1), polvo, 0.5, azar(0.8, 1.4), azar(2.2, 3.4), azar(0.9, 1.5), -0.2, 1.5);
      }
    },
    // juntar loot: un aro de brillitos del color del objeto que sube hacia el jugador
    recoger(at, color) {
      const c = colorDe(color);
      suma.emitir(at.x, at.y + 0.3, at.z, 0, 0, 0, c, 0.9, 0.6, 1.4, 0.18);
      for (let i = 0; i < cant(12); i++) {
        const a = (i / 12) * Math.PI * 2;
        suma.emitir(at.x + Math.cos(a) * 0.35, at.y + 0.2, at.z + Math.sin(a) * 0.35, Math.cos(a) * 0.8, azar(2, 3.5), Math.sin(a) * 0.8, c, 1, 0.1, 0.03, azar(0.4, 0.6), 2, 1.5);
      }
    },
    // aterrizar: anillo de polvo (o salpicadura si es agua)
    aterrizar(at, agua, fuerza = 1) {
      const f = Math.min(1.6, Math.max(0.5, fuerza));
      if (agua) {
        const c = rgb('#e8f6ff'), c2 = rgb('#9fd8ff');
        for (let i = 0; i < cant(Math.round(18 * f)); i++) {
          const a = Math.random() * Math.PI * 2, s = azar(1, 3) * f;
          normal.emitir(at.x, at.y, at.z, Math.cos(a) * s, azar(3, 6) * f, Math.sin(a) * s, Math.random() < 0.5 ? c : c2, 0.8, azar(0.12, 0.25), 0.08, azar(0.5, 0.9), 14, 0.5);
        }
        for (let i = 0; i < cant(8); i++) {
          const a = (i / 8) * Math.PI * 2;
          normal.emitir(at.x + Math.cos(a) * 0.4, at.y + 0.05, at.z + Math.sin(a) * 0.4, Math.cos(a) * 1.8, 0, Math.sin(a) * 1.8, c, 0.45, 0.4, 1.3, 0.7, 0, 2.5);
        }
        return;
      }
      const c = rgb('#d6c9ad');
      for (let i = 0; i < cant(Math.round(14 * f)); i++) {
        const a = (i / 14) * Math.PI * 2 + azar(-0.2, 0.2), s = azar(2, 4) * f;
        normal.emitir(at.x + Math.cos(a) * 0.3, at.y + 0.1, at.z + Math.sin(a) * 0.3, Math.cos(a) * s, azar(0.1, 0.6), Math.sin(a) * s, c, 0.5, azar(0.3, 0.5), azar(1.2, 1.9) * f, azar(0.6, 1), -0.1, 3);
      }
      if (fuerza > 1.2) fx.sacudir(0.15);
    },
    // polvito de los pasos al correr (lo llama update)
    pisada(at) {
      if (pocos()) return;
      normal.emitir(at.x + azar(-0.2, 0.2), at.y + 0.08, at.z + azar(-0.2, 0.2), azar(-0.3, 0.3), azar(0.2, 0.5), azar(-0.3, 0.3), rgb('#d2c5a8'), 0.32, 0.2, 0.75, 0.55, -0.1, 2);
    },
    // curarse (verde) o ponerse escudo (celeste): brillitos que suben alrededor del cuerpo
    curar(at, escudo) {
      const c = rgb(escudo ? '#62c8ff' : '#6dff8a'), b = rgb('#ffffff');
      for (let i = 0; i < cant(18); i++) {
        const a = Math.random() * Math.PI * 2, r = azar(0.35, 0.6);
        suma.emitir(at.x + Math.cos(a) * r, at.y + azar(0.1, 1.6), at.z + Math.sin(a) * r, 0, azar(1, 2.2), 0, Math.random() < 0.25 ? b : c, 1, azar(0.08, 0.15), 0.02, azar(0.6, 1), -0.5, 0.5);
      }
    },
    // eliminado: el cuerpo se desarma en cubitos de luz de su color que suben
    eliminado(at, color = '#ffffff') {
      const c = colorDe(color), b = rgb('#ffffff');
      suma.emitir(at.x, at.y + 1, at.z, 0, 0, 0, c, 1, 1.5, 3, 0.25);
      for (let i = 0; i < cant(40); i++) {
        suma.emitir(at.x + azar(-0.35, 0.35), at.y + azar(0, 1.9), at.z + azar(-0.35, 0.35), azar(-1, 1), azar(1, 3.5), azar(-1, 1), Math.random() < 0.3 ? b : c, 1, azar(0.1, 0.2), 0.03, azar(0.8, 1.5), -0.6, 1);
      }
    },
    // estela de humo y fuego del cohete (dt: cuánto pasó desde el último cuadro)
    humoCohete(at, dt) {
      const n = Math.max(1, Math.round(dt * (pocos() ? 30 : 70)));
      for (let i = 0; i < n; i++) {
        normal.emitir(at.x + azar(-0.1, 0.1), at.y + azar(-0.1, 0.1), at.z + azar(-0.1, 0.1), azar(-0.3, 0.3), azar(0.2, 0.6), azar(-0.3, 0.3), rgb('#bdb8b0'), 0.5, 0.3, 1.6, azar(0.9, 1.5), -0.3, 1.2);
      }
      suma.emitir(at.x, at.y, at.z, 0, 0, 0, rgb('#ffb347'), 1, 0.45, 0.1, 0.08);
    },
    // ---------- Pantalla ----------
    // indicador de dónde vino el daño (desde = posición del que pegó)
    danioDesde(desde, yo) {
      if (!desde || !yo) return;
      let d = indicadores.find((x) => x.desde.distanceTo(desde) < 3);
      if (!d) {
        if (indicadores.length >= 4) { const v = indicadores.shift(); v.el.remove(); }
        const el = document.createElement('i');
        elDanio.append(el);
        d = { el, desde: desde.clone(), vida: 0 };
        indicadores.push(d);
      }
      d.desde.copy(desde); d.vida = 1.6;
    },
    // golpe de la tormenta: llega 10 veces por segundo desde el servidor; el pulso, el número y el sonido van una vez por segundo
    danioTormenta(t) {
      if (t - T.ultGolpe < 950) return;
      T.ultGolpe = t;
      T.pulso = 1;
      sfx.tormentaGolpe?.();
      elTormenta.classList.remove('golpe'); void elTormenta.offsetWidth; elTormenta.classList.add('golpe');
    },
    vida(hp, vivo) {
      const baja = vivo && hp > 0 && hp <= 25;
      if (baja !== vidaBaja) { vidaBaja = baja; elVida.classList.toggle('on', baja); }
    },
    sacudir(f) { if (opcion('sacudida')) sac.f = Math.min(1.2, Math.max(sac.f, f)); },
    // después de que main.js mueve la cámara: le suma la sacudida
    aplicarCamara(cam) {
      if (sac.f <= 0.001) return;
      const a = sac.f * sac.f * 0.35, t = performance.now() / 1000;
      sac.off.set(Math.sin(t * 61) * a, Math.sin(t * 47 + 1.3) * a, Math.sin(t * 53 + 2.1) * a);
      cam.position.add(sac.off);
    },
    // vuelve todo a cero (partida nueva o vuelta a la sala)
    reiniciar() {
      suma.vaciar(); normal.vaciar(); estelas.vaciar();
      for (const d of indicadores) d.el.remove();
      indicadores.length = 0;
      T.k = 0; T.lin = 0; T.cerca = 0; T.pulso = 0; T.movia = null; T.dentroAntes = false;
      sac.f = 0;
      fx.vida(100, false);
      elAviso.className = 'oculto'; elAnuncio.className = '';
      restaurarNiebla();
      pared.visible = paredLejos.visible = false; motas.visible = false;
      sfx.tormenta?.(0, 0);
    },
    tormentaVisible(v) { pared.visible = v; if (!v) paredLejos.visible = false; },
    anunciar,
    get k() { return T.k; },
    get ultimoGolpe() { return T.ultGolpe; },
    get sacudida() { return sac.f; },
    MAX: { suma: MAX_SUMA, normal: MAX_NORMAL, estelas: MAX_ESTELAS },
    cuenta: () => ({ suma: suma.n, normal: normal.n }),
    get particulas() { return suma.n + normal.n; },
    get estelas() { return estelas.lista.length; },
    pared, motas,
    set efectosPocos(v) { pocosForzado = !!v; },
    // Niebla de siempre (calidad.js la acerca en las calidades bajas): si la bruma de la tormenta la está tiñendo, se
    // cambia la que va a volver al salir.
    nieblaBase(cerca, lejos) {
      if (base) { base.near = cerca; base.far = lejos; } else if (scene.fog) { scene.fog.near = cerca; scene.fog.far = lejos; }
    },
  };

  function anunciar(titulo, sub = '', clase = '') {
    elAnuncio.innerHTML = `<b>${titulo}</b>${sub ? `<span>${sub}</span>` : ''}`;
    elAnuncio.className = '';
    void elAnuncio.offsetWidth;
    elAnuncio.className = 'on ' + clase;
  }

  function restaurarNiebla() {
    if (!base) return;
    scene.fog.color.copy(base.color); scene.fog.near = base.near; scene.fog.far = base.far;
    if (cieloPropio && scene.background === cieloPropio) scene.background = base.fondo;
    cieloPropio = null;
    base = null;
  }

  // Bruma de la tormenta: la niebla se acerca y se tiñe de violeta, y el cielo también. k = 0 (afuera) a 1 (adentro).
  function bruma(k, alturaCam) {
    if (!scene.fog) return;
    if (k <= 0.002) { restaurarNiebla(); return; }
    if (!base) base = { color: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far, fondo: scene.background };
    const lejos = 200 + Math.max(0, alturaCam - 60) * 1.6; // cayendo desde arriba igual se ve la isla
    scene.fog.color.copy(base.color).lerp(VIOLETA_NIEBLA, k);
    // "cerca" negativo: la bruma ya tiñe lo que está al lado del jugador (a 0 m ~20 %, a 20 m ~30 %, a 60 m ~50 %)
    scene.fog.near = base.near + (-80 - base.near) * k;
    scene.fog.far = base.far + (Math.min(base.far, lejos) - base.far) * k;
    if (base.fondo && base.fondo.isColor) {
      cieloPropio ||= new THREE.Color();
      cieloPropio.copy(base.fondo).lerp(VIOLETA_CIELO, k);
      scene.background = cieloPropio;
    }
  }

  // yaw de la cámara (0 = mirando a -z); ángulo en pantalla hacia (x, z): 0 arriba, positivo a la derecha
  function anguloPantalla(dx, dz, cam) {
    cam.getWorldDirection(_w); _w.y = 0;
    if (_w.lengthSq() < 1e-6) return 0;
    _w.normalize();
    const der = -_w.z * dx + _w.x * dz, ade = _w.x * dx + _w.z * dz;
    return Math.atan2(der, ade);
  }

  // ---------- Cada cuadro ----------
  // ctx: { t (ms del servidor), tormenta (de stormAt o null), jugador (Vector3 si está jugando, si no null),
  //        corriendo (bool), estado }
  fx.update = (dt, ctx) => {
    const t = ctx.t;
    renderer.getDrawingBufferSize(_tam);
    const escala = _tam.y * 0.5 * camera.projectionMatrix.elements[5];
    suma.mat.uniforms.uEscala.value = escala; normal.mat.uniforms.uEscala.value = escala; uniMotas.uEscala.value = escala;
    suma.update(dt); normal.update(dt); estelas.update(dt, camera);

    // sacudida que se apaga
    sac.f = Math.max(0, sac.f - dt * 2.2);

    // indicadores de daño: siguen apuntando al que pegó mientras uno gira
    for (let i = indicadores.length - 1; i >= 0; i--) {
      const d = indicadores[i];
      d.vida -= dt;
      if (d.vida <= 0 || !ctx.jugador) { d.el.remove(); indicadores.splice(i, 1); continue; }
      const ang = anguloPantalla(d.desde.x - ctx.jugador.x, d.desde.z - ctx.jugador.z, camera);
      d.el.style.transform = `rotate(${ang.toFixed(3)}rad)`;
      d.el.style.opacity = Math.min(1, d.vida / 0.6).toFixed(2);
    }

    fx.vida(ctx.vida, ctx.vivo);

    // polvo de los pasos
    if (ctx.corriendo && ctx.jugador) {
      pasoT -= dt;
      if (pasoT <= 0) { pasoT = 0.16; fx.pisada(ctx.jugador); }
    }

    tormenta(dt, ctx);
  };

  function tormenta(dt, ctx) {
    const s = ctx.tormenta, t = ctx.t;
    if (!s) {
      pared.visible = paredLejos.visible = false; motas.visible = false;
      if (T.k > 0 || base) { T.k = 0; T.lin = 0; bruma(0, 0); }
      elTormenta.style.opacity = '0';
      elAviso.className = 'oculto';
      sfx.tormenta?.(0, 0);
      return;
    }
    // pared
    pared.visible = true;
    pared.position.set(s.x, 400, s.z);
    pared.scale.set(Math.max(s.r, 0.1), 1, Math.max(s.r, 0.1));
    // lo que la cámara no llega a dibujar (solo si hay: es otra pasada)
    paredLejos.visible = Math.hypot(Math.hypot(camera.position.x - s.x, camera.position.z - s.z) + s.r, 750) > camera.far;
    if (paredLejos.visible) { paredLejos.position.copy(pared.position); paredLejos.scale.copy(pared.scale); paredLejos.material.uniforms.uFar.value = camera.far; }
    uniPared.uT.value = (t / 1000) % 1000;
    uniPared.uCam.value.copy(camera.position);

    // ¿dónde estoy? (jugando: el jugador; mirando: la cámara)
    const ref = ctx.jugador || camera.position;
    const dist = Math.hypot(ref.x - s.x, ref.z - s.z);
    const dentro = dist > s.r && ctx.estado !== 'bus';
    // entra en 0,7 s y sale en 0,5 s (lineal; lo que se ve usa una curva suave)
    T.lin = Math.max(0, Math.min(1, (T.lin || 0) + (dentro ? dt / 0.7 : -dt / 0.5)));
    T.k = T.lin * T.lin * (3 - 2 * T.lin);
    T.cerca = dentro ? 0 : Math.max(0, 1 - (s.r - dist) / 40); // llegando al borde desde la zona segura
    bruma(T.k, camera.position.y);

    // al entrar y salir
    if (ctx.jugador && dentro !== T.dentroAntes) {
      if (dentro) sfx.entrarTormenta?.(); else sfx.salirTormenta?.();
      T.dentroAntes = dentro;
    }

    // viñeta violeta + pulso del golpe
    T.pulso = Math.max(0, T.pulso - dt * 1.6);
    elTormenta.style.opacity = Math.min(1, T.k * 0.72 + T.pulso * 0.3 * T.k + T.cerca * 0.12).toFixed(3);

    // motas que vuelan con el viento de la tormenta (giran alrededor del centro y suben)
    motas.visible = T.k > 0.01 || T.cerca > 0.5;
    if (motas.visible) {
      const tx = -(camera.position.z - s.z), tz = camera.position.x - s.x, l = Math.hypot(tx, tz) || 1;
      const v = 7 + T.k * 5;
      uniMotas.uDesp.value.x += (tx / l) * v * dt; uniMotas.uDesp.value.z += (tz / l) * v * dt; uniMotas.uDesp.value.y += 1.5 * dt;
      uniMotas.uCam.value.copy(camera.position);
      uniMotas.uT.value = (t / 1000) % 1000;
      uniMotas.uK.value = Math.max(T.k, T.cerca * 0.35) * (pocos() ? 0.6 : 1);
      gm.setDrawRange(0, pocos() ? N_MOTAS / 2 : N_MOTAS);
    }
    // cerca del borde: motas que suben pegadas a la pared alrededor del jugador
    const aPared = Math.abs(dist - s.r);
    if (aPared < 70 && s.r > 2 && ctx.estado !== 'bus') {
      const cada = pocos() ? 2 : 5;
      const ang0 = Math.atan2(ref.z - s.z, ref.x - s.x);
      for (let i = 0; i < cada; i++) {
        if (Math.random() > dt * 12) continue;
        const a = ang0 + azar(-30, 30) / s.r;
        suma.emitir(s.x + Math.cos(a) * s.r, ref.y + azar(-3, 18), s.z + Math.sin(a) * s.r, azar(-0.6, 0.6), azar(1.5, 4), azar(-0.6, 0.6),
          rgb(Math.random() < 0.3 ? '#f2e6ff' : '#b07cff'), 0.9, azar(0.12, 0.3), 0.05, azar(1.2, 2.2));
      }
    }

    // relámpagos adentro de la tormenta
    T.flash = Math.max(0, T.flash - dt * 4);
    if (T.k > 0.6) {
      T.relampago -= dt;
      if (T.relampago <= 0) {
        T.relampago = azar(3.5, 8);
        T.flash = 1;
        elRelampago.classList.remove('on'); void elRelampago.offsetWidth; elRelampago.classList.add('on');
        const lejos = azar(0.25, 1.4);
        setTimeout(() => sfx.trueno?.(lejos), lejos * 1000);
      }
    }
    uniPared.uFlash.value = T.flash;

    // aviso en pantalla: daño por segundo y flecha hacia la zona segura
    if (dentro && ctx.jugador) {
      const falta = Math.max(0, Math.round(dist - s.r));
      avisoDet.textContent = `−${s.dps ?? 1} de vida por segundo · zona segura a ${falta} m`;
      avisoFlecha.style.transform = `rotate(${anguloPantalla(s.x - ref.x, s.z - ref.z, camera).toFixed(3)}rad)`;
      if (elAviso.className !== 'on') elAviso.className = 'on';
    } else if (elAviso.className !== 'oculto') elAviso.className = 'oculto';

    // la tormenta empieza a cerrarse
    if (T.movia === false && s.moving && ctx.estado !== 'bus') {
      anunciar('La tormenta se está cerrando', 'Andá a la zona segura', 'tormenta');
      sfx.tormentaAvanza?.();
    }
    T.movia = s.moving;

    sfx.tormenta?.(ctx.jugador ? T.k : T.k * 0.5, ctx.jugador ? T.cerca : 0);
  }

  return fx;
}
