// Tiras de fotos de los efectos de Gran Tropezón con el juego de verdad: cada escena en varios momentos, uno al lado del otro.
// Uso: node tools/obstaculos/efectos.mjs carpeta [escena…]   (RECORRIDO=molinos, CALIDAD=alta, ANCHO=480, ALTO=300)
import { createRequire } from 'node:module';
import { levantar, espera } from '../util_servidor.mjs';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [dir = '/tmp/tropezon-efectos', ...cuales] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const { RECORRIDO = 'molinos', CALIDAD = 'alta', ANCHO = 480, ALTO = 300 } = process.env, S = await levantar({ SF_TROPEZON: RECORRIDO });
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fallas = 0;
try {
  const p = await nav.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 });
  const mal = (m) => { fallas++; console.log('ERROR', m); };
  p.on('pageerror', (e) => mal(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|401/.test(m.text())) mal(m.text()); });
  await p.addInitScript((c) => localStorage.setItem('tropezon-opciones', JSON.stringify({ calidad: c })), CALIDAD);
  await p.goto(`http://localhost:${S.PORT}/juegos/obstaculos/?pruebas&quieto`);
  await p.waitForFunction('window.__tropezon && !document.body.classList.contains("cargando")', null, { timeout: 60000 });
  await p.click('#crear'); await espera(500); await p.selectOption('#optTotal', '8'); await espera(200); await p.click('#empezar');
  await p.waitForFunction('__tropezon.fase === "carrera" && __tropezon.t > -2', null, { timeout: 60000 });
  const tiras = await p.evaluate(async ({ W: AN, H: AL, cuales }) => {
    const T = __tropezon, { dibujarCorredores } = await import('/juegos/obstaculos/js/corredores.js'), F = await import('/juegos/obstaculos/js/fisica.js'), { W } = T, fx = W.fx, c = T.camara, dt = 1 / 60;
    const l = [...T.gente.values()].map((g) => g.v), yo = T.gente.get(T.yo).v, s = T.R.salidas[0];
    l.forEach((v) => { v.visible = v === yo; }); T.renderer.setPixelRatio(1.5); T.renderer.setSize(AN, AL, false);
    const o = { x: s[0] * 0.3, y: s[1], z: s[2] - 1.5 };
    // m(t) = cómo está el corredor; ya() = lo que pasa en t = 0,5; cam = [atrás, alto, a dónde mira]
    const salto = (vy, t) => { const q = t - 0.5; return q < 0 ? {} : { aire: true, y: o.y + Math.max(0, vy * q - 13 * q * q), vy: vy - 26 * q }; };
    const E = {
      corre: { v: 7.6, m: () => ({ vel: 7.6 }), c: { piso: true, corre: true } }, resbala: { v: 11, m: () => ({ vel: 11, modo: F.ZAMBULLIDA }), c: { piso: true, corre: true, resbala: true } },
      salto: { m: (t) => salto(9.7, t), ya: () => fx.salto(o.x, o.y, o.z) }, piso: { m: () => ({}), ya: () => fx.aterriza(o.x, o.y, o.z, 0.35) }, caida: { m: () => ({}), ya: () => fx.aterriza(o.x, o.y, o.z, 1) },
      golpe: { m: (t) => ({ ...salto(8, t), modo: t > 0.5 ? F.GOLPEADO : F.PIE }), ya: () => fx.golpe(o.x, o.y + 1, o.z, 0.8, 0.6, 0) }, mareado: { m: () => ({ modo: F.GOLPEADO }), c: { piso: true, mareado: true } },
      choca: { m: () => ({}), ya: () => fx.choca(o.x, o.y + 1.1, o.z - 0.5, 0.7) }, rebote: { m: () => ({}), ya: () => fx.rebote(o.x, o.y + 0.9, o.z, 5, 6) }, trampolin: { m: (t) => salto(16, t), ya: () => fx.trampolin(o.x, o.y, o.z) },
      aplasta: { m: (t) => ({ modo: t > 0.5 ? F.APLASTADO : F.PIE }), ya: () => fx.aplasta(o.x, o.y, o.z) }, trepa: { m: () => ({}), ya: () => fx.trepa(o.x, o.y + 1.5, o.z - 0.45) },
      puerta: { m: () => ({}), ya: () => fx.puerta(o.x, o.y + 1.8, o.z - 2, ['#ff9d5c', '#2ec4ff', '#ffffff']) }, pisada: { m: () => ({}), ya: () => fx.pisada(o.x, o.y, o.z, '#f2b866') }, vuelve: { m: () => ({}), ya: () => fx.vuelve(o.x, o.y, o.z) },
      salpica: { m: () => ({ visible: false }), ya: () => fx.salpica(o.x, o.y, o.z, W.tema.abajo.tipo === 'agua' ? W.tema.abajo.c1 : '#19b5d8'), t: [0.53, 0.65, 0.85, 1.1, 1.4] },
      vacio: { m: () => ({ aire: true, vy: -26, y: o.y + 2 }), c: { propio: true } }, punto: { m: () => ({}), ya: () => fx.punto(o.x, o.y + 1.6, o.z), t: [0.55, 0.7, 1, 1.5, 2.2] },
      llega: { m: () => ({ pose: 'Victoria' }), ya: () => fx.llega(o.x, o.y + 2, o.z, true), t: [0.55, 0.7, 1, 1.6, 2.6] },
      fiesta: { m: () => ({ pose: 'Victoria' }), cada: () => fx.fiesta(dt), t: [0.4, 0.9, 1.4, 1.9, 2.4], cam: [7.5, 2.4, 4] },
    }, sal = {}, cv = document.createElement('canvas'), x = cv.getContext('2d');
    for (const n of cuales.length ? cuales : Object.keys(E)) {
      const e = E[n], ts = e.t || [0.53, 0.6, 0.7, 0.85, 1.1], [at, al, mi] = e.cam || [5.2, 2.5, 1.1]; let k = 0, hecho = false;
      fx.vaciar(); o.z = s[2] - 1.5; yo.tumbo = yo.gira = yo.aplasta = 0; cv.width = AN * ts.length; cv.height = AL;
      for (let t = 0; k < ts.length; t += dt) {
        o.z -= (e.v || 0) * dt; const m = { vel: 0, vy: 0, vx: 0, vz: -(e.v || 0), y: o.y, modo: F.PIE, aire: false, pose: null, visible: true, gx: 0.6, gz: 0.4, ...e.m(t) }; yo.poner(o.x, m.y, o.z, 0); Object.assign(yo, m);
        if (!hecho && t > 0.5) { hecho = true; e.ya?.(); } if (e.c) fx.corredor(yo, dt, e.c); e.cada?.();
        c.clearViewOffset(); c.fov = 62; c.aspect = AN / AL; c.position.set(o.x + 0.8, o.y + al, o.z + at); c.lookAt(o.x, (e.cam ? o.y : m.y) + mi, o.z); c.updateProjectionMatrix(); c.updateMatrixWorld();
        const foto = t + dt >= ts[k]; W.actualizar(4.7, dt, c, yo); W.ponerManchas([]); dibujarCorredores(l, dt, c, T.renderer, T.calidad, yo);
        if (foto) { T.renderer.render(W.escena, c); x.drawImage(T.renderer.domElement, AN * k++, 0, AN, AL); }
      }
      x.font = '16px sans-serif'; x.fillStyle = '#000'; x.fillText(n, 8, 20); sal[n] = cv.toDataURL('image/jpeg', 0.9);
    }
    return sal;
  }, { W: +ANCHO, H: +ALTO, cuales });
  for (const n in tiras) fs.writeFileSync(path.join(dir, n + '.jpg'), Buffer.from(tiras[n].split(',')[1], 'base64'));
  console.log(Object.keys(tiras).join(' '));
} finally { await nav.close(); S.cerrar(); }
process.exit(fallas ? 1 : 0);
