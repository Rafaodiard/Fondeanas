# particulas.js

Volver a [[Inicio]] · lo usan [[efectos.js]], [[estallidos.js]], [[Kartazo]] y [[Gran Tropezón]] · pedido en [[Memoria/Efectos visuales y tormenta|Efectos visuales y tormenta]]

Archivo: `public/js/particulas.js` (solo cliente, 2026-12-23). Motor de partículas sin nada propio de Fortnine, para que lo usen los tres juegos.

- **Se escribe una vez**: cada partícula son 28 números que se guardan al nacer (posición, velocidad, vida, tamaños, gravedad, roce, colores, forma, giro…). El movimiento, el tamaño, el color y cómo se deshace los calcula la placa en el shader, así que en cada cuadro el procesador solo cambia la hora y sube las que nacieron.
- **Un solo dibujo**: rectángulos instanciados en un anillo de tamaño fijo (`max`); si se llena, la nueva pisa a la más vieja. `suma` va de 0 (tapa, como el humo) a 1 (suma luz, como una chispa), y las dos clases salen en la misma llamada.
- **Formas**: `texturaFormas(lado)` dibuja por código una textura con 32 formas (`F`: humo, fuego, chispa, estrella, anillo, astilla, vidrio, hexágono, papel, gota, rayo…), sin archivos de imagen. Guarda también el relieve, para que el humo tenga volumen con la luz.
- **`estilo({...})`**: describe un tipo de partícula. Los campos que aceptan `[min, max]` se sortean por partícula. `ero` = cuánto se deshace en jirones al final; `modo: 'plana'` = acostada sobre una superficie (la velocidad es la normal); `modo: 'tramo'` = estirada entre dos puntos.
- **Uso**: `new Particulas({ max, lado, orden, sesgo })`, `.obj` a la escena, `.tirar(estilo, x, y, z, vx, vy, vz, color, colorFinal, escala, demora, alfa)`, `.update(dt, camara, altoEnPuntos, niebla)` por cuadro, `.borrar(cond)`, `.vaciar()`, `.vivas`, `.soltar()`.
- Las que quedan pegadas a la cámara se apagan, para no tapar la pantalla, y ninguna baja de unos 2,6 puntos de ancho para que no titile de lejos.
- Los colores van en sRGB (`rgb(css)`): el shader escribe directo en pantalla.
