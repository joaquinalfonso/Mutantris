# Tetris Modificado — Ruleta de Mecánicas (TypeScript + Vite + Canvas)

Proyecto base operativo con ficheros de contexto preparados para desarrollo asistido por IA y el sistema de **Ruleta de Mecánicas**:

- **Ruleta de mecánicas**: Se activa al completar al menos una línea y gira durante **5 segundos**, determinando qué mecánica especial aplicará a la siguiente pieza en aparecer.
- **4 estados de ruleta**:
  1. **Mutante por tiempo (`⏱`)**: Cambia de forma cada 1 segundo siguiendo el orden preestablecido (`L -> T -> I -> O -> S -> Z -> J`).
  2. **Mutante por movimiento (`⇄`)**: Cambia de forma cada vez que el jugador mueve o rota la pieza.
  3. **Multipieza ×2 (`×2`)**: Caen 2 piezas iguales a la vez como un conjunto rígido con separación y rotación iniciales aleatorias.
  4. **Caída ×2 (`⏬`)**: La pieza cae al doble de velocidad respecto a una normal.

## Ejecución rápida

```bash
npm install
npm run dev
```
