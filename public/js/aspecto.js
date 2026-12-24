// Aspecto de las skins en el juego: viste al héroe con su traje (colores por zona, patrones, efectos y accesorios),
// le cuelga la mochila, pinta el paracaídas y da el pico y el envoltorio de las armas. Todo es cosmético: el
// esqueleto, el tamaño y la hitbox son los mismos para todas las skins.
//
// Cómo se pinta: un solo shader (onBeforeCompile sobre los materiales estándar) que
//   - pinta cada zona del héroe por PIEZA: cada vértice de personaje.glb trae en _PIEZA a qué pieza pertenece (piezas.js) y
//     una tabla de 64 lugares dice por qué color se multiplica la textura (que guarda la ropa en gris) y qué efectos lleva;
//   - dibuja patrones procedurales en el espacio del modelo (camuflaje, rayas, cuadros, escamas...);
//   - suma efectos emisivos animados (holograma, lava, galaxia, neón, pulso) y acabados metálicos (oro, cromo).
// Cómo se arma el cuerpo: look.cuerpo elige la malla ('m' de personaje.glb, 'f' de cuerpos.glb), look.complexion otras
// posiciones para el 'm' ('robusto', 'fino'), y las piezas que el traje no usa (chaleco, arnés, los otros peinados, la
// cabeza si trae una entera...) se sacan de la lista de triángulos. Todas las mallas comparten esqueleto, clips, texturas y
// material: un personaje es UNA llamada de dibujo. Cada combinación se arma una vez y la comparten todos los que la usan.
// Las prendas con piel (public/models/ropa.glb, nodos ropa_<nombre>) se atan a los mismos huesos con sus propias inversas.
// Los accesorios (public/models/accesorios.glb, tools/blender/accesorios.py, y los que no están ahí en skins.glb) vienen en el espacio del héroe y se cuelgan de
// un hueso con la inversa de la pose de reposo de ese hueso, así siguen la animación.
//
//   vestir(personaje, equipo, color)   después de createCharacter (models.js lo llama solo)
//   modeloPico(id)                     el pico para la mano
//   envolver(obj, id)                  aplica un envoltorio a un arma
//   energizar(personaje, eliminaciones, dt)   los trajes con brillo reaccionan (una vez por cuadro)
//   avanzarAspecto(dt)                 una vez por cuadro (anima los efectos)
import * as THREE from 'three';
import { ASSETS } from './assets.js';
import { SKIN, EQUIPO_INICIAL } from './skins.js';
import { PIEZAS, MAX_PIEZAS, GRIS, PIEL, ZONAS, COLORES, HEREDA, GRUPOS, CONJUNTOS, PRENDAS, PEINADOS, CABEZA } from './piezas.js';
import { derivarDe } from './derivadas.js';
import { juntarPartes } from './fundirAcc.js';
import { esColgante, ablandar, soltarColgante } from './colgantes.js';

export const TIEMPO = { value: 0 };
export function avanzarAspecto(dt) { TIEMPO.value = (TIEMPO.value + dt) % 3600; }

// Hueso del que cuelga cada accesorio, por el nombre del nodo: acc_<prefijo>_<lo que sea>[_L|_R]. Los que terminan en _L / _R
// van en el hueso de ese lado; lo que no está en la tabla va en la cabeza.
const HUESOS = { cola: 'Hips', cad: 'Hips', lumbar: 'Hips', mochila: 'Spine2', espalda: 'Spine2', pecho: 'Spine2', cuello: 'Spine2', muslo: 'UpperLeg', pierna: 'LowerLeg', antebrazo: 'LowerArm', mano: 'Hand', pie: 'Foot' };
function huesoDe(nombre) {
  const h = HUESOS[nombre.split('_')[1]], lado = /_([LR])$/.exec(nombre)?.[1];
  return lado ? (h || 'UpperArm') + lado : h || 'Head';
}
const nodoAcc = (nombre) => ASSETS.cabezas?.getObjectByName(nombre) || ASSETS.accesorios?.getObjectByName(nombre) || ASSETS.skins?.getObjectByName(nombre);
// sombreros que esconden las antiparras de la frente
const SOMBREROS = new Set(['gorra', 'gorro_lana', 'casco_bombero', 'sombrero_vaquero', 'casco_vikingo', 'gorro_chef', 'galera', 'corona', 'mohicano', 'capucha', 'casco_buzo', 'casco_espacial', 'yelmo']);
// Un sombrero aplasta el peinado: por encima de esta altura (metros desde la suela, en reposo) el pelo no se dibuja.
const ALTO_PELO = { gorra: 1.835, gorro_lana: 1.83, casco_bombero: 1.85, sombrero_vaquero: 1.85, casco_vikingo: 1.84, gorro_chef: 1.82, galera: 1.852, corona: 1.93, capucha: 0, casco_buzo: 0, casco_espacial: 0, yelmo: 0 };
// alturas en el espacio de la malla del héroe (Y arriba, el héroe mira a +Z): debajo de esto queda el cuello que asoma por
// una cabeza entera (cab_*)
const CORTE_CABEZA = 1.615;
// cuánto se agranda la cabeza de cada cuerpo (tools/blender/heroe_cuerpo.py, CUERPOS): los accesorios de la cabeza se
// modelaron para la de antes y crecen igual, desde el hueso. espalda: metros que se corre lo que cuelga de la espalda.
const MEDIDAS = {
  m: { cabeza: 1.135, brazo: 1.0, espalda: 0.004 }, robusto: { cabeza: 1.115, brazo: 1.2, espalda: -0.022 },
  fino: { cabeza: 1.145, brazo: 0.88, espalda: 0.014 }, f: { cabeza: 1.155, brazo: 0.80, espalda: 0.018 },
};
// tope del atributo _PARPADO en metros (el mismo de tools/blender/cuerpo_malla.mjs)
const PARPADO = 0.05;
const PATRONES = { camo: 1, rayas: 2, cuadros: 3, manchas: 4, escamas: 5, vendas: 6, circuito: 7, pelaje: 8, lunares: 9, degrade: 10, llamas: 11 };
const BRILLOS = { holo: 1, lava: 2, galaxia: 3, neon: 4, pulso: 5 };
const ACABADOS = { oro: { color: '#e8b84a', rug: 0.26 }, cromo: { color: '#dfe4ea', rug: 0.12 } };

// ------------------------------------------------------------------------------------------------------------------
// Shader
const GLSL_FRAG_DEF = /* glsl */`
varying vec3 vSfPos;
uniform float uSfT;
#ifdef SF_PIEZA
flat varying vec4 vSfPz;
#elif defined(SF_SUP)
varying vec4 vSfSup;
#endif
uniform float uSfRef;
uniform vec3 uSfMas;
uniform int uSfPat; uniform vec3 uSfPA; uniform vec3 uSfPB; uniform vec3 uSfPC; uniform float uSfPE;
uniform int uSfBri; uniform vec3 uSfBC; uniform float uSfBF; uniform float uSfBE;
uniform vec3 uSfAC; uniform float uSfAR; uniform float uSfDis; uniform float uSfEn;
float sfH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sfN(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sfH(i), sfH(i + vec3(1, 0, 0)), f.x), mix(sfH(i + vec3(0, 1, 0)), sfH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(sfH(i + vec3(0, 0, 1)), sfH(i + vec3(1, 0, 1)), f.x), mix(sfH(i + vec3(0, 1, 1)), sfH(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float sfF(vec3 p) { float a = 0.0, w = 0.5; for (int i = 0; i < 4; i++) { a += w * sfN(p); p *= 2.03; w *= 0.5; } return a; }
vec3 sfArco(float h) { return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
float sfBanda(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }
vec2 sfCel(vec3 p) {
  vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = vec3(sfH(i + g), sfH(i + g + 17.1), sfH(i + g + 31.7));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return vec2(d1, d2);
}
float sfLum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 sfPatron(vec3 p, out float linea) {
  linea = 0.0;
  float e = uSfPE; vec3 q = p * e;
  if (uSfPat == 1) { float n = sfF(q * 0.5 + 3.1); return n < 0.46 ? uSfPA : (n < 0.58 ? uSfPB : uSfPC); }
  if (uSfPat == 2) { float f = fract(p.y * e); linea = 1.0 - smoothstep(0.0, 0.07, abs(f - 0.5)); return mix(uSfPA, uSfPB, step(0.5, f)); }
  if (uSfPat == 3) {
    vec2 g = fract(vec2(p.x + p.z * 0.6, p.y) * e);
    float a = step(0.5, g.x), b = step(0.5, g.y);
    vec3 c = mix(uSfPA, uSfPB, a * b + (a + b) * 0.25);
    float l = max(1.0 - smoothstep(0.0, 0.05, abs(g.x - 0.75)), 1.0 - smoothstep(0.0, 0.05, abs(g.y - 0.75)));
    linea = l; return mix(c, uSfPA * 1.35 + 0.05, l * 0.45);
  }
  if (uSfPat == 4) { vec2 c = sfCel(q * 0.6); float n = smoothstep(0.32, 0.42, c.x + sfN(q * 2.0) * 0.18); return mix(uSfPB, uSfPA, n); }
  if (uSfPat == 5) {
    vec2 c = sfCel(vec3(q.x, q.y * 1.4, q.z));
    float borde = smoothstep(0.0, 0.14, c.y - c.x);
    linea = 1.0 - borde;
    return mix(uSfPB, uSfPA, borde * (0.7 + 0.3 * (1.0 - c.x)));
  }
  if (uSfPat == 6) {
    float f = fract(p.y * e + sfN(q * 0.25) * 0.9 + p.x * 2.0 - p.z * 1.3);
    float l = smoothstep(0.0, 0.1, f) * (1.0 - smoothstep(0.86, 1.0, f));
    return mix(uSfPB, uSfPA, l * (0.82 + 0.18 * sfN(q * 3.0)));
  }
  if (uSfPat == 7) {
    vec2 g = abs(fract(vec2(p.x + p.z * 0.7, p.y) * e * 0.5) - 0.5);
    float l = 1.0 - smoothstep(0.02, 0.05, min(g.x, g.y));
    float nodo = 1.0 - smoothstep(0.06, 0.1, length(g - 0.5));
    linea = max(l, nodo); return mix(uSfPA, uSfPB, linea);
  }
  if (uSfPat == 8) { float n = sfF(vec3(p.x * e * 3.0, p.y * e * 0.55, p.z * e * 3.0)); return mix(uSfPA, uSfPB, smoothstep(0.47, 0.6, n)); }
  if (uSfPat == 9) {
    vec2 uv = vec2(p.x + p.z * 0.6, p.y) * e * 0.5;
    uv.x += step(0.5, fract(uv.y * 0.5)) * 0.5;
    float d = length(fract(uv) - 0.5); return mix(uSfPA, uSfPB, 1.0 - smoothstep(0.2, 0.24, d));
  }
  if (uSfPat == 10) return mix(uSfPB, uSfPA, smoothstep(0.95, 1.45, p.y));
  if (uSfPat == 11) {
    float n = sfF(vec3(p.x * e * 2.0, p.y * e * 1.4 - uSfT * 1.2, p.z * e * 2.0));
    float f = smoothstep(0.42, 0.62, n); linea = f; return mix(uSfPA, uSfPB, f);
  }
  return uSfPA;
}
vec3 sfBrillo(vec3 p, float linea, inout vec3 col) {
  float e = uSfBE;
  if (uSfBri == 1) {
    vec3 h = sfArco(fract(p.y * e * 0.5 + (p.x + p.z) * e * 0.3 + uSfT * 0.15));
    col = mix(col, h, 0.6); return h * uSfBF * 0.5;
  }
  if (uSfBri == 2) {
    float n = sfF(p * e * 0.6 + vec3(0.0, -uSfT * 0.2, 0.0));
    float g = 1.0 - smoothstep(0.0, 0.05 + 0.03 * uSfEn, abs(n - 0.5));       // con energía las grietas se abren
    float puls = 0.7 + 0.3 * sin(uSfT * 2.0 + p.y * 4.0);
    col *= 0.45; return uSfBC * g * uSfBF * puls;
  }
  if (uSfBri == 3) {
    float n = sfF(p * e + vec3(uSfT * 0.03));
    vec3 neb = mix(vec3(0.03, 0.02, 0.09), uSfBC * 0.55, smoothstep(0.42, 0.78, n));
    vec3 celda = floor(p * e * 26.0), en = fract(p * e * 26.0) - 0.5;
    float s = step(0.955, sfH(celda)) * smoothstep(0.42, 0.10, length(en));
    float tw = 0.5 + 0.5 * sin(uSfT * 3.0 + sfH(celda + 3.0) * 30.0);
    col = neb; return neb * 0.5 * uSfBF + vec3(s * tw * uSfBF * 1.6);
  }
  if (uSfBri == 4) {
    float l = linea;
    if (uSfPat != 7 && uSfPat != 2 && uSfPat != 5) { vec2 g = abs(fract(vec2(p.x + p.z * 0.7, p.y) * e * 0.5) - 0.5); l = 1.0 - smoothstep(0.012, 0.035, min(g.x, g.y)); }
    float puls = 0.7 + 0.3 * sin(uSfT * 3.0 + p.y * 6.0);
    col = mix(col, uSfBC, l * 0.8); return uSfBC * l * uSfBF * puls;
  }
  if (uSfBri == 5) return uSfBC * uSfBF * (0.5 + 0.5 * sin(uSfT * 2.5) + 0.8 * min(uSfEn, 0.9));
  return vec3(0.0);
}
`;

// Luz de borde: el contorno de arriba del personaje agarra la luz del cielo y lo despega del fondo
const GLSL_BORDE = /* glsl */`#if defined(SF_PIEZA) || defined(SF_SUP)
{
  float sfBor = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  float sfArr = 0.5 + 0.5 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  totalEmissiveRadiance += (diffuseColor.rgb * 0.75 + vec3(0.035, 0.045, 0.06)) * (sfBor * sfBor * sfBor * sfArr * 0.55);
}
#endif
`;

// vSfPz: rgb = por cuánto se multiplica la textura (lineal), a = efectos de esa pieza (1 patrón + 2 brillo + 4 acabado)
const GLSL_FRAG_MAIN = /* glsl */`
vec3 sfEmis = vec3(0.0); float sfMet = 0.0;
{
#ifdef SF_PIEZA
  float sfQ = floor(vSfPz.a + 0.5);
  vec3 sfM = vec3(mod(sfQ, 2.0), mod(floor(sfQ / 2.0), 2.0), floor(sfQ / 4.0));
#elif defined(SF_SUP)
  float sfQ = floor(vSfSup.a * 255.0 + 0.5);
  vec3 sfM = vec3(mod(sfQ, 2.0), mod(floor(sfQ / 2.0), 2.0), floor(sfQ / 4.0));
#else
  vec3 sfM = uSfMas;
#endif
  if (sfM.x + sfM.y + sfM.z > 0.5) {
#ifdef USE_MAP
    float lum = sfLum(pow(max(sampledDiffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2)));
#else
    float lum = 0.8;
#endif
#ifdef SF_PIEZA
    diffuseColor.rgb *= vSfPz.rgb;
#endif
    vec3 s = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
    // sombreado pintado en la textura, para lo que se pinta encima
    float sombra = clamp(lum / uSfRef, 0.35, 1.6);
    float linea = 0.0;
    if (uSfPat > 0 && sfM.x > 0.5) { vec3 pc = sfPatron(vSfPos, linea); s = pc * sombra; }
    if (sfM.z > 0.5) { s = uSfAC * mix(1.0, sombra, 0.5); sfMet = 1.0; }
    if (uSfBri > 0 && sfM.y > 0.5) { vec3 c2 = s; vec3 em = sfBrillo(vSfPos, linea, c2) * (1.0 + 0.6 * uSfEn); s = c2 * mix(1.0, sombra, 0.5); sfEmis = pow(max(em, vec3(0.0)), vec3(2.2)); }
    diffuseColor.rgb = pow(max(s, vec3(0.0)), vec3(2.2));
  }
#ifdef SF_PIEZA
  else diffuseColor.rgb *= vSfPz.rgb;
#endif
  // los personajes se pintan un poco más oscuros hacia los pies: así se leen contra el pasto
#if defined(SF_PIEZA) || defined(SF_SUP)
  diffuseColor.rgb *= mix(0.80, 1.05, smoothstep(0.0, 1.5, vSfPos.y));
#endif
  // eliminado: se deshace en puntitos de abajo para arriba, con el borde encendido (disolver)
  if (uSfDis > 0.0) {
    float sfD = clamp(vSfPos.y / 1.95, 0.0, 1.0) * 0.7 + sfN(vSfPos * 24.0) * 0.3 - uSfDis * 1.08;
    if (sfD < 0.0) discard;
    sfEmis += vec3(0.1, 0.62, 1.0) * (0.35 * uSfDis + 1.6 * (1.0 - smoothstep(0.0, 0.09, sfD)));
  }
}
`;

function nuevosUniforms() {
  return {
    uSfT: TIEMPO,
    uSfRef: { value: 0.6 }, uSfDeq: { value: new THREE.Matrix4() }, uSfMas: { value: new THREE.Vector3() },
    uSfPat: { value: 0 }, uSfPA: { value: new THREE.Color() }, uSfPB: { value: new THREE.Color() }, uSfPC: { value: new THREE.Color() }, uSfPE: { value: 1 },
    uSfBri: { value: 0 }, uSfBC: { value: new THREE.Color() }, uSfBF: { value: 1 }, uSfBE: { value: 1 },
    uSfAC: { value: new THREE.Color() }, uSfAR: { value: 0.3 }, uSfDis: { value: 0 }, uSfEn: { value: 0 },
  };
}

// color en "sRGB" (como los escribimos en el catálogo) para el shader, que trabaja en sRGB aproximado
const srgb = (hex, out = new THREE.Color()) => { out.set(hex); out.convertLinearToSRGB(); return out; };

// Material con el shader de skins. o: { ref, deq, patron, brillo, acabado, piezas }
//  piezas: tabla por pieza de tablaPiezas() (el héroe y las prendas); sin ella los efectos van en todo el material.
function materialSkin(base, o) {
  const m = base.clone();
  const u = nuevosUniforms();
  u.uSfRef.value = o.ref ?? 0.6;
  if (o.deq) u.uSfDeq.value.copy(o.deq);
  const p = o.patron, b = o.brillo, a = o.acabado;
  if (p && PATRONES[p.tipo]) {
    u.uSfPat.value = PATRONES[p.tipo];
    srgb(p.a || '#888888', u.uSfPA.value); srgb(p.b || p.a || '#444444', u.uSfPB.value); srgb(p.c || p.b || '#222222', u.uSfPC.value);
    u.uSfPE.value = p.esc || 1;
    u.uSfMas.value.x = 1;
  }
  if (b && BRILLOS[b.tipo]) {
    u.uSfBri.value = BRILLOS[b.tipo];
    srgb(b.color || '#ffffff', u.uSfBC.value);
    u.uSfBF.value = b.fuerza ?? 1; u.uSfBE.value = b.esc || 1;
    u.uSfMas.value.y = 1;
  }
  if (a && ACABADOS[a.tipo]) {
    srgb(ACABADOS[a.tipo].color, u.uSfAC.value);
    u.uSfAR.value = ACABADOS[a.tipo].rug;
    u.uSfMas.value.z = 1;
  }
  if (o.sup) m.defines = { ...m.defines, SF_SUP: 1 };      // accesorios fundidos: cada vértice trae su acabado (fundirAcc.js)
  if (o.piezas) { u.uSfPz = { value: o.piezas }; m.defines = { ...m.defines, SF_PIEZA: 1 }; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vSfPos;
uniform mat4 uSfDeq;
#ifdef SF_PIEZA
attribute float _pieza;
attribute float _parpado;     // cuánto baja este vértice para cerrar el ojo, en 0..1 de ${PARPADO} m (0 si la malla no lo trae)
uniform vec4 uSfPz[${MAX_PIEZAS}];
uniform float uSfT;
flat varying vec4 vSfPz;
float sfCierra(float f) { return smoothstep(0.0, 0.07, f) * smoothstep(0.19, 0.09, f); }
// 0 = ojo abierto, 1 = cerrado: un parpadeo cada 3 a 5 segundos, uno de cada tres doble. El color del iris corre el reloj,
// así dos trajes distintos no parpadean juntos.
float sfParpadeo() {
  float t = uSfT + dot(uSfPz[${PIEZAS.iris}].rgb, vec3(3.7, 5.3, 7.9)), c = floor(t / 4.0), a = fract(c * 0.618034);
  float f = t - c * 4.0 - a;
  return max(sfCierra(f), a > 0.66 ? sfCierra(f - 0.27) : 0.0);
}
#elif defined(SF_SUP)
attribute vec4 _sup;
varying vec4 vSfSup;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSfPos = (uSfDeq * vec4(position, 1.0)).xyz;
#ifdef SF_PIEZA
vSfPz = uSfPz[int(_pieza + 0.5)];
if (_parpado > 0.0) transformed.y -= _parpado * ${PARPADO} / uSfDeq[1][1] * sfParpadeo();
else if (_pieza == ${PIEZAS.ojos}.0 || _pieza == ${PIEZAS.iris}.0 || _pieza == ${PIEZAS.brillo_ojos}.0) transformed.z -= 0.006 / uSfDeq[1][1] * sfParpadeo();   // el ojo se hunde: el párpado cerrado no lo corta
#elif defined(SF_SUP)
vSfSup = _sup;
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_FRAG_DEF}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${GLSL_FRAG_MAIN}`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n#ifdef SF_SUP\nroughnessFactor = vSfSup.x; metalnessFactor = vSfSup.y;\n#endif\nmetalnessFactor = mix(metalnessFactor, 1.0, sfMet);\nroughnessFactor = mix(roughnessFactor, uSfAR, sfMet);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + GLSL_BORDE + 'totalEmissiveRadiance += sfEmis;\n#ifdef SF_SUP\ntotalEmissiveRadiance += vColor.rgb * vSfSup.z * 4.0 * (1.0 + uSfEn);\n#endif');
  };
  m.customProgramCacheKey = () => (o.piezas ? 'sf-skin-5p' : o.sup ? 'sf-skin-5s' : 'sf-skin-5');
  m.userData.sf = u;
  return m;
}

// Copia de un material de skin con algún uniform propio. Es el mismo programa: no compila nada.
function copiaDe(m, propios) {
  const datos = m.userData;
  m.userData = {};                    // clone() pasaría los uniforms por JSON
  const c = m.clone();
  m.userData = datos;
  c.defines = { ...m.defines };        // clone() los pierde, y sin SF_PIEZA los colores del traje se van
  c.onBeforeCompile = (sh) => { m.onBeforeCompile(sh); Object.assign(sh.uniforms, propios); };
  c.customProgramCacheKey = m.customProgramCacheKey;
  return c;
}

// Trajes con brillo (lava, neón, galaxia…): se encienden con las eliminaciones de quien los lleva. energizar se llama en cada
// cuadro con las que tiene; con la quinta queda al máximo, y cada una nueva da además un fogonazo que dura un par de segundos.
function hacerReactivo(u) {
  const en = { value: 0 }, copias = new Map();
  u.reactivo = { en, copias, elim: null, golpe: 0 };
  u.model.traverse((o) => {
    if (!o.isMesh || !o.material.userData?.sf) return;
    if (!copias.has(o.material)) { const m = o.material, c = copiaDe(m, { uSfEn: en }); c.userData = { sf: { ...m.userData.sf, uSfEn: en } }; copias.set(m, c); }
    o.material = copias.get(o.material);
  });
}
export function energizar(char, eliminaciones = 0, dt = 0) {
  const R = char.userData.reactivo;
  if (!R) return;
  if (R.elim !== null && eliminaciones > R.elim) R.golpe = 1;
  R.elim = eliminaciones;
  R.golpe = Math.max(0, R.golpe - dt / 2.2);
  R.en.value = Math.min(1, eliminaciones / 5) * 0.9 + 2.2 * R.golpe * R.golpe;
}

// Deshacer a un personaje (eliminacion.js): sus materiales se cambian por copias con su propio uSfDis, porque los de una
// skin los comparten todos los que la llevan. Es el mismo programa: no compila nada. Devuelve { poner(0..1), volver() }.
export function disolver(char) {
  const dis = { value: 0 }, antes = [], copias = new Map(), otros = [];
  char.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!m?.userData?.sf) { if (o.visible) otros.push(o); return; }
    if (!copias.has(m)) {
      copias.set(m, copiaDe(m, { uSfDis: dis }));
    }
    antes.push([o, m]);
    o.material = copias.get(m);
  });
  return {
    poner(k) { dis.value = k; for (const o of otros) o.visible = k < 0.5; },
    volver() { for (const [o, m] of antes) o.material = m; for (const c of copias.values()) c.dispose(); for (const o of otros) o.visible = true; },
  };
}

// Color (hex) de una zona del traje: el suyo, el que hereda de otra zona del traje, o el del héroe de siempre
function colorZona(look, z, vueltas = 0) {
  if (look[z]) return new THREE.Color(look[z]);
  const h = HEREDA[z];
  if (h && vueltas < 4 && (h[0] in COLORES || h[0] in HEREDA || h[0] === 'cuero')) {
    if (h[0] === 'cuero' ? look.cuero : tieneZona(look, h[0])) return colorZona(look, h[0], vueltas + 1).multiplyScalar(h[1] * h[1]);
  }
  if (!COLORES[z] && h && !COLORES[h[0]] && HEREDA[h[0]]) return colorZona(look, h[0], vueltas + 1);
  return new THREE.Color(COLORES[z] || (h && (COLORES[h[0]] ? COLORES[h[0]] : look.cuero || COLORES.correas)) || '#888888');
}
const tieneZona = (look, z) => !!look[z] || (!!HEREDA[z] && (HEREDA[z][0] === 'cuero' ? !!look.cuero : tieneZona(look, HEREDA[z][0])));

const _piel = new THREE.Color(PIEL), _gris = new THREE.Color().setRGB(GRIS, GRIS, GRIS, THREE.SRGBColorSpace);
const DE_PIEL = new Set(['cara', 'brazos', 'brazo_alto', 'manos', 'hombros']);

// Tabla de 64 vec4 para el shader: por cuánto se multiplica la textura en cada pieza y qué efectos lleva
function tablaPiezas(look) {
  const T = new Float32Array(MAX_PIEZAS * 4);
  for (let i = 0; i < MAX_PIEZAS; i++) T.set([1, 1, 1, 0], i * 4);
  const mascara = (ef, bit) => {
    if (!ef) return;
    const zs = new Set(ef.en ? ef.en.flatMap((z) => GRUPOS[z] || (ZONAS[z] ? [z] : [])) : Object.keys(ZONAS).filter((z) => z !== 'ojos'));
    if (bit === 1 && look.guantes) zs.delete('guantes');                    // los guantes con color propio no llevan el estampado de la camisa
    for (const z of zs) for (const p of ZONAS[z]) T[PIEZAS[p] * 4 + 3] += bit;
  };
  mascara(look.patron, 1); mascara(look.brillo, 2); mascara(look.acabado, 4);
  for (const z of Object.keys(ZONAS)) {
    const c = colorZona(look, z);
    for (const p of ZONAS[z]) { const b = DE_PIEL.has(p) ? _piel : _gris; T.set([c.r / b.r, c.g / b.g, c.b / b.b], PIEZAS[p] * 4); }
  }
  return T;
}

// ------------------------------------------------------------------------------------------------------------------
// Cachés: un material por (skin, material base, color), compartido entre todos los que usan esa skin
const cacheMat = new Map();
function cache(clave, crear) {
  if (!cacheMat.has(clave)) cacheMat.set(clave, crear());
  return cacheMat.get(clave);
}

// El GLB del héroe viene cuantizado (posiciones de -1 a 1 dentro de una caja fija): la escala real quedó dentro de las
// inversas de los huesos. deq lleva esas posiciones a metros en el espacio de la malla, que es donde están los patrones.
let deqHeroe = null;
function mallaHeroe() {
  let m = null;
  ASSETS.personaje?.traverse((o) => { if (!m && o.isSkinnedMesh) m = o; });
  return m;
}
function deqDe(malla) {
  const sk = malla.skeleton;
  // en reposo: inv(malla) · hueso · inversa(hueso) = la descuantización
  return new THREE.Matrix4().copy(malla.matrixWorld).invert().multiply(sk.bones[0].matrixWorld).multiply(sk.boneInverses[0]);
}

function materialTraje(traje, base, color) {
  const look = traje.look || {};
  return cache(`${traje.id}:${look.chalecoJugador ? color : ''}`, () => {
    if (!deqHeroe) { ASSETS.personaje.updateMatrixWorld(true); deqHeroe = deqDe(mallaHeroe()); }
    const l = look.chalecoJugador ? { ...look, chaleco: color } : look;
    return materialSkin(base, { deq: deqHeroe, ref: 0.72, piezas: tablaPiezas(l), patron: look.patron, brillo: look.brillo, acabado: look.acabado });
  });
}

// ------------------------------------------------------------------------------------------------------------------
// Cuerpo: qué malla, qué complexión y qué piezas se dibujan
const bases = new Map();   // 'm', 'f', 'robusto', 'fino' -> geometría completa
function geoBase(cual) {
  if (bases.has(cual)) return bases.get(cual);
  const m = mallaHeroe();
  let g = m?.geometry || null;
  if (cual !== 'm') {
    const n = ASSETS.cuerpos?.getObjectByName(cual === 'f' ? 'cuerpo_f' : `forma_${cual}`);
    let gn = null;
    n?.traverse((o) => { if (!gn && o.isMesh) gn = o.geometry; });
    if (!gn) return geoBase('m');           // no cargó cuerpos.glb: queda el de siempre
    if (cual === 'f') g = gn;
    else {                                   // mismas caras, otras posiciones
      const o = new THREE.BufferGeometry();
      for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
      o.setAttribute('position', gn.attributes.position);
      o.setIndex(g.index); o.name = cual;
      derivarDe(o, g, (I) => I);
      g = o;
    }
  }
  if (g) bases.set(cual, g);
  return g;
}

const armadas = new Map();
// Geometría con solo las piezas que se ven. fuera: Set de números de pieza; corte: la piel de la cabeza por encima no va;
// cortePelo: el pelo por encima no va. Comparte los vértices con la base: lo único nuevo es la lista de triángulos.
function geoArmada(cual, fuera, corte, cortePelo) {
  const clave = `${cual}|${[...fuera].sort((a, b) => a - b).join()}|${corte || ''}|${cortePelo ?? ''}`;
  if (armadas.has(clave)) return armadas.get(clave);
  const base = geoBase(cual);
  if (!base?.attributes._pieza) { armadas.set(clave, base); return base; }
  const n = base.attributes.position.count, sale = new Uint8Array(n), alto = new Uint8Array(n);
  const pz = base.attributes._pieza, pos = base.attributes.position, e = deqHeroe.elements, cara = PIEZAS.cara;
  const pelos = new Set(ZONAS.pelo.filter((p) => p.startsWith('pelo_')).map((p) => PIEZAS[p]));
  for (let i = 0; i < n; i++) {
    const p = Math.round(pz.getX(i));
    if (fuera.has(p)) sale[i] = 1;
    else if ((corte && p === cara) || (cortePelo != null && pelos.has(p))) {
      const y = pos.getY(i) * e[5] + e[13];
      if (p === cara) {                       // del cuello queda solo la columna: la mandíbula y la nuca asomarían por debajo
        const x = pos.getX(i) * e[0] + e[12], z = pos.getZ(i) * e[10] + e[14];
        if (y > corte || (y > corte - 0.110 && Math.hypot(x, z + 0.004) > 0.076)) alto[i] = 1;
      } else if (y > cortePelo) alto[i] = 1;
    }
  }
  const filtrar = (I) => {
    const J = new I.constructor(I.length); let k = 0;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2];
      if (sale[a] || (pz.getX(a) === cara ? alto[a] || alto[b] || alto[c] : alto[a] && alto[b] && alto[c])) continue;
      J[k++] = a; J[k++] = b; J[k++] = c;
    }
    return J.slice(0, k);
  };
  const g = new THREE.BufferGeometry();
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  g.setIndex(new THREE.BufferAttribute(filtrar(base.index.array), 1));
  g.name = clave.split('|')[0];
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  derivarDe(g, geoBase(cual === 'f' ? 'f' : 'm'), filtrar);
  armadas.set(clave, g);
  return g;
}

// Qué piezas esconde un traje y con qué cuerpo va
export function armadoDe(look = {}) {
  const cuerpo = look.cuerpo === 'f' ? 'f' : 'm';
  const cual = cuerpo === 'f' ? 'f' : ['robusto', 'fino'].includes(look.complexion) ? look.complexion : 'm';
  const accs = Object.keys(look.acc || {});
  const cabeza = accs.some((k) => k.startsWith('cab_')), sombrero = accs.find((k) => SOMBREROS.has(k));
  const fuera = new Set(), saca = (n) => { for (const p of CONJUNTOS[n] || [n]) if (p in PIEZAS) fuera.add(PIEZAS[p]); };
  for (const n of look.ocultar || []) saca(n);
  for (const r in look.ropa || {}) (PRENDAS[r] || []).forEach(saca);
  // peinado: el del traje, o el primero del cuerpo; null = rapado
  const alto = sombrero ? ALTO_PELO[sombrero] : null;
  let pelo = look.peinado === undefined ? (sombrero && cuerpo === 'm' ? null : PEINADOS[cuerpo][0]) : look.peinado;
  if (cabeza || alto === 0) pelo = null;
  for (const p of ZONAS.pelo) if (p.startsWith('pelo_') && p !== `pelo_${pelo}`) saca(p);
  if (pelo !== 'cola') saca('coletero');
  if (pelo !== 'trenza') saca('coletero_trenza');
  if (sombrero || cabeza || cuerpo === 'f') { if (!(look.mostrar || []).includes('antiparras')) saca('antiparras'); }
  if (cabeza) CABEZA.forEach(saca);
  if (!look.barba || cabeza) saca('barba');
  if (!look.panuelo || cabeza) saca('panuelo');
  // mangas: 'cortas' (como viene), 'largas' (color de look.manga, o el de la camisa) o 'sin' (musculosa)
  const mangas = look.mangas || 'cortas';
  if (mangas !== 'cortas') { saca('mangas'); saca('bocamangas'); }
  if (mangas !== 'largas') { saca('mangas_largas'); saca('punos'); } else saca('brazo_alto');
  if (mangas !== 'sin') { saca('hombros'); saca('sisas'); }
  return { cuerpo, cual, fuera, corte: cabeza ? CORTE_CABEZA : 0, cortePelo: pelo && alto ? alto : null, medidas: MEDIDAS[cual] };
}

// ------------------------------------------------------------------------------------------------------------------
// Prendas con piel (ropa.glb): el nodo ropa_<nombre> (o ropa_<nombre>_f / _robusto / _fino si existe) se dibuja con los
// huesos del personaje y las inversas PROPIAS de la prenda (traen su escala). Los colores van por pieza: prenda_a, prenda_b,
// prenda_c y prenda_metal (o por material A, B, C, Metal si la prenda no trae el atributo de pieza).
const esqPrenda = new WeakMap(); // esqueleto del personaje -> Map(prenda -> esqueleto con sus inversas)
function ponerPrenda(u, nombre, traje, colores = {}, cual) {
  const src = ASSETS.ropa?.getObjectByName(`ropa_${nombre}_${cual}`) || ASSETS.ropa?.getObjectByName(`ropa_${nombre}`);
  if (!src) return;
  let cuerpo = null;
  u.model.traverse((o) => { if (!cuerpo && o.isSkinnedMesh && !o.userData.esAcc) cuerpo = o; });
  src.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const mat = cache(`ropa:${traje.id}:${nombre}:${o.material.name}`, () => materialPrenda(o, traje, colores));
    const m = new THREE.SkinnedMesh(o.geometry, mat);
    m.name = src.name;
    let porEsq = esqPrenda.get(cuerpo.skeleton);
    if (!porEsq) esqPrenda.set(cuerpo.skeleton, porEsq = new Map());
    let esq = porEsq.get(o.skeleton);
    if (!esq) {
      const huesos = o.skeleton.bones.map((b) => u.model.getObjectByName(b.name));
      if (huesos.some((h) => !h)) { console.warn('La prenda', nombre, 'tiene un hueso que el personaje no'); return; }
      const igual = huesos.length === cuerpo.skeleton.bones.length && huesos.every((h, i) => h === cuerpo.skeleton.bones[i]) &&
        o.skeleton.boneInverses.every((x, i) => x.elements.every((e, k) => Math.abs(e - cuerpo.skeleton.boneInverses[i].elements[k]) < 1e-5));
      esq = igual ? cuerpo.skeleton : new THREE.Skeleton(huesos, o.skeleton.boneInverses); // misma caja que el héroe: comparten huesos ya calculados
      porEsq.set(o.skeleton, esq);
    }
    cuerpo.parent.add(m);
    m.bind(esq, o.bindMatrix);
    m.boundingSphere = cuerpo.boundingSphere;
    m.castShadow = m.receiveShadow = true;
    m.userData.esAcc = true;
    u.accs.push(m);
  });
}
function materialPrenda(o, traje, colores) {
  const look = traje.look || {}, enPrenda = (ef) => (ef && (!ef.en || ef.en.includes('prenda')) ? ef : null);
  const ef = { patron: enPrenda(look.patron), brillo: enPrenda(look.brillo), acabado: enPrenda(look.acabado) };
  if (o.material.envMap == null) o.material.envMap = ASSETS.personaje && mallaHeroe()?.material.envMap;
  if (!o.geometry.attributes._pieza) {
    const m = materialSkin(o.material, { ref: 0.72, ...(o.material.name === 'A' ? ef : {}) });
    if (colores[o.material.name]) m.color.set(colores[o.material.name]);
    return m;
  }
  const T = new Float32Array(MAX_PIEZAS * 4).fill(1);
  for (let i = 0; i < MAX_PIEZAS; i++) T[i * 4 + 3] = 0;
  const DEF = { prenda_a: 'A', prenda_b: 'B', prenda_c: 'C', prenda_metal: 'Metal', placa_a: 'A', placa_b: 'B' };
  for (const [p, k] of Object.entries(DEF)) {
    const c = new THREE.Color(colores[k] || (k === 'Metal' ? COLORES.metal : colores.A || '#888888'));
    T.set([c.r / _gris.r, c.g / _gris.g, c.b / _gris.b, 0], PIEZAS[p] * 4);
  }
  T[PIEZAS.prenda_a * 4 + 3] = T[PIEZAS.placa_a * 4 + 3] = (ef.patron ? 1 : 0) + (ef.brillo ? 2 : 0) + (ef.acabado ? 4 : 0);
  o.updateWorldMatrix(true, false);
  return materialSkin(o.material, { deq: deqDe(o), ref: 0.72, piezas: T, ...ef });
}

// la luz de un accesorio también se multiplica por el color de cada vértice (COLOR_0), como el color de la ranura
function luzPorVertice(m) {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); };
  m.customProgramCacheKey = () => 'sf-luz-vertice';
}

// material de un accesorio / mochila / pico de skins.glb: color por nombre de material + efectos en el material A
function materialAcc(base, clave, colores = {}, efectos = {}) {
  return cache(`acc:${clave}:${base.name}:${base.vertexColors}`, () => {      // vertexColors: COLOR_0 (sombras y desgaste) multiplica el color
    const n = base.name;
    const color = colores[n];
    const enA = n === 'A' && (efectos.patron || efectos.brillo || efectos.acabado);
    const m = enA ? materialSkin(base, { ref: 0.8, patron: efectos.patron, brillo: efectos.brillo, acabado: efectos.acabado }) : base.clone();
    if (color) m.color.set(color);
    if (n === 'Luz') { m.emissive = new THREE.Color(color || base.color); m.emissiveIntensity = 2.2; m.toneMapped = true; if (m.vertexColors) luzPorVertice(m); }
    if (n === 'Vidrio') { m.roughness = 0.08; m.metalness = 0.6; m.envMapIntensity = 1.2; }
    if (n === 'Metal') { m.metalness = 0.95; m.roughness = Math.min(m.roughness, 0.35); }
    if (n === 'Ojo' && !color) m.color.set('#f4f4f0');
    return m;
  });
}

let envSkins = null;
let inversas = null; // nombre de hueso -> inversa de su pose de reposo (en el espacio del glTF del héroe)
export function prepararSkins(renderer) {
  if (!envSkins && renderer) {
    // el mismo reflejo de estudio que usa el héroe (rig.js setRigEnv) para que el metal y los visores brillen
    ASSETS.personaje?.traverse((o) => { if (!envSkins && o.isMesh && o.material?.envMap) envSkins = o.material.envMap; });
  }
}
function inversaDe(hueso) {
  if (!inversas) {
    inversas = {};
    ASSETS.personaje?.updateMatrixWorld(true);
  }
  if (!inversas[hueso]) {
    const b = ASSETS.personaje?.getObjectByName(hueso);
    inversas[hueso] = b ? b.matrixWorld.clone().invert() : new THREE.Matrix4();
  }
  return inversas[hueso];
}

// copia un nodo de accesorios.glb o skins.glb con los materiales de la skin
function clonarNodo(nombre, clave, colores, efectos) {
  const src = nodoAcc(nombre);
  if (!src) return null;
  const obj = src.clone(true);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map((mm) => materialAcc(mm, clave, colores, efectos)) : materialAcc(o.material, clave, colores, efectos);
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return obj;
}

const _med = new THREE.Matrix4();
function colgar(u, nombreNodo, clave, colores, efectos, medidas, partes) {
  let obj = clonarNodo(nombreNodo, clave, colores, efectos);
  if (!obj) return;
  const nh = huesoDe(nombreNodo), hueso = u.model.getObjectByName(nh);
  if (!hueso) return;
  if (esColgante(nombreNodo)) { obj = ablandar(obj, nombreNodo); u.blandos.push(obj); }  // capas, colas…: se mueven solas
  obj.matrixAutoUpdate = false;
  obj.matrix.copy(obj.matrix.clone().compose(obj.position, obj.quaternion, obj.scale));
  if (/^acc_mochila_/.test(nombreNodo)) obj.matrix.premultiply(_med.makeTranslation(0, 0, medidas.espalda));      // en reposo la espalda da a -Z
  obj.matrix.premultiply(inversaDe(nh));
  const k = nh === 'Head' ? medidas.cabeza : /Arm|Hand/.test(nh) ? medidas.brazo : 1;
  if (k !== 1) obj.matrix.premultiply(_med.makeScale(k, k, k));                                 // crece desde el hueso
  if (!u.blandos.includes(obj)) { obj.userData = { hueso: nh }; partes.push(obj); return; }     // rígido: va con los demás (atarFundidos)
  hueso.add(obj);
  obj.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  u.accs.push(obj);
}

// ------------------------------------------------------------------------------------------------------------------
// Accesorios fundidos (fundirAcc.js): los rígidos de un personaje son una sola malla. La geometría se arma una vez por conjunto
// y la comparten todos los que lo llevan; el material es uno solo para todo lo que tiene los mismos efectos.
const fundidas = new Map(), MAX_FUNDIDAS = 80;
const firma = (ef) => JSON.stringify([ef.patron, ef.brillo, ef.acabado].map((x) => x || 0));
function materialFundido(ef) {
  return cache(`fundido:${firma(ef)}`, () => {
    let env = null;
    for (const n of ['accesorios', 'skins', 'personaje']) ASSETS[n]?.traverse((o) => { if (!env && o.isMesh && o.material.envMap) env = o.material; });
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMap: env?.envMap || null, envMapIntensity: env?.envMapIntensity ?? 1 });
    m.name = 'AccFundido';
    return materialSkin(m, { ref: 0.8, deq: deqHeroe, sup: true, ...ef });
  });
}
// grupos: [{ clave, ef, partes }]; cada parte es un objeto con la matriz que lo cuelga de su hueso (userData.hueso)
function atarFundidos(u, grupos) {
  let cuerpo = null;
  u.model.traverse((o) => { if (!cuerpo && o.isSkinnedMesh && !o.userData.esAcc) cuerpo = o; });
  const sk = cuerpo.skeleton, juntos = new Map(), cabe = fundidas.size < MAX_FUNDIDAS;   // con muchas combinaciones guardadas, la mochila va aparte
  for (const g of grupos) {
    if (!g.partes.length) continue;
    const f = cabe ? firma(g.ef) : g.clave, x = juntos.get(f);
    if (x) { x.clave += '+' + g.clave; x.partes.push(...g.partes); } else juntos.set(f, { ...g, partes: [...g.partes] });
  }
  for (const { clave, ef, partes } of juntos.values()) {
    if (!fundidas.has(clave)) {
      const g = juntarPartes(partes.map((obj) => {
        const hueso = sk.bones.findIndex((b) => b.name === obj.userData.hueso);
        return { obj, hueso, base: cuerpo.bindMatrix.clone().invert().multiply(sk.boneInverses[hueso].clone().invert()) };
      }), ef);
      g.name = 'acc_' + clave;
      fundidas.set(clave, g);
    }
    const m = new THREE.SkinnedMesh(fundidas.get(clave), materialFundido(ef));
    m.name = 'acc_fundido';
    cuerpo.parent.add(m);
    m.bind(sk, cuerpo.bindMatrix);
    m.boundingSphere = cuerpo.boundingSphere;
    m.castShadow = m.receiveShadow = true;
    u.accs.push(m);
  }
}

// ------------------------------------------------------------------------------------------------------------------
// Vestir un personaje del esqueleto (createRigCharacter). sk = { personaje, mochila, pico, planeador, envoltorio }
export function vestir(root, sk, color = '#ffffff') {
  const u = root.userData;
  if (!u?.rig) return;
  sk = { ...EQUIPO_INICIAL, ...(sk || {}) };
  const visto = { ...sk };
  delete visto.bailes; // los bailes no cambian cómo se ve
  const clave = JSON.stringify(visto) + color;
  if (u.vestido === clave) return;
  u.vestido = clave;
  u.sk = sk;
  u.colorJugador = color;
  for (const a of u.accs || []) { a.parent?.remove(a); soltarColgante(a); }
  for (const c of u.reactivo?.copias.values() || []) c.dispose();
  u.reactivo = null;
  u.accs = []; u.blandos = [];

  const traje = SKIN[sk.personaje]?.tipo === 'personaje' ? SKIN[sk.personaje] : SKIN.recluta;
  const look = traje.look || {};
  const armado = armadoDe(look);
  u.model.traverse((o) => {
    if (!o.isSkinnedMesh || o.userData.esAcc) return;
    const base = o.userData.sfBase || (o.userData.sfBase = materialOriginal(o.material));
    o.material = materialTraje(traje, base, color);
    o.geometry = geoArmada(armado.cual, armado.fuera, armado.corte, armado.cortePelo);
  });
  const moch = sk.mochila && SKIN[sk.mochila]?.tipo === 'mochila' ? SKIN[sk.mochila] : null;
  const efectosAcc = {
    patron: look.patron?.en?.includes('acc') ? look.patron : null,
    brillo: look.brillo?.en?.includes('acc') ? look.brillo : null,
    acabado: look.acabado?.en?.includes('acc') ? look.acabado : null,
  };
  const delTraje = [], deMochila = [];
  for (const [id, colores] of Object.entries(look.acc || {})) {
    if (moch && /^(espalda|lumbar)_/.test(id)) continue;      // lo que el traje lleva en la espalda le deja el lugar a la mochila
    const lados = nodoAcc(`acc_${id}`) ? [`acc_${id}`] : [`acc_${id}_L`, `acc_${id}_R`].filter(nodoAcc);        // puede ir de un solo lado
    for (const n of lados) colgar(u, n, `${traje.id}:${id}`, colores, efectosAcc, armado.medidas, delTraje);
  }
  for (const [id, colores] of Object.entries(look.ropa || {})) ponerPrenda(u, id, traje, colores, armado.cual);
  // mochila
  const efMoch = { patron: moch?.patron || null, brillo: moch?.brillo || null, acabado: moch?.acabado || null };
  if (moch) colgar(u, `acc_${moch.modelo}`, `moch:${moch.id}`, moch.colores, efMoch, armado.medidas, deMochila);
  atarFundidos(u, [{ clave: `${traje.id}${moch ? '*' : ''}`, ef: efectosAcc, partes: delTraje }, { clave: `${moch?.id}@${armado.cual}`, ef: efMoch, partes: deMochila }]);
  for (const a of u.accs) a.traverse((o) => { if (o.isMesh) o.userData.esAcc = true; }); // (lo blando también es SkinnedMesh)
  if (look.brillo) hacerReactivo(u);
  // paracaídas
  pintarParacaidas(u, sk.planeador, color);
  // el pico y el envoltorio se aplican al poner algo en la mano (models.js setHeld lee u.sk)
}

// el material original del héroe (antes de vestirlo) para poder cambiar de skin sin acumular cambios
const originales = new Map();
function materialOriginal(m) {
  let o = null;
  ASSETS.personaje.traverse((x) => { if (!o && x.isMesh && x.material.name === m.name) o = x.material; });
  if (o && !originales.has(m.name)) originales.set(m.name, o);
  return originales.get(m.name) || m;
}

function pintarParacaidas(u, id, color) {
  const para = u.para?.obj;
  if (!para) return;
  const pl = SKIN[id]?.tipo === 'planeador' ? SKIN[id] : SKIN.clasico;
  para.traverse((o) => {
    if (!o.isMesh) return;
    const base = o.userData.sfBase || (o.userData.sfBase = o.material);
    const n = base.name;
    if (n !== 'Tela' && n !== 'TelaClara') return;
    o.material = cache(`para:${pl.id}:${n}:${pl.tela ? '' : color}`, () => {
      const efectos = n === 'Tela' || pl.brillo?.tipo === 'galaxia' || pl.brillo?.tipo === 'holo';
      const m = efectos && (pl.patron || pl.brillo) ? materialSkin(base, { ref: 0.85, patron: pl.patron, brillo: pl.brillo }) : base.clone();
      m.color.set(pl.tela ? pl.tela[n] : n === 'Tela' ? color : base.color.getHex());
      return m;
    });
  });
}

// Pico para la mano: modelo de skins.glb o el de armas.glb con su acabado. Devuelve un Object3D o null.
export function modeloPico(id) {
  const s = SKIN[id]?.tipo === 'pico' ? SKIN[id] : null;
  if (!s || s.id === 'pico') return null;
  if (s.modelo) return clonarNodo(s.modelo, `pico:${s.id}`, s.colores, { brillo: s.brillo, acabado: s.acabado, patron: s.patron });
  const src = ASSETS.armas?.getObjectByName('pico');
  if (!src) return null;
  const obj = src.clone(true);
  obj.position.set(0, 0, 0);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.material = cache(`picoarma:${s.id}:${o.material.name}`, () => materialSkin(o.material, { ref: 0.45, brillo: s.brillo, acabado: s.acabado, patron: s.patron }));
  });
  return obj;
}

// Envoltorio: cambia los materiales de la carrocería del arma (Arma_*) por la versión con el envoltorio
export function envolver(obj, id) {
  const s = SKIN[id]?.tipo === 'envoltorio' ? SKIN[id] : null;
  if (!s || !obj) return obj;
  obj.traverse((o) => {
    if (!o.isMesh || !o.material?.name?.startsWith('Arma_')) return;
    o.material = cache(`env:${s.id}:${o.material.name}`, () => materialSkin(o.material, { ref: 0.42, patron: s.patron, brillo: s.brillo, acabado: s.acabado }));
  });
  return obj;
}

// Para las miniaturas y la vitrina: la mochila sola
export function modeloMochila(id) {
  const s = SKIN[id];
  return s ? clonarNodo(`acc_${s.modelo}`, `moch:${s.id}`, s.colores, { patron: s.patron, brillo: s.brillo, acabado: s.acabado }) : null;
}
