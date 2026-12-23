// Fotos chiquitas hechas con los modelos de verdad: caras de los pilotos, karts y poderes, para el menú y la pantalla de
// carrera. Se sacan una sola vez, al entrar.
import * as THREE from 'three';
import { Kart3D, prepararKarts } from './kart3d.js';
import { cargar, material } from './modelos.js';
import { PILOTOS, KARTS } from './catalogo.js';

export const FOTOS = { piloto: {}, kart: {}, poder: {} };
export async function sacarFotos(render, avance = () => {}) {
  await prepararKarts(); const mo = await cargar('poderes'); avance(0.4);
  const antes = { ratio: render.getPixelRatio(), t: render.getSize(new THREE.Vector2()), exp: render.toneMappingExposure, som: render.shadowMap.enabled }, L = 168;
  render.setPixelRatio(1); render.setSize(L, L, false); render.setClearColor(0, 0); render.toneMappingExposure = 1.1; render.shadowMap.enabled = false;
  const e = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50), sol = new THREE.DirectionalLight('#fff4de', 2.8), borde = new THREE.DirectionalLight('#8fd0ff', 1.4);
  sol.position.set(3, 5, 6); borde.position.set(-4, 3, -4); e.add(new THREE.HemisphereLight('#ffffff', '#a89a86', 1.7), sol, borde);
  const lienzo = document.createElement('canvas'), g = lienzo.getContext('2d');
  const foto = (w, h) => { render.render(e, cam); lienzo.width = w; lienzo.height = h; g.drawImage(render.domElement, 0, (L - L * h / w) / 2, L, L * h / w, 0, 0, w, h); return lienzo.toDataURL('image/png'); };
  const k = new Kart3D({ color: '#ff4b3a', simple: true }); e.add(k.raiz);
  for (const p of PILOTOS) { k.vestir(p.id, 'clasico', '#ff4b3a'); k.raiz.rotation.y = 0.42; for (let i = 0; i < 3; i++) k.posar(0.02, {}); cam.position.set(0, 1.55, 2.75); cam.lookAt(0, 1.33, -0.25); FOTOS.piloto[p.id] = foto(128, 128); }
  avance(0.7);
  KARTS.forEach((q, i) => { k.vestir(PILOTOS[i].id, q.id, ['#ff4b3a', '#ffc72e', '#2f8cff', '#35c86b', '#ff8a1f', '#a45bff'][i]); k.raiz.rotation.y = 0.75; k.posar(0.02, {}); cam.position.set(0, 1.7, 7.6); cam.lookAt(0, 0.72, 0); FOTOS.kart[q.id] = foto(160, 112); });
  k.raiz.visible = false; avance(0.85);
  const m = material({ simple: true, tinte: '#ff4b55' }); m.userData.luz.value = 0.8;
  const pose = { nitro: [0.1, -0.5, -0.35], bombucha: [0.1, 0.4, 0.25], barrilete: [0.05, 0.35, 0.15], dulce: [0.25, 0.3, 0], burbuja: [0, 0, 0], espuma: [0.1, 0.3, -0.3], bombo: [0.2, 0.5, 0], bondi: [0.15, 0.7, 0], alfajor: [-0.25, 0.4, 0], caja: [0.2, 0.6, 0], charco: [0.6, 0, 0] };
  for (const n in pose) {
    if (!mo[n]) continue; const o = new THREE.Mesh(mo[n], m), b = mo[n].boundingBox, c = b.getCenter(new THREE.Vector3()), r = mo[n].boundingSphere.radius, gr = new THREE.Group(); o.position.copy(c).negate(); gr.add(o); gr.rotation.set(...pose[n]); gr.scale.setScalar(1 / r); e.add(gr);
    cam.position.set(0, 0.35, 4.75); cam.lookAt(0, 0, 0); FOTOS.poder[n] = foto(128, 128); gr.removeFromParent();
  }
  FOTOS.poder.nitro3 = FOTOS.poder.nitro; FOTOS.poder.bombucha3 = FOTOS.poder.bombucha;
  k.soltar(); m.dispose(); render.setPixelRatio(antes.ratio); render.setSize(antes.t.x, antes.t.y, false); render.toneMappingExposure = antes.exp; render.shadowMap.enabled = antes.som; avance(1);
}
