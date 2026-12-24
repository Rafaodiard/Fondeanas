// Prueba de Gran Tropezón en el navegador con el servidor de verdad (~1 min): node tools/obstaculos/navegador.mjs
//   CAPTURAS=carpeta  además guarda una captura de cada pantalla.
// Dos personas: una crea la sala, la otra entra con el enlace de invitación; corren dos rondas, a una se le corta la
// conexión en el medio y vuelve, y hay podio y vuelta a la sala. El dibujo está frenado (?pruebas&quieto): cada cuadro
// se pide a mano, así anda aunque la compu no tenga placa de video.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { levantar, espera } from '../util_servidor.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const CAPTURAS = process.env.CAPTURAS;
if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });

let mal = 0; const errores = [];
const ok = (c, q, sigue = true) => {
  console.log(`${c ? '  ok ' : 'FALLA'} ${q}`);
  if (c) return;
  mal++;
  if (!sigue) { console.log(`Se corta acá: lo que sigue depende de esto. ${errores.join(' | ')}`); process.exit(1); }
};
const s = await levantar({ SF_TROPEZON: 'molinos,cumbre', SF_TROPEZON_RAPIDO: '0.5' });
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function abrir(nombre, calidad, extra = '', tam = { width: 960, height: 540 }) {
  const ctx = await nav.newContext({ viewport: tam }), p = await ctx.newPage();
  p.on('pageerror', (e) => errores.push(`${nombre}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errores.push(`${nombre}: ${m.text()}`); });
  p.on('response', (r) => { if (r.status() >= 400) errores.push(`${nombre}: ${r.status()} ${r.url()}`); });
  await p.addInitScript(([n, q]) => { localStorage.setItem('br-name', n); localStorage.setItem('tropezon-opciones', JSON.stringify({ calidad: q })); }, [nombre, calidad]);
  await p.goto(`http://localhost:${s.PORT}/juegos/obstaculos/?pruebas&quieto${extra}`);
  await p.waitForFunction('window.__tropezon && !document.body.classList.contains("cargando")', null, { timeout: 60000 });
  p.nombre = nombre;
  p.ver = (q) => p.evaluate(q);
  p.cuadros = async (n = 3, foto = '') => { await p.evaluate((k) => { for (let i = 0; i < k; i++) __tropezon.paso(1 / 30); }, n); if (foto && CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/${foto}.jpg`, type: 'jpeg', quality: 80 }); };
  p.hasta = (q, ms = 30000) => p.waitForFunction(q, null, { timeout: ms, polling: 60 }).then(() => true, () => false);
  // sigue jugando hasta que se cumple q, o hasta ms
  p.corre = async (ms, q = 'false') => { const fin = Date.now() + ms; while (Date.now() < fin) if (await p.evaluate(`(__tropezon.paso(1 / 30), ${q})`)) return true; return false; };
  return p;
}
// pasa por todos los puntos de control y toca la meta
async function llegar(p) {
  const l = await p.ver('[...__tropezon.R.puntos.slice(1).map((q) => [q.p[0], q.p[1] + 0.2, q.p[2] - 0.8]), [__tropezon.R.meta.p[0], __tropezon.R.meta.p[1] + 0.2, __tropezon.R.meta.p[2]]]');
  for (const [k, q] of l.entries()) {
    await p.evaluate(([x, y, z]) => Object.assign(__tropezon.j, { x, y, z, vx: 0, vy: 0, vz: 0 }), q);
    if (k < l.length - 1) await p.corre(5000, `__tropezon.punto > ${k}`);
    for (let i = 0; i < 4; i++) { await p.cuadros(1); await espera(80); }
  }
}

const a = await abrir('Ana', 'media');
ok(await a.ver('!document.getElementById("menu").hidden') && await a.ver('__tropezon.gente.size') === 1, 'carga y muestra el menú con el personaje');
await a.cuadros(6, '1-menu');
await a.click('#crear');
ok(await a.hasta('__tropezon.fase === "sala"', 5000), 'crear sala lleva a la sala', false);
const cod = await a.ver('__tropezon.sala.codigo');
await a.selectOption('#optTotal', '0');
const b = await abrir('Beto', 'minima', `&sala=${cod}&amigo=1`, { width: 844, height: 390 });
ok(await b.hasta('__tropezon.fase === "sala"', 5000), 'el enlace de un amigo entra derecho a la sala', false);
ok(await a.hasta('__tropezon.sala.jugadores.length === 2 && document.querySelectorAll("#salaLista li").length === 2', 4000), 'los dos se ven en la lista');
ok(await b.ver('document.getElementById("empezar").hidden && document.getElementById("optTotal").disabled'), 'solo el anfitrión elige y empieza');
await b.fill('.chat input', 'hola <b>Ana</b>'); await b.press('.chat input', 'Enter');
ok(await a.hasta('document.getElementById("chatSala").textContent.includes("Beto: hola <b>Ana</b>")', 3000), 'el chat llega y no interpreta HTML');
await a.cuadros(4, '2-sala');
await a.click('#empezar');
ok(await a.hasta('!document.getElementById("cortina").hidden', 3000) && (await a.textContent('#cNombre')) === 'Valle de los Molinos', 'la cortina presenta la ronda');
ok(await a.hasta('__tropezon.fase === "carrera"') && await b.hasta('__tropezon.fase === "carrera"'), 'los dos arrancan la carrera', false);
ok(Math.abs(await a.ver('__tropezon.t + performance.timeOrigin / 1000 * 0 - (Date.now() / 1000)') - await b.ver('__tropezon.t - (Date.now() / 1000)')) < 0.12, 'los dos tienen la misma hora de carrera');
await a.cuadros(2, '3-vuelo');
await a.hasta('__tropezon.t > 0.1');
const z0 = await a.ver('__tropezon.j.z');
await a.keyboard.down('KeyW'); ok(await a.corre(4000, `__tropezon.j.z < ${z0 - 5}`), 'con W corre para adelante');
await a.keyboard.press('Space');
ok(await a.corre(1500, '!__tropezon.j.piso && __tropezon.j.y > 0.3'), 'con espacio salta');
// si justo lo golpearon o tropezó, no se puede zambullir: se espera a que esté de pie
await a.corre(3000, '__tropezon.j.modo === 0 && __tropezon.j.espera <= 0');
const antesF = await a.ver('[__tropezon.j.modo, __tropezon.j.espera, __tropezon.fase]'); await a.keyboard.press('KeyF');
ok(await a.corre(1500, '__tropezon.j.modo === 1'), `con F se zambulle (estaba ${antesF})`);
await a.keyboard.up('KeyW'); await a.corre(500); await a.cuadros(1, '4-carrera');
const id = await a.ver('__tropezon.yo'); await b.cuadros(3, '5-celular');
const ve = await b.ver(`(() => { const v = __tropezon.gente.get(${id}).v; return [v.x, v.z]; })()`), esta = await a.ver('[__tropezon.j.x, __tropezon.j.z]');
ok(Math.hypot(ve[0] - esta[0], ve[1] - esta[1]) < 2.5, `Beto ve a Ana donde está (a ${Math.hypot(ve[0] - esta[0], ve[1] - esta[1]).toFixed(1)} m)`);
// caída y vuelta
await a.ver('Object.assign(__tropezon.j, { x: 60, y: -3, vy: -5 })'); 
ok(await a.corre(8000, 'Math.abs(__tropezon.j.x) < 12 && __tropezon.j.y > -1'), 'si se cae vuelve al último punto');
// corte
await b.ver('__tropezon.red.cortar()'); await espera(150);
ok(await b.hasta('__tropezon.red.conectado && document.getElementById("corte").hidden && __tropezon.fase === "carrera"', 12000), 'se corta la conexión y vuelve a la misma carrera');
await llegar(a);
ok(await a.hasta('/clasificaste/i.test(document.getElementById("centro").textContent)', 3000), 'llegar a la meta clasifica', false);
await a.cuadros(2, '6-clasifica');
ok(await b.hasta('document.getElementById("hCuantos").textContent.startsWith("1/")', 3000), 'el otro ve que hay un clasificado');
await llegar(b);
ok(await a.hasta('__tropezon.fase === "resultados"', 12000), 'cuando pasan todos vienen los resultados', false);
await a.cuadros(3, '7-resultados');
ok(await a.hasta('__tropezon.fase === "carrera" && __tropezon.R.id === "cumbre" && __tropezon.t > 0.1', 40000), 'arranca la final', false);
await b.hasta('__tropezon.fase === "carrera" && __tropezon.R.id === "cumbre"', 10000);
await a.cuadros(3, '8-final');
await llegar(a);
ok(await a.hasta('__tropezon.fase === "podio"', 12000) && await b.hasta('__tropezon.fase === "podio"', 5000), 'tocar el pochoclo termina la partida y hay podio', false);
await a.cuadros(8, '9-podio');
ok((await b.textContent('#pGana')) === 'Ana' && /Ganaste/.test(await a.textContent('#pPuesto')) && /2\.º de 2/.test(await b.textContent('#pPuesto')), 'el podio dice quién ganó y en qué puesto salió cada uno');
await b.click('#pausa'); await b.selectOption('#optCalidad', 'alta'); await b.cuadros(2); await b.click('#opCerrar');
ok(await a.hasta('__tropezon.fase === "sala"', 20000), 'después vuelven a la sala', false);
await b.hasta('__tropezon.fase === "sala"', 5000); await b.click('#salir');
ok(await b.ver('__tropezon.fase') === 'menu' && await a.hasta('__tropezon.sala.jugadores.length === 1', 3000), 'salir lleva al menú y avisa a los demás');
ok(!errores.length, `sin errores en la página${errores.length ? ': ' + [...new Set(errores)].slice(0, 5).join(' | ') : ''}`);
await nav.close(); s.cerrar();
console.log(mal ? `${mal} fallas` : 'todo OK');
process.exit(mal ? 1 : 0);
