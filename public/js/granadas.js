// Granadas en pantalla: el arco para apuntar, la granada volando y los rebotes. Las cuentas son las de lanzables.js, las
// mismas que hace el servidor, que es el que dice dónde explotan ('boom' e 'impulso'): acá solo se dibujan.
import * as THREE from 'three';
import { CONSUMABLES } from './items.js';
import { modeloObjeto } from './loot.js';
import { BOLA, camino, nuevaBola, pasoBola, velocidadTiro } from './lanzables.js';

const PUNTOS = 44;             // bolitas del arco
const DESPUES = 1.5;           // s que espera, ya sin moverse, a que el servidor diga que explotó

export function crearGranadas({ scene, camera, me, getWorld, sfx, sendMsg }) {
  const vivas = [];
  const _d = new THREE.Vector3(), _o = new THREE.Object3D();

  // ---------- Arco ----------
  const bolitas = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, fog: false }), PUNTOS);
  const aro = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  for (const o of [bolitas, aro]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 3; o.userData.keep = true; scene.add(o); }

  // de dónde sale (la mano levantada) y con qué velocidad, según a dónde se mira
  function salida() {
    camera.getWorldDirection(_d);
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw), alto = me.agachado ? 1.2 : 1.65;
    return { from: [me.pos.x + c * 0.35 - s * 0.35, me.pos.y + alto, me.pos.z - s * 0.35 - c * 0.35], v: velocidadTiro(_d.x, _d.y, _d.z) };
  }
  let tArco = 0;
  /** Muestra a dónde iría (c: qué se tira), o lo esconde (null). */
  function apuntar(c) {
    bolitas.visible = aro.visible = !!c;
    if (!c) { tArco = 0; return; }
    const ahora = performance.now();
    if (ahora - tArco < 45) return; // unas 20 veces por segundo alcanza
    tArco = ahora;
    const def = CONSUMABLES[c], { from, v } = salida(), { puntos, toca } = camino(getWorld(), from, v, def.tira, 2);
    const n = Math.min(PUNTOS, puntos.length);
    for (let i = 0; i < n; i++) {
      const p = puntos[Math.round(i * (puntos.length - 1) / Math.max(1, n - 1))];
      _o.position.set(p[0], p[1], p[2]);
      // más grandes cuanto más lejos, para que el final se vea igual de bien; las pegadas a la mano, chiquitas
      _o.scale.setScalar(0.05 * Math.min(1, 0.25 + i / 7) * Math.max(1, Math.min(4, _o.position.distanceTo(camera.position) / 9)));
      _o.updateMatrix();
      bolitas.setMatrixAt(i, _o.matrix);
    }
    bolitas.count = n;
    bolitas.instanceMatrix.needsUpdate = true;
    bolitas.material.color.set(def.color);
    aro.material.color.set(def.color);
    const f = puntos.at(-1);
    aro.visible = toca;
    aro.position.set(f[0], Math.max(f[1] - BOLA.RADIO, getWorld().terrainHeight(f[0], f[2])) + 0.06, f[2]);
    aro.scale.setScalar(def.tira.splash * 0.5);
  }

  // ---------- Volando ----------
  function nueva(c, from, v, { id = null, mia = false } = {}) {
    const def = CONSUMABLES[c], m = modeloObjeto({ kind: 'consumable', c }, def.color);
    const luz = new THREE.Sprite(new THREE.SpriteMaterial({ color: c === 'granada' ? '#ff5a2a' : def.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: brillo() }));
    m.add(luz);
    m.position.fromArray(from);
    scene.add(m);
    vivas.push({ id, c, mia, de: from, m, luz, b: nuevaBola(from, v, def.tira), resto: 0, giro: new THREE.Vector3(4 + Math.random() * 6, Math.random() * 4, 3), pasada: 0 });
  }
  /** Tira la que se tiene en la mano. */
  function tirar(slot, c) {
    const { from, v } = salida(), cm = (l) => l.map((n) => +n.toFixed(2));
    nueva(c, cm(from), cm(v), { mia: true });
    sfx.pinGranada?.();
    sfx.lanzar?.();
    sendMsg({ t: 'lanzar', slot, from: cm(from), v: cm(v) });
  }
  /** Mensaje 'granada': la de otro aparece; la propia ya está en el aire y solo le faltaba el número. */
  function llega(m, mia) {
    const g = mia && vivas.find((x) => x.mia && x.id === null && x.c === m.c);
    if (g) {
      g.id = m.id;
      // el servidor la corrió (salía del otro lado de una pared): se empieza de nuevo desde ahí
      if (Math.hypot(...m.from.map((n, i) => n - g.de[i])) > 0.3) g.b = nuevaBola(m.from, m.v, CONSUMABLES[m.c].tira);
      return;
    }
    nueva(m.c, m.from, m.v, { id: m.id });
    if (!mia) sfx.lanzar?.({ x: m.from[0], y: m.from[1], z: m.from[2] });
  }
  function sacar(i) { scene.remove(vivas[i].m); vivas[i].luz.material.dispose(); vivas.splice(i, 1); }
  /** El servidor avisó que explotó. */
  function exploto(id) { const i = vivas.findIndex((g) => g.id === id); if (i >= 0) sacar(i); }

  let tAntes = 0;
  function update(dt) {
    const w = getWorld(), ahora = performance.now(), real = Math.min(1, (ahora - tAntes) / 1000); // con el reloj: con pocos FPS vuela igual de rápido
    tAntes = ahora;
    for (let i = vivas.length - 1; i >= 0; i--) {
      const g = vivas[i], b = g.b;
      g.resto += real;
      let quieta = false;
      while (g.resto >= BOLA.PASO) {
        g.resto -= BOLA.PASO;
        if (b.t >= b.fin) { if ((g.pasada += BOLA.PASO) > DESPUES) break; continue; }
        const f = pasoBola(w, b);
        if (f > 2) { sfx.impacto('metal', { x: b.x, y: b.y, z: b.z }); g.giro.set(Math.random() * 12 - 6, Math.random() * 8 - 4, Math.random() * 12 - 6); }
        quieta = Math.hypot(b.vx, b.vy, b.vz) < 0.8;
      }
      if (g.pasada > DESPUES) { sacar(i); continue; }
      g.m.position.set(b.x, b.y, b.z);
      if (!quieta) { g.m.rotation.x += g.giro.x * dt; g.m.rotation.y += g.giro.y * dt; g.m.rotation.z += g.giro.z * dt; }
      // titila cada vez más rápido
      const k = b.t / b.fin, late = Math.max(0, Math.sin(b.t * (8 + 26 * k * k)));
      g.luz.material.opacity = 0.25 + 0.75 * late * (0.4 + 0.6 * k);
      g.luz.scale.setScalar(0.45 + 0.5 * late * k);
    }
  }
  const reiniciar = () => { while (vivas.length) sacar(0); apuntar(null); };
  return { apuntar, tirar, llega, exploto, update, reiniciar, vivas, salida };
}

let _brillo = null;
function brillo() {
  if (_brillo) return _brillo;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return (_brillo = new THREE.CanvasTexture(cv));
}
