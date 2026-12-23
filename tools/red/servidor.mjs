// La red contra el servidor de verdad: posiciones juntas en un solo mensaje, empezar una partida sin frenar a las demás
// salas, y volver después de un corte. Uso: node tools/red/servidor.mjs  → tiene que terminar con "todo OK". ~35 s.
import { levantar, cliente, partida, espera } from '../util_servidor.mjs';

let fallas = 0;
const ok = (c, m) => { console.log(c ? '  ok ' : '  MAL', m); if (!c) fallas++; };
const S = await levantar({ SF_JUGADORES_MAPA: '30', SF_MATS: '100' });

console.log('Posiciones');
{
  const cs = await partida(S.PORT, 8, { sep: 3 });
  let n = 0; cs[0].ws.on('message', (d) => { if (String(d).startsWith('{"t":"S"')) n++; });
  cs.forEach((c) => c.limpiar());
  for (let k = 0; k < 30; k++) { for (const c of cs) c.send({ t: 'state', c: 1000 + k * 66, p: [c.pos[0], 60, k * 0.5], r: 0, s: 'ground' }); await espera(66); }
  await espera(100);
  const de = (id) => cs[0].de('state').filter((m) => m.id === id);
  ok(n <= 45 && cs.slice(1).every((c) => de(c.id).length >= 20), `8 jugadores durante 2 s: ${n} mensajes en vez de ${7 * 30}`);
  ok(de(cs[1].id).at(-1).p[2] === 14.5 && de(cs[1].id).at(-1).c === 1000 + 29 * 66, 'llega lo último de cada uno, con su reloj');
  cs.forEach((c) => c.ws.close());
}

console.log('Empezar una partida no frena a las otras');
{
  const [a] = await partida(S.PORT, 2), otra = await cliente(S.PORT);
  otra.send({ t: 'create', name: 'x' }); await espera(200);
  let ult = performance.now(), peor = 0; a.ws.on('pong', () => { const t = performance.now(); peor = Math.max(peor, t - ult); });
  const tic = setInterval(() => { ult = performance.now(); a.ws.ping(); }, 10);
  await espera(100); peor = 0; otra.send({ t: 'start' }); await otra.hasta((m) => m.t === 'matchStart'); await espera(300);
  clearInterval(tic);
  ok(peor < 150, `lo más que tardó en contestar mientras empezaba otra sala: ${peor.toFixed(0)} ms`);
  a.ws.close(); otra.ws.close();
}

console.log('Cortes');
{
  const [a, b, c] = await partida(S.PORT, 3, { sep: 6 });
  a.send({ t: 'state', p: [0, 60, 5], r: 0, s: 'ground' }); await espera(150);
  b.limpiar();
  a.ws.terminate(); // se corta sin avisar
  ok(await b.hasta((m) => m.t === 'ausente' && m.id === a.id && m.si), 'los demás se enteran de que perdió la conexión');
  await espera(500);
  ok(!b.de('death').length && !b.de('left').length, 'y no lo eliminan enseguida');
  b.send({ t: 'build', type: 'pared', i: 1, j: 1, y: 60, dir: 0, mat: 'madera', n: 1 });
  const mal = await cliente(S.PORT); mal.send({ t: 'volver', code: a.code, vuelta: 'cualquiera' });
  ok((await mal.hasta((m) => m.t === 'noVuelve'))?.sala === true, 'con otra clave no se puede volver');
  const v = await cliente(S.PORT); v.send({ t: 'volver', code: a.code, vuelta: a.vuelta });
  const m = await v.hasta((x) => x.t === 'volviste');
  ok(m?.id === a.id && m.yo.vivo && m.yo.p[2] === 5 && m.snap, 'vuelve con el mismo personaje, en su lugar');
  ok((await v.hasta((x) => x.t === 'inv'))?.mats.madera === 100, 'y con lo que tenía');
  v.send({ t: 'state', p: [0, 60, 6], r: 0, s: 'ground' });
  ok(await b.hasta((x) => x.t === 'state' && x.id === a.id && x.p[2] === 6), 'los demás lo ven moverse de nuevo');
  // vuelve antes de que el servidor se entere del corte: la conexión vieja no lo saca
  const w = await cliente(S.PORT); w.send({ t: 'volver', code: a.code, vuelta: a.vuelta });
  await w.hasta((x) => x.t === 'volviste'); await espera(300); b.limpiar();
  w.send({ t: 'state', p: [0, 60, 7], r: 0, s: 'ground' });
  ok(v.cerrado && await b.hasta((x) => x.t === 'state' && x.id === a.id && x.p[2] === 7), 'volver dos veces: queda la última conexión');
  c.ws.close();
  ok(await b.hasta((x) => x.t === 'left' && x.id === c.id, 1500), 'cerrar la pestaña sigue sacando al instante');
  w.ws.terminate(); b.limpiar();
  const muere = await b.hasta((x) => x.t === 'death' && x.id === a.id, 24000);
  ok(muere?.cause === 'salio' && await b.hasta((x) => x.t === 'matchEnd'), 'si no vuelve en 20 s queda eliminado y la partida termina');
  b.ws.close(); mal.ws.close();
}
ok(S.vivo && !S.salida.includes('Error en'), 'sin errores en el servidor');
S.cerrar();
console.log(fallas ? `${fallas} fallas` : 'todo OK');
process.exit(fallas ? 1 : 0);
