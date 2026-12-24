# Tormenta

Volver a [[Inicio]] · código en [[server.js]] (`startMatch`, `stormAt`, `tick`), [[zonaJuego.js]] (las fases según cuántos juegan), [[main.js]] (`stormAt`, `updateStorm`) y [[efectos.js]] (cómo se ve)

- Empieza junto con el bus. Las fases las arma `planearPartida` de [[zonaJuego.js]] según cuántos juegan ([[Mapa según los jugadores]]).
- **Isla entera** (1 jugador o 18 o más): el centro final se elige al azar cerca del medio de la isla. Fases (segundos desde el arranque → radio, daño por segundo):

| t | radio | daño/s |
|---|---|---|
| 0–130 | 900 (0,75 × isla) | 1 |
| 130–185 | se achica a 330 | 2 |
| 245–290 | se achica a 140 | 5 |
| 335–370 | se achica a 45 | 8 |
| 400–430 | se achica a 20 y se corre | 10 |
| 430–455 | se achica a 8 y se corre | 10 |
| 455–480 | se cierra a 0 | 15 |

- **Isla más chica** (2 a 17 jugadores, la isla es físicamente más chica: [[Mapa según los jugadores]]): el primer círculo tiene radio r + 30 (r de 170 a 461 m, el radio de la isla) y tapa toda la isla, costa incluida, centrado en ella. Después r → max(90, 0,66 r) → max(55, 0,28 r) → max(25, 0,09 r) → max(11, 0,04 r) → 8 → 0, con el último centro en tierra. Los tiempos son los de la tabla por `0,6 + 0,4 · r / 500` (con 2 jugadores termina a los 353 s), y el primer círculo dura al menos el bus + 35 s. Los daños por segundo son los mismos.
- **Cada círculo cae al azar adentro del anterior** y los últimos se corren de lugar mientras se achican (2026-12-23), para que haya que moverse hasta el final.
- Con los primeros avances caen los [[Suministros]].
- `SF_TORMENTA=0.1` hace todo diez veces más rápido, para probar.
- Entre fases el radio y el centro se interpolan linealmente.
- El daño **ignora el escudo** y no afecta a los que siguen en el bus.
- El servidor manda el daño 10 veces por segundo (un `inv` con `storm: true` en cada tick de 100 ms), así que con 1 o 2 de daño por segundo cada golpe es de 0,1 o 0,2 y no llegaba a prender la viñeta roja de daño (que pide más de 0,5): por eso "no se notaba" (2026-11-29).
- En pantalla: el texto de `#stormInfo` (se cierra en / avanza / tormenta final) y, en el minimapa y el mapa grande de [[mapaHud.js]], lo de afuera del círculo teñido de violeta, la próxima zona punteada en blanco y una línea hasta ella si estás afuera (la brújula también la marca). Ver [[Mapa y marcas]].

## Cómo se nota (2026-11-29, [[efectos.js]])

- **Pared**: shader animado (remolinos que suben, rayas y ondas) que se ve más fuerte y claro de cerca; de lejos es una cortina más baja y transparente, así el cielo de la zona segura queda celeste (2026-12-23). Estando a menos de 70 m del borde, suben motas brillantes pegadas a la pared alrededor tuyo.
- **Adentro** (afuera del círculo y no en el bus; con el jugador, o con la cámara si estás mirando): la niebla se cierra (de 280-1200 m a −80-200 m; entra en 0,7 s y se va en 0,5 s: con el "cerca" negativo ya tiñe lo que está al lado del jugador; más lejos si estás alto, para ver la isla cayendo) y se tiñe de violeta junto con el cielo; viñeta violeta en pantalla (`#fxTormenta`); motas que vuelan con el viento de la tormenta; relámpagos cada 3,5 a 8 s (`#fxRelampago` y la pared destella) con un rayo que cae a 35-130 m y el trueno que llega según la distancia (2026-12-23); sonido de la tormenta (ruido grave + viento, `sfx.tormenta`), más suave llegando al borde desde adentro de la zona.
- **Golpe**: una vez por segundo (aunque lleguen 10 mensajes) la viñeta late más clara y suena `sfx.tormentaGolpe()` (zumbido eléctrico + golpe grave).
- **Aviso** (`#fxAviso`, debajo de la brújula): *Estás en la tormenta*, el daño por segundo de la fase y a cuántos metros está la zona segura, con una flecha que apunta hacia ella según para dónde mirás.
- Al entrar y al salir suenan `sfx.entrarTormenta()` / `sfx.salirTormenta()`. Al salir la niebla y el cielo vuelven exactamente a como estaban.
- **Anuncio** (`#fxAnuncio`) cuando la tormenta empieza a cerrarse: *La tormenta se está cerrando · Andá a la zona segura* con `sfx.tormentaAvanza()`.
- `stormAt` del cliente ahora también devuelve `dps` entre fases (para el aviso).
- Pruebas: `node tools/efectos/pruebas.mjs` (con la tormenta de verdad del servidor: se para en un lugar afuera del primer círculo).

