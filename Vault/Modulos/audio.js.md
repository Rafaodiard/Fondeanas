# audio.js

Volver a [[Inicio]]

Archivo: `public/js/audio.js`. El motor de sonido: reproduce los sonidos de [[sonidos.js]] (rehecho el 2026-12-22). No hay archivos de audio.

## Volumen

- `setVolumen(v)`: volumen general. `setCanal(nombre, v)`: volumen de un canal (`efectos`, `ambiente`, `interfaz`, `musica`, `bailes`). Los llama [[main.js]] con las opciones de [[controles.js]].
- `salidaAudio()` da el contexto y el canal de los bailes para [[musica.js]]. `salidaMusica()` da el canal de la música de fondo ([[musicaFondo.js]]).
- A la salida hay un compresor, para que muchos sonidos juntos no saturen.

## Posición

- `oyente({ camara, donde, max })`: desde dónde se escucha y cuántas voces a la vez como máximo (menos en calidades bajas).
- `tocar(nombre, opts)`: con `pos` calcula el lado, el volumen y un filtro que apaga los agudos de lejos. Lo que está fuera de alcance no se reproduce. Con el tope lleno, entra lo más importante.

## Eco (2026-12-23)

- `ecoLugar({ cuarto, calle, campo })`: cuánto hay de cada eco, de 0 a 1. Lo llama [[sonidoJuego.js]] según dónde está el jugador. Son tres convoluciones cortas (`ECOS`) con la respuesta hecha por código.
- `AL_ECO` dice cuánto manda cada tipo de sonido (tiros, explosiones, obra, pico, cofres, autos). Los pasos solo resuenan adentro.
- `setEco(si)`: se apaga en las calidades `minima` y `muybaja` de [[calidad.js]].

## Lo que se usa desde el juego

- `sfx`: un método por sonido (armas, golpes, escudo roto, recarga, cofres, autos, tormenta, tienda pirata, interfaz). `sfx.reload` devuelve una función que corta la recarga.
- Continuos: motor, derrape, viento, deslizarse y tormenta reciben un nivel en cada cuadro; `sfx.callar()` apaga todos.
- `sfx.motor(v, rpm, pos)`: con `pos` es el auto de otro y se oye del lado que está. Hay un solo motor sonando a la vez: el propio o el ajeno más cercano.
- `sfx.shot(arma, { queda })`: el tiro propio suma la vaina que cae y un tic que sube cuando queda menos de un cuarto del cargador.
- `sfx.elim(racha)`: sube un tono por cada eliminación seguida. `sfx.paso` de un rival cercano baja un momento el ambiente y la música.
- `sfx.abre()` y `sfx.cierra()`: la pausa y el mapa grande.
- `estadoAudio()`: para las pruebas.

Pruebas: `node tools/audio/pruebas.mjs`. Lo usan [[main.js]], [[sonidoJuego.js]], [[sonidoMenu.js]], [[construir.js]], [[manejar.js]], [[mapaHud.js]], [[efectos.js]], [[golpes.js]] y [[pirata.js]].

`sfx.dron(pos)` (2026-12-23): el dron que se lleva al eliminado. La receta `dron` de [[sonidos.js]] sigue los tiempos de [[eliminacion.js]] (llega a los 0,4 s, haz, se deshace de 0,9 a 1,5 y se va); la llama [[main.js]] en `onDeath`.
