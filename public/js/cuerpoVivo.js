// Capas de animación por código que van encima de los clips (rig.js las llama después del mezclador):
//   - las piernas van hacia donde se camina y el pecho sigue mirando a la mira (la cadera gira y la columna compensa);
//   - parado, los pies quedan clavados mientras se gira la cámara y dan un pasito cuando el giro es grande;
//   - el pecho acompaña el paso aunque tenga un arma en las manos (la pose del arma es fija);
//   - el cuerpo se ladea en las curvas y se inclina al arrancar y al frenar;
//   - al caer de un salto se amortigua con las rodillas, sin frenar la carrera;
//   - al recibir un golpe el torso se sacude hacia donde iba la bala.
// Todo se guarda en userData.vida. Los huesos que se tocan acá se devuelven a lo que dejó el mezclador antes de la
// próxima vuelta (soltarHuesos): el mezclador de three.js no vuelve a escribir un hueso si su valor no cambió, y los
// giros se irían sumando.
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qa = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _r = new THREE.Vector3(), _s = new THREE.Vector3();
const ARRIBA = new THREE.Vector3(0, 1, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const suave = (cur, obj, k, dt) => cur + (obj - cur) * Math.min(1, dt * k);
const escalon = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const envolver = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Giro de un objeto en el mundo multiplicando los giros de sus padres (sin pasar por las matrices).
// Mientras se arma un personaje, lo que hay de la cadera para arriba (modelo, pivote, grupo) no cambia: fijarRaiz lo
// guarda y las cadenas se cortan ahí. Al terminar (o si el pivote gira) hay que soltarlo con fijarRaiz(null).
let _raiz = null;
const _raizQ = new THREE.Quaternion();
export function fijarRaiz(o) { _raiz = null; if (o) { quatMundo(o, _raizQ); _raiz = o; } }
export function quatMundo(o, out) {
  if (o === _raiz) return out.copy(_raizQ);
  out.copy(o.quaternion);
  for (let p = o.parent; p; p = p.parent) {
    if (p === _raiz) return out.premultiply(_raizQ);
    out.premultiply(p.quaternion);
  }
  return out;
}
// Gira un hueso alrededor de un eje del mundo, sin tocar las matrices (las rehace quien las necesite, o el dibujo).
export function rotar(bone, axis, ang) {
  if (!bone || !ang) return;
  quatMundo(bone.parent, _qp);
  _qa.setFromAxisAngle(axis, ang);
  _q.copy(_qp).invert().multiply(_qa).multiply(_qp);
  bone.quaternion.premultiply(_q);
}

const TOCADOS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'brazoL', 'brazoR', 'musloL', 'musloR', 'piernaL', 'piernaR', 'pieL', 'pieR', 'dedosL', 'dedosR'];
export function crearVida(B) {
  return {
    huesos: TOCADOS.map((n) => B[n]).filter(Boolean).map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone() })), guardado: false,
    ang: 0, rumbo: 0, cad: 0, contra: 1, parado: true, girando: false, quieto: 0, oL: 0, oR: 0, dL: 0, dR: 0, paso: null, pasoT: 0, pasoDe: 0, pasoDur: 0.2,
    yaw: null, vx: 0, vz: 0, banco: 0, cabeceo: 0, lx: 0, lz: 0, rapido: 0, frenaT: 9, corteT: 9, hL: 0, hR: 0, iL: 0, iR: 0, pisoHL: 0, pisoHR: 0, pisoIL: 0, pisoIR: 0, pisoBL: 0, pisoBR: 0, baja: 0,
    aire: false, vyMin: 0, caeT: 9, caeF: 0,
    gx: 0, gz: 0, gvx: 0, gvz: 0,
  };
}
export function soltarHuesos(u) {
  const V = u.vida;
  if (!V.guardado) return;
  for (const h of V.huesos) { h.b.quaternion.copy(h.q); h.b.position.copy(h.p); }
}
export function guardarHuesos(u) {
  const V = u.vida;
  for (const h of V.huesos) { h.q.copy(h.b.quaternion); h.p.copy(h.b.position); }
  V.guardado = true;
}

// ---------- Vaivén del pecho ----------
// Cuánto giran Spine1 y Spine2 en cada ciclo respecto de su promedio, para sumarlo a las poses de arma.
const N = 24;
const VAIVEN = {};
export function prepararVaiven(clips) {
  for (const c of clips) {
    const T = {};
    for (const h of ['Spine1', 'Spine2']) {
      const tr = c.tracks.find((t) => t.name === h + '.quaternion');
      if (!tr) continue;
      const it = tr.createInterpolant(new Float32Array(4));
      const qs = [], media = new THREE.Quaternion(0, 0, 0, 0);
      for (let i = 0; i < N; i++) {
        const q = new THREE.Quaternion().fromArray(it.evaluate((i / N) * c.duration));
        if (i && q.dot(qs[0]) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        qs.push(q);
        media.set(media.x + q.x, media.y + q.y, media.z + q.z, media.w + q.w);
      }
      media.normalize().invert();
      const out = new Float32Array(N * 3);
      qs.forEach((q, i) => {
        q.premultiply(media);
        if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        const s = Math.hypot(q.x, q.y, q.z), k = s > 1e-6 ? (2 * Math.atan2(s, q.w)) / s : 2;
        out.set([q.x * k, q.y * k, q.z * k], i * 3);
      });
      T[h] = out;
    }
    if (T.Spine2) VAIVEN[c.name] = T;
  }
}
function sumarVaiven(out, tabla, fase, w) {
  const f = (((fase % 1) + 1) % 1) * N, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
  for (const [k, eje] of [[0, 'x'], [1, 'y'], [2, 'z']]) out[eje] += w * (tabla[i * 3 + k] * (1 - t) + tabla[j * 3 + k] * t);
}
function girarLocal(bone, v) {
  const ang = v.length();
  if (ang > 1e-5) bone.quaternion.multiply(_qa.setFromAxisAngle(_e.copy(v).divideScalar(ang), ang));
}
// faltan: { ciclo: cuánto de él tapó la pose de arriba (peso en las piernas menos peso en el torso) }
export function vidaTorso(u, faltan, fase, fuerza) {
  _r.set(0, 0, 0); _s.set(0, 0, 0);
  let hay = false;
  for (const n in faltan) {
    const w = faltan[n], T = VAIVEN[n];
    if (w <= 0.01 || !T) continue;
    hay = true;
    if (T.Spine1) sumarVaiven(_r, T.Spine1, fase, w * fuerza);
    sumarVaiven(_s, T.Spine2, fase, w * fuerza);
  }
  if (!hay) return;
  girarLocal(u.B.spine1, _r);
  girarLocal(u.B.spine2, _s);
}

// ---------- El peso de la carrera ----------
// Encima de los clips: los hombros van contra la cadera, el pecho se dobla en cada pisada, lo que se lleva en las manos
// rebota tarde y la cabeza queda quieta mirando adelante. Las fases son las de heroe_movimiento.py: en FASE_GIRO la cadera
// izquierda está más adelante y en 'apoyo' la pierna izquierda carga todo el peso (la derecha, medio ciclo después).
const FASE_GIRO = -0.1, VUELTA = 2 * Math.PI;
const _fre = new THREE.Vector3(), _der = new THREE.Vector3();
// k: cuánto (0 a 1). armado: con las dos manos en el arma (el clip es fijo, todo sale de acá). suelto: el clip ya trae vaivén.
export function vidaCarrera(u, char, k, fase, apoyo, armado, libre) {
  const V = u.vida, B = u.B;
  if (k < 0.01) return;
  _der.set(1, 0, 0).applyQuaternion(char.quaternion);
  _fre.set(0, 0, -1).applyQuaternion(char.quaternion);
  const g = Math.cos(VUELTA * (fase - FASE_GIRO - 0.04)), a = Math.cos(VUELTA * (fase - apoyo - 0.04)), p = Math.cos(2 * VUELTA * (fase - apoyo - 0.05));
  // tirado para adelante: el rifle a la cadera dejaba el pecho derecho como parado
  const tira = -(armado ? 0.24 : 0.02) * k * libre, dobla = tira - 0.028 * k * p;
  rotar(B.spine, _der, dobla * 0.4);
  rotar(B.spine1, _der, dobla * 0.6);
  const giro = (armado ? 0.09 : 0.06) * k * g, ladeo = -(armado ? 0.06 : 0.035) * k * a;
  rotar(B.spine1, ARRIBA, giro * 0.4); rotar(B.spine2, ARRIBA, giro * 0.6);
  rotar(B.spine1, _fre, ladeo * 0.5); rotar(B.spine2, _fre, ladeo * 0.5);
  if (armado) {
    // los dos brazos juntos sobre la línea de los hombros: las manos no se despegan del arma
    lineaHombros(u, _der);
    const cae = -tira * 0.85 - 0.075 * k * libre * Math.cos(2 * VUELTA * (fase - apoyo - 0.12));
    rotar(B.brazoL, _der, cae); rotar(B.brazoR, _der, cae);
  }
}
// Hacia dónde va, en el mundo, la línea del hombro izquierdo al derecho con la pose de ahora (u.hombros: la misma en los ejes
// de Spine2 en reposo).
export function lineaHombros(u, out) { return out.copy(u.hombros).applyQuaternion(quatMundo(u.B.spine2, _qp)); }
// La cabeza como la de un corredor: lo que el paso la sacude se descuenta en el cuello. Mira al frente y va derecha
// (apuntando se respeta la mejilla en la culata: ahí solo se filtra lo rápido).
const _reposo = new THREE.Quaternion(), _inv = new THREE.Quaternion();
export function cabezaQuieta(u, char, k, dt, alFrente) {
  const V = u.vida, B = u.B;
  if (k < 0.01) { V.cabeza = false; return; }
  // giro de la cabeza respecto de su reposo, en los ejes del cuerpo, como vector
  quatMundo(B.head, _q).premultiply(_inv.copy(char.quaternion).invert()).multiply(_reposo.copy(u.cabezaReposo));
  if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
  const s = Math.hypot(_q.x, _q.y, _q.z), f = s > 1e-6 ? 2 * Math.atan2(s, _q.w) / s : 2;
  _r.set(_q.x * f, _q.y * f, _q.z * f);
  if (!V.cabeza) { V.cabeza = true; V.hx = _r.x; V.hy = _r.y; V.hz = _r.z; }
  const q = 1 - Math.exp(-dt * (alFrente ? 5 : 2));
  V.hx += ((alFrente ? -0.05 : _r.x) - V.hx) * q; V.hy += ((alFrente ? 0 : _r.y) - V.hy) * q; V.hz += ((alFrente ? 0 : _r.z) - V.hz) * q;
  _s.set(V.hx - _r.x, V.hy - _r.y, V.hz - _r.z).multiplyScalar(0.92 * k);
  const l = _s.length();
  if (l < 1e-4) return;
  _s.divideScalar(l).applyQuaternion(char.quaternion);
  const m = Math.min(l, 0.5);
  rotar(B.neck, _s, m * 0.45); rotar(B.head, _s, m * 0.55);
}

// ---------- Hacia dónde se camina ----------
const RAD = Math.PI / 180;
// Del ángulo al que se camina, las piernas hacen esta parte con sus propios clips (hasta 60°: V.rumbo) y el resto lo pone
// el giro de la cadera. De costado: 58° de piernas (paso cruzado) y 32° de cadera.
const PIERNAS_HACEN = 0.64, RUMBO_MAX = 60 * RAD;
// Antes del mezclador: saca del movimiento el ángulo (0 adelante, + a la derecha), cuánto gira la cadera, el rumbo de las
// piernas visto desde la cadera (de -180 a 180) y si se camina para atrás. vx, vz: velocidad en los ejes del personaje
// (derecha, adelante). Devuelve V, con { ang, rumbo, atras, pisa }.
export function moverVida(u, char, dt, { speed, vx, vz, piso, libre, cuerpoEntero }) {
  const V = u.vida;
  const yaw = char.rotation.y;
  const dYaw = V.yaw === null ? 0 : envolver(yaw - V.yaw);
  V.yaw = yaw;
  // ---- dirección, suavizada como vector (así pasa de izquierda a derecha por el medio)
  if (speed > 0.3) {
    const l = Math.hypot(vx, vz) || 1;
    V.vx = suave(V.vx, vx / l, 13, dt); V.vz = suave(V.vz, vz / l, 13, dt);
    if (Math.hypot(V.vx, V.vz) > 0.15) V.ang = Math.atan2(V.vx, V.vz);
  }
  const ang = V.ang, abs = Math.abs(ang);
  // para atrás: la cadera mira al revés. De costado justo siempre va como para adelante (paso cruzado)
  if (speed > 0.3) V.atras = V.atras ? abs > 97 * RAD : abs > 108 * RAD;
  const parado = piso && libre && speed < 0.4;
  if (parado) {
    // pies clavados: la cadera se queda donde estaba y el pecho sigue a la cámara. oL, oR: cuánto quedó girado cada pie
    // respecto del cuerpo. Pasados los 45° (o 12° y un rato quieto) da un paso con cada uno, primero el del lado del giro.
    if (!V.parado) { V.oL = V.oR = V.cad; V.paso = null; V.quieto = 0; }
    V.oL -= dYaw; V.oR -= dYaw; V.pasoDe -= dYaw;
    V.quieto = Math.abs(dYaw) < 0.002 ? V.quieto + dt : 0;
    const m = (V.oL + V.oR) / 2;
    if (!V.paso) {
      const abre = Math.abs(V.oL - V.oR) > 6 * RAD;
      if (abre || Math.abs(m) > 45 * RAD || (Math.abs(m) > 12 * RAD && V.quieto > 0.45)) {
        V.paso = abre ? (Math.abs(V.oL) > Math.abs(V.oR) ? 'L' : 'R') : m < 0 ? 'L' : 'R';
        V.pasoT = 0; V.pasoDe = V['o' + V.paso]; V.pasoDur = 0.21 - 0.07 * escalon(45 * RAD, 90 * RAD, Math.abs(V.pasoDe));
      }
    }
    if (V.paso) {
      V.pasoT += dt / V.pasoDur;
      V['o' + V.paso] = V.pasoDe * (1 - escalon(0.1, 0.95, V.pasoT));
      if (V.pasoT >= 1) V.paso = null;
    }
    // giro de golpe (la cámara dio media vuelta): los pies acompañan
    const tope = 85 * RAD;
    V.oL = clamp(V.oL, -tope, tope); V.oR = clamp(V.oR, -tope, tope);
    V.girando = !!V.paso;
    V.cad = (V.oL + V.oR) / 2;
    V.dL = V.oL - V.cad; V.dR = V.oR - V.cad;
  } else {
    V.girando = false; V.paso = null;
    V.dL = suave(V.dL, 0, 14, dt); V.dR = suave(V.dR, 0, 14, dt);
    const giro = V.atras ? envolver(ang - Math.PI) : ang, r = clamp(giro * PIERNAS_HACEN * (1 - 0.45 * escalon(7.4, 8.8, speed)), -RUMBO_MAX, RUMBO_MAX);
    V.rumbo = envolver(V.atras ? Math.PI + r : r);
    const obj = piso && libre ? r - giro : 0;
    V.cad = suave(V.cad, obj, 11, dt);
  }
  V.parado = parado;
  // sin apuntar y corriendo a fondo el cuerpo entero se va hacia donde corre
  V.contra = suave(V.contra, cuerpoEntero ? 0.5 : 1, 8, dt);
  // ---- inercia: el cuerpo se tira hacia donde cambia la velocidad (arrancar, frenar, doblar, dar la vuelta). lx, lz: la
  // velocidad que "se acuerda" el cuerpo, en el mundo; la de ahora menos esa es el empujón
  const cy = Math.cos(yaw), sy = Math.sin(yaw), wx = vx * cy - vz * sy, wz = -vx * sy - vz * cy, q = 1 - Math.exp(-dt * 4.5);
  V.lx += (wx - V.lx) * q; V.lz += (wz - V.lz) * q;
  const ex = wx - V.lx, ez = wz - V.lz, enPiso = piso && libre, k = enPiso ? 1 : 0;
  V.banco = suave(V.banco, k * clamp(-(ex * cy - ez * sy) * 0.036, -0.22, 0.22), 14, dt);
  V.cabeceo = suave(V.cabeceo, k * clamp((ex * sy + ez * cy) * 0.044, -0.25, 0.2), 14, dt);
  // clavar el pie al frenar a la carrera, y agacharse a empujar en un cambio brusco de dirección
  V.rapido += (speed - V.rapido) * (1 - Math.exp(-dt * (speed > V.rapido ? 12 : 4)));
  V.frenaT += dt; V.corteT += dt;
  if (enPiso && V.frenaT > 0.6 && V.rapido > 4.6 && speed < V.rapido * 0.5 && abs < 65 * RAD) { V.frenaT = 0; V.frenaIzq = u.phase > 0.75 || u.phase < 0.25; }
  if (enPiso && V.corteT > 0.45 && speed > 3 && Math.hypot(ex, ez) > 6.5 && V.rapido > 4) { V.corteT = 0; V.caeT = 0; V.caeF = 0.75; }
  return V;
}

// Después del mezclador: gira la cadera y devuelve el pecho a su lugar.
export function vidaPiernas(u) {
  const V = u.vida, B = u.B;
  if (Math.abs(V.cad) < 0.003) return;
  rotar(B.hips, ARRIBA, V.cad);
  const c = -V.cad * V.contra;
  rotar(B.spine, ARRIBA, c * 0.3);
  rotar(B.spine1, ARRIBA, c * 0.35);
  rotar(B.spine2, ARRIBA, c * 0.35);
  const resto = -V.cad * (1 - V.contra);
  if (Math.abs(resto) > 0.003) { rotar(B.neck, ARRIBA, resto * 0.4); rotar(B.head, ARRIBA, resto * 0.6); }
}

// Al girar en el lugar cada pie queda clavado hasta que le toca dar su paso. Después de vidaPiernas y bajarCadera.
const _p = new THREE.Vector3(), _polo = new THREE.Vector3(), _qf = new THREE.Quaternion(), _qg = new THREE.Quaternion();
export function vidaPies(u, char) {
  const V = u.vida, B = u.B;
  if (!V.paso && Math.abs(V.dL) < 0.01 && Math.abs(V.dR) < 0.01) return;
  char.updateWorldMatrix(true, false);
  u.pivote.updateMatrixWorld(true);
  const cx = char.matrixWorld.elements[12], cz = char.matrixWorld.elements[14];
  for (const l of 'LR') {
    const sup = B['muslo' + l], inf = B['pierna' + l], pie = B['pie' + l], g = V['d' + l], sube = V.paso === l ? Math.sin(Math.min(1, V.pasoT) * Math.PI) : 0;
    mundo(pie, _p); mundo(inf, _polo).sub(mundo(sup, _a)).applyAxisAngle(ARRIBA, g);
    quatMundo(pie, _qf).premultiply(_qg.setFromAxisAngle(ARRIBA, g));
    if (sube) _qf.premultiply(_qg.setFromAxisAngle(_b.set(1, 0, 0).applyQuaternion(char.quaternion), -0.35 * sube));
    _p.x -= cx; _p.z -= cz; _p.applyAxisAngle(ARRIBA, g); _p.x += cx; _p.z += cz; _p.y += 0.085 * sube;
    ik2(sup, inf, pie, _p, _polo);
    quatMundo(inf, _qp).invert();
    pie.quaternion.copy(_qp.multiply(_qf));
    pie.updateMatrixWorld(true);
  }
}

// ---------- Caída de un salto ----------
// Se llama en el piso o en el aire con la velocidad vertical; al tocar el piso baja la cadera y los pies quedan donde
// estaban (IK), sumado a lo que esté haciendo.
const CAE_DUR = 0.34;
export function vidaCaida(u, aire, vy, dt) {
  const V = u.vida;
  V.cayo = 0;                // m/s con que tocó el piso, solo en ese cuadro
  if (aire) { V.vyMin = Math.min(V.vyMin, vy); V.aireT = V.aire ? V.aireT + dt : 0; } else if (V.aire) {
    if (V.aireT > 0.12 && V.vyMin < -3) { V.caeT = 0; V.cayo = -V.vyMin; V.caeF = clamp(-V.vyMin / 13, 0.3, 1.35); }
    V.vyMin = 0;
  }
  V.aire = aire;
  V.caeT += dt;
  if (V.caeT >= CAE_DUR) return 0;
  const t = V.caeT / CAE_DUR;
  // baja rápido (el primer cuarto) y sube suave
  const f = t < 0.26 ? Math.sin((t / 0.26) * Math.PI / 2) : 1 - escalon(0.26, 1, t);
  return f * V.caeF;
}

const mundo = (o, v) => v.setFromMatrixPosition(o.matrixWorld);
// Baja la cadera 'm' metros dejando los pies donde están, o donde diga el piso: cada pie sube hL / hR metros y se inclina
// iL / iR (rad, + punta arriba).
const PATAS = ['L', 'R'].map((l) => ({ l, pie: new THREE.Vector3(), rod: new THREE.Vector3(), q: new THREE.Quaternion() }));
export function bajarCadera(u, char, m, hL = 0, hR = 0, iL = 0, iR = 0) {
  const B = u.B;
  if (!B.pieL || (Math.abs(m) < 0.003 && Math.abs(hL) < 0.003 && Math.abs(hR) < 0.003 && Math.abs(iL) < 0.02 && Math.abs(iR) < 0.02)) return;
  char.updateWorldMatrix(true, false);
  u.pivote.updateMatrixWorld(true);
  for (const P of PATAS) { mundo(B['pie' + P.l], P.pie); mundo(B['pierna' + P.l], P.rod); quatMundo(B['pie' + P.l], P.q); }
  // bajar en el mundo, pasado a los ejes del padre de la cadera
  quatMundo(B.hips.parent, _qp).invert();
  B.hips.position.add(_a.set(0, -m, 0).applyQuaternion(_qp));
  B.hips.updateMatrixWorld(true);
  for (const { l, pie, rod, q } of PATAS) {
    const sup = B['muslo' + l], inf = B['pierna' + l], hp = B['pie' + l], i = l === 'L' ? iL : iR;
    const polo = _b.copy(rod).sub(mundo(sup, _a));
    pie.y += l === 'L' ? hL : hR;
    if (Math.abs(i) > 0.01) q.premultiply(_qa.setFromAxisAngle(_a.set(1, 0, 0).applyQuaternion(char.quaternion), i));
    ik2(sup, inf, hp, pie, polo);
    // el pie conserva su apoyo
    quatMundo(inf, _qp).invert();
    hp.quaternion.copy(_qp.multiply(q));
    hp.updateMatrixWorld(true);
  }
}

// ---------- Pies en el piso de verdad ----------
// Solo para los de cerca (main.js pasa x.suelo): en una pendiente o una escalera cada pie va a la altura del piso que tiene
// abajo, la suela se inclina con él y la cadera baja lo que pida el pie de más abajo. Se mira un pie por cuadro, así son dos
// consultas del piso por personaje.
const ESCALON = 0.5;
export function vidaPiso(u, char, dt, suelo, speed) {
  const V = u.vida, B = u.B;
  if (suelo) {
    const l = (V.turno = V.turno === 'L' ? 'R' : 'L'), pie = B['pie' + l], y = char.position.y;
    pie.getWorldPosition(_a);
    _b.set(0, 0, -1).applyQuaternion(char.quaternion);
    let h = suelo(_a.x, _a.z, y + ESCALON) - y, p = suelo(_a.x + _b.x * 0.2, _a.z + _b.z * 0.2, y + ESCALON) - y;
    if (!(Math.abs(h) < ESCALON)) h = p = 0;           // un borde o el vacío: como en lo plano
    V['pisoH' + l] = h;
    // el pie que viene en el aire no tira de la cadera; corriendo, el de atrás despega estirado y pide menos
    V['pisoB' + l] = Math.max(0, -h) * (1 - escalon(0.12, 0.28, _a.y - y)) * (1 - 0.5 * escalon(1, 5, speed));
    V['pisoI' + l] = Math.abs(p - h) < 0.17 ? Math.atan2(p - h, 0.2) : 0;     // más empinado es un escalón: pie plano
  }
  for (const l of 'LR') {
    V['h' + l] = suave(V['h' + l], (suelo ? 1 : 0) * V['pisoH' + l], 16, dt);
    V['i' + l] = suave(V['i' + l], (suelo ? 1 : 0) * V['pisoI' + l], 12, dt);
  }
  const { hL, hR, iL, iR } = V;
  V.baja = suave(V.baja, suelo ? Math.max(V.pisoBL, V.pisoBR) : 0, speed > 1 ? 9 : 14, dt);
  if (Math.abs(hL) < 0.008 && Math.abs(hR) < 0.008 && Math.abs(iL) < 0.03 && Math.abs(iR) < 0.03 && V.baja < 0.008) return;
  bajarCadera(u, char, V.baja * 0.95, hL, hR, iL, iR);
  // cuesta arriba el cuerpo se tira hacia la loma; cuesta abajo, un poco para atrás
  const cuesta = clamp((iL + iR) / 2, -0.6, 0.6);
  rotar(B.spine, _a.set(1, 0, 0).applyQuaternion(char.quaternion), -cuesta * (cuesta > 0 ? 0.3 : 0.15));
}
// IK de dos huesos sin crear objetos: lleva la punta a 'destino' con la articulación hacia 'polo'.
const _S = new THREE.Vector3(), _C = new THREE.Vector3(), _H = new THREE.Vector3(), _dir = new THREE.Vector3(), _per = new THREE.Vector3(), _cod = new THREE.Vector3();
export function ik2(sup, inf, punta, destino, polo) {
  mundo(sup, _S); mundo(inf, _C); mundo(punta, _H);
  const l1 = _C.distanceTo(_S), l2 = _H.distanceTo(_C);
  _dir.copy(destino).sub(_S);
  const d = clamp(_dir.length(), 0.05, l1 + l2 - 1e-3);
  _dir.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  _per.copy(polo).addScaledVector(_dir, -polo.dot(_dir));
  if (_per.lengthSq() < 1e-8) _per.set(0, -1, 0);
  _per.normalize();
  _cod.copy(_S).addScaledVector(_dir, l1 * cosA).addScaledVector(_per, l1 * Math.sqrt(1 - cosA * cosA));
  alinear(sup, _c.copy(_C).sub(_S), _d.copy(_cod).sub(_S));
  mundo(inf, _C); mundo(punta, _H);
  alinear(inf, _c.copy(_H).sub(_C), _d.copy(_S).addScaledVector(_dir, d).sub(_C));
}
// Gira un hueso (en el mundo) para que el vector a pase a apuntar como b.
function alinear(bone, a, b) {
  a.normalize(); b.normalize();
  _e.crossVectors(a, b);
  const s = _e.length();
  if (s < 1e-6) return;
  const ang = Math.atan2(s, a.dot(b));
  _r.copy(_e).divideScalar(s);
  rotar(bone, _r, ang);
  bone.updateMatrixWorld(true);
}

// Levanta el cuerpo si en la mezcla de dos poses (al tirarse al piso y al levantarse) un pie queda debajo del suelo.
export function noHundirPies(u, char) {
  const B = u.B;
  char.updateWorldMatrix(true, false);
  u.pivote.updateMatrixWorld(true);
  const piso = char.matrixWorld.elements[13];
  let falta = 0;
  for (const [h, alto] of [[B.pieL, 0.085], [B.pieR, 0.085], [B.dedosL, 0.035], [B.dedosR, 0.035]]) {
    if (h) falta = Math.max(falta, piso + alto - h.matrixWorld.elements[13]);
  }
  if (falta > 0.002) u.pivote.position.y += falta;
}

// ---------- Golpe recibido ----------
// dx, dz: hacia dónde empuja, en el mundo; fuerza de 0 a 1. Es un resorte: no corta ninguna otra animación.
export function sacudir(char, dx, dz, fuerza = 0.6) {
  const V = char.userData.vida;
  if (!V) return;
  const l = Math.hypot(dx, dz) || 1;
  V.gvx += (dx / l) * fuerza * 7;
  V.gvz += (dz / l) * fuerza * 7;
}
const G_W = 2 * Math.PI * 3.6, G_Z = 0.5;
export function vidaGolpe(u, dt) {
  const V = u.vida, B = u.B;
  if (!V.gx && !V.gz && !V.gvx && !V.gvz) return;
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
  for (let i = 0; i < n; i++) {
    V.gvx += (-G_W * G_W * V.gx - 2 * G_Z * G_W * V.gvx) * h; V.gx += V.gvx * h;
    V.gvz += (-G_W * G_W * V.gz - 2 * G_Z * G_W * V.gvz) * h; V.gz += V.gvz * h;
  }
  const g = Math.hypot(V.gx, V.gz);
  if (g < 5e-4 && Math.hypot(V.gvx, V.gvz) < 5e-3) { V.gx = V.gz = V.gvx = V.gvz = 0; return; }
  const ang = Math.min(g, 0.3);
  _r.set(V.gz / (g || 1), 0, -V.gx / (g || 1));   // arriba × empuje: el torso se va hacia el empuje
  _s.copy(_r);
  rotar(B.spine1, _s, ang * 0.5);
  rotar(B.spine2, _s, ang * 0.6);
  rotar(B.head, _s, ang * 0.55);
}
