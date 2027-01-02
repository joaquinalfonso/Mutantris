import { SoundEffects } from './audio/soundEffects';
import { MutantrisModEngine } from './game/engine';
import {
  getMechanicColor,
  ROULETTE_CATALOG,
} from './game/rules/roulette';
import { bindKeyboardInput } from './input/keyboard';
import { CanvasRenderer } from './render/canvasRenderer';
import { GameCommand } from './types/game';
import productMetadata from '../package.json';

const productName = productMetadata.name.toUpperCase();

document.title = productName;

const boardCanvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const nextCanvas = document.getElementById('next-canvas') as HTMLCanvasElement;
const boardWrapEl = document.querySelector<HTMLElement>('.board-wrap')!;
const boardParticleLayerEl = document.createElement('div');
boardParticleLayerEl.className = 'board-particle-layer';
boardWrapEl.append(boardParticleLayerEl);
const programLogoEl = document.getElementById('program-logo') as HTMLImageElement;
const programAuthorEl = document.getElementById('program-author')!;
const programVersionEl = document.getElementById('program-version')!;

const scoreEl = document.getElementById('score')!;
const highScoreEl = document.getElementById('high-score')!;
const linesEl = document.getElementById('lines')!;
const levelEl = document.getElementById('level')!;
const comboLabelEl = document.getElementById('combo-label')!;
const comboValueEl = document.getElementById('combo-value')!;
const multiplierCardEl = document.getElementById('multiplier-card')!;
const multiplierValueEl = document.getElementById('multiplier-value')!;
const multiplierBarEl = document.getElementById('multiplier-bar') as HTMLElement;

const rouletteBoxEl = document.getElementById('roulette-box')!;
const rouletteIconEl = document.getElementById('roulette-icon')!;
const rouletteBarEl = document.getElementById('roulette-bar') as HTMLElement;
const rouletteTitleEl = document.getElementById('roulette-title')!;

const overlayEl = document.getElementById('overlay')!;
const startLogoEl = document.getElementById('start-logo') as HTMLImageElement;
const overlayTitleEl = document.getElementById('overlay-title')!;
const overlayDescriptionEl = document.getElementById('overlay-description')!;
const overlaySubEl = document.getElementById('overlay-sub')!;
const overlayAuthorEl = document.getElementById('overlay-author')!;
const infoPanelEl = document.getElementById('info-panel')!;
const restartBtn = document.getElementById('restart-btn')!;
const soundStatusEl = document.getElementById('sound-status')!;
const recordMessageEl = document.getElementById('record-message')!;

programLogoEl.alt = productName;
programAuthorEl.textContent = productMetadata.author;
programVersionEl.textContent = `Version ${productMetadata.version}`;

startLogoEl.alt = productName;
startLogoEl.hidden = false;
overlayTitleEl.hidden = true;
overlayDescriptionEl.textContent = productMetadata.description;
overlaySubEl.textContent = `Version ${productMetadata.version}`;
overlayAuthorEl.textContent = productMetadata.author;

const engine = new MutantrisModEngine();
const renderer = new CanvasRenderer(boardCanvas, nextCanvas);
const highScoreKey = `${productMetadata.name}.highScore`;
const muteKey = `${productMetadata.name}.muted`;

function readStoredNumber(key: string): number {
  try {
    const value = Number.parseInt(localStorage.getItem(key) ?? '0', 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function readStoredMute(): boolean {
  try {
    return localStorage.getItem(muteKey) === 'true';
  } catch {
    return false;
  }
}

let highScore = readStoredNumber(highScoreKey);
highScoreEl.textContent = String(highScore);
let sessionRecordBaseline = highScore;
let recordMessageShown = false;
let recordMessageTimer: number | undefined;

function showRecordMessage(): void {
  recordMessageShown = true;
  recordMessageEl.classList.remove('hidden');
  if (recordMessageTimer !== undefined) {
    window.clearTimeout(recordMessageTimer);
  }
  recordMessageTimer = window.setTimeout(() => {
    recordMessageEl.classList.add('hidden');
  }, 2500);
}

const sfx = new SoundEffects(readStoredMute());

function syncMuteStatus(): void {
  soundStatusEl.textContent = sfx.isMuted() ? 'Muted' : 'Sound';
}

syncMuteStatus();
let gameStarted = false;
let infoActive = false;
let infoPausedGame = false;

function resetRecordSession(): void {
  sessionRecordBaseline = highScore;
  recordMessageShown = false;
  recordMessageEl.classList.add('hidden');
}

function startGame(): void {
  engine.dispatch({ type: 'RESTART' });
  resetRecordSession();
  gameStarted = true;
  overlayEl.classList.add('hidden');
}

engine.onEvent((ev) => {
  sfx.handleEvent(ev);
  renderer.handleEvent(ev);
});

function dispatchGameCommand(cmd: GameCommand): void {
  if (cmd.type === 'RESTART' && infoActive) {
    infoActive = false;
    infoPausedGame = false;
  }
  if (!gameStarted && cmd.type !== 'RESTART') {
    return;
  }

  sfx.unlock();
  if (cmd.type === 'RESTART' && !gameStarted) {
    startGame();
    return;
  }
  if (cmd.type === 'RESTART') {
    resetRecordSession();
  }
  if (cmd.type === 'MOVE') sfx.playMove();
  else if (cmd.type === 'ROTATE') sfx.playRotate();
  else if (cmd.type === 'HARD_DROP') sfx.playHardDrop();
  engine.dispatch(cmd);
}

function toggleInfo(): void {
  if (infoActive) {
    infoActive = false;
    if (infoPausedGame) {
      dispatchGameCommand({ type: 'PAUSE_TOGGLE' });
    }
    infoPausedGame = false;
    return;
  }

  infoActive = true;
  infoPausedGame =
    gameStarted && engine.state.status === 'playing';
  if (infoPausedGame) {
    dispatchGameCommand({ type: 'PAUSE_TOGGLE' });
  }
}

function toggleMute(): void {
  if (!gameStarted) {
    return;
  }
    sfx.toggleMute();
    try {
      localStorage.setItem(muteKey, String(sfx.isMuted()));
    } catch {
      // El estado de silencio sigue funcionando aunque storage no esté disponible.
    }
    syncMuteStatus();
}

bindKeyboardInput(dispatchGameCommand, toggleMute, toggleInfo);

const touchControls = document.querySelectorAll<HTMLButtonElement>(
  '.touch-controls [data-action]'
);

let holdInterval: number | undefined;

function clearHold(): void {
  if (holdInterval !== undefined) {
    window.clearInterval(holdInterval);
    holdInterval = undefined;
  }
}

touchControls.forEach((button) => {
  const action = button.dataset.action;

  if (action === 'left' || action === 'right') {
    const command: GameCommand =
      action === 'left' ? { type: 'MOVE', dx: -1 } : { type: 'MOVE', dx: 1 };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      clearHold();
      dispatchGameCommand(command);
      holdInterval = window.setInterval(() => dispatchGameCommand(command), 110);
    });
    button.addEventListener('pointerup', clearHold);
    button.addEventListener('pointercancel', clearHold);
    button.addEventListener('pointerleave', clearHold);
  } else if (action === 'down') {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      dispatchGameCommand({ type: 'SOFT_DROP', active: true });
    });
    const stopSoftDrop = () =>
      dispatchGameCommand({ type: 'SOFT_DROP', active: false });
    button.addEventListener('pointerup', stopSoftDrop);
    button.addEventListener('pointercancel', stopSoftDrop);
    button.addEventListener('pointerleave', stopSoftDrop);
  } else {
    button.addEventListener('click', () => {
      if (action === 'rotate') {
        dispatchGameCommand({ type: 'ROTATE', dir: 1 });
      } else if (action === 'rotatecounterclockwise') {
        dispatchGameCommand({ type: 'ROTATE', dir: -1 });
      } else if (action === 'hard-drop') {
        dispatchGameCommand({ type: 'HARD_DROP' });
      } else if (action === 'pause') {
        dispatchGameCommand({ type: 'PAUSE_TOGGLE' });
      } else if (action === 'mute') {
        toggleMute();
      } else if (action === 'reset') {
        dispatchGameCommand({ type: 'RESTART' });
      } else if (action === 'info') {
        toggleInfo();
      }
    });
  }
});

restartBtn.addEventListener('click', () => {
  sfx.unlock();
  if (infoActive) {
    toggleInfo();
  } else if (!gameStarted) {
    startGame();
  } else {
    engine.dispatch({ type: 'RESTART' });
    resetRecordSession();
  }
});

function syncHud(): void {
  const s = engine.state;
  scoreEl.textContent = String(s.score);
  if (s.score > highScore) {
    highScore = s.score;
    highScoreEl.textContent = String(highScore);
    try {
      localStorage.setItem(highScoreKey, String(highScore));
    } catch {
      // El récord sigue activo en memoria aunque storage no esté disponible.
    }
  }
  if (!recordMessageShown && s.score > sessionRecordBaseline) {
    showRecordMessage();
  }
  linesEl.textContent = String(s.lines);
  levelEl.textContent = String(s.level);
  comboValueEl.textContent = String(s.combo);
  comboLabelEl.classList.toggle('active', s.combo > 0);
  comboValueEl.classList.toggle('active', s.combo > 0);

  const mult = engine.getScoreMultiplier();
  multiplierValueEl.textContent = `×${mult}`;
  multiplierCardEl.classList.toggle('active', mult > 1);
  boardWrapEl.classList.toggle('multiplier-active', mult >= 2);
  if (mult > 1) {
    multiplierBarEl.style.width = `${Math.min(100, (s.multiplierTimerMs / 20000) * 100)}%`;
  } else {
    multiplierBarEl.style.width = '0%';
  }

  // Sincronización de la ruleta de mecánicas
  const r = s.roulette;
  rouletteBoxEl.classList.remove('spinning', 'ready');

  if (r.queuedSpins > 0) {
    rouletteTitleEl.textContent = `QUEUE +${r.queuedSpins}`;
  } else {
    rouletteTitleEl.textContent = 'MUTATION';
  }

  if (r.spinning) {
    rouletteBoxEl.classList.add('spinning');
    const currentSpinMeta = ROULETTE_CATALOG[r.displayedIndex];
    rouletteIconEl.textContent = currentSpinMeta.icon;
    rouletteIconEl.style.color =
      getMechanicColor(currentSpinMeta.id) ?? '#ffd60a';
    const progress =
      ((r.durationMs - r.remainingMs) / Math.max(1, r.durationMs)) * 100;
    rouletteBarEl.style.width = `${Math.min(100, Math.max(0, progress))}%`;
  } else {
    rouletteIconEl.textContent = '';
    rouletteBarEl.style.width = '0%';
  }

  if (infoActive) {
    overlayEl.classList.remove('hidden');
    overlayEl.classList.remove('start-view', 'pause-view', 'gameover-view');
    overlayEl.classList.add('info-view');
    startLogoEl.hidden = true;
    overlayTitleEl.hidden = false;
    overlayTitleEl.textContent = 'INFO';
    overlayDescriptionEl.textContent = '';
    overlaySubEl.textContent = '';
    overlayAuthorEl.textContent = '';
    restartBtn.textContent = 'Close Info (I)';
    infoPanelEl.hidden = false;
  } else if (!gameStarted) {
    overlayEl.classList.remove('hidden');
    overlayEl.classList.remove('gameover-view', 'pause-view', 'info-view');
    overlayEl.classList.add('start-view');
    startLogoEl.hidden = false;
    overlayTitleEl.hidden = true;
    overlayDescriptionEl.textContent = productMetadata.description;
    overlaySubEl.textContent = `Version ${productMetadata.version}`;
    overlayAuthorEl.textContent = productMetadata.author;
    restartBtn.textContent = 'Start Game (R)';
    infoPanelEl.hidden = true;
  } else if (s.status === 'paused') {
    overlayEl.classList.remove('hidden');
    overlayEl.classList.remove('start-view', 'gameover-view', 'info-view');
    overlayEl.classList.add('pause-view');
    startLogoEl.hidden = true;
    overlayTitleEl.hidden = false;
    overlayTitleEl.textContent = 'PAUSE';
    overlayDescriptionEl.textContent = '';
    overlaySubEl.textContent = 'Press P to continue';
    overlayAuthorEl.textContent = '';
    restartBtn.textContent = 'New Game (R)';
    infoPanelEl.hidden = true;
  } else if (s.status === 'gameover') {
    overlayEl.classList.remove('hidden');
    overlayEl.classList.remove('start-view', 'pause-view', 'info-view');
    overlayEl.classList.add('gameover-view');
    startLogoEl.hidden = true;
    overlayTitleEl.hidden = false;
    overlayTitleEl.textContent = 'GAME OVER';
    overlayDescriptionEl.textContent = '';
    overlaySubEl.textContent = `Final Score: ${s.score}`;
    overlayAuthorEl.textContent = '';
    restartBtn.textContent = 'New Game (R)';
    infoPanelEl.hidden = true;
  } else {
    overlayEl.classList.add('hidden');
    overlayEl.classList.remove('start-view', 'gameover-view', 'pause-view');
    overlayEl.classList.remove('info-view');
    startLogoEl.hidden = true;
    overlayTitleEl.hidden = false;
    infoPanelEl.hidden = true;
  }
}

let lastTime = performance.now();
let boardParticleInterval: number | null = null;
let boardParticleMultiplier = 1;
let boardParticleColor = '#ffd60a';
let activeBoardParticles = 0;
const maxActiveBoardParticles = 1000;
const maxBoardParticlesPerCycle = 256;

function spawnBoardParticle(
  wrapRect: DOMRect,
  layerRect: DOMRect,
  fragment: DocumentFragment
): void {
  if (activeBoardParticles >= maxActiveBoardParticles) {
    return;
  }
  const edge = Math.floor(Math.random() * 4);
  const spread = Math.random();
  let x = 0;
  let y = 0;
  let dx = 0;
  let dy = 0;

  if (edge === 0) {
    x = wrapRect.left - layerRect.left + spread * wrapRect.width;
    y = wrapRect.top - layerRect.top + 2;
    dx = (Math.random() - 0.5) * 16;
    dy = -(20 + Math.random() * 30);
  } else if (edge === 1) {
    x = wrapRect.right - layerRect.left - 2;
    y = wrapRect.top - layerRect.top + spread * wrapRect.height;
    dx = 20 + Math.random() * 30;
    dy = (Math.random() - 0.5) * 16;
  } else if (edge === 2) {
    x = wrapRect.left - layerRect.left + spread * wrapRect.width;
    y = wrapRect.bottom - layerRect.top - 2;
    dx = (Math.random() - 0.5) * 16;
    dy = 20 + Math.random() * 30;
  } else {
    x = wrapRect.left - layerRect.left + 2;
    y = wrapRect.top - layerRect.top + spread * wrapRect.height;
    dx = -(20 + Math.random() * 30);
    dy = (Math.random() - 0.5) * 16;
  }

  const particle = document.createElement('span');
  particle.className = 'board-particle';
  particle.style.left = `${x}px`;
  particle.style.top = `${y}px`;
  particle.style.setProperty('--particle-dx', `${dx}px`);
  particle.style.setProperty('--particle-dy', `${dy}px`);
  particle.style.setProperty('--particle-color', boardParticleColor);
  particle.style.setProperty(
    '--particle-duration',
    `${550 + Math.random() * 450}ms`
  );
  particle.addEventListener(
    'animationend',
    () => {
      particle.remove();
      activeBoardParticles -= 1;
    },
    { once: true }
  );
  fragment.append(particle);
  activeBoardParticles += 1;
}

function syncBoardParticleEffects(multiplier: number): void {
  const active = multiplier >= 2;
  boardParticleMultiplier = active ? multiplier : 1;
  boardParticleColor =
    multiplier === 2 ? '#ffd60a' : multiplier === 3 ? '#ff7b00' : '#ff2a85';
  boardWrapEl.style.setProperty(
    '--combo-border-color',
    boardParticleColor
  );
  if (active && boardParticleInterval === null) {
    boardParticleInterval = window.setInterval(() => {
      const particleCount = Math.min(
        2 ** (boardParticleMultiplier - 2),
        maxBoardParticlesPerCycle
      );
      const wrapRect = boardWrapEl.getBoundingClientRect();
      const layerRect = boardParticleLayerEl.getBoundingClientRect();
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < particleCount; i += 1) {
        spawnBoardParticle(wrapRect, layerRect, fragment);
      }
      boardParticleLayerEl.append(fragment);
    }, 90);
  } else if (!active && boardParticleInterval !== null) {
    window.clearInterval(boardParticleInterval);
    boardParticleInterval = null;
  }
}

function loop(now: number): void {
  const dt = now - lastTime;
  lastTime = now;

  if (gameStarted) {
    engine.update(dt);
  }
  renderer.render(engine.state, dt);
  syncHud();
  syncBoardParticleEffects(engine.getScoreMultiplier());

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
