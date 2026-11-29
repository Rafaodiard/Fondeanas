# Bailes en la tienda

Volver a [[Índice de memoria]] · resultado en [[Bailes]], [[Pipeline del héroe]], [[musica.js]] y [[ruletaBailes.js]]

**2026-11-28 · Rafael**

- "mete bailes en la tienda"

**2026-11-28 · coordinador del proyecto (al pasar el pedido)**

- Una categoría de bailes en la tienda: se compran con pavos, quedan en la cuenta, se equipan y se bailan en la partida con una tecla o un menú, y los demás jugadores los ven por red. Varios bailes distintos animados sobre el personaje. Si algo es ambiguo, lo más simple.

**2026-11-28 · Claude (al hacer el pedido)**

- 10 bailes nuevos, todos originales (ninguno copia un baile de otro juego), animados por código en Blender (`tools/blender/heroe_bailes.py`) con el mismo esqueleto del héroe. El baile que ya existía queda como **Paso Básico**, gratis, para todos.
- Cada baile tiene **su propia música**, sintetizada (sin archivos ni música de nadie), al mismo tempo que la animación. Se escucha la tuya o la de quien baila cerca (hasta 30 m), con su propio volumen en Configuración.
- Se equipan en una **ruleta de 6 lugares**, como en los battle royale: mantener B la abre y el mouse elige; un toque corto repite el último. Se decidió así en vez de una sola ranura porque con muchos bailes comprados una sola obligaba a volver al menú para cambiar.
- Precios 150 a 1200 según la rareza (más baratos que los trajes), uno de los 6 del día de la tienda es siempre un baile, y una caja nueva (**Caja Fiesta**, 350) que solo da bailes.
- El servidor solo deja bailar lo que está en tu ruleta. Los bots también festejan con bailes.
- Mismo control de calidad que el resto de los clips: los brazos no atraviesan el cuerpo más de 1,5 cm en ningún cuadro ([[Brazos sin atravesar el cuerpo]]).
