# Efectos visuales y tormenta

Volver a [[Índice de memoria]] · resultado en [[efectos.js]] y [[Tormenta]]

**2026-11-29 · Rafael**

"Agrega efectos visuales, en todos lados pero principalmente en la tormenta, muchas veces no se nota que estas en la zona".

**2026-11-29 · Claude (al hacer ese pedido)**

- Por qué no se notaba: el servidor saca la vida de la tormenta en golpes de 0,1 a 1,5 diez veces por segundo; con 1 o 2 de daño por segundo cada golpe era menor a 0,5 y no prendía la viñeta roja, no sonaba nada (el sonido de daño estaba apagado para la tormenta) y adentro se veía igual que afuera.
- Se hizo: bruma violeta que tapa la vista y tiñe el cielo estando adentro, viñeta violeta que late una vez por segundo con un zumbido, aviso fijo con el daño por segundo y una flecha con la distancia a la zona segura, motas y relámpagos con trueno, sonido de la tormenta, pared animada que se ve más fuerte de cerca y anuncio cuando empieza a cerrarse.
- Además, en todo el juego: estelas de bala que viajan, fogonazos, impactos con chispas y polvo del color de lo golpeado, explosiones con fuego y humo, polvo al construir, escombros y polvo al romper, brillo al juntar loot, polvo al aterrizar y al correr, salpicadura en el agua, brillo al curarse o ponerse escudo, desintegración al ser eliminado, indicador de dónde vino el daño, bordes rojos con poca vida y sacudida de cámara.
- Rendimiento (otro pedido de Rafael en paralelo): todas las partículas son dos llamadas de dibujo con tope fijo y las estelas una; las motas de la tormenta se calculan en la placa. Las líneas y mallas nuevas que se creaban en cada tiro o chispa se sacaron. Opciones *Efectos visuales* (Altos / Bajos) y *Sacudida de cámara* en Video.

**2026-12-23 · Rafael**

"Mejora los efectos y las partículas, bastante en juegos reales." (Claude lo leyó como: basate en juegos reales, y en los tres juegos de la página.)

**2026-12-23 · Claude (al hacer ese pedido)**

- Los efectos son propios; de los juegos reales se tomó cómo están armados: capas con centésimas de diferencia, destello de pocos cuadros, fuego que frena, humo que se deshace, y que la forma y el color digan qué pasó (celeste con vidrios = escudo, estrella amarilla = cabeza).
- Un solo motor para los tres juegos ([[particulas.js]]), calculado en la placa, para que ande en compus flojas. Fue en tres partes: Fortnine (PR #99), Kartazo (PR #102) y Gran Tropezón (2026-12-24).
- La vitrina `/efectos.html` queda para mirar y retocar cada efecto sin jugar.
