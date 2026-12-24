# estallidos.js

Volver a [[Inicio]] · motor en [[particulas.js]] · lo junta [[efectos.js]] en `fx` · pedido en [[Memoria/Efectos visuales y tormenta|Efectos visuales y tormenta]]

Archivo: `public/js/estallidos.js` (solo cliente, 2026-12-23). Catálogo de efectos sueltos de Fortnine: qué partículas tira cada cosa que pasa. Se miran uno por uno en [[efectos.html]].

- `E`: la tabla de estilos (humo, fuego, chispa, astilla, vidrio…). Se exporta: [[Kartazo]] usa los mismos. `cant(n)` achica la cantidad en *Efectos visuales: Bajos*.
- Las explosiones van por capas con centésimas de diferencia: destello de 2 o 3 cuadros, onda, fuego que frena, chispas, humo y mancha en el piso.

| Función | Cuándo (casi todas desde [[main.js]]) | Qué se ve |
|---|---|---|
| `fogonazo(at, dir, arma)` | cada tiro propio y ajeno | flor y lengua de fuego, chispas, humito y la vaina |
| `impacto(at, n, color, clase, marca)` | `impactoFx`: bala que no pega en un jugador | según el material; `marca` deja el agujero (solo en lo que no se mueve) |
| `golpeJugador(at, escudo, cabeza, roto)` | `hitConfirm` | hexágono y vidrios (escudo), estrella (cabeza), blanco (vida) |
| `escudoRoto(at)` | escudo de alguien que se rompe | hexágonos, onda y vidrios |
| `pico(at, n, color, clase)`, `chispas(at, color, n)` | golpe de pico | astillas, cascotes o chispas |
| `critico(at, n)` | punto débil ([[golpes.js]]) | estrella celeste, anillo y rayitos |
| `arbol(r, roto)`, `roca(r)` | `recursoFx`, con `resHit` y `resGone` | hojas que caen; al romperse, nube, pedazos y polvo |
| `explosion(at, color, escala)` | `explosionFx` | por capas, con sacudida a menos de 45 m |
| `impulso(at, color, radio)` | granada de impulso ([[granadas.js]]) | anillos y rayitos celestes, sin fuego |
| `humoCohete(at, dt, antes)`, `estelaHumo(a, b)` | [[proyectiles.js]] | humo y fuego del cohete; humo finito de las balas que viajan |
| `construir(centro, color, ancho)` | `structAdd` | polvo en la base y brillitos |
| `romper(caja, color, clase)` | `structDel` y `pzRota` a menos de 120 m | pedazos 3D ([[escombros.js]]), astillas y polvo; saca los agujeros de esa pared |
| `recoger(at, color, rareza)`, `cofre(at)` | juntar loot, abrir un cofre a menos de 60 m | brillo (más con más rareza); columna dorada |
| `aterrizar`, `salpicar`, `pisada`, `viento` | moverse | polvo del color del piso, agua, rayitas al caer |
| `curar(at, escudo)`, `eliminado(at, color)`, `festejo(at)` | vida, `death`, ganar | cruces u hexágonos; luz de su color; papelitos y fuegos artificiales |
| `rueda`, `motor`, `turbo` | `autosFx`, autos a menos de 110 m | humo o tierra, motor roto, fuego del escape |
| `fogata` | `fogatasFx`, fogatas a menos de 55 m | llamas, brasas y humo |
| `rayo(x, z)`, `mota(x, y, z)` | [[Tormenta]] | rayo con ramas; motas de la pared |
