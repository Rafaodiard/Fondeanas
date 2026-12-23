# nombres.js

Volver a [[Inicio]] · lo usan [[cuentas.js]], [[server.js]] y [[Salas de los juegos]] · decisión en [[Seguridad y trampas]]

Archivo: `servidor/nombres.js` (2026-12-23, solo servidor). Los nombres que ven los demás.

- `nombreFeo(nombre)`: si tiene una mala palabra. Mira también números por letras (`put0`), letras repetidas, separadas (`c u l o`, `h.d.p`), invisibles y de otros alfabetos.
- `nombreLimpio(v)`: nombre de invitado de hasta 16 letras, sin letras invisibles, acentos apilados ni `<>`. Con una mala palabra devuelve `Jugador NN`.
- `nombreDeCuenta(usuario)`: el de una cuenta; si ya existía con una mala palabra los demás ven `Jugador`.

Listas: `DENTRO` (alcanza con que aparezca), `SUELTAS` (tiene que ser la palabra entera, como `culo`, para no rechazar `calculo`) y `BUENAS` (raíces normales que contienen una de `DENTRO`, como `comput`).

Prueba: `node tools/seguridad/cuentas.mjs`.
