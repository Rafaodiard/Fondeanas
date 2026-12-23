// El equipo en la partida: la lista de compañeros con su vida, sus nombres sobre el mundo, el cartel de derribado y
// levantar a uno manteniendo la tecla, y la cuenta de los eliminados que van a volver. Las reglas están en equipos.js; el servidor lleva la vida y cuenta el tiempo.
//   crearEquipo({ me, others, camera, hud, getRoom, getMyId, nameOf, sendMsg, sfx, now })
import * as THREE from 'three';
import { COLORES_EQUIPO, DERRIBADO, VUELTA, alLado, mismoEquipo, modoDe } from './equipos.js';

const nodo = (tag, clase, ...hijos) => { const e = document.createElement(tag); if (clase) e.className = clase; e.append(...hijos); return e; };
const escribir = (e, t) => { if (e.textContent !== t) e.textContent = t; };

export function crearEquipo({ me, others, camera, hud, getRoom, getMyId, nameOf, sendMsg, sfx, now }) {
  const gente = new Map();      // id → { hp, sh, caido, vivo } según el servidor
  const ayudas = new Map();     // derribado → { by, desde, dura }
  const filas = new Map();      // id → nodos de la lista
  const carteles = new Map();   // id → nodos del nombre en el mundo
  const vueltas = new Map();    // eliminado que va a volver → cuándo (hora del servidor)
  let mantiene = null;          // a quién estoy levantando

  const lista = nodo('div'); lista.id = 'equipo';
  const capa = nodo('div'); capa.id = 'equipoMundo';
  const pBarra = nodo('i'), pTitulo = nodo('strong'), pTexto = nodo('span'), panel = nodo('div', 'hidden', pTitulo, nodo('div', 'sangre', pBarra), pTexto);
  panel.id = 'derribado';
  const vSeg = nodo('b'), vBarra = nodo('i'), vTexto = nodo('small'), volver = nodo('div', 'hidden', nodo('div', 'seg', vSeg), nodo('div', '', nodo('strong', '', 'Volvés a la partida'), nodo('span', 'barra', vBarra), vTexto));
  volver.id = 'volver';
  hud.prepend(capa); hud.append(lista, panel, volver);

  const hayEquipos = () => modoDe(getRoom()?.modo).tam > 1;
  const yo = () => getRoom()?.players.find((p) => p.id === getMyId());
  const jugador = (id) => getRoom()?.players.find((p) => p.id === id);
  const esAliado = (id) => mismoEquipo(getRoom()?.modo, yo(), jugador(id));
  /** Los del equipo, yo primero. */
  function miembros() {
    const y = yo();
    if (!hayEquipos() || !y?.eq) return [];
    return [y, ...getRoom().players.filter((p) => p.id !== y.id && p.eq === y.eq)];
  }
  const color = (id) => COLORES_EQUIPO[Math.max(0, miembros().findIndex((p) => p.id === id)) % COLORES_EQUIPO.length];
  const caido = (id) => (id === getMyId() ? !!me.caido : !!others.get(id)?.caido);

  // ---------- Mensajes ----------
  function ponerCaido(id, si) {
    const o = id === getMyId() ? me : others.get(id);
    if (o) o.caido = si;
    if (!si) ayudas.delete(id);
  }
  function mensaje(m) {
    if (m.t === 'equipo') { gente.clear(); for (const [id, hp, sh, c] of m.l) gente.set(id, { hp, sh, caido: !!c, vivo: hp > 0 }); return; }
    if (m.t === 'derribo') { ponerCaido(m.id, true); return; }
    if (m.t === 'levantado') { ponerCaido(m.id, false); if (mantiene === m.id) mantiene = null; return; }
    if (m.t === 'levantando') {
      if (m.by) ayudas.set(m.id, { by: m.by, desde: performance.now(), dura: m.dura });
      else { ayudas.delete(m.id); if (mantiene === m.id) mantiene = null; }
    }
  }
  /** Eliminado: cuándo vuelve (0 o nada = no vuelve) */
  function vuelve(id, en) { if (en) vueltas.set(id, en); else vueltas.delete(id); }
  const faltaVolver = (id) => (vueltas.has(id) ? Math.max(0, Math.ceil((vueltas.get(id) - now()) / 1000)) : null);
  /** Lo eliminaron o empieza otra partida. */
  const sacar = (id) => { ponerCaido(id, false); if (mantiene === id) mantiene = null; };

  // ---------- Levantar ----------
  /** El compañero derribado que se puede levantar desde acá: { id, d } o null. */
  function cercano() {
    if (me.caido || !hayEquipos()) return null;
    let m = null;
    const p = me.pos.toArray();
    for (const q of miembros()) {
      const o = others.get(q.id);
      if (!o?.caido || !o.vis || (ayudas.has(q.id) && ayudas.get(q.id).by !== getMyId()) || !alLado(p, o.mesh.position.toArray())) continue;
      const d = me.pos.distanceTo(o.mesh.position);
      if (!m || d < m.d) m = { id: q.id, d };
    }
    return m;
  }
  function empezar(id) { mantiene = id; sendMsg({ t: 'levantar', id }); sfx.cofreForcejeo(DERRIBADO.levantar); }
  function cortar() { if (!mantiene) return; mantiene = null; sfx.cofreSuelta(); sendMsg({ t: 'levantarNo' }); }
  /** apretada: si se sigue manteniendo la tecla */
  function mantener(apretada) {
    if (!mantiene) return;
    const o = others.get(mantiene);
    if (!apretada || me.state !== 'ground' || me.caido || !o?.caido || !alLado(me.pos.toArray(), o.mesh.position.toArray(), 0.4)) cortar();
  }
  const avance = (id) => { const a = ayudas.get(id); return a ? Math.min(1, (performance.now() - a.desde) / 1000 / a.dura) : 0; };
  /** ¿`id` está levantando a alguien? (para su pose) */
  const ayudando = (id) => { for (const a of ayudas.values()) if (a.by === id) return true; return false; };

  // ---------- Lista ----------
  function fila(p) {
    let f = filas.get(p.id);
    if (f) return f;
    f = { nombre: nodo('b'), vida: nodo('i', 'v'), escudo: nodo('i', 'e'), estado: nodo('em') };
    f.e = nodo('div', 'comp', nodo('u'), nodo('div', '', f.nombre, nodo('span', 'esc', f.escudo), nodo('span', 'vid', f.vida)), f.estado);
    filas.set(p.id, f);
    lista.append(f.e);
    return f;
  }
  function dibujarLista(gentes) {
    for (const [id, f] of filas) if (!gentes.some((p) => p.id === id)) { f.e.remove(); filas.delete(id); }
    lista.classList.toggle('hidden', gentes.length < 2);
    if (gentes.length < 2) return;
    for (const p of gentes) {
      const f = fila(p), soy = p.id === getMyId(), g = soy ? { hp: me.hp, sh: me.shield } : gente.get(p.id) || { hp: 100, sh: 0 };
      const muerto = soy ? me.state === 'dead' : others.get(p.id)?.info?.alive === false || others.get(p.id)?.state === 'dead', en = !muerto && caido(p.id);
      f.e.style.setProperty('--c', color(p.id));
      escribir(f.nombre, p.name);
      f.vida.style.transform = `scaleX(${muerto ? 0 : Math.max(0, Math.min(1, g.hp / 100))})`;
      f.escudo.style.transform = `scaleX(${muerto || en ? 0 : Math.max(0, Math.min(1, g.sh / 100))})`;
      f.e.classList.toggle('caido', en); f.e.classList.toggle('muerto', muerto); f.e.classList.toggle('ayuda', en && ayudas.has(p.id));
      const falta = muerto ? faltaVolver(p.id) : null;
      f.e.classList.toggle('vuelve', falta !== null);
      escribir(f.estado, falta !== null ? `Vuelve en ${falta}` : muerto ? 'Eliminado' : en ? (ayudas.has(p.id) ? 'Lo levantan' : 'Derribado') : '');
    }
  }

  // ---------- Nombres en el mundo ----------
  const _p = new THREE.Vector3();
  function cartel(p) {
    let c = carteles.get(p.id);
    if (c) return c;
    c = { nombre: nodo('b'), lejos: nodo('small'), aro: nodo('i') };
    c.e = nodo('div', 'comp-et', nodo('div', '', c.nombre, c.lejos, c.aro));
    carteles.set(p.id, c);
    capa.append(c.e);
    return c;
  }
  function dibujarMundo(gentes) {
    const w = innerWidth, h = innerHeight;
    for (const [id, c] of carteles) if (!gentes.some((p) => p.id === id)) { c.e.remove(); carteles.delete(id); }
    for (const p of gentes) {
      if (p.id === getMyId()) continue;
      const o = others.get(p.id), c = cartel(p);
      const ver = !!o?.vis && !(me.state === 'dead' && me.spectate === p.id) && me.state !== 'ended';
      c.e.classList.toggle('hidden', !ver);
      if (!ver) continue;
      const q = o.mesh.position, en = !!o.caido;
      _p.set(q.x, q.y + (en ? 1.35 : 2.35), q.z).project(camera);
      let { x, y } = _p;
      const atras = _p.z > 1;
      if (atras) { x = -x; y = -Math.abs(y) - 0.4; }
      // afuera de la pantalla: contra el borde
      const mx = 0.93, my = 0.8, fuera = atras || Math.abs(x) > mx || Math.abs(y) > my;
      if (fuera) { const f = Math.min(mx / Math.max(Math.abs(x), 1e-3), my / Math.max(Math.abs(y), 1e-3)); x *= f; y *= f; }
      c.e.style.transform = `translate(${((x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-y * 0.5 + 0.5) * h).toFixed(1)}px)`;
      c.e.style.setProperty('--c', en ? '#ff5a4a' : color(p.id));
      c.e.classList.toggle('caido', en); c.e.classList.toggle('borde', fuera);
      const d = (me.state === 'dead' || me.state === 'bus' ? camera.position : me.pos).distanceTo(q);
      escribir(c.nombre, p.name);
      escribir(c.lejos, en ? `Derribado · ${Math.round(d)} m` : d > 12 || fuera ? `${Math.round(d)} m` : '');
      c.aro.style.transform = `scaleX(${en ? (ayudas.has(p.id) ? avance(p.id) : (gente.get(p.id)?.hp ?? 100) / 100) : 0})`;
      c.aro.className = en && ayudas.has(p.id) ? 'sube' : '';
    }
  }

  // ---------- Cartel de derribado ----------
  function dibujarPanel() {
    const ver = !!me.caido && me.state !== 'dead' && me.state !== 'ended', a = ayudas.get(getMyId());
    panel.classList.toggle('hidden', !ver);
    hud.classList.toggle('caido', ver);
    if (!ver) return;
    panel.classList.toggle('ayuda', !!a);
    escribir(pTitulo, a ? 'Te están levantando' : 'Derribado');
    pBarra.style.transform = `scaleX(${a ? avance(getMyId()) : Math.max(0, me.hp / DERRIBADO.vida)})`;
    escribir(pTexto, a ? `${nameOf(a.by)} te está ayudando: quedate cerca` : `Arrastrate hacia un compañero para que te levante · ${Math.ceil(me.hp / DERRIBADO.sangra)} s`);
  }

  // ---------- Cartel de vuelta ----------
  function dibujarVolver() {
    const falta = me.state === 'dead' ? faltaVolver(getMyId()) : null;
    volver.classList.toggle('hidden', falta === null);
    if (falta === null) return;
    escribir(vSeg, String(falta));
    vBarra.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - (vueltas.get(getMyId()) - now()) / 1000 / VUELTA.espera)).toFixed(3)})`;
    const eq = miembros().filter((p) => p.id !== getMyId() && others.get(p.id)?.info?.alive !== false);
    escribir(vTexto, `${eq.length === 1 ? `Mientras ${eq[0].name} siga en pie` : 'Mientras tu equipo siga en pie'} · cada eliminación suya la acerca ${VUELTA.baja} s`);
  }

  let tLista = 0;
  function update(dt) {
    const g = miembros();
    if ((tLista -= dt) <= 0) { tLista = 0.1; dibujarLista(g); }
    dibujarMundo(g);
    dibujarPanel();
    dibujarVolver();
  }
  function reiniciar() {
    gente.clear(); ayudas.clear(); vueltas.clear(); mantiene = null; me.caido = false;
    for (const o of others.values()) o.caido = !!o.info?.caido;
    for (const c of carteles.values()) c.e.remove();
    carteles.clear();
    for (const f of filas.values()) f.e.remove();
    filas.clear();
    panel.classList.add('hidden'); volver.classList.add('hidden'); hud.classList.remove('caido');
  }
  return {
    mensaje, sacar, vuelve, faltaVolver, cercano, empezar, cortar, mantener, avance, ayudando, update, reiniciar, miembros, esAliado, color, hayEquipos,
    get levantando() { return mantiene; },
    /** Para el mapa: dónde están los compañeros. */
    enMapa: () => miembros().filter((p) => p.id !== getMyId() && others.get(p.id)?.vis).map((p) => ({ x: others.get(p.id).mesh.position.x, z: others.get(p.id).mesh.position.z, r: others.get(p.id).mesh.rotation.y, color: color(p.id), caido: caido(p.id) })),
  };
}
