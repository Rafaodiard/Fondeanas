// Pruebas de las animaciones del personaje sin navegador: node tools/animaciones/pruebas.mjs
// Usa los GLB de verdad y rig.js / cuerpoVivo.js tal como los usa el juego.
import { THREE, rig, personaje, lugar, vestir } from './cargar.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : 'FALLA', m); if (!c) fallas++; };
const DT = 1 / 60, G = 180 / Math.PI;
const andar = (c, seg, estado, vel, apunta, x, cada) => {
  for (let i = 0; i < Math.round(seg / DT); i++) { rig.animateRig(c, estado, vel, DT, apunta, typeof x === 'function' ? x(i * DT) : x || {}); cada?.(i * DT); }
};
const suma = (c, capa) => {
  let s = 0;
  for (const a of Object.values(c.userData.acts)) if (a.on[capa]) s += a[capa].getEffectiveWeight();
  // las piernas: los ciclos de pasos no van por el mezclador (rig.js, ponerCiclos)
  return capa === 'p' && c.userData.parteCiclos > 0.999 ? s + 1 : s;
};

console.log('Pesos: las tres capas suman 1 siempre (si no, aparece la pose de reposo)');
{
  const c = personaje('rifle'), u = c.userData;
  let peor = 0, donde = '';
  const mira = (que) => () => { for (const k of 'ptb') { const e = Math.abs(suma(c, k) - 1); if (e > peor) { peor = e; donde = `${que} capa ${k}`; } } };
  const paso = (que, ...a) => andar(c, ...a, mira(que));
  paso('quieto', 0.5, 'ground', 0, false, {});
  paso('corre', 0.5, 'ground', 6, false, {});
  paso('apunta', 0.5, 'ground', 3, true, {});
  rig.rigAction(c, 'reload', 1);
  paso('recarga', 1.5, 'ground', 6, false, {});
  paso('salta', 0.6, 'ground', 6, false, { air: true, vy: 3 });
  paso('cae', 0.6, 'ground', 6, false, {});
  u.heldKind = 'pico'; u.swing = 1;
  paso('pico', 1, 'ground', 6, false, {});
  paso('desliza', 0.6, 'ground', 12, false, { desliz: true });
  paso('caída', 1, 'falling', 20, false, { caida: 0.4 });
  paso('paracaídas', 1.5, 'glider', 9, false, { giro: 0.5 });
  paso('aterriza', 1, 'ground', 0, false, {});
  paso('baila', 1, 'ground', 0, false, { dance: 'Cumbia' });
  for (const x of [{ agachado: true }, { nada: true }, { derribado: true }, { reviviendo: true }, { abreCofre: true }, { usando: 'venda' }, { usando: 'bidon' }, { tirando: true }, { victoria: true }, { pose: 'Posa2' }]) {
    paso(JSON.stringify(x), 0.5, 'ground', 0, false, x);
    paso(`${JSON.stringify(x)} andando`, 0.4, 'ground', 3, false, x);
  }
  paso('trepa', 0.6, 'ground', 0, false, { trepando: 0.5, trepaAlto: 2 });
  for (const que of ['lanzar', 'agarrar']) { rig.rigAction(c, que); paso(que, 0.8, 'ground', 5, false, {}); }
  rig.rigEliminar(c, 0, -1);
  paso('eliminado', 1.5, 'eliminado', 0, false, {});
  rig.rigRevivir(c);
  paso('de nuevo', 0.5, 'ground', 5, false, {});
  ok(peor < 1e-6, `error máximo ${peor.toExponential(1)} ${donde}`);
}

console.log('Pies: cuánto patinan al caminar en cada dirección (velocidad del pie apoyado contra el piso)');
// El piso se mueve al revés del personaje: un pie apoyado tiene que moverse a -velocidad en los ejes del cuerpo. Cuándo
// apoya cada pie lo dice la fase (izquierdo de 0 a 'apoyo', derecho media vuelta después); sin las puntas, donde la suela
// recién se agarra o se suelta. Devuelve cuánto se corre el pie apoyado y lo más bajo que pasa la punta de cualquiera.
function patina(vel, grados, mano, apunta, apoyo, agachado) {
  const c = personaje(mano), x = { vx: vel * Math.sin(grados / G), vz: vel * Math.cos(grados / G), agachado };
  andar(c, 1.2, 'ground', vel, apunta, x);
  let antes = null, n = 0, tot = 0, bajo = 9;
  andar(c, 2, 'ground', vel, apunta, x, () => {
    const p = { L: lugar(c, 'ToeL'), R: lugar(c, 'ToeR'), f: c.userData.phase };
    bajo = Math.min(bajo, p.L.y, p.R.y);
    if (antes) for (const l of 'LR') {
      const f = (p.f + (l === 'R' ? 0.5 : 0)) % 1, g = (antes.f + (l === 'R' ? 0.5 : 0)) % 1;
      if (g < 0.02 || f > apoyo - 0.02 || g > f) continue;
      // ejes del juego: derecha +X, adelante -Z
      tot += Math.hypot((p[l].x - antes[l].x) / DT + x.vx, -(p[l].z - antes[l].z) / DT + x.vz); n++;
    }
    antes = p;
  });
  return { patina: n ? tot / n / vel : NaN, bajo };
}
const LADOS = [0, 45, 90, 135, 180, -135, -90, -45];
for (const [que, vel, mano, ap, apoyo, lim, ag] of [['caminando', 1.6, 'rifle', false, 0.33, 0.12], ['al trote, apuntando', 3.5, 'rifle', true, 0.33, 0.08], ['corriendo', 7, 'rifle', false, 0.186, 0.08],
  ['corriendo con el pico', 7, 'pico', false, 0.186, 0.08], ['a fondo', 9.5, 'pico', false, 0.172, 0.08], ['agachado', 3.5, 'rifle', true, 0.46, 0.08, true]]) {
  // las velocidades del juego: de costado el 90 % y para atrás el 80 % (movimiento.js); a fondo solo se va para adelante
  const r = LADOS.filter((g) => vel < 9 || Math.abs(g) < 90).map((g) => [g, patina(vel * (Math.abs(g) > 90 ? 0.8 : Math.abs(g) === 90 ? 0.9 : 1), g, mano, ap, apoyo, !!ag)]);
  ok(r.every(([, p]) => p.patina < lim), `${que} (${vel} m/s): ${r.map(([g, p]) => `${g}° ${(p.patina * 100).toFixed(0)} %`).join(', ')}`);
  ok(r.every(([, p]) => p.bajo > 0.028), `      la punta no se hunde (reposo 5,6 cm): ${r.map(([, p]) => (p.bajo * 100).toFixed(1)).join(', ')}`);
}

console.log('Parado: los pies quedan clavados al girar la cámara y después acompañan');
{
  const c = personaje('rifle');
  andar(c, 0.6, 'ground', 0, false, {});
  const a = lugar(c, 'FootL');
  let t = 0;
  andar(c, 0.25, 'ground', 0, false, () => { t += DT; c.rotation.y = (t / 0.25) * 30 / G; return {}; });
  const b = lugar(c, 'FootL');
  ok(a.distanceTo(b) < 0.05, `30° de giro: el pie se movió ${(a.distanceTo(b) * 100).toFixed(1)} cm`);
  andar(c, 1.6, 'ground', 0, false, {});
  ok(Math.abs(c.userData.vida.cad) * G < 5, `al rato la cadera queda derecha (${(c.userData.vida.cad * G).toFixed(1)}°)`);
}

console.log('Apuntando, el cañón va a la mira en cualquier dirección de caminata');
{
  const malos = [];
  for (const mano of ['rifle', 'pistola', 'lanzacohetes']) for (const g of [0, 60, 90, 130, 180, -90]) for (const pitch of [-0.6, 0, 0.7]) {
    const c = personaje(mano);
    andar(c, 1, 'ground', 3.5, true, { vx: 3.5 * Math.sin(g / G), vz: 3.5 * Math.cos(g / G), pitch });
    const q = new THREE.Quaternion();
    c.updateMatrixWorld(true);
    c.userData.B.arma.getWorldQuaternion(q);
    const v = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const yaw = Math.atan2(-v.x, -v.z) * G, alto = (Math.asin(v.y) - pitch) * G;
    if (Math.abs(yaw) > 4 || Math.abs(alto) > 5) malos.push(`${mano} ${g}° mira ${pitch}: yaw ${yaw.toFixed(1)} alto ${alto.toFixed(1)}`);
  }
  ok(!malos.length, malos.length ? malos.join(' | ') : 'menos de 5° de error');
}

console.log('Los giros por código no se acumulan');
{
  const c = personaje('rifle');
  const x = { vx: 2, vz: 2, pitch: 0.4 };
  andar(c, 1, 'ground', 0, true, { pitch: 0.4 });
  const a = lugar(c, 'Head');
  andar(c, 20, 'ground', 3, true, x);
  andar(c, 3, 'ground', 0, true, { pitch: 0.4 });
  const b = lugar(c, 'Head');
  ok(a.distanceTo(b) < 0.06, `la cabeza vuelve al mismo lugar (${(a.distanceTo(b) * 100).toFixed(1)} cm)`);
}

console.log('Peso de la carrera: los hombros contra la cadera, la cabeza quieta y las manos en el arma');
{
  const V = () => new THREE.Vector3(), linea = (u, a, b) => { const v = u.B[b].getWorldPosition(V()).sub(u.B[a].getWorldPosition(V())); return Math.atan2(-v.z, v.x) * 57.3; };
  const mano = (u) => u.B.arma.worldToLocal(u.B.manoL.getWorldPosition(V()));
  for (const arma of ['pico', 'rifle', 'pistola']) {
    const c = personaje(arma), u = c.userData, cad = [], hom = [], cab = [];
    andar(c, 1, 'ground', 0, false, {}); c.updateMatrixWorld(true);
    const m0 = mano(u); let suelta = 0;
    andar(c, 2, 'ground', 7, false, { vx: 0, vz: 7 });
    for (let i = 0; i < 38; i++) {
      andar(c, 1 / 60, 'ground', 7, false, { vx: 0, vz: 7 }); c.updateMatrixWorld(true);
      cad.push(linea(u, 'musloL', 'musloR')); hom.push(linea(u, 'brazoL', 'brazoR'));
      const f = V().set(0, 0, 1).applyQuaternion(u.B.head.getWorldQuaternion(new THREE.Quaternion()).multiply(u.cabezaReposo)); cab.push(Math.atan2(f.x, f.z) * 57.3);
      suelta = Math.max(suelta, mano(u).distanceTo(m0));
    }
    const mid = (a) => a.reduce((x, y) => x + y) / a.length, va = (a) => Math.max(...a) - Math.min(...a), mc = mid(cad), mh = mid(hom);
    const r = cad.reduce((x, y, i) => x + (y - mc) * (hom[i] - mh), 0) / Math.hypot(...cad.map((y) => y - mc)) / Math.hypot(...hom.map((y) => y - mh));
    ok(r < -0.8 && va(hom) > 20 && va(cab) < 8, `${arma}: hombros ${va(hom).toFixed(0)}° contra la cadera (relación ${r.toFixed(2)}), la cabeza se mueve ${va(cab).toFixed(0)}°`);
    if (arma !== 'pico') ok(suelta < 0.015, `${arma}: la mano izquierda no se despega (${(suelta * 100).toFixed(1)} cm)`);
  }
}

console.log('Arrancar, frenar, girar en el lugar y caer de alto');
{
  const inclina = (u) => u.pivote.rotation.x * 57.3, gana = (u) => [...u.vivos].reduce((a, n) => (u.acts[n].wp > (u.acts[a]?.wp || 0) ? n : a), '');
  // la velocidad sigue a la pedida como en movimiento.js
  const seguir = (c, seg, quiere, desde, extra = {}, cada = () => {}) => { let v = desde; for (let t = 0; t < seg; t += 1 / 60) { v += (quiere - v) * (1 - Math.exp(-14 / 60)); c.position.z -= v / 60; rig.animateRig(c, 'ground', Math.abs(v), 1 / 60, false, { vx: 0, vz: v, ...extra }); cada(t); } return v; };
  const c = personaje('rifle'), u = c.userData; let min = 0, max = 0, frena = 0;
  seguir(c, 1, 0, 0); seguir(c, 0.4, 7, 0, {}, () => { min = Math.min(min, inclina(u)); });
  ok(min < -8, `al arrancar se tira para adelante (${(-min).toFixed(0)}°)`);
  let v = seguir(c, 1, 7, 7); ok(Math.abs(inclina(u)) < 1.5, 'y corriendo parejo va derecho');
  seguir(c, 0.5, 0, v, {}, () => { max = Math.max(max, inclina(u)); frena = Math.max(frena, u.acts.FrenaDer.wp, u.acts.FrenaIzq.wp); });
  ok(max > 6 && frena > 0.6, `al frenar clava el pie (${frena.toFixed(2)}) y se tira para atrás (${max.toFixed(0)}°)`);
  seguir(c, 1, 0, 0); ok(gana(u) === 'QuietoArma', 'y queda parado');
  // girando sin parar: siempre hay un pie quieto en el piso, y los dos dan pasos
  const pies = () => ['L', 'R'].map((l) => u.B['pie' + l].getWorldPosition(new THREE.Vector3())); let antes = null, peor = 0, pasos = { L: 0, R: 0 }, ant = null;
  for (let i = 0; i < 150; i++) {
    c.rotation.y += 3 / 60; rig.animateRig(c, 'ground', 0, 1 / 60, false, {}); c.updateMatrixWorld(true);
    const p = pies(); if (antes) peor = Math.max(peor, Math.min(p[0].distanceTo(antes[0]), p[1].distanceTo(antes[1]))); antes = p;
    if (u.vida.paso && u.vida.paso !== ant) pasos[u.vida.paso]++; ant = u.vida.paso;
  }
  ok(peor < 0.004 && pasos.L > 2 && pasos.R > 2, `girando siempre queda un pie clavado (se corre ${(peor * 100).toFixed(1)} cm por cuadro; pasos ${pasos.L} y ${pasos.R})`);
  const caer = (vel, vy, apunta) => { const q = personaje('rifle'); andar(q, 0.5, 'ground', vel, apunta, { vx: 0, vz: vel }); andar(q, 0.4, 'ground', vel, apunta, { vx: 0, vz: vel, air: true, vy }); andar(q, 0.2, 'ground', vel, apunta, { vx: 0, vz: vel }); const n = gana(q.userData); andar(q, 1.2, 'ground', vel, apunta, { vx: 0, vz: vel }); return [n, gana(q.userData)]; };
  const r = caer(7, -18), k = caer(0, -18), b = caer(7, -8), a = caer(3.5, -18, true);
  ok(r[0] === 'Rodada' && r[1] === 'Correr', `de alto y corriendo rueda y sigue (${r.join(', ')})`);
  ok(k[0] === 'CaeFuerte' && k[1] === 'QuietoArma', `de alto y parado clava una rodilla (${k.join(', ')})`);
  ok(b[0] === 'Correr' && a[0] !== 'Rodada', `de un salto común o apuntando no rueda (${b[0]}, ${a[0]})`);
  const salto = (fase) => { const q = personaje('rifle'), w = q.userData; andar(q, 1, 'ground', 7, false, { vx: 0, vz: 7 }); w.phase = fase; andar(q, 0.2, 'ground', 7, false, { vx: 0, vz: 7, air: true, vy: 5 }); return gana(w); };
  ok(salto(0.1) === 'Salto' && salto(0.6) === 'SaltoIzq', 'salta con el pie que tiene apoyado');
}

console.log('Armas: retroceso, levantar a la mira, mirar arriba y abajo');
{
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), de = (u, h) => u.B[h].getWorldPosition(V());
  const canon = (u) => Math.asin(V().set(0, 1, 0).applyQuaternion(u.B.arma.getWorldQuaternion(Q())).y) * 57.3, mano = (u) => u.B.arma.worldToLocal(de(u, 'manoL'));
  const cuadro = (c, ap, x = {}, tiro = false) => { if (tiro) c.userData.recoil = 1; rig.animateRig(c, 'ground', 0, 1 / 60, ap, { vx: 0, vz: 0, ...x }); c.updateMatrixWorld(true); };
  for (const [arma, hombroCm] of [['rifle', 0.8], ['pistola', 0.3], ['escopeta', 3], ['francotirador', 3], ['lanzacohetes', 2.5]]) {
    // el testigo respira igual pero no tira
    const c = personaje(arma), u = c.userData, t = personaje(arma), w = t.userData; w.aire = u.aire; for (const n in u.acts) w.acts[n].clock = u.acts[n].clock;
    for (let i = 0; i < 90; i++) { cuadro(c, true); cuadro(t, true); }
    const m0 = mano(u); let atras = 0, vuelve = 0, suelta = 0;
    for (let i = 0; i < 90; i++) { cuadro(c, true, {}, i === 0); cuadro(t, true); const d = (de(u, 'brazoR').z - de(w, 'brazoR').z) * 100; atras = Math.max(atras, d); if (i === 80) vuelve = Math.abs(d); suelta = Math.max(suelta, mano(u).distanceTo(m0)); }
    ok(atras > hombroCm && vuelve < 0.3 && suelta < 0.025, `${arma}: el hombro se va ${atras.toFixed(1)} cm para atrás y vuelve (${vuelve.toFixed(1)} cm; la mano izquierda se corre ${(suelta * 100).toFixed(1)} cm)`);
  }
  const c = personaje('rifle'), u = c.userData; let auto = 0; for (let i = 0; i < 60; i++) cuadro(c, true);
  for (let i = 0; i < 120; i++) { cuadro(c, true, {}, i % 6 === 0); auto = Math.max(auto, Math.abs(canon(u))); }
  ok(auto < 9, `en ráfaga larga el cañón no se escapa (${auto.toFixed(1)}°)`);
  for (let i = 0; i < 90; i++) cuadro(c, true);
  let aire = [9, -9]; for (let i = 0; i < 240; i++) { cuadro(c, true); const p = canon(u); aire = [Math.min(aire[0], p), Math.max(aire[1], p)]; }
  ok(aire[1] - aire[0] > 0.05 && aire[1] - aire[0] < 1.5, `respirando la mira pasea ${(aire[1] - aire[0]).toFixed(2)}°`);
  for (const pitch of [-0.9, 0.9]) { for (let i = 0; i < 60; i++) cuadro(c, true, { pitch }); const p = canon(u); ok(Math.abs(p - pitch * 57.3) < 3 && de(u, 'pieL').y < 0.2, `mirando a ${(pitch * 57.3).toFixed(0)}° el cañón va a ${p.toFixed(0)}°`); }
  for (let i = 0; i < 90; i++) cuadro(c, false);
  const y0 = de(u, 'arma').y; let sube = []; for (let i = 0; i < 40; i++) { cuadro(c, true); sube.push(de(u, 'arma').y); } const y1 = sube.at(-1), llega = sube.findIndex((y) => y > y0 + 0.9 * (y1 - y0)) / 60;
  ok(llega > 0.05 && llega < 0.16, `levanta el arma a la mira en ${llega.toFixed(2)} s`);
}

console.log('Pies en pendientes y escaleras (x.suelo)');
{
  const pisos = { plano: () => 0, subida: (x, z) => -z * 0.47, bajada: (x, z) => z * 0.47, 'de costado': (x) => x * 0.47, escalera: (x, z) => Math.floor(-z / 0.32) * 0.2 };
  for (const [vel, nombre] of [[0, 'parado'], [3.5, 'al trote'], [7, 'corriendo']]) for (const p in pisos) {
    // cuánto se despega o se hunde el pie más bajo respecto de su propio piso, contra lo que hace en lo plano
    const f = pisos[p], mide = (con) => {
      const c = personaje('rifle'), u = c.userData; let peor = 0, n = 0, y = null;
      for (let i = 0; i < 200; i++) {
        c.position.z -= vel / 60; const g = f(c.position.x, c.position.z); y = y === null ? g : y + (g - y) * 0.21; c.position.y = p === 'escalera' ? y : g;
        rig.animateRig(c, 'ground', vel, 1 / 60, false, { vx: 0, vz: vel, suelo: con ? f : null });
        if (i < 60) continue; c.updateMatrixWorld(true);
        // el pie que apoya: el más cerca de su piso
        const a = ['pieL', 'pieR'].map((h) => { const q = u.B[h].getWorldPosition(new THREE.Vector3()); return q.y - f(q.x, q.z) - (vel ? 0.1 : 0.132); }); const m = vel ? Math.min(...a) : Math.max(...a.map(Math.abs)); peor += Math.max(0, vel ? -m : m); n++;
      }
      return peor / n * 100;
    };
    const sin = mide(false), con = mide(true);
    ok(con < (p === 'plano' ? 2.5 : vel === 7 ? 8 : 4) && con <= sin + 0.5, `${nombre}, ${p}: el pie erra por ${con.toFixed(1)} cm (sin acomodar ${sin.toFixed(1)})`);
  }
}

console.log('Golpe y caída');
{
  const c = personaje('rifle');
  andar(c, 0.5, 'ground', 0, false, {});
  const a = lugar(c, 'Head');
  rig.rigGolpeado(c, 0, 1, 1);
  let max = 0;
  andar(c, 0.2, 'ground', 0, false, {}, () => { max = Math.max(max, lugar(c, 'Head').z - a.z); });
  ok(max > 0.03 && max < 0.25, `la cabeza se va ${(max * 100).toFixed(1)} cm hacia donde empuja el golpe`);
  andar(c, 1.5, 'ground', 0, false, {});
  ok(lugar(c, 'Head').distanceTo(a) < 0.05, 'y vuelve');
  // la cadera sube y baja sola al respirar: se compara con el promedio de una vuelta entera de la espera
  const pie = lugar(c, 'FootL');
  let h = 0, n = 0;
  andar(c, c.userData.acts.QuietoArma.dur, 'ground', 0, false, {}, () => { h += lugar(c, 'Hips').y; n++; });
  h /= n;
  andar(c, 0.6, 'ground', 0, false, (t) => ({ air: true, vy: 8.5 - 25 * t * 1.13 }));
  andar(c, 0.6, 'ground', 0, false, {}, () => {});
  let baja = 9, hundido = 9;
  andar(c, 0.6, 'ground', 0, false, (t) => ({ air: true, vy: 8.5 - 25 * t * 1.13 }));
  andar(c, 0.35, 'ground', 0, false, {}, () => { baja = Math.min(baja, lugar(c, 'Hips').y); hundido = Math.min(hundido, lugar(c, 'ToeL').y, lugar(c, 'ToeR').y); });
  ok(h - baja > 0.07, `al caer la cadera baja ${((h - baja) * 100).toFixed(0)} cm`);
  ok(hundido > -0.02, `los pies no se hunden (${(hundido * 100).toFixed(1)} cm)`);
  ok(pie.y > 0, 'pie apoyado');
}

console.log('Eliminado: cae para donde iba el golpe, queda en el último cuadro y se puede volver a usar el personaje');
{
  const c = personaje('rifle'), A = c.userData.acts;
  andar(c, 0.4, 'ground', 0, false, {});
  const cae = (dx, dz) => { rig.rigEliminar(c, dx, dz); andar(c, 0.5, 'eliminado', 0, false, {}); const r = A.Eliminado.wp > A.EliminadoAtras.wp ? 'Eliminado' : 'EliminadoAtras'; andar(c, 2, 'eliminado', 0, false, {}); return r; };
  // mira para -Z: un golpe que va para +Z lo empuja de frente
  const deFrente = cae(0, 1), alto = lugar(c, 'Hips').y;
  rig.rigRevivir(c); andar(c, 1, 'ground', 0, false, {});
  ok(deFrente === 'EliminadoAtras' && cae(0, -1) === 'Eliminado', `el clip depende de dónde vino (${deFrente})`);
  andar(c, 0.5, 'eliminado', 0, false, {});
  ok(alto > 1.2, `el haz lo levantó (cadera a ${alto.toFixed(2)} m)`);
  rig.rigRevivir(c); andar(c, 1, 'ground', 0, false, {});
  ok(A.Eliminado.wp === 0 && A.EliminadoAtras.wp === 0 && A.Quieto.wp + A.QuietoArma.wp > 0.9, 'y después vuelve a estar parado');
}

console.log('Golpe de pico: pega a los 0,12 s y los golpes seguidos alternan');
{
  const c = personaje('pico'), u = c.userData, vistos = [];
  andar(c, 0.5, 'ground', 0, false, {});
  for (let i = 0; i < 4; i++) { u.swing = 1; andar(c, 0.4, 'ground', 0, false, {}); vistos.push(u.acts.GolpeA.wt > u.acts.GolpeB.wt ? 'A' : 'B'); }
  ok(vistos.join('') === 'ABAB' || vistos.join('') === 'BABA', `cuatro golpes: ${vistos.join(' ')}`);
  andar(c, 1.5, 'ground', 0, false, {});
  ok(u.acts.SostenerPico.wt > 0.95, 'y vuelve a sostenerlo');
}

console.log('Capa y cola: se mueven solas');
{
  // avanza de verdad (hacia -Z) y mira dónde queda la punta, en los ejes del cuerpo: atrás y alto
  const con = (sk, dt, tramos) => {
    const c = personaje('pico'); vestir(c, sk);
    const S = c.userData.blandos[0].userData.blando, puntas = [];
    for (const [estado, vel, cae, seg] of tramos) {
      // la tela flamea: se promedia el último medio segundo (un solo instante da cualquier cosa entre 20 y 50 cm)
      let atras = 0, alto = 0, n = 0;
      for (let t = 0; t < seg; t += dt) {
        c.position.z -= vel * dt; c.position.y -= cae * dt; rig.animateRig(c, estado, vel, dt, false, { vz: vel });
        if (t > seg - 0.5) { const p = S.cadenas[0].eslabones.at(-1).p; atras += p.z - c.position.z; alto += p.y - c.position.y; n++; }
      }
      puntas.push({ atras: atras / n, alto: alto / n });
    }
    return { S, puntas, c };
  };
  const { S, puntas: [quieta, corre, frena, cae], c } = con({ mochila: 'capa_real' }, 1 / 60, [['ground', 0, 0, 1.5], ['ground', 9.5, 0, 1.5], ['ground', 0, 0, 2], ['falling', 0, 35, 2]]);
  ok(corre.atras > quieta.atras + 0.15 && corre.alto > quieta.alto + 0.05, `corriendo la capa se va para atrás (${(quieta.atras * 100).toFixed(0)} → ${(corre.atras * 100).toFixed(0)} cm)`);
  ok(Math.abs(frena.atras - quieta.atras) < 0.06, 'y al frenar vuelve a colgar');
  ok(cae.alto > 1.3, `en caída libre el viento la levanta (${cae.alto.toFixed(2)} m)`);
  const lento = con({ mochila: 'capa_real' }, 1 / 15, [['ground', 0, 0, 1.5], ['ground', 9.5, 0, 1.5]]).puntas[1];
  ok(Math.abs(lento.atras - corre.atras) < 0.15, `a 15 cuadros por segundo hace lo mismo (${(lento.atras * 100).toFixed(0)} cm)`);
  c.position.x += 300; rig.animateRig(c, 'ground', 0, DT, false, {});
  ok(S.cadenas[0].eslabones.every((e) => e.p.distanceTo(c.position) < 2.5 && Number.isFinite(e.h.quaternion.w)), 'un salto de lugar no la estira');
  const cola = con({ personaje: 'dragon' }, 1 / 60, [['ground', 0, 0, 2]]);
  ok(cola.S.cadenas[0].eslabones.every((e) => e.p.y > cola.c.position.y + 0.02), 'la cola no se mete en el piso');
  vestir(cola.c, { personaje: 'recluta' });
  ok(!cola.c.userData.blandos.length, 'y al cambiar de traje se va');
}

console.log('Costo');
{
  const mide = (que, mano, f, sk) => {
    const cs = Array.from({ length: 50 }, () => { const c = personaje(mano); if (sk) vestir(c, sk); return c; });
    for (let i = 0; i < 90; i++) cs.forEach(f);
    const t = performance.now();
    for (let i = 0; i < 120; i++) cs.forEach(f);
    console.log(`      50 personajes ${que}: ${((performance.now() - t) / 120).toFixed(2)} ms por cuadro`);
  };
  mide('corriendo con rifle', 'rifle', (c) => rig.animateRig(c, 'ground', 6, DT, false, { vx: 3, vz: 5 }));
  mide('apuntando', 'rifle', (c) => rig.animateRig(c, 'ground', 3, DT, true, { vx: 3, vz: 0, pitch: 0.3 }));
  mide('quietos', 'pico', (c) => rig.animateRig(c, 'ground', 0, DT, false, {}));
  mide('corriendo, todos con capa y cola', 'pico', (c) => { c.position.z -= 7 * DT; rig.animateRig(c, 'ground', 7, DT, false, { vz: 7 }); }, { personaje: 'dragon', mochila: 'capa_real' });
}

{
  console.log('Piezas de las armas nuevas');
  const { ASSETS } = await import('../../public/js/assets.js');
  const con = (w) => {
    const c = personaje(w), m = ASSETS.armas.getObjectByName(w).clone(true);
    c.userData.gun.add(m); c.userData.weapon = rig.weaponRig(m, w);
    rig.animateRig(c, 'ground', 0, DT, false, {});
    return c;
  };
  const pasa = (c, s) => { for (let i = 0; i < s / DT; i++) rig.animateRig(c, 'ground', 0, DT, false, {}); };
  for (const [w, pieza, dist] of [['tactica', 'cartucho', 0.08], ['revolver', 'cargador', 0.1], ['rafaga', 'cargador', 0.15]]) {
    const c = con(w), P = c.userData.weapon.parts;
    const reposo = P[pieza].position.clone();
    rig.rigAction(c, 'reload', 2.1);
    let lejos = 0, enMano = 9;
    for (let i = 0; i < 2 / DT; i++) {
      rig.animateRig(c, 'ground', 0, DT, false, {});
      lejos = Math.max(lejos, P[pieza].position.distanceTo(reposo));
      if (P[pieza].scale.x > 0.9) enMano = Math.min(enMano, lugar(c, 'HandL').distanceTo(P[pieza].getWorldPosition(new THREE.Vector3())));
    }
    ok(lejos > dist && enMano < 0.2, `${w}: la pieza de la recarga se mueve (${lejos.toFixed(2)} m) y pasa por la mano izquierda (${enMano.toFixed(2)} m)`);
    pasa(c, 0.4);
    ok(P[pieza].position.distanceTo(reposo) < 1e-3, `${w}: y al terminar vuelve a su lugar`);
  }
  const c = con('revolver'), P = c.userData.weapon.parts;
  pasa(c, 1); const z0 = P.tambor.rotation.z, x0 = P.martillo.rotation.x;
  rig.rigShot(c, 'revolver'); rig.animateRig(c, 'ground', 0, DT, false, {});
  ok(P.martillo.rotation.x < x0 - 0.4, 'revólver: el martillo cae con el tiro');
  pasa(c, 1); ok(Math.abs(P.tambor.rotation.z - z0 - Math.PI / 3) < 1e-3, 'y el tambor gira una recámara');
}

console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
