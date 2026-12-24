// Pedazos 3D que saltan, rebotan y quedan un ratito en el piso: escombros de lo que se rompe, cascotes de las explosiones
// y las vainas que escupen las armas. Todos en una sola malla instanciada (una llamada de dibujo) con tope: si se llena,
// el nuevo ocupa el lugar del más viejo. Reemplaza a los escombros que eran una malla cada uno.
import * as THREE from 'three';
import { azar } from './particulas.js';

const MAX = 220;
// proporciones de un pedazo según el material: tablas largas, cascotes, chapas
const TALLE = {
  madera: () => [azar(0.07, 0.16), azar(0.04, 0.09), azar(0.35, 0.95)],
  piedra: () => [azar(0.14, 0.42), azar(0.12, 0.32), azar(0.14, 0.4)],
  metal: () => [azar(0.18, 0.5), azar(0.02, 0.05), azar(0.2, 0.6)],
};

/** suelo(x, z, y): altura del piso debajo de ese punto. */
export function crearEscombros(scene, suelo) {
  // una caja con las esquinas corridas, para que no parezcan ladrillos
  const geo = new THREE.BoxGeometry(1, 1, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (n) => Math.sin(x * 12.9 * n + y * 78.2 + z * 37.7 * n) * 0.13;
    p.setXYZ(i, x + k(1), y + k(2), z + k(3));
  }
  geo.computeVertexNormals();
  const malla = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), MAX);
  malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  malla.setColorAt(0, new THREE.Color());
  malla.instanceColor.setUsage(THREE.DynamicDrawUsage);
  Object.assign(malla, { frustumCulled: false, count: 0, name: 'escombros' });
  malla.raycast = () => {};
  malla.userData.keep = true;
  scene.add(malla);
  const vivos = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), D = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), E = new THREE.Vector3();

  /** Un pedazo. piso: altura donde rebota (si no se sabe, se pregunta). */
  function tirar(x, y, z, vx, vy, vz, talle, color, vida, piso = suelo(x, z, y + 0.3), rebota = 0.35) {
    if (vivos.length >= MAX) vivos.shift();
    const eje = new THREE.Vector3(azar(-1, 1), azar(-1, 1), azar(-1, 1)).normalize();
    vivos.push({ x, y, z, vx, vy, vz, s: talle, c: Array.isArray(color) ? new THREE.Color().fromArray(color) : new THREE.Color(color), t: 0, vida, piso, rebota, eje, giro: azar(4, 16), q: new THREE.Quaternion().setFromAxisAngle(eje, azar(0, 6)), quieto: false });
  }
  /** Algo de tamaño caja [x0, y0, z0, x1, y1, z1] que se rompe en n pedazos. */
  function romper(caja, color, clase, n) {
    const [x0, y0, z0, x1, y1, z1] = caja, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, piso = suelo(cx, cz, y0 + 0.5);
    const talle = TALLE[clase] || TALLE.piedra;
    C.set(color || '#aaaaaa');
    for (let i = 0; i < n; i++) {
      const x = azar(x0, x1), y = azar(y0, y1), z = azar(z0, z1), k = azar(0.75, 1.15);
      tirar(x, y, z, (x - cx) * 1.6 + azar(-1.8, 1.8), azar(0.5, 5), (z - cz) * 1.6 + azar(-1.8, 1.8), talle(), P.set(C.r, C.g, C.b).multiplyScalar(k).toArray(), azar(1.2, 2.2), Math.min(piso, y));
    }
  }
  function update(dt) {
    for (let i = vivos.length - 1; i >= 0; i--) {
      const e = vivos[i];
      e.t += dt;
      if (e.t >= e.vida) { vivos.splice(i, 1); continue; }
      if (e.quieto) continue;
      e.vy -= 18 * dt;
      e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
      const base = e.piso + e.s[1] * 0.5;
      if (e.y < base) {
        e.y = base;
        if (e.vy < -1.6) { e.vy *= -e.rebota; e.vx *= 0.6; e.vz *= 0.6; e.giro *= 0.6; e.pico = e.vy; } else {
          // se acuesta y queda
          e.quieto = true; E.set(0, 1, 0).applyQuaternion(e.q);
          D.setFromUnitVectors(E, P.set(0, E.y < 0 ? -1 : 1, 0)); e.q.premultiply(D);
        }
      }
      if (!e.quieto) e.q.premultiply(Q.setFromAxisAngle(e.eje, e.giro * dt));
    }
    malla.count = vivos.length;
    malla.visible = vivos.length > 0;
    if (!vivos.length) return;
    for (let i = 0; i < vivos.length; i++) {
      const e = vivos[i], k = Math.min(1, (e.vida - e.t) * 4); // al final se achica
      malla.setMatrixAt(i, M.compose(P.set(e.x, e.y, e.z), e.q, S.set(e.s[0] * k, e.s[1] * k, e.s[2] * k)));
      malla.setColorAt(i, e.c);
    }
    for (const a of [malla.instanceMatrix, malla.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, vivos.length * a.itemSize); a.needsUpdate = true; }
  }
  return { tirar, romper, update, vaciar() { vivos.length = 0; malla.count = 0; malla.visible = false; }, get cuantos() { return vivos.length; }, MAX, malla };
}
