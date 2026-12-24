# ambiente.js

Volver a [[Inicio]] · lo usan [[main.js]] y [[mapa.html]] · pedido en [[Mejora grande del mundo]]

Archivo: `public/js/ambiente.js` (2026-12-22). Luz, cielo y nubes de la isla en un solo lugar: el juego y el visor del mapa se ven igual.

- `prepararTono(renderer)`: tono `NeutralToneMapping` (antes ACES, que apagaba los verdes y ennegrecía las sombras). También cambia las fotos de [[iconos.js]], que usan el mismo dibujante.
- `crearAmbiente(scene, { sombra, mapa, lejos })`: fondo, niebla, luz del cielo con rebote cálido neutro, sol con sombras, cúpula del cielo y nubes de cerca. Devuelve `{ hemi, sol, nubes, cupula, actualizar(segundos, foco, tormenta) }`; `actualizar` va una vez por cuadro.
- **Cúpula**: el horizonte copia el color de la niebla en cada cuadro (la isla y el mar se funden con él). Las nubes lejanas son una sola textura armada al cargar (`texturaNubes`), una lectura por píxel: se ven en todas las calidades. `tormenta` (0 a 1, `fx.k` de [[efectos.js]]) la tiñe de violeta. `scene.background` sigue siendo `#7cc8ff` porque [[efectos.js]] lo tiñe y lo devuelve exacto.
- **Nubes de cerca**: bollos instanciados entre 330 y 420 m de alto; las apaga [[calidad.js]] en las calidades bajas.
- La cúpula del cielo se dibuja después de todo lo opaco (`renderOrder` 10, 2026-12-23): no se pinta lo tapado.
- `RELOJ`: segundos que usan el agua y las nubes. Se avanza una vez por cuadro.
- La sombra usa `bias` −0,0001 y `normalBias` 0,05: con el corrimiento de antes (0,3 m) la luz se colaba al pie de las paredes.
