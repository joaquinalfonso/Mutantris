import presets from '../data/presets.json';
import {
  getAllAbsoluteBlocks,
  getInstanceAbsoluteBlocks,
  getInstanceGhostOffsetY,
} from '../game/board';
import { getMechanicColor, getMechanicMeta } from '../game/rules/roulette';
import {
  GameEvent,
  GameState,
  PieceDefinition,
  RouletteMechanicId,
  TetrominoId,
} from '../types/game';

const PIECE_DEFS = presets.pieces as Record<TetrominoId, PieceDefinition>;

function hexToRgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function getComboBoardColor(state: GameState): string {
  void state;
  return '#05030d';
}

interface LineFlash {
  rows: number[];
  elapsedMs: number;
  durationMs: number;
}

interface DropParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  elapsedMs: number;
  durationMs: number;
}

export class CanvasRenderer {
  private readonly cellSize = 30;
  private lineFlashes: LineFlash[] = [];
  private particles: DropParticle[] = [];
  private mutationFlashMs = 0;
  private readonly mutationFlashDurationMs = 220;

  constructor(
    private boardCanvas: HTMLCanvasElement,
    private nextCanvas: HTMLCanvasElement
  ) {}

  public handleEvent(event: GameEvent): void {
    switch (event.type) {
      case 'LINES_CLEARED':
        this.lineFlashes.push({
          rows: event.rows,
          elapsedMs: 0,
          durationMs: 240,
        });
        break;
      case 'PIECE_MUTATED':
        this.mutationFlashMs = this.mutationFlashDurationMs;
        break;
      case 'HARD_DROPPED': {
        const size = this.cellSize;
        for (const cell of event.cells) {
          const baseX = cell.x * size + size / 2;
          const baseY = cell.y * size + size * 0.85;
          for (let i = 0; i < 5; i++) {
            const angle = -Math.PI + Math.random() * Math.PI;
            const speed = 45 + Math.random() * 110;
            this.particles.push({
              x: baseX + (Math.random() - 0.5) * size * 0.7,
              y: baseY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 20,
              size: 2.5 + Math.random() * 3,
              color: Math.random() < 0.45 ? '#ffffff' : event.color,
              elapsedMs: 0,
              durationMs: 260 + Math.random() * 160,
            });
          }
        }
        break;
      }
      case 'GAME_OVER':
        this.mutationFlashMs = 0;
        break;
    }
  }

  public render(state: GameState, dtMs = 16): void {
    this.updateEffects(dtMs);
    this.renderBoard(state);
    this.renderNext(state);
  }

  private updateEffects(dtMs: number): void {
    const dt = Math.min(dtMs, 100);

    if (this.mutationFlashMs > 0) {
      this.mutationFlashMs = Math.max(0, this.mutationFlashMs - dt);
    }

    this.lineFlashes = this.lineFlashes.filter((flash) => {
      flash.elapsedMs += dt;
      return flash.elapsedMs < flash.durationMs;
    });

    const dtSec = dt / 1000;
    this.particles = this.particles.filter((p) => {
      p.elapsedMs += dt;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vy += 320 * dtSec;
      return p.elapsedMs < p.durationMs;
    });
  }

  private renderBoard(state: GameState): void {
    const ctx = this.boardCanvas.getContext('2d');
    if (!ctx) return;

    const rows = state.board.length;
    const cols = state.board[0].length;
    const size = this.cellSize;

    ctx.fillStyle = getComboBoardColor(state);
    ctx.fillRect(0, 0, cols * size, rows * size);

    // Rejilla pixelada retro
    ctx.strokeStyle = '#140e2e';
    ctx.lineWidth = 1;
    for (let x = 0; x <= cols; x++) {
      ctx.beginPath();
      ctx.moveTo(x * size + 0.5, 0);
      ctx.lineTo(x * size + 0.5, rows * size);
      ctx.stroke();
    }
    for (let y = 0; y <= rows; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * size + 0.5);
      ctx.lineTo(cols * size, y * size + 0.5);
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
            ctx.strokeStyle =
              piece.mechanic !== null
                ? hexToRgba(
                    piece.color,
                    piece.mechanic === 'detachment' ? 0.62 : 0.24
                  )
                : 'rgba(226, 232, 240, 0.28)';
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

      // Destello breve al mutar la pieza blanca
      if (this.mutationFlashMs > 0) {
        const flashAlpha = this.mutationFlashMs / this.mutationFlashDurationMs;
        ctx.save();
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 14 * flashAlpha;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.55 * flashAlpha})`;
        ctx.strokeStyle = `rgba(224, 242, 254, ${0.95 * flashAlpha})`;
        ctx.lineWidth = 2;
        for (const ac of activeCells) {
          if (ac.y >= 0) {
            ctx.fillRect(ac.x * size + 1, ac.y * size + 1, size - 2, size - 2);
            ctx.strokeRect(ac.x * size + 1, ac.y * size + 1, size - 2, size - 2);
          }
        }
        ctx.restore();
      }

      // Badge flotante pixel art en esquina superior izquierda si la pieza actual tiene mecánica
      const activeMeta = getMechanicMeta(piece.mechanic);
      if (activeMeta) {
        const mechanicColor = getMechanicColor(piece.mechanic) ?? '#ffd60a';
        ctx.fillStyle = '#0d0821';
        ctx.strokeStyle = mechanicColor;
        ctx.lineWidth = 2;
        ctx.fillRect(8, 8, 178, 24);
        ctx.strokeRect(8, 8, 178, 24);

        ctx.fillStyle = mechanicColor;
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${activeMeta.icon} ${activeMeta.name}`, 14, 21);
      }
    }

    // Flash breve en las filas eliminadas
    for (const flash of this.lineFlashes) {
      const alpha = 1 - flash.elapsedMs / flash.durationMs;
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * alpha})`;
      for (const row of flash.rows) {
        ctx.fillRect(0, row * size, cols * size, size);
      }
      ctx.restore();
    }

    // Partículas pixel art al aterrizar con Espacio (Hard Drop)
    for (const p of this.particles) {
      const alpha = 1 - p.elapsedMs / p.durationMs;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      const pSize = Math.max(3, Math.round(p.size));
      ctx.fillRect(
        Math.round(p.x - pSize / 2),
        Math.round(p.y - pSize / 2),
        pSize,
        pSize
      );
      ctx.restore();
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
    const b = 3;

    // Borde oscuro pixelado
    ctx.fillStyle = '#05030d';
    ctx.fillRect(px, py, size, size);

    // Color base
    ctx.fillStyle = color;
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);

    // Bisel superior e izquierdo brillante (estilo 8-bit)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(px + 1, py + 1, size - 2, b);
    ctx.fillRect(px + 1, py + 1, b, size - 2);

    // Bisel inferior y derecho oscuro
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(px + 1, py + size - 1 - b, size - 2, b);
    ctx.fillRect(px + size - 1 - b, py + 1, b, size - 2);

    // Núcleo pixelado interior
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(px + b + 3, py + b + 3, size - (b + 3) * 2, size - (b + 3) * 2);
  }

  private renderNext(state: GameState): void {
    const ctx = this.nextCanvas.getContext('2d');
    if (!ctx) return;
    const width = this.nextCanvas.width;
    ctx.clearRect(0, 0, width, this.nextCanvas.height);

    const slots = [
      { cy: 52, size: 24, multiSize: 13, multiSpread: 24 },
      { cy: 152, size: 16, multiSize: 10, multiSpread: 18 },
      { cy: 226, size: 16, multiSize: 10, multiSpread: 18 },
    ];

    state.nextQueue.slice(0, 3).forEach((id, index) => {
      const slot = slots[index] ?? slots[2];
      const mech = state.roulette.pendingMechanics[index] ?? null;
      const pendingMeta = getMechanicMeta(mech);

      if (index === 0) {
        ctx.fillStyle = '#0d0821';
        ctx.strokeStyle = '#3c2a85';
        ctx.lineWidth = 2;
        ctx.fillRect(4, 4, width - 8, 96);
        ctx.strokeRect(4, 4, width - 8, 96);
      }

      this.drawQueuedPiece(
        ctx,
        id,
        width / 2,
        slot.cy,
        mech,
        slot.size,
        slot.multiSize,
        slot.multiSpread
      );

      // Mostrar el icono de la mecánica resuelta en la esquina superior derecha del hueco
      if (pendingMeta) {
        const mechanicColor = getMechanicColor(mech) ?? '#ffd60a';
        const badgeY = index === 0 ? 10 : slot.cy - 34;
        ctx.fillStyle = '#231454';
        ctx.strokeStyle = mechanicColor;
        ctx.lineWidth = 2;
        ctx.fillRect(width - 34, badgeY, 26, 20);
        ctx.strokeRect(width - 34, badgeY, 26, 20);

        ctx.fillStyle = mechanicColor;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pendingMeta.icon, width - 21, badgeY + 10);
      }
    });
  }

  private drawQueuedPiece(
    ctx: CanvasRenderingContext2D,
    id: TetrominoId,
    cx: number,
    cy: number,
    mechanic: RouletteMechanicId | null,
    size: number,
    multiSize: number,
    multiSpread: number
  ): void {
    const def = PIECE_DEFS[id];
    if (!def) return;

    if (mechanic === 'multi_2') {
      this.drawMiniPiece(ctx, id, cx - multiSpread, cy, 1, multiSize, '#ffd60a');
      this.drawMiniPiece(ctx, id, cx + multiSpread, cy, 1, multiSize, '#ffd60a');
      return;
    }

    const overrideColor = getMechanicColor(mechanic) ?? undefined;

    this.drawMiniPiece(
      ctx,
      id,
      cx,
      cy,
      1,
      size,
      overrideColor
    );
  }

  private drawMiniPiece(
    ctx: CanvasRenderingContext2D,
    id: TetrominoId,
    cx: number,
    cy: number,
    alpha: number,
    size = 20,
    overrideColor?: string,
    outlineColor?: string
  ): void {
    const def = PIECE_DEFS[id];
    if (!def) return;

    const xs = def.blocks.map((b) => b.x);
    const ys = def.blocks.map((b) => b.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const totalW = (maxX - minX + 1) * size;
    const totalH = (maxY - minY + 1) * size;
    const startX = cx - totalW / 2;
    const startY = cy - totalH / 2;

    ctx.save();
    ctx.globalAlpha = alpha;
    const b = Math.max(2, Math.floor(size * 0.14));
    for (const bCoord of def.blocks) {
      const px = Math.round(startX + (bCoord.x - minX) * size);
      const py = Math.round(startY + (bCoord.y - minY) * size);
      ctx.fillStyle = '#05030d';
      ctx.fillRect(px, py, size, size);
      ctx.fillStyle = overrideColor ?? def.color;
      ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.fillRect(px + 1, py + 1, size - 2, b);
      ctx.fillRect(px + 1, py + 1, b, size - 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.fillRect(px + 1, py + size - 1 - b, size - 2, b);
      ctx.fillRect(px + size - 1 - b, py + 1, b, size - 2);
      if (outlineColor) {
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 1, py + 1, size - 2, size - 2);
      }
    }
    ctx.restore();
  }
}
