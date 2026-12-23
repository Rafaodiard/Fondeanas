# Seguridad y trampas

Volver a [[Índice de memoria]] · ver [[nombres.js]], [[cuentas.js]], [[api.js]] y [[validar.js]]

**2026-12-23 · Rafael**

- Pidió aprovechar el último día de su plan de Claude con "cosas que puedas hacer vos con el codigo". De la lista que le pasó el coordinador, este frente es: revisar trampas, cuentas, pavos y panel de admin, y filtrar malas palabras en los nombres.

**2026-12-23 · Claude (al hacer el pedido)**

- Había una trampa de pavos infinitos: pedir por la API la caja `constructor` dejaba el saldo sin número y desde ahí todo se podía comprar. Las tablas que se buscan con un id del cliente (`SKIN`, `CAJA`) ahora no tienen prototipo. Un saldo que haya quedado roto arranca en 0.
- El filtro es solo para los nombres (no toca el chat) y solo rechaza al registrarse: las cuentas que ya existían entran igual, pero si tienen una mala palabra los demás ven "Jugador".
- Las cuentas no tienen mail: quien se olvida la contraseña se la pide a la cuenta admin.
