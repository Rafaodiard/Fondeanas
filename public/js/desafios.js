// Desafíos del día: tres por cuenta, uno fácil, uno intermedio y uno difícil. Los sortea y los cuenta el servidor
// (servidor/desafios.js); este catálogo lo comparten los dos lados, así por la red viajan solo el id y cuánto se lleva.
//   que: qué se cuenta (los avisos salen de server.js) · meta: hasta cuánto · pavos: premio (y la misma cantidad de XP)
export const DESAFIOS = [
  // fáciles
  { id: 'cofres', nivel: 0, que: 'cofre', meta: 7, pavos: 60, texto: 'Abrí 7 cofres', icono: 'cofre' },
  { id: 'partidas', nivel: 0, que: 'partida', meta: 3, pavos: 60, texto: 'Jugá 3 partidas de más de un minuto', icono: 'reloj' },
  { id: 'curarse', nivel: 0, que: 'curar', meta: 4, pavos: 60, texto: 'Curate o ponete escudo 4 veces', icono: 'vida' },
  { id: 'construir', nivel: 0, que: 'construir', meta: 40, pavos: 60, texto: 'Construí 40 piezas', icono: 'piedra' },
  { id: 'materiales', nivel: 0, que: 'material', meta: 600, pavos: 60, texto: 'Juntá 600 materiales con el pico', icono: 'madera' },
  { id: 'autos', nivel: 0, que: 'auto', meta: 2, pavos: 60, texto: 'Subite a un auto 2 veces', icono: 'auto' },
  // intermedios
  { id: 'danio', nivel: 1, que: 'danio', meta: 800, pavos: 90, texto: 'Hacé 800 de daño a rivales', icono: 'baja' },
  { id: 'bajas', nivel: 1, que: 'baja', meta: 5, pavos: 90, texto: 'Eliminá a 5 rivales', icono: 'baja' },
  { id: 'escopeta', nivel: 1, que: 'baja_escopeta', meta: 3, pavos: 90, texto: 'Eliminá a 3 rivales con escopeta', icono: 'baja' },
  { id: 'rifle', nivel: 1, que: 'baja_rifle', meta: 3, pavos: 90, texto: 'Eliminá a 3 rivales con un rifle', icono: 'baja' },
  { id: 'cabeza', nivel: 1, que: 'baja_cabeza', meta: 3, pavos: 90, texto: 'Eliminá a 3 rivales con un tiro a la cabeza', icono: 'cabeza' },
  { id: 'top3', nivel: 1, que: 'top3', meta: 2, pavos: 90, texto: 'Quedá entre los 3 primeros 2 veces', icono: 'gente' },
  { id: 'suministro', nivel: 1, que: 'suministro', meta: 1, pavos: 90, texto: 'Abrí un suministro que cae del cielo', icono: 'caida' },
  // difíciles
  { id: 'victoria', nivel: 2, que: 'victoria', meta: 1, pavos: 150, texto: 'Ganá una partida', icono: 'gente' },
  { id: 'bajas_muchas', nivel: 2, que: 'baja', meta: 12, pavos: 150, texto: 'Eliminá a 12 rivales', icono: 'baja' },
  { id: 'danio_mucho', nivel: 2, que: 'danio', meta: 2500, pavos: 150, texto: 'Hacé 2.500 de daño a rivales', icono: 'baja' },
  { id: 'lejos', nivel: 2, que: 'baja_lejos', meta: 2, pavos: 150, texto: 'Eliminá a 2 rivales a más de 60 metros', icono: 'baja' },
];
export const DESAFIO = Object.fromEntries(DESAFIOS.map((d) => [d.id, d]));
export const BONO_DESAFIOS = 100; // pavos de más por terminar los tres del día
export const LEJOS_DESAFIO = 60;  // metros
export const PARTIDA_MINIMA = 60; // segundos para que una partida cuente
