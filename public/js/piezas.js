// Piezas del personaje. Cada vértice de personaje.glb, personaje_f.glb y ropa.glb trae en el atributo _PIEZA el número
// de la pieza a la que pertenece (geometry.attributes._pieza en three.js). Con eso aspecto.js pinta cada zona sin
// adivinarla por el color y esconde piezas enteras según el traje.
//
// Esta tabla es la única: la leen el juego y los scripts de Blender (tools/blender/heroe_cuerpo.py la abre como texto).
// Los números NO se cambian ni se reutilizan: están guardados adentro de los GLB. Para agregar una pieza, usar un número
// libre menor que MAX_PIEZAS.
export const MAX_PIEZAS = 64;

export const PIEZAS = {
  // cuerpo
  cara: 0, rapado: 1, ojos: 2, iris: 3, cejas: 4, pestanas: 5, boca: 6, brazos: 7,
  // ropa de base
  camiseta: 8, mangas: 9, dobladillos: 10, chaleco: 11, ribete: 12, arnes: 13, hebillas: 14, bufanda: 15, guantes: 16,
  pantalon: 17, cinturon: 18, trabillas: 19, hebilla_cinturon: 20, bolsillos: 21, radio: 22, funda: 23, correas_pierna: 24,
  cargo: 25, rodilleras: 26, correas_rodilla: 27, botas: 28, suelas: 29, cordones: 30,
  antiparras: 31, lentes: 32, correa_antiparras: 33,
  // peinados (se ve uno solo por traje)
  pelo_jopo: 34, pelo_corto: 35, pelo_largo: 36, pelo_cola: 37, pelo_bob: 38, pelo_trenza: 39, pelo_rodetes: 40,
  coletero: 41,
  // agregadas en v2: hombro desnudo y sisas (musculosas), ruedo de las mangas y manos (los dedos; van aparte del brazo para poder
  // pintar mangas largas)
  hombros: 42, bocamangas: 43, manos: 44, coletero_trenza: 45, brillo_ojos: 46, sisas: 47,
  // prendas de ropa.glb: tela principal, tela secundaria, detalles, herrajes
  prenda_a: 48, prenda_b: 49, prenda_c: 50, prenda_metal: 51,
  placa_a: 57, placa_b: 58,   // chapas de la armadura (mismo color que prenda_a y prenda_b, pintadas como metal)
  // mangas hasta la muñeca con su puño (look.mangas: 'largas')
  mangas_largas: 52, punos: 53,
  barba: 55, panuelo: 56, // look.barba y look.panuelo (el color)
  brazo_alto: 54, // el brazo de la muñeca para arriba (lo tapan las mangas largas)
  camiseta_atras: 59, // la remera menos el frente del medio y el cuello: lo que siempre tapa una campera
};

// ------------------------------------------------------------------------------------------------------------------
// Zonas de color: qué piezas pinta cada clave de color de un traje (look.pantalon, look.guantes...). La hoja de texturas
// guarda la ropa en gris claro (GRIS) y la piel con su color (PIEL): el color final es el de la zona por lo pintado.
export const GRIS = 0.735;
export const PIEL = '#e0a07a';
export const ZONAS = {
  piel: ['cara', 'manos'], brazos: ['brazos', 'brazo_alto'], hombros: ['hombros'],
  pelo: ['pelo_jopo', 'pelo_corto', 'pelo_largo', 'pelo_cola', 'pelo_bob', 'pelo_trenza', 'pelo_rodetes', 'rapado', 'cejas'], barba: ['barba'], panuelo: ['panuelo'], pestanas: ['pestanas'], ojos: ['iris'],
  camisa: ['camiseta', 'camiseta_atras', 'mangas'], manga: ['mangas_largas'], punos: ['punos'], ruedos: ['dobladillos', 'bocamangas', 'sisas'], chaleco: ['chaleco'], ribete: ['ribete'], bufanda: ['bufanda'],
  pantalon: ['pantalon', 'trabillas'], cargo: ['cargo'], guantes: ['guantes'], botas: ['botas'], cordones: ['cordones'], suelas: ['suelas'],
  correas: ['arnes', 'correas_pierna', 'correas_rodilla', 'correa_antiparras'], cinturon: ['cinturon'], bolsillos: ['bolsillos', 'radio', 'funda'], rodilleras: ['rodilleras'],
  metal: ['hebillas', 'hebilla_cinturon'], antiparras: ['antiparras'], lentes: ['lentes'], coletero: ['coletero', 'coletero_trenza'],
};
// Colores del héroe de siempre, y de dónde sale una zona que el traje no nombra ([otra zona del traje, factor de brillo]):
// 'cuero' sigue valiendo para botas, correas, cinturón y ribetes, y 'camisa' para guantes y rodilleras.
export const COLORES = {
  piel: PIEL, pelo: '#4a2f1d', pestanas: '#0e0b0a', ojos: '#3f8f86', camisa: '#3a4149', chaleco: '#d8423a', bufanda: '#2c8073', pantalon: '#62693f', guantes: '#2c3036',
  botas: '#5c3f2a', cordones: '#c9b48c', suelas: '#25262a', correas: '#5a3f2b', bolsillos: '#3a3f3a', rodilleras: '#2f3338', metal: '#b9bec6', antiparras: '#2a2d32', lentes: '#e0a63a', coletero: '#d8423a',
};
export const HEREDA = {
  barba: ['pelo', 1], panuelo: ['bufanda', 1],
  brazos: ['piel', 1], hombros: ['brazos', 1], ruedos: ['camisa', 0.86], manga: ['camisa', 1], punos: ['ruedos', 1], ribete: ['correas', 1], cargo: ['pantalon', 0.94], cinturon: ['correas', 1], pelo: ['cuero', 0.8], botas: ['cuero', 1], correas: ['cuero', 1],
  guantes: ['camisa', 0.9], rodilleras: ['camisa', 0.9], bolsillos: ['correas', 0.85], coletero: ['bufanda', 1],
};
// Qué zonas toca un patrón, brillo o acabado que dice en: ['cuero'] (o camisa, piel...)
export const GRUPOS = {
  cuero: ['correas', 'cinturon', 'ribete', 'botas', 'bolsillos'], camisa: ['camisa', 'manga', 'punos', 'ruedos', 'guantes', 'rodilleras'], pantalon: ['pantalon', 'cargo'], piel: ['piel', 'brazos', 'hombros'], chaleco: ['chaleco'],
};
// Lo que se esconde junto (look.ocultar acepta estos nombres o el de una pieza suelta). Sin chaleco no hay de dónde colgar
// el arnés ni los bolsillos, así que se van con él.
export const CONJUNTOS = {
  chaleco: ['chaleco', 'ribete', 'arnes', 'hebillas', 'bolsillos', 'radio'], arnes: ['arnes', 'hebillas', 'bolsillos', 'radio'], bolsillos: ['bolsillos', 'radio'], bufanda: ['bufanda'],
  funda: ['funda', 'correas_pierna'], rodilleras: ['rodilleras', 'correas_rodilla'], cargo: ['cargo'], guantes: ['guantes'], antiparras: ['antiparras', 'lentes', 'correa_antiparras'],
  cinturon: ['cinturon', 'trabillas', 'hebilla_cinturon'], tactico: ['chaleco', 'ribete', 'arnes', 'hebillas', 'bolsillos', 'radio', 'funda', 'correas_pierna', 'rodilleras', 'correas_rodilla', 'bufanda'],
};
// Lo que tapa cada prenda de ropa.glb (look.ropa): se esconde solo, así no asoma al moverse
const _REMERA = ['camiseta', 'camiseta_atras', 'dobladillos', 'mangas', 'bocamangas', 'mangas_largas', 'punos', 'hombros', 'sisas', 'brazo_alto'], _MANGAS = ['mangas', 'bocamangas', 'mangas_largas', 'punos', 'hombros', 'sisas', 'brazo_alto'];
export const PRENDAS = {
  buzo: ['chaleco', 'bufanda', 'cinturon', ..._REMERA],
  capucha: ['antiparras'],
  campera: ['chaleco', 'cinturon', 'camiseta_atras', ..._MANGAS],               // debajo se ve la remera
  tapado: ['chaleco', 'camiseta_atras', 'cinturon', 'funda', 'cargo', ..._MANGAS],
  tunica: ['chaleco', 'camiseta_atras', 'cinturon', 'funda', 'cargo'],          // las mangas son las del cuerpo
  recto: ['pantalon', 'cargo', 'rodilleras', 'funda'],
  armadura: ['chaleco', 'camiseta_atras', 'cinturon', 'funda', 'cargo', 'rodilleras', 'cordones'],
};
// Peinados de cada cuerpo (el primero es el de siempre)
export const PEINADOS = { m: ['jopo', 'corto', 'largo'], f: ['cola', 'bob', 'trenza'] };
// todo lo que está de la nuca para arriba: se esconde con una cabeza entera
export const CABEZA = ['ojos', 'iris', 'brillo_ojos', 'cejas', 'pestanas', 'boca', 'rapado', 'antiparras', 'lentes', 'correa_antiparras'];
