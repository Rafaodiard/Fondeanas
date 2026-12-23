# assets.js

Volver a [[Inicio]] · [[Arquitectura]]

Archivo: `public/js/assets.js`. Carga los modelos de [[Modelos GLB]].

- `loadAssets(onProgress)`: carga con `GLTFLoader` (+ `MeshoptDecoder`) los archivos `personaje`, `cuerpos` (cuerpo femenino y complexiones), `ropa` (prendas con piel), `animaciones_armas`, `animaciones_caida`, `animaciones_movimiento`, `animaciones_acciones`, `bus`, `auto`, `paracaidas`, `cofre`, `armas`, `armas_nuevas` (`juntarArmas()` la suma a `armas`), `animaciones_revolver`, `objetos`, `skins` (`casa.glb` ya no se carga: las casas del mapa salen de [[planos.js]]; los árboles y las rocas, desde el 2026-12-23, de [[vegetacion.js]]). Si uno falla, avisa en consola y el juego usa el modelo procedural de [[models.js]]. Los clips de `animaciones_armas.glb` (recargas, bombeo) y de `animaciones_caida.glb` (caída, paracaídas, aterrizaje, deslizarse) se suman a los de `personaje.glb`.
- `loadAssets(onProgress, { mitad })` (2026-12-23): con `mitad`, `TexturasChicas` achica a la mitad de lado las texturas de más de 512 apenas se leen. Lo decide `texturasALaMitad` de [[calidad.js]].
- `ASSETS` y `ANIMS`: escenas y animaciones cargadas, por nombre.
- `cloneAsset(name, child, tints)`: copia profunda; los materiales cuyo nombre está en `tints` se clonan y se tiñen (`Rareza` y `Tinte` además brillan un poco).

Lo usan [[main.js]], [[models.js]], [[rig.js]] y [[visor.html]].

## Bailes (2026-11-28)

`animaciones_bailes.glb` se carga con el resto y sus clips se suman a los de `personaje` (como `animaciones_armas` y `animaciones_caida`). Ver [[Bailes]].

## De dónde se bajan (2026-12-23)

Antes de cargar espera a `cdnListo` ([[cdn.js]]). Si un modelo falla, lo pide otra vez al servidor con `?local`.
