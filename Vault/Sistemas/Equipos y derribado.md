# Equipos y derribado

Volver a [[Inicio]] · código en [[equipos.js]], [[equipos.js (servidor)]] y [[equipoJuego.js]] · desde el 2026-12-23

- **Modos**: el anfitrión elige *Solos*, *Dúos* o *Escuadrones* en la sala; queda guardado para la próxima (opción *Modo al crear una sala*). *Jugar con bots* desde el menú siempre es en solos.
- **Armar los equipos**: se arman solos. En la sala, la lista se agrupa por equipo y cada uno puede pasarse a otro con lugar o armar uno nuevo. Los bots no entran al equipo de una persona.
- **Sin fuego amigo**: ni con armas, ni con granadas (la de impulso sí empuja), ni con autos.
- **Derribado**: el que se queda sin vida mientras un compañero sigue en pie queda en el piso con 100 de vida, que baja 2 por segundo (50 s). Se arrastra a 1,7 m/s y no puede hacer otra cosa que mirar el mapa, marcar y chatear. Los rivales lo pueden rematar.
- **Levantar**: al lado (2,4 m), manteniendo la tecla de interactuar 8 s; queda con 30 de vida. Cualquier otra acción lo corta y mientras tanto no pierde vida.
- **Eliminado el equipo**: si no queda nadie en pie, los que estaban derribados caen juntos. El puesto es el del equipo y la eliminación es del que derribó.
- **Volver a la partida**: el eliminado (persona) con el equipo todavía en pie cae de nuevo del cielo a los 30 s, a 18 a 34 m de un compañero en pie, adentro de la zona y 110 m arriba. Trae una pistola, 48 balas, 50 de madera y 25 de escudo; sus eliminaciones y su daño siguen contando. Cada eliminación de su equipo le baja 5 s a la espera. Desde la fase 6 de la tormenta (el tercer círculo cerrado) el que cae ya no vuelve; el que estaba esperando, sí. Si cae el equipo entero, no vuelve nadie. Los pavos se cobran cuando queda eliminado el equipo o termina la partida. Números en `VUELTA` de [[equipos.js]].
- **Fin**: gana el último equipo; los pavos por ganar los cobran todos, también los que ya habían caído. Si está toda la gente en un solo equipo y sin bots, la partida es para explorar.
- **Mirar**: el eliminado mira a sus compañeros mientras quede alguno.
- **Mapa**: los compañeros se ven con una flecha de su color (cruz roja si están derribados) y las marcas las ve solo el equipo ([[Mapa y marcas]]).
- **Poses**: gatear y arrodillarse para levantar son los clips `Derribado`, `DerribadoGatear` y `Reviviendo` ([[rig.js]]).
- Red: [[Protocolo de red]]. Pruebas: `node tools/equipos/pruebas.mjs` (reglas y servidor) y `node tools/equipos/navegador.mjs` (en el juego); volver a la partida: `node tools/equipos/volver.mjs` y `volver_navegador.mjs`.
