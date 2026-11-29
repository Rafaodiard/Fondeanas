# Cofres con mantener y recogida automática

Volver a [[Índice de memoria]] · resultado en [[Loot y rarezas]], [[Pruebas del loot]] y [[Protocolo de red]]

**2026-11-29 · Rafael**

"Hace que los cofres haya que mantener para abrirlos, que las balas y los materiales se agarren automaticamente".

**2026-11-29 · Claude (al hacer ese pedido)**

- Cofres: se mantiene la tecla de interactuar 1 segundo (`CHEST_HOLD` en items.js) con una barra que se llena; soltar o alejarse lo cancela. El servidor controla el tiempo (no se puede abrir sin mantener) y los bots también mantienen.
- Se agarran solos la munición y los materiales (madera, piedra y metal) al pasar a menos de 1,7 m, también para los bots, sin pared en el medio y solo si entran; lo que no entra queda en el piso. Armas y curaciones siguen con la tecla (lo pidió así el coordinador del proyecto al pasar el pedido).
- Lo recién salido del cofre espera 0,7 s (lo que dura el salto) antes de poder agarrarse solo.
- De paso: antes la munición que no entraba (al máximo) se perdía al agarrarla; ahora queda en el piso.
