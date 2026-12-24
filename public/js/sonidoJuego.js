// Los sonidos que salen de lo que está pasando en la partida, mirándolo cuadro a cuadro: pasos según la superficie
// (propios y ajenos), saltos y caídas, recargas, cambio de arma, curarse, el zumbido de los cofres cerrados, el bus,
// el ambiente de cada zona, la cuenta de salida y el latido con poca vida. Así las reglas del juego no se enteran del sonido.
//
//   const s = crearSonidoJuego({ me, others, camera, sfx, getWorld, getRoom, getBus, nivel });
//   s.update(dt, t, tormenta)   por cuadro, en partida
//   s.reiniciar()               partida nueva, fin o vuelta a la sala
//   s.disparoCerca(from, to)    un tiro ajeno: suena si la bala pasa al lado
import { oyente, distanciaOido, ecoLugar, setEco } from './audio.js';
import { Solidos } from './colision.js';
import { superficie as alturaPieza } from './construccion.js';
import { CONSUMABLES, SLOTS, WEAPONS } from './items.js';

const NIVEL_AGUA = -1.3;
const VOCES = { minima: 12, muybaja: 12, baja: 18, media: 24, alta: 24 };
const OIDO_PASOS = 32, OIDO_COFRE = 14;

/** Sobre qué se está parado: Pasto, Arena, Nieve, Piedra, Madera, Metal o Agua. */
export function superficieEn(world, x, y, z) {
  if (y <= NIVEL_AGUA + 0.05) return 'Agua';
  // construcciones de los jugadores
  for (const st of world.structs.values()) {
    if (st.type === 'pared') continue;
    const top = alturaPieza(st, x, z);
    if (top !== null && Math.abs(top - y) < 0.4) return { madera: 'Madera', piedra: 'Piedra', metal: 'Metal' }[st.mat] || 'Madera';
  }
  // piezas del mapa: la que tiene la tapa a la altura de los pies
  let clase = null;
  world.sol.near(x, z, 0, (s) => {
    if (clase || s.dead) return;
    if (Math.abs(Solidos.top(s, x, z) - y) < 0.3) clase = world.piezas[s.pz]?.clase || 'piedra';
  });
  if (clase) return clase === 'madera' ? 'Madera' : clase === 'metal' ? 'Metal' : 'Piedra';
  if (world.gridVal(world.roadDist, x, z) < 0.5) return 'Piedra';
  const b = world.biome(x, z, y);
  if (b.des > 0.5) return 'Arena';
  if (b.snow > 0.5) return 'Nieve';
  if (b.quarry > 0.45) return 'Piedra';
  if (y < 2.2 && b.sw < 0.3) return 'Arena';
  return 'Pasto';
}

const BICHO = { pajaros: 'pajaro', gaviotas: 'gaviota', grillos: 'grillo', olas: 'ola', soplos: 'soplo', campanitas: 'campanitas' };

export function crearSonidoJuego({ me, others, camera, sfx, getWorld, getRoom, getBus, nivel = () => 'alta' }) {
  const vivo = () => ['falling', 'glider', 'ground', 'auto'].includes(me.state);
  let antes = {}, cortarRecarga = null, tLento = 0, tLatido = 0, tUso = 0, tBicho = 6, cofre = null;
  let cuenta = null, bocina = false, vyAntes = 0, metros = 0;
  const amb = { mar: 0, viento: 0, hojas: 0 };
  let zona = { pajaros: 0, gaviotas: 0, grillos: 0, olas: 0, soplos: 0, campanitas: 0 };

  function reiniciar() {
    cortarRecarga?.(); cortarRecarga = null;
    sfx.callar(); ecoLugar({});
    antes = {}; cofre = null; cuenta = null; bocina = false; vyAntes = 0; metros = 0; tBicho = 6;
    for (const o of others.values()) o.son = null;
  }

  // ---------- Yo ----------
  function propio(dt, world) {
    const hs = Math.hypot(me.vel.x, me.vel.z), suelo = me.state === 'ground' && me.onGround;
    // salto y caída: del cambio entre estar y no estar en el piso
    if (antes.suelo && !suelo && me.state === 'ground' && me.vel.y > 4) sfx.salto();
    if (!antes.suelo && suelo && antes.estado !== undefined && antes.estado !== 'auto' && vyAntes < -5) {
      const agua = me.pos.y <= NIVEL_AGUA + 0.05;
      sfx.aterrizar(Math.min(1.4, -vyAntes / 20), agua);
      if (!agua) sfx.paso(superficieEn(world, me.pos.x, me.pos.y, me.pos.z), { fuerza: 1.2 });
      metros = 0;
    }
    // pasos: con la fase de la animación (el pie izquierdo apoya en 0 y el derecho en 0,5) o por metros si no la hay
    const fase = me.mesh?.userData.phase;
    if (suelo && !me.desliz && hs > 0.8) {
      const f = fase === undefined ? Math.floor((metros += hs * dt) / (0.6 + 0.2 * hs)) : Math.floor(fase * 2);
      if (antes.pie !== undefined && f !== antes.pie) {
        const k = me.agachado ? 0.35 : hs > 7.5 ? 1 : 0.6;
        sfx.paso(superficieEn(world, me.pos.x, me.pos.y, me.pos.z), { fuerza: k });
      }
      antes.pie = f;
    } else antes.pie = undefined;
    vyAntes = me.vel.y;
    sfx.vela(me.state === 'glider' ? 0.8 : 0);

    // recarga por etapas: arranca cuando aparece el tiempo restante y se corta si se cancela
    const rec = me.reloading > 0;
    if (rec && !antes.rec) { const it = me.slots[me.reloadSlot]; if (it?.w) cortarRecarga = sfx.reload(it.w, me.reloading); }
    else if (!rec && antes.rec && antes.falta > 0.3) { cortarRecarga?.(); cortarRecarga = null; }
    antes.rec = rec; antes.falta = me.reloading;

    // cambio de lo que hay en la mano
    const it = me.sel >= 0 && me.sel < SLOTS ? me.slots[me.sel] : null;
    const mano = me.build ? 'construir' : !it ? 'pico' : it.kind === 'weapon' ? it.w : 'objeto';
    if (antes.mano !== undefined && (mano !== antes.mano || me.sel !== antes.sel) && !me.build) sfx.sacar(mano === 'pico' || mano === 'objeto' ? mano : 'arma');
    antes.mano = mano; antes.sel = me.sel;
    if (me.aiming && !antes.apunta && it?.kind === 'weapon') sfx.mira();
    antes.apunta = me.aiming;

    // curarse: se repite mientras dura
    if (me.use) {
      tUso -= dt;
      if (tUso <= 0) { const cual = CONSUMABLES[me.use.c]?.shield ? 'escudo' : 'vida'; sfx.usando(cual); tUso = cual === 'escudo' ? 0.62 : 0.8; }
    } else tUso = 0;

    if (me.hp > 0 && me.hp <= 25) { tLatido -= dt; if (tLatido <= 0) { sfx.latido(); tLatido = 0.65 + me.hp * 0.018; } } else tLatido = 0;
    antes.suelo = suelo; antes.estado = me.state;
  }

  // ---------- Los demás ----------
  const tapado = (world, p) => {
    const o = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
    const dx = p.x - o.x, dy = p.y + 1 - o.y, dz = p.z - o.z, l = Math.hypot(dx, dy, dz) || 1;
    const d = { x: dx / l, y: dy / l, z: dz / l };
    return world.sol.ray(o, d, l) < l - 0.6 || !!world.puertas.rayo(o, d, 0, l - 0.6, true);
  };
  function ajenos(dt, world) {
    for (const [id, o] of others) {
      if (!o.vis) { o.son = null; continue; }
      const p = o.mesh.position, d = distanciaOido(p);
      const s = o.son || (o.son = { x: p.x, y: p.y, z: p.z, m: 0, vy: 0, estado: o.state, rl: 0 });
      const hs = Math.hypot(p.x - s.x, p.z - s.z) / Math.max(dt, 1e-3), vy = (p.y - s.y) / Math.max(dt, 1e-3);
      s.x = p.x; s.y = p.y; s.z = p.z;
      if (d < 60 && o.state !== s.estado) {
        if (o.state === 'glider') sfx.glider(p);
        if (o.state === 'ground' && (s.estado === 'glider' || s.estado === 'falling')) sfx.aterrizar(0.9, p.y <= NIVEL_AGUA + 0.1, p);
      }
      s.estado = o.state;
      // recarga ajena de cerca
      if (o.rl > 0 && !(s.rl > 0) && d < 22 && WEAPONS[o.mesh.userData.heldKind]) sfx.reload(o.mesh.userData.heldKind, o.rl, { pos: p, quien: id });
      s.rl = o.rl || 0;
      if (d > OIDO_PASOS || o.state !== 'ground') { s.vy = 0; continue; }
      s.vy += (vy - s.vy) * Math.min(1, dt * 12);
      const aire = Math.abs(s.vy) > 1.8;
      if (s.aire && !aire && s.cae < -6) sfx.aterrizar(0.5, false, p);
      if (aire) s.cae = Math.min(s.aire ? s.cae : 0, s.vy);
      s.aire = aire;
      if (aire || o.x?.desliz || hs < 1.2 || hs > 25) continue;
      s.m += hs * dt;
      if (s.m > 0.6 + 0.2 * Math.min(hs, 10)) {
        s.m = 0;
        const corre = hs > 7;
        if (corre || d < 14) sfx.paso(superficieEn(world, p.x, p.y, p.z), { pos: p, fuerza: corre ? 1 : 0.5, sordo: tapado(world, p) });
      }
    }
  }

  // ---------- Bus: motor, bocina de salida y cuenta 3, 2, 1 ----------
  function elBus(t) {
    const room = getRoom(), bus = getBus();
    const hay = !!(bus?.visible && room?.bus);
    if (me.state === 'bus') sfx.motorBus(hay ? 1 : 0, null, t < room.bus.start ? 0.85 : 1);
    else sfx.motorBus(hay ? 1 : 0, bus?.position);
    if (!hay || me.state !== 'bus') return;
    const falta = Math.ceil((room.bus.start - t) / 1000);
    if (falta !== cuenta) {
      if (cuenta !== null && falta <= 3 && falta > 0) sfx.cuenta();
      if (cuenta !== null && cuenta > 0 && falta <= 0) { sfx.cuenta(true); if (!bocina) { bocina = true; sfx.bocinaBus(); } }
      cuenta = falta;
    }
  }

  // ---------- Eco: ¿bajo techo, entre edificios o a campo abierto? ----------
  const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => ({ x, y: 0, z })), ARRIBA = { x: 0, y: 1, z: 0 };
  function dondeSuena(world, p) {
    if (me.state === 'bus' || me.state === 'falling' || me.state === 'glider') { ecoLugar({}); return; }
    const o = { x: p.x, y: p.y + 1.6, z: p.z };
    const paredes = LADOS.reduce((n, d) => n + (world.sol.ray(o, d, 11) < 11 ? 1 : 0), 0);
    if (world.sol.ray(o, ARRIBA, 9) < 9 && paredes >= 2) ecoLugar({ cuarto: paredes / 4 });
    else if (world.inTown(p.x, p.z)) ecoLugar({ calle: 0.6 + paredes * 0.1 });
    else ecoLugar({ calle: paredes * 0.12, campo: 0.8 });
  }

  // ---------- Cofres y ambiente (4 veces por segundo) ----------
  function lento(world) {
    cofre = null;
    const p = me.state === 'dead' ? camera.position : me.pos;
    if (vivo() || me.state === 'dead') {
      let md = OIDO_COFRE;
      world.chestSpots.forEach((c, i) => {
        if (Math.abs(c.x - p.x) > md || Math.abs(c.z - p.z) > md || world.chestMeshes[i]?.userData.open) return;
        const d = Math.hypot(c.x - p.x, (c.y - p.y) * 1.5, c.z - p.z);
        if (d < md) { md = d; cofre = c; }
      });
    }
    setEco(!['minima', 'muybaja'].includes(nivel()));
    dondeSuena(world, p);
    // qué se oye según la altura, la costa y el tipo de terreno
    const h = world.terrainHeight(p.x, p.z), alto = Math.max(0, p.y - Math.max(h, 0));
    const b = world.biome(p.x, p.z, h);
    const costa = Math.max(0, 1 - Math.abs(h - 0.3) / 4) * Math.max(0, 1 - alto / 40);
    const quieto = me.state === 'bus' ? 0.25 : 1;
    amb.mar = costa * 0.9 * quieto;
    amb.viento = Math.min(1, 0.16 + b.snow * 0.5 + b.des * 0.3 + Math.max(0, h - 25) / 60 + alto / 120) * quieto;
    const verde = Math.max(0, 1 - b.des - b.snow - b.quarry) * (h > 2 ? 1 : 0) * Math.max(0, 1 - alto / 30);
    amb.hojas = verde * 0.5 * quieto;
    zona = { pajaros: verde * (1 - Math.min(1, b.sw)), gaviotas: costa * 0.6, grillos: Math.min(1, b.sw) + b.des * 0.4,
      olas: costa * 1.4, soplos: Math.max(0, amb.viento - 0.3) * 1.5, campanitas: world.inTown(p.x, p.z) && alto < 12 ? 0.35 : 0 };
  }
  function bichos(dt, k) {
    tBicho -= dt;
    if (tBicho > 0) return;
    tBicho = 2.5 + Math.random() * 6;
    const total = Object.values(zona).reduce((s, v) => s + v, 0);
    if (k > 0.2 || total < 0.25 || me.state === 'bus') return;
    let r = Math.random() * total;
    const cual = BICHO[Object.keys(zona).find((q) => (r -= zona[q]) < 0)] || 'pajaro';
    const a = Math.random() * Math.PI * 2, d = 14 + Math.random() * 30;
    sfx.bicho(cual, { x: camera.position.x + Math.cos(a) * d, y: camera.position.y + ({ grillo: -2, ola: -3, campanitas: 2 }[cual] ?? 9), z: camera.position.z + Math.sin(a) * d });
  }

  const s = {
    reiniciar,
    update(dt, t, tormenta) {
      const world = getWorld();
      if (!world) return;
      oyente({ camara: camera, donde: vivo() ? me.pos : null, max: VOCES[nivel()] || 24 });
      if (vivo()) propio(dt, world);
      else if (antes.estado !== undefined) {
        // recién eliminado o terminó la partida: nada continuo queda sonando
        cortarRecarga?.(); cortarRecarga = null; antes = {};
        sfx.viento(0); sfx.deslizar(0); sfx.vela(0); sfx.cofreSuelta();
      }
      if (me.state === 'auto') { sfx.viento(0); sfx.deslizar(0); }
      ajenos(dt, world);
      elBus(t);
      tLento -= dt;
      if (tLento <= 0) { tLento = 0.25; lento(world); }
      sfx.zumbidoCofre(cofre);
      // adentro de la tormenta el ambiente de siempre se tapa
      const k = tormenta ? Math.max(0, Math.min(1, (Math.hypot(camera.position.x - tormenta.x, camera.position.z - tormenta.z) - tormenta.r) / 20)) : 0;
      sfx.ambiente({ mar: amb.mar * (1 - k), viento: amb.viento * (1 - k), hojas: amb.hojas * (1 - k) });
      bichos(dt, k);
    },
    // distancia de la cámara al camino de la bala
    disparoCerca(from, to) {
      if (!vivo()) return;
      const c = camera.position, dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, l2 = dx * dx + dy * dy + dz * dz || 1;
      const k = ((c.x - from.x) * dx + (c.y - from.y) * dy + (c.z - from.z) * dz) / l2;
      if (k < 0.02 || k > 1) return;
      const p = { x: from.x + dx * k, y: from.y + dy * k, z: from.z + dz * k };
      if (Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < 4 && Math.sqrt(l2) * k > 8) sfx.balaCerca(p);
    },
  };
  return s;
}
