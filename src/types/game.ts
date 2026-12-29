export type TetrominoId = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export type RotationState = 0 | 1 | 2 | 3;

export interface Coord {
  x: number;
  y: number;
}

export interface Cell {
  filled: boolean;
  color: string;
}

export type BoardGrid = Cell[][];

export interface PieceDefinition {
  id: TetrominoId;
  color: string;
  blocks: Coord[];
}

/** Estados posibles de la ruleta de mecánicas para la siguiente pieza */
export type RouletteMechanicId =
  | 'time_mutant'
  | 'move_mutant'
  | 'multi_2'
  | 'fast_fall_2x'
  | 'detachment';

export interface RouletteMechanicMeta {
  id: RouletteMechanicId;
  name: string;
  icon: string;
  shortDesc: string;
}

export interface RouletteState {
  spinning: boolean;
  remainingMs: number;
  durationMs: number;
  /** Índice visual actual mientras la ruleta gira */
  displayedIndex: number;
  /** Acumulador para alternar iconos mientras gira */
  spinTickMs: number;
  /** Mecánicas elegidas en orden para las próximas piezas en cola */
  pendingMechanics: RouletteMechanicId[];
  /** Giros pendientes si se completan líneas mientras la ruleta ya gira */
  queuedSpins: number;
}

/** Sub-pieza dentro de una pieza activa (1 en normal/mutante, 2 en multipieza) */
export interface PieceInstance {
  /** Desplazamiento fijo respecto al ancla de la pieza activa */
  offset: Coord;
  rotation: RotationState;
  blocks: Coord[];
}

export interface ActivePiece {
  id: TetrominoId;
  color: string;
  /** Posición de referencia del grupo en el tablero */
  position: Coord;
  /** Instancias sincronizadas (1 unidad en piezas simples, 2 en multipieza) */
  instances: PieceInstance[];
  /** Mecánica aplicada a esta pieza activa (null si es pieza estándar) */
  mechanic: RouletteMechanicId | null;
  /** Temporizador interno para mutación por tiempo (1000 ms) */
  mutationTimerMs: number;
}

export type GameStatus = 'playing' | 'paused' | 'gameover';

export interface GameRulesConfig {
  cols: number;
  rows: number;
  baseGravityMs: number;
  minGravityMs: number;
  softDropGravityMs: number;
  lockDelayMs: number;
  maxLockResets: number;
  rouletteDurationMs: number;
  timeMutationIntervalMs: number;
  mutationOrder: TetrominoId[];
}

export interface ScoreHistoryEntry {
  lines: number;
  scoreDelta: number;
  multiplier: number;
}

export interface GameState {
  status: GameStatus;
  board: BoardGrid;
  activePiece: ActivePiece | null;
  nextQueue: TetrominoId[];
  score: number;
  lines: number;
  level: number;
  combo: number;
  modifierStreak: number;
  multiplierTimerMs: number;
  scoreHistory: ScoreHistoryEntry[];
  roulette: RouletteState;
  softDrop: boolean;
  timers: {
    gravityAccMs: number;
    lockAccMs: number;
    lockResets: number;
  };
}

export type GameCommand =
  | { type: 'MOVE'; dx: -1 | 1 }
  | { type: 'ROTATE'; dir: 1 | -1 }
  | { type: 'SOFT_DROP'; active: boolean }
  | { type: 'HARD_DROP' }
  | { type: 'PAUSE_TOGGLE' }
  | { type: 'RESTART' };

export type GameEvent =
  | { type: 'PIECE_LOCKED'; cells: Coord[] }
  | { type: 'HARD_DROPPED'; cells: Coord[]; color: string }
  | { type: 'PIECE_MUTATED'; newId: TetrominoId; reason: 'time' | 'move' }
  | { type: 'LINES_CLEARED'; rows: number[]; scoreDelta: number; combo: number }
  | { type: 'ROULETTE_STARTED'; durationMs: number }
  | { type: 'ROULETTE_FINISHED'; mechanic: RouletteMechanicId }
  | { type: 'GAME_OVER'; finalScore: number };
