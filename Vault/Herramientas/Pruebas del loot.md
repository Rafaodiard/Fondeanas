# Pruebas del loot

Volver a [[Inicio]] · prueba [[lugarLoot.js]] y el salto de [[loot.js]] · sistema: [[Loot y rarezas]]

Archivo: `tools/loot/pruebas.mjs` (2026-11-26). Se corre con `node tools/loot/pruebas.mjs` (sin navegador, unos 2 s) y termina con `todo OK`. Revisa que el camino recto de donde sale cada objeto a donde queda no pase por adentro de nada alto (revisión propia, cada 2 cm, independiente del algoritmo), que quede apoyado en un piso y que no esté metido en nada:

- Los 88 cofres del mapa (5 objetos, 6 veces cada uno). Compara con el reparto de antes: 1164 de 2640 objetos salían del otro lado de una pared; ahora ninguno.
- Un tercio de los lugares de loot del mapa, como si alguien muriera o soltara 8 cosas ahí.
- Ventanas: lo que se suelta al lado de un vidrio no sale por la ventana (188 lados probados).
- Construcciones de un jugador en campo abierto: cuarto de 4 paredes (nada sale), pared con puerta (sale solo por la puerta), pared nueva encima de un objeto (sale para su lado), piso nuevo a la altura de un objeto (queda arriba), piso de arriba que se rompe (cae), rampa por debajo (no se mete en la rampa ni aparece arriba), techo bajo (`techoLoot`).
- Agua: lo que suelta alguien nadando queda cerca de la superficie.
- En campo abierto sigue saliendo a 1-1,8 m.
- Cliente: el salto desde el cofre ([[loot.js]] `animarLoot` con el `world`) no corta el piso de un balcón y no pasa un techo bajo.

## Cofres con mantener y recogida automática

Archivo: `tools/loot/recoger.mjs` (2026-11-29). `node tools/loot/recoger.mjs` (unos 2-3 minutos con el navegador; `SIN_NAVEGADOR=1` lo saltea; `CAPTURAS=carpeta` guarda `cofre_mantener.png` y `recoger_solo.png`). Levanta [[server.js]] en otro puerto y revisa:

- Servidor: sin `chestStart`, antes de tiempo, cancelado o alejándose el cofre no se abre; manteniendo `CHEST_HOLD` sí. En pleno salto nada se agarra solo; después la munición y la madera se agarran solas, el arma y la curación no, el arma se sigue agarrando con `pickup` y a 2,1 m no se agarra nada. Con `SF_MATS al tope (500)` la madera queda en el piso.
- Pared en el medio (la misma cuenta que `recogerSolo`): desde cada lugar de loot hacia 16 lados, todo lado con una pared o vidrio en el medio queda tapado (128 de 128) y casi todos los libres quedan libres.
- Navegador (Playwright + swiftshader): el cartel dice que hay que mantener, la barra se llena, soltar antes cancela, mantener abre el cofre y la madera se agarra sola con aviso. Para ver la barra a medio llenar pone el reloj de la página en cámara lenta.

Correrla después de tocar [[lugarLoot.js]], [[colision.js]], [[construccion.js]], [[planos.js]] o el reparto del loot en [[server.js]].

- `node tools/loot/alcance.mjs` (2026-12-24): los 88 cofres y los 279 lugares de loot se agarran parado al lado, y ninguno desde atrás de una pared.
