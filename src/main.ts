import { SoundEffects } from './audio/soundEffects';
import { TetrisModEngine } from './game/engine';
import { ROULETTE_CATALOG } from './game/rules/roulette';
import { bindKeyboardInput } from './input/keyboard';
import { CanvasRenderer } from './render/canvasRenderer';

const boardCanvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const nextCanvas = document.getElementById('next-canvas') as HTMLCanvasElement;

const scoreEl = document.getElementById('score')!;
const linesEl = document.getElementById('lines')!;
const levelEl = document.getElementById('level')!;
const comboEl = document.getElementById('combo')!;
const multiplierCardEl = document.getElementById('multiplier-card')!;
const multiplierValueEl = document.getElementById('multiplier-value')!;
const multiplierBarEl = document.getElementById('multiplier-bar') as HTMLElement;
const multiplierSubEl = document.getElementById('multiplier-sub')!;
const scoreHistoryEl = document.getElementById('score-history')!;

const rouletteBoxEl = document.getElementById('roulette-box')!;
const rouletteIconEl = document.getElementById('roulette-icon')!;
const rouletteBarEl = document.getElementById('roulette-bar') as HTMLElement;
const rouletteQueueEl = document.getElementById('roulette-queue')!;

const overlayEl = document.getElementById('overlay')!;
const overlayTitleEl = document.getElementById('overlay-title')!;
const overlaySubEl = document.getElementById('overlay-sub')!;
const restartBtn = document.getElementById('restart-btn')!;

const engine = new TetrisModEngine();
const renderer = new CanvasRenderer(boardCanvas, nextCanvas);
const sfx = new SoundEffects();

engine.onEvent((ev) => {
  sfx.handleEvent(ev);
  renderer.handleEvent(ev);
});

bindKeyboardInput((cmd) => {
  sfx.unlock();
  if (cmd.type === 'MOVE') sfx.playMove();
  else if (cmd.type === 'ROTATE') sfx.playRotate();
  else if (cmd.type === 'HARD_DROP') sfx.playHardDrop();
  engine.dispatch(cmd);
});
restartBtn.addEventListener('click', () => {
  sfx.unlock();
  engine.dispatch({ type: 'RESTART' });
});

let lastHistorySignature = '';

function syncScoreHistory(): void {
  const history = engine.state.scoreHistory;
  const sig =
    history.length === 0
      ? 'empty'
      : `${history.length}:${history[0].scoreDelta}:${history[0].lines}:${history[0].multiplier}`;
  if (sig === lastHistorySignature) return;
  lastHistorySignature = sig;

  if (history.length === 0) {
    scoreHistoryEl.innerHTML = '<li class="muted">Sin líneas completadas</li>';
    return;
  }

  scoreHistoryEl.innerHTML = history
    .map((entry) => {
      const label = entry.lines === 1 ? '1 línea' : `${entry.lines} líneas`;
      const multBadge =
        entry.multiplier > 1
          ? `<span class="history-mult">×${entry.multiplier}</span>`
          : '';
      return `<li><span>${label}</span><span class="history-points">+${entry.scoreDelta}${multBadge}</span></li>`;
    })
    .join('');
}

function syncHud(): void {
  const s = engine.state;
  scoreEl.textContent = String(s.score);
  linesEl.textContent = String(s.lines);
  levelEl.textContent = String(s.level);
  comboEl.textContent = String(s.combo);

  const mult = engine.getScoreMultiplier();
  multiplierValueEl.textContent = `×${mult}`;
  multiplierCardEl.classList.toggle('active', mult > 1);
  if (mult > 1) {
    const secs = (s.multiplierTimerMs / 1000).toFixed(1);
    multiplierBarEl.style.width = `${Math.min(100, (s.multiplierTimerMs / 20000) * 100)}%`;
    multiplierSubEl.textContent = `Racha activa · ${secs}s`;
  } else {
    multiplierBarEl.style.width = '0%';
    multiplierSubEl.textContent = '3-4 líneas o +1 ruleta para ×2';
  }

  syncScoreHistory();

  // Sincronización de la ruleta de mecánicas
  const r = s.roulette;
  rouletteBoxEl.classList.remove('spinning', 'ready');

  if (r.queuedSpins > 0) {
    rouletteQueueEl.textContent = `+${r.queuedSpins} en cola`;
    rouletteQueueEl.classList.remove('hidden');
  } else {
    rouletteQueueEl.classList.add('hidden');
  }

  if (r.spinning) {
    rouletteBoxEl.classList.add('spinning');
    const currentSpinMeta = ROULETTE_CATALOG[r.displayedIndex];
    rouletteIconEl.textContent = currentSpinMeta.icon;
    const progress =
      ((r.durationMs - r.remainingMs) / Math.max(1, r.durationMs)) * 100;
    rouletteBarEl.style.width = `${Math.min(100, Math.max(0, progress))}%`;
  } else {
    rouletteIconEl.textContent = '';
    rouletteBarEl.style.width = '0%';
  }

  if (s.status === 'paused') {
    overlayEl.classList.remove('hidden');
    overlayTitleEl.textContent = 'PAUSA';
    overlaySubEl.textContent = 'Pulsa P para continuar';
  } else if (s.status === 'gameover') {
    overlayEl.classList.remove('hidden');
    overlayTitleEl.textContent = 'FIN DE PARTIDA';
    overlaySubEl.textContent = `Puntuación final: ${s.score}`;
  } else {
    overlayEl.classList.add('hidden');
  }
}

let lastTime = performance.now();

function loop(now: number): void {
  const dt = now - lastTime;
  lastTime = now;

  engine.update(dt);
  renderer.render(engine.state, dt);
  syncHud();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
