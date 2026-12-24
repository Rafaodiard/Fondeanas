// Balas y cohetes que viajan (armas con `vel` en items.js: francotirador y lanzacohetes). Cada cliente los mueve y los
// choca contra lo que hay en ese momento (una pared levantada a tiempo frena el cohete). El que tiró avisa al servidor
// dónde pegó ('impacto'); en los demás es solo el dibujo.
import * as THREE from 'three';
import { WEAPONS } from './items.js';

const PASO = 1 / 60;

export function crearProyectiles({ scene, camera, fx, sfx, castRay, alPegar }) {
  const vivos = [];
  const geoCohete = new THREE.CylinderGeometry(0.07, 0.11, 0.62, 10).rotateX(Math.PI / 2);
  const matCohete = new THREE.MeshStandardMaterial({ color: '#c9d3c0', emissive: '#ff8a2a', emissiveIntensity: 0.6, roughness: 0.5 });
  const geoBala = new THREE.CylinderGeometry(0.018, 0.03, 1, 6).rotateX(Math.PI / 2);
  const matBala = new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _antes = new THREE.Vector3();

  /** from: boca del arma, v: velocidad (m/s), n: número de tiro si es propio. */
  function lanzar(w, from, v, { n = 0, mio = false } = {}) {
    const def = WEAPONS[w];
    const m = new THREE.Mesh(def.rocket ? geoCohete : geoBala, def.rocket ? matCohete : matBala);
    if (!def.rocket) m.scale.z = 5;
    m.position.copy(from);
    m.userData.keep = false;
    scene.add(m);
    vivos.push({ w, def, m, p: from.clone(), v: v.clone(), n, mio, hecho: 0, silbo: false });
    return vivos[vivos.length - 1];
  }

  function avanzar(b, dt) {
    const largo = b.v.length() * dt;
    if (largo < 1e-6) return false;
    _d.copy(b.v).normalize();
    const res = castRay(b.p, _d, largo, 0, !b.mio);
    if (res.dist < largo) {
      b.p.addScaledVector(_d, res.dist);
      // el cohete explota apenas antes de la superficie, así la explosión queda de este lado de la pared
      if (b.def.rocket) b.p.addScaledVector(_d, -Math.min(0.15, res.dist));
      alPegar(b, res, _d);
      return true;
    }
    b.p.addScaledVector(_d, largo);
    b.v.y -= (b.def.cae || 0) * dt;
    b.hecho += largo;
    if (b.hecho > b.def.range) { if (b.def.rocket) alPegar(b, { dist: 0 }, _d); return true; }
    return false;
  }

  function update(dt) {
    for (let i = vivos.length - 1; i >= 0; i--) {
      const b = vivos[i];
      let fin = false;
      _antes.copy(b.p);
      for (let t = dt; t > 1e-5 && !fin; t -= PASO) fin = avanzar(b, Math.min(PASO, t));
      if (b.def.rocket) fx.humoCohete(b.p, dt, _antes); else fx.estelaHumo(_antes, b.p);
      if (fin) { scene.remove(b.m); vivos.splice(i, 1); continue; }
      b.m.position.copy(b.p);
      b.m.lookAt(_p.copy(b.p).add(b.v));
      if (!b.def.rocket && !b.mio && !b.silbo && b.p.distanceTo(camera.position) < 7) { b.silbo = true; sfx.balaCerca(b.p); }
    }
  }
  const reiniciar = () => { for (const b of vivos) scene.remove(b.m); vivos.length = 0; };
  return { lanzar, update, reiniciar, get vivos() { return vivos; } };
}
