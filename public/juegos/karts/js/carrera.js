// Una carrera en marcha: mueve el kart propio, dibuja a los demás donde estarían ahora, y maneja cámara, poderes, choques,
// vueltas y llegada. Lo que decide el servidor (poderes, orden de llegada) llega por mensajes: ver servidor/juegos/karts.js.
import * as THREE from 'three';
import { pistaDe } from './pistas.js';
import { Mundo } from './mundo.js';
import { Vida } from './vida.js';
import { tocarMoviles } from './moviles.js';
import { Kart3D, prepararKarts } from './kart3d.js';
import { Efectos, COLOR_NIVEL } from './efectos.js';
import { cargar, material } from './modelos.js';
import { entorno } from './luz.js';
import { angDif } from './pista.js';
import { combinar } from './catalogo.js';
import { chocarKarts, darTurbo, golpear, mover, nuevoKart, prestaciones, ubicarKart } from './fisica.js';
import { manejar, nuevaMente } from './piloto.js';
import { BYTES, CAJA_VUELVE, DURA, M, PODERES, RADIO_CAJA, RULETA, derrapeDe, escribir, horaEntera, leer, marcasDe, moverTiro, planeaDe, tocaCharco, tocaTiro } from './poderes.js';
import { Motores, musica, sfx } from './sonido.js';

const PASO = 1 / 60, ENVIO = 1000 / 15;
const suave = (d, dt) => 1 - Math.exp(-d * dt), lerp = (a, b, t) => a + (b - a) * t;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), eu = new THREE.Euler();
const COLOR_PISO = { arena: '#e7cf9a', nieve: '#ffffff', pasto: '#7fbf5a', tierra: '#c9824e', hielo: '#d8f2ff', madera: '#c79a63', metal: '#9a90d8', asfalto: '#dfe4ec' };

export class Carrera {
  constructor({ render, red, info, yo, foto = null, nivel, calidad, hud, entrada }) {
    Object.assign(this, { render, red, info, yo, calidad, nivel, hud, entrada });
    this.pista = pistaDe(info.pista); this.larga = info.larga || 0; this.meta = info.vueltas * this.pista.largo;
    this.escena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(68, 1, 0.25, 1300);
    this.lista = false; this.acum = 0; this.t = 0; this.envio = 0; this.vuelta = 1; this.tVuelta = 0; this.vueltas = []; this.llegaron = new Map(); this.fin = false; this.sacude = 0; this.camAng = null; this.fov = 68; this.miroA = null; this.cuentas = -1; this.orden = []; this.tOrden = 0;
    this.poder = null; this.foto = foto; this.motores = new Motores(calidad.simple ? 3 : 5); this.o = {}; this.o2 = {}; this.sigo = 0; this.pausaAuto = 0;
    this.sl = info.grilla.findIndex((g) => g.id === yo); this.mira = this.sl < 0; // sin lugar en la grilla: mira la carrera
  }

  async cargar(avance = () => {}) {
    const { info, pista, calidad, escena, render } = this;
    avance(0.1);
    await Promise.all([prepararKarts().then(() => avance(0.35)), cargar('poderes'), cargar('decorado_comun'), cargar(`decorado_${info.pista}`)]);
    avance(0.6);
    const m = this.mundo = await new Mundo(pista).armar({ sombra: calidad.sombra, decorado: calidad.decorado, simple: calidad.simple });
    if (this.muerta) { m.soltar(); return; }
    escena.add(m.grupo); const nb = m.tema.niebla; escena.fog = new THREE.Fog(nb[0], nb[1] * calidad.niebla, nb[2] * calidad.niebla); render.toneMappingExposure = m.tema.luz.exposicion;
    if (!calidad.simple) { const c = m.tema.cielo; escena.environment = this.env = entorno(render, { arriba: c.arriba, horizonte: c.abajo, piso: m.tema.suelo.b, sol: c.colorSol, fuerza: m.tema.noche ? 6 : 14 }); escena.environmentIntensity = m.tema.noche ? 0.8 : 0.5; }
    render.shadowMap.enabled = calidad.sombra > 0; render.shadowMap.autoUpdate = false; render.shadowMap.needsUpdate = true;
    this.vida = new Vida(escena, m, calidad);
    avance(0.75);
    this.fx = new Efectos(escena, calidad); await this.fx.armar(pista, info.grilla.length, m.tema.noche);
    this.karts = info.grilla.map((g, i) => {
      const K = new Kart3D({ ...g, simple: calidad.simple }), p = pista.grilla(i); K.malla.receiveShadow = calidad.sombra > 0; K.malla.frustumCulled = true; escena.add(K.raiz);
      const k = nuevoKart(prestaciones(combinar(g.piloto, g.kart), info.cilindrada)); ubicarKart(k, pista, p); k.avance = -((pista.sLargada - k.sEje + pista.largo * 1.5) % pista.largo - pista.largo / 2);
      const r = { i, g, K, k, id: g.id, peso: k.st.peso, est: null, x: p.x, y: p.y, z: p.z, ang: p.ang, v: 0, vx: 0, vz: 0, ub: { cor: 0, corte: null }, avance: k.avance, marcas: M.SUELO, giroVis: 0, ladeo: 0, cab: 0, salto: 0, apl: 1 };
      if (i !== this.sl) { r.cartel = this.cartel(g); K.raiz.add(r.cartel); }
      return r;
    });
    this.mio = this.mira ? null : this.karts[this.sl]; this.mente = nuevaMente('dificil');
    const mb = this.modBondi = material({ simple: true, tinte: '#ff4b55' }); mb.userData.luz.value = 0.8;
    this.semaforo();
    if (this.foto) this.retomar(this.foto);
    this.hud.iniciar(this);
    this.tamanio(); this.camara(0.001, true); this.dibujarKarts(0.001, 1); this.fx.mover(0.001, this.cam, innerHeight);
    avance(0.9);
    try { await render.compileAsync(escena, this.cam); } catch { /* compila al dibujar */ }
    render.render(escena, this.cam); avance(1); this.lista = true;
  }
  /** Entró o volvió con la carrera empezada. */
  retomar(f) {
    for (const c of f.charcos || []) this.fx.charco(c);
    for (const l of f.llegaron || []) this.llegaron.set(l.id, l);
    if (f.mio && this.mio) {
      const k = this.mio.k; Object.assign(k, { x: f.mio.x, y: f.mio.y, z: f.mio.z, ang: f.mio.ang, cor: 0, corte: null, v: 0 });
      const o = this.pista.ubicar(k.x, k.z, k.y, k); k.s = o.s; k.d = o.d; k.y = o.y; k.sEje = this.pista.avance(o.c, o.s); k.avance = f.mio.avance; k.sBien = o.s; k.corBien = o.c.id;
      this.vuelta = Math.max(1, Math.floor(k.avance / this.pista.largo) + 1); this.previa(); if (f.mio.llego) { k.llego = true; this.llegue = true; }
      if (f.mio.poder) this.poder = { id: f.mio.poder, n: f.mio.n, listo: 0 };
    }
  }
  cartel(g) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 56; const x = c.getContext('2d'); x.font = '800 30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const n = g.nombre.slice(0, 16), w = Math.min(240, x.measureText(n).width + 28); x.fillStyle = 'rgba(12,16,44,.72)'; x.beginPath(); x.roundRect(128 - w / 2, 6, w, 42, 14); x.fill(); x.fillStyle = g.color; x.fillRect(128 - w / 2 + 12, 42, w - 24, 4); x.fillStyle = '#fff'; x.fillText(n, 128, 26, 226);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.scale.set(3.1, 0.68, 1); s.position.y = 2.45; s.renderOrder = 8; return s;
  }
  semaforo() {
    const p = this.pista.eje.punto(this.pista.sLargada), w = this.pista.eje.w[this.pista.eje.corte(this.pista.sLargada)], e = (w + 5) / 10.2, g = new THREE.CircleGeometry(0.4, 18); this.luces = new THREE.Group();
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#1a1d28', toneMapped: false })); m.position.set((-2.4 + i * 1.2) * e, 5.35 * 1.05, 0.72); this.luces.add(m); }
    this.luces.position.set(p.x, p.y, p.z); this.luces.rotation.y = p.ang + Math.PI; this.escena.add(this.luces);
  }

  tamanio() { const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  get ahora() { return this.red.ahora(); }
  previa() { const k = this.mio.k; this.pre = { x: k.x, y: k.y, z: k.z, ang: k.ang, vis: k.angVis }; }

  // ---------- mensajes del servidor ----------
  largada(l) { this.larga = l; }
  binario(buf) {
    if (!this.karts) return; const v = new DataView(buf); if (v.getUint8(0) !== 1) return;
    const n = Math.min(v.getUint8(1), this.karts.length), ahora = this.ahora;
    for (let i = 0; i < n; i++) { const r = this.karts[i], e = r.sig || {}; leer(v, 6 + i * BYTES, e); e.t = horaEntera(e.hora, ahora); if (r.est && e.t < r.est.t) continue; r.sig = r.est; r.est = e; }
  }
  mensaje(m) {
    if (!this.karts) return; const { fx, mio } = this, de = (id) => this.karts.find((r) => r.id === id);
    if (m.t === 'caja') { const c = this.pista.cajas[m.i]; if (fx.cajaT[m.i] > 0) { this.romperCaja(m.i, c); } }
    if (m.t === 'poder') { this.poder = { id: m.p, n: m.n, listo: this.t + RULETA }; this.hud.ruleta(m.p, m.n); }
    if (m.t === 'uso') {
      const r = de(m.id), propio = m.id === this.yo, { pan, vol } = r ? this.oido(r) : { pan: 0, vol: 0 };
      if (m.charco) { fx.charco(m.charco); if (!propio) sfx.plop(pan, vol); }
      if (m.tiro) { const t = m.tiro; t.pista = null; if (propio && mio) { const k = mio.k, atras = Math.cos(t.ang - k.ang) < 0; Object.assign(t, { x: k.x + Math.sin(t.ang) * 2.6, y: k.y + 0.7, z: k.z + Math.cos(t.ang) * 2.6, cor: k.cor, corte: k.corte }); if (!atras) t.ang = k.ang; } fx.tiro(t); if (!propio) sfx.tira(pan, vol); }
      if (m.a?.includes(this.yo) && mio && !this.llegue) { const k = mio.k; if (k.murga > 0 || k.bondi > 0) { /* ni se entera */ } else if (k.burbuja > 0) { k.burbuja = 0; sfx.pop(); } else { k.espuma = DURA.espuma; this.hud.espuma(DURA.espuma, r?.g.nombre); sfx.espuma(); } }
      if (m.p === 'bondi' && r && !propio) sfx.bocina();
    }
    if (m.t === 'fin') { const q = fx.sacar(m.id); if (q) { if (q.tipo === 'bombucha') fx.salpicar(q.pos.x, q.pos.y, q.pos.z); else if (q.tipo === 'barrilete') fx.papelitos(q.pos.x, q.pos.y, q.pos.z, 24); } }
    if (m.t === 'golpe') { const r = de(m.id), d = de(m.de); if (r) { this.pegaron(r, m); if (m.de === this.yo && m.id !== this.yo) { this.hud.aviso(m.burbuja ? `${r.g.nombre} tenía burbuja` : `¡Le diste a ${r.g.nombre}!`, m.burbuja ? '' : 'bien'); if (!m.burbuja) sfx.listo(); } else if (d) this.hud.suceso(d.g, m.con, r.g, m.burbuja); } }
    if (m.t === 'llego') { this.llegaron.set(m.id, m); const r = de(m.id); if (r) r.llego = m.lugar; if (m.cierre) this.cierre = m.cierre; if (r && m.id !== this.yo) this.hud.llego(r.g, m); if (m.id === this.yo) this.hud.meta(m.lugar, m.tiempo, this.karts.length); }
  }
  pegaron(r, m) { const { x, y, z } = r, { pan, vol } = this.oido(r); if (m.burbuja) { sfx.pop(); return; } if (m.con === 'obstaculo') { this.fx.choque(x, y + 0.6, z, 1); this.fx.estrellas(x, y + 1.4, z); sfx.choque(vol, pan); return; } this.fx.golpe(m.con, x, y, z); sfx.splash(pan, vol); }
  oido(r) { v1.set(r.x, r.y, r.z).applyMatrix4(this.cam.matrixWorldInverse); const d = v1.length(); return { pan: Math.max(-0.9, Math.min(0.9, v1.x / 18)), vol: Math.max(0, 1 - d / 60) ** 1.5 }; }

  // ---------- kart propio ----------
  recibirGolpe(tipo, con, de, id) {
    const k = this.mio.k;
    if (k.burbuja > 0) { k.burbuja = 0; k.inmune = Math.max(k.inmune, 0.9); sfx.pop(); this.red.mandar({ t: 'pego', con, de, id, burbuja: true }); this.hud.aviso('¡La burbuja te salvó!', 'bien'); return true; }
    if (!golpear(k, tipo)) return false;
    k.alfajores = Math.max(0, k.alfajores - 3); if (con === 'dulce') k.lento = 1.7;
    this.red.mandar({ t: 'pego', con, de, id }); this.sacude = 1; this.entrada.vibrar(420, 0.9); sfx.golpe(); this.pegaron(this.mio, { con });
    const q = this.karts.find((r) => r.id === de); if (q) this.hud.aviso(con === 'bombo' ? `${q.g.nombre} te pasó por encima` : `Te dio ${q.g.nombre}`, 'mal');
    return true;
  }
  romperCaja(i, c) { this.fx.cajaT[i] = -CAJA_VUELVE; this.fx.caja(c.x, c.y + 1.2 + c.alto, c.z); }
  paso(e, dt) {
    const { pista, mio, red } = this, k = mio.k, ahora = this.ahora;
    k.bloqueado = !this.larga || ahora < this.larga;
    const solo = k.bondi > 0 || this.llegue, man = solo ? manejar(k, this.mente, pista, dt, this.llegue ? 0.8 : 1) : e;
    if (this.llegue && k.derrape === 0) man.salto = false;
    // rebufo: ir pegado atrás de otro da velocidad
    let reb = false; if (k.v > 14 && k.suelo) for (const r of this.karts) { if (r === mio) continue; const dx = r.x - k.x, dz = r.z - k.z, ad = dx * Math.sin(k.ang) + dz * Math.cos(k.ang); if (ad > 2.5 && ad < 15 && Math.abs(dx * Math.cos(k.ang) - dz * Math.sin(k.ang)) < 1.7 && r.v > 12 && Math.abs(angDif(r.ang, k.ang)) < 0.5) { reb = true; break; } }
    this.tReb = reb ? Math.min(2, (this.tReb || 0) + dt) : Math.max(0, (this.tReb || 0) - dt * 3); k.rebufo = this.tReb > 0.7 ? 1 : 0;
    this.previa(); mover(k, man, dt, pista);
    for (const c of ['burbuja', 'espuma']) if (k[c] > 0) k[c] = Math.max(0, k[c] - dt);
    if (k.caido > 0) return;
    for (const r of this.karts) { // choques
      if (r === mio || !r.est || r.marcas & M.CAIDO || Math.abs(r.x - k.x) > 4 || Math.abs(r.z - k.z) > 4) continue;
      const grande = r.marcas & M.BONDI, cerca = Math.hypot(r.x - k.x, r.z - k.z) < (grande ? 3 : 2.05) && Math.abs(r.y - k.y) < 1.8;
      if (cerca && r.marcas & (M.MURGA | M.BONDI) && !this.llegue && this.recibirGolpe(1, 'bombo', r.id)) continue;
      const f = chocarKarts(k, { x: r.x, y: r.y, z: r.z, vx: r.vx, vz: r.vz, peso: grande ? 4 : r.peso }, dt);
      if (f > 0) { sfx.choque(f); this.sacude = Math.max(this.sacude, f * 0.5); this.entrada.vibrar(90, f); this.fx.choque((r.x + k.x) / 2, k.y + 0.5, (r.z + k.z) / 2, f); }
    }
    const mv = tocarMoviles(k, pista, ahora);
    if (mv?.efecto === 'trompo') { if (!this.llegue && this.recibirGolpe(1, 'obstaculo', 0)) this.hud.aviso(mv.tipo === 'nieve' ? '¡Te llevó una bola de nieve!' : '¡Te llevó una piedra!', 'mal'); } else if (mv && !(this.tMovil > this.t)) { this.tMovil = this.t + 0.35; const f = Math.min(1, 0.35 + Math.abs(k.v) / 40); sfx.choque(f); this.sacude = Math.max(this.sacude, f * 0.6); this.entrada.vibrar(110, f); this.fx.choque(k.x, k.y + 0.7, k.z, f); }
    if (this.llegue || k.bloqueado) return;
    if (this.info.poderes) {
      const ms = ahora;
      if (!this.poder && !(this.pedi > this.t)) pista.cajas.forEach((c, i) => { if (this.fx.cajaT[i] >= 1 && !this.poder && !(this.pedi > this.t) && (c.x - k.x) ** 2 + (c.z - k.z) ** 2 < RADIO_CAJA ** 2 && Math.abs(c.y + c.alto - k.y) < 2.6) { red.mandar({ t: 'caja', i }); this.pedi = this.t + 0.5; this.romperCaja(i, c); sfx.caja(); } });
      else pista.cajas.forEach((c, i) => { if (this.fx.cajaT[i] >= 1 && (c.x - k.x) ** 2 + (c.z - k.z) ** 2 < RADIO_CAJA ** 2 && Math.abs(c.y + c.alto - k.y) < 2.6) { red.mandar({ t: 'caja', i }); this.romperCaja(i, c); sfx.caja(); } });
      for (const { p } of this.fx.tiros.values()) if (tocaTiro(p, k, this.yo) && this.recibirGolpe(p.tipo === 'barrilete' ? 2 : 1, p.tipo, p.de, p.id)) { this.fx.sacar(p.id); break; }
      for (const m of this.fx.charcos.values()) { const c = m.userData.c; if (tocaCharco(c, k, this.yo, ms) && this.recibirGolpe(3, 'dulce', c.de, c.id)) { this.fx.sacar(c.id); break; } }
    }
    pista.alfajores.forEach((c, i) => { if (this.fx.alfT[i] >= 1 && (c.x - k.x) ** 2 + (c.z - k.z) ** 2 < 2.2 && Math.abs(c.y + c.alto - k.y) < 2.1) { this.fx.alfT[i] = -9; k.alfajores = Math.min(10, k.alfajores + 1); sfx.alfajor(); this.hud.alfajores(k.alfajores); if (k.turbo < 0.25) darTurbo(k, 0.22, 1.1); this.fx.alfajor(c.x, c.y + 0.9 + c.alto, c.z); } });
    // vueltas y llegada
    const vu = Math.floor(k.avance / pista.largo) + 1, tc = ahora - this.larga;
    if (vu > this.vuelta) {
      this.vuelta = vu; const t = tc - this.tVuelta; this.tVuelta = tc; this.vueltas.push(t);
      if (k.avance < this.meta) { const ult = vu === this.info.vueltas; this.hud.nuevaVuelta(vu, t, ult); if (ult) { sfx.ultima(); musica(this.info.pista, { rapido: true }); } else sfx.vuelta(); }
    }
    if (k.avance >= this.meta) { this.llegue = true; k.llego = true; this.tFin = this.t; this.poder = null; this.hud.poder(null); red.mandar({ t: 'llegue', tiempo: Math.round(tc) }); musica(null); const l = this.puesto(); if (l <= 3) sfx.gana(); else sfx.llega(); this.fx.meta(k.x, k.y + 3, k.z); this.guardarMarca(tc); }
    // trabado de verdad: vuelve al medio de la calle
    this.trabado = Math.abs(k.v) < 1 && e.acel > 0 && k.golpe <= 0 ? (this.trabado || 0) + dt : 0; if (this.trabado > 2.5 || k.contramano > 7) { this.trabado = 0; k.contramano = 0; k.caido = 0.35; k.yFondo = k.y; }
  }
  guardarMarca(total) {
    try { const c = `kz-marca-${this.info.pista}-${this.info.cilindrada}`, a = JSON.parse(localStorage.getItem(c)) || {}, mv = Math.min(...this.vueltas, a.vuelta || Infinity); this.marca = { vuelta: mv < (a.vuelta || Infinity) ? mv : null, antes: a.vuelta }; localStorage.setItem(c, JSON.stringify({ vuelta: Math.round(mv), total: this.info.vueltas === 3 ? Math.round(Math.min(total, a.total || Infinity)) : a.total })); } catch { /* sin permiso */ }
  }
  usarPoder(e) {
    const p = this.poder, k = this.mio.k; if (!p || this.t < p.listo || k.golpe > 0 || k.caido > 0 || k.bloqueado || this.llegue) return;
    const atras = e.freno > 0 || e.mira; this.red.mandar({ t: 'usar', atras });
    if (p.id.startsWith('nitro')) { darTurbo(k, DURA.nitro, 1.45); this.empuje = 1.15; this.nitro = DURA.nitro; sfx.turbo(3); this.entrada.vibrar(200, 0.6); } else if (p.id === 'burbuja') { k.burbuja = DURA.burbuja; sfx.burbuja(); } else if (p.id === 'bombo') { k.murga = DURA.bombo; sfx.elegir(); this.fx.papelitos(k.x, k.y + 1, k.z, 40); } else if (p.id === 'bondi') { k.bondi = DURA.bondi; sfx.bocina(); } else if (p.id === 'dulce') sfx.plop(); else if (p.id === 'espuma') sfx.espuma(); else sfx.tira();
    if (--p.n <= 0) this.poder = null; this.hud.poder(this.poder);
  }
  sucesos() {
    const k = this.mio.k;
    for (const ev of k.eventos) {
      if (ev.t === 'salto') { sfx.salto(); this.mio.estira = 0.16; } else if (ev.t === 'nivel') sfx.nivel(ev.nivel); else if (ev.t === 'turbo') { sfx.turbo(ev.nivel); this.empuje = Math.max(this.empuje || 0, 0.5 + ev.nivel * 0.2); this.colorTurbo = COLOR_NIVEL[ev.nivel]; this.entrada.vibrar(140, 0.4); } else if (ev.t === 'pad') { sfx.turbo(2); this.empuje = 1; this.colorTurbo = null; } else if (ev.t === 'truco') { sfx.truco(); this.mio.salto = 0.55; this.fx.estrellas(k.x, k.y + 1, k.z); } else if (ev.t === 'aterriza') { sfx.aterriza(ev.fuerza); this.mio.aplasta = Math.min(0.3, 0.1 + ev.fuerza * 0.25); this.hundeV = -(1.5 + ev.fuerza * 6); this.sacude = Math.max(this.sacude, ev.fuerza * 0.3); this.fx.polvo(k.x, k.y, k.z, COLOR_PISO[k.piso] || '#dfe4ec', 8); } else if (ev.t === 'choque') { sfx.choque(ev.fuerza); this.sacude = Math.max(this.sacude, ev.fuerza * 0.7); this.entrada.vibrar(120, ev.fuerza); const l = Math.sign(k.d); this.fx.choque(k.x - Math.cos(k.rumbo) * l, k.y + 0.5, k.z + Math.sin(k.rumbo) * l, ev.fuerza); } else if (ev.t === 'cae') { sfx.cae(); this.hud.alfajores(k.alfajores); } else if (ev.t === 'vuelve') this.camAng = null; else if (ev.t === 'planea') { sfx.planea(); this.empuje = 1; this.entrada.vibrar(160, 0.5); }
    }
    k.eventos.length = 0;
  }

  // ---------- los demás ----------
  otros(dt) {
    const ahora = this.ahora;
    for (const r of this.karts) {
      if (r === this.mio) continue; const s = r.est; if (!s) continue;
      const edad = Math.max(0, Math.min(0.4, (ahora - s.t) / 1000)); let x = s.x, z = s.z, a = s.ang; const n = 4, h = edad / n;
      for (let i = 0; i < n; i++) { a -= s.giro * h; x += (Math.sin(a) * s.v + Math.cos(a) * s.lat) * h; z += (Math.cos(a) * s.v - Math.sin(a) * s.lat) * h; }
      r.vx = Math.sin(a) * s.v + Math.cos(a) * s.lat; r.vz = Math.cos(a) * s.v - Math.sin(a) * s.lat; r.v = s.v;
      const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 144) { r.x = x; r.z = z; r.ang = a; r.y = s.y; r.ub.cor = 0; r.ub.corte = null; } else { const q = suave(9, dt); r.x += r.vx * dt; r.z += r.vz * dt; r.x += (x - r.x) * q; r.z += (z - r.z) * q; r.ang += angDif(a, r.ang) * suave(12, dt); }
      const antes = r.marcas; r.marcas = s.marcas; r.avance = s.avance;
      const o = this.pista.ubicar(r.x, r.z, s.y, r.ub), p = this.pista.piso(o); r.piso = p; r.pend = o.pend; r.per = o.per; r.rumboPista = Math.atan2(o.tx, o.tz); r.blando = Math.abs(o.d) > o.w || o.c.blando;
      if (s.marcas & M.SUELO && p > -900) r.y += (p - r.y) * suave(22, dt); else r.y += (s.y - r.y) * suave(10, dt);
      r.angVis = lerp(r.angVis || 0, s.angVis, suave(12, dt)); r.dir = s.dir;
      if (s.marcas & M.TURBO && !(antes & M.TURBO)) { const { pan, vol } = this.oido(r); if (vol > 0.3) sfx.pasa(false, pan); }
    }
  }
  puesto() { const i = this.orden.findIndex((r) => r === this.mio); return i < 0 ? 1 : i + 1; }
  ordenar() {
    const antes = this.mio && this.orden.length ? this.puesto() : 0, delante = antes ? new Set(this.orden.slice(0, antes)) : null;
    this.orden = this.karts.slice().sort((a, b) => (this.llegaron.get(a.id)?.lugar || 99) - (this.llegaron.get(b.id)?.lugar || 99) || b.avance - a.avance);
    if (antes && !this.llegue && this.ahora > this.larga + 2500) { const n = this.puesto(); if (n < antes) sfx.pasa(true); else if (n > antes) { sfx.pasa(false); for (const r of this.orden.slice(0, n - 1)) if (!delante.has(r) && r.lejos < 25) r.saluda = 1.3; } } // el que te pasa te saluda
  }

  // ---------- cuadro ----------
  cuadro(dt) {
    if (!this.lista) return; dt = Math.min(dt, 0.1); this.t += dt;
    const { mio, hud } = this, ahora = this.ahora, e = this.entrada.leer(), falta = this.larga ? (this.larga - ahora) / 1000 : 99;
    this.cuentaRegresiva(falta, e);
    if (mio) {
      if (this.entrada.uso()) this.usarPoder(e);
      this.acum += dt; let n = 0; while (this.acum >= PASO && n++ < 8) { this.paso(e, PASO); this.acum -= PASO; } if (n >= 8) this.acum = 0;
      this.sucesos(); const k = mio.k, q = this.acum / PASO, p = this.pre || k;
      const lejos = Math.hypot(k.x - p.x, k.z - p.z) > 5; mio.x = lejos ? k.x : lerp(p.x, k.x, q); mio.y = lejos ? k.y : lerp(p.y, k.y, q); mio.z = lejos ? k.z : lerp(p.z, k.z, q); mio.ang = p.ang + angDif(k.ang, p.ang) * q; mio.angVis = lerp(p.vis ?? 0, k.angVis, q); mio.v = k.v; mio.dir = k.dir; mio.avance = k.avance; mio.marcas = marcasDe(k); mio.pend = k.pend; mio.per = k.per; mio.rumboPista = k.rumbo; mio.blando = !k.enCalle;
      const o = this.pista.ubicar(mio.x, mio.z, mio.y, mio.ub); mio.piso = this.pista.piso(o); if (this.nitro > 0) this.nitro -= dt; if (k.turbo <= 0) this.colorTurbo = null;
      if (this.larga && ahora - this.envio > ENVIO && ahora > this.larga - 300) { this.envio = Math.max(this.envio + ENVIO, ahora - ENVIO); const b = this.buf ||= new DataView(new ArrayBuffer(BYTES + 1)); b.setUint8(0, 2); escribir(b, 1, this.sl, k, ahora); this.red.mandar(b.buffer); }
    }
    this.otros(dt);
    if ((this.tOrden -= dt) <= 0) { this.tOrden = 0.2; this.ordenar(); }
    for (const { p } of [...this.fx.tiros.values()]) { const m = p.objetivo ? this.karts.find((r) => r.id === p.objetivo) : null; let h = dt; for (; h > 0 && !p.fin; h -= 1 / 30) moverTiro(p, Math.min(h, 1 / 30), this.pista, m); if (p.fin) { this.fx.sacar(p.id); if (p.tipo === 'bombucha') this.fx.salpicar(p.x, p.y, p.z); } }
    this.dibujarKarts(dt, 1); this.camara(dt); this.mundo.mover(dt, this.cam); this.vida.mover(dt, ahora, this.cam); this.fx.mover(dt, this.cam, this.render.domElement.height);
    this.ruido(); hud.cuadro(this, dt, falta);
    this.render.render(this.escena, this.cam);
  }
  cuentaRegresiva(falta, e) {
    const n = Math.ceil(falta);
    if (falta <= 3.02 && falta > 0 && n !== this.cuentas) { this.cuentas = n; this.hud.cuenta(String(n)); sfx.cuenta(); this.luces.children.forEach((l, i) => l.material.color.set(i < (4 - n) * 2 - 1 ? '#ff3b3b' : '#1a1d28')); }
    // largada perfecta: apretar el acelerador justo cuando aparece el 2... y no antes
    if (falta > 0 && this.mio) { if (e.acel > 0 && !this.apreto) this.apreto = falta; else if (!e.acel) this.apreto = 0; }
    if (falta <= 0 && this.cuentas > 0) { this.cuentas = 0; if (falta > -1.5) { this.hud.cuenta('¡DALE!'); sfx.larga(); const a = this.apreto; if (this.mio && a && this.entrada.modo !== 'tactil') { const k = this.mio.k; if (a > 1.0 && a < 2.05) { darTurbo(k, a > 1.6 ? 1.1 : 0.7, 1.35); sfx.turbo(3); this.hud.aviso(a > 1.6 ? '¡Largada perfecta!' : '¡Buena largada!', 'bien'); } } else if (this.mio && this.entrada.modo === 'tactil') darTurbo(this.mio.k, 0.5, 1.25); } this.luces.children.forEach((l) => l.material.color.set('#4dff7a')); musica(this.info.pista); }
  }
  dibujarKarts(dt) {
    const cx = this.cam.position.x, cz = this.cam.position.z; let cerca = 0;
    for (const r of this.karts) {
      const { K } = r, m = r.marcas, propio = r === this.mio, k = propio ? r.k : null, golpe = m & (M.TROMPO | M.VUELA), suelo = !!(m & M.SUELO), bondi = !!(m & M.BONDI), caido = !!(m & M.CAIDO) && !(propio && r.k.caido > 0.9);
      const lejos = r.lejos = Math.hypot(r.x - cx, r.z - cz);
      K.raiz.position.set(r.x, r.y, r.z); K.raiz.rotation.y = r.ang + (r.angVis || 0);
      // el trompo gira y termina derecho
      if (golpe) { r.tGolpe = (r.tGolpe || 0) + dt; const T = m & M.VUELA ? 1.6 : 1.15, u = Math.min(1, r.tGolpe / T); r.giroVis = (1 - (1 - u) ** 2) * Math.PI * (m & M.VUELA ? 4 : 6); r.volteo = m & M.VUELA ? Math.sin(Math.min(1, u * 1.25) * Math.PI) * 0.9 : 0; } else { r.tGolpe = 0; r.giroVis = 0; r.volteo = lerp(r.volteo || 0, 0, suave(10, dt)); }
      if (r.salto > 0) { r.salto = Math.max(0, r.salto - dt); r.giroVis = (1 - r.salto / 0.55) * Math.PI * 2; }
      const da = angDif(r.ang + (r.angVis || 0), r.rumboPista ?? r.ang), pd = r.pend || 0, pe = r.per || 0, q = suave(12, dt);
      r.cab = lerp(r.cab, suelo ? -(pd * Math.cos(da) - pe * Math.sin(da)) : 0, q); r.lad = lerp(r.lad || 0, suelo ? -(pe * Math.cos(da) + pd * Math.sin(da)) : 0, q);
      const der = derrapeDe(m), planea = planeaDe(m), rv = Math.min(1, Math.abs(r.v) / 10), hh = Math.min(dt, 0.033);
      // amortiguadores: la carrocería se inclina con un resorte en las curvas, se clava al frenar, se sienta al acelerar y tiembla afuera de la calle
      r.ladeoV = (r.ladeoV || 0) + (((der * 0.15 + (r.dir || 0) * 0.05) * rv - r.ladeo) * 150 - (r.ladeoV || 0) * 14) * hh; r.ladeo = Math.max(-0.3, Math.min(0.3, r.ladeo + r.ladeoV * hh));
      const ac = dt > 0 ? (r.v - (r.vAntes ?? r.v)) / dt : 0; r.vAntes = r.v; r.cabV = (r.cabV || 0) + ((Math.max(-0.09, Math.min(0.09, golpe ? 0 : -ac * 0.0028)) - (r.cabeceo || 0)) * 120 - (r.cabV || 0) * 13) * hh; r.cabeceo = Math.max(-0.16, Math.min(0.16, (r.cabeceo || 0) + r.cabV * hh));
      const bache = suelo ? (r.blando ? 0.045 : 0.007) * rv : 0, tb = this.t * 38 + r.i * 5; r.estira = Math.max(0, (r.estira || 0) - dt * 0.7);
      r.aplasta = Math.max(0, (r.aplasta || 0) - dt * 1.4); const ap = 1 - r.aplasta + r.estira;
      K.cuerpo.rotation.set(r.cab - (m & M.TURBO ? 0.05 : 0) + r.cabeceo + Math.sin(tb) * bache * 0.5 + (r.volteo || 0), r.giroVis, r.lad + r.ladeo + Math.sin(tb * 0.73 + 1) * bache * 0.6, 'YXZ'); const an = 1 + r.aplasta * 0.4 - r.estira * 0.4; K.cuerpo.scale.set(an, ap, an); K.cuerpo.position.y = Math.abs(Math.sin(tb * 0.6)) * bache * 0.8;
      const achica = m & M.CAIDO ? 0.85 : 1; K.raiz.scale.setScalar(achica);
      const dl = this.calidad.detalle; if (lejos < dl) cerca++; K.detalle(propio || (lejos < dl && cerca <= this.calidad.enteros) ? 0 : lejos < dl * 2.6 + 8 ? 1 : 2);
      if (propio || lejos < 90) K.posar(dt, { v: r.v, dir: r.dir || 0, aire: !suelo, golpe: golpe ? 1 : 0, turbo: !!(m & M.TURBO), festejo: !!(m & M.LLEGO) && (this.llegaron.get(r.id)?.lugar || 9) <= 3 || r.salto > 0 || (r.saluda = Math.max(0, (r.saluda || 0) - dt)) > 0, mira: propio && this.e2?.mira ? 1.2 : 0 });
      // el bondi tapa al kart
      if (bondi && !r.bondi) { r.bondi = new THREE.Mesh(this.fx.modelos.bondi, this.modBondi); r.bondi.scale.setScalar(0.1); K.raiz.add(r.bondi); this.fx.papelitos(r.x, r.y + 1, r.z, 20); } else if (!bondi && r.bondi) { r.bondi.removeFromParent(); r.bondi = null; this.fx.papelitos(r.x, r.y + 1, r.z, 20); }
      if (r.bondi) { r.bondi.scale.setScalar(Math.min(0.82, r.bondi.scale.x + dt * 4)); r.bondi.rotation.set(r.cab, 0, r.lad + Math.sin(this.t * 14) * 0.012); }
      // barrilete del planeo: se abre de golpe arriba del piloto y se bambolea
      r.vela = Math.max(0, Math.min(1, (r.vela || 0) + dt * (planea ? 5 : -6)));
      if (r.vela > 0) {
        if (!r.barrilete) { r.barrilete = new THREE.Mesh(this.fx.modelos.barrilete, this.fx.mPod); K.cuerpo.add(r.barrilete); }
        const s = r.vela * (1 + 0.35 * Math.sin(r.vela * Math.PI)); r.barrilete.visible = true; r.barrilete.scale.set(3.1 * s, 3.1 * s, 3.1 * s); r.barrilete.position.set(0, 1.5 + s * 1.5, 0.35); r.barrilete.rotation.set(1.32 + Math.sin(this.t * 5 + r.i) * 0.05, 0, -(r.dir || 0) * 0.3 + Math.sin(this.t * 3.4 + r.i) * 0.07);
      } else if (r.barrilete) r.barrilete.visible = false;
      const t = this.t; if (m & M.MURGA) K.destello(0.35 + 0.35 * Math.sin(t * 9), 0.35 + 0.35 * Math.sin(t * 9 + 2.1), 0.35 + 0.35 * Math.sin(t * 9 + 4.2)); else if (m & M.LENTO) K.destello(0.12, 0.05, 0); else K.destello(0, 0, 0);
      const parpadea = m & M.INMUNE && !(m & M.LLEGO) && Math.sin(t * 32) > 0.45; K.cuerpo.visible = !r.bondi && !parpadea && !caido; if (r.cartel) { r.cartel.visible = lejos < 48 && lejos > 5.5 && !caido; r.cartel.material.opacity = Math.min(1, (48 - lejos) / 12); const e = Math.max(0.45, Math.min(2, lejos / 15)); r.cartel.scale.set(3.1 * e, 0.68 * e, 1); r.cartel.position.y = (r.bondi ? 3.5 : 2.3) + e * 0.25; }
      if (caido) { this.fx.esconder(r.i); continue; }
      K.raiz.updateMatrixWorld(true);
      const nivel = (m & M.NIVEL1 ? 1 : 0) + (m & M.NIVEL2 ? 2 : 0), ru = r.rumboPista ?? 0; // normal del piso aproximada
      this.fx.kart(r.i, { K, x: r.x, y: r.y, z: r.z, yPiso: r.piso ?? r.y, rumbo: r.ang + (r.angVis || 0), v: r.v, suelo, turbo: !!(m & M.TURBO) || bondi, nitro: propio && this.nitro > 0, colorTurbo: propio ? this.colorTurbo : null, nivel, derrape: der, patina: golpe && suelo, burbuja: m & M.BURBUJA, murga: m & M.MURGA, planea, rebufo: propio && k.rebufo > 0 && k.turbo <= 0, blando: r.blando, colorPiso: COLOR_PISO[propio ? k.piso : this.pista.def.afuera] || '#dfe4ec', lejos, propio, grande: bondi,
        nx: Math.sin(ru) * pd - Math.cos(ru) * pe, nz: Math.cos(ru) * pd + Math.sin(ru) * pe }, dt);
    }
  }

  // ---------- cámara ----------
  /** A quién se mira cuando no se maneja. */
  seguido() { const l = this.orden.length ? this.orden : this.karts; return l[((this.sigo % l.length) + l.length) % l.length]; }
  camara(dt, ya = false) {
    const { cam, pista } = this, r = this.mio && !(this.llegue && this.sigo) ? this.mio : this.seguido(), falta = this.larga ? (this.larga - this.ahora) / 1000 : 9, k = this.mio?.k;
    const e = this.entrada.e, turbo = r.marcas & (M.TURBO | M.BONDI), T = this.mio && this.llegue ? this.t - this.tFin : 0;
    if (falta > 3.6) { // paneo de presentación: baja por la recta hasta la largada
      const u = Math.min(1, Math.max(0, 1 - (falta - 3.6) / 3.8)), s = u * u * (3 - 2 * u), a = pista.eje.punto(pista.sLargada + lerp(150, 16, s), lerp(-14, 5, s)); cam.position.set(a.x, a.y + lerp(24, 3.2, s), a.z); const b = pista.eje.punto(pista.sLargada - 12, 0); cam.lookAt(b.x, b.y + 1.5, b.z); cam.fov = lerp(52, 60, s); cam.updateProjectionMatrix(); this.camAng = null; return;
    }
    if (this.camAng === null) { this.camAng = r.ang; this.lado = 0; ya = true; }
    const cae = this.mio === r && k.caido > 0, der = derrapeDe(r.marcas), planea = planeaDe(r.marcas), rap = Math.min(1.5, Math.abs(r.v) / 29), golpeado = r.marcas & (M.TROMPO | M.VUELA), aire = !(r.marcas & M.SUELO);
    // en el derrape la cámara llega tarde al giro: se ve el costado del kart y se siente que la cola se va
    this.camAng += angDif(r.ang + (r.angVis || 0) * (der ? 0.1 : 0.45), this.camAng) * (ya ? 1 : suave(golpeado ? 2 : der ? 5.2 : 7.5, dt));
    let a = this.camAng, dist = 5.5 + rap * 0.35, alto = 2.75 - rap * 0.35, mirar = 7.5;
    if (r.bondi || r.marcas & M.BONDI) { dist = 8.5; alto = 4.1; }
    if (planea) { dist += 1.9; alto += 0.5; mirar = 10; }
    if (e.mira && !this.llegue && this.mio) { a += Math.PI; mirar = 8; }
    if (this.llegue && r === this.mio) { a += Math.PI * Math.min(1, T * 0.7) * 0.85 + T * 0.18; dist = 6.2; alto = 2.1; mirar = 0.5; }
    // empujón: cuando arranca un turbo el kart se despega de la cámara y el campo de visión se abre de golpe
    if (turbo && !this.conTurbo) this.empuje = 1; this.conTurbo = !!turbo; this.empuje = Math.max(0, (this.empuje || 0) - dt * 1.5);
    const emp = this.empuje ** 1.5;
    dist += turbo ? 0.5 : 0; this.dist = ya ? dist : lerp(this.dist, dist, suave(4, dt)); this.altoC = ya ? alto : lerp(this.altoC, alto, suave(5, dt));
    this.yc = ya || this.yc === undefined ? r.y : cae ? this.yc : lerp(this.yc, r.y, suave(aire ? 7 : 14, dt));
    // se corre hacia adentro de la curva para que se vea lo que viene
    this.lado = ya ? 0 : lerp(this.lado || 0, this.llegue || golpeado || e.mira ? 0 : der ? der * 1.5 + (r.dir || 0) * 0.5 : (r.dir || 0) * 0.55 * rap, suave(3.6, dt));
    const sn = Math.sin(a), cs = Math.cos(a), pend = Math.max(-0.35, Math.min(0.35, r.pend || 0)) * Math.cos(angDif(a, r.rumboPista ?? a)), lejos = this.dist + emp * 1.5;
    this.pe = ya ? pend : lerp(this.pe || 0, pend, suave(4, dt));
    v1.set(r.x - sn * lejos - cs * this.lado * 0.25, this.yc + this.altoC - this.pe * lejos * 0.75, r.z - cs * lejos + sn * this.lado * 0.25);
    // que no se meta en el terreno
    const h = this.mundo.altura(v1.x, v1.z) + 0.9; if (v1.y < h && !cae && this.mundo.lejos(v1.x, v1.z) > 0) v1.y = h;
    // resorte de la caída: la cámara se hunde y vuelve
    this.hundeV = (this.hundeV || 0) + (-(this.hunde || 0) * 170 - (this.hundeV || 0) * 17) * Math.min(dt, 0.03); this.hunde = (this.hunde || 0) + this.hundeV * Math.min(dt, 0.03); v1.y = Math.max(v1.y + this.hunde, h - 0.4);
    const propio = this.mio === r && !this.llegue, tiembla = propio && !aire ? (r.blando ? 0.03 : 0) * rap + (turbo ? 0.016 : 0) + Math.max(0, rap - 0.85) * 0.012 : 0;
    this.sacude = Math.max(0, this.sacude - dt * 2.4); const f = this.sacude ** 2 * 0.45 + tiembla;
    if (f > 0) { v1.x += Math.sin(this.t * 61) * f; v1.y += Math.sin(this.t * 73 + 1) * f; v1.z += Math.sin(this.t * 67 + 2) * f; }
    cam.position.copy(v1); v2.set(r.x + sn * mirar - cs * this.lado, this.yc + (this.llegue ? 1.1 : 1.0) + this.pe * mirar * 0.8 + this.hunde * 0.5, r.z + cs * mirar + sn * this.lado); cam.lookAt(v2);
    const fov = this.llegue ? 56 : 62 + rap * 11 + (turbo ? 8 : 0); this.fov = ya ? 66 : lerp(this.fov, fov, suave(fov > this.fov ? 7 : 3, dt)); const fv = this.fov + emp * 9; cam.fov = cam.aspect < 1 ? Math.min(104, fv * 1.25) : Math.min(98, fv); cam.updateProjectionMatrix();
    this.rolC = ya ? 0 : lerp(this.rolC || 0, propio && !golpeado ? -(der * 0.045 + (r.dir || 0) * 0.02 * rap) : 0, suave(5, dt)); cam.rotateZ(this.rolC); cam.updateMatrixWorld();
  }
  ruido() {
    const base = 28, l = [], m = this.mio;
    if (m) l.push({ v: Math.abs(m.v) / base, vol: 1, pan: 0, carga: this.entrada.e.acel > 0, turbo: m.k.turbo > 0 });
    for (const r of this.karts.filter((q) => q !== m && q.est).sort((a, b) => a.lejos - b.lejos).slice(0, 4)) { const { pan, vol } = this.oido(r); l.push({ v: Math.abs(r.v) / base, vol: vol * 0.8, pan, carga: true, turbo: r.marcas & M.TURBO }); }
    if (!this.callado) this.motores.mover(l, m && m.k.derrape && m.k.suelo ? 1 + m.k.nivel : 0, m ? Math.abs(m.v) / base : 0, m?.blando);
  }
  callar(si) { this.callado = si; if (si) this.motores.callar(); }
  soltar() {
    this.muerta = true; this.lista = false; this.motores.soltar(); this.fx?.soltar(); this.vida?.soltar(); this.mundo?.soltar();
    for (const r of this.karts || []) { if (r.cartel) { r.cartel.material.map.dispose(); r.cartel.material.dispose(); } r.K.soltar(); } this.env?.dispose(); this.modBondi?.dispose(); this.luces?.children.forEach((l) => l.material.dispose()); this.hud.cerrar();
  }
}
export { PODERES };
