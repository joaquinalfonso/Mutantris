# Arquitectura

## Estructura del proyecto
- `src/types/game.ts`: Tipos de grid, piezas, estados de ruleta, comandos y eventos.
- `src/data/presets.json`: Parámetros de tablero, curvas de velocidad, piezas, orden de mutación y metadatos de la ruleta.
- `src/game/board.ts`: Creación del tablero, detección de colisiones, *wall kicks*, cálculo de *ghost* y resolución de líneas.
- `src/game/rules/roulette.ts`: Lógica de la ruleta de 3s, construcción de multipieza ×2, mutaciones por tiempo/movimiento y modificador de caída ×2.
- `src/game/engine.ts`: Bucle de simulación con acumulador `dt`, bolsa aleatoria de 7 piezas y emisión de eventos.
- `src/render/canvasRenderer.ts`: Renderizado en Canvas 2D del tablero, pieza fantasma, icono de mecánica activa en tablero y paneles laterales.
- `src/input/keyboard.ts`: Mapeo de teclado desacoplado de la simulación.
- `src/main.ts`: Punto de entrada, bucle `requestAnimationFrame` y sincronización del HUD (incluyendo visualización de la ruleta).

## Flujo de un tick
`keyboard` -> `engine.dispatch(command)` -> `engine.update(dt)` -> `board / roulette` -> `events` -> `canvasRenderer + HUD`
