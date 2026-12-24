// Los corredores que se ven: los mismos personajes del battle royale, con el traje de cada uno, sin nada en las manos.
// Acá se cargan solo los archivos que hacen falta (sin armas, autos ni mapa) y se traduce lo que está haciendo cada uno
// (correr, saltar, zambullirse, volar por un golpe, quedar aplastado, bailar) a las animaciones de rig.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ASSETS, ANIMS } from '/js/assets.js';
import { createCharacter, animateCharacter, setHeld } from '/js/models.js';
import { setRigEnv, rigSaltear } from '/js/rig.js';
import { prepararSkins, avanzarAspecto } from '/js/aspecto.js';
import { actualizarDetalle, preparado, DETALLE } from '/js/detalle.js';
import { EQUIPO_INICIAL } from '/js/skins.js';
import { PIE, ZAMBULLIDA, GOLPEADO, LEVANTA, APLASTADO, TREPA, MOV } from './fisica.js';
import { leerModelos } from './mundo.js';
import { traerModelo } from '/juegos/comun/cdn.js';

const CLIPS = ['animaciones_caida', 'animaciones_bailes', 'animaciones_movimiento', 'animaciones_acciones'];
const ARCHIVOS = ['personaje', 'cuerpos', 'ropa', 'skins', 'cabezas', 'accesorios', ...CLIPS];   // sin cabezas ni accesorios hay trajes que quedan sin cabeza
/** Gestos: lo que se elige con los números. [nombre, clip, es baile] */
export const GESTOS = [['Saludo', 'Saludo'], ['Festejo', 'Victoria'], ['Palmas', 'Palmas', 1], ['Cumbia', 'Cumbia', 1], ['Robot', 'Robot', 1], ['Twist', 'Twist', 1], ['Disco', 'Disco', 1], ['Paso básico', 'Baile', 1]];

/** Baja todo. avanza(0 a 1). Devuelve las geometrías de los adornos. */
export async function cargarTodo(avanza) {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  let hechos = 0, adornos = null;
  const uno = async (f) => { await f(); avanza?.(++hechos / (ARCHIVOS.length + 1)); };
  await Promise.all([
    uno(async () => { adornos = leerModelos((await traerModelo(l, '/juegos/obstaculos/modelos/tropezon.glb')).scene); }),
    ...ARCHIVOS.map((n) => uno(async () => {
      const g = await traerModelo(l, `/models/${n}.glb`);
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      ASSETS[n] = g.scene; ANIMS[n] = g.animations || [];
    })),
  ]);
  for (const n of CLIPS) ANIMS.personaje.push(...ANIMS[n]);
  await preparado;
  return adornos;
}
export function prepararPersonajes(renderer) { setRigEnv(renderer, 0.6); prepararSkins(renderer); }

const PANZA = 0.72;                                   // m que baja el cuerpo acostado para apoyar la panza
const _v = new THREE.Vector3(), _eje = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class Corredor {
  constructor(escena, { id = 0, nombre = '', sk = null, color = '#ff5a5f' } = {}) {
    this.id = id; this.nombre = nombre; this.color = color;
    this.g = new THREE.Group();                      // lugar y rumbo
    this.t = new THREE.Group(); this.t.position.y = 0.9; this.g.add(this.t); // tumbo: gira por el medio del cuerpo
    this.c = createCharacter(color, { ...EQUIPO_INICIAL, ...(sk || {}) });
    setHeld(this.c, null);
    if (this.c.userData.glider) this.c.userData.glider.removeFromParent();
    this.c.position.y = -0.9; this.t.add(this.c);
    // sin la prueba de recorte por malla: el grupo entero se prende o se apaga (ver dibujar)
    escena.add(this.g);
    Object.assign(this, { x: 0, y: 0, z: 0, rumbo: 0, vel: 0, vy: 0, modo: PIE, aire: false, antes: PIE, tumbo: 0, gira: 0, gx: 0, gz: 1, aplasta: 0, estira: 0, tTrepa: 0, panza: 0, gesto: null, tGesto: 0, atraso: 0, salteo: 0, visible: true });
  }
  poner(x, y, z, rumbo) { this.x = x; this.y = y; this.z = z; this.rumbo = rumbo; }
  hacerGesto(k) { const g = GESTOS[k]; if (!g) return; this.gesto = g; this.tGesto = 0; }
  /** Un cuadro. cada: cada cuántos cuadros se anima (los lejanos, menos) */
  animar(dt, cada = 1) {
    const { g, t, c } = this;
    g.position.set(this.x, this.y, this.z); g.rotation.y = this.rumbo;
    if (this.modo !== this.antes) {
      if (this.modo === APLASTADO) this.aplasta = 1;
      if (this.modo === TREPA) this.tTrepa = 0;
      this.antes = this.modo;
    }
    // el que vuela por un golpe da vueltas; al levantarse vuelve derecho
    if (this.modo === GOLPEADO) { this.tumbo += dt * (this.aire ? 9.5 : 5); this.gira = 1; } else if (this.gira > 0) {
      const f = Math.PI * 2, r = this.tumbo - Math.round(this.tumbo / f) * f; this.tumbo = r * Math.exp(-12 * dt); this.gira = Math.abs(this.tumbo) < 0.01 ? 0 : 1;
    }
    if (this.gira) { _eje.set(-this.gz, 0, this.gx).applyAxisAngle(UP, -this.rumbo); t.quaternion.setFromAxisAngle(_eje.lengthSq() > 0.1 ? _eje.normalize() : _eje.set(1, 0, 0), -this.tumbo); } else t.quaternion.identity();
    // la zambullida que toca el piso termina de panza, acostada sobre la pendiente
    const tirado = this.modo === ZAMBULLIDA && !this.aire;
    this.panza += ((tirado ? 1 : 0) - this.panza) * Math.min(1, dt * 14);
    c.position.y = -0.9 - PANZA * this.panza; c.rotation.x = this.panza > 0.01 ? Math.max(-0.7, Math.min(0.5, Math.atan2(this.vy, Math.max(3, this.vel)))) * this.panza : 0;
    // aplastado, y el estirón de goma al saltar y al caer
    if (this.modo !== APLASTADO) this.aplasta = Math.max(0, this.aplasta - dt * 4);
    this.estira += -this.estira * Math.min(1, dt * 9);
    const a = this.aplasta * (this.modo === APLASTADO ? 1 : Math.cos((1 - this.aplasta) * 9) * this.aplasta), sy = (1 - 0.78 * Math.max(0, a)) * (1 + this.estira * 0.16), sx = (1 + 0.5 * Math.max(0, a)) * (1 - this.estira * 0.08);
    c.scale.set(sx, sy, sx);

    this.atraso += dt;
    if (++this.salteo < cada) { rigSaltear(c, dt); return; }
    this.salteo = 0;
    const d = this.atraso; this.atraso = 0;
    const x = {}; let estado = 'ground', vel = this.vel;
    if (this.modo === TREPA) { this.tTrepa += d; x.trepando = Math.min(1, 0.05 + this.tTrepa / MOV.TREPA); x.trepaAlto = 1.2; vel = 0; } else if (this.modo === ZAMBULLIDA) { estado = 'falling'; x.caida = 0.25; } else if (this.modo === GOLPEADO) { estado = 'falling'; x.caida = -0.6; } else if (this.modo === LEVANTA || this.modo === APLASTADO) vel = 0;
    else if (this.aire) { x.air = true; x.vy = this.vy; }
    if (this.gesto) {
      this.tGesto += d;
      if (vel > 0.6 || this.aire || this.modo !== PIE || (!this.gesto[2] && this.tGesto > 2.6)) this.gesto = null;
      else if (this.gesto[2]) x.dance = this.gesto[1]; else if (this.gesto[1] === 'Victoria') x.victoria = true; else x.pose = this.gesto[1];
    } else if (this.pose && estado === 'ground' && !this.aire) { if (this.pose === 'Victoria') x.victoria = true; else x.pose = this.pose; }
    animateCharacter(c, estado, vel, d, false, x);
  }
  sacar() {
    this.g.removeFromParent();
    const vistos = new Set();
    this.c.traverse((m) => { if (m.isSkinnedMesh && !vistos.has(m.skeleton)) { vistos.add(m.skeleton); m.skeleton.dispose(); } });
  }
  sombra(si) { if (this.conSombra === si) return; this.conSombra = si; this.c.traverse((o) => { if (o.isMesh) o.castShadow = si; }); }
}

const _f = new THREE.Frustum(), _pm = new THREE.Matrix4(), _b = new THREE.Sphere(new THREE.Vector3(), 1.6);
/** Anima y prepara a todos: los que no se ven se saltean, los lejanos se animan menos veces. */
export function dibujarCorredores(lista, dt, camara, renderer, calidad, propio = null) {
  avanzarAspecto(dt);
  _f.setFromProjectionMatrix(_pm.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
  DETALLE.UMBRAL_PX = calidad.nivel.umbral;
  let n = 0;
  const orden = lista.filter((q) => { _b.center.set(q.x, q.y + 1, q.z); q.d = camara.position.distanceTo(_b.center); const ve = q.visible && (q === propio || _f.intersectsSphere(_b)) && q.d < 150; q.g.visible = ve; if (!ve) rigSaltear(q.c, dt); return ve; }).sort((a, b) => a.d - b.d);
  for (const q of orden) {
    const k = q === propio ? 0 : ++n;
    q.animar(dt, q === propio ? 1 : k <= calidad.nivel.cuerpos ? 1 : k <= calidad.nivel.cuerpos * 2 ? 2 : q.d > 45 ? 4 : 3);
    q.sombra(calidad.nivel.sombra > 0 && q.d < 34);
  }
  renderer.info.render.frame++;                      // el esqueleto se vuelve a calcular aunque ya se haya dibujado en otra pasada
  actualizarDetalle(camara, renderer, orden.map((q) => q.g));
}
