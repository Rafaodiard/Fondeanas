// Lleva las rondas de las mesas 3D. Cada juego está en ../mesas3d/<id>.js y solo sabe dibujar lo que manda el servidor; acá está
// lo que se repite: sentarse, apostar, pedirle la ronda al servidor, los botones del turno, cobrar, y mostrar lo que juegan los demás.
//
// Un juego exporta:
//   boton, opciones [[valor, título, detalle, color]…], sueltas (se apuesta poniendo fichas sobre la mesa)
//   ojo, mira             desde dónde y hacia dónde se ve sentado; consola { y, z }; cartel [x, y, z] de lo ganado
//   quieto(o, info)       piezas fijas, para la obra del piso
//   vivo(m)               lo que se mueve. Devuelve { limpiar(c), mostrar(r, c), acciones(v, c), cuadro(dt), … }
// mostrar() anima una respuesta del servidor y devuelve el texto del final. c = { a, d, monto, op, mio }.
import * as THREE from 'three';
import { crearConsola, atril } from './consola.js';
import { letrero, neon } from './texturas.js';
import { material, soltar } from './obra.js';
import { pila, ficha3d, etiquetaFicha } from './cosas.js';
import { plata, pausa, animar, suave } from '../util.js';
import { maximo } from '../reglas.js';
import { sonido } from '../sonido.js';
import { MESAS3D } from '../mesas3d/indice.js';

const FICHAS = [[10, 50, 100, 500], [50, 100, 500, 1000], [100, 500, 1000, 5000], [500, 1000, 5000, 10000], [1000, 5000, 10000, 50000]];
export const fichasPara = (p) => FICHAS[p < 5000 ? 0 : p < 12000 ? 1 : p < 40000 ? 2 : p < 120000 ? 3 : 4];
const ultimoMonto = new Map(), ultimasFichas = new Map(), ultimaOpcion = new Map();
const _v = new THREE.Vector3(), rayo = new THREE.Raycaster();

/** Envuelve la definición de cada juego para que la obra del piso ponga también el atril. */
export const DEFINICIONES = Object.fromEntries(Object.entries(MESAS3D).map(([id, d]) => [id, { ...d, quieto(o, i) { d.quieto(o, i); atril(o, d.consola.y, d.consola.z, !!d.opciones, d.consola.e); if (d.choqueConsola !== false) o.choque(0, d.consola.z, 1.4 * (d.consola.e || 1), 0.4); } }]));

export function crearJuegos({ red, estado, caminar, decir, alOcupar, alSentar, festejar, quienEsta }) {
  let mesas = [], actual = null, ronda = null, espera = null, numero = 0, monto = 0, fichas = {}, valor = 0, opcion = null, trabada = false, turno = null, sobre = null, empezo = false;
  const consola = crearConsola({ alSonar: () => sonido.tocar('ficha') });
  const E = estado, plataMax = () => maximo(E().plata, E().tope);
  const marco = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.35, depthWrite: false })); marco.renderOrder = 4;

  // ---------- una mesa con vida ----------
  function darVida(M, lugar) {
    M.n = lugar.n;
    const oyente = () => { const d = Math.hypot(caminar.x - M.x, caminar.z - M.z); return M === actual ? 1 : d > 16 ? 0 : 1 / (1 + d * 0.45); };
    const m = {
      g: M.g, juego: M.juego, M, pausa, animar, suave, tocables: [],
      poner(o, x = 0, y = 0, z = 0, ry = 0) { o.position.set(x, y, z); if (ry) o.rotation.y = ry; M.g.add(o); return o; },
      sacar(o) { o && soltar(o); },
      suena(k) { sonido.tocar(k, oyente()); },
      /** Algo de la mesa que se puede tocar. t: { texto, hacer(punto, boton), si(), lugar(punto) → rectángulo para marcar } */
      toca(malla, t) { malla.userData.toca = t; m.tocables.push(malla); return malla; },
      noToca(malla) { m.tocables = m.tocables.filter((x) => x !== malla); },
      /** Mueve algo hasta { x, y, z, rx, ry, rz } en `ms`, con un arco de altura. */
      async mover(o, a, dura = 400, arco = 0) {
        const p = o.position.clone(), r = [o.rotation.x, o.rotation.y, o.rotation.z];
        await animar(dura, (k) => { const e = suave(k); o.position.set(p.x + ((a.x ?? p.x) - p.x) * e, p.y + ((a.y ?? p.y) - p.y) * e + Math.sin(k * Math.PI) * arco, p.z + ((a.z ?? p.z) - p.z) * e); o.rotation.set(r[0] + ((a.rx ?? r[0]) - r[0]) * e, r[1] + ((a.ry ?? r[1]) - r[1]) * e, r[2] + ((a.rz ?? r[2]) - r[2]) * e); });
      },
      letrero(w, h, op, x, y, z, rx = 0, ry = 0) { const l = letrero(w, h, op); l.position.set(x, y, z); l.rotation.set(rx, ry, 0); M.g.add(l); return l; },
      pila: (n, x, y, z, e = 1.25) => { const p = pila(n, e); p.position.set(x, y, z); M.g.add(p); return p; },
      hacer: (a, d) => accion(a, d), jugar() { const t = M === actual && consola.tecla('jugar'); if (t) consola.apretar(t); }, textoPrincipal(t) { if (M === actual) consola.tecla('principal')?.poner(t); }, get mia() { return M === actual; }, get turno() { return M === actual && !!turno; },
      sueltas: { tocar: tocarLugar, sacar: sacarLugar, get fichas() { return fichas; } },
      caminar, decir: (t, k) => { if (M === actual || M === caminante) decir(t, k); }, lugar,
    };
    M.m = m; M.vivo = M.def.vivo(m); M.cola = Promise.resolve(); M.op = null;
    // el cartel con el nombre, arriba de la mesa
    const c = M.def.nombre || [0, 2.75, -M.d / 2 + 0.1], n = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), material(`neon-${neonDe(M)}`)); n.position.set(...c); n.renderOrder = 6; M.g.add(n); M.nombre = n;
    M.quien = letrero(1.7, 0.2, { px: 80, fondo: 'rgba(12,21,18,.86)', color: '#fff6df' }).poner(''); M.quien.position.set(0, -0.29, 0.02); M.quien.renderOrder = 7; n.add(M.quien);
  }
  const neonDe = (M) => { const k = `j-${M.id}`; neon(k, M.juego.nombre, ['#ffb03a', '#ff5a3a', '#38d6e8', '#8dff6a', '#b08aff'][M.juego.piso - 1], { w: 768, h: 144 }); return k; };
  /** Se puso otra gente en las mesas o cambió el juego de la noche. */
  function verCarteles() {
    for (const M of mesas) {
      const q = quienEsta(M.id), n = E().juegoNoche === M.id;
      M.quien.poner(q ? (q.yo ? '' : `Juega ${q.nombre}`) : n ? 'Juego de la noche: +10 %' : '', n && !q ? '#ffd46a' : undefined);
      if (n && !M.brillo) { M.brillo = new THREE.Mesh(new THREE.ConeGeometry(Math.max(M.w, M.d) * 0.62, 3.6, 28, 1, true), material('cono')); M.brillo.position.y = 1.9; M.brillo.renderOrder = 8; M.g.add(M.brillo); }
      if (M.brillo) M.brillo.visible = n && M !== actual;
    }
  }

  // ---------- apostar ----------
  const DEF = () => actual.def, contexto = (x) => ({ monto: total(), op: opActual(), mio: true, ...x });
  const total = () => (DEF().sueltas ? Object.values(fichas).reduce((a, b) => a + b, 0) : monto);
  const opActual = () => ({ monto, ...(opcion !== null ? { lado: opcion } : {}), ...(DEF().sueltas ? { fichas: { ...fichas } } : {}), ...(actual.vivo.op?.() || {}) });
  function verApuesta() {
    if (!actual || turno || ronda !== null) return;
    if (!DEF().sueltas) monto = Math.min(monto, plataMax()); else if (total() > plataMax()) { fichas = {}; }
    const l = fichasPara(E().plata); if (!l.includes(valor)) valor = l[0];
    consola.apostar({ boton: DEF().boton, valores: l, sueltas: DEF().sueltas, valor,
      alSumar: (v) => { if (DEF().sueltas) valor = v; else monto = Math.min(plataMax(), monto + v); verApuesta(); }, alBorrar: () => { monto = 0; fichas = {}; verApuesta(); }, alMitad: () => { monto = Math.floor(monto / 2); verApuesta(); }, alDoble: () => { monto = Math.min(plataMax(), monto * 2); verApuesta(); }, alTodo: () => { monto = plataMax(); verApuesta(); },
      alRepetir: () => { const u = ultimasFichas.get(actual.id); if (!u) return; fichas = { ...u }; if (total() > plataMax()) { fichas = {}; decir('No alcanza la plata para repetir esa apuesta.', 'pierde'); } verApuesta(); }, alJugar: jugar });
    consola.tecla('jugar').activa(total() > 0);
    consola.tecla('repetir')?.activa(ultimasFichas.has(actual.id));
    verPantalla(); actual.vivo.fichas?.(fichas);
  }
  const verPantalla = (que = 'Apuesta') => consola.pantalla(`${que}\n${plata(ronda !== null && puesto ? puesto : total())}`);
  let puesto = 0;
  function tocarLugar(id) {
    if (!actual || trabada || turno) return;
    const n = Math.min(valor, plataMax() - total());
    if (n <= 0) return decir('No queda plata para poner más fichas.', 'pierde');
    fichas[id] = (fichas[id] || 0) + n; sonido.tocar('ficha'); decir(''); verApuesta();
  }
  function sacarLugar(id) { if (actual && !trabada && !turno && fichas[id]) { delete fichas[id]; sonido.tocar('ficha'); verApuesta(); } }

  // ---------- la ronda ----------
  let caminante = null;                          // una mesa que se juega caminando (baldosas): la ronda sigue de pie
  const pedir = (msg) => new Promise((ok) => { espera = ok; red.mandar(msg); });
  async function jugar() {
    if (!actual || ronda !== null || trabada || total() <= 0) return;
    const no = actual.vivo.falta?.(); if (no) return decir(no, 'pierde');
    const M = actual, c = contexto({ primera: true });
    trabada = true; ronda = ++numero; empezo = false; puesto = c.monto; consola.trabar(true); alOcupar(true); decir('');
    if (DEF().sueltas) ultimasFichas.set(M.id, { ...fichas }); else ultimoMonto.set(M.id, monto);
    M.vivo.limpiar?.(c);
    const r = await pedir({ t: 'jugar', juego: M.id, n: ronda, op: c.op });
    if (!r) { if (ronda === null) { trabada = false; verApuesta(); } return; }
    await seguir(M, r, c);
  }
  async function accion(a, d) {
    const M = caminante || actual;
    if (!M || ronda === null || !turno) return null;
    const c = { ...turno, a, d, primera: false }; turno = null; trabada = true; consola.trabar(true);
    const r = await pedir({ t: 'accion', n: ronda, a, d });
    if (!r) { if (ronda !== null) { turno = c; verTurno(M); } return null; }
    await seguir(M, r, c);
    return r;
  }
  async function seguir(M, r, c) {
    if (r.puso) puesto = r.puso;
    c.puso = puesto; c.v = r.vista;
    const n = ronda, texto = await M.vivo.mostrar(r, c);
    if (ronda !== n) return;                       // se cortó la conexión mientras se animaba
    if (r.devuelve === undefined) { turno = c; trabada = false; verTurno(M); return; }
    cobrar(M, r, texto || '');
  }
  function verTurno(M) {
    if (M.def.camina && caminante !== M) { caminante = M; const k = actual; if (k) levantarse(true); M.vivo.empezar?.(); return; }
    if (caminante) return;
    const l = M.vivo.acciones(turno.v, turno);
    consola.acciones(l.map((x) => ({ ...x, hacer: () => accion(x.a, x.d) })));
    verPantalla('En juego'); M.vivo.fichas?.(fichas);
  }
  function cobrar(M, r, texto) {
    const vuelve = r.devuelve + r.extra, neto = vuelve - r.puso;
    red.mandar({ t: 'cobrar', n: ronda });
    ronda = null; turno = null; trabada = false; caminante = null; puesto = 0; alOcupar(false);
    const cuanto = neto > 0 ? `Ganaste ${plata(neto)}${r.extra ? ` (${plata(r.extra)} por el juego de la noche)` : ''}` : neto === 0 ? 'Recuperaste lo apostado' : `Perdiste ${plata(-neto)}`;
    decir(texto ? `${texto}${/[!?]$/.test(texto) ? '' : '.'} ${cuanto}` : cuanto, neto > 0 ? 'gana' : neto < 0 ? 'pierde' : '');
    const grande = neto > 0 && neto >= r.puso * 4;
    sonido.tocar(grande ? 'golpe' : neto > 0 ? 'gana' : neto < 0 ? 'pierde' : 'ficha');
    flotar(M, neto); if (neto > 0) festejar(M, neto, grande);
    M.vivo.alCobrar?.(neto);
    if (DEF_(M).sueltas) fichas = {};
    if (actual) setTimeout(() => verApuesta(), 0); else red.mandar({ t: 'donde', juego: null, piso: M.n });
  }
  const DEF_ = (M) => M.def;
  const flotan = [];
  function flotar(M, neto) {
    if (!neto) return;
    const l = letrero(1.9, 0.42, { px: 128, color: neto > 0 ? '#8dff9a' : '#ff8a7a' }).poner(`${neto > 0 ? '+' : '−'}${plata(Math.abs(neto))}`), c = M.def.cartel || [0, 1.75, -0.2];
    l.position.set(...c); l.renderOrder = 9; l.material.depthTest = false; M.g.add(l); flotan.push({ l, t: 0, y: c[1] });
  }

  // ---------- sentarse ----------
  const mundo = (M, p) => _v.set(...p).applyAxisAngle(new THREE.Vector3(0, 1, 0), M.giro).add(new THREE.Vector3(M.x, 0, M.z)).clone();
  function sentarse(M) {
    if (actual === M) return;
    if (actual) levantarse();
    const q = quienEsta(M.id); if (q && !q.yo) return decir(`Está jugando ${q.nombre}.`, 'pierde');
    actual = M; red.mandar({ t: 'donde', juego: M.id, piso: M.n });
    const D = M.def; monto = Math.min(plataMax(), ultimoMonto.get(M.id) ?? Math.max(10, Math.round(E().plata * 0.05 / 10) * 10)); fichas = {}; trabada = false;
    consola.mudar(M.g, D.consola.y, D.consola.z, !!D.opciones, D.consola.e);
    opcion = null; if (D.opciones) { opcion = ultimaOpcion.get(M.id) ?? D.opciones[0][0]; consola.elegir(D.opciones, opcion, (v) => { if (trabada || turno) return consola.marcar(opcion); opcion = v; ultimaOpcion.set(M.id, v); M.vivo.alElegir?.(v); }); M.vivo.alElegir?.(opcion); }
    camaraA(M); verApuesta(); M.vivo.alSentar?.(); decir(D.ayuda || ''); verCarteles(); alSentar(M);
  }
  function camaraA(M) {
    const D = M.def, alto = innerWidth / innerHeight < 0.9, o = [...D.ojo], m = [...D.mira];
    if (alto) { // de costado tiene que entrar la mesa entera
      const lejos = Math.hypot(o[0] - m[0], o[1] - m[1], o[2] - m[2]), k = Math.min(2.3, Math.max(1, Math.min(M.w, 4.6) * 0.56 / (Math.tan(40 * Math.PI / 180) * innerWidth / innerHeight) / lejos)); for (const i of [0, 1, 2]) o[i] = m[i] + (o[i] - m[i]) * k; o[1] = Math.min(o[1], 4.2);
    } else if (caminar.tactil && innerHeight < 520) for (const i of [0, 1, 2]) o[i] = m[i] + (o[i] - m[i]) * 1.1;
    // que siempre entren los botones: si hace falta se mira un poco más abajo
    const fov = alto ? 80 : D.fov || 64, dz = o[2] - m[2], hacia = Math.atan2(o[1] - m[1], dz), boton = Math.atan2(o[1] - (D.consola.y - 0.16), o[2] - D.consola.z - 0.2), falta = boton - fov * Math.PI / 360 * 0.95;
    if (falta > hacia && !caminar.tactil) m[1] = o[1] - Math.tan(Math.min(1.35, falta)) * dz;
    caminar.sentar(mundo(M, o), mundo(M, m), fov);
  }
  function levantarse(porJuego = false) {
    if (!actual) return true;
    if (ronda !== null && !porJuego) { decir('Terminá la jugada antes de levantarte.', 'pierde'); return false; }
    const M = actual; actual = null; sobre = null; marco.removeFromParent();
    if (DEF_(M).sueltas) { fichas = {}; M.vivo.fichas?.({}); }
    consola.mudar(null); caminar.parar();
    // queda parado adelante de la mesa
    const p = mundo(M, [0, 0, (M.def.parado ?? M.def.consola.z + 0.62)]); caminar.x = p.x; caminar.z = p.z;
    if (!porJuego) red.mandar({ t: 'donde', juego: null, piso: M.n });
    verCarteles(); alSentar(null); if (!porJuego) decir('');
    return true;
  }

  // ---------- tocar ----------
  function apuntar(camara, puntero) {
    if (!actual) return null;
    rayo.setFromCamera(puntero, camara);
    const l = [...consola.mallas, ...actual.m.tocables], c = rayo.intersectObjects(l, false)[0];
    let nuevo = null;
    if (c) { if (c.object.tecla) nuevo = { tecla: c.object.tecla, texto: c.object.tecla.texto }; else { const t = c.object.userData.toca; if (!t.si || t.si()) { const p = actual.g.worldToLocal(c.point.clone()), z = t.lugar?.(p, c); if (!t.lugar || z) nuevo = { t, p, z, c, texto: z?.texto ?? (typeof t.texto === 'function' ? t.texto(p, c) : t.texto) }; } } }
    for (const t of consola.teclas) t.sobre = nuevo?.tecla === t;
    if (nuevo?.z && nuevo.z.w) { const z = nuevo.z; marco.scale.set(z.w, z.h, 1); marco.position.set(z.x, z.y, z.z); marco.rotation.set(...(z.r || [-Math.PI / 2, 0, 0])); if (marco.parent !== actual.g) actual.g.add(marco); } else marco.removeFromParent();
    sobre = nuevo; return sobre;
  }
  function tocar(boton = 0) {
    if (!sobre) return false;
    if (sobre.tecla) return consola.apretar(sobre.tecla), true;
    sobre.t.hacer(sobre.z ?? sobre.p, boton, sobre.c); return true;
  }
  /** Teclas rápidas: Enter o espacio juega (o la acción principal), 1 a 4 suman fichas. */
  function tecla(code) {
    if (!actual) return false;
    if (code === 'Enter' || code === 'Space' || code === 'KeyE') { const t = consola.tecla('jugar') || consola.tecla('principal') || consola.tecla('a0'); if (t?.si) consola.apretar(t); return true; }
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]; if (!n) return false;
    const t = turno ? consola.teclas.filter((x) => !x.op)[n - 1] : consola.tecla(`ficha${n - 1}`); if (t) consola.apretar(t);
    return true;
  }

  const api = {
    get actual() { return actual; }, get enRonda() { return ronda !== null; }, get caminante() { return caminante; }, get turno() { return turno; }, get mesas() { return mesas; }, consola, sentarse, levantarse, apuntar, tocar, tecla, accion, verCarteles, camaraA,
    get opcion() { return opcion; }, get valor() { return valor; }, elegir(v) { const t = consola.opciones.find((x) => x.valor === v); if (t) consola.apretar(t); },
    /** Se entró a un piso: darle vida a sus mesas. */
    entrar(lugar) { mesas = lugar.mesas; for (const M of mesas) if (!M.m) darVida(M, lugar); verCarteles(); },
    salir() { if (actual) { ronda = null; turno = null; levantarse(true); } ronda = null; turno = null; caminante = null; espera = null; trabada = false; mesas = []; },
    recibir(m) {
      const M = caminante || actual;
      if (m.t === 'no') { if (m.n !== ronda) return; const f = espera; espera = null; decir(m.error, 'pierde'); if (!empezo) { ronda = null; alOcupar(false); } f?.(null); return; }
      if (m.n !== ronda) return;
      empezo = m.devuelve === undefined;
      if (espera) { const f = espera; espera = null; f(m); } else if (M) { const c = turno || contexto({}); turno = null; trabada = true; consola.trabar(true); c.a = null; seguir(M, m, c); } // el servidor siguió solo
    },
    /** La jugada de otro: se ve en la misma mesa. */
    mirar(m) {
      const M = mesas.find((x) => x.id === m.juego); if (!M || M === actual) return;
      const c = { a: m.a || null, d: m.d || null, monto: m.monto, op: m.op || {}, mio: false, puso: m.puso, v: m.vista, primera: !!m.primera };
      M.cola = M.cola.then(async () => { if (!mesas.includes(M)) return; if (c.primera) { M.vivo.limpiar?.(c); M.vivo.fichas?.(c.op.fichas || {}); } await M.vivo.mostrar(m, c); if (m.devuelve !== undefined) { flotar(M, m.devuelve + (m.extra || 0) - m.puso); M.vivo.fichas?.({}); } }).catch((e) => console.error(e));
    },
    actualizar() { if (actual && !turno && ronda === null) verApuesta(); },
    cuadro(dt, camara) {
      if (actual) consola.cuadro(dt);
      for (const M of mesas) { const d = Math.hypot(caminar.x - M.x, caminar.z - M.z); if (d < 22 || M === actual) M.vivo.cuadro?.(dt, camara.position); M.nombre.rotation.y = Math.atan2(camara.position.x - M.x, camara.position.z - M.z) - M.giro; M.nombre.scale.setScalar(M === actual ? 1 : Math.max(1, Math.min(2.1, d / 7))); } // los nombres siempre miran a quien camina
      for (let i = flotan.length - 1; i >= 0; i--) { const f = flotan[i]; f.t += dt; f.l.position.y = f.y + f.t * 0.28; f.l.material.opacity = Math.min(1, Math.max(0, 3.2 - f.t)); if (f.t > 3.2) { soltar(f.l); f.l.material.map.dispose(); flotan.splice(i, 1); } }
    },
  };
  return api;
}
export { ficha3d, etiquetaFicha };
