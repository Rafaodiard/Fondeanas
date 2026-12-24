// Quebrada: cerros de colores al atardecer. Subida a la meseta, salto sobre el cañón y bajada en caracol.
export default {
  id: 'quebrada', nombre: 'Quebrada', lugar: 'Cerros de colores', dificultad: 2, vueltas: 3, ancho: 14.5, margen: 5, piso: 'tierra', afuera: 'arena', hondo: 9,
  largada: 0.5, escala: 1.6,
  eje: [
    [120, 110, 1], [70, 118, 1], [10, 112, 1.5], [-46, 118, 3], [-104, 104, 6], [-138, 62, 10], [-128, 14, 14], [-86, -8, 17], [-64, -48, 19.5], [-86, -96, 21], [-52, -132, 22],
    [4, -122, 22.5], [46, -112, 21.5], [92, -112, 18], [138, -100, 15], [156, -58, 12], [130, -24, 9.5], [88, -34, 7.5], [58, -8, 5.5], [82, 26, 4], [130, 34, 2.5], [158, 70, 1.4],
  ],
  tramos: [
    { de: 11.55, a: 12.6, hueco: true, margen: 1 }, { de: 10.9, a: 13.4, margen: 1, abierto: false }, { de: 11.3, a: 12.9, puente: true },
    { de: 5.2, a: 6.8, margen: [2, 3] }, { de: 13.6, a: 15.4, margen: 3 },
  ],
  ramas: [{ ancho: 7, piso: 'arena', blando: true, puntos: [[-120, 86, 8], [-104, 58, 10.5], [-98, 30, 14.5], [-90, 6, 16.6], [-78, -18, 17.8]] }],
  rampas: [{ u: 11.38, ancho: 16.5, largo: 8, alto: 2.6, planeo: 8 }, { u: 2.6, d: 3.6, ancho: 6, largo: 6, alto: 1.8 }],
  turbos: [{ u: 1.3, d: 3 }, { u: 11.05, d: -3.4 }, { u: 11.05, d: 3.4 }, { u: 13.6, d: 0 }, { u: 19.6, d: -3 }],
  cajas: [{ u: 1.8, n: 6 }, { u: 5.6, n: 5 }, { u: 9.4, n: 5 }, { u: 14.4, n: 5 }, { u: 18.3, n: 5 }],
  moviles: [{ tipo: 'roca', u: 3.1, n: 2, sep: 15, salto: 0.45 }, { tipo: 'roca', u: 6.45, n: 2, sep: 13, salto: 0.4 }, { tipo: 'llama', u: 15.4, n: 3, sep: 6, salto: 0.37 }],
  alfajores: [{ u: 0.9, d: -3, n: 6 }, { u: 3.6, d: 3, n: 6 }, { u: 7.4, d: 0, n: 6 }, { u: 11.6, d: 0, n: 10, sep: 5, arco: 4.5, alto: 2.6 }, { u: 15.2, d: 4, n: 6, dd: -0.8 }, { u: 20.2, d: 0, n: 7 }],
};
