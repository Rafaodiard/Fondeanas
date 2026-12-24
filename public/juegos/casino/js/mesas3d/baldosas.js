// Baldosas flojas: se juega caminando. Se apuesta en el atril y después hay que pisar las baldosas de verdad.
import { THREE, PI, movil, veces, plata, material } from './comun.js';
import { LADO, CASAS, FLOJAS, subio } from '../reglas/baldosas.js';

const T = 1.2, H = 0.3, M = LADO * T / 2, centro = (i) => [(i % LADO - (LADO - 1) / 2) * T, (Math.floor(i / LADO) - (LADO - 1) / 2) * T];
export default {
  boton: 'Entrar', camina: true, opciones: FLOJAS.map((f) => [f, `${f} flojas`, `Arranca en ${veces(subio(1, f))}`, f === 3 ? '#2f6b52' : f === 6 ? '#8a5a1a' : '#8f1527']),
  ojo: [0, 2.7, 5.1], mira: [0, 0.4, 0.6], fov: 64, consola: { y: 0.95, z: 3.75, e: 1.1 }, cartel: [0, 1.9, 2.6], nombre: [0, 3.3, -3.3], parado: 4.6, ayuda: 'Elegí cuántas son flojas y entrá: después caminás por encima.',
  quieto(o) {
    o.caja(M * 2 + 0.5, 0.05, M * 2 + 0.5, 0, 0.03, 0, '#0a2a36', { mat: 'liso' });
    for (const s of [-1, 1]) o.caja(M * 2 + 0.5, 0.12, 0.14, 0, 0.06, s * (M + 0.2), '#38d6e8', { mat: 'luz' }).caja(0.14, 0.12, M * 2 + 0.5, s * (M + 0.2), 0.06, 0, '#ff3d6e', { mat: 'luz' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) o.tubo(0.05, 0.07, 3, x * (M + 0.35), 1.5, z * (M + 0.35), '#2a2450', { mat: 'laca' }).bola(0.12, x * (M + 0.35), 3.05, z * (M + 0.35), x * z > 0 ? '#38d6e8' : '#ff3d6e', { mat: 'luz' }).redondo(x * (M + 0.35), z * (M + 0.35), 0.12);
    o.altura(0, 0, M * 2, M * 2, H);
  },
  vivo(m) {
    const COL = { nada: ['#6a5fb0', '#5a50a0'], firme: '#3fd08a', floja: '#ff5a5a' }, base = new THREE.BoxGeometry(T - 0.08, 0.16, T - 0.08);
    base.userData.comun = false; const mt = (c) => { const k = new THREE.MeshMatcapMaterial({ matcap: material('laca').matcap, color: c }); k.userData.propio = true; return k; }, mats = { a: mt(COL.nada[0]), b: mt(COL.nada[1]), firme: mt(COL.firme), floja: mt(COL.floja) };
    const l = Array.from({ length: CASAS }, (_, i) => { const [x, z] = centro(i), b = new THREE.Mesh(base, (i % LADO + Math.floor(i / LADO)) % 2 ? mats.a : mats.b); m.poner(b, x, H - 0.08, z); b.i = i; b.vy = 0; b.comun = b.material; return b; });
    const cartel = m.letrero(2.6, 0.62, { px: 200, fondo: 'rgba(12,11,23,.85)', color: '#ffd46a' }, 0, 2.55, -M - 0.35); cartel.poner('Baldosas flojas'); const parado = new THREE.Vector3(); let v = null, c = null, espera = false, adentro = false;
    const donde = () => { m.g.worldToLocal(parado.set(m.caminar.x, 0, m.caminar.z)); const a = Math.floor((parado.x + M) / T), b = Math.floor((parado.z + M) / T); return a >= 0 && b >= 0 && a < LADO && b < LADO ? b * LADO + a : -1; };
    function ver(cx) { const w = cx.v; l.forEach((b, i) => { b.material = w.flojas?.includes(i) ? mats.floja : w.pisadas.includes(i) ? mats.firme : b.comun; }); cartel.poner(w.pisadas.length ? `Vas ${veces(w.x)} · ${plata(Math.floor(cx.puso * w.x + 1e-6))}` : 'Pisá una baldosa'); }
    async function hundir(i) { const b = l[i]; await m.animar(420, (k) => { b.position.y = H - 0.08 - k * k * 0.24; b.rotation.x = k * 0.5; b.rotation.z = k * 0.35; }); }
    return {
      limpiar() { v = null; l.forEach((b) => { b.position.y = H - 0.08; b.rotation.set(0, 0, 0); b.material = b.comun; }); },
      async mostrar(r, cx) {
        v = r.vista; c = cx; const cayo = v.cayo >= 0;
        if (cayo) { m.suena('explota'); if (cx.mio) m.caminar.golpe?.(); l[v.cayo].material = mats.floja; if (cx.mio) m.caminar.hundirse?.(0.26); await hundir(v.cayo); } else if (cx.a === 'pisar') { m.suena('piedra'); const b = l[cx.d.i]; m.animar(260, (k) => { b.position.y = H - 0.08 - Math.sin(k * PI) * 0.03; }); }
        ver({ ...cx, v });
        if (r.devuelve === undefined) { if (cx.mio) m.decir(v.pisadas.length ? `Vas ${veces(v.x)}. El próximo paso paga ${veces(v.sigue)}.` : 'Caminá y pisá una baldosa. Se puede entrar por cualquier lado.'); return ''; }
        await m.pausa(cayo ? 700 : 250); v = null; return cayo ? 'Pisaste una floja' : r.vista.pisadas.length ? `Saliste con ${veces(r.vista.x)}` : '';
      },
      acciones: () => [], pregunta: () => (v?.pisadas.length ? `Cobrar ${plata(Math.floor(c.puso * v.x + 1e-6))}` : null), usar: () => v?.pisadas.length && m.hacer('cobrar'),
      empezar() { adentro = donde() >= 0; },
      async cuadro() {
        if (!v || !c?.mio || v.flojas || espera) return;
        const i = donde(); if (i < 0) { adentro = false; return; } if (adentro || v.pisadas.includes(i)) return;
        espera = true; m.caminar.trabado = (x, z, ax, az) => { const [cx, cz] = centro(i); parado.set(x, 0, z); m.g.worldToLocal(parado); return Math.abs(parado.x - cx) < T / 2 && Math.abs(parado.z - cz) < T / 2 ? [x, z] : [ax, az]; };
        await m.hacer('pisar', { i }); m.caminar.trabado = null; espera = false;
      },
    };
  },
};
