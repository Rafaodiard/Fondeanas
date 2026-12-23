// Eliminación: el que pierde cae, baja un dron de rescate, lo levanta con un haz de luz y se lo lleva deshecho en puntitos.
// La pose es de rig.js (rigEliminar, clips Eliminado y EliminadoAtras) y el deshacerse, del shader de aspecto.js (disolver).
import * as THREE from 'three';
import { animateCharacter } from './models.js';
import { rigEliminar, rigRevivir, ELIMINADO } from './rig.js';
import { disolver } from './aspecto.js';

const DURA = 2.15;                    // segundos hasta que el dron se fue
const ALTO = 3.5;                     // m sobre los pies donde se para el dron
const CELESTE = '#59d8ff';
const suave = THREE.MathUtils.smoothstep;

let piezas = null;
function armarPiezas() {
  if (piezas) return piezas;
  const casco = new THREE.MeshStandardMaterial({ color: '#f2f5f8', roughness: 0.35, metalness: 0.1 });
  const oscuro = new THREE.MeshStandardMaterial({ color: '#2b3440', roughness: 0.5, metalness: 0.4 });
  const luz = new THREE.MeshBasicMaterial({ color: CELESTE, toneMapped: false });
  const helice = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  // haz: un cono abierto que se apaga hacia abajo y hacia los bordes
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const hazTex = new THREE.CanvasTexture(cv);
  const hazGeo = new THREE.CylinderGeometry(0.16, 0.85, 1, 20, 1, true); hazGeo.translate(0, -0.5, 0);
  return (piezas = {
    casco, oscuro, luz, helice, hazTex, hazGeo,
    cuerpo: new THREE.SphereGeometry(0.34, 18, 12).scale(1, 0.52, 1), aro: new THREE.TorusGeometry(0.33, 0.045, 8, 22).rotateX(Math.PI / 2), lente: new THREE.SphereGeometry(0.15, 14, 10),
    brazo: new THREE.BoxGeometry(0.46, 0.05, 0.08).translate(0.43, 0.03, 0), motor: new THREE.CylinderGeometry(0.06, 0.075, 0.12, 10).translate(0.64, 0.07, 0), disco: new THREE.CircleGeometry(0.24, 18).rotateX(-Math.PI / 2).translate(0.64, 0.145, 0),
    pala: new THREE.BoxGeometry(0.44, 0.012, 0.045),
  });
}
function crearDron() {
  const P = armarPiezas(), d = new THREE.Group(), palas = [];
  d.add(new THREE.Mesh(P.cuerpo, P.casco), new THREE.Mesh(P.aro, P.oscuro));
  const l = new THREE.Mesh(P.lente, P.luz); l.position.y = -0.13; d.add(l);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Group(); b.rotation.y = Math.PI / 4 + i * Math.PI / 2;
    const p = new THREE.Mesh(P.pala, P.oscuro); p.position.set(0.64, 0.14, 0); palas.push(p);
    b.add(new THREE.Mesh(P.brazo, P.oscuro), new THREE.Mesh(P.motor, P.casco), new THREE.Mesh(P.disco, P.helice), p);
    d.add(b);
  }
  // el material del haz es de cada uno: se apaga por separado
  const haz = new THREE.Mesh(P.hazGeo, new THREE.MeshBasicMaterial({ color: CELESTE, map: P.hazTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  haz.position.y = -0.15;
  d.add(haz);
  d.traverse((o) => { o.castShadow = false; });
  return { d, palas, haz };
}

/** crearEliminaciones({ scene, fx }) → { empezar, update, cortar, reiniciar, activa } */
export function crearEliminaciones({ scene, fx }) {
  const lista = [];

  // mesh: el personaje (queda donde está). dx, dz: hacia dónde iba el golpe. cartel: el nombre, que se esconde.
  function empezar(mesh, { dx = 0, dz = 0, color = '#ffffff', cartel = null, dron = true } = {}) {
    cortar(mesh);
    if (!rigEliminar(mesh, dx, dz)) return false;
    const e = { mesh, t: 0, color, cartel, dron: dron ? crearDron() : null, dis: null, chispas: false, lado: Math.random() * 6.28 };
    if (e.dron) { e.dron.d.scale.setScalar(0.001); scene.add(e.dron.d); }
    lista.push(e);
    return true;
  }
  function terminar(e) {
    if (e.dron) { scene.remove(e.dron.d); e.dron.haz.material.dispose(); }
    e.dis?.volver();
    rigRevivir(e.mesh);
    e.mesh.visible = false;
  }
  function cortar(mesh) { const i = lista.findIndex((e) => e.mesh === mesh); if (i >= 0) { terminar(lista[i]); lista.splice(i, 1); } }
  function reiniciar() { for (const e of lista) terminar(e); lista.length = 0; }

  function update(dt) {
    for (let i = lista.length - 1; i >= 0; i--) {
      const e = lista[i];
      e.t += dt;
      if (e.t >= DURA) { terminar(e); lista.splice(i, 1); continue; }
      const p = e.mesh.position, t = e.t, k = suave(t, ELIMINADO.SUBE - 0.05, ELIMINADO.DUR);
      e.mesh.visible = t < ELIMINADO.DUR;
      if (e.cartel) e.cartel.visible = false;
      if (e.mesh.visible) {
        animateCharacter(e.mesh, 'eliminado', 0, dt, false, {});
        if (k > 0) { e.dis ||= disolver(e.mesh); e.dis.poner(k); }
      }
      if (!e.chispas && t > ELIMINADO.SUBE + 0.12) { e.chispas = true; fx?.eliminado(p, e.color); }
      if (!e.dron) continue;
      // llega de costado desde arriba, se clava encima y se va para arriba
      const { d, palas, haz } = e.dron, llega = suave(t, 0.02, 0.42), va = t > ELIMINADO.DUR ? (t - ELIMINADO.DUR) / (DURA - ELIMINADO.DUR) : 0;
      const lejos = (1 - llega) * 5;
      d.position.set(p.x + Math.sin(e.lado) * lejos, p.y + ALTO + (1 - llega) * 3.5 + va * va * 16 + Math.sin(t * 9) * 0.03, p.z + Math.cos(e.lado) * lejos);
      d.rotation.set(0, t * 1.4, (1 - llega) * 0.5);
      d.scale.setScalar(Math.max(0.001, Math.min(1, t * 6) * (1 - suave(va, 0.55, 1))));
      for (const h of palas) h.rotation.y += dt * 45;
      const prende = suave(t, ELIMINADO.HAZ - 0.08, ELIMINADO.HAZ + 0.08) * (1 - suave(t, ELIMINADO.DUR - 0.05, ELIMINADO.DUR + 0.12));
      haz.visible = prende > 0.01;
      haz.material.opacity = prende * (0.55 + 0.08 * Math.sin(t * 40));
      haz.scale.set(prende, ALTO - 0.1, prende);
    }
  }
  return { empezar, update, cortar, reiniciar, activa: (mesh) => lista.some((e) => e.mesh === mesh), get lista() { return lista; } };
}
