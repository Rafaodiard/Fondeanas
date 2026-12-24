// Efectos visuales del juego (lo que se ve y no cambia las reglas):
// - Partículas: el motor es particulas.js (se calculan en la placa, una sola llamada de dibujo) y el catálogo de efectos
//   sueltos (tiros, impactos, explosiones, escudo roto, construir, romper, loot, autos…) es estallidos.js. Las marcas en
//   paredes y piso van en otro sistema igual, y los pedazos 3D en escombros.js. Acá se juntan en `fx`.
// - Balas: estelas que viajan del arma al impacto (cintas que miran a la cámara, todas en una malla).
// - Pantalla: indicador de dónde vino el daño, viñeta roja con poca vida y sacudida de cámara cerca de explosiones.
// - Tormenta (lo principal): pared con remolinos y rayas animadas que se ve más fuerte de cerca, bruma violeta que tapa
//   la vista y tiñe el cielo estando adentro, viñeta violeta que late con cada golpe de daño, partículas que vuelan con el
//   viento de la tormenta, rayos que caen alrededor con trueno, sonido de la tormenta, aviso en pantalla con el daño por segundo y una
//   flecha hacia la zona segura, y anuncio cuando la tormenta empieza a cerrarse.
// main.js crea esto una vez con crearEfectos() y llama update() en cada cuadro y aplicarCamara() después de mover la cámara.
import * as THREE from 'three';
import { registrarOpcion, opcion } from './controles.js';
import { Particulas, rgb, azar } from './particulas.js';
import { crearEscombros } from './escombros.js';
import { crearEstallidos } from './estallidos.js';

registrarOpcion({ id: 'efectos', nombre: 'Efectos visuales', ayuda: 'Partículas, estelas de las balas y la bruma de la tormenta. En Bajos salen menos partículas', grupo: 'Video', tipo: 'lista', valores: [['altos', 'Altos'], ['bajos', 'Bajos']], def: 'altos' });
registrarOpcion({ id: 'sacudida', nombre: 'Sacudida de cámara', ayuda: 'La cámara tiembla con las explosiones cercanas', grupo: 'Video', tipo: 'si-no', def: true });

const MAX_PART = 2200, MAX_MARCAS = 90; // topes: si se llenan, la nueva pisa a la más vieja
const MAX_ESTELAS = 48;
const VIOLETA_NIEBLA = new THREE.Color('#5b2f8f'), VIOLETA_CIELO = new THREE.Color('#3a1c63');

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
  // de lejos es una cortina baja y más clara, para que no tape el cielo de toda la partida; de cerca llega hasta arriba
  float lejos = smoothstep(120.0, 500.0, distance(p.xz, uCam.xz));
  float alto = 1.0 - smoothstep(mix(180.0, 40.0, lejos), mix(750.0, 300.0, lejos), p.y);
  vec3 oscuro = vec3(0.20, 0.07, 0.42), base = vec3(0.52, 0.25, 0.95), claro = vec3(0.90, 0.72, 1.0);
  vec3 c = mix(oscuro, base, smoothstep(0.25, 0.75, n));
  c = mix(c, claro, clamp(smoothstep(0.62, 0.95, n) * 0.7 + rayas * 1.25 + ondas * cerca * 0.18, 0.0, 1.0));
  c += vec3(0.9, 0.8, 1.0) * uFlash * 0.6;
  float a = 0.26 + 0.26 * n + rayas * 0.55 + ondas * 0.08;
  a = mix(a, a * 1.5 + 0.22, cerca);
  a = clamp((a * (1.0 - 0.2 * lejos) + uFlash * 0.25) * alto, 0.0, 0.88);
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
// suelo(x, z, y): altura del piso; superficie(x, y, z): 'Pasto', 'Piedra', 'Agua'… (sonidoJuego.js)
export function crearEfectos({ scene, camera, renderer, hud, sfx, suelo = () => 0, superficie = () => 'Pasto' }) {
  const parts = new Particulas({ max: MAX_PART, orden: 3 }), marcas = new Particulas({ max: MAX_MARCAS, orden: 0.5, sesgo: 0.6 });
  const estelas = new Estelas(), trozos = crearEscombros(scene, suelo);
  scene.add(marcas.obj, parts.obj, estelas.obj);
  let pocosForzado = false; // calidad.js: en las calidades más bajas los efectos van reducidos aunque la opción diga altos
  const pocos = () => pocosForzado || opcion('efectos') === 'bajos';
  const cant = (n) => (pocos() ? Math.max(1, Math.round(n * 0.45)) : n);
  const _w = new THREE.Vector3(), _tam = new THREE.Vector2();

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
  const elEscudo = capa('fxEscudo');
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
  let vidaBaja = false, pasoT = 0, olaT = 0;

  // ---------- Efectos sueltos ----------
  const fx = {
    ...crearEstallidos({ P: parts, M: marcas, trozos, camera, suelo, superficie, cant, pocos, sacudir: (f) => fx.sacudir(f) }),
    estela(a, b, arma) {
      estelas.agregar(a, b, ESTELA[arma] ? arma : 'normal');
      if (arma === 'francotirador' || arma === 'revolver') fx.estelaHumo(a, b);
    },
    // se rompió el escudo propio: vidrios alrededor y un destello celeste en los bordes de la pantalla
    escudoPropio(at) {
      fx.escudoRoto({ x: at.x, y: at.y + 1.1, z: at.z });
      elEscudo.classList.remove('on'); void elEscudo.offsetWidth; elEscudo.classList.add('on');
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
      parts.vaciar(); marcas.vaciar(); trozos.vaciar(); estelas.vaciar();
      elEscudo.className = '';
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
    MAX: { particulas: MAX_PART, marcas: MAX_MARCAS, estelas: MAX_ESTELAS, trozos: trozos.MAX },
    cuenta: () => ({ particulas: parts.vivas, marcas: marcas.vivas, trozos: trozos.cuantos }),
    get particulas() { return parts.vivas; },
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
    uniMotas.uEscala.value = escala;
    parts.update(dt, camera, _tam.y, scene.fog); marcas.update(dt, camera, _tam.y, scene.fog);
    trozos.update(dt); estelas.update(dt, camera);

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
      if (pasoT <= 0) { pasoT = ctx.desliza ? 0.045 : 0.16; fx.pisada(ctx.jugador, ctx.desliza); }
    }
    // nadando: ondas que quedan atrás
    if (ctx.nada && ctx.jugador && (olaT -= dt) <= 0) { olaT = 0.45; fx.salpicar(ctx.jugador, 0.35); }
    if (ctx.vel) fx.viento(ctx.vel, dt); // cayendo: rayitas de viento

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
        fx.mota(s.x + Math.cos(a) * s.r, ref.y + azar(-3, 18), s.z + Math.sin(a) * s.r);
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
        // el rayo cae adentro de la tormenta, casi siempre adelante de la cámara, y el trueno llega según la distancia
        const m = azar(35, 130), a = Math.atan2(camera.getWorldDirection(_w).z, _w.x) + azar(-0.9, 0.9), rx = camera.position.x + Math.cos(a) * m, rz = camera.position.z + Math.sin(a) * m;
        if (Math.hypot(rx - s.x, rz - s.z) > s.r + 4) fx.rayo(rx, rz);
        const lejos = 0.1 + m / 110;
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
