// Árboles que no tapan la cámara: las hojas (y el tronco, más de cerca) a menos de unos metros de la cámara se dibujan salteadas (un
// punteado que se va cerrando con la distancia). Como `discard` les sale caro a las placas chicas, solo usa ese
// material la zona que tiene un árbol al lado de la cámara; las demás siguen con el de siempre.
const CERCA = 9;    // m del tronco a la cámara para cambiar el material
const HOJAS = [1.5, 6], TRONCO = [1.6, 3.4]; // m a la cámara: no se ve / se ve entero

function punteado(mat, [nada, todo]) {
  const m = mat.clone();
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float hojaVe = smoothstep(${nada.toFixed(1)}, ${todo.toFixed(1)}, length(vViewPosition));
      if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= hojaVe) discard;`);
  };
  m.customProgramCacheKey = () => 'hojasPunteadas' + nada;
  return m;
}

/** hojas: [{ im, arboles, tronco }] (una malla instanciada de copas o de troncos por zona). Devuelve la función que se llama por cuadro. */
export function crearHojas(hojas) {
  const variante = new Map();
  for (const h of hojas) {
    h.normal = h.im.material;
    if (!variante.has(h.normal)) variante.set(h.normal, punteado(h.normal, h.tronco ? TRONCO : HOJAS));
    h.cerca = variante.get(h.normal);
  }
  return (cam) => {
    for (const h of hojas) {
      const s = h.im.boundingSphere;
      let cerca = !!s && s.center.distanceToSquared(cam) < (s.radius + CERCA) ** 2;
      if (cerca) cerca = h.arboles.some((t) => t.alive !== false && (t.x - cam.x) ** 2 + (t.z - cam.z) ** 2 < CERCA * CERCA && Math.abs(t.y - cam.y) < 14);
      h.im.material = cerca ? h.cerca : h.normal;
    }
  };
}
