// Calidad gráfica según la compu y recorte de lo que no se ve (culling).
//
// 1) Niveles: cada nivel fija la resolución, las sombras, hasta dónde se dibuja la isla (con la niebla justo antes,
//    así nada aparece de golpe) y hasta dónde se dibujan las cosas chicas (cofres, loot, autos).
// 2) Automática (la opción por defecto): al abrir el juego se mira qué placa de video tiene la compu (y si el navegador
//    está dibujando sin placa, "por software") para elegir el nivel de arranque, y durante la partida se miden los FPS:
//    si va lento baja un nivel sola (y hasta baja la resolución), si le sobra sube de a uno. Lo que aprendió se guarda
//    para la próxima vez.
// 3) Recorte por cuadro:
//    - lo grande y quieto (trozos de terreno, de casas, zonas de árboles) más lejos que la distancia de dibujo no se
//      dibuja (three.js ya descarta lo que queda fuera de la pantalla, trozo por trozo);
//    - lo chico (cofres, loot, autos y los otros jugadores) se descarta entero si está lejos, fuera de la pantalla o
//      TAPADO: se tiran rayos desde la cámara contra las paredes del mapa y el terreno (de a pocos por cuadro). Un
//      cofre dentro de una casa, visto desde afuera, no se dibuja.
import * as THREE from 'three';
import { calidadSuelo } from './terreno.js';
import { calidadVegetacion } from './vegetacion.js';

// Del más liviano al más lindo. pr = tope de píxeles por punto de la pantalla, escala = resolución 3D extra,
// sombra = tamaño del mapa de sombras (0 = sin sombras), sombraCada = cada cuántos cuadros se redibuja la sombra,
// lejos = distancia de dibujo (m), cofres/loot/autos = distancia máxima para dibujar esas cosas, miniHz = veces por
// segundo que se redibuja el minimapa (0 = cada cuadro), suelo y agua = detalle de sus shaders (0 a 2, terreno.js),
// arboles = hasta dónde van los árboles con el modelo completo (m, 0 = siempre el liviano), arbustos = hasta dónde se dibujan, pasto = radio del pasto (m, 0 = sin
// pasto), viento = las hojas se hamacan, umbral = error en píxeles que se
// acepta al simplificar modelos (detalle.js), sombraLoot = el loot del piso tira sombra (es chico y flota: en
// media se ahorra una pasada por objeto).
export const NIVELES = {
  minima: { nombre: 'Mínima', pr: 1, escala: 0.6, sombra: 0, sombraCada: 1, lejos: 450, cofres: 55, loot: 45, autos: 90, nubes: false, efectosPocos: true, miniHz: 12, sombraLoot: false, suelo: 0, agua: 0, arboles: 0, arbustos: 110, pasto: 0, viento: 0, umbral: 1.2 },
  muybaja: { nombre: 'Muy baja', pr: 1, escala: 0.8, sombra: 0, sombraCada: 1, lejos: 600, cofres: 70, loot: 60, autos: 120, nubes: false, efectosPocos: true, miniHz: 15, sombraLoot: false, suelo: 0, agua: 0, arboles: 0, arbustos: 150, pasto: 0, viento: 0, umbral: 1 },
  baja: { nombre: 'Baja', pr: 1, escala: 1, sombra: 0, sombraCada: 1, lejos: 800, cofres: 90, loot: 80, autos: 160, nubes: false, efectosPocos: false, miniHz: 20, sombraLoot: false, suelo: 1, agua: 1, arboles: 25, arbustos: 200, pasto: 22, viento: 1, umbral: 0.7 },
  media: { nombre: 'Media', pr: 1.25, escala: 1, sombra: 1024, sombraCada: 2, lejos: 1000, cofres: 120, loot: 110, autos: 220, nubes: true, efectosPocos: false, miniHz: 0, sombraLoot: false, suelo: 1, agua: 1, arboles: 45, arbustos: 260, pasto: 40, viento: 1, umbral: 0.5 },
  alta: { nombre: 'Alta', pr: 2, escala: 1, sombra: 2048, sombraCada: 1, lejos: 1200, cofres: 160, loot: 160, autos: 300, nubes: true, efectosPocos: false, miniHz: 0, sombraLoot: true, suelo: 2, agua: 2, arboles: 60, arbustos: 300, pasto: 60, viento: 1, umbral: 0.5 },
};
export const ORDEN = ['minima', 'muybaja', 'baja', 'media', 'alta'];
const LEJOS_MAX = 1200; // la niebla de siempre (alta) termina acá
const NIEBLA_CERCA = 280 / 1200; // la niebla empieza a esta fracción de la distancia de dibujo (en alta: 280 m, como antes)

// Medición de FPS para la calidad automática
export const AUTO = {
  VENTANA: 2,        // segundos por medición
  BAJAR: 40,         // menos de esto en dos mediciones seguidas: baja un nivel
  BAJAR_YA: 24,      // menos de esto en una medición: baja un nivel ya
  SUBIR: 57,         // más de esto durante SUBIR_N mediciones seguidas: sube un nivel
  SUBIR_N: 5,
  ESPERA_SUBIR: 60,  // si subió y tuvo que volver a bajar enseguida, no prueba subir por este tiempo (s), y el doble cada vez
};

const CLAVE = 'sf-calidad-auto';
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch { return null; } };
const guardar = (v) => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

// ---------- Qué compu es ----------
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|gdi generic/i;
const INTEGRADA = /intel|(radeon|amd)[^,)]*\(tm\)[^,)]*graphics|radeon (r[2-7]|vega)|vega \d+|mali|adreno|powervr|videocore|apple gpu|imagination/i;
const DEDICADA = /nvidia|geforce|quadro|rtx|gtx|radeon (rx|pro)|arc\(tm\) a|arc a\d/i;

/** Mira la placa de video con un contexto WebGL descartable. Devuelve { gpu, software, tipo, nivel }. */
export function detectarEquipo() {
  let gpu = '';
  try {
    const cv = document.createElement('canvas');
    const gl = cv.getContext('webgl2', { powerPreference: 'high-performance' }) || cv.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* sin WebGL: el juego igual avisa más adelante */ }
  const nucleos = navigator.hardwareConcurrency || 4, memoria = navigator.deviceMemory || 8;
  const movil = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const software = SOFTWARE.test(gpu);
  let tipo = 'desconocida', nivel = 'media';
  if (software) { tipo = 'software'; nivel = 'minima'; }
  else if (movil) { tipo = 'celular'; nivel = 'muybaja'; }
  else if (DEDICADA.test(gpu)) { tipo = 'dedicada'; nivel = nucleos <= 4 || memoria <= 4 ? 'media' : 'alta'; }
  else if (INTEGRADA.test(gpu)) { tipo = 'integrada'; nivel = nucleos <= 4 || memoria <= 4 ? 'muybaja' : 'baja'; }
  else if (nucleos <= 4 || memoria <= 4) nivel = 'baja';
  return { gpu, software, tipo, nivel, nucleos, memoria };
}

/** Nivel con el que arranca la calidad automática: lo aprendido la última vez en esta compu, o lo detectado. */
export function nivelInicial(equipo) {
  const g = leer();
  if (g && g.gpu === equipo.gpu && NIVELES[g.nivel]) return g.nivel;
  return equipo.nivel;
}

// ---------- Control de calidad ----------
/**
 * opcion: lector de opciones (controles.js). Opciones que usa: 'calidad' ('auto' o un nivel) y 'resolucion'.
 * fx: efectos (para la niebla base y los efectos reducidos). nubes: malla de nubes.
 */
export function crearCalidad({ renderer, scene, camera, sun, fx, nubes, opcion, equipo }) {
  let auto = nivelInicial(equipo);
  let nivel = null;           // nivel aplicado ahora
  let cuadro = 0;
  // medición
  let n = 0, t = 0, bajas = 0, altas = 0, saltear = 1, subioEn = -1e9, espera = AUTO.ESPERA_SUBIR, reloj = 0, tope = null;
  const historial = [];      // últimas mediciones (para las pruebas y el panel)

  const elegido = () => (opcion('calidad') === 'auto' || !NIVELES[opcion('calidad')] ? null : opcion('calidad'));
  const actual = () => elegido() || auto;

  function aplicar(forzar = false) {
    const id = actual();
    const q = NIVELES[id];
    const cambio = id !== nivel;
    nivel = id;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr) * q.escala * opcion('resolucion'));
    const sombras = q.sombra > 0;
    if (sombras && sun.shadow.mapSize.x !== q.sombra) {
      sun.shadow.mapSize.set(q.sombra, q.sombra);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
    }
    if (renderer.shadowMap.enabled !== sombras || forzar) {
      renderer.shadowMap.enabled = sombras;
      sun.castShadow = sombras;
      scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    }
    if (nubes) nubes.visible = q.nubes;
    if (fx) fx.efectosPocos = q.efectosPocos;
    calidadSuelo(q.suelo, q.agua); calidadVegetacion(q.viento);
    if (cambio) { saltear = 1; n = 0; t = 0; } // la medición siguiente tiene el tirón de recompilar: no cuenta
    return cambio;
  }

  // Ajuste automático: se llama una vez por cuadro con el tiempo real del cuadro. jugando = en partida (bus incluido).
  function medir(dt, jugando) {
    cuadro++;
    if (!jugando || document.hidden || dt > 1) { n = 0; t = 0; return false; }
    n++; t += dt; reloj += dt;
    if (t < AUTO.VENTANA) return false;
    const fps = n / t;
    n = 0; t = 0;
    if (saltear > 0) { saltear--; return false; }
    historial.push(Math.round(fps)); if (historial.length > 30) historial.shift();
    if (elegido()) return false;
    const i = ORDEN.indexOf(auto);
    bajas = fps < AUTO.BAJAR ? bajas + 1 : 0;
    altas = fps > AUTO.SUBIR ? altas + 1 : 0;
    if (i > 0 && (fps < AUTO.BAJAR_YA || bajas >= 2)) {
      // si había subido hace poco y no aguantó, ese nivel queda como techo un rato (y cada vez más)
      if (reloj - subioEn < AUTO.VENTANA * 4) { tope = { nivel: auto, hasta: reloj + espera }; espera *= 2; }
      auto = ORDEN[i - 1]; bajas = 0; altas = 0;
    } else if (i < ORDEN.length - 1 && altas >= AUTO.SUBIR_N && !(tope && reloj < tope.hasta && ORDEN.indexOf(tope.nivel) <= i + 1)) {
      auto = ORDEN[i + 1]; altas = 0; subioEn = reloj;
    } else return false;
    guardar({ gpu: equipo.gpu, nivel: auto });
    aplicar();
    return true;
  }

  // ---------- Recorte (culling) ----------
  const estaticos = []; // { o, x, y, z, r }
  const _frus = new THREE.Frustum(), _pv = new THREE.Matrix4(), _esf = new THREE.Sphere(), _v = new THREE.Vector3();
  const rayo = new THREE.Raycaster();
  rayo.firstHitOnly = true;
  let lejosAhora = LEJOS_MAX, farAplicado = 0;

  /** Después de armar el mundo: anota lo grande y quieto (con su esfera en coordenadas del mundo). */
  function prepararMundo(world) {
    estaticos.length = 0;
    for (const o of world.estaticos || []) {
      const g = o.geometry;
      if (!g || (o.material && o.material.visible === false)) continue;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const s = (o.isInstancedMesh ? (o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere)) : g.boundingSphere).clone();
      s.applyMatrix4(o.matrixWorld);
      if (s.radius > 900) continue; // agua, calles: cubren toda la isla
      // chico (carteles): se deja de dibujar a la distancia de los autos
      estaticos.push({ o, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius, chico: s.radius < 8, hasta: o.userData.hasta });
    }
  }

  // ¿Se ve el punto p desde la cámara? Terreno (marcha sobre el alto del terreno) y paredes del mapa (rayo con BVH).
  function seVe(world, cam, p) {
    const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1) return true;
    const paso = 3, k = Math.floor(d / paso);
    for (let i = 1; i < k; i++) {
      const f = (i * paso) / d;
      if (world.terrainHeight(cam.x + dx * f, cam.z + dz * f) > cam.y + dy * f + 0.4) return false;
    }
    rayo.set(cam, _v.set(dx / d, dy / d, dz / d));
    rayo.near = 0; rayo.far = d - 0.6;
    return rayo.intersectObjects(world.camMeshes, false).length === 0;
  }

  const _p = new THREE.Vector3();
  /**
   * Una vez por cuadro, antes de dibujar. grupos: [{ lista, lejos, radio, alto, tapar, propio }] (alto: metros o una
   * función del objeto, hasta dónde llega lo que se ve: el haz de luz de un arma sube varios metros) donde propio = true si el
   * código del juego vuelve a poner visible cada cuadro (loot y jugadores: acá solo se apaga), si no (cofres) también
   * se vuelve a prender lo que se apagó acá.
   */
  function recortar(world, grupos) {
    const q = NIVELES[nivel];
    const cam = camera.position;
    // distancia de dibujo: más lejos cuanto más alto está la cámara (desde el bus o cayendo se ve la isla entera)
    const alto = world ? Math.max(0, cam.y - Math.max(0, world.terrainHeight(cam.x, cam.z))) : 0;
    lejosAhora = Math.min(LEJOS_MAX, q.lejos + Math.max(0, alto - 50) * 3);
    if (fx) fx.nieblaBase(lejosAhora * NIEBLA_CERCA, lejosAhora); else if (scene.fog) { scene.fog.near = lejosAhora * NIEBLA_CERCA; scene.fog.far = lejosAhora; }
    const far = Math.max(lejosAhora + 40, 400);
    if (Math.abs(far - farAplicado) > 5) { farAplicado = far; camera.far = far; camera.updateProjectionMatrix(); }
    if (!world) return;
    // lo grande y quieto: solo por distancia (el resto lo hace three.js con la pantalla)
    const L = lejosAhora;
    for (const e of estaticos) {
      const dx = e.x - cam.x, dy = e.y - cam.y, dz = e.z - cam.z;
      e.o.visible = Math.hypot(dx, dy, dz) - e.r < Math.min(L, q[e.hasta] ?? L, e.chico ? q.autos : L);
    }
    // lo chico: distancia, pantalla y tapado
    _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frus.setFromProjectionMatrix(_pv);
    const margenSombra = renderer.shadowMap.enabled ? 4 : 0;
    let presupuesto = 10;
    for (const gr of grupos) {
      const lim = Math.min(q[gr.lejos] ?? gr.lejos, L);
      for (const o of gr.lista) {
        if (!o) continue;
        const u = o.userData;
        if (gr.propio) { if (!o.visible) { u.recorte = 0; continue; } }
        else if (u.recorte) { o.visible = true; } // lo apagó el recorte el cuadro anterior: se vuelve a decidir
        else if (!o.visible) continue; // lo apagó el juego
        u.recorte = 0;
        if (gr.sombra) {
          const tira = !!q[gr.sombra] && renderer.shadowMap.enabled;
          if (u.tiraSombra !== tira) { u.tiraSombra = tira; o.traverse((k) => { if (k.isMesh) { k.userData.sombraOrig ??= k.castShadow; k.castShadow = tira && k.userData.sombraOrig; } }); }
        }
        if (u.pirata) continue; // el haz dorado de la tienda pirata se ve desde toda la isla
        const d = o.position.distanceTo(cam);
        if (d > lim) { u.recorte = 1; o.visible = false; continue; }
        const alto = typeof gr.alto === 'function' ? gr.alto(o) : gr.alto;
        _esf.center.copy(o.position); _esf.center.y += alto * 0.5; _esf.radius = Math.max(gr.radio, alto * 0.5) + margenSombra;
        if (!_frus.intersectsSphere(_esf)) { u.recorte = 2; o.visible = false; continue; }
        if (d < 8 || !gr.tapar) continue;
        // tapado: se revisa cada tanto (más seguido si está cerca o ya estaba tapado, o si la cámara se movió)
        const t0 = u.tapado || (u.tapado = { oculto: false, seguidos: 0, prox: 0, x: 0, y: 0, z: 0 });
        const movio = Math.abs(t0.x - cam.x) + Math.abs(t0.y - cam.y) + Math.abs(t0.z - cam.z) > 1.5;
        if ((cuadro >= t0.prox || movio) && presupuesto > 0) {
          presupuesto--;
          const arriba = seVe(world, cam, _p.copy(o.position).setY(o.position.y + alto));
          const libre = arriba || seVe(world, cam, _p.copy(o.position).setY(o.position.y + alto * 0.35));
          t0.seguidos = libre ? 0 : t0.seguidos + 1;
          t0.oculto = t0.seguidos >= 2; // dos veces seguidas tapado (se prende enseguida, se apaga con cuidado)
          t0.prox = cuadro + (t0.oculto || d < 25 ? 3 : d < 60 ? 8 : 15);
          t0.x = cam.x; t0.y = cam.y; t0.z = cam.z;
        }
        if (t0.oculto) { u.recorte = 3; o.visible = false; }
      }
    }
  }

  // Sombra cada N cuadros (media): la de las cosas quietas no cambia y el jugador se mueve poco en un cuadro.
  function antesDeDibujar(jugando) {
    const q = NIVELES[nivel];
    const cada = jugando ? q.sombraCada : 1;
    renderer.shadowMap.autoUpdate = cada <= 1;
    if (cada > 1) renderer.shadowMap.needsUpdate = cuadro % cada === 0;
    // Three recalcula cada esqueleto una vez por número de cuadro, y ese número cambia a mitad del dibujo, justo antes de
    // las sombras: el cuadro que sigue a uno con sombra se creía al día y dibujaba el cuerpo atrasado, con el arma (que
    // no tiene huesos) flotando adelante. Con un número propio para cada dibujo, el cuerpo siempre es el de ahora.
    renderer.info.render.frame++;
  }

  aplicar();
  return {
    aplicar, medir, recortar, prepararMundo, antesDeDibujar,
    get nivel() { return nivel; }, get auto() { return auto; }, get lejos() { return lejosAhora; }, historial, equipo,
    /** Para las pruebas: fija el nivel automático. */
    fijarAuto(id) { if (NIVELES[id]) { auto = id; aplicar(); } },
  };
}
