// Rehace la imagen de La Última Ficha para la portada de juegos (public/portada/img/casino.jpg). Uso: node tools/casino/captura.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { levantar, RAIZ } from '../util_servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const s = await levantar(), nav = await chromium.launch(), p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:${s.PORT}/juegos/casino/`);
await p.waitForFunction(() => window.CASINO);
await p.evaluate(async () => {
  const { ICONO, ficha } = await import('/juegos/casino/js/dibujos.js');
  document.getElementById('menu').remove();
  document.querySelector('#fondo svg').setAttribute('viewBox', '330 60 1270 714');
  const capa = document.createElement('div');
  capa.style.cssText = 'position:fixed;inset:0;filter:drop-shadow(0 14px 14px rgba(0,0,0,.55))';
  const pone = (html, x, y, w, giro) => { const d = document.createElement('div'); d.innerHTML = html; d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;rotate:${giro}deg`; capa.append(d); };
  pone(ICONO.poker, 40, 190, 420, -6); pone(ICONO.ruleta, -60, 400, 440, 0); pone(ICONO.dados, 270, 480, 250, 6);
  for (const [n, x, y, g] of [[500, 470, 610, 10], [100, 520, 560, -20], [50, 430, 420, 30], [10, 60, 130, -15], [1000, 330, 110, 12]]) { const f = ficha(n); f.style.cssText += `;--d:86px;position:absolute;left:${x}px;top:${y}px;rotate:${g}deg`; capa.append(f); }
  document.body.append(capa);
  await document.fonts.ready;
});
await p.screenshot({ path: path.join(RAIZ, 'public/portada/img/casino.jpg'), type: 'jpeg', quality: 86 });
await nav.close(); s.cerrar(); process.exit(0);
