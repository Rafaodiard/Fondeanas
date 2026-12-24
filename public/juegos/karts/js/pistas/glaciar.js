// Glaciar: lago congelado, túnel de hielo y saltos en la nieve. El hielo patina: conviene doblar antes.
export default {
  id: 'glaciar', nombre: 'Glaciar', lugar: 'Hielo y nieve', dificultad: 3, vueltas: 3, ancho: 15, margen: 5, piso: 'asfalto', afuera: 'nieve', hondo: 6,
  largada: 0.5, escala: 1.5,
  eje: [
    [-20, -132, 2], [34, -134, 2], [92, -126, 3], [138, -96, 6], [148, -46, 10], [118, -6, 14], [124, 40, 17], [150, 82, 18], [128, 124, 16], [76, 128, 12],
    [34, 104, 8], [30, 58, 4.5], [-4, 28, 2], [-52, 34, 0.6], [-86, 72, 0.6], [-134, 78, 0.6], [-156, 34, 0.6], [-138, -12, 1.2], [-92, -30, 3], [-84, -70, 4], [-122, -88, 3.8], [-108, -124, 3], [-66, -132, 2.2],
  ],
  tramos: [
    { de: 13.0, a: 16.8, piso: 'hielo', margen: 7 }, { de: 4.2, a: 5.9, tunel: true, piso: 'hielo', margen: 0.8 },
    { de: 9.3, a: 11.2, margen: 3 }, { de: 8.64, a: 9.15, hueco: true, margen: 1.5 }, { de: 17.7, a: 18.6, puente: true, piso: 'madera', margen: 0.5 },
  ],
  ramas: [{ ancho: 6.5, piso: 'nieve', blando: true, puntos: [[134, 58, 17.6], [118, 76, 17.2], [98, 92, 15.2], [84, 108, 13.2], [62, 122, 10.8]] }],
  rampas: [{ u: 8.46, ancho: 18, largo: 8, alto: 2.2, planeo: 2.5 }, { u: 21.6, d: 0, ancho: 8, largo: 6, alto: 1.6 }],
  turbos: [{ u: 1.6, d: 3 }, { u: 3.5, d: -3 }, { u: 10.7, d: 0 }, { u: 14.6, d: 4 }, { u: 17.4, d: 0 }],
  cajas: [{ u: 1.9, n: 6 }, { u: 6.2, n: 5 }, { u: 11.4, n: 5 }, { u: 15.5, n: 6 }, { u: 20.6, n: 5 }],
  moviles: [{ tipo: 'nieve', u: 2.6, n: 2, sep: 14, salto: 0.45 }, { tipo: 'nieve', u: 9.55, n: 2, sep: 14, salto: 0.45 }, { tipo: 'pingui', u: 14.15, n: 4, sep: 4.5, salto: 0.13 }, { tipo: 'pingui', u: 16.25, n: 3, sep: 4.5, salto: 0.3 }],
  alfajores: [{ u: 1.1, d: -3, n: 6 }, { u: 4.6, d: 0, n: 7 }, { u: 7.3, d: 4, n: 6, dd: -0.6 }, { u: 8.68, d: 0, n: 7, sep: 4.6, arco: 3, alto: 2.4 }, { u: 13.4, d: 4, n: 6, dd: -1 }, { u: 18, d: 0, n: 6 }],
};
