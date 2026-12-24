// Luz, cielo y nubes de la isla. Lo comparten el juego (main.js) y el visor del mapa (mapa.html), así los dos se ven igual.
// Dirección de arte propia de Fortnine: tarde clara, sol cálido y bajo, sombras azuladas y nubes gordas de panza plana.
//
// - Cielo: una cúpula en el fondo de la profundidad, que se dibuja después de todo lo opaco. El horizonte tiene siempre el color de la niebla (la isla y el mar
//   se funden con él) y las nubes lejanas salen de una sola textura armada al cargar: cuesta una lectura por píxel, así
//   que se ve en todas las calidades.
// - Nubes de cerca: bollos instanciados que flotan sobre la isla (calidad media y alta).
// - La tormenta (efectos.js) tiñe la niebla; acá se tiñe el resto del cielo con `tormenta` (0 a 1).
import * as THREE from 'three';

export const FONDO = '#7cc8ff';           // scene.background (queda atrás de la cúpula)
export const NIEBLA = '#b5dcf2';          // niebla y horizonte
export const SOL = new THREE.Vector3(0.62, 0.86, 0.42).normalize();
export const EXPOSICION = 1.0;

/** Reloj de lo que se mueve solo (agua, viento, nubes): se avanza una vez por cuadro, no en cada pasada de dibujo. */
export const RELOJ = { value: 0 };

function azar(s) {
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Textura de nubes del horizonte (vuelta entera × 0 a ~50° de altura). R = luz, A = cuánto tapa. Cada nube es un montón
// de bollos: en cada píxel gana el que más sobresale y su curva da la luz, por eso parecen modeladas y no manchas.
function texturaNubes(W = 2048, H = 384) {
  const rnd = azar(77), alto = new Float32Array(W * H), luz = new Float32Array(W * H), tapa = new Float32Array(W * H);
  const lx = 0.45, ly = 0.74, lz = 0.5;
  const bollo = (cx, cy, r, base, fuerza) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(H, cy + r); y++) {
      if (y < base) continue;
      for (let x = Math.floor(cx - r); x < cx + r; x++) {
        const dx = (x - cx) / r, dy = (y - cy) / r, d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        const z = Math.sqrt(1 - d2), k = y * W + ((x % W) + W) % W, h = z * r;
        const borde = Math.min(1, (1 - d2) * 3.2) * Math.min(1, (y - base + 1) / 5) * fuerza;
        tapa[k] = Math.max(tapa[k], borde);
        if (h > alto[k]) { alto[k] = h; luz[k] = 0.5 + 0.5 * Math.max(-0.6, dx * lx + dy * ly + z * lz) + 0.12 * Math.min(1, (y - base) / 60) - 0.12; }
      }
    }
  };
  for (let n = 0; n < 27; n++) {
    const fondo = n < 16; // primero las lejanas, chicas y pegadas al horizonte
    const cx = ((n + rnd() * 0.8) / (fondo ? 16 : 11)) * W, base = fondo ? 14 + rnd() * 26 : 62 + rnd() * 150;
    const ancho = fondo ? 50 + rnd() * 70 : 60 + rnd() * 95, r0 = fondo ? 13 + rnd() * 9 : 20 + rnd() * 18;
    const f = fondo ? 0.75 : 0.95;
    for (let i = 0; i < (fondo ? 12 : 20); i++) {
      const u = rnd() * 2 - 1, joroba = 1 - u * u;
      bollo(cx + u * ancho, base + joroba * r0 * (0.4 + rnd() * 1.25), r0 * (0.45 + joroba * 0.6 + rnd() * 0.25), base, f);
    }
  }
  // se ablanda la luz para que las uniones entre bollos no queden marcadas
  for (let v = 0; v < 2; v++) for (const paso of [1, W]) {
    const R = 5, cp = luz.slice(), ta = tapa;
    for (let k = 0; k < W * H; k++) {
      if (!ta[k]) continue;
      let s = 0, n = 0;
      for (let i = -R; i <= R; i++) { const q = k + i * paso; if (q >= 0 && q < W * H && ta[q] > 0) { s += cp[q]; n++; } }
      luz[k] = s / n;
    }
  }
  const px = new Uint8Array(W * H * 4);
  for (let k = 0; k < W * H; k++) { px[k * 4] = px[k * 4 + 1] = px[k * 4 + 2] = Math.min(255, Math.max(0, luz[k] * 255)); px[k * 4 + 3] = tapa[k] * 255; }
  // lo transparente copia la luz de una nube clara: sin esto los bordes quedan con un halo oscuro al achicar la textura
  for (let k = 0; k < W * H; k++) if (!px[k * 4 + 3]) px[k * 4] = 200;
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const srgb = (hex) => { const c = new THREE.Color(); c.setStyle(hex, THREE.LinearSRGBColorSpace); return c; }; // el valor tal cual, sin pasar a lineal

function crearCupula() {
  const U = {
    uHorizonte: { value: new THREE.Color() }, uMedio: { value: srgb('#6fbdf2') }, uCenit: { value: srgb('#2f7fd8') },
    uSol: { value: SOL }, uNubes: { value: texturaNubes() }, uTiempo: RELOJ, uTormenta: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false, depthTest: true, side: THREE.BackSide, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    // Los colores van directo a la pantalla (sin tono): la niebla se aplica igual, y así no se nota la unión.
    fragmentShader: `varying vec3 vDir;
      uniform vec3 uHorizonte, uMedio, uCenit, uSol; uniform sampler2D uNubes; uniform float uTiempo, uTormenta;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(uHorizonte, uMedio, smoothstep(0.0, 0.3, h));
        c = mix(c, uCenit, smoothstep(0.18, 0.95, h));
        float s = max(dot(d, uSol), 0.0);
        c += vec3(1.0, 0.82, 0.5) * (pow(s, 6.0) * 0.10 + pow(s, 48.0) * 0.22) * smoothstep(-0.02, 0.12, d.y);
        c = mix(c, vec3(1.0, 0.97, 0.86), smoothstep(0.9988, 0.9993, s));
        float a = atan(d.z, d.x) * 0.15915494 + uTiempo * 0.00025;
        vec2 uv = vec2(a, h / 0.62), gx = dFdx(uv), gy = dFdy(uv);
        gx.x -= floor(gx.x + 0.5); gy.x -= floor(gy.x + 0.5); // donde el ángulo da la vuelta
        vec4 n = textureGrad(uNubes, uv, gx, gy);
        float hay = n.a * step(h, 0.61) * smoothstep(0.0, 0.05, h);
        vec3 nube = mix(vec3(0.72, 0.82, 0.94), vec3(1.0, 0.985, 0.95), smoothstep(0.35, 0.86, n.r));
        nube = mix(uHorizonte, nube, smoothstep(0.0, 0.3, h) * 0.75 + 0.25);
        c = mix(c, nube, hay);
        c = mix(c, mix(uHorizonte, vec3(0.16, 0.07, 0.30), smoothstep(0.0, 0.7, h)), uTormenta * 0.92);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  // al final de lo opaco: solo se pintan los píxeles donde no hay nada adelante
  cupula.frustumCulled = false; cupula.renderOrder = 10; cupula.userData.keep = true; cupula.name = 'cielo';
  cupula.raycast = () => {};
  return { cupula, U };
}

function crearNubesCerca() {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#a9c6e6', emissiveIntensity: 0.42 });
  const rnd = azar(4242), N = 26, POR = 9, mallas = new THREE.InstancedMesh(geo, mat, N * POR);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let k = 0;
  for (let c = 0; c < N; c++) {
    // en anillo: sobre el medio de la isla quedan menos, para que desde el bus se vea bien dónde saltar
    const ang = rnd() * 6.283, d = 260 + Math.sqrt(rnd()) * 850, cx = Math.cos(ang) * d, cz = Math.sin(ang) * d, cy = 330 + rnd() * 90, giro = rnd() * 3.14;
    const L = 26 + rnd() * 34;
    for (let i = 0; i < POR; i++, k++) {
      const u = (i / (POR - 1)) * 2 - 1 + (rnd() - 0.5) * 0.2, joroba = Math.max(0.15, 1 - u * u), r = L * (0.2 + 0.3 * joroba + rnd() * 0.1);
      p.set(cx + Math.cos(giro) * u * L + (rnd() - 0.5) * L * 0.3, cy + r * 0.42, cz + Math.sin(giro) * u * L + (rnd() - 0.5) * L * 0.35);
      mallas.setMatrixAt(k, m.compose(p, q, s.set(r * 1.15, r * 0.72, r)));
    }
  }
  mallas.userData.keep = true; mallas.frustumCulled = false; mallas.name = 'nubes';
  return mallas;
}

/** Tono de la imagen: conserva los colores vivos (el de antes apagaba los verdes y ennegrecía las sombras). */
export function prepararTono(renderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = EXPOSICION;
}

/**
 * Arma luces, niebla, cúpula y nubes. sombra = mitad del lado del cuadrado con sombras (m).
 * Devuelve { sol, nubes, cupula, actualizar(segundos, foco, tormenta) }: actualizar va una vez por cuadro.
 */
export function crearAmbiente(scene, { sombra = 70, mapa = 2048, lejos = 1200 } = {}) {
  scene.background = new THREE.Color(FONDO);
  scene.fog = new THREE.Fog(new THREE.Color(NIEBLA), 280, lejos);
  // rebote del piso en un tono cálido neutro: con verde, los techos de adentro de las casas quedaban verde oscuro
  const hemi = new THREE.HemisphereLight('#d3e8ff', '#b3a58c', 1.75);
  const sol = new THREE.DirectionalLight('#ffe3b8', 3.1);
  sol.castShadow = true;
  sol.shadow.mapSize.set(mapa, mapa);
  Object.assign(sol.shadow.camera, { left: -sombra, right: sombra, top: sombra, bottom: -sombra, near: 1, far: 600 });
  // poco corrimiento en profundidad (0,06 m) y algo por la normal: con más, la luz se colaba al pie de las paredes
  sol.shadow.bias = -0.0001; sol.shadow.normalBias = 0.05;
  const { cupula, U } = crearCupula();
  const nubes = crearNubesCerca();
  scene.add(hemi, sol, sol.target, cupula, nubes);
  return {
    hemi, sol, nubes, cupula,
    actualizar(t, foco, tormenta = 0) {
      RELOJ.value = t;
      // la niebla se guarda en lineal y three.js la escribe en sRGB: el horizonte tiene que ser ese mismo valor
      scene.fog.color.getRGB(U.uHorizonte.value, THREE.SRGBColorSpace);
      U.uTormenta.value = tormenta;
      nubes.material.color.setScalar(1 - tormenta * 0.55);
      if (foco) { sol.target.position.copy(foco); sol.position.copy(foco).addScaledVector(SOL, 300); }
    },
  };
}
