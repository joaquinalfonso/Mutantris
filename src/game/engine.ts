import {
  Coord,
  GameCommand,
  GameEvent,
  GameRulesConfig,
  GameState,
  PieceInstance,
  RouletteMechanicId,
  TetrominoId,
} from '../types/game';
import presets from '../data/presets.json';
import {
  createBoard,
  getAllAbsoluteBlocks,
  getGhostOffsetY,
  getInstanceGhostOffsetY,
  isInstanceValidPosition,
  isValidPosition,
  lockInstancesIntoBoard,
  resolveBoardClears,
  tryRotatePiece,
} from './board';
import {
  createInitialRouletteState,
  createPieceWithMechanic,
  getEffectiveGravityMs,
  startRoulette,
  tryMutateActivePiece,
  updateRoulette,
} from './rules/roulette';

const ALL_PIECES: TetrominoId[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
const MULTIPLIER_DURATION_MS = 20000;

export class MutantrisModEngine {
  public readonly rules: GameRulesConfig = presets.rules as GameRulesConfig;
  public state: GameState;
  private bag: TetrominoId[] = [];
  private listeners: Array<(event: GameEvent) => void> = [];
  private clearedLinesInPiece = false;

  constructor() {
    this.state = this.createInitialState();
    this.spawnNextPiece();
  }

  public onEvent(listener: (event: GameEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private emit(event: GameEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private createInitialState(): GameState {
    this.bag = [];
    const nextQueue: TetrominoId[] = [
      this.drawFromBag(),
      this.drawFromBag(),
      this.drawFromBag(),
    ];

    return {
      status: 'playing',
      board: createBoard(this.rules.cols, this.rules.rows),
      activePiece: null,
      nextQueue,
      score: 0,
      lines: 0,
      level: 1,
      combo: 0,
      modifierStreak: 0,
      multiplierTimerMs: 0,
      scoreHistory: [],
      roulette: createInitialRouletteState(this.rules.rouletteDurationMs),
      softDrop: false,
      timers: {
        gravityAccMs: 0,
        lockAccMs: 0,
        lockResets: 0,
      },
    };
  }

  private drawFromBag(): TetrominoId {
    if (this.bag.length === 0) {
      this.bag = [...ALL_PIECES];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }

  private consumePendingRouletteMechanic(): RouletteMechanicId | null {
    return this.state.roulette.pendingMechanics.shift() ?? null;
  }

  public getScoreMultiplier(): number {
    if (this.state.multiplierTimerMs > 0 && this.state.modifierStreak >= 2) {
      return this.state.modifierStreak;
    }
    return 1;
  }

  private spawnNextPiece(): void {
    const nextId = this.state.nextQueue.shift() ?? this.drawFromBag();
    this.state.nextQueue.push(this.drawFromBag());

    const mechanic = this.consumePendingRouletteMechanic();
    const piece = createPieceWithMechanic(nextId, mechanic, this.rules);

    this.state.timers.gravityAccMs = 0;
    this.state.timers.lockAccMs = 0;
    this.state.timers.lockResets = 0;
    this.clearedLinesInPiece = false;

    if (!isValidPosition(this.state.board, piece, 0, 0)) {
      this.state.activePiece = piece;
      this.state.status = 'gameover';
      this.emit({ type: 'GAME_OVER', finalScore: this.state.score });
      return;
    }

    this.state.activePiece = piece;
  }

  public dispatch(command: GameCommand): void {
    if (command.type === 'RESTART') {
      this.state = this.createInitialState();
      this.spawnNextPiece();
      return;
    }

    if (command.type === 'PAUSE_TOGGLE') {
      if (this.state.status === 'playing') {
        this.state.status = 'paused';
      } else if (this.state.status === 'paused') {
        this.state.status = 'playing';
      }
      return;
    }

    if (this.state.status !== 'playing' || !this.state.activePiece) {
      return;
    }

    const piece = this.state.activePiece;

    switch (command.type) {
      case 'MOVE': {
        if (isValidPosition(this.state.board, piece, command.dx, 0)) {
          piece.position.x += command.dx;
          this.registerLockReset();

          if (piece.mechanic === 'move_mutant') {
            const mutated = tryMutateActivePiece(
              this.state.board,
              piece,
              this.rules.mutationOrder
            );
            if (mutated) {
              this.state.activePiece = mutated;
              this.emit({
                type: 'PIECE_MUTATED',
                newId: mutated.id,
                reason: 'move',
              });
            }
          }
        }
        break;
      }

      case 'ROTATE': {
        const rotated = tryRotatePiece(this.state.board, piece, command.dir);
        if (rotated) {
          this.state.activePiece = rotated;
          this.registerLockReset();

          if (rotated.mechanic === 'move_mutant') {
            const mutated = tryMutateActivePiece(
              this.state.board,
              rotated,
              this.rules.mutationOrder
            );
            if (mutated) {
              this.state.activePiece = mutated;
              this.emit({
                type: 'PIECE_MUTATED',
                newId: mutated.id,
                reason: 'move',
              });
            }
          }
        }
        break;
      }

      case 'SOFT_DROP': {
        if (this.state.softDrop !== command.active) {
          this.state.softDrop = command.active;
          this.state.timers.gravityAccMs = 0;
        }
        break;
      }

      case 'HARD_DROP': {
        const targetPiece = piece;
        const dropColor = targetPiece.color;
        const droppedCells: Coord[] = [];
        if (targetPiece.mechanic === 'detachment') {
          targetPiece.position.y += getGhostOffsetY(this.state.board, targetPiece);
          const detachedCells = this.detachAndLockCurrentPiece();
          droppedCells.push(...detachedCells);
          if (droppedCells.length > 0) {
            this.emit({
              type: 'HARD_DROPPED',
              cells: droppedCells,
              color: dropColor,
            });
          }
          break;
        }
        while (
          this.state.status === 'playing' &&
          this.state.activePiece === targetPiece &&
          targetPiece.instances.length > 0
        ) {
          const drops = targetPiece.instances.map((inst) => ({
            inst,
            drop: getInstanceGhostOffsetY(this.state.board, targetPiece, inst),
          }));
          const minDrop = Math.min(...drops.map((d) => d.drop));
          if (minDrop > 0) {
            targetPiece.position.y += minDrop;
          }
          const landed = drops
            .filter((d) => d.drop === minDrop)
            .map((d) => d.inst);
          droppedCells.push(...this.lockInstances(landed));
        }
        if (droppedCells.length > 0) {
          this.emit({
            type: 'HARD_DROPPED',
            cells: droppedCells,
            color: dropColor,
          });
        }
        break;
      }
    }
  }

  private registerLockReset(): void {
    if (this.state.timers.lockResets < this.rules.maxLockResets) {
      this.state.timers.lockAccMs = 0;
      this.state.timers.lockResets++;
    }
  }

  private lockInstances(instancesToLock: PieceInstance[]): Coord[] {
    const piece = this.state.activePiece;
    if (!piece || instancesToLock.length === 0) return [];

    const { overflow, lockedCells } = lockInstancesIntoBoard(
      this.state.board,
      piece,
      instancesToLock
    );
    this.emit({ type: 'PIECE_LOCKED', cells: lockedCells });

    if (overflow) {
      this.state.status = 'gameover';
      this.emit({ type: 'GAME_OVER', finalScore: this.state.score });
      return lockedCells;
    }

    const { clearedRows, events } = resolveBoardClears(this.state.board);
    for (const ev of events) {
      this.emit(ev);
    }

    if (clearedRows.length > 0) {
      this.clearedLinesInPiece = true;
      const inStreak = this.state.multiplierTimerMs > 0;
      if (inStreak) {
        this.state.modifierStreak += 1;
        if (clearedRows.length >= 3) {
          this.state.multiplierTimerMs = MULTIPLIER_DURATION_MS;
        }
      } else if (clearedRows.length >= 3) {
        this.state.modifierStreak = 2;
        this.state.multiplierTimerMs = MULTIPLIER_DURATION_MS;
      }

      this.state.combo++;
      const mult = this.getScoreMultiplier();
      const basePoints = [0, 100, 300, 500, 800][clearedRows.length] ?? 1000;
      const scoreDelta = basePoints * this.state.level * mult * this.state.combo;

      this.state.score += scoreDelta;
      this.state.lines += clearedRows.length;
      this.state.level = Math.floor(this.state.lines / 10) + 1;
      this.state.scoreHistory.unshift({
        lines: clearedRows.length,
        scoreDelta,
        multiplier: mult,
      });
      if (this.state.scoreHistory.length > 20) {
        this.state.scoreHistory.pop();
      }

      this.emit({
        type: 'LINES_CLEARED',
        rows: clearedRows,
        scoreDelta,
        combo: this.state.combo,
      });

      // Iniciar la ruleta de mecánicas de 5 segundos (o encolar si ya está girando)
      const startedNow = startRoulette(
        this.state.roulette,
        this.rules.rouletteDurationMs
      );
      if (startedNow) {
        this.emit({
          type: 'ROULETTE_STARTED',
          durationMs: this.rules.rouletteDurationMs,
        });
      } else if (this.state.modifierStreak < 2) {
        this.state.modifierStreak = 2;
        this.state.multiplierTimerMs = MULTIPLIER_DURATION_MS;
      }
    }

    piece.instances = piece.instances.filter(
      (inst) => !instancesToLock.includes(inst)
    );

    if (piece.instances.length === 0) {
      if (!this.clearedLinesInPiece) {
        this.state.combo = 0;
      }
      this.spawnNextPiece();
    } else {
      this.state.timers.lockAccMs = 0;
    }
    return lockedCells;
  }

  private lockCurrentPiece(): void {
    const piece = this.state.activePiece;
    if (!piece) return;
    if (piece.mechanic === 'detachment') {
      this.detachAndLockCurrentPiece();
      return;
    }
    this.lockInstances([...piece.instances]);
  }

  private detachAndLockCurrentPiece(): Coord[] {
    const piece = this.state.activePiece;
    if (!piece) return [];

    const cols = this.state.board[0].length;
    const rows = this.state.board.length;
    const simulation = this.state.board.map((row) =>
      row.map((cell) => ({ ...cell }))
    );
    const finalCells: Coord[] = [];

    const blocks = getAllAbsoluteBlocks(piece).sort((a, b) => b.y - a.y);
    for (const block of blocks) {
      if (block.x < 0 || block.x >= cols) continue;
      if (block.y < 0) {
        this.state.status = 'gameover';
        this.emit({ type: 'GAME_OVER', finalScore: this.state.score });
        return [];
      }

      let y = block.y;
      while (
        y + 1 < rows &&
        (y + 1 < 0 || !simulation[y + 1][block.x].filled)
      ) {
        y++;
      }
      if (y >= 0 && y < rows) {
        simulation[y][block.x] = { filled: true, color: piece.color };
        finalCells.push({ x: block.x, y });
      }
    }

    piece.position = { x: 0, y: 0 };
    piece.instances = finalCells.map((cell) => ({
      offset: { x: cell.x, y: cell.y },
      rotation: 0,
      blocks: [{ x: 0, y: 0 }],
    }));
    return this.lockInstances([...piece.instances]);
  }

  private settleGroundedSiblings(): void {
    const piece = this.state.activePiece;
    if (
      !piece ||
      piece.instances.length <= 1 ||
      this.state.status !== 'playing'
    ) {
      return;
    }

    const landed = piece.instances.filter(
      (inst) => !isInstanceValidPosition(this.state.board, piece, inst, 0, 1)
    );
    if (landed.length > 0 && landed.length < piece.instances.length) {
      this.lockInstances(landed);
    }
  }

  private stepGravityDown(): boolean {
    const piece = this.state.activePiece;
    if (!piece || this.state.status !== 'playing') return false;

    const canFall: PieceInstance[] = [];
    const landed: PieceInstance[] = [];

    for (const inst of piece.instances) {
      if (isInstanceValidPosition(this.state.board, piece, inst, 0, 1)) {
        canFall.push(inst);
      } else {
        landed.push(inst);
      }
    }

    if (canFall.length === 0) {
      return false;
    }

    if (landed.length === 0) {
      piece.position.y += 1;
      return true;
    }

    // Al posarse una instancia, se fija al tablero y las demás pasan a ser independientes
    this.lockInstances(landed);
    if (this.state.status !== 'playing' || !this.state.activePiece) {
      return false;
    }

    for (const inst of this.state.activePiece.instances) {
      if (
        isInstanceValidPosition(
          this.state.board,
          this.state.activePiece,
          inst,
          0,
          1
        )
      ) {
        inst.offset.y += 1;
      }
    }
    return true;
  }

  public update(dtMs: number): void {
    if (this.state.status !== 'playing' || !this.state.activePiece) {
      return;
    }

    const cappedDt = Math.min(dtMs, 100);

    // 0. Actualizar temporizador del multiplicador de puntos (20s, no se detiene con la ruleta)
    if (this.state.multiplierTimerMs > 0) {
      this.state.multiplierTimerMs = Math.max(
        0,
        this.state.multiplierTimerMs - cappedDt
      );
      if (this.state.multiplierTimerMs === 0) {
        this.state.modifierStreak = 0;
      }
    }

    // 1. Actualizar ruleta de mecánicas si está girando
    const resolvedMech = updateRoulette(this.state.roulette, cappedDt);
    if (resolvedMech) {
      this.emit({ type: 'ROULETTE_FINISHED', mechanic: resolvedMech });
      if (this.state.roulette.pendingMechanics.length > 1) {
        if (this.state.modifierStreak < 2) {
          this.state.modifierStreak = 2;
        }
        this.state.multiplierTimerMs = MULTIPLIER_DURATION_MS;
      }
      if (this.state.roulette.spinning) {
        this.emit({
          type: 'ROULETTE_STARTED',
          durationMs: this.state.roulette.durationMs,
        });
      }
    }

    // 2. Mutación por tiempo (cada 1 segundo)
    const currentPiece = this.state.activePiece;
    if (currentPiece.mechanic === 'time_mutant') {
      currentPiece.mutationTimerMs += cappedDt;
      if (currentPiece.mutationTimerMs >= this.rules.timeMutationIntervalMs) {
        currentPiece.mutationTimerMs %= this.rules.timeMutationIntervalMs;
        const mutated = tryMutateActivePiece(
          this.state.board,
          currentPiece,
          this.rules.mutationOrder
        );
        if (mutated) {
          this.state.activePiece = mutated;
          this.emit({
            type: 'PIECE_MUTATED',
            newId: mutated.id,
            reason: 'time',
          });
        }
      }
    }

    // 3. Aplicar gravedad (incluye Caída x2 si la pieza activa tiene fast_fall_2x)
    const piece = this.state.activePiece;
    const gravityMs = getEffectiveGravityMs(
      this.rules,
      this.state.level,
      piece,
      this.state.softDrop
    );

    this.state.timers.gravityAccMs += cappedDt;
    while (this.state.timers.gravityAccMs >= gravityMs) {
      this.state.timers.gravityAccMs -= gravityMs;
      if (!this.stepGravityDown()) {
        break;
      }
    }

    // Si una sub-pieza tocó suelo y la otra sigue en el aire, fijar la posada para liberar la otra
    this.settleGroundedSiblings();

    // 4. Comprobar apoyo para lock delay
    const currentAfterGravity = this.state.activePiece;
    if (!currentAfterGravity || this.state.status !== 'playing') return;

    const grounded = !isValidPosition(this.state.board, currentAfterGravity, 0, 1);
    if (grounded) {
      this.state.timers.lockAccMs += cappedDt;
      if (this.state.timers.lockAccMs >= this.rules.lockDelayMs) {
        this.lockCurrentPiece();
      }
    } else {
      this.state.timers.lockAccMs = 0;
    }
  }
}
