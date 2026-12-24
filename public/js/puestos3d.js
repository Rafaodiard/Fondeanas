// Canjeadoras y bancos de mejoras en pantalla: el arma que gira en la vidriera, el brillo de su rareza y los destellos al
// usarlos. El puesto en sí es una estructura más del mapa (planosPuestos.js).
import * as THREE from 'three';
import { RARITIES, itemColor } from './items.js';
import { createItemMesh, aditivo, texturasLoot } from './loot.js';
import { armaDe, distanciaPuesto } from './puestos.js';
import { VIDRIERA } from './planosPuestos.js';

const VER = 60; // m: más lejos el arma no se distingue y no se dibuja

export function crearPuestos({ scene, camera, me, getWorld, fx, sfx }) {
  let lista = []; // una por puesto, en el orden de world.puestos: { p, o, g, giro }

  function vidriera(e) {
    if (e.g) { scene.remove(e.g); e.g.userData.soltar(); e.g = null; }
    if (!e.o) return;
    const it = armaDe(e.o), g = new THREE.Group(), giro = createItemMesh(it, itemColor(it)).userData.spin;
    giro.position.y = 0; giro.scale.setScalar(1.05);
    // fondo del color de la rareza, para que el arma (casi siempre oscura) se recorte
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.22), new THREE.MeshBasicMaterial({ color: RARITIES[e.o.rarity].color }));
    fondo.position.z = -0.4;
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.2), aditivo(texturasLoot().radial, '#ffffff', 0.6));
    halo.position.z = -0.385;
    g.add(fondo, halo, giro);
    g.userData.soltar = () => { for (const o of [fondo, halo]) { o.geometry.dispose(); o.material.dispose(); } };
    g.position.set(e.p.x, e.p.y + VIDRIERA.y, e.p.z);
    g.rotation.y = (e.p.r * Math.PI) / 2;
    g.translateZ(VIDRIERA.z);
    g.visible = false;
    scene.add(g);
    e.g = g; e.giro = giro;
  }

  /** Partida nueva: ofertas en el orden de world.puestos (null en los bancos). */
  function reiniciar(ofertas = []) {
    for (const e of lista) { e.o = null; vidriera(e); }
    lista = getWorld().puestos.map((p, i) => ({ p, o: ofertas?.[i] || null, g: null, giro: null }));
  }
  /** Mensaje 'puesto': alguien canjeó (o = oferta nueva) o mejoró su arma (arma). */
  function llega(m) {
    const e = lista[m.id];
    if (!e) return;
    const { p } = e, at = new THREE.Vector3(p.x, p.y + 1.5, p.z).lerp(new THREE.Vector3(p.fx, p.y + 1.5, p.fz), 0.5);
    const r = m.o ? e.o?.rarity ?? 2 : m.arma.rarity;
    if (m.o) { e.o = m.o; if (e.g) vidriera(e); }
    if (me.pos.distanceTo(at) > 90) return;
    fx.recoger(at, RARITIES[r].color, r);
    fx.chispas(at, RARITIES[r].color, m.o ? 8 : 16);
    if (m.o) sfx.chest(at); else sfx.structBreak('metal', at);
  }
  const _d = new THREE.Vector3();
  function update(dt) {
    for (const e of lista) {
      if (!e.o) continue;
      const cerca = _d.set(e.p.x, e.p.y, e.p.z).distanceTo(camera.position) < VER;
      if (cerca && !e.g) vidriera(e);
      if (!e.g) continue;
      e.g.visible = cerca;
      if (cerca) e.giro.rotation.y += dt * 1.1;
    }
  }
  /** El que se puede usar desde donde está el jugador: { id, d, tipo, oferta } o null. */
  function cercano() {
    let m = null;
    lista.forEach((e, id) => {
      const d = distanciaPuesto(e.p, me.pos.x, me.pos.y, me.pos.z);
      if (d < (m?.d ?? Infinity)) m = { id, d, tipo: e.p.tipo, oferta: e.o };
    });
    return m;
  }
  return { reiniciar, llega, update, cercano };
}
