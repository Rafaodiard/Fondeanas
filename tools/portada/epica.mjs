// Arma la portada de Fortnine para la lista de juegos (public/portada/img/salto-final.jpg): la tormenta en remolino, la isla
// de verdad, el bus con gente saltando y tres personajes del juego. Todo sale del propio juego, sin imágenes de afuera:
//   epica_capas.js dibuja cada capa con el juego abierto y epica_componer.js las junta.
//   node tools/portada/epica.mjs [salida.jpg]      CAPAS=carpeta guarda también cada capa en PNG
// Necesita Playwright (en la nube viene instalado). Tarda menos de un minuto.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.resolve(AQUI, '../..'), PORT = 3000 + Math.floor(Math.random() * 900) + 50;
const SALIDA = path.resolve(process.argv[2] || path.join(RAIZ, 'public/portada/img/salto-final.jpg'));

// ---------- la escena ----------
const T = { ancho: 1920, alto: 1080 }, OJO = [0.69, 0.25];                          // el ojo de la tormenta, en partes de la imagen
// luz principal clara desde la cámara y dos de contra, naranjas, que vienen del ojo
const luz = ({ frente = 2.9, ambiente = 0.9, contra = 8 } = {}) => ({ cielo: '#b9a8ff', piso: '#ff9a60', ambiente, luces: [
  { color: '#fff0dc', fuerza: frente, pos: [-0.5, 0.75, -0.95], sombra: true }, { color: '#ff8a2a', fuerza: contra, pos: [-0.9, 0.6, 0.8] },
  { color: '#ffb050', fuerza: contra, pos: [0.9, 0.9, 0.7] }, { color: '#6a5cff', fuerza: 2, pos: [1, 0.1, -0.5] }] });
const salta = (v, vy) => [['ground', v, false, { vz: v }, 0.6], ['ground', v, false, { air: true, vy, vz: v }, 0.3]];
const grande = { ancho: 1500, alto: 1500 }, chico = { ancho: 300, alto: 300 };
const cae = (caida) => [['falling', 20, false, { caida }, 1]];
const PERSONAJES = {
  dragon: { ...grande, sk: { personaje: 'dragon' }, arma: 'rifle', pasos: salta(7, 3), huesos: { Head: [22, 0, 0], Neck: [8, 0, 0] }, cam: { ang: -22, dist: 2.2, alto: 0.45, fov: 64 }, luz: luz({ frente: 3.8, ambiente: 1.15 }) },
  ninja: { ...grande, sk: { personaje: 'ninja', mochila: 'katana', pico: 'cristal' }, arma: 'pico', energia: 5, pasos: [['ground', 9.5, false, {}, 1]], huesos: { Head: [14, 0, 0] }, cam: { ang: 38, dist: 2.3, alto: 0.45, fov: 62 }, luz: luz() },
  mecha: { ...grande, sk: { personaje: 'mecha', mochila: 'alas_mecha' }, arma: 'escopeta', energia: 5, pasos: salta(6, 2), huesos: { Head: [14, 0, 0] }, cam: { ang: -26, dist: 2.3, alto: 0.45, fov: 62 }, luz: luz({ frente: 1.5, ambiente: 0.45, contra: 4.5 }) },
  cae1: { ...chico, sk: { personaje: 'recluta' }, pasos: cae(0), cam: { ang: 120, dist: 3.2, alto: 2.2, fov: 50 }, luz: luz() },
  cae2: { ...chico, sk: { personaje: 'dj' }, pasos: cae(1), cam: { ang: 100, dist: 3.2, alto: 1.6, fov: 50 }, luz: luz() },
  cae3: { ...chico, sk: { personaje: 'rey' }, pasos: cae(-1), cam: { ang: 140, dist: 3.2, alto: 1.6, fov: 50 }, luz: luz() },
};
const CAPAS = {
  cielo: ['cielo', { ...T, ojo: OJO }],
  isla: ['isla', { ...T, pos: [60, 85, 210], mira: [-90, 48, -60], fov: 52, sol: [0.25, 0.42, -0.8], colorSol: '#ffc080', fuerzaSol: 4.6, colorCielo: '#a890ff', colorPiso: '#7a4a5a', ambiente: 1.7, niebla: '#8a469c', cerca: 170, lejos: 1200 }],
  humo: ['humo', { ...T, ojo: OJO, base: 0.2, semilla: 3 }], humo2: ['humo', { ...T, ojo: OJO, base: 0.42, semilla: 11 }],
  bus: ['bus', { ancho: 900, alto: 600, cam: { ang: 40, dist: 26, alto: -5, fov: 38, rueda: 7 }, luz: luz() }],
};
// x, y: el centro, en partes del ancho y del alto · tam: alto de la capa en partes del alto de la imagen
const MONTAJE = {
  ...T, salida: [1600, 900], ojo: OJO, horizonte: 0.375, semilla: 7, humoAntesDe: 3, bus: { x: 0.3, y: 0.2, tam: 0.29 },
  rayos: [{ de: [0.12, -0.02], a: [0.17, 0.4], grosor: 3.2, semilla: 5 }, { de: [0.47, -0.02], a: [0.415, 0.36], grosor: 2.2, semilla: 21 }, { de: [0.955, -0.02], a: [0.985, 0.4], grosor: 3, semilla: 9 }],
  estelas: [{ de: [0.29, 0.25], medio: [0.17, 0.27], a: [0.115, 0.47], color: '#ffb347', grosor: 5 }, { de: [0.29, 0.25], medio: [0.24, 0.3], a: [0.235, 0.41], color: '#ff5fd2', grosor: 4 }, { de: [0.29, 0.25], medio: [0.33, 0.3], a: [0.36, 0.39], color: '#5fd8ff', grosor: 3.4 }],
  destellos: [{ x: 0.567, y: 0.27, r: 0.085 }],
  figuras: [{ id: 'cae1', x: 0.115, y: 0.48, tam: 0.15 }, { id: 'cae2', x: 0.235, y: 0.42, tam: 0.11 }, { id: 'cae3', x: 0.362, y: 0.395, tam: 0.085 },
    { id: 'mecha', x: 0.868, y: 0.63, tam: 1.2, espejo: true, brillo: '#ff5a3a' }, { id: 'ninja', x: 0.452, y: 0.655, tam: 1.12, brillo: '#4fb8ff' }, { id: 'dragon', x: 0.7, y: 0.6, tam: 1.36, brillo: '#ffb040' }],
};

// ---------- el juego abierto y las capas ----------
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-epica-'));
const server = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, SF_PRUEBAS: '1', PORT: String(PORT), SF_DATOS: datos }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await new Promise((r) => setTimeout(r, 1200));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log('error:', e.message));
  await page.route('**/epica_capas.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(AQUI, 'epica_capas.js'), 'utf8') }));
  await page.addInitScript(() => {
    localStorage.setItem('sf-opciones', JSON.stringify({ calidad: 'alta', calidadV2: true }));
    localStorage.setItem('sf-invitado', '1');
    sessionStorage.setItem('sf-aviso-placa', '1');
    const raf = window.requestAnimationFrame.bind(window), abre = HTMLCanvasElement.prototype.getContext;
    window.requestAnimationFrame = (f) => (window.__frenado ? 0 : raf(f));
    // el juego dibuja sin transparencia; acá hace falta para recortar cada capa
    HTMLCanvasElement.prototype.getContext = function (tipo, o) { return abre.call(this, tipo, /webgl/.test(tipo) ? { ...o, alpha: true, antialias: true, preserveDrawingBuffer: true } : o); };
  });
  await page.goto(`http://localhost:${PORT}/salto-final`);
  await page.waitForFunction(() => window.__game && !document.getElementById('btnCreate').disabled, null, { timeout: 180000 });
  await page.evaluate(() => document.getElementById('btnCreate').click());
  await page.waitForFunction(() => window.__game.world?.camMeshes, null, { timeout: 120000 });
  await page.evaluate(async () => { await window.__detalleListo; window.__frenado = true; });

  const dibuja = async (nombre, f, a) => {
    const url = await page.evaluate(async ([f, a]) => (await import('/epica_capas.js'))[f](a), [f, a]);
    if (process.env.CAPAS) { fs.mkdirSync(process.env.CAPAS, { recursive: true }); fs.writeFileSync(path.join(process.env.CAPAS, `${nombre}.png`), Buffer.from(url.split(',')[1], 'base64')); }
    return url;
  };
  const capas = { figuras: [] };
  for (const [n, [f, a]] of Object.entries(CAPAS)) capas[n] = await dibuja(n, f, a);
  for (const { id } of MONTAJE.figuras) capas.figuras.push(await dibuja(id, 'personaje', PERSONAJES[id]));

  const mesa = await browser.newPage();
  await mesa.addScriptTag({ type: 'module', content: `${fs.readFileSync(path.join(AQUI, 'epica_componer.js'), 'utf8')}\nwindow.componer = componer;` });
  await mesa.waitForFunction(() => window.componer);
  const jpg = await mesa.evaluate((a) => window.componer(a), { capas, e: MONTAJE });
  fs.writeFileSync(SALIDA, Buffer.from(jpg.split(',')[1], 'base64'));
  console.log('Portada guardada en', SALIDA);
} finally {
  await browser.close();
  server.kill();
  fs.rmSync(datos, { recursive: true, force: true });
}
