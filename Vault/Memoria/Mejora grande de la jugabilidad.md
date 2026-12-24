# Mejora grande de la jugabilidad

Volver a [[Índice de memoria]] · los otros frentes del mismo pedido: [[Mejora grande de personajes]]

**2026-12-22 · Rafael**

"Necesito que mejores muchisimo el juego. Pone agentes de claude a analizar y hace todos los cambios que necesites. Mejora las animaciones, modelos, jugabilidad etc. Quiero que quede lo mas parecido al juego original. Tomate todo el tiempo que necesites para hacerlo, no tengo problema con gastar tokens o tiempo, prioriza la calidad."

**2026-12-22 · Claude (análisis con cinco agentes: armas, movimiento, construcción, red, loot y ritmo)**

- Lo más grave: un solo mensaje mal armado cerraba el servidor con todas las salas adentro.
- Errores que se notaban jugando: se perdían tiros de las armas rápidas con la red a los saltos (22 de 28 llegaban), un perdigón a la cabeza hacía que toda la escopeta contara como cabeza, la munición subía y bajaba sola, la partida no terminaba si los rivales se desconectaban y con el pico en la mano se cambiaba el arma del primer lugar sin avisar.
- Construcción: cada pieza espera la ida y vuelta al servidor, y pared + rampa desde el piso te deja trabado.
- Orden elegido: 1) servidor y errores del combate, 2) armas, 3) construcción, 4) movimiento, 5) red, 6) objetos nuevos y ritmo, 7) equipos.
- Armas (paso 2): se usaron números parecidos a los del género. El tiro del francotirador y el cohete viajan y los resuelve el que tira, porque es quien ve contra qué chocan; el servidor revisa que el tiempo de viaje cierre.
- Construcción (paso 3, 2026-12-23): las piezas se muestran sin esperar al servidor, que las confirma o las saca. La rampa va contra la pared que se tiene adelante, como en el género, para poder subir corriendo.
- Movimiento (paso 4, 2026-12-23): correr pasa de 6 a 7 m/s y el sprint gasta energía, como en el género actual. Agacharse y deslizarse comparten Ctrl. El daño por caída pasó al servidor, con una tabla por metros en vez de por velocidad. Los tiros le pegan a la pose que se ve (cabeza del esqueleto) y no a una altura fija.
- Red (paso 5, 2026-12-23): los rivales se dibujan un poco atrás en el tiempo a cambio de que se muevan parejo, como hacen los juegos del género. Quien pierde la conexión tiene 20 s para volver con el mismo personaje; mientras tanto queda expuesto.
- Armas nuevas (paso 6, 2026-12-23): escopeta táctica, revólver y rifle de ráfaga, con modelos propios. Para que no salgan más armas en total, las de antes bajan un poco su peso en el loot. El cartel que compara armas mostraba diez veces el daño de la escopeta: corregido.
- Granadas, suministros y final de la tormenta (paso 7, 2026-12-23): dos granadas (una explota, la otra empuja) y cajas en globo, como en el género pero con diseño propio. La zona final se mueve para que no gane el que se queda quieto en un fuerte; la partida dura unos dos minutos más en la isla entera. Las explosiones ya no atraviesan paredes. Los bots no usan granadas porque se van a sacar.
- Equipos (paso 8, 2026-12-23): solos, dúos y escuadrones, con derribado al que un compañero levanta en 8 s, como en el género. Las marcas del mapa pasan a verse solo en el equipo. Los bots no entran al equipo de una persona, porque se van a sacar. De paso se arreglaron dos cosas de la pantalla: la barra al abrir un cofre no se veía bien y el cartel de pavos del final salía estirado, las dos por estilos del menú que pisaban a los de la partida.

**2026-12-23 · Rafael**

"ese es tu primer borrador, llevalo al limite". El plan de Claude se termina el 2026-12-24, así que lo que sigue se sube por partes chicas y probadas.

**2026-12-23 · Claude (segunda vuelta)**

- Puertas (parte 1): las casas arrancan cerradas y se abren con E o corriendo, como en el género. Se abren para el lado contrario al del jugador y abiertas no frenan a nadie, para que no se enganchen al pasar. Las paredes construidas con hueco de puerta también llevan hoja. Ver [[Puertas]].
- Trampas y trampolines (parte 2): van en las construcciones y mirando al suelo traen su piso, para que sirvan sin saber construir. Los pinchos avisan con un ruido antes de salir, así se puede escapar. El trampolín lo usa cualquiera, también un rival. Ver [[Trampas de pinchos y trampolines]].
- Volver a la partida (parte 3): en equipos, el eliminado cae de nuevo a los 30 s mientras quede un compañero en pie, como en el modo recarga del género. Es para que en partidas de pocos nadie quede mirando mucho rato. Al final de la tormenta ya no se vuelve, así la partida termina. Los bots no vuelven porque se van a sacar. Ver [[Equipos y derribado]].
- Fogata (parte 4, 2026-12-24): usa el mismo sistema que las trampas. Cura a cualquiera que esté al lado, también a los rivales, así que conviene ponerla a cubierto. Las máquinas y la mesa de mejoras que habían quedado como idea se hicieron después (abajo).
- Primera partida más justa (2026-12-24, salió de la revisión del otro frente jugando partidas completas): los bots en Fácil y Normal le pegan bastante menos a quien recién cae o no tiene arma, y el nombre de los rivales ya no se ve sobre la cabeza, como en el género.

**2026-12-24 · Rafael**

"Ok, mejora por mil los 3 juegos." Quedó un thread para todo Fortnine.

**2026-12-24 · Claude (tercera vuelta)**

- Canjeadoras y bancos de mejoras: la idea de las máquinas y la mesa es del género; el diseño, los nombres, los precios y pagar con cualquier mezcla de materiales son propios. Los precios los eligió Claude y se cambian en `public/js/puestos.js`. Ver [[Canjeadoras y bancos de mejoras]].
- Se pensó una antena para que vuelvan los compañeros eliminados y se dejó de lado: ya vuelven solos a los 30 s.
- Ritmo de los bots: jugando una partida entera como invitado, a los dos minutos quedaban 3 de 12 porque los bots se eliminaban entre ellos. Ahora aflojan entre ellos si van más rápido que la tormenta. Medido con 12 bots en Normal (dos partidas antes, tres después): a los 135 s quedaban 7 y 3, ahora 5, 6 y 6; a los 270 s quedaba 1 (en la otra, 1 ya a los 225 s), ahora 3, 2 y 2. Son pocas partidas y la mejora es moderada. Ver [[Bots]].
- Editar antes de poner (era la última idea anotada sin hacer): F sobre la pieza transparente. Claude decidió que la forma quede puesta hasta volverla entera o cambiar de partida, con un punto amarillo en la barra. Ver [[Construcción]].
