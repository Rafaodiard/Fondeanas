// Calidad de imagen: se elige sola según la placa y se ajusta mientras se juega para que siempre ande fluido.
export const NIVELES = {
  minima: { nombre: 'Mínima', escala: 0.55, sombra: 0, decorado: 0.45, particulas: 160, huellas: 100, lejos: 26, detalle: 8, enteros: 1, simple: true, suave: false, niebla: 0.7 },
  baja: { nombre: 'Baja', escala: 0.8, sombra: 1024, decorado: 0.65, particulas: 300, huellas: 200, lejos: 36, detalle: 10, enteros: 3, simple: true, suave: false, niebla: 0.85 },
  media: { nombre: 'Media', escala: 1, sombra: 2048, decorado: 0.9, particulas: 550, huellas: 360, lejos: 50, detalle: 16, enteros: 6, simple: false, suave: false, niebla: 1 },
  alta: { nombre: 'Alta', escala: 1.5, sombra: 4096, decorado: 1, particulas: 900, huellas: 520, lejos: 70, detalle: 26, enteros: 12, simple: false, suave: true, niebla: 1 },
};
const ORDEN = Object.keys(NIVELES);
export function detectar(gl) {
  let n = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); n = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* sin datos */ }
  if (/swiftshader|llvmpipe|software|basic render/i.test(n)) return 'minima';
  if (/intel.*(hd|gma)|mali-4|mali-t|adreno.*[34]\d\d|radeon.*r[2-5]|vega 3/i.test(n) || (navigator.hardwareConcurrency || 4) <= 2) return 'baja';
  if (/intel|uhd|iris|mali|adreno|powervr|vega/i.test(n)) return 'media';
  return 'alta';
}
export const elegida = () => { try { return localStorage.getItem('kz-calidad') || 'auto'; } catch { return 'auto'; } };
export function elegir(v) { try { localStorage.setItem('kz-calidad', v); } catch { /* sin permiso */ } }
/** El nivel con el que arranca: el elegido a mano, el que se aprendió jugando, o el de la placa. */
export function nivelInicial(gl) {
  const e = elegida(); if (NIVELES[e]) return e;
  let a = null; try { a = localStorage.getItem('kz-calidad-auto'); } catch { /* nada */ }
  return NIVELES[a] ? a : detectar(gl);
}
/**
 * Resolución dinámica: baja o sube la escala de a poco según los cuadros por segundo. Si ni con la escala más chica llega,
 * la próxima carrera arranca un nivel más abajo.
 */
export class Ritmo {
  constructor(render, nivel) { this.r = render; this.nivel = nivel; this.max = Math.min(NIVELES[nivel].escala, Math.max(NIVELES[nivel].escala > 1 ? 1 : 0, devicePixelRatio || 1)); this.escala = this.max; this.t = 0; this.n = 0; this.malas = 0; this.buenas = 0; this.fps = 60; this.aplicar(); }
  aplicar() { this.r.setPixelRatio(this.escala); }
  cuadro(dt) {
    if (dt > 0.5) return; // la pestaña estaba escondida
    this.t += dt; this.n++; if (this.t < 1.5) return;
    this.fps = this.n / this.t; this.t = 0; this.n = 0;
    const piso = Math.min(this.max, 0.5);
    if (this.fps < 42) { this.buenas = 0; if (this.escala > piso + 0.01) { this.escala = Math.max(piso, this.escala * (this.fps < 28 ? 0.72 : 0.86)); this.aplicar(); } else if (++this.malas === 4 && elegida() === 'auto') { const i = ORDEN.indexOf(this.nivel); if (i > 0) { try { localStorage.setItem('kz-calidad-auto', ORDEN[i - 1]); } catch { /* nada */ } } } } else if (this.fps > 56 && this.escala < this.max) { if (++this.buenas >= 4) { this.buenas = 0; this.escala = Math.min(this.max, this.escala * 1.1); this.aplicar(); } } else this.buenas = 0;
  }
}
