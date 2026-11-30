type SoundKey =
  | 'deploy'
  | 'laser'
  | 'plasma'
  | 'missile'
  | 'explosion'
  | 'heavyExplosion'
  | 'hit'
  | 'shield'
  | 'orbitalBeam'
  | 'emp'
  | 'overdrive'
  | 'upgrade'
  | 'evolve'
  | 'victory'
  | 'defeat'
  | 'click';

const THROTTLE_MS: Record<SoundKey, number> = {
  deploy: 65,
  laser: 55,
  plasma: 60,
  missile: 75,
  explosion: 65,
  heavyExplosion: 80,
  hit: 55,
  shield: 75,
  orbitalBeam: 150,
  emp: 150,
  overdrive: 150,
  upgrade: 60,
  evolve: 120,
  victory: 250,
  defeat: 250,
  click: 35,
};

function getNowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastPlayedAt: Partial<Record<SoundKey, number>> = {};
  private unlockBound = false;

  constructor() {
    this.bindUserUnlock();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const target = muted ? 0 : 0.42;
      try {
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
      } catch {
        this.masterGain.gain.value = target;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private bindUserUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = (): void => {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const win = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const AudioCtor = win.AudioContext ?? win.webkitAudioContext;
      if (!AudioCtor) return null;

      try {
        const ctx = new AudioCtor();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-16, ctx.currentTime);
        compressor.knee.setValueAtTime(18, ctx.currentTime);
        compressor.ratio.setValueAtTime(8, ctx.currentTime);
        compressor.attack.setValueAtTime(0.003, ctx.currentTime);
        compressor.release.setValueAtTime(0.18, ctx.currentTime);

        const master = ctx.createGain();
        master.gain.setValueAtTime(this.muted ? 0 : 0.42, ctx.currentTime);

        compressor.connect(master);
        master.connect(ctx.destination);

        this.ctx = ctx;
        this.masterGain = master;
        this.noiseBuffer = this.createNoiseBuffer(ctx);
        // Re-route helper reference through compressor by storing compressor as sink
        this.sinkNode = compressor;
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private sinkNode: AudioNode | null = null;

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private canPlay(key: SoundKey): AudioContext | null {
    if (this.muted) return null;
    const now = getNowMs();
    const prev = this.lastPlayedAt[key] ?? -Infinity;
    if (now - prev < THROTTLE_MS[key]) return null;

    const ctx = this.ensureContext();
    if (!ctx || !this.sinkNode) return null;

    this.lastPlayedAt[key] = now;
    return ctx;
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    gainPeak: number,
    delaySec = 0,
    filterHz?: number,
  ): void {
    if (!this.sinkNode) return;
    const t0 = ctx.currentTime + delaySec;
    const t1 = t0 + durationSec;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.015, durationSec * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    if (filterHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, t0);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.sinkNode);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }

  private playNoise(
    ctx: AudioContext,
    filterType: BiquadFilterType,
    startHz: number,
    endHz: number,
    durationSec: number,
    gainPeak: number,
    q = 1.2,
    delaySec = 0,
  ): void {
    if (!this.sinkNode || !this.noiseBuffer) return;
    const t0 = ctx.currentTime + delaySec;
    const t1 = t0 + durationSec;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, t0);
    filter.frequency.setValueAtTime(Math.max(40, startHz), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), t1);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.012, durationSec * 0.15));
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sinkNode);

    src.start(t0);
    src.stop(t1 + 0.02);
  }

  public playClick(): void {
    const ctx = this.canPlay('click');
    if (!ctx) return;
    this.playTone(ctx, 'triangle', 740, 1020, 0.045, 0.12);
  }

  public playDeploy(): void {
    const ctx = this.canPlay('deploy');
    if (!ctx) return;
    this.playNoise(ctx, 'bandpass', 500, 2200, 0.12, 0.14, 1.8);
    this.playTone(ctx, 'triangle', 240, 520, 0.11, 0.16);
    this.playTone(ctx, 'sine', 520, 780, 0.09, 0.1, 0.05);
  }

  public playLaser(): void {
    const ctx = this.canPlay('laser');
    if (!ctx) return;
    this.playTone(ctx, 'sawtooth', 1240, 290, 0.08, 0.09, 0, 3200);
  }

  public playPlasma(): void {
    const ctx = this.canPlay('plasma');
    if (!ctx) return;
    this.playTone(ctx, 'square', 520, 135, 0.11, 0.09, 0, 1800);
    this.playTone(ctx, 'sine', 300, 110, 0.1, 0.08);
  }

  public playMissile(): void {
    const ctx = this.canPlay('missile');
    if (!ctx) return;
    this.playNoise(ctx, 'bandpass', 1800, 600, 0.16, 0.15, 1.5);
    this.playTone(ctx, 'triangle', 220, 95, 0.12, 0.12);
  }

  public playExplosion(heavy = false): void {
    const ctx = this.canPlay(heavy ? 'heavyExplosion' : 'explosion');
    if (!ctx) return;
    if (heavy) {
      this.playNoise(ctx, 'lowpass', 1400, 120, 0.42, 0.34, 0.9);
      this.playTone(ctx, 'sine', 120, 26, 0.36, 0.32);
      this.playTone(ctx, 'sawtooth', 85, 28, 0.28, 0.14, 0, 400);
    } else {
      this.playNoise(ctx, 'lowpass', 1600, 190, 0.2, 0.22, 0.8);
      this.playTone(ctx, 'sine', 150, 38, 0.16, 0.18);
    }
  }

  public playHit(): void {
    const ctx = this.canPlay('hit');
    if (!ctx) return;
    this.playNoise(ctx, 'bandpass', 2400, 800, 0.05, 0.09, 2.0);
    this.playTone(ctx, 'triangle', 320, 130, 0.045, 0.07);
  }

  public playShield(): void {
    const ctx = this.canPlay('shield');
    if (!ctx) return;
    this.playTone(ctx, 'sine', 520, 820, 0.14, 0.11);
    this.playTone(ctx, 'triangle', 780, 1180, 0.14, 0.07, 0.02);
  }

  public playOrbitalBeam(): void {
    const ctx = this.canPlay('orbitalBeam');
    if (!ctx) return;
    this.playTone(ctx, 'sine', 360, 1400, 0.14, 0.18);
    this.playTone(ctx, 'sawtooth', 160, 58, 0.56, 0.24, 0.1, 1400);
    this.playNoise(ctx, 'bandpass', 2400, 320, 0.55, 0.26, 1.4, 0.1);
  }

  public playEmp(): void {
    const ctx = this.canPlay('emp');
    if (!ctx) return;
    this.playTone(ctx, 'sine', 240, 34, 0.42, 0.28);
    this.playTone(ctx, 'square', 1480, 180, 0.32, 0.12, 0, 2400);
    this.playNoise(ctx, 'highpass', 1800, 650, 0.28, 0.18, 1.1);
  }

  public playOverdrive(): void {
    const ctx = this.canPlay('overdrive');
    if (!ctx) return;
    this.playTone(ctx, 'sawtooth', 330, 660, 0.14, 0.12, 0, 2200);
    this.playTone(ctx, 'sawtooth', 440, 880, 0.16, 0.12, 0.07, 2600);
    this.playTone(ctx, 'triangle', 660, 1320, 0.2, 0.14, 0.14);
  }

  public playUpgrade(): void {
    const ctx = this.canPlay('upgrade');
    if (!ctx) return;
    this.playTone(ctx, 'triangle', 523.25, 587.33, 0.075, 0.15, 0);
    this.playTone(ctx, 'triangle', 783.99, 880, 0.11, 0.16, 0.065);
  }

  public playEvolve(): void {
    const ctx = this.canPlay('evolve');
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, 'triangle', freq, freq * 1.02, 0.18, 0.15, idx * 0.065);
      this.playTone(ctx, 'sine', freq * 2, freq * 2, 0.15, 0.06, idx * 0.065);
    });
  }

  public playVictory(): void {
    const ctx = this.canPlay('victory');
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.31];
    const durations = [0.12, 0.12, 0.14, 0.36];
    notes.forEach((freq, i) => {
      this.playTone(ctx, 'triangle', freq, freq, durations[i], 0.18, delays[i]);
      this.playTone(ctx, 'sine', freq * 1.5, freq * 1.5, durations[i], 0.07, delays[i]);
    });
  }

  public playDefeat(): void {
    const ctx = this.canPlay('defeat');
    if (!ctx) return;
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      this.playTone(ctx, 'sawtooth', freq, freq * 0.96, 0.22, 0.11, i * 0.14, 1100);
    });
  }
}

export const sfx = new ProceduralAudio();
