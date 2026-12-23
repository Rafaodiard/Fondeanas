// La escena de atrás del menú, la sala y los resultados: la pista de verdad con los karts estacionados en la recta.
import * as THREE from 'three';
import { pistaDe } from './pistas.js';
import { Mundo } from './mundo.js';
import { Kart3D, prepararKarts } from './kart3d.js';
import { entorno } from './luz.js';
import * as TX from './texturas.js';

export class Garaje {
  constructor(render, calidad) { this.render = render; this.calidad = calidad; this.cam = new THREE.PerspectiveCamera(34, 1, 0.2, 1300); this.t = 0; this.karts = []; this.modo = 'menu'; this.pos = new THREE.Vector3(); this.mira = new THREE.Vector3(); this.ya = true; }
  async armar(id) {
    await prepararKarts();
    const p = this.pista = pistaDe(id), m = await new Mundo(p).armar({ sombra: this.calidad.sombra, decorado: this.calidad.decorado, simple: this.calidad.simple }); if (this.muerto) { m.soltar(); return; }
    const e = this.escena = new THREE.Scene(); this.mundo = m; e.add(m.grupo); const nb = m.tema.niebla; e.fog = new THREE.Fog(nb[0], nb[1], nb[2]);
    if (!this.calidad.simple) { const c = m.tema.cielo; e.environment = this.env = entorno(this.render, { arriba: c.arriba, horizonte: c.abajo, piso: m.tema.suelo.b, sol: c.colorSol, fuerza: m.tema.noche ? 6 : 14 }); e.environmentIntensity = m.tema.noche ? 0.8 : 0.5; }
    // los karts van delante de la meta, mirando a la cámara
    const q = p.eje.punto(p.sLargada + 9, 0); this.base = new THREE.Group(); this.base.position.set(q.x, q.y + 0.03, q.z); this.base.rotation.y = q.ang; e.add(this.base);
    this.sg = new THREE.PlaneGeometry(3.5, 4.2).rotateX(-Math.PI / 2); this.sm = new THREE.MeshBasicMaterial({ map: TX.sombraKart(), color: 0, transparent: true, opacity: 0.6, depthWrite: false }); this.podio = null;
    this.preparar(); this.ultima = null; if (this.pedido) this.mostrar(...this.pedido);
  }
  preparar() { const r = this.render; if (!this.escena) return; r.shadowMap.enabled = this.calidad.sombra > 0; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; r.toneMappingExposure = this.mundo.tema.luz.exposicion; }
  /** modo: 'menu' (uno solo), 'sala' (todos) o 'podio' (los tres primeros). lista: [{ id, piloto, kart, color, listo }] */
  mostrar(modo, lista) {
    this.pedido = [modo, lista]; if (!this.escena) return; const cambia = this.modo !== modo; this.modo = modo; if (cambia) this.vaiven = 0;
    while (this.karts.length > lista.length) { const k = this.karts.pop(); k.K.soltar(); k.s.removeFromParent(); }
    lista.forEach((j, i) => {
      let k = this.karts[i]; if (!k) { k = this.karts[i] = { K: new Kart3D({ ...j, simple: this.calidad.simple }), s: new THREE.Mesh(this.sg, this.sm), salta: 0.4 }; k.K.malla.receiveShadow = this.calidad.sombra > 0; this.base.add(k.K.raiz, k.s); }
      const c = `${j.id}${j.piloto}${j.kart}`; if (k.clave !== c) { if (k.clave) k.salta = 0.4; k.clave = c; } k.K.vestir(j.piloto, j.kart, j.color); k.K.malla.receiveShadow = this.calidad.sombra > 0; k.j = j;
      let x = 0, z = 0, y = 0, r = 0;
      if (modo === 'sala') { const n = lista.length, fila = n > 6 ? Math.ceil(n / 2) : n, f = i < fila ? 0 : 1, c2 = f ? n - fila : fila, u = (f ? i - fila : i) - (c2 - 1) / 2; x = -u * 2.25; z = -f * 3 - Math.abs(u) * 0.35; r = u * 0.07; } else if (modo === 'podio') { x = [0, 2.7, -2.7][i] || 0; y = [1.15, 0.75, 0.45][i] || 0; r = [0, -0.22, 0.22][i] || 0; }
      k.K.raiz.position.set(x, y, z); k.r = r; k.s.position.set(x, y + 0.02, z); k.s.rotation.y = r;
    });
    if (modo === 'podio' && !this.podio) {
      const g = this.podio = new THREE.Group(); [['#ffc72e', 0, 1.15], ['#dfe8f5', 2.7, 0.75], ['#ffa866', -2.7, 0.45]].forEach(([c, x, h]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.36, h, 36).translate(0, h / 2, 0), new THREE.MeshLambertMaterial({ color: c })); m.position.x = x; m.scale.z = 1.35; g.add(m); }); this.base.add(g);
    }
    if (this.podio) this.podio.visible = modo === 'podio';
  }
  cuadro(dt) {
    if (!this.escena) return; this.t += dt; const t = this.t, w = innerWidth, h = innerHeight; this.cam.aspect = w / h; const parado = w < h;
    for (const [i, k] of this.karts.entries()) { k.salta = Math.max(0, k.salta - dt); const s = Math.sin((1 - k.salta / 0.4) * Math.PI); k.K.cuerpo.position.y = k.salta > 0 ? s * 0.45 : 0; k.K.cuerpo.scale.setScalar(k.salta > 0 ? 0.85 + 0.15 * (1 - k.salta / 0.4) + s * 0.05 : 1); k.K.raiz.rotation.y = k.r + (k.salta > 0 ? k.salta * 3 : 0); k.K.posar(dt, { sentado: true, dir: this.modo === 'menu' ? Math.sin(t * 0.7) * 0.35 : 0, festejo: this.modo === 'podio' || k.j.listo, v: 0 }); void i; }
    const n = this.karts.length, a = Math.sin(t * 0.16) * (this.modo === 'menu' ? 0.32 : 0.07) + (this.modo === 'menu' ? 0.62 : 0), d = this.modo === 'menu' ? (parado ? 11 : 7.6) : this.modo === 'podio' ? (parado ? 17 : 13.5) : (parado ? 20 : 9.5 + Math.min(6, n) * 1.5), alto = this.modo === 'menu' ? 2.1 : this.modo === 'podio' ? 3 : 4.2, corre = this.modo === 'podio' && !parado ? -2.9 : 0;
    this.pos.set(Math.sin(a) * d, alto, Math.cos(a) * d); this.mira.set(-corre, parado ? 0 : this.modo === 'menu' ? 0.75 : 1, this.modo === 'sala' ? -0.8 : 0); this.pos.x -= corre; this.base.localToWorld(this.pos); this.base.localToWorld(this.mira);
    const q = this.ya ? 1 : 1 - Math.exp(-4 * dt); this.ya = false; this.cam.position.lerp(this.pos, q); (this.m2 ||= this.mira.clone()).lerp(this.mira, q); this.cam.lookAt(this.m2); this.cam.fov = 34; this.cam.updateProjectionMatrix();
    this.mundo.mover(dt, this.cam); this.render.render(this.escena, this.cam);
  }
  soltar() { this.muerto = true; for (const k of this.karts) k.K.soltar(); this.mundo?.soltar(); this.env?.dispose(); this.sg?.dispose(); this.sm?.dispose(); this.podio?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.escena = null; }
}
