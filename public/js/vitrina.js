// Vitrina del menú: el personaje con las skins puestas, parado en una plataforma, y las fotos (miniaturas) de cada
// skin para las tarjetas de la tienda, el casillero y las cajas. Usa su propio canvas y renderer (#vitrina), así no
// toca la escena del juego, y solo dibuja mientras el menú está a la vista.
// En la sala de espera el mismo canvas se muda al fondo de #lobby y muestra a los jugadores de la sala en fila, cada
// uno con sus skins y su nombre arriba (modo sala).
//   crearVitrina(canvas)        → { mostrar(sk, color), probar(id), soltar(), foto(id) → Promise<url>, activa(bool),
//                                   sala(lista | null, capaNombres) }
// Probar un baile lo baila en la plataforma con su música (musica.js); la foto de un baile es un cuadro del baile.
import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { setRigEnv, posarBaile } from './rig.js';
import { musica } from './musica.js';
import { createCharacter, animateCharacter, setHeld, createWeaponModel } from './models.js';
import { modeloPico, modeloMochila, envolver } from './aspecto.js'; // el tiempo de los efectos lo avanza main.js
import { cloneAsset } from './assets.js';
import { SKIN, EQUIPO_INICIAL, RAREZAS } from './skins.js';

const FOTO = { ancho: 256, alto: 256 };

export function crearVitrina(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  setRigEnv(renderer);

  // ---- escena de la vitrina ----
  const escena = new THREE.Scene();
  escena.add(new THREE.HemisphereLight('#e6f0ff', '#3a3550', 1.5));
  const sol = new THREE.DirectionalLight('#fff1d6', 2.6);
  sol.position.set(3, 7, 5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -5.5, right: 5.5, top: 6, bottom: -2, near: 0.5, far: 24 });
  escena.add(sol);
  const contra = new THREE.DirectionalLight('#9ad1ff', 1.6);
  contra.position.set(-4, 4, -6);
  escena.add(contra);
  const plataforma = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 0.16, 48), new THREE.MeshStandardMaterial({ color: '#2b3566', roughness: 0.5, metalness: 0.3 }));
  plataforma.position.y = -0.09;
  plataforma.receiveShadow = true;
  escena.add(plataforma);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.02, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
  aro.rotation.x = Math.PI / 2;
  aro.position.y = 0.005;
  escena.add(aro);
  const camara = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  const objetivo = new THREE.Vector3(0, 1.0, 0), posCam = new THREE.Vector3(0, 1.5, 6.8);
  // ancho: cuántos metros tienen que entrar a lo ancho (con un canvas angosto la cámara se aleja para no cortar la plataforma)
  const camObj = { obj: objetivo.clone(), pos: posCam.clone(), ancho: 2.1 };
  const TAN = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
  const _cam = new THREE.Vector3(), _p = new THREE.Vector3();

  // ---- modo sala: los jugadores de la sala de espera en fila ----
  const grupoSala = new THREE.Group();
  grupoSala.visible = false;
  escena.add(grupoSala);
  const geoPlat = new THREE.CylinderGeometry(0.62, 0.7, 0.14, 40), geoAro = new THREE.TorusGeometry(0.66, 0.022, 8, 56);
  const matPlat = new THREE.MeshStandardMaterial({ color: '#2b3566', roughness: 0.5, metalness: 0.3 });
  let enSala = false, claveSala = '', enFila = [], anchoSala = 2; // enFila: [{ obj, cabeza: Vector3, el }]

  let pj = null, equipo = { ...EQUIPO_INICIAL }, colorPj = '#ff5a5f', probando = null, giro = 0, girando = false, activa = true;
  let suelto = null; // pico o arma sola (cuando se prueba un pico o un envoltorio se muestra en la mano igual)

  function armar() {
    if (pj) escena.remove(pj);
    const sk = { ...equipo };
    const tipo = probando ? SKIN[probando].tipo : null;
    if (probando && tipo !== 'baile') sk[tipo] = probando;
    pj = createCharacter(colorPj, sk);
    pj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    pj.visible = !enSala;
    if (tipo === 'envoltorio') setHeld(pj, 'rifle', RAREZAS[SKIN[probando].rareza].color);
    pj.userData.estado = tipo === 'planeador' ? 'glider' : 'ground';
    pj.userData.baile = tipo === 'baile' ? SKIN[probando].clip : null;
    if (tipo === 'baile') musica.tocar(probando, { clave: `vitrina:${probando}:${Date.now()}` });
    else musica.parar();
    if (tipo === 'planeador') pj.position.y = 0.4;
    escena.add(pj);
    // la mochila se ve de espaldas
    giro = tipo === 'mochila' ? Math.PI : tipo === 'baile' ? -0.35 : 0;
    // encuadre según lo que se mira
    encuadrar();
  }
  function encuadrar() {
    if (enSala) return;
    const tipo = probando ? SKIN[probando].tipo : null;
    if (tipo === 'planeador') { camObj.obj.set(0, 4.6, 0); camObj.pos.set(0, 3.4, 19); camObj.ancho = 6; }
    else if (tipo === 'pico' || tipo === 'envoltorio') { camObj.obj.set(0.25, 1.15, 0); camObj.pos.set(0.6, 1.4, 4.2); camObj.ancho = 1.5; }
    else if (tipo === 'baile') { camObj.obj.set(0, 1.05, 0); camObj.pos.set(0, 1.55, 6.6); camObj.ancho = 2.6; } // con lugar para los brazos
    else { camObj.obj.set(0, 0.95, 0); camObj.pos.set(0, 1.45, 5.9); camObj.ancho = 2; }
  }

  // lista: [{ id, nombre, color, sk, yo, host }] (hasta 5 a la vista: vos al medio y los demás alternando a los costados)
  function ponerSala(lista, capa) {
    if (!lista && !enSala) return;
    enSala = !!lista;
    if (enSala) musica.parar('vitrina:'); // la música del baile que se estaba probando no sigue en la sala
    plataforma.visible = aro.visible = !enSala;
    if (pj) pj.visible = !enSala;
    grupoSala.visible = enSala;
    if (!enSala) {
      for (const f of enFila) f.el.remove();
      encuadrar();
      return;
    }
    const orden = [...lista.filter((p) => p.yo), ...lista.filter((p) => !p.yo)].slice(0, 5);
    const clave = JSON.stringify(orden.map((p) => [p.id, p.nombre, p.color, p.sk, p.host, p.yo]));
    if (clave === claveSala) {
      for (const f of enFila) if (f.el.parentNode !== capa) capa.append(f.el);
      encuadrarSala();
      return;
    }
    claveSala = clave;
    for (const f of enFila) f.el.remove();
    for (const o of [...grupoSala.children]) {
      grupoSala.remove(o);
      o.traverse((m) => { if (m.userData.aroSala) m.material.dispose(); });
    }
    enFila = [];
    const LUGAR = [0, 1, -1, 2, -2], SEP = 1.6;
    // con 2 o 4 la fila queda corrida para un lado: se centra
    const lugares = orden.map((_, i) => LUGAR[i]);
    const corrido = (Math.min(...lugares) + Math.max(...lugares)) / 2;
    orden.forEach((p, i) => {
      const x = (LUGAR[i] - corrido) * SEP, z = -Math.abs(LUGAR[i]) * 0.45;
      const base = new THREE.Group();
      base.position.set(x, 0, z);
      const plat = new THREE.Mesh(geoPlat, matPlat);
      plat.position.y = -0.07;
      plat.receiveShadow = true;
      const anillo = new THREE.Mesh(geoAro, new THREE.MeshBasicMaterial({ color: p.color || '#ffd23f' }));
      anillo.userData.aroSala = true;
      anillo.rotation.x = Math.PI / 2;
      anillo.position.y = 0.005;
      const c = createCharacter(p.color || '#ff5a5f', { ...EQUIPO_INICIAL, ...(p.sk || {}) });
      c.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      c.userData.estado = 'ground';
      // de frente a la cámara, un poco girados hacia el medio
      c.rotation.y = Math.PI - x * 0.12;
      // que no respiren todos al mismo tiempo
      for (let k = Math.floor(Math.random() * 25); k > 0; k--) animateCharacter(c, 'ground', 0, 0.1, false, {});
      base.add(plat, anillo, c);
      grupoSala.add(base);
      const el = document.createElement('div');
      el.className = 'sala-nombre' + (p.yo ? ' yo' : '');
      el.style.setProperty('--c', p.color || '#ffd23f');
      el.innerHTML = `${p.host ? '<i title="Anfitrión">👑</i>' : ''}<b></b>${p.yo ? '<small>vos</small>' : ''}`;
      el.querySelector('b').textContent = p.nombre;
      capa.append(el);
      enFila.push({ obj: c, cabeza: new THREE.Vector3(x, 2.02, z), el });
    });
    anchoSala = (Math.max(0, ...lugares.map((l) => Math.abs(l - corrido))) * SEP + 0.85) * 2;
    encuadrarSala();
  }
  function encuadrarSala() {
    camObj.obj.set(0, 1.25, -0.3);
    camObj.pos.set(0, 1.6, 7.4);
    camObj.ancho = anchoSala;
  }

  function tamaño() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camara.aspect = w / h;
      camara.updateProjectionMatrix();
    }
    return true;
  }

  // arrastrar para girar
  let arrastre = null;
  canvas.addEventListener('pointerdown', (e) => { if (enSala) return; arrastre = { x: e.clientX, g: giro }; girando = true; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (arrastre) giro = arrastre.g + (e.clientX - arrastre.x) * 0.012; });
  const fin = () => { arrastre = null; setTimeout(() => { girando = false; }, 1500); };
  canvas.addEventListener('pointerup', fin);
  canvas.addEventListener('pointercancel', fin);

  const reloj = new THREE.Clock();
  function cuadro() {
    requestAnimationFrame(cuadro);
    const dt = Math.min(reloj.getDelta(), 0.05);
    if (!activa || !canvas.offsetParent || !tamaño()) return;
    if (pj && !enSala) {
      if (!girando && !arrastre && !pj.userData.baile) giro += dt * 0.35;
      // personaje mira a -Z: rotación PI lo pone de frente a la cámara
      pj.rotation.y = Math.PI + giro;
      animateCharacter(pj, pj.userData.estado, 0, dt, false, { dance: pj.userData.baile });
    }
    if (enSala) for (const f of enFila) animateCharacter(f.obj, 'ground', 0, dt, false, {});
    // si a lo ancho no entra lo que hay que mostrar, la cámara se aleja en la misma dirección
    _cam.subVectors(camObj.pos, camObj.obj);
    const visible = 2 * _cam.length() * TAN * camara.aspect;
    if (visible < camObj.ancho) _cam.multiplyScalar(camObj.ancho / visible);
    _cam.add(camObj.obj);
    camara.position.lerp(_cam, 1 - Math.exp(-dt * 6));
    objetivo.lerp(camObj.obj, 1 - Math.exp(-dt * 6));
    camara.lookAt(objetivo);
    renderer.render(escena, camara);
    // nombres arriba de cada uno (HTML encima del canvas)
    if (enSala) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      for (const f of enFila) {
        _p.copy(f.cabeza).project(camara);
        f.el.style.transform = `translate(${((_p.x + 1) / 2) * w}px, ${((1 - _p.y) / 2) * h}px) translate(-50%, -100%)`;
      }
    }
  }
  cuadro();

  // ---- fotos de las tarjetas ----
  const fotos = new Map();
  const cola = [];
  let estudio = null;
  function armarEstudio() {
    const e = new THREE.Scene();
    e.add(new THREE.HemisphereLight('#ffffff', '#5a6478', 1.8));
    const p = new THREE.DirectionalLight('#fff4e2', 3.0); p.position.set(-1.5, 2.5, 3); e.add(p);
    const c = new THREE.DirectionalLight('#cfe3ff', 2.2); c.position.set(1.5, 1.5, -3); e.add(c);
    const cam = new THREE.PerspectiveCamera(26, FOTO.ancho / FOTO.alto, 0.05, 100);
    const rt = new THREE.WebGLRenderTarget(FOTO.ancho, FOTO.alto, { type: THREE.HalfFloatType, samples: 4 });
    const salida = new THREE.WebGLRenderTarget(FOTO.ancho, FOTO.alto);
    const lienzo = document.createElement('canvas');
    lienzo.width = FOTO.ancho; lienzo.height = FOTO.alto;
    estudio = { escena: e, cam, rt, salida, pase: new OutputPass(), px: new Uint8Array(FOTO.ancho * FOTO.alto * 4), lienzo, ctx: lienzo.getContext('2d') };
  }

  // qué se fotografía de cada tipo y desde dónde
  function modeloFoto(s) {
    const sk = { ...EQUIPO_INICIAL };
    if (s.tipo === 'personaje') {
      sk.personaje = s.id;
      const c = createCharacter('#ff5a5f', sk);
      c.rotation.y = Math.PI - 0.35;
      animateCharacter(c, 'ground', 0, 0.016, false, {});
      return { obj: c, mira: new THREE.Vector3(0, 1.05, 0), dist: 5.2, alto: 0.25 };
    }
    if (s.tipo === 'planeador') {
      sk.planeador = s.id;
      const c = createCharacter('#ff5a5f', sk);
      c.rotation.y = Math.PI - 0.5;
      animateCharacter(c, 'glider', 0, 0.016, false, {});
      return { obj: c, mira: new THREE.Vector3(0, 4.9, 0), dist: 21, alto: -0.2 };
    }
    if (s.tipo === 'baile') {
      const c = createCharacter('#ff5a5f', sk);
      c.rotation.y = Math.PI - 0.3;
      posarBaile(c, s.clip, s.foto || 0);
      return { obj: c, mira: new THREE.Vector3(0, 1.12, 0), dist: 5.9, alto: 0.2 };
    }
    let obj = null;
    if (s.tipo === 'mochila') obj = modeloMochila(s.id);
    else if (s.tipo === 'pico') obj = modeloPico(s.id) || cloneAsset('armas', 'pico');
    else if (s.tipo === 'envoltorio') obj = envolver(createWeaponModel('rifle', RAREZAS[s.rareza].color, true), s.id);
    if (!obj) return null;
    const g = new THREE.Group();
    g.add(obj);
    if (s.tipo === 'mochila') g.rotation.y = Math.PI + 0.5;
    if (s.tipo === 'pico') g.rotation.set(0, -Math.PI / 2, -0.7);
    if (s.tipo === 'envoltorio') g.rotation.set(0.1, -Math.PI / 2 + 0.25, 0.12);
    g.updateMatrixWorld(true);
    const caja = new THREE.Box3().setFromObject(g);
    const centro = caja.getCenter(new THREE.Vector3()), tam = caja.getSize(new THREE.Vector3());
    return { obj: g, mira: centro, dist: Math.max(tam.x, tam.y, tam.z * 0.6) * 2.5 + 0.2, alto: 0.15 };
  }

  function sacarFoto(id) {
    const s = SKIN[id];
    if (!s) return '';
    if (!estudio) armarEstudio();
    const m = modeloFoto(s);
    if (!m) return '';
    const { escena: e, cam, rt, salida, pase, px, lienzo, ctx } = estudio;
    e.add(m.obj);
    cam.position.set(m.mira.x, m.mira.y + m.alto * m.dist * 0.3, m.mira.z + m.dist);
    cam.lookAt(m.mira);
    const sombras = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(e, cam);
    pase.render(renderer, salida, rt);
    renderer.readRenderTargetPixels(salida, 0, 0, FOTO.ancho, FOTO.alto, px);
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = sombras;
    e.remove(m.obj);
    // los píxeles vienen de abajo hacia arriba
    const img = ctx.createImageData(FOTO.ancho, FOTO.alto);
    const fila = FOTO.ancho * 4;
    for (let y = 0; y < FOTO.alto; y++) img.data.set(px.subarray((FOTO.alto - 1 - y) * fila, (FOTO.alto - y) * fila), y * fila);
    ctx.putImageData(img, 0, 0);
    return lienzo.toDataURL('image/png');
  }

  // de a una por cuadro, para no trabar el menú
  let procesando = false;
  function procesar() {
    if (procesando) return;
    procesando = true;
    const paso = () => {
      const t = cola.shift();
      if (!t) { procesando = false; return; }
      let url = '';
      try { url = sacarFoto(t.id); } catch (err) { console.warn('foto de skin', t.id, err); }
      fotos.set(t.id, url);
      for (const r of t.esperan) r(url);
      setTimeout(paso, 0);
    };
    setTimeout(paso, 0);
  }

  return {
    renderer,
    mostrar(sk, color) {
      equipo = { ...EQUIPO_INICIAL, ...(sk || {}) };
      if (color) colorPj = color;
      probando = null;
      armar();
    },
    probar(id) {
      if (!SKIN[id] || probando === id) return;
      probando = id;
      armar();
    },
    soltar() { if (probando) { probando = null; armar(); } },
    // al ocultar el menú (empieza la partida) se corta la música del baile que se estaba probando
    callar() { musica.parar(); },
    get probando() { return probando; },
    foto(id) {
      if (fotos.has(id)) return Promise.resolve(fotos.get(id));
      let t = cola.find((x) => x.id === id);
      if (!t) { t = { id, esperan: [] }; cola.push(t); }
      const p = new Promise((r) => t.esperan.push(r));
      procesar();
      return p;
    },
    activa(v) { activa = v; if (!v) musica.parar(); },
    sala: ponerSala,
    get enSala() { return enSala; },
  };
}
