# Mutantris — Mutant Block Game

Mutantris is a tribute to the classic falling-block puzzle game. It keeps the familiar idea of placing tetrominoes, organizing the board, and preventing pieces from reaching the top, while adding mechanics inspired by modern games and randomized variant systems.

Every time a line is completed, a mechanics roulette may activate and modify the next piece. This keeps the recognizable gameplay while introducing changes to shape, speed, multiplicity, and landing behavior.

You can try the game at https://joaquinalfonso.github.io/Mutantris/

![Mutantris screenshot with multipiece](./docs/screenshots/mutantris-multipiece-0-3-0.png)

## Game mechanics

- **Mechanics roulette:** completing lines starts a 5-second roulette. The selected mechanic is applied to subsequent pieces, and multiple roulettes can queue up.
- **Time mutant (`⏱`):** the piece automatically changes shape every second, following the order `L -> T -> I -> O -> S -> Z -> J`.
- **Movement mutant (`⇄`):** moving or rotating the piece triggers a controlled shape change.
- **×2 multi-piece (`×2`):** two identical pieces fall together with randomized initial separation and rotation.
- **×2 fast fall (`VV`):** the piece falls twice as fast as its normal gravity speed.
- **Detachment (`¤`):** when touching the ground, each block detaches and falls independently until it finds an available gap.

## Scoring system

- Only completed lines award points.
- Clearing multiple lines awards a higher base score.
- The current level and active multiplier affect the points earned.
- The score for each line is multiplied by the current combo.
- Movement and soft or hard drops no longer award points.

## Progression and features

- Gravity speed increases as the level rises.
- Special pieces can start a mechanics roulette after lines are completed.
- The multiplier activates through streaks and remains active for a limited time.
- The history of the latest completed lines is displayed.
- The maximum local record is automatically saved using `localStorage`.
- A congratulations message appears when the record is surpassed.
- Sound effects can be muted with `M`; this preference is also saved locally.

## Controls

| Action | Keyboard |
| --- | --- |
| Move | Left/right arrows or `A`/`D` |
| Rotate | Up arrow, `X`, or `Z` |
| Soft drop | Down arrow or `S` |
| Hard drop | Space |
| Pause | `P` |
| Start/restart | `R` |
| Mute | `M` |

Touch buttons are displayed below the board on mobile devices for movement, rotation, soft drop, hard drop, pause, and mute.

## Local development

```bash
npm install
npm run dev
```

To check types and generate a production build:

```bash
npm run typecheck
npm run build
```

## Technology

- TypeScript
- Vite
- HTML5 Canvas 2D
- Web Audio API
- `localStorage`
