// El mundo del casino andando: dibuja, cambia de lugar, maneja el ascensor y se fija qué se puede tocar.
// No sabe de menús ni de la plata: todo eso se lo pasa main.js en `op`.
import * as THREE from 'three';
import { crearCalidad } from '/juegos/obstaculos/js/calidad.js';
import { crearLugar } from './lugares.js';
import { crearCaminar } from './caminar.js';
import { crearJuegos, DEFINICIONES } from './juegos.js';
import { crearGente } from './gente.js';
import { giro } from './bichos.js';
import { movil, soltar } from './obra.js';
import { ponerAnisotropia } from './texturas.js';
import { sonido } from '../sonido.js';
import { pisosAbiertos } from '../reglas.js';
import { pausa, quieto, ritmo } from '../util.js';

const TOQUE_MESA = 1.35;                           // m hasta el borde de la mesa para poder sentarse
/**
 * op: { canvas, telon, red, opciones, estado() (la sala), jugadores(), yo(), activa() (¿se puede caminar?), decir(t, tipo),
 *   alPista(texto | null), alTeclas(lista | null) (los botones de la mesa, para dibujarlos grandes en el celular), alOcupar, alSentar, alChat, alTecla(code), alLugar(lugar), textoRemis, remis, textoPlata, dormir }
 */
export function crearMotor(op) {
  const { canvas, opciones, red } = op, E = op.estado;
  const calidad = crearCalidad(opciones, 'casino-calidad'), escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(74, 1, 0.05, 420);
  const dibujo = new THREE.WebGLRenderer({ canvas, antialias: calidad.id !== 'minima' && calidad.id !== 'muybaja', powerPreference: 'high-performance' });
  dibujo.info.autoReset = true; ponerAnisotropia(calidad.id === 'minima' ? 1 : Math.min(8, dibujo.capabilities.getMaxAnisotropy()));
  escena.add(camara);
  const lugares = new Map();
  let lugar = null, cine = 0, viaje = null, pista = null, enviado = '', tEnviado = 0, t = 0, cuadros = 0, muerto = false;

  const caminar = crearCaminar({ canvas, camara, opciones, activa: () => op.activa() && !cine && !viaje?.quieto,
    alTocar(b) { if (juegos.actual) { juegos.apuntar(camara, caminar.puntero); return juegos.tocar(b); } if (b) return; const p = buscar(caminar.tomado ? null : caminar.puntero); p?.hacer(); },
    alUsar(code, otra) {
      if (otra) { if (!juegos.tecla(code)) op.alTecla(code); return; }
      if (juegos.actual) return juegos.tecla(code);
      if (code !== 'Space') buscar()?.hacer();
    },
    alLevantar: () => juegos.levantarse(), alMover() { sonido.tocar('paso', 0.6); }, alChat: op.alChat });
  const quienEsta = (id) => { const j = op.jugadores().find((x) => x.donde === id && x.piso === lugar?.n && !x.ausente); return j ? { nombre: j.nombre, yo: j.id === op.yo() } : null; };
  const juegos = crearJuegos({ red, estado: E, caminar, decir: op.decir, alOcupar: op.alOcupar, alSentar(M) { mano.visible = !M; op.alSentar(M); }, festejar: (M, neto, grande) => fichas.tirar(M, grande), quienEsta });
  const gente = crearGente(escena);

  // ---------- la mano, con una ficha entre los dedos ----------
  const mano = movil((o) => {
    o.capsula(0.051, 0.3, 0, -0.034, 0.215, '#24304a', { rx: Math.PI / 2 - 0.25 }).tubo(0.05, 0.047, 0.035, 0, 0.006, 0.05, '#f3ead6', { rx: Math.PI / 2 - 0.25 });
    o.bola(0.05, 0, 0.018, -0.02, '#d9a27a', { escala: [1, 0.62, 1.15] });
    for (let i = 0; i < 4; i++) o.capsula(0.0125, 0.05 - Math.abs(i - 1.3) * 0.006, -0.032 + i * 0.021, 0.014, -0.095, '#d9a27a', { rx: Math.PI / 2 + 0.35 });
    o.capsula(0.0145, 0.045, -0.05, 0.034, -0.055, '#d9a27a', { rx: Math.PI / 2 - 0.2, rz: 0.5 });
    o.tubo(0.034, 0.034, 0.009, -0.028, 0.04, -0.112, '#c3202e', { mat: 'laca', rx: 0.25 }).tubo(0.022, 0.022, 0.0105, -0.028, 0.04, -0.112, '#fff6df', { mat: 'laca', rx: 0.25 });
  });
  mano.visible = false; camara.add(mano);

  // ---------- fichas que saltan al ganar ----------
  const fichas = (() => {
    const N = 90, g = new THREE.CylinderGeometry(0.05, 0.05, 0.016, 12), m = new THREE.InstancedMesh(g, new THREE.MeshMatcapMaterial({ matcap: null }), N), l = [], X = new THREE.Object3D(), COL = ['#c3202e', '#e3b554', '#2f6fb2', '#2f8f5b', '#fff1cf'].map((c) => new THREE.Color(c));
    m.material = new THREE.MeshBasicMaterial(); m.count = 0; m.frustumCulled = false; escena.add(m);
    return {
      tirar(M, grande) {
        if (quieto.matches) return;
        const n = grande ? 70 : 16, a = M.def.cartel || [0, 1.4, 0], c = new THREE.Vector3(a[0] * 0.5, Math.min(1.2, a[1]), a[2]).applyAxisAngle(camara.up, M.giro);
        for (let i = 0; i < n && l.length < N; i++) { const h = Math.random() * 6.28, v = Math.random() * 1.5; l.push({ x: M.x + c.x, y: c.y, z: M.z + c.z, vx: Math.cos(h) * v, vy: 2.4 + Math.random() * (grande ? 3 : 1.6), vz: Math.sin(h) * v, a: h, b: v, ga: Math.random() * 9 - 4, gb: Math.random() * 9 - 4, t: 0, c: COL[i % 5] }); }
      },
      cuadro(dt) {
        for (let i = l.length - 1; i >= 0; i--) { const f = l[i]; f.t += dt; f.vy -= 9 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += f.ga * dt; f.b += f.gb * dt; if (f.y < 0.02) { f.y = 0.02; f.vy *= -0.35; f.vx *= 0.6; f.vz *= 0.6; f.ga *= 0.5; f.gb = 0; f.b *= 0.5; } if (f.t > 2.6) l.splice(i, 1); }
        m.count = l.length; m.visible = l.length > 0;
        l.forEach((f, i) => { X.position.set(f.x, f.y, f.z); X.rotation.set(f.b, f.a, 0); X.scale.setScalar(Math.min(1, (2.6 - f.t) * 3)); X.updateMatrix(); m.setMatrixAt(i, X.matrix); m.setColorAt(i, f.c); });
        if (l.length) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      },
    };
  })();

  // ---------- los lugares ----------
  const contexto = { juegos: DEFINICIONES, ir: (id, desde) => { if (juegos.enRonda) return op.decir('Terminá la jugada antes de irte.', 'pierde'); sonido.tocar('puerta'); ir(id, desde); }, textoRemis: op.textoRemis, remis: op.remis, partida: () => ({ noche: E().noche, plata: E().plata, historia: E().historia }), dormir: op.dormir, textoPlata: op.textoPlata };
  function traer(id) {
    if (id === 'casa' && lugares.has(id)) { soltar(lugares.get(id).grupo); lugares.delete(id); } // la casa cambia con cada noche
    if (!lugares.has(id)) lugares.set(id, crearLugar(id, contexto));
    return lugares.get(id);
  }
  function poner(id, desde, a = null) {
    const L = traer(id);
    juegos.salir();
    if (lugar) escena.remove(lugar.grupo);
    lugar = L; escena.add(L.grupo); escena.background = new THREE.Color(L.fondo); camara.far = L.lejos * 1.9; camara.updateProjectionMatrix();
    caminar.poner(L, a || L.aparece(desde)); caminar.puerta = false; if (a) { caminar.pitch = a.pitch; caminar.y = caminar.piso; }
    if (L.cabina) { L.cabina.abierta = 0; hojas(L.cabina); botones(); }
    juegos.entrar(L); sonido.ambiente(id); pista = null; op.alPista(null); op.alLugar(L); enviado = '';
  }
  let turnoIr = 0;
  /** Cambia de lugar con la pantalla en negro en el medio. */
  async function ir(id, desde) { const n = ++turnoIr; await telon(true); if (n !== turnoIr) return; cine = 0; poner(id, desde); mano.visible = true; dibujar(0.001); await telon(false); }
  let tapado = true;
  async function telon(si) { if (tapado === si) return; tapado = si; op.telon.classList.toggle('abajo', si); await new Promise((ok) => setTimeout(ok, ritmo.valor ? 320 : 0)); }

  // ---------- el ascensor ----------
  const hojas = (c) => c.hojas.forEach((h, i) => { h.position.x = (i ? 1 : -1) * (0.43 + 0.82 * c.abierta); });
  function botones() {
    if (!lugar?.cabina) return;
    for (const { q, m, e } of lugar.cabina.botonera) { const si = q.noche <= E().noche; m.poner(String(q.n), !si ? '#6a5238' : q.n === lugar.n ? '#ffffff' : '#f2d27c'); e.poner(si ? q.nombre : `Abre la noche ${q.noche}`, si ? '#fff6df' : '#9a8468'); }
  }
  async function viajar(q) {
    if (viaje) return;
    if (q.noche > E().noche) { sonido.tocar('para'); return op.decir(`${q.nombre} abre en la noche ${q.noche}.`, 'pierde'); }
    if (q.n === lugar.n) { sonido.tocar('boton'); return op.decir(`Ya estás en ${q.nombre}.`); }
    if (juegos.enRonda) return op.decir('Terminá la jugada antes de irte.', 'pierde');
    sonido.tocar('boton'); viaje = { a: q, cerrado: null };
    const c = lugar.cabina; if (caminar.z > c.z + 0.75) caminar.z = c.z + 0.75;
    const cerro = new Promise((ok) => { viaje.cerrado = ok; }); sonido.tocar('puertas');
    await cerro; if (!viaje) return;
    op.decir(`${q.n > lugar.n ? 'Subiendo' : 'Bajando'} a ${q.nombre}…`); sonido.tocar('motor'); caminar.golpe(0.5); viaje.gira = true;
    await pausa(250); if (!viaje) return;
    const a = { x: caminar.x - c.x, z: caminar.z - c.z, giro: caminar.yaw, pitch: caminar.pitch }, L = traer(`piso${q.n}`);
    poner(L.id, 'ascensor', { ...a, x: L.cabina.x + a.x, z: L.cabina.z + a.z }); caminar.puerta = true;
    viaje.gira = true; await pausa(1000); if (!viaje) return;
    caminar.golpe(0.35); sonido.tocar('ding'); sonido.tocar('puertas', 0.7); viaje = null;
    op.decir(`Piso ${q.n}: ${q.nombre}. ${q.lema}`);
  }
  function ascensor(dt) {
    const c = lugar.cabina; if (!c) return;
    if (viaje?.gira) { const k = Math.min(1, dt * 3.2); caminar.yaw += giro(Math.PI - caminar.yaw) * k; caminar.pitch -= caminar.pitch * k; } // durante el viaje uno se da vuelta hacia la puerta
    const cerca = c.dentro(caminar) || Math.hypot(caminar.x - c.x, caminar.z - c.z - 1.5) < 4.4, a = viaje ? 0 : cerca ? 1 : 0, antes = c.abierta;
    c.abierta = Math.max(0, Math.min(1, c.abierta + Math.sign(a - c.abierta) * Math.min(Math.abs(a - c.abierta), dt / 0.75)));
    if (antes === 0 && c.abierta > 0 && !viaje && !c.dentro(caminar)) sonido.tocar('puertas', 0.5);
    if (antes !== c.abierta) hojas(c);
    caminar.puerta = c.abierta < 0.7;
    if (viaje?.cerrado && c.abierta === 0) { const f = viaje.cerrado; viaje.cerrado = null; f(); }
  }

  // ---------- qué hay adelante ----------
  const _d = new THREE.Vector3(), _q = new THREE.Vector3(), _v = new THREE.Vector3();
  /** Lo que se puede usar mirando para allá (o tocando ese punto de la pantalla): { texto, hacer } */
  function buscar(ndc = null) {
    if (!lugar || cine || viaje) return null;
    const M = juegos.caminante;
    if (M) { const texto = M.vivo.pregunta?.(); return texto ? { texto, hacer: () => M.vivo.usar() } : null; }
    if (ndc) _d.set(ndc.x, ndc.y, 0.5).unproject(camara).sub(camara.position).normalize(); else camara.getWorldDirection(_d);
    const hx = _d.x, hz = _d.z, hl = Math.hypot(hx, hz) || 1, c = lugar.cabina;
    let mejor = null, nota = -9;
    const ver = (s, texto, hacer, extra) => { if (s > nota) { nota = s; mejor = { texto, hacer, ...extra }; } };
    if (c?.dentro(caminar)) for (const b of c.botonera) { b.m.getWorldPosition(_q).sub(camara.position); _v.set(0.35, 0, 0).add(_q); const k = Math.max(_q.dot(_d) / _q.length(), _v.dot(_d) / _v.length()); if (k > 0.975) ver(k * 3, b.q.noche <= E().noche ? `Piso ${b.q.n}: ${b.q.nombre}` : `Piso ${b.q.n}: abre en la noche ${b.q.noche}`, () => viajar(b.q)); }
    const angulo = (x, z) => { const dx = x - caminar.x, dz = z - caminar.z, l = Math.hypot(dx, dz) || 0.01; return [(dx * hx + dz * hz) / (l * hl), l]; };
    for (const p of lugar.puntos) { const [k, l] = angulo(p.x, p.z); if (l < p.r && (k > 0.6 || (!ndc && !p.mirando && l < 1.3))) ver(Math.max(k, 0) - l * 0.1, p.texto(), p.hacer); }
    for (const m of lugar.mesas) {
      const [k, l] = angulo(m.x, m.z), s = Math.sin(m.giro), co = Math.cos(m.giro), dx = caminar.x - m.x, dz = caminar.z - m.z, lx = Math.abs(dx * co - dz * s) - m.w / 2, lz = Math.abs(dx * s + dz * co) - m.d / 2, borde = Math.hypot(Math.max(0, lx), Math.max(0, lz));
      if (borde > TOQUE_MESA || (k < 0.62 && l > 0.9)) continue;
      const q = quienEsta(m.id); ver(k - borde * 0.3, q && !q.yo ? `Está jugando ${q.nombre}` : `Jugar: ${m.juego.nombre}`, () => juegos.sentarse(m), { mesa: m });
    }
    return mejor;
  }

  // ---------- un cuadro ----------
  function medidas() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, N = calidad.nivel;
    dibujo.setPixelRatio(Math.min(devicePixelRatio || 1, N.pr) * N.escala); dibujo.setSize(w, h, false);
    camara.aspect = w / h; camara.updateProjectionMatrix();
    mano.position.set(camara.aspect < 1 ? 0.1 : 0.24, -0.2, -0.42); mano.rotation.set(0.18, 0.28, 0);
    if (juegos.actual) juegos.camaraA(juegos.actual);
  }
  addEventListener('resize', medidas); calidad.alCambiar = medidas; medidas();
  const _m = new THREE.Vector3();
  // en el celular los botones de la mesa van en un panel: la imagen se corre para que la mesa quede en lo que sobra
  const corrido = { x: 0, y: 0 }; let teclas = '';
  function correr(dt) {
    const si = caminar.tactil && juegos.actual, w = canvas.clientWidth, a = canvas.clientHeight, k = Math.min(1, dt * 9);
    const x = si && w > a ? op.anchoPanel() / 2 : 0, y = si && w <= a ? op.altoPanel() / 2 - 40 : 0;
    corrido.x += (x - corrido.x) * k; corrido.y += (y - corrido.y) * k;
    if (Math.abs(corrido.x) + Math.abs(corrido.y) > 1) camara.setViewOffset(w, a, corrido.x, corrido.y, w, a); else if (camara.view?.enabled) camara.clearViewOffset();
    if (!si) { if (teclas) { teclas = ''; op.alTeclas(null); } return; }
    const c = juegos.consola, ahora = c.dicho + c.teclas.map((q) => `${q.clave}${q.texto}${q.si}${q.op && q.valor === c.elegida}`).join() + juegos.valor;
    if (ahora !== teclas) { teclas = ahora; op.alTeclas(c); }
  }
  function dibujar(dt) {
    t += dt;
    if (cine) { // la cámara pasea sola detrás de los menús
      const k = camara.aspect < 1, s = Math.sin(t * 0.09);
      if (cine === 'vereda') { camara.position.set(5.2 + s * 0.8, 1.25, 1.6); _m.set(-2, k ? 3.4 : 2.6, -8); } else { camara.position.set(s * 5 + 1, 1.9 + Math.sin(t * 0.13) * 0.4, k ? 9.5 : 8.6); _m.set(k ? s : -3.6 + s, k ? 5.6 : 4.4, -8); }
      camara.lookAt(_m); if (camara.fov !== (k ? 80 : 66)) { camara.fov = k ? 80 : 66; camara.updateProjectionMatrix(); }
    } else {
      ascensor(dt);
      const b = caminar.cuadro(dt); mano.position.y = -0.2 + b * 0.35 + Math.sin(t * 1.5) * 0.002; mano.rotation.z = Math.sin(t * 0.8) * 0.02;
      if (juegos.actual) { const q = juegos.apuntar(camara, caminar.puntero); canvas.style.cursor = q ? 'pointer' : ''; if (pista) { pista = null; op.alPista(null); } } else {
        canvas.style.cursor = '';
        if (cuadros++ % 4 === 0) { const p = op.activa() ? buscar() : null; if (p?.texto !== pista?.texto) op.alPista(p?.texto || null); pista = p; }
      }
      correr(dt); mandarLugar();
    }
    lugar.cuadro(dt, camara.position); juegos.cuadro(dt, camara); gente.cuadro(dt, lugar.id, op.jugadores(), camara.position); fichas.cuadro(dt);
    dibujo.render(escena, camara);
  }
  /** Dónde ando, para los demás: 10 veces por segundo si me muevo, si no una por segundo. */
  function mandarLugar() {
    if (op.jugadores().length < 2 || !red.conectado) return;
    const ahora = performance.now(); if (ahora - tEnviado < 100) return;
    const r = (n) => Math.round(n * 100) / 100, M = juegos.actual; let { x, z, yaw: g } = caminar;
    if (M) { const d = M.def.parado ?? M.def.consola.z + 0.62; x = M.x + Math.sin(M.giro) * d; z = M.z + Math.cos(M.giro) * d; g = M.giro; }
    const p = `${lugar.id}${r(x)},${r(caminar.piso)},${r(z)},${r(g)}`; if (p === enviado && ahora - tEnviado < 1000) return;
    enviado = p; tEnviado = ahora; red.mandar({ t: 'pos', l: lugar.id, x: r(x), y: r(caminar.piso), z: r(z), g: r(Math.atan2(Math.sin(g), Math.cos(g))) });
  }
  let antes = 0;
  function bucle(ahora) { if (muerto) return; requestAnimationFrame(bucle); const dt = Math.min(0.1, (ahora - antes) / 1000 || 0.016); antes = ahora; if (!lugar || motor.frenado) return; dibujar(dt); if (!tapado) calidad.medir(dt); }

  const motor = {
    caminar, juegos, gente, calidad, dibujo, camara, ir, telon, buscar, viajar, medidas, dibujar, frenado: false,
    get lugar() { return lugar; }, get viaje() { return viaje; },
    /** Para las pruebas y las fotos: aparecer parado en un piso, sin caminar. */
    poner(id, a) { viaje = null; cine = 0; poner(id, 'ascensor', a); mano.visible = true; },
    /** Un lugar de fondo, con la cámara paseando sola. */
    mirarCalle(cual = 'frente') { viaje = null; turnoIr++; if (lugar?.id !== 'calle') poner('calle'); juegos.salir(); juegos.entrar(lugar); cine = cual; mano.visible = false; caminar.soltarMouse(); caminar.parar(); op.alPista(null); },
    usar() { pista?.hacer(); },
    /** Cambió la noche, la plata o quién está en cada mesa. */
    actualizar() { botones(); juegos.verCarteles(); juegos.actualizar(); },
    /** Volvió la conexión: la ronda que estaba en curso ya la terminó el servidor. */
    reponer() { juegos.salir(); if (lugar) juegos.entrar(lugar); },
    arrancar() { requestAnimationFrame(bucle); },
  };
  return motor;
}
