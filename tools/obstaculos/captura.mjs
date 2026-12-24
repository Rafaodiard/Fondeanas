// Saca la imagen de Gran Tropezón para la portada (public/portada/img/obstaculos.jpg, 1280×720): dibuja el Valle de los
// Molinos con el juego de verdad y acomoda a los corredores delante de la cámara. Cada vez salen otros trajes.
//   node tools/obstaculos/captura.mjs [salida.jpg]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { levantar, espera } from '../util_servidor.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const salida = process.argv[2] || fileURLToPath(new URL('../../public/portada/img/obstaculos.jpg', import.meta.url));

const s = await levantar({ SF_TROPEZON: 'molinos' });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.addInitScript(() => localStorage.setItem('tropezon-opciones', JSON.stringify({ calidad: 'alta' })));
await p.goto(`http://localhost:${s.PORT}/juegos/obstaculos/?pruebas&quieto`);
await p.waitForFunction('window.__tropezon && !document.body.classList.contains("cargando")', null, { timeout: 60000 });
await p.click('#crear'); await espera(500);
await p.selectOption('#optTotal', '24'); await espera(200); await p.click('#empezar');
await p.addStyleTag({ content: 'body > *:not(#juego) { display: none !important; }' });
await p.waitForFunction('__tropezon.fase === "carrera" && __tropezon.t > -2', null, { timeout: 60000 });
await p.evaluate(async () => {
  const T = __tropezon, { dibujarCorredores } = await import('/juegos/obstaculos/js/corredores.js'), F = await import('/juegos/obstaculos/js/fisica.js');
  T.paso(0.03);
  // x, y, z y qué hace cada uno
  const L = [[0.2, 0, -2.6], [-2.5, 1.15, -3.6, 'salta'], [2.7, 0, -3.4], [-4.6, 0, -5.2], [4.9, 1.7, -5.6, 'vuela'], [1.5, 0, -5.8], [-1.2, 0, -6.4], [-6.4, 0, -7.6], [6.6, 0, -7.4], [3.4, 0.9, -8.4, 'salta'], [-3.4, 0, -8.6], [0.4, 0.8, -9.4, 'salta'], [-7.4, 0, -10.6], [6.2, 0, -10.8], [2.2, 0, -11.6], [-2.3, 0, -12], [-5.2, 0, -13], [4.6, 0, -13.6]];
  const l = [...T.gente.values()].map((g) => g.v).sort(() => Math.random() - 0.5);
  l.forEach((v, i) => {
    v.visible = i < L.length; if (!v.visible) return;
    const [x, y, z, a] = L[i];
    v.poner(x, y, z, Math.PI + (Math.random() - 0.5) * 0.5 - x * 0.03);
    Object.assign(v, { pose: null, gesto: null, tumbo: 0, gira: 0, vel: 7, vy: 3, modo: a === 'vuela' ? F.GOLPEADO : F.PIE, aire: !!a, gx: 0.8, gz: 0.6 });
  });
  const c = T.camara; c.clearViewOffset(); c.fov = 43.5; c.position.set(-1.2, 1.55, 3.4); c.lookAt(0.1, 1.95, -8); c.updateProjectionMatrix(); c.updateMatrixWorld();
  for (let k = 0; k < 20; k++) {
    T.W.actualizar(4.7, 0.03, c, { x: 0, y: 0, z: -6 });
    if (k === 11) for (const x of [-6, 6]) T.W.fx.papelitos(x, 3, -9, 50);
    for (const v of l) if (v.modo === F.GOLPEADO) v.tumbo = 0.6;
    dibujarCorredores(l, 0.03, c, T.renderer, T.calidad);
  }
  T.W.ponerManchas([]); T.renderer.render(T.W.escena, c);
});
await p.screenshot({ path: salida, type: 'jpeg', quality: 86 });
console.log('listo:', salida);
await b.close(); s.cerrar(); process.exit(0);
