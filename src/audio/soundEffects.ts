import { GameEvent } from '../types/game';

/**
 * Sintetizador Web Audio API con compresor maestro, arpegios y percusión filtrada.
 */
export class SoundEffects {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;

  constructor(muted = false) {
    this.muted = muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(6, this.ctx.currentTime);

      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);

      compressor.connect(masterGain);
      masterGain.connect(this.ctx.destination);
      this.master = masterGain;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.75,
        this.ctx.currentTime,
        0.01
      );
    }
    if (!muted) {
      this.ensureContext();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public handleEvent(event: GameEvent): void {
    switch (event.type) {
      case 'PIECE_LOCKED':
        this.playLockThud();
        break;
      case 'PIECE_MUTATED':
        this.playArpeggio([523.25, 659.25, 783.99], 0.045, 0.06, 'sine', 0.08);
        break;
      case 'LINES_CLEARED': {
        const count = event.rows.length;
        const notes =
          count >= 4
            ? [523.25, 659.25, 783.99, 1046.5]
            : count === 3
              ? [493.88, 622.25, 739.99, 987.77]
              : count === 2
                ? [440, 554.37, 659.25]
                : [392, 523.25];
        this.playArpeggio(notes, 0.055, 0.14, 'triangle', 0.13);
        break;
      }
      case 'ROULETTE_STARTED':
        this.playArpeggio([330, 392, 493.88, 587.33], 0.05, 0.09, 'triangle', 0.09);
        break;
      case 'ROULETTE_FINISHED':
        this.playArpeggio([659.25, 987.77], 0.07, 0.2, 'sine', 0.15);
        this.playTone(1318.5, 1318.5, 0.22, 'triangle', 0.07, 0.07);
        break;
      case 'GAME_OVER':
        this.playArpeggio([329.63, 293.66, 261.63, 196], 0.13, 0.22, 'sawtooth', 0.1);
        break;
    }
  }

  public playMove(): void {
    this.playTone(290, 330, 0.028, 'sine', 0.045);
  }

  public playRotate(): void {
    this.playTone(420, 560, 0.045, 'triangle', 0.075);
  }

  public playHardDrop(): void {
    this.playTone(190, 62, 0.11, 'triangle', 0.18);
    this.playNoiseBurst(0.065, 900, 0.1);
  }

  private playLockThud(): void {
    this.playTone(135, 68, 0.075, 'triangle', 0.13);
    this.playNoiseBurst(0.03, 600, 0.05);
  }

  private playArpeggio(
    freqs: number[],
    stepSec: number,
    noteDurationSec: number,
    type: OscillatorType,
    volume: number
  ): void {
    freqs.forEach((freq, idx) => {
      this.playTone(
        freq,
        freq * 1.01,
        noteDurationSec,
        type,
        volume,
        idx * stepSec
      );
    });
  }

  private playNoiseBurst(
    durationSec: number,
    cutoffHz: number,
    volume: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, ctx.currentTime);

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    src.start(now);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const startAt = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startAt);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      startAt + durationSec
    );

    gain.gain.setValueAtTime(0.001, startAt);
    gain.gain.linearRampToValueAtTime(volume, startAt + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + durationSec);

    osc.connect(gain);
    gain.connect(this.master);

    osc.start(startAt);
    osc.stop(startAt + durationSec + 0.01);
  }
}
