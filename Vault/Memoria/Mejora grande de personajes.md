# Mejora grande de personajes

Volver a [[Índice de memoria]] · resultado en [[rig.js]], [[cuerpoVivo.js]] y [[Pipeline del héroe]]

**2026-12-22 · Rafael**

"Necesito que mejores muchisimo el juego. Pone agentes de claude a analizar y hace todos los cambios que necesites. Mejora las animaciones, modelos, jugabilidad etc. Quiero que quede lo mas parecido al juego original. Tomate todo el tiempo que necesites para hacerlo, no tengo problema con gastar tokens o tiempo, prioriza la calidad."

El pedido se repartió en cuatro threads: personajes y animaciones (esta nota), modelos y gráficos de la isla, combate y jugabilidad, interfaz y sonido.

**2026-12-22 · Claude (análisis con cuatro agentes)**

- Lo que más se notaba: las piernas corrían siempre para adelante aunque se caminara de costado o para atrás, el torso quedaba duro con un arma en la mano, los pies patinaban cerca de un 40 % y los rivales nunca miraban para arriba ni para abajo.
- Las 38 skins tenían la misma silueta: el mismo cuerpo con otros colores y un sombrero. Hace falta ropa propia por skin y un cuerpo femenino.
- Orden elegido: 1) moverse, 2) acciones (eliminación, curarse, pico, construir, cambio de arma), 3) proporciones y cara, 4) skins con ropa propia, 5) capas con movimiento y bailes.
- Reparto con el thread de combate: agacharse, trepar y la energía para correr los hace combate; los clips y el dibujo, este thread.

**2026-12-23 · Claude (cuerpo v2 y ropa propia)**

- Hecho: cuerpo nuevo por piezas con un solo material, cuerpo femenino, complexiones robusto y fino, caras y seis peinados por código, y siete prendas con volumen repartidas en 26 de los 38 trajes (tabla en [[skins.js]]). No cambiaron los huesos, la altura, los ids, las rarezas ni los precios.
- Medido con `node tools/skins/laminas.mjs medir -`, los 38 trajes, mínimo / mediana / máximo. Triángulos sin detalle por distancia: 13.600 / 18.900 / 28.700 (antes 55.900 / 59.900 / 69.300). A 30 m: 4.200 / 6.200 / 12.900 (antes 11.800 / 12.200 / 13.200). Llamadas de dibujo: 1 / 6 / 11 (antes 3 / 7 / 14).
- Peso: `personaje.glb` 1,77 MB, `cuerpos.glb` 0,84 MB y `ropa.glb` 1,41 MB: 4,0 MB entre los tres.
- Pendiente: el recluta sigue en unos 25 mil triángulos hasta los 12 m (tiene todo el equipo puesto: correas, bolsillos, rodilleras) y no baja con la distancia hasta más lejos; con los brazos muy arriba, en la espalda de la armadura se ve una rayita de la remera; revisar la ropa agachado cuando esa pose esté en el juego.
- Cómo se rehace: [[Pipeline del héroe]].

**2026-12-23 · Claude (animaciones nuevas)**

- Hecho: caminar, trotar, correr, sprint, salto y espera rehechos en Blender, y 44 clips nuevos ([[Pipeline del héroe]]): agachado, trepar, nadar, derribado, levantar, golpes de pico encadenados, sacar cada arma, tomar escudos, vendarse, botiquín, plano de construcción, granada, cofre, victoria, eliminado y poses de menú. Los demás jugadores ven todo.
- Decisión: al eliminado se lo lleva un dron, como en el juego original, con un diseño propio ([[eliminacion.js]]); el que gana festeja con la cámara adelante.
- Hecho después (mismo día): capas, colas, alas y antenas con movimiento propio ([[colgantes.js]]), y los bailes `Robot`, `Rockero`, `Ola` y `Campeon` con las piernas además de los brazos.

**2026-12-23 · Rafael**

"ese es tu primer  borrador, llevalo al limite"

**2026-12-23 · Claude (segunda pasada)**

- Orden elegido, de lo que más se ve jugando a lo que menos: 1) moverse en ocho direcciones y transiciones, 2) caras, peinados y parpadeo, 3) cabezas de animales y robots, 4) sombreros y equipo de los trajes, 5) menos llamadas de dibujo por personaje, 6) telas y trajes que reaccionan.
- Hechos 1 y 2 ([[rig.js]], [[cuerpoVivo.js]], [[Pipeline del héroe]]) y, el 24/12, 3, 4 y 5 ([[Pipeline de skins]], [[fundirAcc.js]]) y la parte de 6 de los trajes que reaccionan, con luz de borde ([[aspecto.js]]).
- La nuca del mecha parecía una cara (dos toberas y una guarda roja): ahora lleva una espina roja con ranuras de ventilación.
