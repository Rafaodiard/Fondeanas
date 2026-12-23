// Pruebas de public/js/interpolar.js en Node: un rival corriendo visto por una conexión pareja y por una que salta.
// Uso: node tools/red/interpolar.mjs  → tiene que terminar con "todo OK".
import { crearPista, RED } from '../../public/js/interpolar.js';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;

// el rival corre a 9,5 m/s por una curva; reloj propio corrido 5 s del suyo
const lugar = (t) => [Math.sin(t / 1500) * 14.25, 2 + t * 0.001, Math.cos(t / 1500) * 14.25];
function simular({ base = 40, salto = 0, pierde = 0, fps = 60, seg = 20 }) {
  const P = crearPista(), llegadas = [];
  let ult = 0;
  for (let c = 0; c < seg * 1000; c += 1000 / 15) {
    let en = c + base + azar() * salto + (azar() < pierde ? 180 : 0);
    en = ult = Math.max(ult, en); // TCP: llegan en orden
    llegadas.push([en + 5000, c, { p: lugar(c), r: c / 1500, i: 0 }]);
  }
  const o = {}, vels = []; let prev = null, i = 0, atras = 0, n = 0;
  for (let t = 5000; t < 5000 + seg * 1000; t += 1000 / fps) {
    while (i < llegadas.length && llegadas[i][0] <= t) { P.agregar(llegadas[i][1], llegadas[i][0], llegadas[i][2]); i++; }
    if (!P.ver(t, o)) continue;
    if (prev && t > 8000) { vels.push(Math.hypot(o.x - prev.x, o.z - prev.z) * fps); atras += (t - 5000) - (o.y - 2) * 1000; n++; }
    prev = { ...o };
  }
  const med = vels.reduce((a, b) => a + b) / vels.length;
  return { med, desvio: Math.sqrt(vels.reduce((a, b) => a + (b - med) ** 2, 0) / vels.length), quieto: vels.filter((v) => v < 3).length, max: Math.max(...vels), atras: atras / n };
}
const f = (r) => `velocidad ${r.med.toFixed(1)} ± ${r.desvio.toFixed(2)}, tirón más grande ${r.max.toFixed(1)}, ${r.quieto} cuadros frenado, ${r.atras.toFixed(0)} ms atrás`;
let r = simular({});
ok(r.desvio < 0.3 && r.quieto === 0 && r.atras < 160, `conexión pareja: ${f(r)}`);
r = simular({ salto: 60 });
ok(r.desvio < 0.8 && r.quieto === 0 && r.atras < 260, `llegan con 60 ms de diferencia: ${f(r)}`);
r = simular({ salto: 40, pierde: 0.03 });
ok(r.desvio < 1.5 && r.quieto < 12 && r.max < 20, `y además se pierde uno de cada 30: ${f(r)}`);
r = simular({ fps: 144, salto: 30 });
ok(r.desvio < 0.8, `a 144 FPS: ${f(r)}`);
{
  const P = crearPista(), o = {};
  const mete = (c, x, extra) => P.agregar(c, c + 50, { p: [x, 0, 0], r: 0, ...extra });
  for (let k = 0; k <= 10; k++) mete(k * 66, k * 0.6);
  for (let t = 700; t < 1200; t += 16) P.ver(t, o);
  ok(o.x > 6 && o.x < 6 + 9.5 * (RED.ADIVINA / 1000) + 0.1, `si deja de llegar sigue de largo un momento y frena (${o.x.toFixed(2)} m)`);
  mete(1300, 300); for (let t = 1351; t < 1500; t += 16) P.ver(t, o);
  ok(o.x === 300, 'un salto grande aparece en el lugar, no lo recorre');
  mete(5, 1); P.ver(1600, o); ok(true && o.x === 300, 'un estado viejo se ignora');
  P.reiniciar(); ok(P.ver(2000, o) === null, 'reiniciar la deja vacía');
  P.agregar(0, 0, { p: [0, 0, 0], r: 3.1 }); P.agregar(100, 100, { p: [0, 0, 0], r: -3.1 });
  P.ver(100, o); let peor = 0; for (let t = 101; t < 400; t += 5) { P.ver(t, o); peor = Math.max(peor, Math.abs(Math.atan2(Math.sin(o.r - Math.PI), Math.cos(o.r - Math.PI)))); }
  ok(peor < 0.1, 'el giro va por el lado corto');
}
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
