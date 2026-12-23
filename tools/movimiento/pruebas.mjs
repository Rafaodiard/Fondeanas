// Pruebas de moverse a pie (public/js/movimiento.js) en Node, con el mapa de verdad y sin navegador.
// Uso: node tools/movimiento/pruebas.mjs  → tiene que terminar con "todo OK".
import { World } from '../../public/js/world.js';
import { GRID, structKey } from '../../public/js/items.js';
import { normalizar } from '../../public/js/construccion.js';
import { MOV, ENERGIA, TREPAR, estadoPie, moverPie, agacharse, danioCaida } from '../../public/js/movimiento.js';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const world = new World(1, 1200);
let base = null;
for (let x = -400; x < 400 && !base; x += 8) for (let z = -400; z < 400 && !base; z += 8) {
  const i = Math.floor(x / GRID), j = Math.floor(z / GRID), hs = [];
  for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) hs.push(world.terrainHeight((i + a) * GRID, (j + b) * GRID));
  if (Math.min(...hs) < 2 || Math.max(...hs) - Math.min(...hs) > 1.2) continue;
  let libre = !world.circles.some((c) => Math.hypot(c.x - x, c.z - z) < 20);
  world.sol.near(x, z, 20, () => { libre = false; });
  if (libre) base = { i, j };
}
const X = base.i * GRID + 2, Z = base.j * GRID + 2, piso = (x, z) => world.groundHeight(x, z);
const limpiar = () => { for (const k of [...world.structs.keys()]) world.removeStruct(k); };
const poner = (type, di, dj, y, dir = 0) => { const s = normalizar({ type, i: base.i + di, j: base.j + dj, y, dir, mat: 'madera', e: 0 }); s.key = structKey(s); world.addStruct(s); return s; };
const nuevo = (x = X, z = Z, extra = {}) => ({ pos: { x, y: piso(x, z), z }, vel: { x: 0, y: 0, z: 0 }, onGround: true, minVy: 0, desliz: null, use: null, aiming: false, ...estadoPie(), ...extra });
const quieto = { x: 0, z: 0, fw: 0, lat: 0, corre: false, tira: false, saltando: false };
const adelante = { ...quieto, z: -1, fw: 1 }; // hacia -Z
const correr = (me, ent, seg, fps = 60, cada = null) => { const evs = []; for (let k = 0; k < Math.round(seg * fps); k++) { evs.push(moverPie(world, me, ent, 1 / fps)); cada?.(me, k / fps); } return evs; };

console.log('Igual a cualquier FPS');
{
  const alto = (fps) => { const me = nuevo(); me.tSalto = MOV.BUFFER; const y = me.pos.y; let m = 0; correr(me, quieto, 1, fps, () => { m = Math.max(m, me.pos.y - y); }); return m; };
  const hs = [24, 60, 144, 240].map(alto);
  ok(Math.max(...hs) - Math.min(...hs) < 0.06, `altura del salto a 24, 60, 144 y 240 FPS: ${hs.map((h) => h.toFixed(2)).join(', ')} m`);
  const lejos = (fps) => { const me = nuevo(); correr(me, adelante, 1.5, fps); return Z - me.pos.z; };
  const ds = [24, 60, 144, 240].map(lejos);
  ok(Math.max(...ds) - Math.min(...ds) < 0.1, `lo que se corre en 1,5 s: ${ds.map((d) => d.toFixed(2)).join(', ')} m`);
}

console.log('Velocidades y energía');
{
  const vel = (ent, extra) => { const me = nuevo(X, Z, extra); correr(me, ent, 0.8); return Math.hypot(me.vel.x, me.vel.z); };
  const cerca = (a, b) => Math.abs(a - b) < 0.1;
  ok(cerca(vel(adelante), 7) && cerca(vel({ ...adelante, corre: true }), 9.5), 'correr a 7 m/s y sprint a 9,5');
  ok(cerca(vel({ ...quieto, x: 1, lat: 1, corre: true }), 6.3) && cerca(vel({ ...quieto, z: 1, fw: -1, corre: true }), 5.6), 'de costado y para atrás más lento, y sin sprint');
  ok(cerca(vel(adelante, { agachado: true }), 3.5) && cerca(vel(adelante, { aiming: true }), 3.5), 'agachado y apuntando a 3,5');
  ok(cerca(vel({ ...adelante, corre: true, tira: true }), 7), 'disparando no hay sprint');
  const me = nuevo(), s = { ...adelante, corre: true };
  let t = 0; while (!me.cansado && t < 20) { me.pos.z = Z; moverPie(world, me, s, 1 / 60); t += 1 / 60; }
  ok(Math.abs(t - ENERGIA.MAX / ENERGIA.GASTA) < 0.6, `la energía dura ${t.toFixed(1)} s de sprint`);
  let v = 0; for (let k = 0; k < 30; k++) { me.pos.z = Z; moverPie(world, me, s, 1 / 60); v = Math.hypot(me.vel.x, me.vel.z); }
  ok(v < 7.4, 'sin energía se corre normal');
  correr(me, quieto, 6); ok(me.energia === 100 && !me.cansado, 'y se recupera sola');
}

console.log('Saltos');
{
  const y0 = piso(X, Z);
  // apretar un poco antes de caer
  const me = nuevo(); me.pos.y = y0 + 0.6; me.onGround = false; me.salto = true; let salto = false;
  for (let k = 0; k < 40; k++) { if (!salto && me.vel.y < 0 && me.pos.y - y0 < 0.3 && !me.tSalto) me.tSalto = MOV.BUFFER; if (moverPie(world, me, quieto, 1 / 60).salto) { salto = true; break; } }
  ok(salto, 'apretado un poco antes de tocar el piso, salta igual');
  limpiar(); const alto = Math.ceil(y0) + 6; poner('piso', 0, 0, alto);
  const borde = (tarda) => { const q = nuevo(X, base.j * GRID + 0.3); q.pos.y = alto; let t = 0, s = false; for (let k = 0; k < 60; k++) { const e = moverPie(world, q, adelante, 1 / 60); if (e.salto) s = true; if (!q.onGround) { t += 1 / 60; if (t >= tarda && t < tarda + 1 / 60) q.tSalto = MOV.BUFFER; } } return s; };
  ok(borde(0.04) && !borde(0.25), 'un poco después de salir del borde todavía salta; mucho después no');
  limpiar();
  // el salto en sprint conserva el envión
  const r = nuevo(); correr(r, { ...adelante, corre: true }, 0.8); r.tSalto = MOV.BUFFER; correr(r, quieto, 0.3); ok(Math.hypot(r.vel.x, r.vel.z) > 7.5 && !r.onGround, 'en el aire no se frena al soltar las teclas');
}

console.log('Agacharse');
{
  limpiar();
  const y = piso(X, base.j * GRID - 2) + 1.55;
  const s = poner('piso', 0, -1, Math.round(y)); world.removeStruct(s.key); s.y = y; s.boxes = undefined; world.addStruct(s); // un techo a 1,55 m (1,31 libre)
  const me = nuevo(X, base.j * GRID + 1, { agachado: true }); correr(me, adelante, 0.75);
  ok(me.pos.z < base.j * GRID - 1 && me.pos.y < y - 1, 'agachado se pasa por debajo de algo bajo');
  ok(!agacharse(world, me, false) && me.agachado, 'y ahí abajo no se puede parar');
  me.tSalto = MOV.BUFFER; moverPie(world, me, quieto, 1 / 60); ok(me.agachado && me.onGround, 'ni saltar');
  correr(me, adelante, 1.4); ok(agacharse(world, me, false), 'afuera sí');
}

console.log('Trepar');
{
  const borde = base.j * GRID;
  const intento = (alto, extra = {}) => {
    limpiar();
    const y = piso(X, borde + 1) + alto, s = { type: 'piso', i: base.i, j: base.j - 1, y, dir: 0, mat: 'madera', e: 0, key: 'borde' }; world.addStruct(s);
    // la cara de adelante, para que choque
    world.addStruct({ type: 'pared', i: base.i, j: base.j, y: y - GRID, dir: 0, mat: 'madera', e: 0, key: 'frente' });
    const me = nuevo(X, borde + 0.8); const evs = []; me.tSalto = MOV.BUFFER;
    let trepo = false, t = 0;
    for (let k = 0; k < 90; k++) { const e = moverPie(world, me, { ...adelante, saltando: true, ...extra }, 1 / 60); if (e.trepa) trepo = true; if (me.trepa) t += 1 / 60; if (k > 60 && me.onGround) break; }
    return { trepo, t, sube: me.pos.y - (y - alto), arriba: Math.abs(me.pos.y - y) < 0.05 && me.pos.z < borde };
  };
  for (const h of [1.3, 2.0, 2.1, 3.2]) { const r = intento(h); ok(r.arriba && r.trepo, `un borde a ${h} m: sube (tardó ${r.t.toFixed(2)} s)`); }
  { const r = intento(3.9); ok(!r.arriba, 'una pared entera no se trepa'); }
  limpiar();
  const ram = poner('rampa', 0, -1, Math.floor(piso(X, borde) * 2) / 2, 0), me = nuevo(X, borde + 1); let trepo = false;
  for (let k = 0; k < 90; k++) { if (k % 20 === 0) me.tSalto = MOV.BUFFER; if (moverPie(world, me, { ...adelante, saltando: true }, 1 / 60).trepa && me.pos.z > ram.j * GRID + 1) trepo = true; }
  ok(!trepo, 'saltar subiendo una rampa no trepa');
  limpiar();
  const q = nuevo(X, borde + 0.7); poner('pared', 0, 0, Math.floor(q.pos.y * 2) / 2 - 2); // asoma 2 m
  q.tSalto = MOV.BUFFER; let paso = false; for (let k = 0; k < 80; k++) { moverPie(world, q, { ...adelante, saltando: true }, 1 / 60); if (q.pos.z < borde - 0.6) paso = true; }
  ok(paso, 'una pared baja se pasa por arriba');
}

console.log('Pegado al piso');
{
  limpiar();
  const y = Math.floor(piso(X, Z) * 2) / 2 + 4; poner('piso', 0, 1, y + GRID); poner('rampa', 0, 0, y, 2); poner('piso', 0, -1, y);
  // de arriba de la rampa (en +Z) para abajo (hacia -Z) en sprint
  const me = nuevo(X, base.j * GRID + 5.5); me.pos.y = y + GRID; let aire = 0;
  correr(me, { ...adelante, corre: true }, 0.7, 60, () => { if (!me.onGround) aire++; });
  ok(aire === 0 && me.pos.y < y + 1.5, `bajar una rampa en sprint sin despegarse (${aire} cuadros en el aire)`);
  limpiar();
}

console.log('Caídas');
ok(danioCaida(12) === 0 && danioCaida(14) === 11 && danioCaida(24) === 100 && danioCaida(60) === 100, 'tres pisos no lastiman, seis matan');
{ let b = true; for (let m = 0; m < 30; m += 0.25) b &&= danioCaida(m + 0.25) >= danioCaida(m); ok(b, 'más alto, más daño'); }

console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
