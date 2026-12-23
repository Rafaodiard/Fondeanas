// Luces de los cofres y del loot del piso: anillos, resplandores, haces y chispas, TODAS en dos llamadas de dibujo.
//
// Antes cada objeto traía sus propias mallas (anillo, halo, haz y chispas): 4 llamadas por arma y 3 por cofre, y un
// pueblo tiene decenas. Acá hay una sola malla instanciada de cuadrados y una sola nube de puntos; en cada cuadro se
// escriben las luces de lo que quedó visible después del recorte (calidad.js).
import * as THREE from 'three';

const MAX_LUCES = 768, MAX_CHISPAS = 4096;
export const MODO = { PISO: 0, HALO: 1, HAZ: 2 }; // acostada en el piso, de frente a la cámara, parada y girando sobre Y
const FORMA = { radial: 0, haz: 1, anillo: 2 };   // canal de la textura

const FOG_V = '#include <fog_pars_vertex>', FOG_F = '#include <fog_pars_fragment>';
// Las luces que suman se apagan con la niebla; las otras (suma = 0) se tiñen con su color como cualquier cosa.
const SALIDA = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float a = gl_FragColor.a;
  #ifdef USE_FOG
    float nf = smoothstep(fogNear, fogFar, vFogDepth);
    a *= mix(1.0, 1.0 - nf, vSuma);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, nf * (1.0 - vSuma));
  #endif
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vSuma));`;

const mezcla = { transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/** formas: { radial, haz, anillo } = lienzos con la forma en el canal alfa. */
export function crearLucesLoot(scene, formas) {
  // las tres formas van en los canales rojo, verde y azul de una sola textura
  const W = 128, H = 256, dato = new Uint8Array(W * H * 4).fill(255), lienzo = document.createElement('canvas');
  lienzo.width = W; lienzo.height = H;
  const c = lienzo.getContext('2d', { willReadFrequently: true });
  for (const [k, canal] of Object.entries(FORMA)) {
    c.clearRect(0, 0, W, H);
    c.drawImage(formas[k], 0, 0, W, H);
    const img = c.getImageData(0, 0, W, H).data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dato[((H - 1 - y) * W + x) * 4 + canal] = img[(y * W + x) * 4 + 3];
  }
  const tex = new THREE.DataTexture(dato, W, H);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;

  // --- cuadrados ---
  const gq = new THREE.InstancedBufferGeometry();
  gq.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  gq.setIndex([0, 1, 2, 0, 2, 3]);
  const din = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const qPos = din(MAX_LUCES, 4), qTam = din(MAX_LUCES, 4), qCol = din(MAX_LUCES, 4);
  gq.setAttribute('iPos', qPos); // centro (o base del haz) + modo
  gq.setAttribute('iTam', qTam); // ancho, alto, forma, suma
  gq.setAttribute('iCol', qCol); // color + opacidad
  const luces = new THREE.Mesh(gq, new THREE.ShaderMaterial({
    ...mezcla, side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTex: { value: null } }]),
    vertexShader: `attribute vec4 iPos, iTam, iCol;
      varying vec2 vUv; varying vec4 vCol; varying float vForma, vSuma;
      ${FOG_V}
      void main() {
        vUv = position.xy + 0.5; vCol = iCol; vForma = iTam.z; vSuma = iTam.w;
        vec2 p = position.xy * iTam.xy;
        vec4 mvPosition;
        if (iPos.w < 0.5) mvPosition = viewMatrix * vec4(iPos.xyz + vec3(p.x, 0.0, -p.y), 1.0);
        else if (iPos.w < 1.5) { mvPosition = viewMatrix * vec4(iPos.xyz, 1.0); mvPosition.xy += p; }
        else {
          vec2 d = cameraPosition.xz - iPos.xz; d /= max(length(d), 1e-3);
          mvPosition = viewMatrix * vec4(iPos.xyz + vec3(d.y * p.x, p.y + iTam.y * 0.5, -d.x * p.x), 1.0);
        }
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uTex;
      varying vec2 vUv; varying vec4 vCol; varying float vForma, vSuma;
      ${FOG_F}
      void main() {
        vec3 t = texture2D(uTex, vUv).rgb;
        gl_FragColor = vec4(vCol.rgb, vCol.a * (vForma < 0.5 ? t.r : vForma < 1.5 ? t.g : t.b));
        ${SALIDA}
      }`,
  }));
  luces.material.uniforms.uTex.value = tex;

  // --- chispas ---
  const gp = new THREE.BufferGeometry();
  const din2 = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const pPos = din2(MAX_CHISPAS, 3), pCol = din2(MAX_CHISPAS, 4), pTam = din2(MAX_CHISPAS, 1);
  gp.setAttribute('position', pPos); gp.setAttribute('iCol', pCol); gp.setAttribute('iTam', pTam);
  const chispas = new THREE.Points(gp, new THREE.ShaderMaterial({
    ...mezcla,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTex: { value: null }, uAlto: { value: 500 } }]),
    vertexShader: `attribute vec4 iCol; attribute float iTam; uniform float uAlto; varying vec4 vCol;
      ${FOG_V}
      void main() {
        vCol = iCol;
        vec4 mvPosition = viewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = iTam * uAlto / max(0.1, -mvPosition.z);
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uTex; varying vec4 vCol;
      const float vSuma = 1.0;
      ${FOG_F}
      void main() {
        gl_FragColor = vec4(vCol.rgb, vCol.a * texture2D(uTex, gl_PointCoord).r);
        ${SALIDA}
      }`,
  }));
  chispas.material.uniforms.uTex.value = tex;
  const _t = new THREE.Vector2();
  chispas.onBeforeRender = (r) => { chispas.material.uniforms.uAlto.value = r.getDrawingBufferSize(_t).y * 0.5; };

  let nq = 0, np = 0;
  for (const o of [luces, chispas]) { o.frustumCulled = false; o.renderOrder = 1; o.userData.keep = true; o.visible = false; }
  luces.name = 'luces del loot'; chispas.name = 'chispas del loot';
  scene.add(luces, chispas);

  return {
    luces, chispas,
    empezar() { nq = np = 0; },
    luz(modo, forma, x, y, z, ancho, alto, color, op, suma = 1) {
      if (nq >= MAX_LUCES || op <= 0) return;
      const i = nq++ * 4;
      qPos.array[i] = x; qPos.array[i + 1] = y; qPos.array[i + 2] = z; qPos.array[i + 3] = modo;
      qTam.array[i] = ancho; qTam.array[i + 1] = alto; qTam.array[i + 2] = FORMA[forma]; qTam.array[i + 3] = suma;
      color.toArray(qCol.array, i); qCol.array[i + 3] = op;
    },
    chispa(x, y, z, tam, color, op) {
      if (np >= MAX_CHISPAS) return;
      const i = np++;
      pPos.array[i * 3] = x; pPos.array[i * 3 + 1] = y; pPos.array[i * 3 + 2] = z;
      color.toArray(pCol.array, i * 4); pCol.array[i * 4 + 3] = op; pTam.array[i] = tam;
    },
    terminar() {
      luces.visible = nq > 0; chispas.visible = np > 0;
      gq.instanceCount = nq; gp.setDrawRange(0, np);
      const subir = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; };
      if (nq) for (const a of [qPos, qTam, qCol]) subir(a, nq);
      if (np) for (const a of [pPos, pCol, pTam]) subir(a, np);
    },
    get cuantas() { return { luces: nq, chispas: np }; },
  };
}
