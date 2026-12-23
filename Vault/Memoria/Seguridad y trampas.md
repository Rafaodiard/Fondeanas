# Seguridad y trampas

Volver a [[Índice de memoria]] · ver [[trampas.js]], [[nombres.js]], [[cuentas.js]], [[api.js]] y [[validar.js]]

**2026-12-23 · Rafael**

- Pidió aprovechar el último día de su plan de Claude con "cosas que puedas hacer vos con el codigo". De la lista que le pasó el coordinador, este frente es: revisar trampas, cuentas, pavos y panel de admin, y filtrar malas palabras en los nombres.

**2026-12-23 · Claude (al hacer el pedido)**

- Había una trampa de pavos infinitos: pedir por la API la caja `constructor` dejaba el saldo sin número y desde ahí todo se podía comprar. Las tablas que se buscan con un id del cliente (`SKIN`, `CAJA`) ahora no tienen prototipo. Un saldo que haya quedado roto arranca en 0.
- El filtro es solo para los nombres (no toca el chat) y solo rechaza al registrarse: las cuentas que ya existían entran igual, pero si tienen una mala palabra los demás ven "Jugador".
- Las cuentas no tienen mail: quien se olvida la contraseña se la pide a la cuenta admin.
- En la partida cada navegador simula lo suyo, así que [[trampas.js]] revisa lo que manda. Regla: ante la duda se acepta, porque frenar a quien juega bien es peor que dejar pasar una trampa chica. Por eso perdona cortes de red de 2 s y PCs que ven el bus atrasado.
- Se podía volar, pegar a través de paredes, teletransportarse yendo de acompañante en un auto y juntar pavos ganando partidas de segundos contra otra cuenta propia. Ya no.
- No se puede saber desde el servidor: si apunta un programa, ni si alguien modificó el juego en su navegador para ver a través de las paredes. Tampoco se revisa atravesar paredes caminando ni que un auto vuele.
- Tope de 5000 pavos por día jugando partidas, y ganar en menos de 60 s no da la victoria.
