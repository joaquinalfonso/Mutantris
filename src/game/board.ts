import presets from '../data/presets.json';
import {
  ActivePiece,
  BoardGrid,
  Cell,
  Coord,
  GameEvent,
  PieceInstance,
  PieceDefinition,
  RotationState,
  TetrominoId,
} from '../types/game';

const PIECE_DEFS = presets.pieces as Record<TetrominoId, PieceDefinition>;

export function createEmptyCell(): Cell {
  return {
    filled: false,
    color: '',
  };
}

export function createBoard(cols: number, rows: number): BoardGrid {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => createEmptyCell())
  );
}

export function getInstanceAbsoluteBlocks(
  piece: ActivePiece,
  inst: PieceInstance,
  offsetX = 0,
  offsetY = 0
): Coord[] {
  return inst.blocks.map((b) => ({
    x: piece.position.x + inst.offset.x + b.x + offsetX,
    y: piece.position.y + inst.offset.y + b.y + offsetY,
  }));
}

/** Devuelve todos los bloques absolutos de todas las instancias de la pieza activa */
export function getAllAbsoluteBlocks(
  piece: ActivePiece,
  overrideInstances?: PieceInstance[],
  offsetX = 0,
  offsetY = 0
): Coord[] {
  const result: Coord[] = [];
  const instances = overrideInstances ?? piece.instances;

  for (const inst of instances) {
    result.push(...getInstanceAbsoluteBlocks(piece, inst, offsetX, offsetY));
  }

  return result;
}

export function isInstanceValidPosition(
  board: BoardGrid,
  piece: ActivePiece,
  inst: PieceInstance,
  offsetX = 0,
  offsetY = 0
): boolean {
  const rows = board.length;
  const cols = board[0].length;
  const cells = getInstanceAbsoluteBlocks(piece, inst, offsetX, offsetY);

  for (const c of cells) {
    if (c.x < 0 || c.x >= cols || c.y >= rows) {
      return false;
    }
    if (c.y >= 0 && board[c.y][c.x].filled) {
      return false;
    }
  }
  return true;
}

export function isValidPosition(
  board: BoardGrid,
  piece: ActivePiece,
  offsetX = 0,
  offsetY = 0,
  overrideInstances?: PieceInstance[]
): boolean {
  const rows = board.length;
  const cols = board[0].length;
  const cells = getAllAbsoluteBlocks(piece, overrideInstances, offsetX, offsetY);

  for (const c of cells) {
    if (c.x < 0 || c.x >= cols || c.y >= rows) {
      return false;
    }
    if (c.y >= 0 && board[c.y][c.x].filled) {
      return false;
    }
  }
  return true;
}

export function rotateBlocks(blocks: Coord[], dir: 1 | -1): Coord[] {
  return blocks.map(({ x, y }) =>
    dir === 1 ? { x: -y, y: x } : { x: y, y: -x }
  );
}

export function rotateBlocksTimes(blocks: Coord[], times: RotationState): Coord[] {
  let out = blocks.map((b) => ({ ...b }));
  for (let i = 0; i < times; i++) {
    out = rotateBlocks(out, 1);
  }
  return out;
}

export function getRotationCycleLength(id: TetrominoId): 1 | 2 | 4 {
  if (id === 'O') return 1;
  if (id === 'I' || id === 'S' || id === 'Z') return 2;
  return 4;
}

export function normalizeRotation(
  rotation: RotationState,
  id: TetrominoId
): RotationState {
  return (rotation % getRotationCycleLength(id)) as RotationState;
}

function getTwoStateBlocks(
  id: 'I' | 'S' | 'Z',
  rotation: RotationState
): Coord[] {
  const baseBlocks = PIECE_DEFS[id].blocks;
  return rotation === 0
    ? baseBlocks.map((block) => ({ ...block }))
    : rotateBlocks(baseBlocks, 1);
}

export function tryRotatePiece(
  board: BoardGrid,
  piece: ActivePiece,
  dir: 1 | -1
): ActivePiece | null {
  if (piece.id === 'O') {
    return {
      ...piece,
      instances: piece.instances.map((inst) => ({
        ...inst,
        rotation: (((inst.rotation + dir) % 4 + 4) % 4) as RotationState,
      })),
    };
  }

  // Rotar cada instancia alrededor de su propio pivote manteniendo fija la separación (offset)
  const cycleLength = getRotationCycleLength(piece.id);
  const rotatedInstances: PieceInstance[] = piece.instances.map((inst) => {
    const nextRot = (
      (inst.rotation + dir + cycleLength) % cycleLength
    ) as RotationState;
    return {
      ...inst,
      rotation: nextRot,
      blocks:
        piece.id === 'I' || piece.id === 'S' || piece.id === 'Z'
          ? getTwoStateBlocks(piece.id, nextRot)
          : rotateBlocks(inst.blocks, dir),
    };
  });

  const kicks: Coord[] = [
    { x: 0, y: 0 },
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: -2, y: 0 },
    { x: 2, y: 0 },
  ];

  for (const kick of kicks) {
    if (isValidPosition(board, piece, kick.x, kick.y, rotatedInstances)) {
      return {
        ...piece,
        instances: rotatedInstances,
        position: {
          x: piece.position.x + kick.x,
          y: piece.position.y + kick.y,
        },
      };
    }
  }

  return null;
}

export function getInstanceGhostOffsetY(
  board: BoardGrid,
  piece: ActivePiece,
  inst: PieceInstance
): number {
  let drop = 0;
  while (isInstanceValidPosition(board, piece, inst, 0, drop + 1)) {
    drop++;
  }
  return drop;
}

export function getGhostOffsetY(board: BoardGrid, piece: ActivePiece): number {
  let drop = 0;
  while (isValidPosition(board, piece, 0, drop + 1)) {
    drop++;
  }
  return drop;
}

export function lockInstancesIntoBoard(
  board: BoardGrid,
  piece: ActivePiece,
  instances: PieceInstance[]
): { overflow: boolean; lockedCells: Coord[] } {
  let overflow = false;
  const lockedCells: Coord[] = [];

  for (const inst of instances) {
    const cells = getInstanceAbsoluteBlocks(piece, inst);
    for (const c of cells) {
      if (c.y < 0) {
        overflow = true;
        continue;
      }
      board[c.y][c.x] = {
        filled: true,
        color: piece.color,
      };
      lockedCells.push({ x: c.x, y: c.y });
    }
  }

  return { overflow, lockedCells };
}

export function lockPieceIntoBoard(
  board: BoardGrid,
  piece: ActivePiece
): { overflow: boolean; lockedCells: Coord[] } {
  return lockInstancesIntoBoard(board, piece, piece.instances);
}

export interface ClearResolution {
  clearedRows: number[];
  events: GameEvent[];
}

export function resolveBoardClears(board: BoardGrid): ClearResolution {
  const rows = board.length;
  const cols = board[0].length;
  const events: GameEvent[] = [];

  const fullRows: number[] = [];
  for (let y = 0; y < rows; y++) {
    if (board[y].every((cell) => cell.filled)) {
      fullRows.push(y);
    }
  }

  if (fullRows.length === 0) {
    return { clearedRows: [], events };
  }

  // Limpiar celdas de las filas completas
  for (const y of fullRows) {
    for (let x = 0; x < cols; x++) {
      board[y][x] = createEmptyCell();
    }
  }

  // Colapsar filas que quedaron totalmente vacías
  const keptRows = board.filter((row) => row.some((cell) => cell.filled));
  const collapsedCount = rows - keptRows.length;

  if (collapsedCount > 0) {
    const emptyTop = Array.from({ length: collapsedCount }, () =>
      Array.from({ length: cols }, () => createEmptyCell())
    );
    const nextBoard = [...emptyTop, ...keptRows];
    for (let y = 0; y < rows; y++) {
      board[y] = nextBoard[y];
    }
  }

  return { clearedRows: fullRows, events };
}
