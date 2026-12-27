# AGENTS.md

## Stack y comandos
- Lenguaje: TypeScript (strict mode) + Vite + HTML5 Canvas 2D.
- Desarrollo: `npm run dev`
- Build: `npm run build`
- Typecheck: `npm run typecheck`

## Invariantes del juego (NO romper)
1. **Separación simulación / render**: La lógica de tablero, ruleta, gravedad, colisiones y mutaciones vive en `src/game/`. `src/render/` solo lee estado y dibuja.
2. **Fuente de verdad de reglas**: No hardcodear valores de ruleta, rotación o gravedad dentro del bucle de dibujado.
3. **Coordenadas**: `(0, 0)` es esquina superior izquierda del tablero visible (`x` columnas, `y` filas). Usar siempre helpers de `board.ts`.
4. **Mutaciones controladas**: Todo cambio de pieza, bloqueo o limpieza de líneas debe pasar por comandos/eventos tipados en `src/types/game.ts`.
5. **No revertir a juego de bloques que desaparecen al formar líneas clásico ni reintroducir bombas**: Las bombas fueron eliminadas; toda mecánica especial de pieza nace de la ruleta en `src/game/rules/roulette.ts`.

## Zonas de trabajo
- Seguro para iterar: `src/game/rules/`, `src/render/`, `src/data/presets.json`.
- Revisar con cuidado: `src/game/engine.ts`, `src/types/game.ts`.
