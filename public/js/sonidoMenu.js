// Sonidos de los botones del menú, la sala y la configuración: un solo oyente para todos (pasar por arriba y clic).
// Un botón con data-son="nombre" suena con ese sfx; data-son="" no suena (el código que lo atiende pone el suyo).
import { sfx } from './audio.js';

const ZONAS = '.screen, #config, #avisoPlaca, #fin';
const TOCABLE = 'button, a[href], select, .tarjeta, .code, [role="button"]';
const tocable = (e) => {
  const t = e.target.closest?.(TOCABLE);
  return t && !t.disabled && t.closest(ZONAS) ? t : null;
};
let encima = null;
document.addEventListener('pointerover', (e) => {
  const t = tocable(e);
  if (t && t !== encima && e.pointerType === 'mouse') sfx.pasar();
  encima = t;
});
document.addEventListener('click', (e) => {
  const t = tocable(e);
  if (!t) return;
  const cual = t.dataset.son ?? (t.classList.contains('cfg-x') || t.classList.contains('link') ? 'volver' : 'click');
  if (cual) sfx[cual]?.();
}, true);
