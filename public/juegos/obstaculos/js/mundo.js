// Dibuja un recorrido: el cielo, lo que hay abajo y alrededor, las piezas quietas (pocas mallas por tramo), las que se
// mueven (una malla cada una, acomodada con la misma cuenta que usa la física) y los efectos (papelitos, polvo, sombras).
//
//   const W = crearMundoVisual({ renderer, modelos, calidad });
//   W.armar(R, M)              R: recorridos.js, M: fisica.js
//   W.actualizar(t, dt, camara, foco)     t: segundos de carrera; foco: a quién sigue la luz
//   W.romper(i) · W.papelitos(x, y, z, n) · W.polvo(x, y, z, fuerza) · W.soltar()
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEMAS, COLOR_GALLETA } from './temas.js';
import { Molde, materialPista, materialAdorno, U } from './materiales.js';
import { ponerCuerpo } from './fisica.js';
import { azar, mareaEn, memoEn } from './recorridos.js';
import { dibujo, tapado } from './dibujos.js';

const TROZO = 42;                       // metros de recorrido por malla: lo que queda afuera de la pantalla no se dibuja
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const CERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** Geometrías de tropezon.glb: { nombre: BufferGeometry } en el espacio del modelo. */
export function leerModelos(escena) {
  const out = {};
  escena.updateMatrixWorld(true);
  for (const o of escena.children) {
    const l = [], inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
    // el nodo de meshopt trae la escala con la que se guardaron los vértices: se aplica; el lugar en la lámina, no
    const lugar = new THREE.Matrix4().makeTranslation(-o.position.x * 0, 0, 0);
    o.traverse((x) => {
      if (!x.isMesh) return;
      const g = x.geometry.clone(), m = x === o ? new THREE.Matrix4().compose(o.position, o.quaternion, o.scale) : lugar.multiplyMatrices(inv, x.matrixWorld);
      const pos = x.geometry.attributes.position, n = pos.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), nor = x.geometry.attributes.normal, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); P.set([v.x, v.y, v.z], i * 3); v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], i * 3); }
      const h = new THREE.BufferGeometry();
      h.setAttribute('position', new THREE.BufferAttribute(P, 3)); h.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      const c = g.attributes.color, C = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) C.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
      h.setAttribute('color', new THREE.BufferAttribute(C, 3)); h.setIndex(g.index);
      l.push(h);
    });
    if (l.length) { out[o.name] = l.length > 1 ? mergeGeometries(l) : l[0]; out[o.name].computeBoundingSphere(); out[o.name].computeBoundingBox(); }
  }
  return out;
}

// ---------- cielo y fondo ----------
function crearCielo(T) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { a: { value: new THREE.Color(T.cielo[0]) }, b: { value: new THREE.Color(T.cielo[1]) }, c: { value: new THREE.Color(T.cielo[2]) }, sol: { value: new THREE.Vector3(...T.sol[2]).normalize() }, cs: { value: new THREE.Color(T.sol[0]) }, est: { value: T.estrellas ? 1 : 0 }, nie: { value: new THREE.Color(T.niebla[0]) } },
    vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 a, b, c, sol, cs, nie; uniform float est; varying vec3 d;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 n = normalize(d); float y = n.y;
        vec3 k = mix(c, b, smoothstep(-0.02, 0.28, y)); k = mix(k, a, smoothstep(0.22, 0.85, y)); k = mix(nie, k, smoothstep(-0.01, 0.09, y));
        float s = max(dot(n, sol), 0.0);
        k += cs * (pow(s, 900.0) * 1.6 + pow(s, 24.0) * 0.16 + pow(s, 5.0) * 0.08);
        if (est > 0.5 && y > 0.02) { vec2 q = n.xz / (y + 0.25) * 26.0; vec2 i = floor(q); float r = h2(i); vec2 o = fract(q) - 0.5 - (vec2(h2(i + 3.1), h2(i + 7.7)) - 0.5) * 0.7; k += step(0.86, r) * smoothstep(0.09, 0.0, length(o)) * (r - 0.8) * 5.0; }
        gl_FragColor = vec4(k, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m);
  o.frustumCulled = false; o.renderOrder = -10;
  return o;
}
const FONDO = {
  pasto: 'float f = ruido(p * 0.035) * 0.6 + ruido(p * 0.13) * 0.4; k = mix(c2, c1, smoothstep(0.3, 0.6, f)); k = mix(k, c3, smoothstep(0.66, 0.72, ruido(p * 0.09 + 9.0)) * 0.7);',
  arena: 'float f = ruido(p * 0.03); k = mix(c2, c1, f); k = mix(k, c3, smoothstep(0.55, 0.95, sin(p.y * 0.35 + ruido(p * 0.05) * 9.0) * 0.5 + 0.5) * 0.45);',
  nieve: 'float f = ruido(p * 0.03) * 0.7 + ruido(p * 0.11) * 0.3; k = mix(c2, c1, smoothstep(0.25, 0.7, f)); k += smoothstep(0.985, 1.0, azar(floor(p * 3.0))) * 0.25;',
  agua: `vec2 q = p * 0.11; float f = ruido(q + vec2(uT * 0.25, uT * 0.1)) + ruido(q * 1.9 - vec2(uT * 0.2, -uT * 0.16)) * 0.5; k = mix(c2, c1, smoothstep(0.45, 1.05, f));
    float o = abs(ruido(q * 1.4 + vec2(uT * 0.18, 0.0)) - ruido(q * 1.4 + vec2(0.0, uT * 0.15) + 5.0)); k = mix(k, c3, smoothstep(0.05, 0.0, o) * 0.55);`,
  caramelo: 'vec2 q = p * 0.06; float f = ruido(q + vec2(uT * 0.06, 0.0)) + 0.5 * ruido(q * 2.3 - vec2(0.0, uT * 0.05)); k = mix(c2, c1, smoothstep(0.3, 1.1, f)); k = mix(k, c3, smoothstep(0.97, 1.12, f) * 0.8);',
  grilla: 'vec2 q = abs(fract(p / 7.0) - 0.5), w = fwidth(p / 7.0) * 1.2; float l = max(smoothstep(0.5 - 0.02 - w.x, 0.5, q.x), smoothstep(0.5 - 0.02 - w.y, 0.5, q.y)); float o = sin(length(p) * 0.09 - uT * 1.6) * 0.5 + 0.5; k = c1 + mix(c2, c3, o) * l * (0.35 + 0.65 * o);',
  mantel: 'vec2 q = step(0.5, fract(p / 26.0)); float s = q.x + q.y; k = s > 1.5 ? c1 : s > 0.5 ? mix(c1, c2, 0.5) : c2; k *= 0.96 + 0.04 * step(0.5, fract((p.x + p.y) * 0.7));',
};
function crearFondo(T) {
  const A = T.abajo;
  const m = new THREE.ShaderMaterial({
    fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { c1: { value: new THREE.Color(A.c1) }, c2: { value: new THREE.Color(A.c2) }, c3: { value: new THREE.Color(A.c3) } }]),
    vertexShader: 'varying vec2 vP; varying float vFogDepth; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; vec4 v = viewMatrix * w; vFogDepth = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform vec3 c1, c2, c3, fogColor; uniform float uT, fogNear, fogFar; varying vec2 vP; varying float vFogDepth;
      float azar(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
      float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vP; vec3 k; ${FONDO[A.tipo]} k = mix(k, fogColor, smoothstep(fogNear, fogFar, vFogDepth)); gl_FragColor = vec4(k, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.uniforms.uT = U.uT;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), m);
  o.frustumCulled = false; o.renderOrder = -5;
  return o;
}

export function crearMundoVisual({ renderer, modelos, calidad }) {
  const escena = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(), sol = new THREE.DirectionalLight();
  escena.add(hemi, sol, sol.target);
  let mats = null, grupo = null, T = null, R = null, M = null, moviles = [], galletas = null, cielo = null, fondo = null, flotan = [], envs = new Map(), corona = null, hayAire = null;
  let deTema = null, fondo0 = 0;

  function materiales() {
    if (mats && mats.alta === calidad.nivel.pbr) return;
    for (const m of Object.values(mats || {})) m.dispose?.();
    const alta = calidad.nivel.pbr;
    mats = { alta, pista: materialPista({ alta }), adorno: materialAdorno({ alta }), gente: materialAdorno({ alta, salta: true }) };
  }
  // el reflejo del ambiente sale del mismo cielo
  function ambiente(id) {
    if (!calidad.nivel.pbr) { escena.environment = null; return; }
    if (!envs.has(id)) {
      const e = new THREE.Scene(), t = TEMAS[id], c = crearCielo(t);
      c.scale.setScalar(50); c.material.vertexShader = 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
      e.add(c);
      const piso = new THREE.Mesh(new THREE.CircleGeometry(48, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: t.hemi[1] })); piso.position.y = -3; e.add(piso);
      const p = new THREE.PMREMGenerator(renderer); envs.set(id, p.fromScene(e, 0.03, 0.1, 200).texture); p.dispose();
    }
    escena.environment = envs.get(id); escena.environmentIntensity = 0.85;
  }

  function soltar() {
    if (!grupo) return;
    escena.remove(grupo);
    const de = new Set(Object.values(modelos));
    grupo.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !de.has(o.geometry) && !o.userData.comun) o.geometry.dispose(); });
    fondo?.material.dispose(); cielo?.material.dispose();
    grupo = null; moviles = []; galletas = null; flotan = []; corona = null; memo = null;
  }
  function instancias(nombre, lista, material = mats.adorno, geo = modelos[nombre]) {
    if (!geo || !lista.length) return null;
    const o = new THREE.InstancedMesh(geo, material, lista.length);
    lista.forEach((m, i) => o.setMatrixAt(i, m));
    o.computeBoundingSphere();
    grupo.add(o);
    return o;
  }
  const lugar = (p, ry = 0, s = 1, rx = 0) => new THREE.Matrix4().compose(_p.set(...p), _q.setFromEuler(_e.set(rx, ry, 0, 'YXZ')), Array.isArray(s) ? _s.set(...s) : _s.setScalar(s));

  /** sinTodo: solo el cielo y lo de alrededor (menú, resultados y podio) */
  function armar(r, m, { alrededor = true } = {}) {
    soltar();
    materiales();
    R = r; M = m; T = TEMAS[r.tema]; deTema = r.tema;
    grupo = new THREE.Group(); escena.add(grupo);
    U.uBrilla.value = T.brilla || 0; U.uFiesta.value = 0;
    hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); hemi.intensity = T.hemi[2] * (calidad.nivel.pbr ? 0.75 : 1.35);
    sol.color.set(T.sol[0]); sol.intensity = T.sol[1] * (calidad.nivel.pbr ? 1 : 0.95);
    escena.fog = new THREE.Fog(T.niebla[0], T.niebla[1] * calidad.nivel.lejos, T.niebla[2] * calidad.nivel.lejos);
    grupo.add(cielo = crearCielo(T), fondo = crearFondo(T));
    ambiente(r.tema);
    sombras();
    let y0 = 0; for (const n of R.ruta) y0 = Math.min(y0, n[1]);
    if (R.id === 'merienda') y0 = -27;
    fondo.position.y = fondo0 = y0 + T.abajo.alto;

    // piezas quietas, en trozos a lo largo
    const trozos = new Map(), fijo = (q, z) => { const k = Math.floor(z / TROZO); if (!trozos.has(k)) trozos.set(k, new Molde()); return trozos.get(k); };
    const galletitas = [];
    R.cuerpos.forEach((b, i) => {
      const lp = b.p || [0, 0, 0];
      if (b.galletita !== undefined) { galletitas.push(i); return; }
      if (!b.mov && b.cae === undefined && !b.puerta && !b.goma) { for (const q of b.partes) fijo(q, q.p[2] + lp[2]).parte(q, T.pal, lp); return; }
      let geo = null, extra = null;
      if (b.modelo) geo = modelos[b.modelo];
      if (!geo) { const g = new Molde(); if (b.gajo) g.sector(b.gajo, 1.2, T.pal, b.partes[0].c); else for (const q of b.partes) g.parte(q, T.pal); geo = g.listo(); }
      const o = new THREE.Mesh(geo, b.modelo ? mats.adorno : mats.pista);
      o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true;
      o.frustumCulled = !(b.cae !== undefined);
      grupo.add(o);
      if (extra) o.add(extra);
      moviles.push({ i, o, b, lado: b.modelo === 'puno' && b.lado < 0 ? Math.PI : 0, cayo: 0, rota: 0, golpe: 0, x: lp[0], z: lp[2] });
    });
    for (const g of trozos.values()) { const o = new THREE.Mesh(g.listo(), mats.pista); o.castShadow = o.receiveShadow = true; grupo.add(o); }
    if (galletitas.length) armarGalletas(galletitas);
    adornos();
    if (R.memo) armarMemo();
    if (alrededor) alrededores(y0);
    aire();
    grupo.traverse((o) => { if (o.isMesh && !o.userData.sinSombra && o !== cielo && o !== fondo) { o.castShadow = !o.userData.lejos; o.receiveShadow = true; } });
  }

  // adornos que vienen con el recorrido: banderas, arcos, tribunas, pórticos…
  function adornos() {
    const por = {}, sumar = (n, m) => (por[n] ||= []).push(m), gente = [];
    const postes = new Molde();
    for (const d of R.deco) {
      if (d.m === 'portico') {
        // dos patas y un travesaño del que cuelga el martillo o la prensa
        const [x, y, z] = d.p, w = d.w / 2;
        for (const s of [-1, 1]) {
          postes.parte({ f: 'cilindro', p: [x + s * w, y + d.h / 2 - 5, z], d: [d.ancho ? 0.45 : 0.36, d.h + 10.6], c: 'poste', pat: 'anillosV', c2: 'blanco', b: 0.1 }, T.pal);
          postes.parte({ f: 'esfera', p: [x + s * w, y + d.h + 0.5, z], d: [0.62], c: 'acento' }, T.pal);
        }
        postes.parte({ f: 'cilindro', p: [x, y + d.h + 0.35, z], d: [d.ancho ? 0.5 : 0.34, d.w], r: [0, 0, Math.PI / 2], c: 'poste', pat: 'anillos', c2: 'blanco', b: 0.1 }, T.pal);
        continue;
      }
      if (d.m === 'pochoclo_oro') { corona = new THREE.Mesh(modelos.pochoclo_oro, mats.adorno); corona.position.set(d.p[0], d.p[1] + 3, d.p[2]); corona.scale.setScalar(1.7); grupo.add(corona); continue; }
      if (d.m === 'veleta') { const o = new THREE.Mesh(modelos.veleta, mats.adorno); o.position.set(...d.p); grupo.add(o); flotan.push({ o, y: d.p[1], gira: 0.8 }); continue; }
      sumar(d.m, lugar(d.p, d.r, d.s || 1));
      if (d.m.startsWith('arco')) cartel(d);
      if (d.m === 'tribuna') for (let f = 0; f < 3; f++) for (let k = 0; k < 9; k++) gente.push(lugar([d.p[0] + (k - 4) * 2 + (f % 2) * 0.7, d.p[1] + 1.05 + f * 1.05, d.p[2] - 1.2 - f * 1.7], (k % 3 - 1) * 0.15, 0.72));
    }
    if (postes.cuantos) grupo.add(new THREE.Mesh(postes.listo(), mats.pista));
    for (const [n, l] of Object.entries(por)) instancias(n, l);
    if (gente.length) { const o = instancias('hincha', gente, mats.gente); if (o) o.frustumCulled = false; }
    if (R.id === 'calesita') {
      // la gente mira desde un anillo alrededor
      const l = []; for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2, r = 21 + (k % 2) * 1.6; l.push(lugar([Math.cos(a) * r, -1.2 + (k % 2) * 0.8, Math.sin(a) * r], Math.atan2(-Math.cos(a), -Math.sin(a)), 1)); }
      instancias('hincha', l, mats.gente);
      const g = new Molde(); g.parte({ f: 'cilindro', p: [0, -8, 0], d: [3.1, 14], c: 'acento2', pat: 'anillosV', c2: 'blanco', b: 0.2 }, T.pal);
      for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2, r = 21.6; g.parte({ f: 'caja', p: [Math.cos(a) * r, -1.9 - (k % 2) * 0.2, Math.sin(a) * r], d: [5.4, 1.1, 5], r: [0, -a + Math.PI / 2, 0], c: k % 2 ? 'acento2' : 'pared', b: 0.2 }, T.pal); }
      grupo.add(new THREE.Mesh(g.listo(), mats.pista));
    }
    if (R.id === 'merienda') instancias('taza', [lugar([0, -24.5, 0], 0.7, 1.05)]);
  }

  // las letras de los arcos
  const letras = new Map();
  function cartel(d) {
    const meta = d.m === 'arco_meta', tx = meta ? 'META' : 'SALIDA', s = d.s || 1;
    if (!letras.has(tx)) {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 184; const x = c.getContext('2d');
      x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 1024, 184); x.font = '150px Anton, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '26px';
      x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#1b1f4b'; x.fillStyle = meta ? '#ff4d7d' : '#2f7df6'; x.strokeText(tx, 525, 98); x.fillText(tx, 525, 98);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      letras.set(tx, { m: new THREE.MeshBasicMaterial({ map: t }), g: new THREE.PlaneGeometry(12.2, 2.05) });
    }
    const { m, g } = letras.get(tx);
    for (const l of [0, 1]) { const o = new THREE.Mesh(g, m); o.userData.comun = o.userData.sinSombra = true; o.scale.setScalar(s); o.position.set(d.p[0], d.p[1] + ((meta ? 8.2 : 7.5) + 1.7) * s, d.p[2] + (l ? -0.62 : 0.62) * s); o.rotation.y = l * Math.PI; grupo.add(o); }
  }
  function alrededores(y0) {
    const az = azar(77 + R.id.length * 13), largo = Math.max(60, -Math.min(0, ...R.ruta.map((n) => n[2]))), redondo = R.tipo === 'aguante', islas = [];
    for (const [n, cuantos0, [d0, d1], [s0, s1], alto, o = {}] of T.alrededor) {
      const cuantos = Math.round(cuantos0 * calidad.nivel.adornos * (redondo ? 0.75 : 1)), l = [];
      for (let k = 0; k < cuantos; k++) {
        const d = az.entre(d0, d1), s = az.entre(s0, s1), ry = az() * Math.PI * 2;
        let x, z;
        if (redondo) { const a = az() * Math.PI * 2; x = Math.cos(a) * d; z = Math.sin(a) * d; } else { x = az.signo() * d; z = 40 - az() * (largo + 110); if (az() < 0.12) { x = az.entre(-d, d); z = -largo - 45 - az() * 60; } }
        const y = alto === 'abajo' ? fondo.position.y - 0.2 - Math.min(0, modelos[n].boundingBox.min.y) * s : (redondo ? 0 : alturaEn(z)) + alto + az.entre(-4, 9);
        if (o.isla) islas.push([x, z, s]);
        const mira = n === 'hincha' || n === 'vuelta' || n === 'faro';
        l.push([[x, y + (o.isla ? 0.7 : 0), z], o.eje === 'z' ? (x > 0 ? -Math.PI / 2 : Math.PI / 2) : mira ? 0 : ry, s]);
      }
      if (o.flota || o.gira) for (const [p, r, s] of l) { const m = new THREE.Mesh(modelos[n], mats.adorno); m.position.set(...p); m.rotation.y = r; m.scale.setScalar(s); m.userData.lejos = true; grupo.add(m); flotan.push({ o: m, y: p[1], flota: o.flota || 0, gira: o.eje ? 0 : o.gira || 0, giraZ: o.eje === 'z' ? o.gira : 0, f: p[0] }); }
      else { const m = instancias(n, l.map((q) => lugar(q[0], q[1], q[2]))); if (m) { m.userData.lejos = true; m.frustumCulled = false; } }
    }
    if (islas.length) { // islitas de arena debajo de las palmeras y las sombrillas
      const g = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), c = new Float32Array(g.attributes.position.count * 3);
      _c.set('#ffe6a8'); for (let i = 0; i < c.length; i += 3) c.set([_c.r, _c.g, _c.b], i);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
      const o = instancias('', islas.map(([x, z, s]) => lugar([x, fondo.position.y - 0.4, z], 0, [s * 3.2, 1.3, s * 3])), mats.adorno, g); o.userData.lejos = true; o.frustumCulled = false;
    }
    const nubes = [];
    for (let k = 0; k < T.nubes; k++) { const a = az() * Math.PI * 2, d = az.entre(90, 190); nubes.push(lugar([Math.cos(a) * d, az.entre(14, 58), (redondo ? 0 : -largo / 2) + Math.sin(a) * (d + (redondo ? 0 : largo / 2))], a, az.entre(1.8, 4.2))); }
    const o = instancias('nube', nubes); if (o) { o.userData.lejos = true; o.frustumCulled = false; }
  }
  function alturaEn(z) { const l = R.ruta; for (let i = 1; i < l.length; i++) if (z >= l[i][2]) return l[i][1]; return l.length ? l[l.length - 1][1] : 0; }

  // aire de los chorros (tiritas que suben) y copos de nieve
  function aire() {
    hayAire = null;
    const n = R.zonas.length * 26 + (T.copos ? 160 : 0);
    if (!n) return;
    const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), n);
    o.frustumCulled = false; o.userData.sinSombra = true; grupo.add(o);
    hayAire = { o, copos: T.copos ? 160 : 0 };
  }
  const fr = (x) => x - Math.floor(x);
  function moverAire(t, camara) {
    if (!hayAire) return;
    let i = 0;
    for (const z of R.zonas) for (let k = 0; k < 26; k++, i++) {
      const s = fr(t * (0.5 + (k % 5) * 0.07) + k * 0.377), a = k * 2.4, r = (0.3 + 0.62 * fr(k * 0.618)) * z.d[0] * 0.5;
      hayAire.o.setMatrixAt(i, _m.compose(_p.set(z.p[0] + Math.cos(a) * r, z.p[1] + s * z.d[1], z.p[2] + Math.sin(a) * r), _q.setFromAxisAngle(_s.set(0, 1, 0), camara.rotation.y), _s.set(0.08, 1.4 * Math.sin(s * Math.PI), 1)));
    }
    for (let k = 0; k < hayAire.copos; k++, i++) {
      const bx = 44, x = fr(k * 0.754 + t * 0.012 * (1 + (k % 3)) - camara.position.x / bx) - 0.5, z = fr(k * 0.569 - camara.position.z / bx) - 0.5, y = fr(k * 0.381 - t * (0.07 + (k % 4) * 0.012) - camara.position.y / 26) - 0.5;
      hayAire.o.setMatrixAt(i, _m.compose(_p.set(camara.position.x + x * bx, camara.position.y + y * 26, camara.position.z + z * bx), camara.quaternion, _s.setScalar(0.1 + (k % 3) * 0.04)));
    }
    hayAire.o.instanceMatrix.needsUpdate = true;
  }

  // la misma galletita sin las pepas, para las compus flojas
  let simple = null;
  function galletitaSimple() {
    if (simple) return simple;
    simple = new THREE.CylinderGeometry(1.26, 1.2, 0.56, 6).translate(0, -0.28, 0);
    const n = simple.attributes.position, c = new Float32Array(n.count * 3), k = [0.98, 0.98, 0.98];
    for (let i = 0; i < n.count; i++) c.set(n.getY(i) > -0.1 ? k : [0.72, 0.68, 0.62], i * 3);
    simple.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return simple;
  }
  // galletitas de La Merienda: una malla por piso con todas
  function armarGalletas(l) {
    const pisos = new Map();
    for (const i of l) { const c = R.cuerpos[i].galletita; if (!pisos.has(c)) pisos.set(c, []); pisos.get(c).push(i); }
    galletas = { en: new Map(), vivas: new Set(), mallas: [] };
    for (const [capa, ids] of pisos) {
      const o = new THREE.InstancedMesh(calidad.nivel.pbr || !capa ? modelos.galletita : galletitaSimple(), mats.adorno, ids.length);
      if (capa) o.userData.lejos = true;                     // de los pisos de abajo no hace falta la sombra
      ids.forEach((i, k) => { const p = R.cuerpos[i].p; o.setMatrixAt(k, lugar(p, ((i * 7) % 6) * (Math.PI / 3), 1)); o.setColorAt(k, _c.set(COLOR_GALLETA[R.cuerpos[i].partes[0].c]).multiplyScalar(1.12)); galletas.en.set(i, { o, k, p, r: ((i * 7) % 6) * (Math.PI / 3) }); });
      o.frustumCulled = false; grupo.add(o); galletas.mallas.push(o);
    }
  }
  function moverGalletas(t) {
    if (!galletas) return;
    for (const [i, hora] of M.caidas) {
      const g = galletas.en.get(i); if (!g || g.fin) continue;
      const d = t - hora;                                     // < 0: ya la pisaron y tiembla
      if (d > 0.9) { g.o.setMatrixAt(g.k, CERO); g.fin = true; } else if (d <= 0) { const s = Math.sin(t * 60 + i) * 0.05; g.o.setMatrixAt(g.k, _m.compose(_p.set(g.p[0] + s, g.p[1] - 0.07, g.p[2] - s), _q.setFromEuler(_e.set(s, g.r, s)), _s.setScalar(0.98))); } else g.o.setMatrixAt(g.k, _m.compose(_p.set(g.p[0], g.p[1] - 13 * d * d, g.p[2]), _q.setFromEuler(_e.set(d * 2.2, g.r, d * (i % 2 ? 2 : -2))), _s.setScalar(1 - d * 0.8)));
      g.o.instanceMatrix.needsUpdate = true;
    }
  }

  // El Memotest: el dibujo de cada baldosa y las pantallas que dicen cuál buscar
  let memo = null, laminas = null;
  function lamina(k) {                                       // -1: tapado
    laminas ||= new Map();
    if (!laminas.has(k)) { const t = new THREE.CanvasTexture(k < 0 ? tapado() : dibujo(k)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; laminas.set(k, new THREE.MeshBasicMaterial({ map: t })); }
    return laminas.get(k);
  }
  function armarMemo() {
    const plano = new THREE.PlaneGeometry(3.9, 3.9).rotateX(-Math.PI / 2), g = new Molde(); memo = { hojas: [], pantallas: [], clave: '' };
    for (const i of R.memo.cuerpos) { const o = new THREE.Mesh(plano, lamina(-1)); o.userData.sinSombra = true; grupo.add(o); memo.hojas.push({ o, i }); }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2, x = Math.sin(a) * 17, z = Math.cos(a) * 17, r = [0, a, 0];
      g.parte({ f: 'caja', p: [x, 6.4, z], d: [7.6, 7.6, 1], r, c: 'pared', b: 0.35 }, T.pal); g.parte({ f: 'cilindro', p: [x, -6, z], d: [0.6, 18], c: 'poste', pat: 'anillosV', c2: 'blanco', b: 0.1 }, T.pal);
      const o = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6), lamina(-1)); o.position.set(Math.sin(a) * 16.46, 6.4, Math.cos(a) * 16.46); o.rotation.y = a + Math.PI; o.userData.sinSombra = true; grupo.add(o); memo.pantallas.push(o);
    }
    grupo.add(new THREE.Mesh(g.listo(), mats.pista));
  }
  function moverMemo(t) {
    if (!memo) return;
    const m = memoEn(R, t), e = m?.etapa, clave = m ? m.turno.i + e : '';
    if (clave !== memo.clave) { memo.clave = clave; memo.hojas.forEach(({ o }, k) => { o.material = lamina(m && (e === 'mira' || e === 'cae') ? m.turno.dibujos[k] : -1); }); for (const o of memo.pantallas) o.material = lamina(m && (e === 'busca' || e === 'cae') ? m.turno.pide : -1); }
    for (const { o, i } of memo.hojas) { const q = moviles.find((v) => v.i === i).o; o.visible = q.visible; o.position.setFromMatrixPosition(q.matrix); o.position.y += 0.025; }
  }

  // ---------- sombras ----------
  function sombras() {
    const n = calidad.nivel.sombra;
    renderer.shadowMap.enabled = n > 0; sol.castShadow = n > 0;
    if (!n) return;
    sol.shadow.mapSize.set(n, n); sol.shadow.map?.dispose(); sol.shadow.map = null;
    Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 34, bottom: -30, near: 1, far: 150 });
    sol.shadow.camera.updateProjectionMatrix(); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05; sol.shadow.intensity = 0.72;
  }
  const manchas = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying float r; void main() { r = length(position.xz); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float r; void main() { gl_FragColor = vec4(0.04, 0.05, 0.16, 0.42 * smoothstep(1.0, 0.25, r)); }',
  }), 32);
  manchas.frustumCulled = false; manchas.count = 0; escena.add(manchas);
  /** lista: [[x, y del piso, z, tamaño]…] */
  function ponerManchas(l) { manchas.count = Math.min(32, l.length); for (let i = 0; i < manchas.count; i++) { const [x, y, z, s] = l[i]; manchas.setMatrixAt(i, _m.makeScale(s, 1, s).setPosition(x, y + 0.03, z)); } manchas.instanceMatrix.needsUpdate = true; }

  // ---------- papelitos y polvo ----------
  const N = 320, papel = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.12, 0.7), new THREE.MeshLambertMaterial(), N), vivos = [];
  papel.frustumCulled = false; papel.count = 0; papel.setColorAt(0, _c); escena.add(papel);
  const COLORES = ['#ffd23f', '#ff4d6d', '#38b6ff', '#7ed957', '#ffffff', '#b15cff'].map((c) => new THREE.Color(c));
  const uno = (q) => { if (vivos.length >= N * calidad.nivel.efectos) vivos.shift(); vivos.push(q); };
  function papelitos(x, y, z, n = 40, { abre = 5, sube = 9, colores = COLORES, tam = 0.16, dura = 3 } = {}) {
    for (let i = 0; i < n * calidad.nivel.efectos; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * abre; uno({ x, y, z, vx: Math.cos(a) * r, vy: sube * (0.5 + Math.random() * 0.6), vz: Math.sin(a) * r, c: colores[Math.floor(Math.random() * colores.length)], s: tam * (0.7 + Math.random() * 0.7), t: 0, dura: dura * (0.7 + Math.random() * 0.5), g: 9, roce: 1.5, w: 4 + Math.random() * 8 }); }
  }
  const BLANCO = [new THREE.Color('#ffffff'), new THREE.Color('#f1f6ff')], ESTRELLA = [new THREE.Color('#ffe14d'), new THREE.Color('#ffffff')];
  function polvo(x, y, z, fuerza = 0.5) { for (let i = 0; i < 4 + fuerza * 8 * calidad.nivel.efectos; i++) { const a = Math.random() * Math.PI * 2, r = 1.4 + fuerza * 2.6; uno({ x, y: y + 0.1, z, vx: Math.cos(a) * r, vy: 0.8 + Math.random(), vz: Math.sin(a) * r, c: BLANCO[i % 2], s: 0.13 + fuerza * 0.12, t: 0, dura: 0.45 + Math.random() * 0.2, g: 1, roce: 5, w: 3, bola: true }); } }
  function chispas(x, y, z) { for (let i = 0; i < 14 * calidad.nivel.efectos + 4; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 5; uno({ x, y, z, vx: Math.cos(a) * r, vy: 2 + Math.random() * 5, vz: Math.sin(a) * r, c: ESTRELLA[i % 2], s: 0.16, t: 0, dura: 0.5, g: 8, roce: 2, w: 14 }); } }
  function moverPapel(dt, ojo) {
    let n = 0;
    for (let i = vivos.length - 1; i >= 0; i--) { const q = vivos[i]; q.t += dt; if (q.t >= q.dura) { vivos.splice(i, 1); continue; } const f = Math.exp(-q.roce * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
    for (const q of vivos) { const k = Math.min(1, (q.dura - q.t) * 3), s = q.s * k * Math.min(1, Math.hypot(q.x - ojo.x, q.y - ojo.y, q.z - ojo.z) / 7), a = q.t * q.w; papel.setMatrixAt(n, _m.compose(_p.set(q.x, q.y, q.z), _q.setFromEuler(_e.set(a, a * 0.7, a * 0.4)), q.bola ? _s.set(s, s * 7, s * 1.4) : _s.setScalar(s))); papel.setColorAt(n, q.c); n++; }
    papel.count = n; papel.instanceMatrix.needsUpdate = true; papel.instanceColor.needsUpdate = true;
  }

  // ---------- cada cuadro ----------
  const rotas = new Map();
  function romper(i, t) { rotas.set(i, t); }
  function actualizar(t, dt, camara, foco) {
    U.uT.value = (U.uT.value + dt) % 3600;
    const lejos = T.niebla[2] * calidad.nivel.lejos;
    for (const m of moviles) {
      const c = ponerCuerpo(M, m.i, t), o = m.o, b = m.b;
      let ver = c.hay || !!b.losa, x = c.px, y = c.py, z = c.pz;
      // lejos no se acomoda (igual queda tapado por la niebla)
      if (ver && !b.bola && Math.abs(z - camara.position.z) > lejos + 20) { o.visible = false; continue; }
      const e = o.matrix.elements, Q = c.R;
      if (b.losa) {                                          // avisa titilando y se achica al irse
        const k = c.k, esta = c.hay;
        ver = esta; if (esta && k > 0.72) { const s = Math.sin(t * 34) * 0.05; x += s; z += s; } if (esta && k < 0.07) y -= (1 - k / 0.07) * 0.5; if (esta && k > 0.95) y -= (k - 0.95) * 12;
      }
      if (b.baldosa !== undefined) {                         // tiembla antes de irse, se cae y vuelve a subir
        if (c.hay) { if (c.k < 1.1) { const s = Math.sin(t * 46) * 0.05 * (1.1 - c.k); x += s; z -= s; } } else { ver = true; y -= Math.min(c.k * c.k * 16, Math.max(0, 2.6 - c.k) * 22); }
      }
      if (b.cae !== undefined) {
        const h = M.caidas.get(m.i); if (h !== undefined) { const d = t - h; if (d > 1.6) ver = false; else if (d > 0) { ver = true; y -= 12 * d * d; } else if (d > -2.6) { const s = Math.sin(t * 50) * 0.05 * (1 + d / 2.6); x += s; y += s; } }
      }
      if (m.golpe > 0) m.golpe = Math.max(0, m.golpe - dt * 3.5);
      o.visible = ver;
      if (!ver) continue;
      const s = 1 + Math.sin(m.golpe * 9) * m.golpe * 0.22;
      if (b.puerta && M.rotas.has(m.i)) {                    // la puerta falsa cae hacia adelante y se va para abajo
        if (!rotas.has(m.i)) rotas.set(m.i, t);
        const d = Math.max(0, t - rotas.get(m.i)), a = -Math.min(1.5, d * d * 9), yy = y + 0.05 - Math.max(0, d - 0.9) * 3;
        o.visible = d < 1.6; o.matrix.compose(_p.set(x, yy, z - d * 0.8), _q.setFromEuler(_e.set(a, 0, 0)), _s.setScalar(1)); o.matrixWorldNeedsUpdate = true; continue;
      }
      if (m.lado) { _m.set(Q[0], Q[1], Q[2], 0, Q[3], Q[4], Q[5], 0, Q[6], Q[7], Q[8], 0, 0, 0, 0, 1); o.matrix.makeRotationY(m.lado).premultiply(_m); e[12] = x; e[13] = y; e[14] = z; } else { e[0] = Q[0] * s; e[4] = Q[1]; e[8] = Q[2] * s; e[12] = x; e[1] = Q[3] * s; e[5] = Q[4] / s; e[9] = Q[5] * s; e[13] = y; e[2] = Q[6] * s; e[6] = Q[7]; e[10] = Q[8] * s; e[14] = z; }
      o.matrixWorldNeedsUpdate = true;
    }
    moverGalletas(t); moverMemo(t);
    if (R.marea) fondo.position.y = Math.max(fondo0, mareaEn(R, t) - 0.15);
    for (const f of flotan) { if (f.flota) f.o.position.y = f.y + Math.sin(U.uT.value * 0.5 + f.f) * 0.9; if (f.gira) f.o.rotation.y += f.gira * dt; if (f.giraZ) f.o.rotation.z += f.giraZ * dt; }
    if (corona) { corona.rotation.y += dt * 1.4; corona.position.y = R.meta.p[1] + 3 + Math.sin(U.uT.value * 2) * 0.3; }
    moverAire(U.uT.value, camara);
    moverPapel(dt, camara.position);
    fondo.position.x = camara.position.x; fondo.position.z = camara.position.z;
    if (calidad.nivel.sombra && foco) {
      // la luz sigue al corredor de a saltos del tamaño de un punto de la sombra, así no tiembla
      const paso = 64 / calidad.nivel.sombra * 4, fx = Math.round(foco.x / paso) * paso, fz = Math.round((foco.z - 9) / paso) * paso, fy = Math.round(foco.y / 2) * 2, d = _p.set(...T.sol[2]).normalize();
      sol.target.position.set(fx, fy, fz); sol.position.set(fx + d.x * 70, fy + d.y * 70, fz + d.z * 70);
    } else { sol.position.set(...T.sol[2]); sol.target.position.set(0, 0, 0); }
  }
  /** Algo rebotó en el cuerpo i (postes de goma, camas elásticas): se aplasta y vuelve. */
  function golpear(i) { const m = moviles.find((q) => q.i === i); if (m) m.golpe = 1; }
  function nuevaRonda() { rotas.clear(); vivos.length = 0; }

  return { escena, armar, actualizar, soltar, romper, golpear, nuevaRonda, papelitos, polvo, chispas, ponerManchas, instancias, lugar, get grupo() { return grupo; }, get mats() { return mats; }, get tema() { return T; }, modelos,
    /** Cambió el nivel de calidad: se rearma con los materiales que van. */
    rearmar() { if (R) armar(R, M); } };
}
