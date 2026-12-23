// Suministros en pantalla: la caja que baja colgada del globo, el haz de luz que la marca de lejos y la tapa que se abre.
// El servidor manda su estado ('suministro') solo cuando cambia; la altura sale de la hora (suministros.js).
import * as THREE from 'three';
import { cloneAsset } from './assets.js';
import { aditivo, texturasLoot, SALTOS } from './loot.js';
import { SUMINISTRO, alturaSuministro, chocarSuministro, enElPiso } from './suministros.js';

const CUELGA = 2.6;                       // m de la caja al nudo del globo (granadas_modelos.py)
const GLOBO = { y: CUELGA + 2.9, r: 2.05 }; // centro y radio para los tiros
const ALTO_HAZ = 70, TAPA_ABIERTA = 1.95;
const COLOR = '#5fc4ff';

export function crearSuministros({ scene, camera, me, getWorld, now, fx, sfx, anunciar }) {
  const lista = [];

  function modelo() {
    const g = new THREE.Group();
    const glb = cloneAsset('suministro', null, { BrilloCofre: '#ffb347' });
    if (glb) g.add(glb);
    else { const c = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1.1), new THREE.MeshStandardMaterial({ color: '#2f6fb5' })); c.position.y = 0.45; g.add(c); }
    const globo = glb?.getObjectByName('globo') || new THREE.Group();
    globo.position.y = CUELGA;
    let brillo = null;
    glb?.traverse((o) => { if (o.isMesh && o.material.name === 'BrilloCofre') { brillo = o.material; brillo.emissive = new THREE.Color('#ffb347'); brillo.emissiveIntensity = 0; } });
    // mezcla normal: sumando luz, contra el cielo claro no se veía. La textura es fuerte arriba, por eso va dada vuelta
    const haz = new THREE.Mesh(new THREE.PlaneGeometry(5, ALTO_HAZ).rotateZ(Math.PI).translate(0, ALTO_HAZ / 2, 0), aditivo(texturasLoot().haz, COLOR, 0.8));
    haz.material.blending = THREE.NormalBlending;
    haz.material.fog = false;
    haz.frustumCulled = false;
    haz.renderOrder = 1;
    g.add(haz);
    return { g, globo, tapa: glb?.getObjectByName('suministro_tapa') || null, brillo, haz };
  }

  /** Mensaje 'suministro': uno nuevo, o algo que cambió en uno que ya estaba. */
  function llega(m) {
    let e = lista.find((x) => x.s.id === m.s.id);
    if (!e) {
      e = { s: m.s, ...modelo(), abre: -1, piso: false, fase: Math.random() * 6 };
      e.g.position.set(m.s.x, 0, m.s.z);
      e.g.rotation.y = e.fase;
      scene.add(e.g);
      lista.push(e);
      if (m.s.ab) { e.abre = 9; if (e.tapa) e.tapa.rotation.x = TAPA_ABIERTA; }
      e.piso = enElPiso(m.s, now());
      if (m.nuevo) { anunciar('Cae un suministro', 'Buscá el globo: trae un arma épica o legendaria'); sfx.suministro?.({ x: m.s.x, y: m.s.y0 - 40, z: m.s.z }); }
    } else {
      if (m.s.ab && !e.s.ab) {
        e.abre = 0;
        const p = e.g.position;
        sfx.chest({ x: p.x, y: p.y, z: p.z });
        SALTOS.push({ position: p.clone(), t: performance.now() }); // lo que trae sale volando de la caja
      }
      e.s = m.s;
    }
    if (m.pum) {
      const y = e.g.position.y + GLOBO.y, { x, z } = e.g.position;
      for (const c of ['#2f6fd0', '#f2f4f6', '#ff7a1c']) fx.romper([x - 1.6, y - 1.6, z - 1.6, x + 1.6, y + 1.6, z + 1.6], c);
      sfx.escudoRoto?.({ x, y, z });
    }
    chocarSuministro(getWorld(), e.s, now());
  }

  function update(dt) {
    const t = now();
    for (const e of lista) {
      const y = alturaSuministro(e.s, t), abajo = enElPiso(e.s, t), cae = !abajo;
      e.g.position.y = y;
      e.fase += dt;
      // se hamaca con el viento mientras baja
      const k = cae && e.s.globo ? 1 : 0;
      e.g.rotation.x = Math.sin(e.fase * 0.9) * 0.05 * k; e.g.rotation.z = Math.cos(e.fase * 0.7) * 0.06 * k;
      e.globo.visible = !!e.s.globo && cae;
      if (abajo && !e.piso) {
        fx.aterrizar(e.g.position, false, 1.6);
        const d = me.pos.distanceTo(e.g.position);
        if (d < 40) fx.sacudir((1 - d / 40) * 0.25);
        sfx.aterrizar?.(1, false, { x: e.s.x, y, z: e.s.z });
        chocarSuministro(getWorld(), e.s, t);
      }
      e.piso = abajo;
      e.haz.visible = e.abre < 0;
      if (e.haz.visible) {
        e.haz.rotation.y = Math.atan2(camera.position.x - e.s.x, camera.position.z - e.s.z) - e.g.rotation.y;
        e.haz.material.opacity = 0.72 + 0.14 * Math.sin(e.fase * 2.2);
      }
      if (e.abre >= 0 && e.abre < 5) {
        e.abre += dt;
        const p = Math.min(1, e.abre / 0.5) - 1;
        if (e.tapa) e.tapa.rotation.x = TAPA_ABIERTA * (1 + 2.9 * p * p * p + 1.9 * p * p);
        if (e.brillo) e.brillo.emissiveIntensity = 0.5 + 5 * Math.exp(-e.abre * 1.2);
      }
    }
  }

  /** El que se puede abrir desde donde está el jugador: { id, d } o null. */
  function cercano() {
    let m = null;
    const t = now();
    for (const { s } of lista) {
      if (s.ab || !enElPiso(s, t)) continue;
      const d = Math.hypot(s.x - me.pos.x, s.z - me.pos.z);
      if (d < SUMINISTRO.alcance && Math.abs(s.piso - me.pos.y) < 2.5 && (!m || d < m.d)) m = { id: s.id, d };
    }
    return m;
  }

  // Tiros: al globo se le puede pegar; la caja frena la bala y nada más.
  const _c = new THREE.Vector3(), _caja = new THREE.Box3(), _r = new THREE.Ray(), _p = new THREE.Vector3(), _e = new THREE.Sphere();
  function rayo(o, d, near, far) {
    let m = null;
    _r.set(o, d);
    const ver = (sum) => { const t = _p.distanceTo(o); if (t > near && t < (m?.dist ?? far)) m = sum === undefined ? { dist: t } : { dist: t, sum }; };
    for (const e of lista) {
      const y = e.g.position.y;
      if (e.globo.visible && _r.intersectSphere(_e.set(_c.set(e.s.x, y + GLOBO.y, e.s.z), GLOBO.r), _p)) ver(e.s.id);
      _caja.min.set(e.s.x - 0.65, y, e.s.z - 0.65); _caja.max.set(e.s.x + 0.65, y + 0.95, e.s.z + 0.65);
      if (_r.intersectBox(_caja, _p)) ver();
    }
    return m;
  }

  function reiniciar(l = []) {
    for (const e of lista) { scene.remove(e.g); e.haz.geometry.dispose(); e.haz.material.dispose(); }
    lista.length = 0;
    for (const s of l || []) llega({ s });
  }
  return { llega, update, reiniciar, cercano, rayo, lista, buscar: (id) => lista.find((e) => e.s.id === id)?.s || null };
}
