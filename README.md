# Mutantris — Mutant Block Game

You can try it here https://joaquinalfonso.github.io/Mutantris/

Base project with context files prepared for AI-assisted development and the **Mechanics Roulette** system:

![Mutantris screenshot with multipiece](./docs/screenshots/mutantris-multipiece-0-3-0.png)

- **Mechanics Roulette**: Activates when at least one line is completed and spins for **5 seconds**, determining which special mechanic will be applied to the next piece to appear.
- **4 Roulette states**:
  1. **Time-Based Mutant (`⏱`)**: Changes shape every 1 second following the preset order (`L -> T -> I -> O -> S -> Z -> J`).
  2. **Movement-Based Mutant (`⇄`)**: Changes shape every time the player moves or rotates the piece.
  3. **×2 Multi-Piece (`×2`)**: Two identical pieces fall at the same time as a rigid set with random initial separation and rotation.
  4. **×2 Fall (`VV`)**: The piece falls at twice the normal speed.
  5. **Detachment (`¤`)**: When the piece lands, each block detaches and falls independently into available gaps.

- **Local record**: the highest score is saved in `localStorage`.
- **Scoring**: only cleared lines award points; combo increases the line score multiplicatively.
- **New record**: the game shows a congratulations message when the local record is surpassed.
- **Mute**: press `M` to mute or restore sound effects.

## Quick Play

```bash
npm install
npm run dev
```
