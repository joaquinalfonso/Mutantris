import { GameEvent } from '../types/game';

/**
 * Sintetizador ligero basado en Web Audio API para efectos retro sin assets externos.
 */
export class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public handleEvent(event: GameEvent): void {
    switch (event.type) {
      case 'PIECE_LOCKED':
        this.playTone(150, 95, 0.07, 'triangle', 0.14);
        break;
      case 'PIECE_MUTATED':
        this.playTone(520, 780, 0.09, 'sine', 0.1);
        break;
      case 'LINES_CLEARED': {
        const base = 440 + Math.min(event.rows.length, 4) * 80;
        this.playTone(base, base * 1.45, 0.16, 'square', 0.09);
        break;
      }
      case 'ROULETTE_STARTED':
        this.playTone(340, 620, 0.12, 'sawtooth', 0.07);
        break;
      case 'ROULETTE_FINISHED':
        this.playTone(587, 880, 0.18, 'triangle', 0.14);
        break;
      case 'GAME_OVER':
        this.playTone(320, 110, 0.45, 'sawtooth', 0.12);
        break;
    }
  }

  public playMove(): void {
    this.playTone(260, 290, 0.03, 'sine', 0.05);
  }

  public playRotate(): void {
    this.playTone(380, 460, 0.045, 'triangle', 0.07);
  }

  public playHardDrop(): void {
    this.playTone(220, 110, 0.09, 'square', 0.09);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      now + durationSec
    );

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec);
  }
}
