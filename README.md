![Mutantris screenshot with multipiece](./public/mutantris-logo.png)

Mutantris is a tribute to the classic falling-block puzzle game. It keeps the familiar idea of placing tetrominoes, organizing the board, and preventing pieces from reaching the top, while adding mechanics inspired by modern games and randomized variant systems.

Every time a line is completed, a mechanics roulette may activate and modify the next piece. This keeps the recognizable gameplay while introducing changes to shape, speed, multiplicity, and landing behavior.

You can try the game at https://joaquinalfonso.github.io/Mutantris/

![Mutantris screenshot with multipiece](./docs/screenshots/mutantris-multipiece-0.5.0.png)

## Game mechanics

- **Mechanics roulette:** completing lines starts a 5-second roulette. The selected mechanic is applied to subsequent pieces, and multiple roulettes can queue up.
- **Time mutant (`⏱`):** the piece automatically changes shape every second, following the order `L -> T -> I -> O -> S -> Z -> J`.
- **Movement mutant (`⇄`):** moving or rotating the piece triggers a controlled shape change.
- **×2 multi-piece (`×2`):** two identical pieces fall together with randomized initial separation and rotation.
- **×2 fast fall (`VV`):** the piece falls twice as fast as its normal gravity speed.
- **Detachment (`¤`):** when touching the ground, each block detaches and falls independently until it finds an available gap.

## Scoring system

Only completed lines award points. Moving, soft dropping, and hard dropping do not award points.

The score awarded after a completed line clear is calculated with this formula:

```text
points earned =
    base points
    × current level
    × active score multiplier
    × current combo
```

### Base points

The base points depend on the number of lines cleared by the same piece:

| Lines cleared | Base points |
| --- | --- |
| 1 | 100 |
| 2 | 300 |
| 3 | 500 |
| 4 | 800 |
| 5 or more | 1,000 |

The 5-or-more fallback is included in the code, although a normal tetromino can clear at most four lines in a standard board configuration.

### Level

The current level is a direct multiplier. The level increases every 10 completed lines:

```text
level = floor(total completed lines / 10) + 1
```

The new level is applied after the clear that reaches the next 10-line threshold.

### Combo

The combo increases by 1 every time a piece clears one or more lines:

```text
combo = combo + 1
```

The combo starts at 0 and is reset to 0 when a piece finishes without clearing any lines. It is therefore a consecutive streak of pieces that clear lines, not a streak of movements or drops.

The combo is multiplied directly into the final score. For example, the first clear has combo 1, the second consecutive clear has combo 2, and the third has combo 3.

### Score multiplier

The score multiplier is separate from the combo. It comes from a modifier streak and is active for 20 seconds.

The multiplier initially becomes ×2 when:

- A piece clears 3 or 4 lines at once.
- A roulette finishes while another roulette is already queued or pending.
- A roulette is queued because another roulette is already spinning, while the multiplier is not active.

While the 20-second timer is active, every line clear increases the modifier streak by 1. The active score multiplier becomes the current modifier streak:

```text
clear 3/4 lines initially → ×2
next line clear           → ×3
next line clear           → ×4
next line clear           → ×5
```

Every clear counts, including a single-line clear. The 20-second timer is reset to 20 seconds when a piece clears 3 or 4 lines. A 1-line or 2-line clear does not reset the timer.

When the timer reaches zero:

- The modifier streak resets to 0.
- The score multiplier returns to ×1.

The multiplier and combo are multiplied together in the final formula.

### Example

Suppose:

- Current level: 3
- Current combo: 2
- Active score multiplier: ×3
- The piece clears 2 lines

The score is:

```text
300 base points
× 3 current level
× 3 score multiplier
× 2 current combo
= 5,400 points
```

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
