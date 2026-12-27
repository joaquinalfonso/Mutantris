import { TetrisModEngine } from './game/engine';
import { ROULETTE_CATALOG, getMechanicMeta } from './game/rules/roulette';
import { bindKeyboardInput } from './input/keyboard';
import { CanvasRenderer } from './render/canvasRenderer';

const boardCanvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const nextCanvas = document.getElementById('next-canvas') as HTMLCanvasElement;
const holdCanvas = document.getElementById('hold-canvas') as HTMLCanvasElement;

const scoreEl = document.getElementById('score')!;
const linesEl = document.getElementById('lines')!;
const levelEl = document.getElementById('level')!;
const comboEl = document.getElementById('combo')!;

const rouletteBoxEl = document.getElementById('roulette-box')!;
const rouletteIconEl = document.getElementById('roulette-icon')!;
const rouletteTitleEl = document.getElementById('roulette-title')!;
const rouletteSubEl = document.getElementById('roulette-sub')!;
const rouletteBarEl = document.getElementById('roulette-bar') as HTMLElement;

const overlayEl = document.getElementById('overlay')!;
const overlayTitleEl = document.getElementById('overlay-title')!;
const overlaySubEl = document.getElementById('overlay-sub')!;
const restartBtn = document.getElementById('restart-btn')!;

const engine = new TetrisModEngine();
const renderer = new CanvasRenderer(boardCanvas, nextCanvas, holdCanvas);

bindKeyboardInput((cmd) => engine.dispatch(cmd));
restartBtn.addEventListener('click', () => engine.dispatch({ type: 'RESTART' }));

function syncHud(): void {
  const s = engine.state;
  scoreEl.textContent = String(s.score);
  linesEl.textContent = String(s.lines);
  levelEl.textContent = String(s.level);
  comboEl.textContent = String(Math.max(0, s.combo));

  // Sincronización de la ruleta de mecánicas
  const r = s.roulette;
  rouletteBoxEl.classList.remove('spinning', 'ready');

  if (r.spinning) {
    rouletteBoxEl.classList.add('spinning');
    const currentSpinMeta = ROULETTE_CATALOG[r.displayedIndex];
    rouletteIconEl.textContent = currentSpinMeta.icon;
    rouletteTitleEl.textContent = 'Girando ruleta...';
    const secs = (r.remainingMs / 1000).toFixed(1);
    rouletteSubEl.textContent = `${currentSpinMeta.name} (${secs}s)`;
    const progress =
      ((r.durationMs - r.remainingMs) / Math.max(1, r.durationMs)) * 100;
    rouletteBarEl.style.width = `${Math.min(100, Math.max(0, progress))}%`;
  } else if (r.pendingMechanic) {
    rouletteBoxEl.classList.add('ready');
    const pendingMeta = getMechanicMeta(r.pendingMechanic)!;
    rouletteIconEl.textContent = pendingMeta.icon;
    rouletteTitleEl.textContent = `Siguiente: ${pendingMeta.name}`;
    rouletteSubEl.textContent = pendingMeta.shortDesc;
    rouletteBarEl.style.width = '100%';
  } else {
    rouletteIconEl.textContent = '—';
    rouletteTitleEl.textContent = 'Sin girar';
    rouletteSubEl.textContent = 'Completa una línea para activar';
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
  renderer.render(engine.state);
  syncHud();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
