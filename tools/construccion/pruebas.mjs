// Pruebas de la construcción (public/js/construccion.js y la parte de world.js que la usa), en Node y sin navegador.
// Uso: node tools/construccion/pruebas.mjs  → tiene que terminar con "todo OK".
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../../public/js/world.js';
import { makeStructMesh } from '../../public/js/construccion3d.js';
import { GRID, structKey } from '../../public/js/items.js';
import {
  superficie, cajasPieza, editValida, orientarForma, formaVista, resultadoEdicion, rayoEdicion, tieneApoyo, sinApoyo, normalizar, vidaDe, HP_INICIAL, OBRA, T3, ALTO_TECHO,
  motivoNoEncaja, encaja, nivelGrilla, objetivoPieza, mismaGrilla, bordes,
} from '../../public/js/construccion.js';

let fallas = 0;
function prueba(nombre, fn) {
  try { fn(); console.log('  ok ', nombre); } catch (e) { fallas++; console.log('  MAL', nombre, '\n     ', e.message); }
}

const world = new World(1, 1200);
// un lugar plano en campo abierto, lejos de las estructuras del mapa
let base = null;
for (let x = -400; x < 400 && !base; x += 8) for (let z = -400; z < 400 && !base; z += 8) {
  const i = Math.floor(x / GRID), j = Math.floor(z / GRID);
  const hs = [];
  for (let a = -1; a <= 3; a++) for (let b = -1; b <= 3; b++) hs.push(world.terrainHeight((i + a) * GRID, (j + b) * GRID));
  if (Math.min(...hs) < 2 || Math.max(...hs) - Math.min(...hs) > 0.6) continue;
  let libre = true;
  world.sol.near((i + 1) * GRID, (j + 1) * GRID, GRID * 4, () => { libre = false; });
  if (libre) base = { i, j, y: Math.ceil(Math.max(...hs) * 2) / 2 - 0.5 };
}
assert.ok(base, 'no se encontró un lugar plano y libre');
const pieza = (type, di, dj, ny, dir = 0, e = 0) => {
  const s = normalizar({ type, i: base.i + di, j: base.j + dj, y: base.y + ny * GRID, dir, mat: 'madera', e });
  s.key = structKey(s);
  return s;
};
const poner = (s) => { world.addStruct(s); return s; };
const limpiar = () => { for (const k of [...world.structs.keys()]) world.removeStruct(k); };
const x0 = () => base.i * GRID, z0 = () => base.j * GRID;

prueba('ediciones válidas: no se puede sacar todo (salvo el techo, que es levantar esquinas)', () => {
  assert.ok(editValida('pared', 0) && editValida('pared', 0b000_011_011) && !editValida('pared', 511));
  assert.ok(editValida('piso', 7) && !editValida('piso', 15));
  assert.ok(editValida('rampa', 5) && !editValida('rampa', 7));
  assert.ok(editValida('techo', 15) && !editValida('techo', 16) && !editValida('pared', -1) && !editValida('pared', 1.5));
});

prueba('pared con puerta: se pasa por el hueco y choca en el resto', () => {
  // puerta = columna del medio, filas 0 y 1
  const s = pieza('pared', 0, 0, 0, 0, (1 << 1) | (1 << 4));
  const cajas = cajasPieza(s);
  const bloquea = (x, y) => cajas.some((b) => x > b.minX && x < b.maxX && y >= b.minY && y < b.maxY);
  assert.ok(!bloquea(x0() + GRID / 2, base.y + 0.5), 'la puerta está abierta abajo');
  assert.ok(!bloquea(x0() + GRID / 2, base.y + 2.4), 'la puerta llega a 2,67 m');
  assert.ok(bloquea(x0() + GRID / 2, base.y + 3), 'arriba de la puerta hay pared');
  assert.ok(bloquea(x0() + 0.5, base.y + 1) && bloquea(x0() + GRID - 0.5, base.y + 1), 'los costados siguen');
  assert.ok(cajas.length <= 3, `se juntan las columnas iguales (${cajas.length} cajas)`);
  assert.equal(cajasPieza(pieza('pared', 0, 0, 0)).length, 1, 'pared entera = 1 caja');
});

prueba('piso con un cuarto sacado deja caer por el hueco', () => {
  const s = pieza('piso', 0, 0, 1, 0, 1 << 3); // saca el cuarto +x +z
  assert.equal(superficie(s, x0() + 1, z0() + 1), s.y);
  assert.equal(superficie(s, x0() + 3, z0() + 3), null);
  assert.equal(superficie(s, x0() + 5, z0() + 1), null, 'fuera de la celda');
});

prueba('rampa: sube hacia su dirección y los carriles sacados no se pisan', () => {
  const s = pieza('rampa', 0, 0, 0, 0); // sube hacia -Z
  assert.ok(Math.abs(superficie(s, x0() + 2, z0() + GRID - 0.01) - s.y) < 0.02);
  assert.ok(Math.abs(superficie(s, x0() + 2, z0() + 0.01) - (s.y + GRID)) < 0.02);
  const angosta = pieza('rampa', 0, 0, 0, 1, 0b110); // sube hacia +X, queda solo el carril 0 (z bajo)
  assert.ok(superficie(angosta, x0() + 2, z0() + 0.5) !== null);
  assert.equal(superficie(angosta, x0() + 2, z0() + 3.5), null);
});

prueba('techo: punta arriba, esquinas abajo; con las 4 esquinas levantadas es plano', () => {
  const s = pieza('techo', 0, 0, 0);
  assert.ok(Math.abs(superficie(s, x0() + 2, z0() + 2) - (s.y + ALTO_TECHO)) < 1e-6);
  assert.ok(superficie(s, x0() + 0.01, z0() + 0.01) - s.y < 0.02);
  const plano = pieza('techo', 0, 0, 0, 0, 15);
  for (const [x, z] of [[0.3, 0.3], [3.7, 0.5], [2, 3.9], [1, 2]]) assert.ok(Math.abs(superficie(plano, x0() + x, z0() + z) - (s.y + ALTO_TECHO)) < 1e-6);
  assert.equal(cajasPieza(plano).length, 4, 'techo plano: los 4 bordes frenan de costado');
});

prueba('resultado de editar la rampa: la dirección sale del arrastre y el ancho de lo marcado', () => {
  const s = pieza('rampa', 0, 0, 0, 0);
  // fila de abajo (z alto) hacia arriba (z bajo) por la columna 0 → sube hacia -Z, solo carril 0
  assert.deepEqual(resultadoEdicion(s, (1 << 6) | (1 << 3) | 1, [6, 3, 0]), { e: 0b110, dir: 0 });
  // las 9 de izquierda a derecha → sube hacia +X, ancho completo
  assert.deepEqual(resultadoEdicion(s, 511, [0, 3, 6, 1, 4, 7, 2, 5, 8]), { e: 0, dir: 1 });
  // sin marcas no cambia
  assert.deepEqual(resultadoEdicion({ ...s, e: 2 }, 0, []), { e: 2, dir: 0 });
  assert.equal(resultadoEdicion(pieza('pared', 0, 0, 0), 511, []), null, 'pared sin nada: no vale');
});

prueba('forma elegida antes de poner la pieza: se ve igual mirando para cualquier lado', () => {
  // dónde queda cada baldosa sacada para el que mira hacia d: derecha y adelante, en metros desde el centro
  const F = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let d = 0; d < 4; d++) {
    const [fx, fz] = F[d], der = (x, z) => -fz * x + fx * z, ade = (x, z) => fx * x + fz * z;
    const pared = orientarForma('pared', 0b001001, d); // puerta en la columna de la izquierda
    const c = [0, 1, 2].find((k) => (pared >> k) & 1) - 1, eje = normalizar({ type: 'pared', i: 0, j: 0, dir: d }).dir;
    assert.ok(der(eje === 0 ? c : 0, eje === 0 ? 0 : c) < 0, `puerta a la izquierda mirando a ${d}`);
    assert.equal((pared >> 3) & 7, pared & 7, 'las dos filas de la puerta');
    for (const type of ['piso', 'techo']) {
      const k = Math.log2(orientarForma(type, 1, d)), x = (k % 2) - 0.5, z = Math.floor(k / 2) - 0.5; // adelante a la izquierda
      assert.ok(der(x, z) < 0 && ade(x, z) > 0, `${type}: adelante a la izquierda mirando a ${d}`);
    }
    const l = Math.log2(orientarForma('rampa', 1, d)) - 1; // carril de la izquierda subiendo
    assert.ok(der(d % 2 ? 0 : l, d % 2 ? l : 0) < 0, `rampa: carril izquierdo subiendo a ${d}`);
    for (const type of ['pared', 'piso', 'rampa', 'techo']) for (let e = 0; e <= { pared: 511, piso: 15, rampa: 7, techo: 15 }[type]; e++) assert.equal(formaVista(type, orientarForma(type, e, d), d), e);
  }
});

prueba('rayo de edición: da la baldosa que se mira', () => {
  const s = pieza('pared', 0, 0, 0, 0);
  const o = { x: x0() + T3 * 2.5, y: base.y + T3 * 0.5, z: z0() + 5 };
  const h = rayoEdicion(s, o, { x: 0, y: 0, z: -1 });
  assert.equal(h.k, 2); assert.ok(Math.abs(h.dist - 5) < 1e-6);
  const r = pieza('rampa', 0, 0, 0, 0);
  const hr = rayoEdicion(r, { x: x0() + 0.5, y: base.y + 10, z: z0() + 3.5 }, { x: 0, y: -1, z: 0 });
  assert.equal(hr.k, 2 * 3 + 0);
  assert.ok(Math.abs(base.y + 10 - hr.dist - superficie(r, x0() + 0.5, z0() + 3.5)) < 1e-6, 'pega en la superficie inclinada');
});

prueba('apoyo: en el piso sí, en el aire no, pegado a otra pieza sí', () => {
  limpiar();
  assert.ok(tieneApoyo(world, pieza('pared', 0, 0, 0)), 'pared en el piso');
  assert.ok(!tieneApoyo(world, pieza('piso', 0, 0, 2)), 'piso flotando');
  poner(pieza('pared', 0, 0, 0)); poner(pieza('pared', 0, 0, 1));
  assert.ok(tieneApoyo(world, pieza('piso', 0, 0, 2)), 'piso arriba de dos paredes');
  assert.ok(tieneApoyo(world, pieza('rampa', 0, -1, 1)), 'rampa que toca la pared');
});

prueba('derrumbe: al romper la base se cae lo que no llega al piso', () => {
  limpiar();
  const p0 = poner(pieza('pared', 0, 0, 0)), p1 = poner(pieza('pared', 0, 0, 1)), techo = poner(pieza('piso', 0, 0, 2));
  const lejos = poner(pieza('pared', 3, 3, 0));
  assert.deepEqual(sinApoyo(world), []);
  world.removeStruct(p0.key);
  assert.deepEqual(sinApoyo(world).sort(), [p1.key, techo.key].sort());
  assert.ok(world.structs.has(lejos.key));
});

prueba('subir por rampas seguidas: la de adelante empieza donde termina la anterior y caminando se sube', () => {
  limpiar();
  const r0 = poner(pieza('rampa', 0, 0, 0, 0)), r1 = poner(pieza('rampa', 0, -1, 1, 0));
  const pos = { x: x0() + 2, y: base.y, z: z0() + GRID - 0.3 };
  const vel = { x: 0, y: 0, z: -6 };
  let max = -Infinity;
  for (let k = 0; k < 80; k++) { vel.y -= 25 / 60; world.moveBody(pos, vel, 1 / 60); const g = world.groundHeight(pos.x, pos.z, pos.y); if (pos.y <= g) { pos.y = g; vel.y = 0; } max = Math.max(max, pos.y); }
  assert.ok(max > r1.y + GRID - 0.3, `subió por las dos rampas (llegó a ${(max - base.y).toFixed(2)} m de 8)`);
  assert.ok(r0 && r1);
});

prueba('pared: no se atraviesa caminando; con la puerta editada sí', () => {
  limpiar();
  const s = poner(pieza('pared', 0, 1, 0, 0)); // borde z = z0 + GRID
  const cruzar = () => {
    const pos = { x: x0() + 2, y: base.y, z: z0() + 2 }, vel = { x: 0, y: 0, z: 6 };
    for (let k = 0; k < 90; k++) { world.moveBody(pos, vel, 1 / 60); vel.z = 6; }
    return pos.z;
  };
  assert.ok(cruzar() < z0() + GRID, 'la pared frena');
  world.editStruct(s.key, (1 << 1) | (1 << 4));
  assert.ok(cruzar() < z0() + GRID, 'la puerta arranca cerrada');
  world.puertas.poner(s.key, 1);
  assert.ok(cruzar() > z0() + GRID + 1, 'por la puerta abierta se pasa');
});

prueba('piso de construcción hace de techo: saltando abajo no se lo atraviesa', () => {
  limpiar();
  // un piso a 2,2 m del suelo (más bajo que lo que se salta)
  const suelo = world.terrainHeight(x0() + GRID + 2, z0() + 2);
  const bajo = poner({ ...pieza('piso', 1, 0, 0), y: suelo + 2.2, key: 'piso-bajo' });
  const pos = { x: x0() + GRID + 2, y: suelo, z: z0() + 2 }, vel = { x: 0, y: 9, z: 0 };
  let max = 0;
  for (let k = 0; k < 60; k++) { vel.y -= 25 / 60; world.moveBody(pos, vel, 1 / 60); const g = world.groundHeight(pos.x, pos.z, pos.y); if (pos.y <= g) { pos.y = g; vel.y = 0; } max = Math.max(max, pos.y); }
  assert.ok(max + 1.8 <= bajo.y - 0.2, `la cabeza llegó a ${(max + 1.8 - suelo).toFixed(2)} m y el piso está a 2,2 m`);
});

prueba('la vida crece mientras se levanta y el daño se descuenta', () => {
  const s = { mat: 'piedra', born: 0, dano: 0 };
  assert.equal(vidaDe(s, 0), 300 * HP_INICIAL);
  assert.equal(vidaDe(s, OBRA.piedra * 1000), 300);
  s.dano = 50;
  assert.equal(vidaDe(s, OBRA.piedra * 2000), 250);
});

prueba('lo que se ve coincide con lo que se pisa (rampas, techos y pisos editados, en las 4 direcciones)', () => {
  const ray = new THREE.Raycaster(), abajo = new THREE.Vector3(0, -1, 0);
  const casos = [];
  for (let dir = 0; dir < 4; dir++) {
    for (const e of [0, 1, 4, 3]) casos.push({ type: 'rampa', dir, e });
    for (const e of [0, 1, 3, 6, 15]) casos.push({ type: 'techo', dir, e });
  }
  for (const e of [0, 9, 7]) casos.push({ type: 'piso', dir: 0, e });
  for (const c of casos) {
    const s = { ...c, i: 2, j: 3, y: 10, mat: 'madera' };
    const g = makeStructMesh(s, true);
    g.updateMatrixWorld(true);
    const panel = g.children[0].children[0];
    for (let k = 0; k < 150; k++) {
      // lejos de los bordes de las baldosas (ahí el marco tapa la diferencia)
      const u = (k % 15 + 0.5) / 15 * 4, v = (Math.floor(k / 15) + 0.5) / 10 * 4;
      if ([u, v].some((a) => Math.abs(a - Math.round(a / T3) * T3) < 0.12 || Math.abs(a - 2) < 0.12)) continue;
      const x = 8 + u, z = 12 + v, sup = superficie(s, x, z);
      ray.set(new THREE.Vector3(x, 40, z), abajo);
      const h = ray.intersectObject(panel)[0];
      assert.equal(sup === null, !h, `${c.type} dir ${c.dir} e ${c.e} en (${u.toFixed(1)}, ${v.toFixed(1)}): se ve ${h ? 'algo' : 'nada'} y se pisa ${sup === null ? 'nada' : 'algo'}`);
      if (h) assert.ok(Math.abs(h.point.y - sup) < 0.15, `${c.type} dir ${c.dir} e ${c.e}: se ve a ${h.point.y.toFixed(2)} y se pisa a ${sup.toFixed(2)}`);
    }
  }
});

// ---------- Grilla de encastre: cada pieza va donde termina otra ----------
const motivo = (s) => motivoNoEncaja(world, s);
const conY = (s, y) => { const o = normalizar({ ...s, y }); o.key = structKey(o); return o; };

prueba('encastre: un piso va en el borde de arriba de una pared, nunca en el medio', () => {
  limpiar();
  const w = poner(pieza('pared', 0, 0, 0)); // borde -Z de la celda (0,0)
  assert.equal(motivo(pieza('piso', 0, 0, 1)), null, 'piso arriba de la pared, del lado de adentro');
  assert.equal(motivo(pieza('piso', 0, -1, 1)), null, 'piso arriba de la pared, del lado de afuera');
  for (const dy of [0.5, 1, 2, 3, 3.5]) assert.equal(motivo(conY(pieza('piso', 0, 0, 0), w.y + dy)), 'grilla', `piso a ${dy} m de la base de la pared`);
  assert.equal(motivo(pieza('piso', 3, 3, 1)), 'apoyo', 'piso flotando lejos');
  assert.equal(motivo(pieza('piso', 1, 0, 1)), 'apoyo', 'piso que solo toca la punta de la pared (sin compartir un borde)');
  assert.equal(motivo(pieza('pared', 0, 0, 0)), 'ocupado');
});

prueba('encastre: piso en el borde alto de una rampa y la rampa siguiente sale de ahí', () => {
  limpiar();
  poner(pieza('rampa', 0, 0, 0, 0)); // sube hacia -Z: el borde alto es el lado -Z de la celda
  assert.equal(motivo(pieza('piso', 0, -1, 1)), null, 'piso adelante, a la altura de la punta de la rampa');
  assert.equal(motivo(pieza('piso', 0, 0, 1)), null, 'piso arriba de la rampa (misma celda)');
  assert.equal(motivo(pieza('rampa', 0, -1, 1, 0)), null, 'la rampa siguiente arranca donde termina la anterior');
  assert.equal(motivo(pieza('piso', 1, 0, 1)), 'apoyo', 'piso al costado de la rampa, arriba: no comparte borde');
  assert.equal(motivo(pieza('rampa', 1, 0, 0, 0)), null, 'otra rampa al lado, pegada de costado (y en el piso)');
  assert.ok(enganchadas2(pieza('rampa', 0, 0, 0, 0), pieza('rampa', 1, 0, 0, 0)), 'dos rampas paralelas comparten el costado en diagonal');
  assert.equal(motivo(conY(pieza('piso', 0, -1, 0), base.y + 2)), 'grilla', 'piso a media altura de la rampa');
});

prueba('encastre: el techo (cono) va arriba de un piso o de paredes, y no comparte la celda con una rampa', () => {
  limpiar();
  poner(pieza('pared', 0, 0, 0));
  assert.equal(motivo(pieza('techo', 0, 0, 1)), null, 'techo arriba de la pared');
  poner(pieza('piso', 3, 0, 0)); // un piso en el suelo
  assert.equal(motivo(pieza('techo', 3, 0, 0)), null, 'techo arriba del piso (misma celda)');
  assert.equal(motivo(pieza('techo', 3, 3, 1)), 'apoyo', 'techo flotando');
  poner(pieza('rampa', 5, 0, 0, 1));
  assert.equal(motivo(pieza('techo', 5, 0, 0)), 'ocupado', 'techo y rampa en la misma celda');
  assert.equal(motivo(pieza('piso', 5, 0, 0)), null, 'piso y rampa en la misma celda sí');
  poner(pieza('techo', 3, 0, 0));
  assert.equal(motivo(pieza('rampa', 3, 0, 0, 2)), 'ocupado', 'rampa donde ya hay techo');
});

prueba('encastre: paredes una arriba de otra y de costado, nunca corridas de la grilla', () => {
  limpiar();
  poner(pieza('pared', 0, 0, 0));
  assert.equal(motivo(pieza('pared', 0, 0, 1)), null, 'pared arriba de pared');
  assert.equal(motivo(pieza('pared', 0, 0, 0, 3)), null, 'pared en esquina');
  assert.equal(motivo(pieza('pared', 1, 0, 1)), 'apoyo', 'pared en el aire que solo toca una punta');
  poner(pieza('pared', 0, 0, 1));
  assert.equal(motivo(pieza('pared', 1, 0, 1)), null, 'pared en el aire pegada de costado a otra');
  assert.equal(motivo(conY(pieza('pared', 1, 0, 0), base.y + 1.5)), 'grilla', 'pared corrida 1,5 m de la de al lado');
});

prueba('derrumbe de borde en borde: lo que se sostiene por otra pieza se cae con ella', () => {
  limpiar();
  const a = poner(pieza('pared', 0, 0, 0)), f = poner(pieza('piso', 0, 0, 1)), g = poner(pieza('piso', 1, 0, 1)), h = poner(pieza('piso', 4, 0, 1));
  poner(pieza('pared', 4, 0, 0)); // sostiene el piso h
  const suelta = poner(pieza('pared', 3, 0, 1)); // en el aire: solo toca la punta de otra
  assert.deepEqual(sinApoyo(world), [suelta.key], 'tocar una punta no sostiene');
  world.removeStruct(suelta.key);
  world.removeStruct(a.key);
  assert.deepEqual(sinApoyo(world).sort(), [f.key, g.key].sort(), 'el piso de arriba y el que salía de él se caen; el que está sobre otra pared queda');
  assert.ok(h);
});

prueba('nivel de la grilla: al lado de una construcción lo nuevo se alinea a su grilla', () => {
  limpiar();
  poner(pieza('pared', 0, 0, 0));
  assert.equal(nivelGrilla(world, base.i + 1, base.j, base.y + 0.5), base.y);
  assert.equal(nivelGrilla(world, base.i + 1, base.j, base.y - 0.5), base.y, 'medio metro abajo (en una loma) sigue siendo el mismo nivel');
  assert.equal(nivelGrilla(world, base.i, base.j, base.y + GRID), base.y + GRID, 'parado arriba: el nivel de arriba');
  assert.equal(nivelGrilla(world, base.i + 9, base.j + 9, 7.3), 7, 'lejos de todo: el piso, a medio metro');
});

prueba('vista previa: mirando adelante, arriba y abajo cae siempre en un lugar de la grilla que encaja', () => {
  limpiar();
  const cx = x0() + GRID / 2, cz = z0() + GRID / 2;
  const yo = { pos: { x: cx, y: world.groundHeight(cx, cz), z: cz }, yaw: 0, pitch: 0, mat: 'madera' }; // mira a -Z
  const pared = objetivoPieza(world, yo, 'pared');
  assert.equal(motivo(pared), null, 'la primera pared, en el piso');
  poner(pared);
  const piso = objetivoPieza(world, { ...yo, pitch: 0.7 }, 'piso');
  assert.deepEqual([piso.i, piso.j, piso.y], [pared.i, pared.j, pared.y + GRID], 'mirando arriba, el piso va arriba de la pared');
  assert.equal(motivo(piso), null);
  const techo = objetivoPieza(world, { ...yo, pitch: 0.5 }, 'techo');
  assert.equal(motivo(techo), null, 'techo arriba de la cabeza, sobre la pared');
  const contra = objetivoPieza(world, yo, 'rampa');
  assert.deepEqual([contra.i, contra.j, contra.y, contra.dir], [base.i, base.j, pared.y, 0], 'con la pared adelante, la rampa va contra ella');
  assert.equal(motivo(contra), null);
  world.removeStruct(pared.key);
  const rampa = objetivoPieza(world, yo, 'rampa');
  assert.deepEqual([rampa.i, rampa.j, rampa.y, rampa.dir], [base.i, base.j - 1, pared.y, 0], 'rampa adelante');
  assert.equal(motivo(rampa), null);
  poner(rampa);
  // parado a mitad de la rampa, mirando para donde sube: la siguiente va arriba
  const enRampa = { ...yo, pos: { x: cx, y: pared.y + 2, z: z0() - GRID / 2 } };
  const otra = objetivoPieza(world, enRampa, 'rampa');
  assert.deepEqual([otra.j, otra.y], [base.j - 2, pared.y + GRID], 'rampa siguiente, un nivel arriba');
  assert.equal(motivo(otra), null);
  // en cualquier dirección y mirada, nada queda a media altura de lo construido
  for (let k = 0; k < 4; k++) for (let p = -1.3; p <= 1.2; p += 0.1) for (const t of ['pared', 'piso', 'rampa', 'techo']) {
    for (const pos of [yo.pos, enRampa.pos, { x: cx + 0.7, y: yo.pos.y + 0.4, z: cz - 1 }]) {
      const o = objetivoPieza(world, { ...yo, pos, yaw: -k * Math.PI / 2, pitch: p }, t);
      assert.ok(mismaGrilla(o, pared), `${t} mirando ${k} con ${p.toFixed(1)}: queda a ${(o.y - pared.y).toFixed(2)} m`);
    }
  }
});

// ---------- Pelear construyendo: subir corriendo sin quedar trabado ----------
// Corre hacia -Z desde el medio de la celda (0, 0) poniendo las piezas de `orden` apenas encajan, como con el clic apretado.
function correr(orden, { seg = 2.6, pitch = 0.2, giros = null } = {}) {
  limpiar();
  const cx = x0() + 2, me = { pos: { x: cx, y: 0, z: z0() + 2.5 }, vel: { x: 0, y: 0, z: -6 }, yaw: 0, pitch, mat: 'madera' };
  me.pos.y = world.groundHeight(cx, me.pos.z);
  let quieto = 0, peor = 0, piso = true;
  const y1 = me.pos.y;
  for (let k = 0; k < seg * 60; k++) {
    if (k % 3 === 0) {
      const t = objetivoPieza(world, me, orden[(k / 3) % orden.length]);
      if (!motivoNoEncaja(world, t)) {
        world.addStruct(t);
        const top = superficie(t, me.pos.x, me.pos.z);
        if (top !== null && top > me.pos.y && top < me.pos.y + 4.1) me.pos.y = top;
      }
    }
    const z = me.pos.z;
    me.vel.z = -6; me.vel.y -= 25 / 60;
    world.moveBody(me.pos, me.vel, 1 / 60);
    const g = world.groundHeight(me.pos.x, me.pos.z, me.pos.y);
    piso = me.pos.y - g < 0.3; if (piso) { me.pos.y = g; me.vel.y = 0; }
    quieto = Math.abs(me.pos.z - z) < 0.02 ? quieto + 1 : 0; peor = Math.max(peor, quieto);
  }
  return { sube: me.pos.y - y1, avanza: z0() + 2.5 - me.pos.z, peor };
}
for (const [nombre, orden] of [['rampas', ['rampa']], ['rampa y pared', ['rampa', 'pared']], ['pared y rampa', ['pared', 'rampa']], ['piso, pared y rampa', ['piso', 'pared', 'rampa']]]) {
  prueba(`correr hacia arriba con ${nombre}: nunca se traba`, () => {
    for (const pitch of [-0.1, 0.05, 0.2, 0.4]) {
      const r = correr(orden, { pitch });
      assert.ok(r.peor < 4 && r.sube > 10, `mirando ${pitch}: subió ${r.sube.toFixed(1)} m, avanzó ${r.avanza.toFixed(1)} m y estuvo ${r.peor} cuadros trabado`);
    }
  });
}

prueba('una rampa que termina contra una pared: se pasa por arriba, y el canto de la pared se pisa', () => {
  limpiar();
  poner(pieza('rampa', 0, 0, 0, 0)); const w = poner(pieza('pared', 0, 0, 0, 0));
  const pos = { x: x0() + 2, y: base.y, z: z0() + GRID - 0.3 }, vel = { x: 0, y: 0, z: -6 };
  let max = -Infinity;
  for (let k = 0; k < 90; k++) { vel.z = -6; vel.y -= 25 / 60; world.moveBody(pos, vel, 1 / 60); const g = world.groundHeight(pos.x, pos.z, pos.y); if (pos.y <= g) { pos.y = g; vel.y = 0; } max = Math.max(max, pos.y); }
  assert.ok(pos.z < z0() - 1, 'pasó del otro lado'); assert.ok(max >= w.y + GRID - 0.01, 'por arriba');
  assert.equal(world.groundHeight(x0() + 2, z0(), w.y + GRID + 0.1), w.y + GRID, 'parado en el canto');
  assert.ok(world.groundHeight(x0() + 2, z0(), w.y + 1) < w.y + 1, 'desde abajo no');
});

prueba('piso arriba de una rampa: manda lo que se tiene debajo de los pies', () => {
  limpiar();
  poner(pieza('rampa', 0, 0, 0, 0)); poner(pieza('piso', 0, 0, 1));
  const yo = { pos: { x: x0() + 2, y: base.y + GRID, z: z0() + 2 }, yaw: 0, pitch: 0, mat: 'madera' };
  assert.equal(objetivoPieza(world, yo, 'pared').y, base.y + GRID, 'arriba del piso');
  assert.equal(objetivoPieza(world, { ...yo, pos: { ...yo.pos, y: base.y + 2 } }, 'rampa').y, base.y + GRID, 'en la rampa de abajo, la siguiente sube');
});

prueba('las construcciones por celda van igual que la lista', () => {
  limpiar();
  const l = [pieza('pared', 0, 0, 0), pieza('piso', 0, 0, 1), pieza('rampa', 1, 0, 0), pieza('pared', 1, 1, 0, 1)].map(poner);
  assert.equal([...world.celdas.values()].flat().length, l.length);
  for (const s of l) world.removeStruct(s.key);
  assert.equal(world.celdas.size, 0);
});

function enganchadas2(a, b) { const s = new Set(bordes(a)); return bordes(b).some((k) => s.has(k)); }

limpiar();
console.log(fallas ? `${fallas} pruebas fallaron` : 'todo OK');
process.exit(fallas ? 1 : 0);
