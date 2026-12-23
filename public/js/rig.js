// Personaje con esqueleto y animaciones hechas en Blender (personaje.glb y animaciones_*.glb).
// Tres capas: piernas (cadera, columna baja y piernas), torso (columna alta, brazo derecho y cabeza) y brazo izquierdo.
// La locomoción mezcla varios ciclos según la velocidad con la fase sincronizada; arriba se pone la pose del arma o el
// golpe. El brazo izquierdo va con el torso, salvo en las poses que dejan esa mano libre: ahí sigue a la locomoción.
// Después del mezclador vienen las capas por código (cuerpoVivo.js): la cadera gira hacia donde se camina, el pecho
// acompaña el paso, el cuerpo se ladea en las curvas y amortigua al caer, y la columna se dobla para apuntar.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ASSETS, ANIMS } from './assets.js';
import { rotar, quatMundo, crearVida, soltarHuesos, guardarHuesos, prepararVaiven, moverVida, vidaPiernas, vidaTorso, vidaCaida, bajarCadera, vidaGolpe, noHundirPies, sacudir, ik2 } from './cuerpoVivo.js';
import { WEAPONS, CARTUCHO_ANTES, CARTUCHO_DESPUES } from './items.js';

// Locomoción: [clip, velocidad del juego donde manda (m/s), metros que avanza en una vuelta del ciclo sin patinar]
const LOCO = [['Quieto', 0, 0], ['Caminar', 1.6, 0.968], ['Trote', 3.5, 1.815], ['Correr', 6, 2.69], ['Sprint', 9.5, 3.165]];
const DE_LOCO = new Set(LOCO.filter((l) => l[2]).map((l) => l[0]));
const CADENCIA_MAX = 2.1;   // vueltas por segundo: más rápido las piernas parecen un dibujito
const PIERNAS = /^(Hips|Spine|UpperLeg[LR]|LowerLeg[LR]|Foot[LR]|Toe[LR])$/;
const BRAZO_L = /^(Shoulder|UpperArm|LowerArm|Hand|(Index|Middle|Ring|Pinky|Thumb)\d)L$/;
// poses del torso que llevan el objeto solo en la mano derecha: la izquierda se balancea con la carrera
const MANO_L_LIBRE = new Set(['SostenerPico', 'Objeto']);
const POSE_ARMA = { pico: 'SostenerPico', rifle: 'Rifle', subfusil: 'Rifle', escopeta: 'Rifle', francotirador: 'Rifle', pistola: 'Pistola', lanzacohetes: 'Lanzacohetes', tactica: 'Rifle', revolver: 'Pistola', rafaga: 'Rifle', item: 'Objeto' };
const APUNTA = { Rifle: 'RifleApunta', Pistola: 'PistolaApunta', Lanzacohetes: 'Lanzacohetes' };
// Acciones de arma (animaciones_armas.glb): pisan la pose del torso y mueven las piezas del arma con el mismo clip.
const RECARGA = { rifle: 'RecargaRifle', subfusil: 'RecargaSubfusil', pistola: 'RecargaPistola', escopeta: 'RecargaEscopeta', francotirador: 'RecargaFranco', lanzacohetes: 'RecargaCohete', tactica: 'RecargaEscopeta', revolver: 'RecargaRevolver', rafaga: 'RecargaRifle' };
const BOMBEO = { escopeta: ['BombeoEscopeta', 'BombeoEscopetaApunta'], tactica: ['BombeoEscopeta', 'BombeoEscopetaApunta'] };
const ACCIONES = new Set([...Object.values(RECARGA), ...Object.values(BOMBEO).flat()]);
const UNA_VEZ = new Set(['Abrir', 'Aterrizaje']);
const PIEZAS = ['cargador', 'cerrojo', 'bomba', 'corredera', 'cohete', 'cartucho', 'bala', 'tambor', 'martillo'];
const SALTO_APICE = 13 / 30;
// cuánto puede doblarse la columna para seguir la mira con un arma (rad, abajo / arriba): apuntando y a la cadera.
// Lo revisa tools/blender/brazos_choque.py (más allá los brazos se meten en el cuerpo o en las rodillas).
const CURVA_APUNTA = [-55 * Math.PI / 180, 65 * Math.PI / 180];
const CURVA_CADERA = [-15 * Math.PI / 180, 20 * Math.PI / 180];
const ALTO_BARRA = 2.122; // altura de las manos en el planeador
// Paracaídas (paracaidas.glb, tools/blender/paracaidas.py): su origen va entre los hombros del clip Paracaidas.
// Es el punto medio de los hombros en ese clip, 6 cm más arriba y 3 cm atrás (heroe_caida.py, ARNES), pasado a los
// ejes del juego y con la suela en y = 0.
export const ARNES = new THREE.Vector3(0, 1.596, 0.066);
const PARA_ABRE = [0.2, 0.75];   // el paracaídas sale al tirar de la manija y termina de inflarse (s desde que se abre)

let CLIPS = null;

function rigClips() {
  if (CLIPS) return CLIPS;
  const src = ANIMS.personaje;
  if (!ASSETS.personaje || !src?.length) return null;
  let skinned = false;
  ASSETS.personaje.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
  if (!skinned) return null;
  CLIPS = {};
  prepararVaiven(src);
  // las pistas de escala y casi todas las de posición son iguales a la pose de reposo: sin ellas hay un tercio de
  // trabajo por personaje (solo se corren la cadera y el hueso del arma)
  const sirve = (t) => t.name.endsWith('.quaternion') || t.name === 'Hips.position' || t.name === 'ArmaR.position';
  for (const c of src) {
    const bone = (t) => t.name.slice(0, t.name.lastIndexOf('.'));
    const capa = (t) => (PIERNAS.test(bone(t)) ? 'p' : BRAZO_L.test(bone(t)) ? 'b' : 't');
    const sub = (k) => new THREE.AnimationClip(c.name + '|' + k, c.duration, c.tracks.filter((t) => sirve(t) && capa(t) === k));
    CLIPS[c.name] = { p: sub('p'), t: sub('t'), b: sub('b'), dur: c.duration };
  }
  return CLIPS;
}

// Reflejos suaves de ambiente solo para el personaje y las armas (sin cambiar la luz del mapa): sin esto los
// materiales PBR horneados se ven apagados y la piel muy oscura.
export function setRigEnv(renderer, intensity = 0.55) {
  const tex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  for (const name of ['personaje', 'armas', 'skins']) {
    ASSETS[name]?.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m.isMeshStandardMaterial) continue;
        m.envMap = tex;
        m.envMapIntensity = intensity;
        m.needsUpdate = true;
      }
    });
  }
}

// Pone al personaje quieto en un cuadro de un baile (fotos de la tienda): solo ese clip, en la fracción k (0 a 1).
export function posarBaile(char, clip, k = 0) {
  const u = char.userData;
  const A = u.acts;
  if (!u?.rig || !A?.[clip]) return false;
  soltarHuesos(u);
  for (const n in A) {
    const a = A[n], w = n === clip ? 1 : 0;
    a.wp = a.wt = a.wb = w;
    if (w) a.clock = k * a.dur;
    const t = w ? a.clock % a.dur : 0;
    for (const c of CAPAS) poner(u, n, a, c, w, t);
  }
  u.baile = clip;
  u.prevState = 'ground';
  u.gun.visible = false;
  u.mixer.update(0);
  guardarHuesos(u);
  return true;
}

const CAPAS = ['p', 't', 'b'];
// Peso y tiempo de una capa de un clip. Las acciones se crean la primera vez que se usan y se paran al llegar a 0: con
// medio centenar de clips por tres capas, tenerlas todas andando le costaba al mezclador en cada personaje.
function poner(u, n, a, c, w, t) {
  let ac = a[c];
  if (!(w > 0)) {
    if (ac && a.on[c]) { ac.stop(); a.on[c] = false; }
    return;
  }
  if (!ac) { ac = a[c] = u.mixer.clipAction(CLIPS[n][c]); ac.timeScale = 0; }
  if (!a.on[c]) { ac.play(); ac.timeScale = 0; a.on[c] = true; }
  ac.time = t;
  ac.setEffectiveWeight(w);
}

export function hasRig() {
  return !!rigClips();
}

export function createRigCharacter(color) {
  const clips = rigClips();
  const root = new THREE.Group();
  const model = SkeletonUtils.clone(ASSETS.personaje);
  model.rotation.y = Math.PI; // en Blender mira a -Y, que en glTF es +Z; el juego mira a -Z
  // el pivote inclina todo el cuerpo (y el paracaídas) al doblar en el aire, sin tocar el giro del grupo raíz
  const pivote = new THREE.Group();
  pivote.add(model);
  root.add(pivote);
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    // esfera generosa: las poses (caída libre, planeador) salen de la pose de reposo
    o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.9);
    if (o.material.name === 'Ropa') { o.material = o.material.clone(); o.material.color.set(color); }
  });
  unirEsqueletos(model);
  const bone = (n) => model.getObjectByName(n);
  const B = { hips: bone('Hips'), pieL: bone('FootL'), pieR: bone('FootR'), musloL: bone('UpperLegL'), musloR: bone('UpperLegR'), piernaL: bone('LowerLegL'), piernaR: bone('LowerLegR'),
    dedosL: bone('ToeL'), dedosR: bone('ToeR'), spine: bone('Spine'), spine1: bone('Spine1'), spine2: bone('Spine2'), neck: bone('Neck'), head: bone('Head'), arma: bone('ArmaR'),
    brazoL: bone('UpperArmL'), brazoR: bone('UpperArmR'), codoL: bone('LowerArmL'), codoR: bone('LowerArmR'), manoL: bone('HandL'), manoR: bone('HandR') };
  const mixer = new THREE.AnimationMixer(model);
  const acts = {};
  for (const [name, c] of Object.entries(clips)) {
    acts[name] = { p: null, t: null, b: null, on: { p: false, t: false, b: false }, dur: c.dur, wp: 0, wt: 0, wb: 0, clock: Math.random() * c.dur };
  }
  // el arma cuelga de un grupo propio dentro del hueso: se cambia sin tocar el esqueleto
  // los huesos conservan los ejes de Blender: en Arma.R el cañón es +Y y arriba es +Z. Las armas vienen con el
  // cañón en -Z y arriba +Y, así que el grupo gira 90° en X.
  const gun = new THREE.Group();
  gun.rotation.x = Math.PI / 2;
  (B.arma || bone('HandR') || model).add(gun);
  const muzzle = new THREE.Object3D();
  gun.add(muzzle);
  root.userData = {
    rig: true, model, pivote, mixer, acts, B, gun, muzzle, glider: null, para: null, held: null, heldKind: null,
    phase: 0, swing: 0, golpeT: 99, recoil: 0, rx: 0, rv: 0, rs: 1, vy: 0,
    prevState: null, abrirT: 99, aterrizaT: 99, paraK: 0, banco: 0, cabeceo: 0,
    vida: crearVida(B),
  };
  return root;
}

// El GLB trae la malla en tres partes (cuerpo, ropa que se tiñe y metal) y cada una llega con su copia del esqueleto:
// si son iguales comparten una sola (se calcula y se sube a la placa una vez).
function unirEsqueletos(model) {
  let base = null;
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const s = o.skeleton;
    if (!base) { base = s; return; }
    const igual = s !== base && s.bones.length === base.bones.length && s.bones.every((b, i) => b === base.bones[i]) &&
      s.boneInverses.every((m, i) => m.elements.every((e, j) => Math.abs(e - base.boneInverses[i].elements[j]) < 1e-6));
    if (igual) o.skeleton = base;
  });
}

export function placeGlider(root, glider) {
  // la barra del planeador (0, -1, 0.1 dentro del modelo, que está 0.6 arriba en su grupo) va a las manos
  glider.position.set(0, ALTO_BARRA + 1 - 0.6, -0.1);
  root.userData.glider = glider;
  root.add(glider);
}

// Paracaídas colgado de los hombros: la vela con sus formas (Plegado, FrenoL, FrenoR) y las cuerdas de los frenos,
// que se dibujan cada cuadro desde el borde de fuga hasta cada mano.
export function placeParachute(root, para) {
  const u = root.userData;
  para.rotation.y = Math.PI;
  para.position.copy(ARNES);
  para.visible = false;
  u.pivote.add(para);
  let vela = null;
  para.traverse((o) => { if (o.isMesh && o.morphTargetDictionary && 'Plegado' in o.morphTargetDictionary) vela = o; });
  if (vela) {
    vela.frustumCulled = false;   // las formas cambian el tamaño: la caja de la malla base no alcanza
    vela.castShadow = true;
  }
  const atado = {};
  for (const l of 'LR') {
    const a = para.getObjectByName('Freno_' + l), b = para.getObjectByName('Freno_' + l + '_Tirado');
    if (a && b) atado[l] = [a.position.clone(), b.position.clone(), a.parent];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  const cuerdas = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#2a2a2c' }));
  cuerdas.frustumCulled = false;
  cuerdas.visible = false;
  root.add(cuerdas);
  u.para = { obj: para, vela, atado, cuerdas };
}

const _w = new THREE.Vector3(), _e = new THREE.Euler(), _piv = new THREE.Vector3();
const easeOutBack = (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);

function animarParacaidas(char, u, state, dt, giro, freno) {
  const P = u.para;
  const abierto = state === 'glider';
  if (abierto) u.paraK = u.abrirT >= 98 ? 1 : Math.max(0, Math.min(1, (u.abrirT - PARA_ABRE[0]) / (PARA_ABRE[1] - PARA_ABRE[0])));
  else u.paraK = Math.max(0, u.paraK - dt * 3.2);
  const k = u.paraK;
  P.obj.visible = k > 0.001;
  P.cuerdas.visible = false;
  if (!P.obj.visible) return;
  const e = abierto ? easeOutBack(k) : k * k;
  P.obj.scale.setScalar(0.25 + 0.75 * e);
  const fl = Math.min(1, freno + Math.max(0, -giro)) * k, fr = Math.min(1, freno + Math.max(0, giro)) * k;
  if (P.vela) {
    const d = P.vela.morphTargetDictionary, inf = P.vela.morphTargetInfluences;
    inf[d.Plegado] = Math.max(0, Math.min(1, 1 - e));
    if (d.FrenoL !== undefined) inf[d.FrenoL] = fl;
    if (d.FrenoR !== undefined) inf[d.FrenoR] = fr;
  }
  // cuerdas de los frenos: del borde de fuga (según cuánto se tira) a cada mano
  if (!abierto || k < 0.95 || !P.atado.L || !u.B.manoL) return;
  char.updateMatrixWorld(true);
  const pos = P.cuerdas.geometry.attributes.position;
  let i = 0;
  for (const [l, f, mano] of [['L', fl, u.B.manoL], ['R', fr, u.B.manoR]]) {
    const [a, b, padre] = P.atado[l];
    _w.lerpVectors(a, b, f);
    padre.localToWorld(_w);
    char.worldToLocal(_w);
    pos.setXYZ(i++, _w.x, _w.y, _w.z);
    mano.getWorldPosition(_w);
    char.worldToLocal(_w);
    pos.setXYZ(i++, _w.x, _w.y, _w.z);
  }
  pos.needsUpdate = true;
  P.cuerdas.visible = true;
}

const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion();
const _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _right = new THREE.Vector3();

// gira un hueso alrededor de un eje del mundo (con lo que cuelga de él) y pone al día sus matrices
function rotWorld(bone, axis, ang) {
  if (!bone || !ang) return;
  rotar(bone, axis, ang);
  bone.updateMatrixWorld(true);
}

function smooth(cur, target, k, dt) {
  return cur + (target - cur) * Math.min(1, dt * k);
}

// state: ground/falling/glider; speed: velocidad horizontal; aiming: apuntando con un arma.
// x: { air, vy, pitch, dance, caida (-1 planeo .. 1 picada), giro (-1 izq .. 1 der), freno (0..1), desliz,
//      vx, vz: velocidad en los ejes del personaje (derecha, adelante); sin eso se toma que va para adelante }
// dance: el nombre del clip del baile (skins.js clipBaile; true = 'Baile'). Al empezar un baile su clip arranca de 0
// (así la música y el baile van juntos).
export function animateRig(char, state, speed, dt, aiming, x = {}) {
  const u = char.userData;
  const A = u.acts;
  dt = Math.min(dt, 0.2);
  const arrastra = speed;
  if (x.derribado || x.reviviendo) { speed = 0; aiming = false; } // la pose va por código (caido)
  soltarHuesos(u);
  if (state === 'auto') return animarSentado(char, u, dt, x);
  const desliz = state === 'ground' && !!x.desliz && !!A.Deslizar;
  const air = state === 'ground' && !!x.air && !desliz;
  const dance = state === 'ground' && !air && !desliz && x.dance && speed < 0.5;
  const clipBaile = dance ? (typeof x.dance === 'string' && A[x.dance] ? x.dance : 'Baile') : null;
  if (clipBaile !== u.baile) {
    if (clipBaile && A[clipBaile]) A[clipBaile].clock = 0;
    u.baile = clipBaile;
  }
  const giro = x.giro || 0, freno = x.freno || 0;
  // abrir el paracaídas (desde la caída) y aterrizar: clips de una sola vez que arrancan con el cambio de estado
  if (state !== u.prevState) {
    if (state === 'glider') u.abrirT = u.prevState === 'falling' ? 0 : 99;
    if (state === 'ground' && (u.prevState === 'glider' || u.prevState === 'falling')) u.aterrizaT = 0;
    u.prevState = state;
  }
  u.abrirT += dt;
  u.aterrizaT += dt;

  // hacia dónde camina, giro de la cadera y ladeo (cuerpoVivo.js)
  const enPiso = state === 'ground' && !air;
  const armado = !!APUNTA[POSE_ARMA[u.heldKind]];
  const V = moverVida(u, char, dt, {
    speed, vx: x.vx ?? 0, vz: x.vz ?? speed, piso: enPiso, libre: !desliz && !dance,
    cuerpoEntero: speed > 7.5 && !aiming && !armado,
  });
  const caeSalto = vidaCaida(u, air, x.vy || 0, dt);

  // ---- pose base (las dos capas)
  const base = {};
  let rate = 0;
  if (state === 'falling') {
    // planeo / caída / picada según cómo cae
    const c = Math.max(-1, Math.min(1, x.caida || 0));
    if (c < 0 && A.CaidaPlaneo) { base.CaidaPlaneo = -c; base.Caida = 1 + c; }
    else if (c > 0 && A.CaidaPicada) { base.CaidaPicada = c; base.Caida = 1 - c; }
    else base.Caida = 1;
  } else if (state === 'glider') {
    if (!A.Paracaidas) base.Planear = 1;
    else if (A.Abrir && u.abrirT < A.Abrir.dur) base.Abrir = 1;
    else {
      const izq = Math.max(0, -giro) * (1 - freno), der = Math.max(0, giro) * (1 - freno);
      base.ParacaidasIzq = izq;
      base.ParacaidasDer = der;
      base.ParacaidasFreno = freno;
      base.Paracaidas = Math.max(0, 1 - izq - der - freno);
    }
  } else if (dance) base[clipBaile] = 1;
  else if (desliz) base.Deslizar = 1;
  else if (air) base.Salto = 1;
  else {
    const s = Math.max(0, speed);
    let i = 0;
    while (i < LOCO.length - 2 && s > LOCO[i + 1][1]) i++;
    const [a, pa] = LOCO[i], [b, pb] = LOCO[i + 1];
    const t = Math.min(1, (s - pa) / (pb - pa));
    base[a] = 1 - t;
    base[b] = (base[b] || 0) + t;
    // girando parado: pasitos en el lugar
    if (V.pisa > 0.01 && base.Quieto) { const w = base.Quieto * 0.6 * V.pisa; base.Quieto -= w; base.Caminar = (base.Caminar || 0) + w; }
    // la cadencia sale de lo que avanza cada ciclo: así los pies no patinan
    let wsum = 0, avance = 0;
    for (const l of LOCO) if (l[2] && base[l[0]]) { avance += base[l[0]] * l[2]; wsum += base[l[0]]; }
    if (wsum > 0) rate = Math.min(CADENCIA_MAX, s / (avance / wsum));
    if (wsum > 0 && V.pisa > 0.01) rate = Math.max(rate, 1.25 * V.pisa);
    if (V.atras) rate = -rate;
    // al tocar el piso amortigua con las rodillas (si sale corriendo, se corta)
    if (A.Aterrizaje && u.aterrizaT < A.Aterrizaje.dur) {
      const w = 1 - Math.min(1, s / 4);
      for (const n in base) base[n] *= 1 - w;
      base.Aterrizaje = w;
    }
  }
  u.phase = (u.phase + dt * rate + 1) % 1;

  // ---- pose del arma / golpe (solo torso)
  const over = {};
  if (u.swing > 0) { u.swing = 0; u.golpeT = 0; }
  u.golpeT += dt;
  const golpe = A.Golpe && u.golpeT < A.Golpe.dur && state === 'ground' && u.heldKind === 'pico';
  const acc = u.accion;
  if (acc) {
    acc.t += dt;
    if (acc.t >= acc.len || state !== 'ground' || dance) u.accion = null;
  }
  const accion = u.accion && A[u.accion.name] ? u.accion : null;
  if (golpe) over.Golpe = 1;
  else if (accion) over[accion.name] = 1;
  else if (state === 'ground' && !dance && u.heldKind && POSE_ARMA[u.heldKind]) {
    let n = POSE_ARMA[u.heldKind];
    if (aiming && APUNTA[n]) n = APUNTA[n];
    over[n] = n === 'SostenerPico' ? (air ? 0.4 : 1) : 1;
  }
  let O = 0, OL = 0;      // peso de la pose de arriba, y la parte que deja libre la mano izquierda
  for (const n in over) { O += over[n]; if (MANO_L_LIBRE.has(n)) OL += over[n]; }
  O = Math.min(1, O);
  OL = Math.min(O, OL);

  // ---- pesos con suavizado. Cada clip entra a su velocidad, así que la suma se acomoda a 1 al aplicarlos (si no, el
  // mezclador completa lo que falta con la pose de reposo y los brazos se caen un instante)
  let sp = 0, st = 0, sb = 0;
  for (const n in A) {
    const a = A[n];
    const bn = base[n] || 0, ov = over[n] || 0;
    if (!bn && !ov && !a.wp && !a.wt && !a.wb) continue;
    const tp = bn;
    const tt = bn * (1 - O) + ov;
    const tb = bn * (1 - O + OL) + (MANO_L_LIBRE.has(n) ? 0 : ov);
    const k = n === 'Golpe' || (golpe && tt === 0) ? 22 : n === 'Salto' || base.Salto || ACCIONES.has(n) || UNA_VEZ.has(n) || base.Deslizar ? 14 : 10;
    a.wp = smooth(a.wp, tp, k, dt);
    a.wt = smooth(a.wt, tt, k, dt);
    a.wb = smooth(a.wb, tb, k, dt);
    if (a.wp < 1e-3 && tp === 0) a.wp = 0;
    if (a.wt < 1e-3 && tt === 0) a.wt = 0;
    if (a.wb < 1e-3 && tb === 0) a.wb = 0;
    sp += a.wp; st += a.wt; sb += a.wb;
  }
  for (const n in A) {
    const a = A[n];
    // tiempo de cada clip
    let time = 0;
    if (a.wp > 0 || a.wt > 0 || a.wb > 0) {
      if (DE_LOCO.has(n)) time = u.phase * a.dur;
      else if (n === 'Salto') {
        const vy = x.vy || 0;
        time = vy > 0 ? (1 - Math.min(1, vy / 8.5)) * SALTO_APICE : SALTO_APICE + Math.min(1, -vy / 12) * (a.dur - SALTO_APICE - 0.01);
      } else if (n === 'Golpe') time = Math.min(u.golpeT, a.dur - 0.001);
      else if (n === 'Abrir') time = Math.min(u.abrirT, a.dur - 0.001);
      else if (n === 'Aterrizaje') time = Math.min(u.aterrizaT, a.dur - 0.001);
      else if (ACCIONES.has(n)) {
        // la acción avanza con su propio largo (el tiempo de recarga del arma); al terminar queda en el último cuadro
        if (accion && accion.name === n) a.clock = avanceAccion(accion) * a.dur;
        time = a.clock;
      } else {
        a.clock += dt;
        time = a.clock % a.dur;
      }
    }
    poner(u, n, a, 'p', a.wp / (sp || 1), time);
    poner(u, n, a, 't', a.wt / (st || 1), time);
    poner(u, n, a, 'b', a.wb / (sb || 1), time);
  }
  u.mixer.update(0);
  guardarHuesos(u);

  // ---- piezas del arma: el mismo clip en el modelo del arma, en el mismo punto del tiempo
  const W = u.weapon;
  if (W) {
    const wa = accion && W.acts[accion.name];
    if (wa) {
      if (W.cur !== wa) { W.cur?.stop(); wa.reset().play(); wa.timeScale = 0; W.cur = wa; }
      wa.time = avanceAccion(accion) * wa.getClip().duration;
      W.mixer.update(0);
    } else if (W.cur) { W.cur.stop(); W.cur = null; }
    // corredera de la pistola: atrás y adelante en cada tiro
    if (W.kick > 0) {
      W.kick = Math.max(0, W.kick - dt * 11);
      const p = W.parts.corredera;
      if (p && !W.cur) {
        const k = W.kick;
        p.position.copy(W.rest.corredera);
        p.position.z += 0.034 * (k > 0.75 ? (1 - k) / 0.25 : k / 0.75);
      }
    }
  }

  if (W?.parts.tambor && !W.cur) {
    // revólver: el martillo cae con el tiro; un momento después se amartilla y el tambor gira a la recámara siguiente
    W.tiroT = Math.min(9, W.tiroT + dt);
    const k = THREE.MathUtils.smoothstep(W.tiroT, 0.3, 0.55);
    W.parts.martillo.rotation.x = 0.55 * k;
    W.parts.tambor.rotation.z = (W.tiros - 1 + k) * Math.PI / 3;
  }

  // ---- extras: paracaídas (o el planeador viejo), arma visible
  if (u.glider) u.glider.visible = state === 'glider';
  if (u.para) animarParacaidas(char, u, state, dt, giro, freno);
  u.gun.visible = state === 'ground' && !dance;
  inclinar(u, state, giro, freno, dt);
  if (A.Deslizar && A.Deslizar.wp > 0.01 && A.Deslizar.wp < 0.99) noHundirPies(u, char);

  // ---- columna: mirar y apuntar
  if (state !== 'ground' || dance) return;
  _right.set(1, 0, 0).applyQuaternion(char.quaternion);
  const pitch = x.pitch || 0;
  const B = u.B;
  if (caeSalto > 0) {
    bajarCadera(u, char, caeSalto * (speed > 2 ? 0.09 : 0.15));
    rotar(B.spine, _right, -caeSalto * 0.1);
    rotar(B.spine1, _right, -caeSalto * 0.08);
  }
  vidaPiernas(u);
  // el pecho acompaña el paso aunque las manos estén ocupadas (apuntando, apenas)
  vidaTorso(u, DE_LOCO, (n) => A[n].wp / (sp || 1) - A[n].wt / (st || 1), u.phase, aiming ? 0.25 : 1.1);
  const armed = !!over.Rifle || !!over.RifleApunta || !!over.Pistola || !!over.PistolaApunta || !!over.Lanzacohetes ||
    (accion && accion.kind === 'fire');
  if (armed) {
    // el cañón tiene que ir adonde mira la cámara: corrige el giro y la inclinación que trae la animación
    const fuerza = aiming ? 1 : 0.55;
    quatMundo(B.arma, _q);
    _v.set(0, 1, 0).applyQuaternion(_q).applyQuaternion(_qp.copy(char.quaternion).invert()); // cañón
    if (aiming) {
      const yawErr = Math.atan2(-_v.x, -_v.z);
      rotar(B.spine1, _up, -yawErr * 0.45);
      rotar(B.spine2, _up, -yawErr * 0.55);
      quatMundo(B.arma, _q);
      _v.set(0, 1, 0).applyQuaternion(_q).applyQuaternion(_qp.copy(char.quaternion).invert());
    }
    const want = aiming ? pitch : pitch * 0.8 - 0.12;
    // la curva se reparte en toda la columna (si se doblara solo el pecho, los antebrazos se hundirían en la panza) y
    // tiene tope: más abajo las manos chocan con las rodillas al correr
    const [abajo, arriba] = aiming ? CURVA_APUNTA : CURVA_CADERA;
    const err = Math.max(abajo, Math.min(arriba, (want - Math.asin(Math.max(-1, Math.min(1, _v.y)))) * fuerza));
    rotar(B.spine, _right, err * 0.4);
    rotar(B.spine1, _right, err * 0.3);
    rotar(B.spine2, _right, err * 0.3);
  } else if (accion) {
    // recargando: el pecho se dobla poco y en toda la columna, como con el arma a la cadera (doblado como sin arma,
    // el antebrazo izquierdo se metía en los cargadores del chaleco); el resto lo hace la cabeza
    const c = Math.max(CURVA_CADERA[0], Math.min(CURVA_CADERA[1], pitch * 0.4));
    rotar(B.spine, _right, c * 0.4);
    rotar(B.spine1, _right, c * 0.3);
    rotar(B.spine2, _right, c * 0.3);
    rotar(B.neck, _right, pitch * 0.2);
    rotar(B.head, _right, pitch * 0.3);
  } else {
    // girar en +X (derecha) levanta la mirada
    rotar(B.spine1, _right, pitch * 0.18);
    rotar(B.spine2, _right, pitch * 0.22);
    // mirando abajo los brazos cuelgan en vez de seguir al pecho (si no, las manos se meten en el muslo y en los
    // bolsillos del chaleco); mirando arriba sí lo siguen
    const cuelga = -Math.min(0, pitch * 0.4);
    rotar(B.brazoL, _right, cuelga);
    rotar(B.brazoR, _right, cuelga);
    rotar(B.neck, _right, pitch * 0.2);
    rotar(B.head, _right, pitch * 0.3);
  }
  lanzar(u, B, dt, !!x.tirando);
  caido(u, char, dt, !!x.derribado, !!x.reviviendo, arrastra);
  vidaGolpe(u, dt);
  retroceso(u, B, dt, aiming);
}

// ---------- Sentado en un auto (autos.js / manejar.js) ----------
// Sobre la pose quieta se doblan las piernas (muslos adelante, rodillas abajo) y los brazos van con IK de dos huesos:
// el conductor con las manos en el volante (x.manos: dos puntos del mundo) y los pasajeros con las manos en los muslos.
// x.asiento: 0 conductor, 1 acompañante, 2 y 3 atrás.
// Altura de la cadera de la pose sentada sobre la suela (para apoyar la cola en el almohadón).
export const CADERA_SENTADO = 0.93;
const PIERNA = { 0: [1.32, -1.05, 0.22], 1: [1.42, -1.38, 0.12], 2: [1.45, -1.55, 0.1], 3: [1.45, -1.55, 0.1] };
const _t = new THREE.Vector3(), _c = new THREE.Vector3(), _a1 = new THREE.Vector3(), _fw = new THREE.Vector3(), _upS = new THREE.Vector3();

function animarSentado(char, u, dt, x) {
  const A = u.acts;
  u.prevState = 'auto';
  for (const n in A) {
    const a = A[n], w = n === 'Quieto' ? 1 : 0;
    a.wp = a.wt = a.wb = w;
    if (w) a.clock += dt;
    for (const c of CAPAS) poner(u, n, a, c, w, a.clock % a.dur);
  }
  u.accion = null;
  u.mixer.update(0);
  guardarHuesos(u);
  if (u.glider) u.glider.visible = false;
  if (u.para) animarParacaidas(char, u, 'auto', dt, 0, 0);
  u.gun.visible = false;
  inclinar(u, 'auto', 0, 0, dt);
  char.updateMatrixWorld(true);
  _right.set(1, 0, 0).applyQuaternion(char.quaternion);
  _fw.set(0, 0, -1).applyQuaternion(char.quaternion);
  _upS.set(0, 1, 0).applyQuaternion(char.quaternion);
  const m = u.model, B = u.B;
  const k = x.asiento | 0;
  const [muslo, rodilla, pie] = PIERNA[k] || PIERNA[1];
  for (const l of 'LR') {
    const abre = (l === 'L' ? -1 : 1) * 0.06;
    rotWorld(m.getObjectByName('UpperLeg' + l), _right, muslo);
    rotWorld(m.getObjectByName('UpperLeg' + l), _fw, abre);
    rotWorld(m.getObjectByName('LowerLeg' + l), _right, rodilla);
    rotWorld(m.getObjectByName('Foot' + l), _right, pie);
  }
  // espalda apoyada en el respaldo y la cabeza derecha
  rotWorld(B.spine, _right, 0.1);
  rotWorld(B.neck, _right, -0.06);
  const giro = x.giro || 0;
  for (const l of 'LR') {
    const brazo = m.getObjectByName('UpperArm' + l), ante = m.getObjectByName('LowerArm' + l), mano = m.getObjectByName('Hand' + l);
    if (!brazo || !ante || !mano) continue;
    let destino;
    if (k === 0 && x.manos) destino = x.manos[l === 'L' ? 0 : 1];
    else {
      // mano sobre el muslo, un poco antes de la rodilla
      const rod = m.getObjectByName('LowerLeg' + l);
      rod.getWorldPosition(_t);
      m.getObjectByName('UpperLeg' + l).getWorldPosition(_c);
      destino = _t.lerp(_c, 0.35).addScaledVector(_upS, 0.14).addScaledVector(_right, (l === 'L' ? 1 : -1) * 0.03);
    }
    // el codo apunta afuera y abajo
    _a1.copy(_right).multiplyScalar(l === 'L' ? -1 : 1).addScaledVector(_upS, -0.8);
    ik2(brazo, ante, mano, destino, _a1);
    if (k === 0) rotWorld(mano, _fw, (l === 'L' ? 1 : -1) * 0.25 - giro * 0.3);
  }
}

// Inclinación de todo el cuerpo: en el aire al doblar se ladea hacia la curva (en caída libre sobre la cadera, con el
// paracaídas sobre los hombros, así la vela se inclina con el cuerpo) y al frenar el paracaídas se va un poco atrás. En
// el piso se ladea sobre los pies en las curvas y al arrancar y frenar (cuerpoVivo.js).
function inclinar(u, state, giro, freno, dt) {
  let roll = 0, pitch = 0, alto = 1.0, k = 5;
  if (state === 'falling') roll = -giro * 0.55;
  else if (state === 'glider') { roll = -giro * 0.3 * u.paraK; pitch = freno * 0.14 * u.paraK; alto = ARNES.y; }
  else if (state === 'ground') { roll = u.vida.banco; pitch = u.vida.cabeceo; alto = 0; k = 20; }
  u.banco = smooth(u.banco, roll, k, dt);
  u.cabeceo = smooth(u.cabeceo, pitch, k, dt);
  u.altoGiro = smooth(u.altoGiro ?? alto, alto, 8, dt);
  if (Math.abs(u.banco) < 1e-4 && Math.abs(u.cabeceo) < 1e-4) { u.pivote.position.set(0, 0, 0); u.pivote.quaternion.identity(); return; }
  _e.set(u.cabeceo, 0, u.banco);
  u.pivote.quaternion.setFromEuler(_e);
  _piv.set(0, u.altoGiro, 0);
  u.pivote.position.copy(_piv).sub(_w.copy(_piv).applyQuaternion(u.pivote.quaternion));
}

// Derribado (en cuatro patas, arrastrándose) y levantando a un compañero (una rodilla en el piso y las manos sobre él).
// Todo por código sobre la pose quieta.
// Lleva un hueso (su largo es +Y) a la dirección (derecha, arriba, adelante) del cuerpo, con fuerza k.
const _dir = new THREE.Vector3(), _hoy = new THREE.Vector3(), _qdir = new THREE.Quaternion(), _qpad = new THREE.Quaternion(), _adelante = new THREE.Vector3();
function llevar(hueso, der, arr, ade, k) {
  if (!hueso) return;
  quatMundo(hueso, _qdir);
  _hoy.set(0, 1, 0).applyQuaternion(_qdir);
  _dir.set(0, 0, 0).addScaledVector(_right, der).addScaledVector(_up, arr).addScaledVector(_adelante, ade).normalize();
  _qdir.setFromUnitVectors(_hoy, _dir).slerp(_qpad.identity(), 1 - k);
  quatMundo(hueso.parent, _qpad);
  hueso.quaternion.premultiply(_qdir.premultiply(_hoyQ.copy(_qpad).invert()).multiply(_qpad));
}
const _hoyQ = new THREE.Quaternion();
function caido(u, char, dt, derribado, ayuda, vel) {
  const B = u.B;
  u.caidoK = smooth(u.caidoK || 0, derribado ? 1 : 0, 9, dt);
  u.ayudaK = smooth(u.ayudaK || 0, ayuda ? 1 : 0, 9, dt);
  const k = u.caidoK, a = u.ayudaK;
  if (k < 0.01 && a < 0.01) return;
  _adelante.crossVectors(_up, _right);
  if (k > 0.01) {
    u.caidoFase = (u.caidoFase || 0) + dt * (1.2 + vel * 3.4);
    const s = Math.sin(u.caidoFase), m = Math.min(1, vel / 1.2), respira = Math.sin(u.caidoFase * 1.7) * 0.03 * (1 - m);
    bajarCadera(u, char, 0.49 * k);
    rotar(B.hips, _right, -1.05 * k);
    rotar(B.hips, _up, s * 0.1 * m * k);
    rotar(B.spine1, _right, (-0.12 + respira) * k);
    for (const [muslo, pierna, pie, brazo, codo, l] of [[B.musloL, B.piernaL, B.pieL, B.brazoL, B.codoL, -1], [B.musloR, B.piernaR, B.pieR, B.brazoR, B.codoR, 1]]) {
      const p = l * s * m;
      llevar(muslo, l * 0.12, -1, 0.1 + p * 0.45, k);
      llevar(pierna, l * 0.05, -0.12 - Math.max(0, p) * 0.1, -1, k);
      rotar(pie, _right, -1.3 * k);
      llevar(brazo, l * 0.25, -1, 0.05 - p * 0.45, k);
      llevar(codo, 0, -1, 0.3 - p * 0.35, k);
    }
    rotar(B.neck, _right, 0.35 * k);
    rotar(B.head, _right, 0.4 * k);
  }
  if (a > 0.01) {
    u.caidoFase = (u.caidoFase || 0) + dt * 5;
    const s = Math.sin(u.caidoFase) * 0.08;
    bajarCadera(u, char, 0.47 * a);
    llevar(B.musloL, -0.2, 0.1, 1, a); llevar(B.piernaL, 0, -1, -0.05, a); llevar(B.pieL, -0.1, -0.35, 1, a);
    llevar(B.musloR, 0.12, -1, 0.05, a); llevar(B.piernaR, 0, -0.1, -1, a); rotar(B.pieR, _right, -1.2 * a);
    rotar(B.spine, _right, -0.35 * a); rotar(B.spine1, _right, -0.25 * a);
    rotar(B.brazoL, _right, (0.95 + s) * a); rotar(B.brazoR, _right, (0.95 - s) * a);
    rotar(B.head, _right, -0.15 * a);
  }
}

// Tirar una granada: el brazo derecho se carga arriba y atrás mientras se apunta (x.tirando) y al soltar
// (weaponAction 'lanzar') baja de golpe hacia adelante y vuelve. Va sobre la pose que haya, con el torso acompañando.
const LANZA = { DUR: 0.55, CARGA: 0.07, SUELTA: 0.24 };
function lanzar(u, B, dt, apunta) {
  u.lanzaT = Math.min(9, (u.lanzaT ?? 9) + dt);
  u.lanzaK = smooth(u.lanzaK || 0, apunta ? 1 : 0, 14, dt);
  let brazo = 2.35 * u.lanzaK, codo = 1.15 * u.lanzaK, giro = -0.3 * u.lanzaK;
  if (u.lanzaT < LANZA.DUR) {
    const t = u.lanzaT, s = THREE.MathUtils.smoothstep;
    const carga = s(t, 0, LANZA.CARGA), suelta = s(t, LANZA.CARGA, LANZA.SUELTA), vuelve = s(t, LANZA.SUELTA, LANZA.DUR);
    brazo = (2.5 * carga - 1.5 * suelta) * (1 - vuelve);
    codo = (1.1 * carga - 0.95 * suelta) * (1 - vuelve);
    giro = (-0.3 * carga + 0.65 * suelta) * (1 - vuelve);
  }
  if (Math.abs(brazo) < 1e-3 && Math.abs(giro) < 1e-3) return;
  rotar(B.spine2, _up, giro);
  rotar(B.brazoR, _right, brazo);
  if (B.codoR) rotar(B.codoR, _right, codo);
}

// Retroceso por arma: cada tiro es un impulso a un resorte amortiguado (sube rápido y vuelve con un rebote chico,
// y con las automáticas se acumula mientras se dispara). Con eso se inclina el pecho (el cañón sube), el torso gira
// un poco a un lado al azar y el arma se levanta y se va atrás en la mano. Apuntando, el cuerpo lo absorbe más.
// sube: pecho (rad), flip: arma en la mano (rad), atras: arma hacia atrás (m), giro: torso de costado (rad)
const RETRO = {
  pistola: { sube: 0.035, flip: 0.14, atras: 0.012, giro: 0.012 },
  subfusil: { sube: 0.02, flip: 0.025, atras: 0.012, giro: 0.015 },
  rifle: { sube: 0.035, flip: 0.02, atras: 0.016, giro: 0.012 },
  escopeta: { sube: 0.09, flip: 0.04, atras: 0.03, giro: 0.02 },
  francotirador: { sube: 0.11, flip: 0.035, atras: 0.035, giro: 0.015 },
  lanzacohetes: { sube: 0.07, flip: 0, atras: 0.045, giro: 0.02 },
  tactica: { sube: 0.07, flip: 0.035, atras: 0.026, giro: 0.018 },
  revolver: { sube: 0.06, flip: 0.3, atras: 0.016, giro: 0.015 },
  rafaga: { sube: 0.026, flip: 0.018, atras: 0.014, giro: 0.01 },
};
const R_W = 2 * Math.PI * 4.5, R_Z = 0.45, R_IMP = 46;   // frecuencia, amortiguación e impulso (pico ≈ 1)

function retroceso(u, B, dt, aiming) {
  if (u.recoil > 0) {                       // main.js marca el tiro con recoil = 1
    u.rv = (u.rv || 0) + R_IMP * u.recoil;
    u.rs = Math.random() < 0.5 ? -1 : 1;
    u.recoil = 0;
  }
  let x = u.rx || 0, v = u.rv || 0;
  if (x || v) {
    const n = Math.ceil(dt / 0.008), h = dt / n;
    for (let i = 0; i < n; i++) {
      v += (-R_W * R_W * x - 2 * R_Z * R_W * v) * h;
      x += v * h;
    }
    if (Math.abs(x) < 1e-4 && Math.abs(v) < 1e-3) x = v = 0;
    u.rx = x; u.rv = v;
  }
  const P = RETRO[u.heldKind];
  const k = P ? x * (aiming ? 0.7 : 1) : 0;
  if (k) {
    rotar(B.spine2, _right, k * P.sube);
    rotar(B.spine1, _up, k * P.giro * (u.rs || 1));
  }
  // el arma gira sobre el puño (el cañón sube) y retrocede en la mano
  u.gun.rotation.set(Math.PI / 2 + (P ? k * P.flip : 0), 0, 0);
  u.gun.position.set(0, 0, 0);
  if (P && k) u.gun.translateZ(k * P.atras);     // +Z del grupo = hacia atrás del cañón en el marco de Arma.R
}

// Modelo de arma colgado de la mano: piezas móviles, su posición de reposo y un mezclador para sus clips.
export function weaponRig(root, what) {
  const pre = what + '_';
  const parts = {}, rest = {};
  for (const n of PIEZAS) {
    const o = root.getObjectByName(pre + n);
    if (o) { parts[n] = o; rest[n] = o.position.clone(); }
  }
  const mixer = new THREE.AnimationMixer(root);
  const acts = {};
  for (const c of ANIMS.armas || []) {
    if (ACCIONES.has(c.name) && c.tracks.some((t) => t.name.startsWith(pre))) acts[c.name] = mixer.clipAction(c);
  }
  return { root, what, parts, rest, mixer, acts, cur: null, kick: 0, tiros: 0, tiroT: 9 };
}

// Por dónde va el clip de una acción (0 a 1). La recarga de a cartuchos (heroe_recargas.py, recarga_escopeta: 66 cuadros,
// gira el arma hasta el 6, mete uno cada 12 y vuelve desde el 54) repite la parte del medio tantas veces como cartuchos.
function avanceAccion(acc) {
  if (!acc.n) return Math.min(acc.t / acc.len, 0.999);
  const fin = acc.len - CARTUCHO_DESPUES;
  const f = acc.t < CARTUCHO_ANTES ? 6 * acc.t / CARTUCHO_ANTES
    : acc.t < fin ? 6 + 12 * (((acc.t - CARTUCHO_ANTES) / (fin - CARTUCHO_ANTES) * acc.n) % 4)
      : 54 + 12 * (acc.t - fin) / CARTUCHO_DESPUES;
  return Math.min(f / 66, 0.999);
}

// Empieza una acción del arma en la mano: 'reload' (dura lo que tarda la recarga) o 'fire' (después de un tiro).
export function rigAction(char, kind, duration = 0, aiming = false) {
  const u = char.userData;
  if (!u.rig) return;
  if (kind === 'lanzar') { u.lanzaT = 0; return; }
  const w = u.heldKind;
  const name = kind === 'reload' ? RECARGA[w] : BOMBEO[w]?.[aiming ? 1 : 0];
  if (!name || !u.acts[name]) { if (kind === 'reload') u.accion = null; return; }
  if (kind === 'fire' && u.accion?.kind === 'reload') return;
  u.accion = { name, kind, t: 0, len: duration > 0 ? duration : u.acts[name].dur };
  const c = kind === 'reload' && WEAPONS[w]?.cartucho;
  if (c) u.accion.n = Math.max(1, Math.round((u.accion.len - CARTUCHO_ANTES - CARTUCHO_DESPUES) / (c * 0.9)));
  if (kind === 'reload' && u.weapon?.parts.cohete) u.weapon.parts.cohete.visible = true;
}

export function rigStopAction(char) {
  const u = char.userData;
  if (u.accion?.kind === 'reload') u.accion = null;
}

// Un tiro: la corredera de la pistola, el tambor del revólver, el bombeo de la escopeta y el cohete que sale del tubo.
export function rigShot(char, what, aiming = false) {
  const u = char.userData;
  if (!u.rig || u.heldKind !== what) return;
  if (u.accion?.kind === 'reload') u.accion = null;    // tirar corta lo que quedaba de la recarga
  const W = u.weapon;
  if (W?.parts.corredera) W.kick = 1;
  if (W?.parts.tambor) { W.tiros++; W.tiroT = 0; }
  if (W?.parts.cohete) W.parts.cohete.visible = false;
  if (BOMBEO[what]) rigAction(char, 'fire', 0, aiming);
}

// Golpe recibido: sacude el torso hacia donde empuja (dx, dz en el mundo).
export { sacudir as rigGolpeado };

// Cuadro que no se dibuja (fuera de la pantalla o tapado): el tiempo de las acciones sigue corriendo y los avisos de una
// vez (tiro, golpe de pico) se gastan, así no aparecen atrasados cuando se lo vuelve a ver.
export function rigSaltear(char, dt) {
  const u = char.userData;
  if (!u.rig) return;
  u.golpeT += dt; u.abrirT += dt; u.aterrizaT += dt;
  if (u.swing > 0) { u.swing = 0; u.golpeT = 0; }
  u.recoil = 0;
  if (u.accion && (u.accion.t += dt) >= u.accion.len) u.accion = null;
}
