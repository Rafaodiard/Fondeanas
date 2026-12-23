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
  // agregadas en v2: hombro desnudo (musculosas), ruedo de las mangas y manos (los dedos; van aparte del brazo para poder
  // pintar mangas largas)
  hombros: 42, bocamangas: 43, manos: 44, coletero_trenza: 45, brillo_ojos: 46,
  // prendas de ropa.glb: tela principal, tela secundaria, detalles, herrajes
  prenda_a: 48, prenda_b: 49, prenda_c: 50, prenda_metal: 51,
};
