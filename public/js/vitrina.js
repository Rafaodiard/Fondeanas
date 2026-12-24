// Vitrina del menú: el personaje con las skins puestas, parado en una plataforma, y las fotos (miniaturas) de cada
// skin para las tarjetas de la tienda, el casillero y las cajas. Usa su propio canvas y renderer (#vitrina), así no
// toca la escena del juego, y solo dibuja mientras el menú está a la vista.
// En la sala de espera el mismo canvas se muda al fondo de #lobby y muestra a los jugadores de la sala en fila, cada
// uno con sus skins y su nombre arriba (modo sala).
//   crearVitrina(canvas)        → { mostrar(sk, color), probar(id), soltar(), foto(id, { grande }) → Promise<url>,
//                                   activa(bool), sala(lista | null, capaNombres) }
// En una compu floja baja sola la nitidez y saca las sombras (ajustar), así girar el personaje sigue siendo suave.
// Probar un baile lo baila en la plataforma con su música (musica.js); la foto de un baile es un cuadro del baile.
import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { setRigEnv, posarBaile } from './rig.js';
import { musica } from './musica.js';
import { createCharacter, animateCharacter, setHeld, vestirPersonaje, createWeaponModel } from './models.js';
import { modeloPico, modeloMochila, envolver } from './aspecto.js'; // el tiempo de los efectos lo avanza main.js
import { cloneAsset } from './assets.js';
import { SKIN, EQUIPO_INICIAL, RAREZAS } from './skins.js';

// la foto de siempre y la grande (parada, para las destacadas de la tienda, la ficha y los premios)
const FOTO = { ancho: 256, alto: 256 }, FOTO_GRANDE = { ancho: 448, alto: 600 };
// Un personaje que ya no se usa: se suelta lo que es solo suyo (la textura de huesos). Los materiales y las mallas los
// comparten todos (aspecto.js), así que no se tocan.
function soltarPersonaje(o) {
  const vistos = new Set();
  o?.traverse((m) => { if (m.isSkinnedMesh && !vistos.has(m.skeleton)) { vistos.add(m.skeleton); m.skeleton.dispose(); } });
}

// ---- poses (rig.js) ----
// Con el pico a la vista: al hombro o apoyado en el piso. En la sala, según el jugador, también de brazos cruzados.
const POSES = ['Posa2', 'Posa3'], POSES_SALA = ['Posa2', 'Posa3', 'Posa1'], CAMBIA_POSE = 16; // s
const saludar = (c) => { c.userData.saluda = c.userData.acts?.Saludo?.dur || 0; };
// un paso de animación parado en su pose; si lo están saludando, primero termina el saludo
function animarPose(c, pose, dt) {
  const u = c.userData;
  if (u.saluda > 0) u.saluda -= dt;
  animateCharacter(c, 'ground', 0, dt, false, { pose: u.saluda > 0 ? 'Saludo' : pose });
}
// ya acomodado en la pose, para las fotos y para que no se lo vea llegar a ella
function ponerEnPose(c, pose) { for (let i = 0; i < 6; i++) animateCharacter(c, 'ground', 0, 0.2, false, { pose }); }

export function crearVitrina(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  // nitidez: arranca en la de la pantalla (hasta 1,5) y baja un escalón si los cuadros tardan (ver ajustar)
  const NITIDEZ = [Math.min(devicePixelRatio, 1.5), 1, 0.75, 0.55].filter((n, i, l) => i === 0 || n < l[0]);
  let escalon = 0, fijo = false;
  renderer.setPixelRatio(NITIDEZ[0]);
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
  const matVacia = new THREE.MeshStandardMaterial({ color: '#2b3566', roughness: 0.6, transparent: true, opacity: 0.45 });
  const matAroVacio = new THREE.MeshBasicMaterial({ color: '#9fc4ff', transparent: true, opacity: 0.55 });
  let alInvitar = null, quieto = false;
  let enSala = false, claveSala = '', enFila = [], anchoSala = 2; // enFila: [{ obj, cabeza: Vector3, el }]

  let pj = null, equipo = { ...EQUIPO_INICIAL }, colorPj = '#ff5a5f', probando = null, giro = 0, girando = false, activa = true;
  let tPose = 0;

  function armar() {
    const sk = { ...equipo };
    const tipo = probando ? SKIN[probando].tipo : null;
    if (probando && tipo !== 'baile') sk[tipo] = probando;
    // siempre el mismo personaje, que se cambia de ropa: hacer uno nuevo por cada skin que se prueba iba llenando la memoria
    if (!pj) { pj = createCharacter(colorPj, sk); escena.add(pj); } else vestirPersonaje(pj, sk, colorPj);
    if (tipo === 'envoltorio') setHeld(pj, 'rifle', RAREZAS[SKIN[probando].rareza].color); else setHeld(pj, 'pico');
    pj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    pj.visible = !enSala;
    pj.userData.estado = tipo === 'planeador' ? 'glider' : 'ground';
    pj.userData.baile = tipo === 'baile' ? SKIN[probando].clip : null;
    if (tipo === 'baile') musica.tocar(probando, { clave: `vitrina:${probando}:${Date.now()}` });
    else musica.parar();
    // posa con el equipo puesto o probándose un traje; un pico, una mochila o un arma se ven mejor quieto y derecho
    pj.userData.posa = !tipo || tipo === 'personaje';
    pj.userData.saluda = 0;
    pj.position.y = tipo === 'planeador' ? 0.4 : 0;
    // la mochila se ve de espaldas
    giro = tipo === 'mochila' ? Math.PI : tipo === 'baile' ? -0.35 : -0.2;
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

  // Altura del cartel con el nombre: arriba de lo más alto que tenga en la cabeza (galera, corona, orejas, cuernos).
  const _caja = new THREE.Box3(), _acc = new THREE.Box3();
  function altoCabeza(c) {
    const cabeza = c.userData.B?.head;
    if (!cabeza) return 2.02;
    c.updateMatrixWorld(true);
    _caja.makeEmpty();
    for (const o of cabeza.children) if (!o.isBone) _caja.union(_acc.setFromObject(o));
    const alto = _caja.isEmpty() ? 0 : _caja.max.y - c.getWorldPosition(_p).y;
    return Math.min(2.6, Math.max(2.02, alto + 0.1));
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
    // los que ya estaban no vuelven a saludar, y al que estaba saludando no se lo corta: id → segundos que le faltan
    const antes = new Map(enFila.map((f) => [f.id, f.obj?.userData.saluda || 0]));
    for (const f of enFila) f.el.remove();
    for (const o of [...grupoSala.children]) {
      grupoSala.remove(o);
      o.traverse((m) => { if (m.userData.aroSala) m.material.dispose(); });
      soltarPersonaje(o);
    }
    enFila = [];
    const LUGAR = [0, 1, -1, 2, -2], SEP = 1.6;
    // siempre se ven por lo menos 3 lugares: los que faltan son plataformas vacías con un "+" para invitar
    const cuantos = Math.max(3, orden.length);
    // con 4 la fila queda corrida para un lado: se centra
    const lugares = LUGAR.slice(0, cuantos);
    const corrido = (Math.min(...lugares) + Math.max(...lugares)) / 2;
    for (let i = orden.length; i < cuantos; i++) {
      const x = (LUGAR[i] - corrido) * SEP, z = -Math.abs(LUGAR[i]) * 0.45;
      const plat = new THREE.Mesh(geoPlat, matVacia), anillo = new THREE.Mesh(geoAro, matAroVacio);
      plat.position.set(x, -0.07, z);
      anillo.rotation.x = Math.PI / 2;
      anillo.position.set(x, 0.005, z);
      grupoSala.add(plat, anillo);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'sala-libre';
      el.innerHTML = '<i>+</i><span>Invitar</span>';
      el.onclick = () => alInvitar?.();
      capa.append(el);
      enFila.push({ obj: null, cabeza: new THREE.Vector3(x, 0.62, z), el });
    }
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
      // cada uno con su pose (siempre la misma), y que no respiren todos al mismo tiempo
      const pose = POSES_SALA[p.yo ? 0 : [...String(p.id)].reduce((n, l) => n + l.charCodeAt(0), 0) % POSES_SALA.length];
      ponerEnPose(c, pose);
      for (let k = Math.floor(Math.random() * 25); k > 0; k--) animarPose(c, pose, 0.1);
      const falta = antes.get(p.id);
      if (falta === undefined || falta > 0) saludar(c); // el que llega saluda
      if (falta > 0) { animarPose(c, pose, 0); c.userData.poseT = c.userData.saluda - falta; c.userData.saluda = falta; }
      base.add(plat, anillo, c);
      grupoSala.add(base);
      const el = document.createElement('div');
      el.className = 'sala-nombre' + (p.yo ? ' yo' : '');
      el.style.setProperty('--c', p.color || '#ffd23f');
      el.innerHTML = `${p.host ? '<i title="Anfitrión">👑</i>' : ''}<b></b>${p.yo ? '<small>vos</small>' : ''}`;
      el.querySelector('b').textContent = p.nombre;
      capa.append(el);
      enFila.push({ id: p.id, obj: c, pose, cabeza: new THREE.Vector3(x, altoCabeza(c), z), el });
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
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camara.aspect = w / h;
      camara.updateProjectionMatrix();
    }
    return true;
  }

  // arrastrar para girar
  let arrastre = null;
  canvas.addEventListener('pointerdown', (e) => { if (enSala) return; arrastre = { x: e.clientX, g: giro, t: performance.now() }; girando = true; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (arrastre) giro = arrastre.g + (e.clientX - arrastre.x) * 0.012; });
  const fin = (e) => {
    // un toque sin arrastrar: saluda
    if (e.type === 'pointerup' && arrastre && Math.abs(e.clientX - arrastre.x) < 6 && performance.now() - arrastre.t < 400 && pj?.userData.posa && !(pj.userData.saluda > 0)) saludar(pj);
    arrastre = null; setTimeout(() => { girando = false; }, 1500);
  };
  canvas.addEventListener('pointerup', fin);
  canvas.addEventListener('pointercancel', fin);

  // Cada 24 cuadros mira cuánto tardaron: por debajo de unos 38 por segundo baja un escalón de nitidez, y en el último
  // saca las sombras. No vuelve a subir (así no oscila).
  let cuadros = 0, desde = 0;
  function ajustar(t) {
    if (fijo || escalon >= NITIDEZ.length) return;
    if (!cuadros++) { desde = t; return; }
    if (cuadros < 24) return;
    const ms = (t - desde) / (cuadros - 1);
    cuadros = 0;
    if (ms < 26 || procesando) return; // sacando fotos los cuadros tardan por otra cosa
    escalon++;
    if (escalon < NITIDEZ.length) renderer.setPixelRatio(NITIDEZ[escalon]); else sol.castShadow = false;
  }
  const reloj = new THREE.Clock();
  let ultimo = 0;
  function cuadro(t = 0) {
    requestAnimationFrame(cuadro);
    if (!activa || !canvas.offsetParent) {
      cuadros = 0;
      // escondida (en la partida): se suelta su imagen y su sombra, que son memoria de la placa; al volver se rehacen
      if (!canvas.offsetParent && canvas.width > 1) { renderer.setSize(1, 1, false); sol.shadow.map?.dispose(); sol.shadow.map = null; }
      return;
    }
    if (t - ultimo < 12) return; // en pantallas de 120 o 144 Hz alcanza con la mitad
    ultimo = t;
    const dt = Math.min(reloj.getDelta(), 0.05);
    if (!tamaño()) return;
    ajustar(t);
    if (pj && !enSala) {
      if (!girando && !arrastre && !pj.userData.baile && !(quieto && !probando)) giro += dt * 0.35;
      // personaje mira a -Z: rotación PI lo pone de frente a la cámara
      pj.rotation.y = Math.PI + giro;
      tPose += dt;
      if (pj.userData.posa) animarPose(pj, POSES[Math.floor(tPose / CAMBIA_POSE) % POSES.length], dt);
      else animateCharacter(pj, pj.userData.estado, 0, dt, false, { dance: pj.userData.baile });
    }
    if (enSala) for (const f of enFila) if (f.obj) animarPose(f.obj, f.pose, dt);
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

  // ---- fotos de las tarjetas ----
  const fotos = new Map();
  const cola = [];
  const estudios = {};
  function armarEstudio(FOTO) {
    const e = new THREE.Scene();
    e.add(new THREE.HemisphereLight('#ffffff', '#5a6478', 1.8));
    const p = new THREE.DirectionalLight('#fff4e2', 3.0); p.position.set(-1.5, 2.5, 3); e.add(p);
    const c = new THREE.DirectionalLight('#cfe3ff', 2.2); c.position.set(1.5, 1.5, -3); e.add(c);
    const cam = new THREE.PerspectiveCamera(26, FOTO.ancho / FOTO.alto, 0.05, 100);
    const rt = new THREE.WebGLRenderTarget(FOTO.ancho, FOTO.alto, { type: THREE.HalfFloatType, samples: 4 });
    const salida = new THREE.WebGLRenderTarget(FOTO.ancho, FOTO.alto);
    const lienzo = document.createElement('canvas');
    lienzo.width = FOTO.ancho; lienzo.height = FOTO.alto;
    return { escena: e, cam, rt, salida, pase: new OutputPass(), px: new Uint8Array(FOTO.ancho * FOTO.alto * 4), lienzo, ctx: lienzo.getContext('2d') };
  }

  // qué se fotografía de cada tipo y desde dónde
  function modeloFoto(s, grande) {
    const sk = { ...EQUIPO_INICIAL };
    if (s.tipo === 'personaje') {
      sk.personaje = s.id;
      const c = createCharacter('#ff5a5f', sk);
      c.rotation.y = Math.PI - 0.35;
      ponerEnPose(c, 'Posa3');
      // la grande lo muestra de más cerca, de las rodillas para arriba
      return { obj: c, pj: true, ...(grande ? { mira: new THREE.Vector3(0.02, 1.2, 0), dist: 4.3, alto: 0.12 } : { mira: new THREE.Vector3(0, 1.05, 0), dist: 5.2, alto: 0.25 }) };
    }
    if (s.tipo === 'planeador') {
      sk.planeador = s.id;
      const c = createCharacter('#ff5a5f', sk);
      c.rotation.y = Math.PI - 0.5;
      animateCharacter(c, 'glider', 0, 0.016, false, {});
      return { obj: c, pj: true, mira: new THREE.Vector3(0, 4.9, 0), dist: grande ? 26 : 21, alto: -0.2 };
    }
    if (s.tipo === 'baile') {
      const c = createCharacter('#ff5a5f', sk);
      c.rotation.y = Math.PI - 0.3;
      posarBaile(c, s.clip, s.foto || 0);
      return { obj: c, pj: true, mira: new THREE.Vector3(0, 1.12, 0), dist: 5.9, alto: 0.2 };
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
    const aspecto = grande ? FOTO_GRANDE.ancho / FOTO_GRANDE.alto : 1;
    return { obj: g, mira: centro, dist: Math.max(tam.x / aspecto, tam.y, tam.z * 0.6) * 2.5 + 0.2, alto: 0.15 };
  }

  function sacarFoto(id, grande) {
    const s = SKIN[id];
    if (!s) return '';
    const FOTO_ = grande ? FOTO_GRANDE : FOTO;
    const estudio = estudios[grande ? 'g' : 'c'] ||= armarEstudio(FOTO_);
    const m = modeloFoto(s, grande);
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
    renderer.readRenderTargetPixels(salida, 0, 0, FOTO_.ancho, FOTO_.alto, px);
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = sombras;
    e.remove(m.obj);
    if (m.pj) soltarPersonaje(m.obj);
    // los píxeles vienen de abajo hacia arriba
    const img = ctx.createImageData(FOTO_.ancho, FOTO_.alto);
    const fila = FOTO_.ancho * 4;
    for (let y = 0; y < FOTO_.alto; y++) img.data.set(px.subarray((FOTO_.alto - 1 - y) * fila, (FOTO_.alto - y) * fila), y * fila);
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
      try { url = sacarFoto(t.id, t.grande); } catch (err) { console.warn('foto de skin', t.id, err); }
      fotos.set(t.clave, url);
      for (const r of t.esperan) r(url);
      setTimeout(paso, 0);
    };
    setTimeout(paso, 0);
  }

  cuadro();

  return {
    renderer,
    // para las capturas: nitidez fija (no baja sola)
    fijarNitidez(n) { fijo = true; renderer.setPixelRatio(n); sol.castShadow = true; },
    set alInvitar(f) { alInvitar = f; },
    // en la pestaña Jugar el personaje espera de frente, sin girar solo (se lo puede girar arrastrando)
    set quieto(v) { if (v && !quieto) giro = -0.2; quieto = v; },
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
    foto(id, { grande = false } = {}) {
      const clave = grande ? `${id}@g` : id;
      if (fotos.has(clave)) return Promise.resolve(fotos.get(clave));
      let t = cola.find((x) => x.clave === clave);
      if (!t) { t = { id, grande, clave, esperan: [] }; cola.push(t); }
      const p = new Promise((r) => t.esperan.push(r));
      procesar();
      return p;
    },
    activa(v) { activa = v; if (!v) musica.parar(); },
    sala: ponerSala,
    get enSala() { return enSala; },
    // para pruebas: qué clip de pose tiene cada uno
    get poses() { return enSala ? enFila.filter((f) => f.obj).map((f) => f.obj.userData.poseDe) : [pj?.userData.poseDe ?? null]; },
  };
}
