import presets from '../../data/presets.json';
import {
  ActivePiece,
  BoardGrid,
  GameRulesConfig,
  PieceDefinition,
  PieceInstance,
  RotationState,
  RouletteMechanicId,
  RouletteMechanicMeta,
  RouletteState,
  TetrominoId,
} from '../../types/game';
import {
  isValidPosition,
  normalizeRotation,
  rotateBlocksTimes,
} from '../board';

const PIECE_DEFS = presets.pieces as Record<TetrominoId, PieceDefinition>;
export const ROULETTE_CATALOG =
  presets.rouletteMechanics as RouletteMechanicMeta[];

export function getMechanicMeta(
  id: RouletteMechanicId | null
): RouletteMechanicMeta | null {
  if (!id) return null;
  return ROULETTE_CATALOG.find((m) => m.id === id) ?? null;
}

export function getMechanicColor(
  mechanic: RouletteMechanicId | null
): string | null {
  if (mechanic === 'time_mutant') return '#ff3347';
  if (mechanic === 'move_mutant') return '#39ff14';
  if (mechanic === 'multi_2') return '#ffd60a';
  if (mechanic === 'fast_fall_2x') return '#00a8ff';
  if (mechanic === 'detachment') return '#ffffff';
  return null;
}

export function createInitialRouletteState(durationMs: number): RouletteState {
  return {
    spinning: false,
    remainingMs: 0,
    durationMs,
    displayedIndex: 0,
    spinTickMs: 0,
    pendingMechanics: [],
    queuedSpins: 0,
  };
}

export function startRoulette(
  roulette: RouletteState,
  durationMs: number
): boolean {
  if (roulette.spinning) {
    roulette.queuedSpins += 1;
    return false;
  }
  roulette.spinning = true;
  roulette.durationMs = durationMs;
  roulette.remainingMs = durationMs;
  roulette.spinTickMs = 0;
  return true;
}

export function pickRandomMechanic(): RouletteMechanicId {
  const idx = Math.floor(Math.random() * ROULETTE_CATALOG.length);
  return ROULETTE_CATALOG[idx].id;
}

/**
 * Avanza el temporizador de la ruleta (3s) y devuelve la mecánica resuelta
 * justo en el frame en que termina de girar.
 */
export function updateRoulette(
  roulette: RouletteState,
  dtMs: number
): RouletteMechanicId | null {
  if (!roulette.spinning) return null;

  roulette.remainingMs -= dtMs;
  roulette.spinTickMs += dtMs;

  // Cambiar icono visual cada ~95ms mientras gira
  if (roulette.spinTickMs >= 95) {
    roulette.spinTickMs %= 95;
    roulette.displayedIndex =
      (roulette.displayedIndex + 1) % ROULETTE_CATALOG.length;
  }

  if (roulette.remainingMs <= 0) {
    roulette.spinning = false;
    roulette.remainingMs = 0;
    const chosen = pickRandomMechanic();
    roulette.pendingMechanics.push(chosen);
    const chosenIdx = ROULETTE_CATALOG.findIndex((m) => m.id === chosen);
    if (chosenIdx >= 0) {
      roulette.displayedIndex = chosenIdx;
    }
    if (roulette.queuedSpins > 0) {
      roulette.queuedSpins -= 1;
      startRoulette(roulette, roulette.durationMs);
    }
    return chosen;
  }

  return null;
}

function randomRotation(id: TetrominoId): RotationState {
  const cycleLength = id === 'I' || id === 'S' || id === 'Z' ? 2 : 4;
  return Math.floor(Math.random() * cycleLength) as RotationState;
}

/**
 * Construye una pieza estándar o con la mecánica asignada por la ruleta.
 * En multi_2 genera 2 instancias iguales con separación horizontal
 * y rotación inicial aleatoria, manteniendo fija esa separación durante toda la caída.
 */
export function createPieceWithMechanic(
  id: TetrominoId,
  mechanic: RouletteMechanicId | null,
  rules: GameRulesConfig
): ActivePiece {
  const def = PIECE_DEFS[id];
  const baseX = Math.floor(rules.cols / 2) - 1;
  const baseY = 1;

  if (mechanic === 'multi_2') {
    const instances = buildMultiInstances(def, 2, rules);
    return {
      id: def.id,
      color: '#ffd60a',
      position: { x: 0, y: baseY },
      instances,
      mechanic,
      mutationTimerMs: 0,
    };
  }

  const singleInstance: PieceInstance = {
    offset: { x: 0, y: 0 },
    rotation: 0,
    blocks: def.blocks.map((b) => ({ ...b })),
  };

  const mechanicColor = getMechanicColor(mechanic);

  return {
    id: def.id,
    color: mechanicColor ?? def.color,
    position: { x: baseX, y: baseY },
    instances: [singleInstance],
    mechanic,
    mutationTimerMs: 0,
  };
}

function buildMultiInstances(
  def: PieceDefinition,
  count: number,
  rules: GameRulesConfig
): PieceInstance[] {
  const cols = rules.cols;
  const candidates: PieceInstance[] = [];

  for (let i = 0; i < count; i++) {
    const rot: RotationState = def.id === 'O' ? 0 : randomRotation(def.id);
    const blocks = rotateBlocksTimes(def.blocks, rot);
    candidates.push({
      offset: { x: 0, y: 0 },
      rotation: rot,
      blocks,
    });
  }

  // Calcular ancho de cada sub-pieza rotada para repartirlas sin salirse del tablero ni solaparse
  const spans = candidates.map((inst) => {
    const xs = inst.blocks.map((b) => b.x);
    return {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
    };
  });

  // Elegir separaciones aleatorias que quepan dentro de las columnas disponibles
  const totalBlocksWidth = spans.reduce(
    (acc, s) => acc + (s.maxX - s.minX + 1),
    0
  );
  const freeCols = Math.max(0, cols - totalBlocksWidth);

  // Distribuir huecos aleatorios antes y entre piezas
  const gaps = Array.from({ length: count }, () => 0);
  for (let g = 0; g < freeCols; g++) {
    const bucket = Math.floor(Math.random() * count);
    gaps[bucket]++;
  }

  let cursorX = gaps[0];
  for (let i = 0; i < count; i++) {
    if (i > 0) {
      cursorX += gaps[i];
    }
    const offsetX = cursorX - spans[i].minX;
    candidates[i].offset = { x: offsetX, y: 0 };
    cursorX += spans[i].maxX - spans[i].minX + 1;
  }

  return candidates;
}

/** Devuelve el siguiente TetrominoId según el orden preestablecido en presets.json */
export function getNextMutatedPieceId(
  currentId: TetrominoId,
  order: TetrominoId[]
): TetrominoId {
  const idx = order.indexOf(currentId);
  if (idx === -1) return order[0] ?? 'L';
  return order[(idx + 1) % order.length];
}

/**
 * Intenta mutar la forma de la pieza activa al siguiente tetrominó del orden fijo.
 * Si la nueva forma colisiona en la posición actual, prueba pequeños desplazamientos (wall kicks).
 */
export function tryMutateActivePiece(
  board: BoardGrid,
  piece: ActivePiece,
  order: TetrominoId[]
): ActivePiece | null {
  const nextId = getNextMutatedPieceId(piece.id, order);
  const nextDef = PIECE_DEFS[nextId];
  if (!nextDef) return null;

  const nextInstances: PieceInstance[] = piece.instances.map((inst) => {
    const rot = normalizeRotation(inst.rotation, nextDef.id);
    const blocks =
      nextDef.id === 'O'
        ? nextDef.blocks.map((b) => ({ ...b }))
        : rotateBlocksTimes(nextDef.blocks, rot);
    return {
      offset: { ...inst.offset },
      rotation: rot,
      blocks,
    };
  });

  const mechanicColor = getMechanicColor(piece.mechanic);
  const kicks = [0, -1, 1, -2, 2];
  for (const dx of kicks) {
    if (isValidPosition(board, piece, dx, 0, nextInstances)) {
      return {
        ...piece,
        id: nextDef.id,
        color: mechanicColor ?? nextDef.color,
        position: {
          x: piece.position.x + dx,
          y: piece.position.y,
        },
        instances: nextInstances,
      };
    }
  }

  return null;
}

export function getEffectiveGravityMs(
  rules: GameRulesConfig,
  level: number,
  piece: ActivePiece | null,
  softDrop: boolean
): number {
  let base = Math.max(
    rules.minGravityMs,
    rules.baseGravityMs - (level - 1) * 65
  );

  if (piece?.mechanic === 'fast_fall_2x') {
    base = Math.max(45, Math.floor(base * 0.5));
  }

  return softDrop
    ? Math.max(rules.softDropGravityMs, Math.floor(base * 0.12))
    : base;
}
