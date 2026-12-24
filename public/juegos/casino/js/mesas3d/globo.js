// El globo: un inflador y un globo que crece hasta tapar la vista. Hay que cobrar antes de que explote.
import { THREE, PI, ORO, movil, veces, pantalla, escribir, plata } from './comun.js';
import { infla } from '../reglas/globo.js';

const anteriores = [], Y = 1.28;
export default {
  boton: 'Inflar', ojo: [0, 1.85, 2.9], mira: [0, 1.9, 0], fov: 66, consola: { y: 0.93, z: 1.35 }, cartel: [0, 1.9, 0.9], nombre: [0, 3.6, -1.2], ayuda: 'El globo crece solo. Cobrá cuando te animes.',
  quieto(o) {
    o.tubo(1.3, 1.4, 0.18, 0, 0.09, 0, '#241d44', { lados: 40 }).aro(1.32, 0.03, 0, 0.18, 0, '#ff3d6e', { mat: 'luz', rx: PI / 2, lados: 48 }).tubo(0.34, 0.42, 0.7, 0, 0.52, 0, '#3a2f6e', { mat: 'laca', lados: 24 }).torno([[0.3, 0], [0.24, 0.1], [0.07, 0.14], [0.05, 0.34], [0, 0.36]], 0, 0.86, 0, ORO, { mat: 'metal' });
    o.tubo(0.12, 0.12, 0.8, 1.05, 0.58, 0.15, '#c3202e', { mat: 'laca' }).caja(0.5, 0.05, 0.26, 1.05, 0.2, 0.15, '#17142a').tubo(0.03, 0.03, 0.8, 0.6, 0.3, 0.1, '#17142a', { rz: PI / 2 });
    for (const x of [-1.6, 1.6]) o.tubo(0.03, 0.03, 2.4, x, 1.2, -1.25, '#4a3f8a', { mat: 'metal' }).bola(0.07, x, 2.45, -1.25, '#38d6e8', { mat: 'luz' }); o.caja(3.2, 0.03, 0.03, 0, 2.42, -1.25, '#4a3f8a', { mat: 'metal' });
    o.redondo(0, 0, 1.4);
  },
  vivo(m) {
    const globo = movil((o) => o.geo(new THREE.SphereGeometry(1, 28, 20), 0, 1.12, 0, '#e8402f', { mat: 'laca', escala: [1, 1.14, 1] }).geo(new THREE.ConeGeometry(0.1, 0.14, 12), 0, 0, 0, '#a82a1d', { mat: 'laca' })); m.poner(globo, 0, Y, 0);
    const pedazos = Array.from({ length: 16 }, (_, i) => { const p = movil((o) => o.caja(0.24, 0.02, 0.16, 0, 0, 0, i % 3 ? '#e8402f' : '#a82a1d', { mat: 'laca' })); p.visible = false; m.g.add(p); return p; });
    const cuanto = m.letrero(1.5, 0.6, { px: 220 }, 0, 2.3, 1.2), bomba = m.poner(movil((o) => o.tubo(0.02, 0.02, 0.6, 0, 0.3, 0, '#e8e8e8', { mat: 'metal' }).caja(0.44, 0.05, 0.05, 0, 0.6, 0, '#17142a', { mat: 'laca' })), 1.05, 0.7, 0.15);
    cuanto.renderOrder = 9; cuanto.material.depthTest = false; cuanto.poner('');
    const lista = pantalla(2.2, 0.3, 90); m.poner(lista, 0, 2.62, -1.25); const verLista = () => lista.pintar((g, w, h) => { g.fillStyle = 'rgba(12,11,23,.9)'; g.fillRect(0, 0, w, h); if (!anteriores.length) escribir(g, 'Explotó en…', w / 2, h / 2, 44, { color: '#a49cf0' }); anteriores.slice(-6).reverse().forEach((x, i) => escribir(g, veces(x), (i + 0.5) * w / 6, h / 2, 42, { color: x >= 2 ? '#6affb0' : '#ff7a8f', ancho: w / 6.6 })); }); verLista();
    let t0 = 0, anda = false, monto = 0, t = 0, bum = 0, mio = false; const vel = pedazos.map(() => new THREE.Vector3());
    const tam = (v) => Math.min(1.28, 0.26 + Math.log(v) * 0.3), poner = (v) => { globo.scale.setScalar(tam(v)); cuanto.position.y = Y + tam(v) * 1.1; };
    poner(1);
    return {
      limpiar() { globo.visible = true; poner(1); cuanto.poner(''); },
      async mostrar(r, c) {
        const v = r.vista;
        if (r.devuelve === undefined) { t0 = performance.now(); anda = true; monto = c.puso; mio = c.mio; return ''; }
        anda = false; anteriores.push(v.punto); verLista(); poner(v.x); cuanto.poner(veces(v.x), v.exploto ? '#ff8a7a' : '#8dff9a');
        if (v.exploto) { m.suena('explota'); globo.visible = false; bum = 1.4; pedazos.forEach((p, i) => { p.visible = true; p.position.set(0, Y + tam(v.x) * 1.1, 0); vel[i].set((Math.random() - 0.5) * 7, Math.random() * 5, (Math.random() - 0.5) * 7); }); await m.pausa(550); return `Explotó en ${veces(v.x)}`; }
        await m.pausa(200); return `Cobraste en ${veces(v.x)}. Iba a explotar en ${veces(v.punto)}`;
      },
      acciones: () => [{ a: 'cobrar', texto: 'Cobrar', principal: true }],
      cuadro(dt) {
        t += dt;
        if (anda) { const v = Math.floor(infla(performance.now() - t0) * 100) / 100; poner(v); cuanto.poner(veces(v), v > 6 ? '#ff8a7a' : v > 3 ? '#ffd46a' : '#fff6df'); if (mio) m.textoPrincipal(`Cobrar\n${plata(Math.floor(monto * v))}`); const n = Math.min(0.05, Math.max(0, v - 1.4) * 0.008); globo.position.x = Math.sin(t * 38) * n; bomba.position.y = 0.7 + Math.abs(Math.sin(t * 7)) * 0.22; } else { globo.position.x = Math.sin(t * 1.3) * 0.02; bomba.position.y = 0.72; }
        if (bum > 0) { bum -= dt; pedazos.forEach((p, i) => { vel[i].y -= 9 * dt; p.position.addScaledVector(vel[i], dt); p.rotation.x += dt * 8; p.rotation.z += dt * 6; if (bum <= 0) p.visible = false; }); }
      },
    };
  },
};
