# Estado actual del proyecto

## Implementado
- [x] Eliminadas todas las referencias y lógica de bombas, multipieza ×3, bloques ancla y habilidad sobrecarga.
- [x] Ruleta de mecánicas de 5 segundos activada al completar línea.
- [x] Estados de ruleta implementados con icono identificador:
  - `time_mutant` (`⏱`) — cambio cada 1s siguiendo orden preestablecido.
  - `move_mutant` (`⇄`) — cambio en cada movimiento lateral o rotación.
  - `multi_2` (`×2`) — 2 piezas iguales rígidas con separación y rotación iniciales aleatorias.
  - `fast_fall_2x` (`VV`) — caída al doble de velocidad.
- [x] Indicadores visuales de ruleta girando, mecánica en cola para la siguiente pieza y mecánica activa en la pieza actual.

## Próximos pasos sugeridos
- [ ] Añadir efectos sonoros o visuales al detenerse la ruleta y al producirse cada mutación.
- [ ] Añadir suite de tests unitarios con Vitest para `src/game/rules/roulette.ts` y `src/game/board.ts`.
