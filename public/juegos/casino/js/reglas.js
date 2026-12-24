// Las reglas de la partida de La Última Ficha: noches, objetivo, pisos y qué juegos tiene cada uno. Lo usan el servidor
// (servidor/juegos/casino.js), que lleva la plata, y el navegador, que la muestra. Las reglas de cada juego de azar están
// en reglas/<id>.js.
//
// La plata es de la partida y de todos los de la sala. No tiene nada que ver con los pavos de la cuenta.
export const ID = 'casino';
export const MAX = 6;                    // personas por sala
export const PLATA_INICIAL = 1000;
export const SUBE = 1.15;                // cuánto sube el objetivo de base cada noche
export const GANANCIA_MINIMA = 1.10;     // si llegaste con de más, igual hay que ganar un 10 %
export const EXTRA_NOCHE = 0.10;         // el juego de la noche paga esto de más sobre lo ganado
export const TOPES = [1, 0.5, 0.25];     // qué parte de la plata de todos puede apostar uno de una vez
export const APUESTA_SIEMPRE = 50;       // con tope, hasta acá se puede igual

export const PISOS = [
  { n: 1, noche: 1, nombre: 'Salón Clásico', lema: 'Los de siempre: ruleta, cartas y dados.' },
  { n: 2, noche: 2, nombre: 'La Kermés', lema: 'Juegos de feria: carpinchos, clavos y una rueda gigante.' },
  { n: 3, noche: 4, nombre: 'Sala de los Nervios', lema: 'Acá siempre se puede seguir un poco más. Ese es el problema.' },
  { n: 4, noche: 6, nombre: 'El Zoológico', lema: 'Los animales no hacen caso. Por eso se apuesta.' },
  { n: 5, noche: 8, nombre: 'La Terraza', lema: 'Bajo las estrellas juega gente que no se ve en los otros pisos.' },
];
export const JUEGOS = [
  { id: 'ruleta', piso: 1, nombre: 'Ruleta', lema: 'Un número, un color o una docena.' },
  { id: 'blackjack', piso: 1, nombre: 'Blackjack', lema: 'Llegá a 21 sin pasarte.' },
  { id: 'tragamonedas', piso: 1, nombre: 'Tragamonedas', lema: 'Tres iguales en la línea del medio.' },
  { id: 'poker', piso: 1, nombre: 'Video póker', lema: 'Guardá las buenas y cambiá el resto.' },
  { id: 'dados', piso: 1, nombre: 'Dados', lema: 'Con o contra el que tira.' },
  { id: 'bacara', piso: 1, nombre: 'Punto y banca', lema: 'Gana el que queda más cerca de 9.' },
  { id: 'carpinchos', piso: 2, nombre: 'Carrera de carpinchos', lema: 'Elegí a tu carpincho y alentalo.' },
  { id: 'lluvia', piso: 2, nombre: 'Lluvia de fichas', lema: 'Cae entre los clavos. Las puntas pagan más.' },
  { id: 'rueda', piso: 2, nombre: 'Rueda de la fortuna', lema: 'Sol, luna, estrella, pez o corona.' },
  { id: 'globo', piso: 3, nombre: 'El globo', lema: 'Cobrá antes de que explote.' },
  { id: 'baldosas', piso: 3, nombre: 'Baldosas flojas', lema: 'Cada paso paga más, hasta que pisás mal.' },
  { id: 'mayormenor', piso: 3, nombre: 'Mayor o menor', lema: '¿La próxima carta es más alta o más baja?' },
  { id: 'vaca', piso: 4, nombre: 'La vaca loca', lema: 'Pasea, pasea, y en algún pastito…' },
  { id: 'gallina', piso: 4, nombre: 'La gallina en la ruta', lema: 'Diez carriles. Nadie te obliga a cruzarlos todos.' },
  { id: 'pulpo', piso: 4, nombre: 'El pulpo', lema: 'Piedra, papel o tijera contra ocho brazos.' },
  { id: 'tarot', piso: 5, nombre: 'Cartas del destino', lema: 'Tres cartas que multiplican todo, o lo borran.' },
  { id: 'parca', piso: 5, nombre: 'Los dados de la Parca', lema: 'Ella elige primero. Pensá bien la respuesta.' },
  { id: 'constelacion', piso: 5, nombre: 'Constelaciones', lema: 'Elegí cinco estrellas y mirá cuáles se encienden.' },
];
export const juegoDe = (id) => JUEGOS.find((j) => j.id === id) || null;

const paso = (n) => (n < 5000 ? 50 : n < 20000 ? 100 : n < 100000 ? 500 : 5000);
/** El objetivo de una noche según con cuánta plata se llega al casino. */
export function objetivoDe(noche, plata) {
  const base = PLATA_INICIAL * SUBE ** noche, n = Math.max(base, plata * GANANCIA_MINIMA), p = paso(n);
  return Math.max(Math.round(base / p) * p, Math.ceil(Math.round(plata * GANANCIA_MINIMA) / p) * p);
}
export const pisosAbiertos = (noche) => PISOS.filter((p) => p.noche <= noche);
export const pisoNuevo = (noche) => PISOS.find((p) => p.noche === noche && noche > 1) || null;
export const juegosAbiertos = (noche) => { const n = pisosAbiertos(noche).length; return JUEGOS.filter((j) => j.piso <= n); };
/** Lo más que puede apostar uno de una vez con esa plata y ese tope. */
export const maximo = (plata, tope = 1) => (tope >= 1 ? plata : Math.min(plata, Math.max(APUESTA_SIEMPRE, Math.floor(plata * tope))));
/** Lo que se cobra de más por ser el juego de la noche: solo sobre la ganancia. */
export const extraNoche = (devuelve, apostado) => (devuelve > apostado ? Math.ceil((devuelve - apostado) * EXTRA_NOCHE) : 0);
