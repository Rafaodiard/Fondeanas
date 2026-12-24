// Rehace la imagen de La Última Ficha para la portada de juegos (public/portada/img/casino.jpg): la entrada del casino, dibujada
// por el juego en calidad alta. Uso: node tools/casino/captura.mjs [otro-archivo.jpg]
import { createRequire } from 'node:module';
import path from 'node:path';
import { levantar, RAIZ } from '../util_servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const s = await levantar(), nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
await p.addInitScript(() => localStorage.setItem('casino-opciones', JSON.stringify({ calidad: 'alta' })));
await p.goto(`http://localhost:${s.PORT}/juegos/casino/`);
await p.waitForSelector('body[data-listo]');
await p.evaluate(async () => {
  const m = CASINO.motor, THREE = await import('three'), { animal } = await import('/juegos/casino/js/tres/bichos.js');
  m.frenado = true; document.getElementById('menu').remove(); document.body.dataset.fase = 'foto';
  for (const [e, c, x, z, g] of [['zorro', '#c3202e', 2.5, 0.4, 2.7], ['gato', '#2f6fb2', 3.5, 0.9, 2.95]]) { const b = animal({ especie: e, chaleco: c }); b.g.position.set(x, 0, z); b.g.rotation.y = g; b.brazos[1].rotation.x = -1.5; m.lugar.grupo.add(b.g); }
  const ver = m.dibujo.render.bind(m.dibujo); // la misma escena, con la cámara de la foto
  m.dibujo.render = (escena, camara) => { camara.position.set(4.9, 1.55, 4.1); camara.fov = 62; camara.updateProjectionMatrix(); camara.lookAt(new THREE.Vector3(-0.4, 4.15, -8)); ver(escena, camara); };
  for (let i = 0; i < 4; i++) m.dibujar(0.4);
});
await p.screenshot({ path: process.argv[2] || path.join(RAIZ, 'public/portada/img/casino.jpg'), type: 'jpeg', quality: 86 });
await nav.close(); s.cerrar(); process.exit(0);
