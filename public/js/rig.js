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
import { rotar, fijarRaiz, quatMundo, crearVida, soltarHuesos, guardarHuesos, prepararVaiven, moverVida, vidaPiernas, vidaPies, vidaTorso, vidaCarrera, cabezaQuieta, lineaHombros, vidaCaida, bajarCadera, vidaPiso, vidaGolpe, noHundirPies, sacudir, ik2 } from './cuerpoVivo.js';
import { moverColgantes } from './colgantes.js';
import { WEAPONS, CONSUMABLES, CARTUCHO_ANTES, CARTUCHO_DESPUES } from './items.js';

// Locomoción: [clip, velocidad del juego donde manda (m/s), metros que avanza en una vuelta del ciclo sin patinar].
// Los metros salen de tools/blender/heroe_movimiento.py (Ciclo.metros).
const LOCO = [['Quieto', 0, 0], ['Caminar', 1.6, 1.535], ['Trote', 3.5, 2.303], ['Correr', 7, 4.301], ['Sprint', 9.5, 4.802]];
const LOCO_AGACHADO = [['Agachado', 0, 0], ['AgachadoCaminar', 3.5, 1.902]];
const LOCO_DERRIBADO = [['Derribado', 0, 0], ['DerribadoGatear', 0.9, 0.672]];
// Hacia los costados y para atrás las piernas usan otros clips, uno cada 60° visto desde la cadera, con la misma fase y el
// mismo tiempo de apoyo que el de frente (heroe_movimiento.py, CicloRumbo): { frente: [seis clips], [metros de cada uno] }.
const seis = (n, frente, lado, atras) => [[n, n + 'Der', n + 'AtrasDer', n + 'Atras', n + 'AtrasIzq', n + 'Izq'], [frente, lado, atras, atras, atras, lado]];
const RUMBOS = { Trote: seis('Trote', 2.303, 2.121, 1.758), Correr: seis('Correr', 4.301, 3.925, 3.441), AgachadoCaminar: seis('Agachado', 1.902, 1.587, 1.435) };
RUMBOS.AgachadoCaminar[0][0] = 'AgachadoCaminar';
RUMBOS.Caminar = [['Caminar', ...RUMBOS.Trote[0].slice(1)], [1.535, ...RUMBOS.Trote[1].slice(1)]];
RUMBOS.Sprint = [['Sprint', ...RUMBOS.Correr[0].slice(1)], [4.802, ...RUMBOS.Correr[1].slice(1)]];
const MARCHA_DE = {};       // de qué ciclo de frente es cada clip de piernas
for (const n of ['Caminar', 'Sprint', 'Trote', 'Correr', 'AgachadoCaminar']) for (const r of RUMBOS[n][0]) MARCHA_DE[r] = n;
const DE_LOCO = new Set([...[...LOCO, ...LOCO_AGACHADO, ...LOCO_DERRIBADO].filter((l) => l[2]).map((l) => l[0]), ...Object.keys(MARCHA_DE)]);
// Cómo se lleva cada cosa al correr a fondo: van con la misma fase que Sprint
const AL_CORRER = { Rifle: 'RifleSprint', Pistola: 'PistolaSprint', Lanzacohetes: 'LanzacohetesSprint', LanzacohetesCadera: 'LanzacohetesSprint', SostenerPico: 'PicoSprint' };
const CON_FASE = new Set([...DE_LOCO, ...Object.values(AL_CORRER)]);
const CADENCIA_MAX = 2.3;   // vueltas por segundo: más rápido las piernas parecen un dibujito
const PIERNAS = /^(Hips|Spine|UpperLeg[LR]|LowerLeg[LR]|Foot[LR]|Toe[LR])$/;
const BRAZO_L = /^(Shoulder|UpperArm|LowerArm|Hand|(Index|Middle|Ring|Pinky|Thumb)\d)L$/;
// poses del torso que llevan el objeto solo en la mano derecha: la izquierda se balancea con la carrera
const MANO_L_LIBRE = new Set(['SostenerPico', 'Objeto', 'PicoSprint', 'PistolaSprint', 'LanzacohetesSprint']);
const POSE_ARMA = { pico: 'SostenerPico', rifle: 'Rifle', subfusil: 'Rifle', escopeta: 'Rifle', francotirador: 'Rifle', pistola: 'Pistola', lanzacohetes: 'Lanzacohetes', tactica: 'Rifle', revolver: 'Pistola', rafaga: 'Rifle', item: 'Objeto', plano: 'PlanoSostener' };
const APUNTA = { Rifle: 'RifleApunta', Pistola: 'PistolaApunta', Lanzacohetes: 'Lanzacohetes' };
// De la cadera a la mira: s que tarda en levantar y en bajar el arma. Sube rápido y se asienta; baja más blando.
const SUBE_MIRA = 0.17, BAJA_MIRA = 0.26, PUNTERIA = new Set(['Rifle', 'RifleApunta', 'Pistola', 'PistolaApunta', 'Lanzacohetes', 'LanzacohetesCadera']);
// Acciones de arma (animaciones_armas.glb): pisan la pose del torso y mueven las piezas del arma con el mismo clip.
const RECARGA = { rifle: 'RecargaRifle', subfusil: 'RecargaSubfusil', pistola: 'RecargaPistola', escopeta: 'RecargaEscopeta', francotirador: 'RecargaFranco', lanzacohetes: 'RecargaCohete', tactica: 'RecargaEscopeta', revolver: 'RecargaRevolver', rafaga: 'RecargaRifle' };
const BOMBEO = { escopeta: ['BombeoEscopeta', 'BombeoEscopetaApunta'], tactica: ['BombeoEscopeta', 'BombeoEscopetaApunta'] };
const ACCIONES = new Set([...Object.values(RECARGA), ...Object.values(BOMBEO).flat()]);
const UNA_VEZ = new Set(['Abrir', 'Aterrizaje', 'FrenaDer', 'FrenaIzq', 'Rodada', 'CaeFuerte']);
const CAE_ALTO = 14.5, RUEDA = 1.2;      // m/s de caída para rodar o clavar una rodilla (unos 4 m); velocidad del clip de rodar
// Sacar lo que se pone en la mano (termina justo en el primer cuadro de la pose). Dura lo que tarda en poder tirar.
const SACAR = { Rifle: 'SacarLargo', Pistola: 'SacarCorto', SostenerPico: 'SacarPico', Lanzacohetes: 'SacarTubo' };
// Curarse: el clip se estira a lo que tarda el objeto; el del botiquín se repite.
const USAR = { frasco: 'BeberFrasco', bidon: 'BeberBidon', venda: 'Vendar', botiquin: 'Botiquin' };
// Gestos sueltos de weaponAction: [clip, segundos (0 = lo que dura)]
const GESTOS = { colocar: ['PlanoColocar', 0], lanzar: ['Lanzar', 0], agarrar: ['Agarrar', 0] };
// Clips que no corren solos: el tiempo lo pone quien los dispara y al irse quedan en el cuadro en que estaban
const CON_CUERDA = new Set([...ACCIONES, ...UNA_VEZ, ...Object.values(SACAR), 'BeberFrasco', 'BeberBidon', 'Vendar', 'PlanoColocar', 'Lanzar', 'Agarrar', 'Golpe', 'GolpeA', 'GolpeB',
  'GolpeFinA', 'GolpeFinB', 'Eliminado', 'EliminadoAtras', 'Saludo', 'Senalar', 'Fidget1', 'Fidget2', 'Trepar', 'Salto', 'SaltoIzq']);
// Con estos el cuerpo entero está ocupado: lo de la mano no se ve
const SIN_NADA = new Set(['Rodada', 'Trepar', 'Nadar', 'NadarQuieto', 'Derribado', 'DerribadoGatear', 'Reviviendo', 'AbrirCofre', 'Eliminado', 'EliminadoAtras', 'Posa1', 'Saludo', 'Victoria']);
// Velocidad con la que entra cada clip (1/s); lo que no está entra a 10
const ENTRA = { Golpe: 22, GolpeA: 26, GolpeB: 26, GolpeFinA: 22, GolpeFinB: 22, Salto: 14, SaltoIzq: 14, FrenaDer: 22, FrenaIzq: 22, Rodada: 30, CaeFuerte: 22, Trepar: 20, Eliminado: 25, EliminadoAtras: 25, PlanoColocar: 25, Lanzar: 25, Agarrar: 18, Deslizar: 14, Abrir: 14, Aterrizaje: 14 };
for (const n of ACCIONES) ENTRA[n] = 14;
for (const n of Object.values(SACAR)) ENTRA[n] = 22;
// Golpe de pico: el filo llega a los 0,21 s del clip. Se adelanta la bajada (llega a los 0,12 s) y se estira la vuelta,
// así el golpe se ve casi cuando se aprieta. Encadenados se alternan A y B: cada uno termina donde empieza el otro.
const GOLPE = { DUR: 0.5, CLIP: 0.208, PEGA: 0.12, VUELVE: 0.25 };
const tiempoGolpe = (t) => (t < GOLPE.PEGA ? (t / GOLPE.PEGA) * GOLPE.CLIP : GOLPE.CLIP + ((t - GOLPE.PEGA) / (GOLPE.DUR - GOLPE.PEGA)) * (0.5 - GOLPE.CLIP));
const ESPERA = [9, 16];      // segundos quieto hasta un gesto de espera (mínimo, máximo)
const PIEZAS = ['cargador', 'cerrojo', 'bomba', 'corredera', 'cohete', 'cartucho', 'bala', 'tambor', 'martillo'];
const SALTO_APICE = 13 / 24;   // segundos: 13 cuadros a 24 por segundo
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

// Los ciclos de pasos no pasan por el mezclador de three.js en las piernas: van medidos en PASOS muestras y se mezclan acá.
// De costado y a media velocidad son cuatro a la vez, y con el mezclador costaban el doble.
const PASOS = 32, HUESOS_P = ['Hips', 'Spine', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'FootL', 'FootR', 'ToeL', 'ToeR'], LARGO_P = HUESOS_P.length * 4 + 3;
const CICLOS = {};
function medirCiclo(clip) {
  const out = new Float32Array(PASOS * LARGO_P), v = new Float32Array(4);
  const llenar = (pista, reposo, j, n) => {
    const tr = clip.tracks.find((t) => t.name === pista), it = tr?.createInterpolant(v);
    for (let i = 0; i < PASOS; i++) {
      const q = tr ? it.evaluate((i / PASOS) * clip.duration) : reposo;
      // todos los giros del mismo lado que el reposo: así se promedian sin mirar el signo
      const s = n === 4 && q[0] * reposo[0] + q[1] * reposo[1] + q[2] * reposo[2] + q[3] * reposo[3] < 0 ? -1 : 1;
      for (let k = 0; k < n; k++) out[i * LARGO_P + j + k] = q[k] * s;
    }
  };
  HUESOS_P.forEach((h, k) => llenar(h + '.quaternion', ASSETS.personaje.getObjectByName(h).quaternion.toArray(), k * 4, 4));
  llenar('Hips.position', ASSETS.personaje.getObjectByName('Hips').position.toArray(), HUESOS_P.length * 4, 3);
  return out;
}
const _mz = new Float32Array(LARGO_P);
// Pone las piernas en la mezcla de ciclos de esta fase; parte: cuánto pesan contra lo que dejó el mezclador (0 a 1).
function ponerCiclos(u, vivos, sp, parte) {
  const f = u.phase * PASOS, i = Math.floor(f) % PASOS, t = f - Math.floor(f), a0 = i * LARGO_P, b0 = ((i + 1) % PASOS) * LARGO_P;
  _mz.fill(0);
  for (const n of vivos) {
    const C = CICLOS[n], w = u.acts[n].wp / sp / parte;
    if (!C || !(w > 0)) continue;
    const wa = w * (1 - t), wb = w * t;
    for (let j = 0; j < LARGO_P; j++) _mz[j] += C[a0 + j] * wa + C[b0 + j] * wb;
  }
  const H = u.pasos;
  for (let k = 0; k < H.length; k++) {
    const q = H[k].quaternion, j = k * 4;
    let x = _mz[j], y = _mz[j + 1], z = _mz[j + 2], w = _mz[j + 3];
    const l = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
    _q.set(x / l, y / l, z / l, w / l);
    if (parte > 0.999) q.copy(_q); else q.slerp(_q, parte);
  }
  const j = H.length * 4;
  _v.set(_mz[j], _mz[j + 1], _mz[j + 2]);
  if (parte > 0.999) H[0].position.copy(_v); else H[0].position.lerp(_v, parte);
}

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
    if (DE_LOCO.has(c.name)) CICLOS[c.name] = medirCiclo(c);
    CLIPS[c.name] = { p: sub('p'), t: sub('t'), b: sub('b'), dur: c.duration };
  }
  return CLIPS;
}

// Reflejos suaves de ambiente solo para el personaje y las armas (sin cambiar la luz del mapa): sin esto los
// materiales PBR horneados se ven apagados y la piel muy oscura.
export function setRigEnv(renderer, intensity = 0.55) {
  const tex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  for (const name of ['personaje', 'armas', 'skins', 'cabezas', 'accesorios', 'ropa']) {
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
    if (w) { a.clock = k * a.dur; u.vivos.add(n); }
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

const sinAviso = () => {};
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
  });
  unirEsqueletos(model);
  // cada vez que se escribe el giro de un hueso three.js recalcula sus ángulos (bone.rotation), que acá nadie lee: era un
  // quinto de lo que cuesta un personaje
  model.traverse((o) => { if (o.isBone) o.quaternion._onChange(sinAviso); });
  const bone = (n) => model.getObjectByName(n);
  const B = { hips: bone('Hips'), pieL: bone('FootL'), pieR: bone('FootR'), musloL: bone('UpperLegL'), musloR: bone('UpperLegR'), piernaL: bone('LowerLegL'), piernaR: bone('LowerLegR'),
    dedosL: bone('ToeL'), dedosR: bone('ToeR'), spine: bone('Spine'), spine1: bone('Spine1'), spine2: bone('Spine2'), neck: bone('Neck'), head: bone('Head'), arma: bone('ArmaR'),
    brazoL: bone('UpperArmL'), brazoR: bone('UpperArmR'), manoL: bone('HandL'), manoR: bone('HandR') };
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
    vivos: new Set(), sprintK: 0, golpeLado: 'B', usoT: 0, usoDe: null, quietoT: 0, gesto: null, prox: ESPERA[0] + Math.random() * (ESPERA[1] - ESPERA[0]), elim: null, poseT: 0, poseDe: null,
    phase: 0, swing: 0, golpeT: 99, recoil: 0, rx: 0, rv: 0, rs: 1, vy: 0, ruedaT: 99, caeFT: 99, saltoDe: null, apunta: false, apT: 9, apK: 0, apDe: 0, aire: Math.random() * 6, rc: 0, rcv: 0,
    prevState: null, abrirT: 99, aterrizaT: 99, paraK: 0, banco: 0, cabeceo: 0,
    vida: crearVida(B), pasos: HUESOS_P.map(bone), cabezaReposo: B.head ? quatMundo(B.head, new THREE.Quaternion()).invert() : new THREE.Quaternion(),
    hombros: new THREE.Vector3(1, 0, 0).applyQuaternion(quatMundo(B.spine2, new THREE.Quaternion()).invert()),
  };
  return root;
}

// Si el GLB trae la malla en varias partes, cada una llega con su copia del esqueleto: si son iguales comparten una sola
// (se calcula y se sube a la placa una vez).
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

// state: ground/falling/glider/auto/eliminado; speed: velocidad horizontal; aiming: apuntando con un arma.
// x: { air, vy, pitch, dance, caida (-1 planeo .. 1 picada), giro (-1 izq .. 1 der), freno (0..1), desliz,
//      vx, vz: velocidad en los ejes del personaje (derecha, adelante); sin eso se toma que va para adelante
//      agachado, nada, trepando (0..1; 0 = no) y trepaAlto (m), derribado, reviviendo, abreCofre
//      usando: 'venda' | 'botiquin' | 'frasco' | 'bidon', edita (una construcción), tirando (apunta una granada)
//      suelo: (x, z, y) → altura del piso (solo los de cerca: acomoda los pies en pendientes y escaleras)
//      victoria, pose: un clip de cuerpo entero para el menú (Posa1, Posa2, Posa3, Saludo, Senalar) }
// dance: el nombre del clip del baile (skins.js clipBaile; true = 'Baile'). Al empezar un baile su clip arranca de 0
// (así la música y el baile van juntos).
const suave01 = THREE.MathUtils.smoothstep;
const base = {}, over = {}, pies = {}, marcha = {};
const limpiar = (o) => { for (const n in o) delete o[n]; };
// Reparte el peso entre los dos ciclos vecinos de la tabla según la velocidad y, si no va derecho, entre los dos rumbos
// vecinos (V.rumbo, cuerpoVivo.js); devuelve cuántos metros avanza la mezcla en una vuelta. Los pesos salen de sumar los
// avances como vectores: el pie apoyado va justo para atrás de donde se mueve el cuerpo y no patina.
const dir = { a: 0, b: 0, wa: 1 };
function mezclarLoco(tabla, s, quieto, V = null, A = null) {
  const ang = V ? V.rumbo : 0;
  dir.a = dir.b = 0; dir.wa = 1;
  const lado = Math.abs(ang) > 0.03 && !!A?.TroteDer;
  // de costado y para atrás se va más lento (movimiento.js), pero es la misma marcha
  if (lado) s /= 0.9 + 0.1 * Math.cos(V.ang);
  let i = 0;
  while (i < tabla.length - 2 && s > tabla[i + 1][1]) i++;
  const [a, pa, ma] = tabla[i], [b, pb, mb] = tabla[i + 1];
  let t = Math.min(1, (s - pa) / (pb - pa));
  if (ma) t = suave01(t, 0.12, 0.88);       // cerca de un ciclo, ese solo
  if (a !== tabla[0][0]) base[a] = 1 - t; else base[quieto] = 1 - t;
  base[b] = (base[b] || 0) + t;
  if (!lado) return (1 - t) * ma + t * mb;
  const g = ang / (Math.PI / 3), ia = Math.floor(g), f = (g - ia) * Math.PI / 3, k = (ia + 6) % 6, l = (k + 1) % 6;
  const Ra = RUMBOS[a]?.[1], Rb = RUMBOS[b][1];
  const q = Ra ? t : 1, da = (1 - q) * (Ra ? Ra[k] : 0) + q * Rb[k], db = (1 - q) * (Ra ? Ra[l] : 0) + q * Rb[l];
  const pa2 = db * Math.sin(Math.PI / 3 - f), pb2 = da * Math.sin(f);
  dir.a = k; dir.b = l; dir.wa = pa2 / (pa2 + pb2);
  if (dir.wa > 0.97) dir.wa = 1; else if (dir.wa < 0.03) dir.wa = 0;
  const x = dir.wa * da + (1 - dir.wa) * db * 0.5, y = (1 - dir.wa) * db * 0.866;
  return Math.hypot(x, y) * (Ra ? 1 : t);
}
const con = (A, n, seg) => { if (A[n]) A[n].clock = Math.max(0, Math.min(seg, A[n].dur - 0.001)); };

export function animateRig(char, state, speed, dt, aiming, x = {}) {
  animar(char, state, speed, dt, aiming, x);
  fijarRaiz(null);
  const u = char.userData;
  if (u.blandos?.length) moverColgantes(u, char, Math.min(dt, 0.2), state === 'auto');
}
function animar(char, state, speed, dt, aiming, x) {
  const u = char.userData;
  const A = u.acts;
  dt = Math.min(dt, 0.2);
  soltarHuesos(u);
  if (state === 'auto') { animarSentado(char, u, dt, x); return; }
  const piso = state === 'ground';
  const s = Math.max(0, speed);
  // lo que ocupa el cuerpo entero, del que manda más al que manda menos
  const elim = state === 'eliminado' ? u.elim : null;
  const trepa = piso && x.trepando > 0 && !!A.Trepar;
  const derribado = piso && !trepa && !!x.derribado && !!A.Derribado;
  const nada = piso && !trepa && !derribado && !!x.nada && !!A.Nadar;
  const desliz = piso && !trepa && !derribado && !nada && !!x.desliz && !!A.Deslizar;
  const air = piso && !!x.air && !desliz && !trepa && !derribado && !nada;
  const libre = piso && !trepa && !derribado && !nada && !desliz && !air;
  const dance = libre && x.dance && speed < 0.5;
  const clipBaile = dance ? (typeof x.dance === 'string' && A[x.dance] ? x.dance : 'Baile') : null;
  if (clipBaile !== u.baile) {
    if (clipBaile && A[clipBaile]) A[clipBaile].clock = 0;
    u.baile = clipBaile;
  }
  const revive = libre && !dance && !!x.reviviendo && !!A.Reviviendo;
  const cofre = libre && !dance && !revive && !!x.abreCofre && !!A.AbrirCofre;
  const gana = libre && !dance && x.victoria && A.Victoria ? (u.heldKind === 'pico' ? 'VictoriaPico' : 'Victoria') : null;
  const pose = libre && !dance && x.pose && A[x.pose] ? x.pose : null;
  if (pose !== u.poseDe) { u.poseDe = pose; u.poseT = 0; }
  const quieta = gana || pose || (cofre ? 'AbrirCofre' : revive ? 'Reviviendo' : null);
  // caer de alto: corriendo rueda y sigue; parado, una rodilla al piso. Apuntar, pegar o saltar lo cortan
  const caeSalto = vidaCaida(u, air, x.vy || 0, dt);
  if (u.vida.cayo > CAE_ALTO && libre && !x.agachado && A.Rodada) { if (s > 4 && !aiming && (x.vz ?? s) > s * 0.5) u.ruedaT = 0; else if (s < 3) u.caeFT = 0; }
  if (u.vida.cayo && u.saltoDe && s > 2) u.phase = u.saltoDe === 'Salto' ? 0.5 : 0;      // cae con el pie que iba adelante
  u.ruedaT += dt; u.caeFT += dt;
  if (!libre || aiming || u.swing > 0 || s < 2) u.ruedaT = 99;
  if (!libre) u.caeFT = 99;
  const rueda = u.ruedaT * RUEDA < (A.Rodada?.dur || 0);
  const ocupado = !!(rueda || elim || trepa || derribado || dance || quieta || (nada && !aiming));
  const agachado = libre && !!x.agachado && !!A.Agachado && !dance && !quieta;
  const giro = x.giro || 0, freno = x.freno || 0;
  // abrir el paracaídas (desde la caída) y aterrizar: clips de una sola vez que arrancan con el cambio de estado
  if (state !== u.prevState) {
    if (state === 'glider') u.abrirT = u.prevState === 'falling' ? 0 : 99;
    if (piso && (u.prevState === 'glider' || u.prevState === 'falling')) u.aterrizaT = 0;
    u.prevState = state;
  }
  u.abrirT += dt;
  u.aterrizaT += dt;

  // hacia dónde camina, giro de la cadera y ladeo (cuerpoVivo.js)
  const enPiso = piso && !air;
  let poseArma = POSE_ARMA[u.heldKind];
  if (poseArma === 'Lanzacohetes' && !aiming && !agachado && A.LanzacohetesCadera) poseArma = 'LanzacohetesCadera';
  const armado = !!APUNTA[POSE_ARMA[u.heldKind]];
  const V = moverVida(u, char, dt, {
    speed: ocupado && !nada ? 0 : speed, vx: x.vx ?? 0, vz: x.vz ?? speed, piso: enPiso, libre: !desliz && !ocupado && !nada,
    cuerpoEntero: speed > 7.5 && !aiming && !armado,
  });

  // ---- pose base (las tres capas)
  limpiar(base); limpiar(over);
  let rate = 0;
  dir.a = dir.b = 0;
  if (elim) {
    elim.t += dt;
    base[elim.clip] = 1;
    con(A, elim.clip, elim.t);
  } else if (state === 'falling') {
    // planeo / caída / picada según cómo cae
    const c = Math.max(-1, Math.min(1, x.caida || 0));
    if (c < 0 && A.CaidaPlaneo) { base.CaidaPlaneo = -c; base.Caida = 1 + c; }
    else if (c > 0 && A.CaidaPicada) { base.CaidaPicada = c; base.Caida = 1 - c; }
    else base.Caida = 1;
  } else if (state === 'glider') {
    if (!A.Paracaidas) base.Planear = 1;
    else if (A.Abrir && u.abrirT < A.Abrir.dur) { base.Abrir = 1; con(A, 'Abrir', u.abrirT); }
    else {
      const izq = Math.max(0, -giro) * (1 - freno), der = Math.max(0, giro) * (1 - freno);
      base.ParacaidasIzq = izq;
      base.ParacaidasDer = der;
      base.ParacaidasFreno = freno;
      base.Paracaidas = Math.max(0, 1 - izq - der - freno);
    }
  } else if (trepa) {
    // el clip va con lo que falta subir: las manos quedan en el borde (el recorrido es el de movimiento.js, pasoTrepar)
    const k = Math.min(1, x.trepando), falta = (x.trepaAlto || 1.2) * (1 - suave01(k / 0.72, 0, 1));
    base.Trepar = 1;
    con(A, 'Trepar', (0.82 * Math.max(0, 1 - falta / 1.2) + 0.18 * suave01((k - 0.4) / 0.6, 0, 1)) * A.Trepar.dur);
    u.phase = 0;            // termina en el primer paso del trote
  } else if (derribado) rate = Math.min(1.9, s / (mezclarLoco(LOCO_DERRIBADO, s, 'Derribado') || 1));
  else if (nada) { const k = Math.min(1, s / 2.5); base.Nadar = k; base.NadarQuieto = 1 - k; }
  else if (dance) base[clipBaile] = 1;
  else if (quieta) {
    base[quieta] = 1;
    if (pose) { u.poseT += dt; if (CON_CUERDA.has(pose)) con(A, pose, u.poseT); }
  } else if (rueda) { base.Rodada = 1; con(A, 'Rodada', u.ruedaT * RUEDA); }
  else if (desliz) base.Deslizar = 1;
  else if (air) {
    // empuja el pie que está atrás y sube la otra rodilla
    if (!u.saltoDe) u.saltoDe = s > 1.5 && A.SaltoIzq && u.phase > 0.4 && u.phase < 0.9 ? 'SaltoIzq' : 'Salto';
    base[u.saltoDe] = 1;
    const vy = x.vy || 0;
    con(A, u.saltoDe, vy > 0 ? (1 - Math.min(1, vy / 8.5)) * SALTO_APICE : SALTO_APICE + Math.min(1, -vy / 12) * (A.Salto.dur - SALTO_APICE - 0.01));
  } else {
    const quieto = agachado ? 'Agachado' : armado && A.QuietoArma ? 'QuietoArma' : 'Quieto', paso = agachado ? 'AgachadoCaminar' : 'Caminar';
    // la cadencia sale de lo que avanza cada ciclo: así los pies no patinan
    const metros = mezclarLoco(agachado ? LOCO_AGACHADO : LOCO, s, quieto, V, A);
    if (metros > 0) rate = Math.min(CADENCIA_MAX, s / metros);
    // al tocar el piso amortigua con las rodillas (si sale corriendo, se corta)
    if (A.Aterrizaje && u.aterrizaT < A.Aterrizaje.dur) {
      const w = 1 - Math.min(1, s / 4);
      for (const n in base) base[n] *= 1 - w;
      base.Aterrizaje = w;
      con(A, 'Aterrizaje', u.aterrizaT);
    } else if (!agachado) {
      // caída de alto parado, o frenada a la carrera (si vuelve a moverse, se corta)
      const cae = A.CaeFuerte && u.caeFT < A.CaeFuerte.dur, n = cae ? 'CaeFuerte' : V.frenaIzq ? 'FrenaIzq' : 'FrenaDer', t = cae ? u.caeFT : V.frenaT;
      const w = !A[n] || t >= A[n].dur ? 0 : cae ? 1 - Math.min(1, s / 3) : (1 - suave01(t, 0.3, A[n].dur)) * (t < 0.07 ? 1 : 1 - suave01(s, 2, 4.5));
      if (w > 0) { for (const m in base) base[m] *= 1 - w; base[n] = w; con(A, n, t); }
    }
  }
  if (!air) u.saltoDe = null;
  u.phase = (u.phase + dt * rate + 1) % 1;

  // ---- cuánto está levantada el arma (0 cadera, 1 mira), por tiempo y con curva
  if (!!aiming !== u.apunta) { u.apunta = !!aiming; u.apT = 0; u.apDe = u.apK; }
  u.apT += dt;
  { const t = Math.min(1, u.apT / (u.apunta ? SUBE_MIRA : BAJA_MIRA)), e = u.apunta ? 1 - (1 - t) * (1 - t) * (1 - t) : t * t * (3 - 2 * t); u.apK = u.apDe + ((u.apunta ? 1 : 0) - u.apDe) * e; }

  // ---- pose del arma / golpe (torso y brazo izquierdo)
  const manos = piso && !ocupado;       // las manos están para lo que se lleva
  if (u.swing > 0) {
    u.swing = 0;
    u.golpeLado = u.golpeT < GOLPE.DUR + GOLPE.VUELVE && u.golpeLado === 'A' ? 'B' : 'A';
    u.golpeT = 0;
  }
  u.golpeT += dt;
  const conPico = manos && u.heldKind === 'pico' && !!A.GolpeA;
  const golpe = conPico && u.golpeT < GOLPE.DUR ? 'Golpe' + u.golpeLado : conPico && u.golpeT < GOLPE.DUR + GOLPE.VUELVE ? 'GolpeFin' + u.golpeLado : null;
  const acc = u.accion;
  if (acc) {
    acc.t += dt;
    if (acc.t >= acc.len || !manos || (golpe && acc.kind === 'saca') || (aiming && acc.kind === 'saca' && acc.t > acc.len * 0.6)) u.accion = null;
  }
  const accion = u.accion && A[u.accion.name] ? u.accion : null;
  // correr a fondo: el arma se lleva cruzada, el pico atrás. Entra de a poco con la velocidad
  const correr = manos && libre && !agachado && !aiming && !golpe && !accion && Math.abs(V.ang) < 1.2 ? (u.heldKind === 'pico' ? suave01(s, 4.2, 6.2) : suave01(s, 7.6, 8.9)) : 0;
  u.sprintK = smooth(u.sprintK, correr, 9, dt);
  const usa = manos && USAR[x.usando] && A[USAR[x.usando]] ? x.usando : null;
  if (usa !== u.usoDe) { u.usoDe = usa; u.usoT = 0; ponerObjeto(u, usa); }
  if (golpe) {
    over[golpe] = 1;
    con(A, golpe, golpe.startsWith('GolpeFin') ? u.golpeT - GOLPE.DUR : tiempoGolpe(u.golpeT));
    // parado pega con todo el cuerpo; caminando las piernas siguen con lo suyo
    const w = libre && !agachado ? 1 - suave01(s, 0.3, 2) : 0;
    if (w > 0) { for (const n in base) base[n] *= 1 - w; base[golpe] = w; }
  } else if (accion) {
    over[accion.name] = 1;
    A[accion.name].clock = avanceAccion(accion) * A[accion.name].dur;   // con su propio largo; al terminar queda en el último cuadro
  } else if (usa) {
    const n = USAR[usa];
    u.usoT += dt;
    over[n] = 1;
    if (CON_CUERDA.has(n)) con(A, n, (u.usoT / (CONSUMABLES[usa]?.time || A[n].dur)) * A[n].dur);
  } else if (manos && x.tirando && A.LanzarApunta) over.LanzarApunta = 1;
  else if (manos && u.heldKind === 'plano' && x.edita && A.PlanoEditar) over.PlanoEditar = 1;
  else if (manos && poseArma && A[poseArma]) {
    const n = poseArma, m = APUNTA[POSE_ARMA[u.heldKind]];
    if (m && u.apK > 0) over[m] = u.apK;
    const k = AL_CORRER[n] && A[AL_CORRER[n]] ? u.sprintK : 0;
    const resto = m ? 1 - u.apK : 1;
    if (resto > 0) over[n] = (over[n] || 0) + (n === 'SostenerPico' && air ? 0.4 : 1) * (1 - k) * resto;
    if (k > 0.001 && resto > 0) over[AL_CORRER[n]] = k * resto;
  }
  // esperando un rato largo sin arma: un gesto suelto
  if (libre && !ocupado && !agachado && s < 0.1 && !aiming && !golpe && !accion && !usa && !V.girando && !x.tirando && (u.heldKind === 'pico' || !u.heldKind)) {
    u.quietoT += dt;
    if (u.quietoT > u.prox) {
      const n = u.gesto || (u.gesto = Math.random() < 0.5 ? 'Fidget1' : 'Fidget2'), t = u.quietoT - u.prox;
      if (!A[n] || t >= A[n].dur) { u.quietoT = 0; u.gesto = null; u.prox = ESPERA[0] + Math.random() * (ESPERA[1] - ESPERA[0]); } else {
        limpiar(base); limpiar(over);
        base[n] = 1;
        con(A, n, t);
      }
    }
  } else { u.quietoT = 0; u.gesto = null; }
  let O = 0, OL = 0;      // peso de la pose de arriba, y la parte que deja libre la mano izquierda
  for (const n in over) { O += over[n]; if (MANO_L_LIBRE.has(n)) OL += over[n]; }
  O = Math.min(1, O);
  OL = Math.min(O, OL);

  // ---- pesos con suavizado. Cada clip entra a su velocidad, así que la suma se acomoda a 1 al aplicarlos (si no, el
  // mezclador completa lo que falta con la pose de reposo y los brazos se caen un instante). u.vivos: los clips que hoy
  // pesan algo; los otros ochenta y pico ni se miran.
  const vivos = u.vivos;
  // las piernas: cada ciclo se reparte entre los rumbos vecinos
  limpiar(pies);
  for (const n in base) {
    const R = dir.a || dir.b ? RUMBOS[n]?.[0] : null;
    if (!R) { pies[n] = (pies[n] || 0) + base[n]; continue; }
    if (dir.wa > 0) pies[R[dir.a]] = (pies[R[dir.a]] || 0) + base[n] * dir.wa;
    if (dir.wa < 1) pies[R[dir.b]] = (pies[R[dir.b]] || 0) + base[n] * (1 - dir.wa);
  }
  for (const n in base) if (A[n]) vivos.add(n);
  for (const n in pies) if (A[n]) vivos.add(n);
  for (const n in over) if (A[n]) vivos.add(n);
  let sp = 0, st = 0, sb = 0, sin = 0;
  const minimo = elim ? 25 : golpe ? 22 : trepa ? 20 : base.Salto || base.SaltoIzq || base.Deslizar ? 14 : 0;
  for (const n of vivos) {
    const a = A[n];
    const bn = base[n] || 0, ov = over[n] || 0;
    const tp = pies[n] || 0;
    const tt = bn * (1 - O) + ov;
    const tb = bn * (1 - O + OL) + (MANO_L_LIBRE.has(n) ? 0 : ov);
    const k = Math.max(minimo, u.apT < 0.3 && PUNTERIA.has(n) ? 40 : ENTRA[n] || 10);
    a.wp = smooth(a.wp, tp, k, dt);
    a.wt = smooth(a.wt, tt, k, dt);
    a.wb = smooth(a.wb, tb, k, dt);
    if (a.wp < 1e-3 && tp === 0) a.wp = 0;
    if (a.wt < 1e-3 && tt === 0) a.wt = 0;
    if (a.wb < 1e-3 && tb === 0) a.wb = 0;
    sp += a.wp; st += a.wt; sb += a.wb;
    if (SIN_NADA.has(n)) sin += a.wt;
  }
  limpiar(marcha);        // cuánto de cada ciclo tapó la pose de arriba (peso en las piernas menos peso en el torso)
  for (const n of vivos) { const g = MARCHA_DE[n]; if (g) marcha[g] = (marcha[g] || 0) + A[n].wp / (sp || 1) - A[n].wt / (st || 1); }
  let ciclos = 0;         // peso de las piernas que va por ponerCiclos
  for (const n of vivos) if (CICLOS[n]) ciclos += A[n].wp;
  if (sp - ciclos < 1e-6) ciclos = sp;
  let corriendo = 0;      // cuánto pesan las poses de llevar el arma corriendo (ya traen el vaivén del paso)
  for (const n of vivos) {
    const a = A[n];
    let time = 0;
    if (a.wp > 0 || a.wt > 0 || a.wb > 0) {
      if (CON_FASE.has(n)) { time = u.phase * a.dur; if (!DE_LOCO.has(n)) corriendo += a.wt; }
      else {
        if (!CON_CUERDA.has(n)) a.clock += dt;
        time = a.clock % a.dur;
      }
    } else vivos.delete(n);
    poner(u, n, a, 'p', CICLOS[n] ? 0 : a.wp / (sp - ciclos || 1), time);
    poner(u, n, a, 't', a.wt / (st || 1), time);
    poner(u, n, a, 'b', a.wb / (sb || 1), time);
  }
  corriendo /= st || 1;
  u.mixer.update(0);
  guardarHuesos(u);
  u.parteCiclos = ciclos / (sp || 1);
  if (ciclos > 0) ponerCiclos(u, vivos, sp, u.parteCiclos);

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
  // la granada que se tiró ya no está en la mano (vuelve a aparecer la siguiente al terminar el gesto)
  u.gun.visible = piso && !dance && sin < 0.5 * (st || 1) && !(accion?.kind === 'lanzar' && accion.t > 0.25);
  if (u.tabla) u.tabla.visible = u.gun.visible;
  inclinar(u, state, giro, freno, dt);
  // a mitad de camino entre dos rumbos la pierna apoyada queda un poco más estirada: sin esto la suela se hunde
  u.sube = smooth(u.sube || 0, dir.a || dir.b ? 4 * dir.wa * (1 - dir.wa) * (agachado ? 0.017 : 0.01) : 0, 10, dt);
  u.pivote.position.y += u.sube;
  if (A.Deslizar && A.Deslizar.wp > 0.01 && A.Deslizar.wp < 0.99) noHundirPies(u, char);

  // ---- columna: mirar y apuntar
  if (!piso || ocupado) return;
  fijarRaiz(u.B.hips.parent);
  _right.set(1, 0, 0).applyQuaternion(char.quaternion);
  const pitch = x.pitch || 0;
  const B = u.B;
  if (caeSalto > 0) {
    bajarCadera(u, char, caeSalto * (speed > 2 ? 0.09 : 0.15));
    rotar(B.spine, _right, -caeSalto * 0.1);
    rotar(B.spine1, _right, -caeSalto * 0.08);
  }
  vidaPiernas(u);
  vidaPies(u, char);
  vidaPiso(u, char, dt, libre ? x.suelo : null, s);
  // el pecho acompaña el paso aunque las manos estén ocupadas (apuntando, apenas)
  vidaTorso(u, marcha, u.phase, aiming ? 0.25 : 1.1 * (1 - corriendo));
  // peso de la carrera: hombros contra la cadera, pisada, lo de las manos con retraso y la cabeza quieta
  const trota = libre && !quieta && !dance ? suave01(s, 2, 6.5) : 0, dosManos = armado && !accion && !usa && u.heldKind !== 'lanzacohetes';
  vidaCarrera(u, char, trota * (aiming ? 0.3 : agachado ? 0.5 : 1) * (1 - 0.7 * corriendo), u.phase, 0.17 - 0.075 * suave01(s, 3.5, 7), dosManos, aiming || agachado ? 0 : Math.max(0, Math.cos(V.ang)));
  cabezaQuieta(u, char, trota * (accion || usa || golpe ? 0.4 : 1), dt, !aiming);
  const armed = !!over.Rifle || !!over.RifleApunta || !!over.Pistola || !!over.PistolaApunta || !!over.Lanzacohetes || !!over.LanzacohetesCadera ||
    (accion && accion.kind === 'fire');
  if (armed) {
    // el cañón tiene que ir adonde mira la cámara: corrige el giro y la inclinación que trae la animación
    const e = accion ? (aiming ? 1 : 0) : u.apK, fuerza = e + (1 - e) * 0.55 * (1 - u.sprintK);
    if (e > 0.01 && s < 1.5) respirar(u, dt, e * (1 - s / 1.5));
    quatMundo(B.arma, _q);
    _qp.copy(char.quaternion).invert();
    _v.set(0, 1, 0).applyQuaternion(_q).applyQuaternion(_qp); // cañón
    if (e > 0.01) {
      const yawErr = Math.atan2(-_v.x, -_v.z) * e;
      rotar(B.spine1, _up, -yawErr * 0.45);
      rotar(B.spine2, _up, -yawErr * 0.55);
      quatMundo(B.arma, _q);
      _v.set(0, 1, 0).applyQuaternion(_q).applyQuaternion(_qp);
    }
    const want = (pitch * 0.8 - 0.12) * (1 - e) + pitch * e;
    // la curva se reparte en toda la columna, desde la cadera (si se doblara solo el pecho, los antebrazos se hundirían en
    // la panza) y tiene tope: más abajo las manos chocan con las rodillas al correr
    const abajo = CURVA_CADERA[0] + (CURVA_APUNTA[0] - CURVA_CADERA[0]) * e, arriba = CURVA_CADERA[1] + (CURVA_APUNTA[1] - CURVA_CADERA[1]) * e;
    const err = Math.max(abajo, Math.min(arriba, (want - Math.asin(Math.max(-1, Math.min(1, _v.y)))) * fuerza));
    const cad = err * 0.17;
    rotar(B.hips, _right, cad);
    rotar(B.musloL, _right, -cad);        // las piernas se quedan donde estaban
    rotar(B.musloR, _right, -cad);
    rotar(B.spine, _right, err * 0.27);
    rotar(B.spine1, _right, err * 0.28);
    rotar(B.spine2, _right, err * 0.28);
    // al levantar el arma se pasa un poco y se asienta
    if (u.apunta && u.apT < 0.34 && !accion) { const t = (u.apT - 0.08) / 0.26; if (t > 0) { const p = 0.05 * Math.sin(Math.PI * t) * (1 - t); lineaHombros(u, _w); rotar(B.brazoL, _w, p); rotar(B.brazoR, _w, p); } }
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
    rotar(B.spine, _right, pitch * 0.09);
    rotar(B.spine1, _right, pitch * 0.14);
    rotar(B.spine2, _right, pitch * 0.17);
    // mirando abajo los brazos cuelgan en vez de seguir al pecho (si no, las manos se meten en el muslo y en los
    // bolsillos del chaleco); mirando arriba sí lo siguen
    const cuelga = -Math.min(0, pitch * 0.4);
    rotar(B.brazoL, _right, cuelga);
    rotar(B.brazoR, _right, cuelga);
    rotar(B.neck, _right, pitch * 0.2);
    rotar(B.head, _right, pitch * 0.3);
  }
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
    if (w) { a.clock += dt; u.vivos.add(n); }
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

// ---------- Lo que se lleva en la mano ----------
// Objetos: [hueso, posición, giro, escala] en los ejes del hueso (tools/blender/heroe_acciones.py, UTILERIA).
const _P = (x, y, z) => new THREE.Vector3(x, y, z), _G = (x, y, z, w) => new THREE.Quaternion(x, y, z, w), R2 = Math.SQRT1_2;
const EN_MANO = {
  frasco: ['arma', _P(-0.03, 0, 0), _G(R2, 0, 0, R2), 0.5],
  bidon: ['arma', _P(-0.109, 0, -0.01), _G(0.9063, 0, 0, 0.4226), 0.9],
  venda: ['arma', _P(0, 0.02, -0.01), _G(R2, 0, 0, R2), 0.45],
  botiquin: ['arma', _P(0, 0.04, -0.1), _G(R2, 0, 0, R2), 0.62],
  granada: ['arma', _P(0, 0.012, 0), _G(R2, 0, 0, R2), 0.85],
  impulso: ['arma', _P(0, 0.012, 0), _G(R2, 0, 0, R2), 0.8],
  trampa: ['arma', _P(0, 0.05, -0.12), _G(R2, 0, 0, R2), 0.8],
  trampolin: ['arma', _P(0, 0.05, -0.12), _G(R2, 0, 0, R2), 0.8],
  fogata: ['arma', _P(0, 0.05, -0.12), _G(R2, 0, 0, R2), 0.8],
};
const BOTIQUIN_USO = ['manoL', _P(0.015, 0.136, -0.12), _G(-0.0794, 0.0935, -0.7304, 0.6719), 0.7];   // abierto sobre la mano izquierda
const TABLA = [_P(-0.107, 0.215, -0.102), _G(0.3341, 0.6569, -0.6620, -0.1360)], LAPIZ = [_P(-0.017, 0.043, 0.008), _G(0.8433, 0.2744, 0.4614, 0.0247)];

// Cuelga un objeto (venda, frasco, granada…) de la mano. it: el modelo (el de objetos.glb).
export function colgarObjeto(u, it, que) {
  u.obj = { it, que };
  ponerObjeto(u, u.usoDe);
}
function ponerObjeto(u, usando) {
  if (!u.obj) return;
  const { it, que } = u.obj;
  const [hueso, pos, giro, esc] = usando === 'botiquin' && que === 'botiquin' ? BOTIQUIN_USO : EN_MANO[que] || EN_MANO.venda;
  it.scale.setScalar(esc);
  if (hueso === 'arma') {
    // va adentro del grupo del arma, que ya está girado un cuarto de vuelta respecto del hueso
    _q.setFromAxisAngle(_right.set(1, 0, 0), -Math.PI / 2);
    it.position.copy(pos).applyQuaternion(_q);
    it.quaternion.copy(giro).premultiply(_q);
    if (it.parent !== u.gun) u.gun.add(it);
  } else {
    it.position.copy(pos); it.quaternion.copy(giro);
    u.B[hueso].add(it);
  }
}

// El plano de construcción: la tablita azul en la mano izquierda y el lápiz en la derecha.
let _plano = null;
function piezasPlano() {
  if (_plano) return _plano;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 184;
  const g = cv.getContext('2d');
  g.fillStyle = '#1f6fd0'; g.fillRect(0, 0, 256, 184);
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1;
  for (let i = 0; i <= 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 184); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  g.strokeStyle = '#ffffff'; g.lineWidth = 4;
  g.strokeRect(6, 6, 244, 172);
  g.strokeRect(34, 60, 84, 84); g.strokeRect(62, 98, 28, 46);                        // una pared con su puerta
  g.beginPath(); g.moveTo(144, 144); g.lineTo(224, 144); g.lineTo(224, 60); g.closePath(); g.stroke();   // una rampa
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(34, 40); g.lineTo(118, 40); g.moveTo(34, 34); g.lineTo(34, 46); g.moveTo(118, 34); g.lineTo(118, 46); g.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const papel = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: '#1f6fd0', emissiveIntensity: 0.12 });
  const madera = new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.8 });
  const amarillo = new THREE.MeshStandardMaterial({ color: '#ffc21f', roughness: 0.55 }), punta = new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.8 });
  const tabla = [new THREE.BoxGeometry(0.42, 0.012, 0.3), [madera, madera, papel, madera, madera, madera]];
  const cano = new THREE.CylinderGeometry(0.008, 0.008, 0.17, 6), cono = new THREE.ConeGeometry(0.008, 0.026, 6);
  cano.translate(0, -0.004, 0); cono.rotateX(Math.PI); cono.translate(0, -0.102, 0);
  return (_plano = { tabla, cano, cono, amarillo, punta });
}
export function ponerPlano(u) {
  const P = piezasPlano();
  const t = u.tabla = new THREE.Mesh(...P.tabla);
  t.position.copy(TABLA[0]); t.quaternion.copy(TABLA[1]);
  u.B.manoL.add(t);
  const l = new THREE.Group();
  l.add(new THREE.Mesh(P.cano, P.amarillo), new THREE.Mesh(P.cono, P.punta));
  _q.setFromAxisAngle(_right.set(1, 0, 0), -Math.PI / 2);
  l.position.copy(LAPIZ[0]).applyQuaternion(_q); l.quaternion.copy(LAPIZ[1]).premultiply(_q);
  u.gun.add(l);
  t.castShadow = true;
}
// Saca de las manos lo que había (models.js, antes de poner otra cosa).
export function vaciarManos(u) {
  for (const c of [...u.gun.children]) if (c !== u.muzzle) u.gun.remove(c);
  u.tabla?.removeFromParent(); u.tabla = null;
  u.obj?.it.removeFromParent(); u.obj = null;
}
// Gesto de sacar lo que se acaba de poner en la mano.
export function rigSacar(u, que) {
  const n = SACAR[POSE_ARMA[que]];
  if (u.prevState !== 'ground' || !u.acts[n]) return;
  u.accion = { name: n, kind: 'saca', t: 0, len: Math.max(0.25, WEAPONS[que]?.saca || u.acts[n].dur) };
}

// ---------- Eliminado ----------
// Cae de rodillas (o de cola, si el tiro vino de adelante) y el haz del dron lo levanta (eliminacion.js dibuja el dron).
// dx, dz: hacia dónde iba el tiro, en el mundo. Después hay que animarlo con el estado 'eliminado'.
export const ELIMINADO = { HAZ: 0.46, SUBE: 0.9, DUR: 1.5 };
export function rigEliminar(char, dx = 0, dz = 0) {
  const u = char.userData;
  if (!u.rig || !u.acts.Eliminado) return false;
  const adelante = -Math.sin(char.rotation.y) * dx - Math.cos(char.rotation.y) * dz;    // > 0: le pegaron de atrás
  u.elim = { t: 0, clip: adelante < 0 && u.acts.EliminadoAtras ? 'EliminadoAtras' : 'Eliminado' };
  u.accion = null; u.swing = 0;
  return true;
}
export function rigRevivir(char) { if (char?.userData.rig) char.userData.elim = null; }

// Respirar apuntando: el pecho sube y baja, los hombros lo siguen tarde y la mira apenas pasea (menos de medio grado).
function respirar(u, dt, k) {
  u.aire += dt;
  const a = u.aire * 1.9, B = u.B;
  rotar(B.spine1, _right, 0.010 * k * Math.sin(a));
  lineaHombros(u, _w);
  const p = -0.012 * k * Math.sin(a - 0.7);
  rotar(B.brazoL, _w, p); rotar(B.brazoR, _w, p);
  rotar(B.spine2, _up, 0.006 * k * Math.sin(u.aire * 1.13));
}

// Retroceso por arma, en tres tiempos: el arma salta en las manos (resorte rápido, con un rebote chico; las automáticas lo
// acumulan), empuja el hombro derecho para atrás, y con las pesadas todo el cuerpo se va atrás y vuelve más lento. La
// cabeza compensa: sigue mirando al blanco. Apuntando, el cuerpo lo absorbe más.
// sube: pecho (rad), flip: arma en la mano (rad), atras: arma hacia atrás (m), giro: torso de costado al azar (rad),
// brazos: se levantan los dos (rad), hombro: el derecho para atrás (rad), cuerpo: todo el torso para atrás, lento (rad)
const RETRO = {
  pistola: { sube: 0.03, flip: 0.14, atras: 0.012, giro: 0.012, brazos: 0.09, hombro: 0.03, cuerpo: 0.01 },
  subfusil: { sube: 0.02, flip: 0.025, atras: 0.012, giro: 0.018, brazos: 0.012, hombro: 0.06, cuerpo: 0.016 },
  rifle: { sube: 0.032, flip: 0.02, atras: 0.016, giro: 0.014, brazos: 0.014, hombro: 0.09, cuerpo: 0.028 },
  escopeta: { sube: 0.08, flip: 0.04, atras: 0.03, giro: 0.02, brazos: 0.06, hombro: 0.22, cuerpo: 0.17 },
  francotirador: { sube: 0.09, flip: 0.035, atras: 0.035, giro: 0.015, brazos: 0.05, hombro: 0.24, cuerpo: 0.19 },
  lanzacohetes: { sube: 0.05, flip: 0, atras: 0.045, giro: 0.02, brazos: 0.03, hombro: 0.16, cuerpo: 0.22 },
  tactica: { sube: 0.065, flip: 0.035, atras: 0.026, giro: 0.018, brazos: 0.045, hombro: 0.17, cuerpo: 0.11 },
  revolver: { sube: 0.05, flip: 0.28, atras: 0.016, giro: 0.015, brazos: 0.2, hombro: 0.1, cuerpo: 0.06 },
  rafaga: { sube: 0.025, flip: 0.018, atras: 0.014, giro: 0.012, brazos: 0.012, hombro: 0.08, cuerpo: 0.02 },
};
const R_W = 2 * Math.PI * 4.5, R_Z = 0.45, R_IMP = 46;   // frecuencia, amortiguación e impulso (pico ≈ 1)
const C_W = 2 * Math.PI * 1.7, C_Z = 0.5, C_IMP = 19;    // el cuerpo: más lento

function retroceso(u, B, dt, aiming) {
  if (u.recoil > 0) {                       // main.js marca el tiro con recoil = 1
    u.rv = (u.rv || 0) + R_IMP * u.recoil;
    u.rcv += C_IMP * u.recoil * (1 - Math.min(0.75, Math.max(0, u.rc) * 0.35));      // las automáticas no lo tumban
    u.rs = Math.random() < 0.5 ? -1 : 1;
    u.recoil = 0;
  }
  let x = u.rx || 0, v = u.rv || 0, y = u.rc, w = u.rcv;
  if (x || v || y || w) {
    const n = Math.ceil(dt / 0.008), h = dt / n;
    for (let i = 0; i < n; i++) {
      v += (-R_W * R_W * x - 2 * R_Z * R_W * v) * h;
      x += v * h;
      w += (-C_W * C_W * y - 2 * C_Z * C_W * w) * h;
      y += w * h;
    }
    if (Math.abs(x) < 1e-4 && Math.abs(v) < 1e-3) x = v = 0;
    if (Math.abs(y) < 1e-4 && Math.abs(w) < 1e-3) y = w = 0;
    u.rx = x; u.rv = v; u.rc = y; u.rcv = w;
  }
  const P = RETRO[u.heldKind];
  const k = P ? x * (aiming ? 0.7 : 1) : 0, c = P ? y * (aiming ? 0.8 : 1) : 0;
  if (k || c) {
    // el golpe entra por el hombro: el derecho se va atrás (y con él el pecho) y la espalda se arquea
    const atras = k * P.sube + c * P.cuerpo, gira = -(k * 0.45 + c * 0.55) * P.hombro + k * P.giro * (u.rs || 1);
    rotar(B.spine, _right, c * P.cuerpo * 0.45);
    rotar(B.spine1, _right, c * P.cuerpo * 0.55);
    rotar(B.spine2, _right, k * P.sube);
    rotar(B.spine1, _up, gira * 0.45);
    rotar(B.spine2, _up, gira * 0.55);
    if (P.brazos && !u.accion) { lineaHombros(u, _w); const b = (k * 0.6 + c * 0.4) * P.brazos; rotar(B.brazoL, _w, b); rotar(B.brazoR, _w, b); }
    rotar(B.neck, _right, -atras * 0.55);
    rotar(B.head, _up, -gira * 0.6);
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

// Empieza una acción de las manos: 'reload' (dura lo que tarda la recarga), 'fire' (después de un tiro) o un gesto
// ('colocar' una construcción, 'lanzar' una granada, 'agarrar' algo del piso).
export function rigAction(char, kind, duration = 0, aiming = false) {
  const u = char.userData;
  if (!u.rig) return;
  const gesto = GESTOS[kind];
  if (gesto) {
    if (!u.acts[gesto[0]] || (kind === 'agarrar' && u.accion) || (kind === 'colocar' && u.heldKind !== 'plano')) return;
    u.accion = { name: gesto[0], kind, t: 0, len: gesto[1] || u.acts[gesto[0]].dur };
    return;
  }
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
  if (u.accion?.kind === 'reload' || u.accion?.kind === 'saca') u.accion = null;    // tirar corta lo que quedaba de la recarga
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
