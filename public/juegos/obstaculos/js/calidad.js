// Niveles de calidad de Gran Tropezón: se elige solo según la compu y baja o sube según los cuadros por segundo.
// La detección de la placa es la misma del battle royale (/js/calidad.js).
import { detectarEquipo } from '/js/calidad.js';

// pr: puntos por punto de pantalla · escala: resolución 3D · sombra: tamaño del mapa (0 = manchas redondas) · pbr: brillos y
// reflejos · lejos: hasta dónde se ve · adornos, efectos: cuántos · cuerpos: cuántos personajes se animan en cada cuadro
// umbral: error en píxeles al simplificar personajes
export const NIVELES = {
  minima: { nombre: 'Mínima', pr: 1, escala: 0.6, sombra: 0, pbr: false, lejos: 0.6, adornos: 0.35, efectos: 0.35, cuerpos: 3, umbral: 1.6 },
  muybaja: { nombre: 'Muy baja', pr: 1, escala: 0.8, sombra: 0, pbr: false, lejos: 0.7, adornos: 0.55, efectos: 0.5, cuerpos: 5, umbral: 1.2 },
  baja: { nombre: 'Baja', pr: 1, escala: 1, sombra: 0, pbr: false, lejos: 0.85, adornos: 0.8, efectos: 0.7, cuerpos: 7, umbral: 1 },
  media: { nombre: 'Media', pr: 1.25, escala: 1, sombra: 1024, pbr: true, lejos: 1, adornos: 1, efectos: 1, cuerpos: 10, umbral: 0.7 },
  alta: { nombre: 'Alta', pr: 2, escala: 1, sombra: 2048, pbr: true, lejos: 1, adornos: 1, efectos: 1, cuerpos: 24, umbral: 0.5 },
};
export const ORDEN = Object.keys(NIVELES);
const CLAVE = 'tropezon-calidad';

/** clave: dónde guarda lo que aprendió (La Última Ficha usa esto mismo con la suya). */
export function crearCalidad(opciones, clave = CLAVE) {
  const equipo = detectarEquipo();
  let guardado = null;
  try { guardado = JSON.parse(localStorage.getItem(clave) || 'null'); } catch { /* sin almacenamiento */ }
  const auto = () => (guardado?.gpu === equipo.gpu && NIVELES[guardado.nivel] ? guardado.nivel : equipo.nivel);
  let id = opciones.calidad !== 'auto' && NIVELES[opciones.calidad] ? opciones.calidad : auto();
  let suma = 0, n = 0, malas = 0, buenas = 0, topeSubir = 0, espera = 4;
  const c = {
    equipo, get id() { return id; }, get nivel() { return NIVELES[id]; }, alCambiar: null, fps: 60,
    fijar(k) { const antes = id; id = k === 'auto' ? auto() : NIVELES[k] ? k : id; malas = buenas = 0; espera = 4; if (id !== antes) c.alCambiar?.(id, antes); },
    /** Una vez por cuadro mientras se juega: mide de a 2 s. */
    medir(dt) {
      if (opciones.calidad !== 'auto' || document.hidden || dt > 0.5) return;
      if (espera > 0) { espera -= dt; return; }
      suma += dt; n++;
      if (suma < 2) return;
      const fps = c.fps = n / suma, i = ORDEN.indexOf(id); suma = n = 0;
      malas = fps < 40 ? malas + 1 : 0; buenas = fps > 57 ? buenas + 1 : 0;
      if (i > 0 && (fps < 24 || malas >= 2)) { topeSubir = i - 1 + (Math.random() < 0.2 ? 1 : 0); return cambiar(ORDEN[i - 1]); }
      if (buenas >= 6 && i < ORDEN.length - 1 && i + 1 <= (topeSubir || ORDEN.length)) cambiar(ORDEN[i + 1]);
    },
  };
  function cambiar(k) {
    const antes = id; id = k; malas = buenas = 0; espera = 5;
    try { localStorage.setItem(clave, JSON.stringify({ gpu: equipo.gpu, nivel: id })); } catch { /* sin almacenamiento */ }
    c.alCambiar?.(id, antes);
  }
  return c;
}
