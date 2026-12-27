import presets from '../data/presets.json';
import {
  getAllAbsoluteBlocks,
  getInstanceAbsoluteBlocks,
  getInstanceGhostOffsetY,
} from '../game/board';
import { getMechanicMeta } from '../game/rules/roulette';
import {
  GameState,
  PieceDefinition,
  TetrominoId,
} from '../types/game';

const PIECE_DEFS = presets.pieces as Record<TetrominoId, PieceDefinition>;

export class CanvasRenderer {
  private readonly cellSize = 30;

  constructor(
    private boardCanvas: HTMLCanvasElement,
    private nextCanvas: HTMLCanvasElement,
    private holdCanvas: HTMLCanvasElement
  ) {}

  public render(state: GameState): void {
    this.renderBoard(state);
    this.renderNext(state);
    this.renderHold(state.holdPiece, state.canHold);
  }

  private renderBoard(state: GameState): void {
    const ctx = this.boardCanvas.getContext('2d');
    if (!ctx) return;

    const rows = state.board.length;
    const cols = state.board[0].length;
    const size = this.cellSize;

    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, cols * size, rows * size);

    // Rejilla sutil
    ctx.strokeStyle = '#141b29';
    ctx.lineWidth = 1;
    for (let x = 0; x <= cols; x++) {
      ctx.beginPath();
      ctx.moveTo(x * size, 0);
      ctx.lineTo(x * size, rows * size);
      ctx.stroke();
    }
    for (let y = 0; y <= rows; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * size);
      ctx.lineTo(cols * size, y * size);
      ctx.stroke();
    }

    // Celdas fijadas
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cell = state.board[y][x];
        if (!cell.filled) continue;
        this.drawBlock(ctx, x, y, size, cell.color);
      }
    }

    // Ghost + Pieza activa (soporta instancias simples y multipieza x2 con caída independiente)
    const piece = state.activePiece;
    if (piece) {
      for (const inst of piece.instances) {
        const instDrop = getInstanceGhostOffsetY(state.board, piece, inst);
        const ghostCells = getInstanceAbsoluteBlocks(
          piece,
          inst,
          0,
          instDrop
        );
        for (const gc of ghostCells) {
          if (gc.y >= 0) {
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(
              gc.x * size + 2,
              gc.y * size + 2,
              size - 4,
              size - 4
            );
          }
        }
      }

      const activeCells = getAllAbsoluteBlocks(piece);
      for (const ac of activeCells) {
        if (ac.y >= 0) {
          this.drawBlock(ctx, ac.x, ac.y, size, piece.color);
        }
      }

      // Badge flotante en esquina superior izquierda si la pieza actual tiene mecánica
      const activeMeta = getMechanicMeta(piece.mechanic);
      if (activeMeta) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(8, 8, 152, 24, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${activeMeta.icon} ${activeMeta.name}`, 15, 20);
      }
    }
  }

  private drawBlock(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    size: number,
    color: string
  ): void {
    const px = gx * size;
    const py = gy * size;

    ctx.fillStyle = color;
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(px + 2, py + 2, size - 4, 4);
  }

  private renderNext(state: GameState): void {
    const ctx = this.nextCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);

    const pendingMeta = getMechanicMeta(state.roulette.pendingMechanic);

    state.nextQueue.slice(0, 3).forEach((id, index) => {
      const cy = 44 + index * 86;
      this.drawMiniPiece(ctx, id, 60, cy, 1);

      // Mostrar el icono de la mecánica resuelta junto a la primera pieza siguiente
      if (index === 0 && pendingMeta) {
        ctx.fillStyle = '#422006';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(78, cy - 28, 34, 22, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pendingMeta.icon, 95, cy - 17);
      }
    });
  }

  private renderHold(holdId: TetrominoId | null, canHold: boolean): void {
    const ctx = this.holdCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.holdCanvas.width, this.holdCanvas.height);

    if (holdId) {
      this.drawMiniPiece(ctx, holdId, 60, 60, canHold ? 1 : 0.4);
    }
  }

  private drawMiniPiece(
    ctx: CanvasRenderingContext2D,
    id: TetrominoId,
    cx: number,
    cy: number,
    alpha: number
  ): void {
    const def = PIECE_DEFS[id];
    if (!def) return;
    const size = 20;

    ctx.save();
    ctx.globalAlpha = alpha;
    for (const b of def.blocks) {
      const px = cx + (b.x - 0.5) * size;
      const py = cy + (b.y - 0.5) * size;
      ctx.fillStyle = def.color;
      ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
    }
    ctx.restore();
  }
}
