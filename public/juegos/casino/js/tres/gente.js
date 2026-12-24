// Los amigos que andan por el casino: cada uno es un animal con el chaleco de su color y el nombre arriba. No se baja ningún
// modelo: son los mismos bichos que atienden las mesas.
import { animal, ESPECIES, giro } from './bichos.js';
import { letrero } from './texturas.js';
import { soltar } from './obra.js';

const ESPECIE = ['zorro', 'gato', 'conejo', 'rana', 'pinguino', 'carpincho'];
export const especieDe = (j) => ESPECIE[j.id % ESPECIES.length];

export function crearGente(escena) {
  const todos = new Map();
  function crear(j) {
    const b = animal({ especie: especieDe(j), chaleco: j.color, pantalon: '#23262e', gorro: j.id % 3 === 0 ? j.color : null }), cartel = letrero(1.3, 0.24, { px: 72, fondo: 'rgba(12,21,18,.8)', color: j.color }).poner(j.nombre);
    cartel.position.y = 2.02; cartel.renderOrder = 7; b.g.add(cartel); escena.add(b.g); b.g.visible = false;
    const p = { id: j.id, b, cartel, x: 0, y: 0, z: 0, g: 0, l: null, vel: 0, t: Math.random() * 9, nuevo: true, a: null };
    todos.set(j.id, p); return p;
  }
  function sacar(id) { const p = todos.get(id); if (!p) return; p.cartel.material.map.dispose(); p.cartel.material.dispose(); soltar(p.b.g); todos.delete(id); }
  return {
    todos, sacar,
    vaciar() { for (const id of [...todos.keys()]) sacar(id); },
    /** Quiénes siguen en la sala (sin uno mismo). */
    lista(l) { for (const id of [...todos.keys()]) if (!l.some((j) => j.id === id)) sacar(id); for (const j of l) if (!todos.has(j.id)) crear(j); },
    recibir(m) { const p = todos.get(m.id); if (!p) return; if (p.l !== m.l || !p.a || Math.hypot(p.x - m.x, p.z - m.z) > 5) { p.x = m.x; p.y = m.y; p.z = m.z; p.g = m.g; } p.l = m.l; p.a = m; },
    cuadro(dt, lugar, jugadores, ojo) {
      for (const p of todos.values()) {
        const j = jugadores.find((x) => x.id === p.id), { g, cabeza, brazos } = p.b;
        g.visible = !!(p.a && p.l === lugar && j && !j.ausente && Math.hypot(ojo.x - p.x, ojo.z - p.z) > 0.55); // el que está encima mío no me tapa la vista
        if (!g.visible) continue;
        const k = Math.min(1, dt * 9), ax = p.x, az = p.z;
        p.x += (p.a.x - p.x) * k; p.z += (p.a.z - p.z) * k; p.y += (p.a.y - p.y) * k; p.g += giro(p.a.g - p.g) * k;
        const v = Math.hypot(p.x - ax, p.z - az) / Math.max(dt, 0.001); p.vel += (v - p.vel) * Math.min(1, dt * 8); p.t += dt * (0.6 + p.vel * 0.45);
        const anda = Math.min(1, p.vel / 1.4), juega = !!j.donde;
        g.position.set(p.x, p.y + Math.abs(Math.sin(p.t * 6)) * 0.05 * anda, p.z); g.rotation.set(0, p.g + Math.PI, Math.sin(p.t * 6) * 0.035 * anda);
        const s = Math.sin(p.t * 6) * 0.65 * anda, q = Math.min(1, dt * 7);
        brazos.forEach((b, i) => { const a = juega ? -1.05 + Math.sin(p.t * 1.6 + i * 2) * 0.14 : -0.12 + (i ? -s : s); b.rotation.x += (a - b.rotation.x) * q; });
        cabeza.rotation.x += ((juega ? 0.22 : 0) - cabeza.rotation.x) * q; cabeza.rotation.y = Math.sin(p.t * 0.7) * 0.18;
        p.cartel.rotation.y = Math.atan2(ojo.x - p.x, ojo.z - p.z) - g.rotation.y;
        const d = Math.hypot(ojo.x - p.x, ojo.z - p.z); p.cartel.scale.setScalar(Math.max(0.8, Math.min(2.6, d / 5)));
      }
    },
  };
}
