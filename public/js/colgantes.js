// Lo que cuelga del personaje y se mueve solo: capas, colas, alas y antenas (accesorios de skins.glb).
// El modelo viene rígido: acá se le arma una cadenita de huesos propia (3 a 5) y cada cuadro se la simula con inercia,
// peso, viento de la carrera y choques contra la cola y las piernas. aspecto.js lo ablanda al vestir y rig.js lo mueve.
import * as THREE from 'three';

// puntos: por dónde pasa la cadena, en metros y en la pose de reposo (el personaje mira a +Z); lo de antes del primero
// queda fijo. duro: cuánto tira a su forma. sigue: qué parte del andar no siente (1 = nada). freno: cuánto se amortigua.
// peso: cuánto cae. tope: ángulo máximo de cada eslabón. menea: vaivén propio [cuánto, veces por segundo]. choca: contra
// el cuerpo, 'plano' = como una tela ancha (no importa si la pierna está al costado), 'bola' = como un tubo.
const COLA = { duro: 1.5, sigue: 0.8, freno: 0.16, peso: 0.25, tope: 0.6, radio: 0.05, choca: 'bola' };
const COLGANTES = {
  acc_mochila_capa: { duro: 0.35, sigue: 0.55, freno: 0.2, peso: 0.9, tope: 0.75, radio: 0.02, choca: 'plano', aletea: 0.5,
    cadenas: [[[0, 1.42, -0.21], [0, 1.25, -0.25], [0, 1.08, -0.29], [0, 0.91, -0.34], [0, 0.72, -0.39]]] },
  acc_cola_zorro: { ...COLA, menea: [0.5, 0.55], cadenas: [[[0, 0.99, -0.16], [0, 0.94, -0.25], [0.02, 0.9, -0.33], [0.05, 0.82, -0.42], [0.1, 0.66, -0.53]]] },
  acc_cola_lobo: { ...COLA, menea: [0.4, 0.5], cadenas: [[[0, 0.98, -0.16], [0, 0.9, -0.25], [0, 0.8, -0.34], [0.01, 0.58, -0.44]]] },
  acc_cola_gato: { ...COLA, peso: 0.05, menea: [0.8, 0.4], cadenas: [[[0, 0.98, -0.16], [0, 0.89, -0.3], [0.02, 1.03, -0.43], [0.03, 1.15, -0.49], [0.05, 1.31, -0.5]]] },
  acc_cola_dragon: { ...COLA, duro: 1.8, menea: [0.5, 0.3], radio: 0.06, cadenas: [[[0, 1, -0.17], [0, 0.85, -0.33], [0.03, 0.66, -0.44], [0.08, 0.4, -0.5], [0.14, 0.1, -0.54]]] },
  acc_cola_diablo: { ...COLA, peso: 0.05, menea: [0.9, 0.45], cadenas: [[[0, 0.97, -0.16], [0, 0.86, -0.3], [0.03, 0.9, -0.42], [0.1, 1.1, -0.48]]] },
  acc_antenas: { duro: 3, sigue: 0.75, freno: 0.05, peso: 0, tope: 0.5, radio: 0, cadenas: [[[-0.05, 1.98, 0.08], [-0.1, 2.09, 0.1]], [[0.05, 1.98, 0.08], [0.1, 2.09, 0.1]]] },
  acc_mochila_alas_dragon: { duro: 3, sigue: 0.75, freno: 0.12, peso: 0.05, tope: 0.35, radio: 0, menea: [0.25, 0.35], aletea: 0.35, abanico: true,
    cadenas: [[[-0.1, 1.5, -0.27], [-0.3, 1.55, -0.32], [-0.6, 1.6, -0.4]], [[0.1, 1.5, -0.27], [0.3, 1.55, -0.32], [0.6, 1.6, -0.4]]] },
};
export const esColgante = (nombre) => nombre in COLGANTES;

const PASO = 1 / 60;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4();

// A qué eslabón va cada vértice: se busca el tramo más cercano de las cadenas. Los vértices son de todos (la geometría
// es una sola por modelo), los huesos son de cada personaje.
const pesadas = new Map();
function pesar(geo, matriz, nombre, malla) {
  const clave = `${nombre}:${malla}`;
  if (pesadas.has(clave)) return pesadas.get(clave);
  const { cadenas } = COLGANTES[nombre], pos = geo.attributes.position, n = pos.count;
  const idx = new Uint8Array(n * 4), peso = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    _a.fromBufferAttribute(pos, i).applyMatrix4(matriz);
    let mejor = Infinity, t = 0, base = 1, hueso0 = 1, largo = 1;
    for (const P of cadenas) {
      for (let j = 0; j < P.length - 1; j++) {
        _b.fromArray(P[j]); _c.fromArray(P[j + 1]).sub(_b);
        const k = _a.clone().sub(_b).dot(_c) / _c.lengthSq(), kk = Math.min(1, Math.max(0, k));
        const d = _a.distanceToSquared(_b.addScaledVector(_c, kk));
        if (d < mejor - 1e-9) { mejor = d; t = j + (j === 0 && k < 0 ? Math.max(-0.5, k) : kk); hueso0 = base; largo = P.length - 1; }
      }
      base += P.length - 1;
    }
    // el hueso 0 es el fijo; cada eslabón manda en la mitad de su tramo y se mezcla con el vecino
    const s = Math.min(largo - 1, Math.max(-1, t - 0.5)), j = Math.floor(s), f = s - j;
    idx[i * 4] = j < 0 ? 0 : hueso0 + j; idx[i * 4 + 1] = hueso0 + Math.min(largo - 1, j + 1);
    peso[i * 4] = 1 - f; peso[i * 4 + 1] = f;
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
  g.setIndex(geo.index);
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4));
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  g.boundingSphere = geo.boundingSphere;
  pesadas.set(clave, g);
  return g;
}

/** obj: copia del nodo de skins.glb. Devuelve un grupo con lo mismo pero blando; se simula después con moverColgantes. */
export function ablandar(obj, nombre) {
  const conf = COLGANTES[nombre], grupo = new THREE.Group();
  grupo.name = nombre;
  obj.updateMatrixWorld(true);
  const fijo = new THREE.Bone(), huesos = [fijo], inversas = [new THREE.Matrix4()], cadenas = [];
  grupo.add(fijo);
  for (const P of conf.cadenas) {
    const eslabones = [];
    let padre = fijo;
    for (let j = 0; j < P.length - 1; j++) {
      const h = new THREE.Bone();
      h.position.fromArray(P[j]); if (j) h.position.sub(_a.fromArray(P[j - 1]));
      padre.add(h); padre = h;
      huesos.push(h); inversas.push(new THREE.Matrix4().makeTranslation(-P[j][0], -P[j][1], -P[j][2]));
      const dir = V().fromArray(P[j + 1]).sub(_a.fromArray(P[j])), largo = dir.length();
      eslabones.push({ h, dir: dir.divideScalar(largo), largo, p: V(), antes: V() });
    }
    cadenas.push({ raiz: V().fromArray(P[0]), eslabones });
  }
  for (const h of huesos) h.quaternion._onChange(() => {});     // nadie lee sus ángulos: no hace falta recalcularlos
  const esqueleto = new THREE.Skeleton(huesos, inversas);
  let k = 0;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const m = new THREE.SkinnedMesh(pesar(o.geometry, o.matrixWorld, nombre, k++), o.material);
    m.name = o.name;
    m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow;
    m.matrixAutoUpdate = false;
    m.matrix.copy(o.matrixWorld);
    m.bind(esqueleto, o.matrixWorld.clone());
    m.boundingSphere = m.geometry.boundingSphere;
    grupo.add(m);
  });
  grupo.userData.blando = { conf, cadenas, esqueleto, raizAntes: V(), listo: false, sobra: 0, t: Math.random() * 100 };
  return grupo;
}

// ---------- Simulación ----------
const _raiz = V(), _cab = V(), _q = Q(), _qi = Q(), _qd = Q(), _rest = V(), _vel = V(), _sig = V(), _der = V(), _atr = V(), _mov = V(), _w = V(), _esc = V(), _eje = V();
const CUERPO = [['Hips', 0.17], ['Spine1', 0.17], ['LowerLegL', 0.11], ['LowerLegR', 0.11], ['FootL', 0.1], ['FootR', 0.1]];
const bolas = CUERPO.map(([, r]) => ({ p: V(), r }));

/** Todos los colgantes del personaje, después de poner la pose. quieto: vuelven a su forma y no se simulan. */
export function moverColgantes(u, char, dt, quieto = false) {
  let medido = false;
  for (const g of u.blandos) {
    const S = g.userData.blando, { conf } = S;
    if (quieto) { if (S.listo) { for (const c of S.cadenas) for (const e of c.eslabones) e.h.quaternion.identity(); S.listo = false; } continue; }
    g.updateWorldMatrix(true, false);
    g.matrixWorld.decompose(_raiz, _q, _esc);
    const escala = _esc.x;
    _raiz.fromArray(conf.cadenas[0][0]).applyMatrix4(g.matrixWorld);
    _mov.subVectors(_raiz, S.raizAntes);
    // recién puesto, un salto de lugar o mucho tiempo sin verse: arranca de la forma de reposo
    const nuevo = !S.listo || _mov.length() > 1.5 + dt * 60;
    S.raizAntes.copy(_raiz);
    S.t += dt;
    if (!medido && conf.choca) {
      medido = true;
      const cad = u.B.hips; cad.updateWorldMatrix(true, true);
      CUERPO.forEach(([n], i) => bolas[i].p.setFromMatrixPosition((u.colBones ||= CUERPO.map(([h]) => u.model.getObjectByName(h)))[i].matrixWorld));
    }
    _der.set(1, 0, 0).applyQuaternion(_q); _atr.set(0, 0, -1).applyQuaternion(_q);
    const v = dt > 0 ? _mov.length() / dt : 0, piso = char.position.y + 0.03;
    S.sobra = Math.min(S.sobra + dt, PASO * 6);
    const pasos = nuevo ? 1 : Math.floor(S.sobra / PASO);
    if (!nuevo) S.sobra -= pasos * PASO;
    S.cadenas.forEach((c, lado) => {
      for (let n = 0; n < Math.max(1, pasos); n++) {
        const simula = !nuevo && pasos > 0;
        _qi.copy(_q);
        // el avance del cuadro se reparte entre los pasos: a 15 cuadros por segundo la tela hace lo mismo que a 60
        const falta = simula ? 1 - (n + 1) / pasos : 0;
        _cab.copy(c.raiz).applyMatrix4(g.matrixWorld).addScaledVector(_mov, -falta);
        // lo que el andar le pasa de largo: los puntos acompañan al cuerpo una parte
        if (!nuevo) for (const e of c.eslabones) { const k = conf.sigue / Math.max(1, pasos); e.p.addScaledVector(_mov, k); e.antes.addScaledVector(_mov, k); }
        c.eslabones.forEach((e, i) => {
          const L = e.largo * escala;
          _rest.copy(e.dir).applyQuaternion(_qi);
          if (nuevo) { e.p.copy(_cab).addScaledVector(_rest, L); e.antes.copy(e.p); }
          _sig.copy(e.p);
          if (simula) {
            _vel.subVectors(e.p, e.antes).multiplyScalar(1 - conf.freno);
            e.antes.copy(e.p);
            _sig.add(_vel).addScaledVector(_rest, conf.duro * PASO);
            _sig.y -= conf.peso * PASO;
            const t = S.t + n * PASO;
            if (conf.menea) _sig.addScaledVector(conf.abanico ? _atr : _der, Math.sin(t * conf.menea[1] * 6.283 - i * 0.7) * conf.menea[0] * PASO);
            if (conf.aletea) _sig.addScaledVector(_atr, Math.sin(t * (9 + v * 0.6) - i * 1.4 + lado) * conf.aletea * Math.min(1, v / 9) * PASO);
          }
          if (conf.choca) {
            for (const b of bolas) {
              _w.subVectors(_sig, b.p).addScaledVector(_mov, falta);
              if (conf.choca === 'plano') _w.addScaledVector(_der, -_w.dot(_der));   // tela ancha: solo cuenta arriba-abajo y atrás-adelante
              const d = _w.length(), r = b.r + conf.radio;
              if (d < r) { // sale para atrás, nunca por adelante
                const ad = _w.dot(_atr), at = Math.sqrt(Math.max(0, r * r - d * d + ad * ad));
                _sig.addScaledVector(_atr, at - ad);
              }
            }
            if (_sig.y < piso) _sig.y = piso;
          }
          _w.subVectors(_sig, _cab).normalize();
          const ang = _w.angleTo(_rest);
          if (ang > conf.tope) { _eje.crossVectors(_rest, _w); if (_eje.lengthSq() > 1e-10) _w.copy(_rest).applyAxisAngle(_eje.normalize(), conf.tope); else _w.copy(_rest); }
          e.p.copy(_cab).addScaledVector(_w, L);
          _qd.setFromUnitVectors(_rest, _w);
          // giro del eslabón en los ejes de su padre: inv(q) · giro · q
          e.h.quaternion.copy(_qi).invert().multiply(_qd).multiply(_qi);
          _qi.premultiply(_qd);
          _cab.copy(e.p);
        });
      }
    });
    S.listo = true;
  }
}

/** Al desvestir: libera la textura de huesos. */
export function soltarColgante(g) { g.userData.blando?.esqueleto.dispose(); }
