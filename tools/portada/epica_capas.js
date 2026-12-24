// Lo que corre adentro del navegador para armar la portada de Fortnine (lo carga tools/portada/epica.mjs en la página del
// juego, con el mundo ya armado). Cada función devuelve una capa como imagen PNG (dataURL).
import * as THREE from 'three';

const g = window.__game;
const M = await import('/js/models.js'), A = await import('/js/aspecto.js'), R = await import('/js/rig.js');
const { renderer } = g;
const RUIDO = /* glsl */`
      float azar(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float ruido(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(azar(i), azar(i + vec3(1,0,0)), f.x), mix(azar(i + vec3(0,1,0)), azar(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(azar(i + vec3(0,0,1)), azar(i + vec3(1,0,1)), f.x), mix(azar(i + vec3(0,1,1)), azar(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * ruido(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;
const grados = (x) => x * Math.PI / 180;

// Dibuja y devuelve la imagen. Con fondo transparente si la escena no tiene fondo (epica.mjs abre el WebGL con alfa).
function foto(escena, camara, ancho, alto) {
  renderer.setPixelRatio(1); renderer.setSize(ancho, alto, false); renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.needsUpdate = true;
  for (let i = 0; i < 2; i++) { renderer.info.render.frame++; renderer.render(escena, camara); }   // el esqueleto puede quedar un cuadro atrasado
  return renderer.domElement.toDataURL('image/png');
}

// luces: [{ color, fuerza, pos: [x, y, z], sombra }] alrededor del personaje, más una de cielo y piso
function iluminar(escena, { cielo = '#8f7bff', piso = '#ff8a3c', ambiente = 0.9, luces = [] }) {
  escena.add(new THREE.HemisphereLight(cielo, piso, ambiente));
  for (const l of luces) {
    const d = new THREE.DirectionalLight(l.color, l.fuerza);
    d.position.set(...l.pos).multiplyScalar(6); d.target.position.set(0, 1, 0); escena.add(d, d.target);
    if (!l.sombra) continue;
    d.castShadow = true; d.shadow.mapSize.set(4096, 4096); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.012; d.shadow.radius = 3;
    Object.assign(d.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 40 });
  }
}

// Un personaje solo, con la pose, la luz y la cámara que se le piden.
//   sk, arma, color, energia · pasos: [[estado, velocidad, apunta, extra, segundos], …] como animateCharacter
//   huesos: { nombre: [x, y, z] } grados que se suman a la pose · inclina: [x, y, z] grados de todo el cuerpo
//   cam: { ang, dist, alto, mira: [x, y, z], fov, rueda } · ancho, alto · luz: ver iluminar
export function personaje(p) {
  const escena = new THREE.Scene(), pj = M.createCharacter(p.colorJugador || '#e0453a', p.sk || {});
  escena.add(pj); iluminar(escena, p.luz);
  if (p.energia) A.energizar(pj, p.energia);
  M.setHeld(pj, p.arma ?? null, p.color || '#ffb020');
  for (const [estado, vel, apunta, x, seg] of p.pasos) {
    for (let t = 0; t < seg - 1e-6; t += 0.04) M.animateCharacter(pj, estado, vel, 0.04, apunta, { ...x });
  }
  const huesos = {};
  pj.traverse((o) => { if (o.isBone) huesos[o.name.replace(/[^\w]/g, '')] ||= o; if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  for (const [n, r] of Object.entries(p.huesos || {})) {
    const h = huesos[n.replace(/[^\w]/g, '')];
    if (!h) throw new Error(`no hay hueso ${n}: ${Object.keys(huesos)}`);
    h.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...r.map(grados))));
  }
  if (p.inclina) { const eje = new THREE.Group(); eje.position.y = 1; escena.add(eje); eje.add(pj); pj.position.y -= 1; eje.rotation.set(...p.inclina.map(grados)); }
  const c = p.cam, a = grados(c.ang), mira = new THREE.Vector3(...(c.mira || [0, 1, 0]));
  const camara = new THREE.PerspectiveCamera(c.fov, p.ancho / p.alto, 0.05, 100);
  camara.position.set(mira.x + Math.sin(a) * c.dist, c.alto, mira.z - Math.cos(a) * c.dist); camara.lookAt(mira); camara.rotateZ(grados(c.rueda || 0));
  escena.updateMatrixWorld(true);
  return foto(escena, camara, p.ancho, p.alto);
}

// El cielo: un remolino de tormenta visto en perspectiva, con el ojo encendido. ojo: [x, y] en la imagen (0 a 1, y hacia abajo)
export function cielo({ ancho, alto, ojo }) {
  const escena = new THREE.Scene(), camara = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  escena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, uniforms: { uOjo: { value: new THREE.Vector2(ojo[0], 1 - ojo[1]) }, uAsp: { value: ancho / alto } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform vec2 uOjo; uniform float uAsp; ${RUIDO}
      // cuánta nube hay en un punto del remolino: brazos en espiral más el detalle que gira con ellos
      float nube(vec2 p) {
        float r = length(p), g = 2.6 * log(r + 0.05), c = cos(g), s = sin(g);
        vec2 q = mat2(c, s, -s, c) * p;
        vec2 d = q / (0.22 + r * 0.55);
        float n = fbm(vec3(d * 2.6, r * 1.6)) * 0.72 + fbm(vec3(p * 7.0, 3.0)) * 0.28, brazos = 0.5 + 0.5 * sin(atan(q.y, q.x) * 3.0 + n * 3.5);
        return smoothstep(0.22, 0.85, n * 0.95 + brazos * 0.28);
      }
      void main() {
        vec2 p = (vUv - uOjo) * vec2(uAsp, 1.9);
        float r = length(p), n = nube(p), n2 = nube(p * (1.0 - 0.05 / (r + 0.12)));   // la segunda, un poco más cerca del ojo: da el volumen
        float luz = clamp((n - n2) * 3.2 + 0.42, 0.0, 1.0);
        float cerca = exp(-r * 2.1), centro = exp(-r * r * 26.0);
        vec3 sombra = mix(vec3(0.045, 0.03, 0.16), vec3(0.20, 0.05, 0.36), cerca), claro = mix(vec3(0.34, 0.24, 0.86), vec3(1.0, 0.45, 0.35), smoothstep(0.1, 0.75, cerca));
        vec3 hueco = mix(vec3(0.16, 0.08, 0.42), vec3(1.0, 0.56, 0.26), smoothstep(0.12, 0.8, cerca));
        vec3 c = mix(hueco, mix(sombra, claro, luz), n);
        c += vec3(1.0, 0.62, 0.28) * centro * 0.9 + vec3(1.0, 0.85, 0.6) * exp(-r * r * 90.0);
        // hacia abajo, el resplandor del horizonte
        float h = smoothstep(0.52, 0.1, vUv.y); c = mix(c, mix(vec3(0.42, 0.16, 0.62), vec3(1.0, 0.55, 0.38), exp(-abs(p.x) * 1.5)), h * 0.75);
        gl_FragColor = vec4(c, 1.0);
      }` })));
  return foto(escena, camara, ancho, alto);
}

// La isla del juego con luz de atardecer de tormenta y sin su cielo (queda transparente).
//   pos, mira: [x, y, z] en metros del mapa · sol: hacia dónde está · lejos: hasta dónde llega la niebla
export function isla({ ancho, alto, pos, mira, fov, sol, niebla, lejos = 1100, cerca = 120, colorSol, fuerzaSol, colorCielo, colorPiso, ambiente }) {
  const { scene, world } = g, camara = new THREE.PerspectiveCamera(fov, ancho / alto, 1, 4000);
  camara.position.set(...pos); camara.lookAt(new THREE.Vector3(...mira)); camara.updateMatrixWorld(true);
  for (const o of scene.children) if (o.isSprite || o.isPoints || ['cielo', 'nubes'].includes(o.name)) o.visible = false;
  if (g.fx?.pared) g.fx.pared.visible = false;
  for (const o of world.estaticos || []) (o.mesh || o).visible = true;
  scene.background = null; scene.fog.color.set(niebla); scene.fog.near = cerca; scene.fog.far = lejos;
  const hemi = scene.children.find((o) => o.isHemisphereLight), luz = scene.children.find((o) => o.isDirectionalLight && o.castShadow);
  hemi.color.set(colorCielo); hemi.groundColor.set(colorPiso); hemi.intensity = ambiente;
  const centro = camara.position.clone().add(new THREE.Vector3(...mira).sub(camara.position).setLength(200)); centro.y = 10;
  luz.color.set(colorSol); luz.intensity = fuerzaSol; luz.target.position.copy(centro); luz.position.copy(centro).addScaledVector(new THREE.Vector3(...sol).normalize(), 600);
  luz.target.updateMatrixWorld(); luz.updateMatrixWorld();
  Object.assign(luz.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 1, far: 1400 }); luz.shadow.camera.updateProjectionMatrix();
  luz.shadow.mapSize.set(8192, 8192); luz.shadow.map?.dispose(); luz.shadow.map = null;
  return foto(scene, camara, ancho, alto);
}

// El bus volador solo, con la misma luz que los personajes.
export function bus({ ancho, alto, cam, luz }) {
  const escena = new THREE.Scene(), b = M.createBus(); escena.add(b); iluminar(escena, luz);
  b.traverse((o) => { if (o.isSprite) o.visible = false; });
  const caja = new THREE.Box3().setFromObject(b), c = caja.getCenter(new THREE.Vector3()), a = grados(cam.ang);
  const camara = new THREE.PerspectiveCamera(cam.fov, ancho / alto, 0.1, 500);
  camara.position.set(c.x + Math.sin(a) * cam.dist, c.y + cam.alto, c.z - Math.cos(a) * cam.dist); camara.lookAt(c); camara.rotateZ(grados(cam.rueda || 0));
  return foto(escena, camara, ancho, alto);
}

// Polvo y humo encendido que sube desde abajo, transparente. base: hasta qué altura llega (0 a 1), ojo: de dónde viene la luz
export function humo({ ancho, alto, ojo, base = 0.3, semilla = 0 }) {
  const escena = new THREE.Scene(), camara = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  escena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, transparent: true, blending: THREE.NoBlending,
    uniforms: { uOjo: { value: new THREE.Vector2(ojo[0], 1 - ojo[1]) }, uAsp: { value: ancho / alto }, uBase: { value: base }, uS: { value: semilla } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform vec2 uOjo; uniform float uAsp, uBase, uS; ${RUIDO}
      float hay(vec2 p) { vec2 q = p * vec2(2.2, 3.4); float w = fbm(vec3(q * 0.8, uS)); return fbm(vec3(q + w * 1.6, uS + 4.0)); }
      void main() {
        vec2 p = vUv * vec2(uAsp, 1.0), L = normalize((uOjo - vUv) * vec2(uAsp, 1.0));
        float n = hay(p), luz = clamp((n - hay(p + L * 0.05)) * 3.5 + 0.45, 0.0, 1.0);
        float a = smoothstep(0.0, 0.34, n - 0.25 - vUv.y / uBase * 0.42) * smoothstep(uBase * 1.5, uBase * 0.5, vUv.y);
        float cerca = exp(-abs(vUv.x - uOjo.x) * 2.2);
        vec3 c = mix(vec3(0.10, 0.04, 0.22), mix(vec3(0.42, 0.26, 0.85), vec3(1.0, 0.58, 0.32), cerca), luz);
        gl_FragColor = vec4(c * a, a);
      }` })));
  return foto(escena, camara, ancho, alto);
}
