# GDD — Mutantris (Ruleta de Mecánicas)

## Concepto
Puzzle de caída de bloques basado en juego de bloques que desaparecen al formar líneas donde completar líneas dispara una **ruleta de 5 segundos** que asigna una mutación o multiplicador a la siguiente pieza en caer.

## Core loop
1. Aparece una pieza activa (normal o afectada por la mecánica resuelta por la ruleta).
2. El jugador mueve, rota y aplica *soft/hard drop*.
3. Al fijarse la pieza, se evalúan y limpian las filas completas.
4. Si se completa una o más líneas, se inicia la **Ruleta de Mecánicas** (duración: `5000 ms`).
5. Cuando la ruleta termina (o si ya terminó antes del siguiente spawn), la siguiente pieza que entre al tablero hereda esa mecánica.
6. Derrota: la nueva pieza colisiona en la zona de spawn.

## Mecánicas implementadas
- [x] **Ruleta de mecánicas (`5s`)**: Se inicia al completar línea; muestra icono animado y prepara el estado para la próxima pieza.
- [x] **Mutante por tiempo (`time_mutant`, icono `⏱`)**: Cambia de forma cada 1000 ms en orden fijo `['L', 'T', 'I', 'O', 'S', 'Z', 'J']`.
- [x] **Mutante por movimiento (`move_mutant`, icono `⇄`)**: Cambia de forma cada vez que el jugador desplaza lateralmente o rota la pieza.
- [x] **Multipieza ×2 (`multi_2`, icono `×2`)**: Genera 2 copias idénticas con separación horizontal y rotación aleatoria; se mueven y rotan como un bloque rígido.
- [x] **Caída ×2 (`fast_fall_2x`, icono `VV`)**: Duplica la velocidad de caída de esa pieza.

## Controles
- Izquierda / Derecha: `ArrowLeft` / `ArrowRight` (`A` / `D`)
- Rotar horario / antihorario: `ArrowUp` / `X`, `Z`
- Soft drop / Hard drop: `ArrowDown` (`S`), `Space`
- Pausa / Reinicio: `P`, `R`
