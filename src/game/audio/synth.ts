/**
 * Pure Web Audio API 80s Synth-Pop / Chiptune Audio Engine for UMIUSI GT.
 * Zero external audio assets — all BGM loops and arcade SFX are synthesized
 * in real time with soft dynamics compression to prevent clipping.
 */

export type BgmTrack = 'title' | 'stage1' | 'stage2' | 'stage3' | 'boss' | 'caravan' | 'victory' | 'none';

export const BGM_CATALOG_ORDER: readonly Exclude<BgmTrack, 'none'>[] = [
  'title',
  'stage1',
  'stage2',
  'stage3',
  'boss',
  'caravan',
  'victory',
];

export const SFX_CATALOG: readonly SfxId[] = [
  'shoot',
  'hit',
  'explode',
  'graze',
  'pickup',
  'arch',
  'powerup',
  'dash',
  'ipo',
  'bonk',
  'hurt',
  'clear',
  'ui',
  'coin',
  'warning',
  'medal',
  'extend',
  'tally',
  'stamp',
  'wipe',
];

export type SfxId =
  | 'shoot'
  | 'hit'
  | 'explode'
  | 'graze'
  | 'pickup'
  | 'arch'
  | 'powerup'
  | 'dash'
  | 'ipo'
  | 'bonk'
  | 'hurt'
  | 'clear'
  | 'ui'
  | 'coin'
  | 'warning'
  | 'medal'
  | 'extend'
  | 'tally'
  | 'stamp'
  | 'wipe';

type DrumHit = 'K' | 'S' | 'H' | 'O' | null;

interface TrackPattern {
  readonly bpm: number;
  readonly steps: number;
  readonly bassWave: OscillatorType;
  readonly leadWave: OscillatorType;
  readonly arpWave: OscillatorType;
  /** MIDI note numbers (or null for rest) per 16th-note step. */
  readonly bass: ReadonlyArray<number | null>;
  readonly arp: ReadonlyArray<number | null>;
  readonly lead: ReadonlyArray<number | null>;
  readonly drums: ReadonlyArray<DrumHit>;
}

const TRACK_PATTERNS: Record<Exclude<BgmTrack, 'none'>, TrackPattern> = {
  // Breezy upbeat City-Pop major-7th groove (~118 BPM, Fmaj7 -> G6 -> Em7 -> Am7)
  title: {
    bpm: 118,
    steps: 32,
    bassWave: 'triangle',
    leadWave: 'square',
    arpWave: 'triangle',
    bass: [
      41, null, 41, 53, null, 41, 53, null,
      43, null, 43, 55, null, 43, 55, null,
      40, null, 40, 52, null, 40, 52, null,
      45, null, 45, 57, null, 45, 43, null,
    ],
    arp: [
      65, 69, 72, 76, 65, 69, 72, 76,
      67, 71, 74, 76, 67, 71, 74, 76,
      64, 67, 71, 74, 64, 67, 71, 74,
      69, 72, 76, 79, 76, 72, 69, 67,
    ],
    lead: [
      76, null, 74, null, 72, null, 69, null,
      74, null, 76, 79, null, null, 76, null,
      71, null, 72, null, 74, null, 76, null,
      72, null, null, 69, null, 72, 74, null,
    ],
    drums: [
      'K', 'H', 'H', 'H', 'S', 'H', 'K', 'O',
      'K', 'H', 'K', 'H', 'S', 'H', 'H', 'O',
      'K', 'H', 'H', 'H', 'S', 'H', 'K', 'H',
      'K', 'H', 'K', 'H', 'S', 'H', 'S', 'O',
    ],
  },

  // Bright heroic cruising synth-pop (~132 BPM, C -> G -> Am -> F)
  stage1: {
    bpm: 132,
    steps: 32,
    bassWave: 'sawtooth',
    leadWave: 'square',
    arpWave: 'triangle',
    bass: [
      36, 48, 36, 48, 36, 48, 36, 48,
      43, 55, 43, 55, 43, 55, 43, 55,
      45, 57, 45, 57, 45, 57, 45, 57,
      41, 53, 41, 53, 43, 55, 43, 55,
    ],
    arp: [
      60, 64, 67, 72, 60, 64, 67, 72,
      67, 71, 74, 79, 67, 71, 74, 79,
      69, 72, 76, 81, 69, 72, 76, 81,
      65, 69, 72, 77, 67, 71, 74, 79,
    ],
    lead: [
      72, null, 76, null, 79, null, 76, 74,
      74, null, 71, null, 74, null, null, null,
      76, null, 79, null, 81, null, 79, 76,
      77, null, 76, 74, 72, null, 74, null,
    ],
    drums: [
      'K', 'H', 'K', 'H', 'S', 'H', 'H', 'O',
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'H',
      'K', 'H', 'K', 'H', 'S', 'H', 'H', 'O',
      'K', 'H', 'K', 'S', 'S', 'H', 'S', 'O',
    ],
  },

  // Funky neon highway bassline (~140 BPM, Dm7 -> G7 -> Bbmaj7 -> A7)
  stage2: {
    bpm: 140,
    steps: 32,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    arpWave: 'square',
    bass: [
      38, null, 50, 38, null, 41, 43, null,
      43, null, 55, 43, null, 47, 50, null,
      46, null, 58, 46, null, 48, 50, null,
      45, null, 57, 45, 43, null, 45, 48,
    ],
    arp: [
      62, 65, 69, 72, 62, 65, 69, 72,
      67, 71, 74, 77, 67, 71, 74, 77,
      70, 74, 77, 81, 70, 74, 77, 81,
      69, 73, 76, 79, 76, 73, 69, 64,
    ],
    lead: [
      74, null, 77, 74, null, 72, 74, null,
      79, null, 77, 74, null, null, 72, null,
      70, null, 74, 77, null, 79, 81, null,
      76, null, 73, null, 76, null, 79, null,
    ],
    drums: [
      'K', 'H', 'H', 'K', 'S', 'H', 'K', 'O',
      'K', 'H', 'K', 'H', 'S', 'H', 'H', 'K',
      'K', 'H', 'H', 'K', 'S', 'H', 'K', 'O',
      'K', 'S', 'K', 'H', 'S', 'K', 'S', 'O',
    ],
  },

  // Tense driving minor synthwave (~148 BPM, Em -> C -> D -> Bm)
  stage3: {
    bpm: 148,
    steps: 32,
    bassWave: 'sawtooth',
    leadWave: 'square',
    arpWave: 'sawtooth',
    bass: [
      40, 40, 52, 40, 40, 52, 40, 52,
      36, 36, 48, 36, 36, 48, 36, 48,
      38, 38, 50, 38, 38, 50, 38, 50,
      35, 35, 47, 35, 38, 38, 39, 39,
    ],
    arp: [
      64, 67, 71, 76, 71, 67, 64, 71,
      60, 64, 67, 72, 67, 64, 60, 67,
      62, 66, 69, 74, 69, 66, 62, 69,
      59, 62, 66, 71, 66, 62, 63, 66,
    ],
    lead: [
      76, null, null, 74, 76, null, 79, null,
      72, null, 74, 76, null, null, 74, null,
      74, null, null, 72, 74, null, 78, null,
      71, null, 74, 78, 79, null, 83, null,
    ],
    drums: [
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'H',
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'O',
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'H',
      'K', 'S', 'K', 'S', 'S', 'S', 'K', 'O',
    ],
  },

  // Urgent high-energy arcade boss riff (~156 BPM, C#m -> A -> B -> G#7)
  boss: {
    bpm: 156,
    steps: 32,
    bassWave: 'sawtooth',
    leadWave: 'square',
    arpWave: 'square',
    bass: [
      37, 49, 37, 49, 37, 49, 40, 49,
      33, 45, 33, 45, 33, 45, 37, 45,
      35, 47, 35, 47, 35, 47, 39, 47,
      32, 44, 32, 44, 36, 44, 39, 44,
    ],
    arp: [
      61, 64, 68, 73, 68, 64, 61, 68,
      57, 61, 64, 69, 64, 61, 57, 64,
      59, 63, 66, 71, 66, 63, 59, 66,
      56, 60, 63, 68, 72, 68, 63, 60,
    ],
    lead: [
      73, 76, 73, null, 80, null, 79, 76,
      73, null, 69, null, 73, 76, 73, null,
      71, 75, 71, null, 78, null, 76, 75,
      72, null, 75, null, 80, 79, 75, null,
    ],
    drums: [
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'H',
      'K', 'K', 'S', 'H', 'S', 'H', 'K', 'O',
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'H',
      'K', 'S', 'K', 'S', 'S', 'S', 'S', 'O',
    ],
  },

  // High-energy 152 BPM Caravan / Boss Rush synth-funk anthem (Fm -> Db -> Eb -> C7)
  caravan: {
    bpm: 152,
    steps: 32,
    bassWave: 'sawtooth',
    leadWave: 'square',
    arpWave: 'triangle',
    bass: [
      41, 53, 41, 53, 41, 53, 44, 53,
      37, 49, 37, 49, 37, 49, 41, 49,
      39, 51, 39, 51, 39, 51, 43, 51,
      36, 48, 36, 48, 40, 48, 43, 48,
    ],
    arp: [
      65, 68, 72, 77, 72, 68, 65, 72,
      61, 65, 68, 73, 68, 65, 61, 68,
      63, 67, 70, 75, 70, 67, 63, 70,
      60, 64, 67, 70, 72, 70, 67, 64,
    ],
    lead: [
      77, null, 80, null, 84, 82, 80, null,
      73, null, 77, null, 80, null, 77, 73,
      75, null, 79, null, 82, 80, 79, null,
      76, null, 79, null, 84, null, 82, 79,
    ],
    drums: [
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'O',
      'K', 'K', 'S', 'H', 'S', 'H', 'K', 'O',
      'K', 'H', 'K', 'H', 'S', 'H', 'K', 'H',
      'K', 'S', 'K', 'S', 'S', 'S', 'K', 'O',
    ],
  },

  // Celebratory sparkling fanfare loop (~124 BPM, G -> D/F# -> Em -> C -> D)
  victory: {
    bpm: 124,
    steps: 32,
    bassWave: 'triangle',
    leadWave: 'square',
    arpWave: 'triangle',
    bass: [
      43, null, 55, null, 43, null, 55, null,
      42, null, 54, null, 42, null, 54, null,
      40, null, 52, null, 36, null, 48, null,
      38, null, 50, null, 38, 40, 42, 50,
    ],
    arp: [
      67, 71, 74, 79, 74, 71, 67, 79,
      66, 69, 74, 78, 74, 69, 66, 78,
      64, 67, 71, 76, 60, 64, 67, 72,
      62, 66, 69, 74, 66, 69, 74, 78,
    ],
    lead: [
      79, null, 83, null, 86, null, 83, null,
      81, null, 78, null, 74, null, null, null,
      76, null, 79, null, 84, null, 83, null,
      81, null, 78, 81, 86, null, null, null,
    ],
    drums: [
      'K', 'H', 'H', 'H', 'S', 'H', 'H', 'O',
      'K', 'H', 'K', 'H', 'S', 'H', 'H', 'O',
      'K', 'H', 'H', 'H', 'S', 'H', 'K', 'H',
      'K', 'H', 'S', 'H', 'S', 'S', 'K', 'O',
    ],
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(1, val));
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Pure Web Audio API 80s Synth-Pop & Retro Arcade Audio Engine.
 */
export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.7;

  private currentTrack: BgmTrack = 'none';
  private schedulerId: number | null = null;
  private stepIndex = 0;
  private nextStepTime = 0;

  private lastShootMs = 0;
  private lastHitMs = 0;
  private lastTallyMs = 0;

  /**
   * Lazily constructs and resumes the Web Audio context inside try/catch
   * so browsers without Web Audio or with autoplay locks never throw.
   */
  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = getAudioContextConstructor();
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        const bgmGain = ctx.createGain();
        const sfxGain = ctx.createGain();
        const masterGain = ctx.createGain();
        const compressor = ctx.createDynamicsCompressor();

        // Soft arcade limiter to keep layered synth + SFX punchy and clip-free
        compressor.threshold.setValueAtTime(-10, ctx.currentTime);
        compressor.knee.setValueAtTime(18, ctx.currentTime);
        compressor.ratio.setValueAtTime(6, ctx.currentTime);
        compressor.attack.setValueAtTime(0.003, ctx.currentTime);
        compressor.release.setValueAtTime(0.15, ctx.currentTime);

        bgmGain.gain.setValueAtTime(0.36, ctx.currentTime);
        sfxGain.gain.setValueAtTime(0.85, ctx.currentTime);
        masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, ctx.currentTime);

        bgmGain.connect(masterGain);
        sfxGain.connect(masterGain);
        masterGain.connect(compressor);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;
        compressor.connect(analyser);
        analyser.connect(ctx.destination);

        this.ctx = ctx;
        this.bgmGain = bgmGain;
        this.sfxGain = sfxGain;
        this.masterGain = masterGain;
        this.analyser = analyser;
        this.noiseBuffer = this.createNoiseBuffer(ctx, 1.5);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Ignore autoplay suspension rejections until next user gesture
        });
      }

      // If a track was requested before audio unlock succeeded, start it now
      if (this.currentTrack !== 'none' && this.schedulerId === null) {
        this.startSequencer(this.currentTrack);
      }
    } catch {
      // Gracefully degrade to silent mode in unsupported environments
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    this.applyMasterGain();
  }

  public setVolume(vol: number): void {
    this.volume = clamp01(vol);
    this.applyMasterGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public getCurrentTrack(): BgmTrack {
    return this.currentTrack;
  }

  public getBgmCatalog(): ReadonlyArray<{ id: Exclude<BgmTrack, 'none'>; bpm: number }> {
    return BGM_CATALOG_ORDER.map((id) => ({ id, bpm: TRACK_PATTERNS[id].bpm }));
  }

  public getSfxCatalog(): ReadonlyArray<SfxId> {
    return SFX_CATALOG;
  }

  /**
   * Fills `target` with live time-domain audio waveform bytes (0..255, centered at 128).
   * Returns false when the audio engine is idle, suspended, or muted.
   */
  public getWaveformData(target: Uint8Array<ArrayBuffer>): boolean {
    if (
      !this.ctx ||
      !this.analyser ||
      this.ctx.state !== 'running' ||
      this.muted ||
      this.volume <= 0.001
    ) {
      return false;
    }
    try {
      this.analyser.getByteTimeDomainData(target);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Switches BGM cleanly without stacking overlapping timers.
   * Calling with the currently active track is a no-op.
   */
  public playBgm(track: BgmTrack): void {
    if (track === this.currentTrack) {
      if (track !== 'none' && this.ctx && this.schedulerId === null) {
        this.startSequencer(track);
      }
      return;
    }

    this.clearScheduler();
    this.currentTrack = track;

    if (track === 'none') {
      this.fadeBgmOut(0.05);
      return;
    }

    this.unlock();
    if (!this.ctx || !this.bgmGain) return;

    this.bgmGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.bgmGain.gain.setValueAtTime(0.36, this.ctx.currentTime);
    this.startSequencer(track);
  }

  /**
   * Plays a crisp rising arcade bell chime ascending a bright pentatonic scale
   * for medal chains (`step` clamped to `0..5`). Step 5 adds an octave shimmer.
   */
  public playMedal(step: number): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted || this.volume <= 0.001) return;
    if (this.ctx.state === 'suspended') return;

    const clamped = Number.isFinite(step) ? Math.max(0, Math.min(5, Math.floor(step))) : 0;
    const scale = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0] as const;
    const freq = scale[clamped] ?? 1046.5;
    const t = this.ctx.currentTime;

    this.playTone(freq, t, 0.22, 'triangle', 0.2, this.sfxGain);
    this.playTone(freq * 2, t, 0.14, 'sine', 0.11, this.sfxGain);
    this.playTone(freq * 3, t, 0.07, 'sine', 0.05, this.sfxGain);

    if (clamped === 5) {
      // Sparkling octave-up overtone shimmer at MAX chain
      this.playTone(freq * 2, t + 0.035, 0.28, 'sine', 0.13, this.sfxGain);
      this.playTone(freq * 3, t + 0.065, 0.22, 'triangle', 0.08, this.sfxGain);
      this.playTone(freq * 4, t + 0.09, 0.18, 'sine', 0.06, this.sfxGain);
    }
  }

  /**
   * Triggers a synthesized retro arcade sound effect.
   * Slightly rate-limits rapid `shoot`, `hit`, and `tally` calls to stay crisp.
   */
  public playSfx(sfx: SfxId): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (sfx === 'shoot') {
      if (nowMs - this.lastShootMs < 46) return;
      this.lastShootMs = nowMs;
    } else if (sfx === 'hit') {
      if (nowMs - this.lastHitMs < 42) return;
      this.lastHitMs = nowMs;
    } else if (sfx === 'tally') {
      if (nowMs - this.lastTallyMs < 45) return;
      this.lastTallyMs = nowMs;
    }

    if (sfx === 'medal') {
      this.playMedal(0);
      return;
    }

    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted || this.volume <= 0.001) return;
    if (this.ctx.state === 'suspended') return;

    const t = this.ctx.currentTime;
    switch (sfx) {
      case 'shoot':
        this.sfxShoot(t);
        break;
      case 'hit':
        this.sfxHit(t);
        break;
      case 'explode':
        this.sfxExplode(t);
        break;
      case 'graze':
        this.sfxGraze(t);
        break;
      case 'pickup':
        this.sfxPickup(t);
        break;
      case 'arch':
        this.sfxArch(t);
        break;
      case 'powerup':
        this.sfxPowerup(t);
        break;
      case 'dash':
        this.sfxDash(t);
        break;
      case 'ipo':
        this.sfxIpo(t);
        break;
      case 'bonk':
        this.sfxBonk(t);
        break;
      case 'hurt':
        this.sfxHurt(t);
        break;
      case 'clear':
        this.sfxClear(t);
        break;
      case 'ui':
        this.sfxUi(t);
        break;
      case 'coin':
        this.sfxCoin(t);
        break;
      case 'warning':
        this.sfxWarning(t);
        break;
      case 'extend':
        this.sfxExtend(t);
        break;
      case 'tally':
        this.sfxTally(t);
        break;
      case 'stamp':
        this.sfxStamp(t);
        break;
      case 'wipe':
        this.sfxWipe(t);
        break;
    }
  }

  /**
   * Stops the BGM sequencer and fades out active BGM gain cleanly.
   */
  public stop(): void {
    this.clearScheduler();
    this.currentTrack = 'none';
    this.fadeBgmOut(0.06);
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(target, now, 0.015);
    } catch {
      // Ignore if context is closed
    }
  }

  private fadeBgmOut(durationSec: number): void {
    if (!this.ctx || !this.bgmGain) return;
    try {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
      this.bgmGain.gain.linearRampToValueAtTime(0.0001, now + durationSec);
    } catch {
      // Ignore if context is closed
    }
  }

  private clearScheduler(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private startSequencer(track: Exclude<BgmTrack, 'none'>): void {
    if (!this.ctx || typeof window === 'undefined') return;
    this.clearScheduler();

    this.stepIndex = 0;
    this.nextStepTime = this.ctx.currentTime + 0.04;

    const tick = (): void => {
      if (!this.ctx || this.currentTrack !== track) return;
      if (this.ctx.state !== 'running') {
        this.nextStepTime = this.ctx.currentTime + 0.05;
        return;
      }

      const pattern = TRACK_PATTERNS[track];
      const stepDuration = 60 / pattern.bpm / 4; // 16th note
      const lookahead = 0.12;

      // Prevent runaway catch-up if tab was backgrounded
      if (this.nextStepTime < this.ctx.currentTime - 0.25) {
        this.nextStepTime = this.ctx.currentTime + 0.02;
      }

      while (this.nextStepTime < this.ctx.currentTime + lookahead) {
        this.scheduleStep(pattern, this.stepIndex, this.nextStepTime, stepDuration);
        this.nextStepTime += stepDuration;
        this.stepIndex = (this.stepIndex + 1) % pattern.steps;
      }
    };

    tick();
    this.schedulerId = window.setInterval(tick, 25);
  }

  private scheduleStep(
    pattern: TrackPattern,
    step: number,
    time: number,
    stepDur: number
  ): void {
    if (!this.ctx || !this.bgmGain) return;

    const bassNote = pattern.bass[step];
    if (bassNote !== null && bassNote !== undefined) {
      this.playTone(
        midiToHz(bassNote),
        time,
        stepDur * 0.9,
        pattern.bassWave,
        0.24,
        this.bgmGain,
        pattern.bassWave === 'sawtooth' ? 950 : undefined
      );
    }

    const arpNote = pattern.arp[step];
    if (arpNote !== null && arpNote !== undefined) {
      this.playTone(
        midiToHz(arpNote),
        time,
        stepDur * 0.72,
        pattern.arpWave,
        0.1,
        this.bgmGain,
        2400
      );
    }

    const leadNote = pattern.lead[step];
    if (leadNote !== null && leadNote !== undefined) {
      // Check sustained hold length when subsequent steps are null? Keep crisp arcade staccato/legato
      const nextIsRest = pattern.lead[(step + 1) % pattern.steps] === null;
      const dur = nextIsRest ? stepDur * 1.75 : stepDur * 0.95;
      this.playTone(
        midiToHz(leadNote),
        time,
        dur,
        pattern.leadWave,
        0.14,
        this.bgmGain,
        3200
      );
    }

    const drum = pattern.drums[step];
    if (drum) {
      this.scheduleDrum(drum, time);
    }
  }

  private playTone(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    dest: AudioNode,
    lowpassHz?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    const attack = 0.004;
    const releaseStart = Math.max(startTime + attack, startTime + duration - 0.02);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.setValueAtTime(peakGain * 0.85, releaseStart);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (lowpassHz) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  private scheduleDrum(hit: Exclude<DrumHit, null>, time: number): void {
    if (!this.ctx || !this.bgmGain) return;

    if (hit === 'K') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.078);
      gain.gain.setValueAtTime(0.4, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.105);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.115);
      return;
    }

    if (hit === 'S') {
      this.playNoiseBurst(time, 0.11, 1400, 'bandpass', 0.18, this.bgmGain);
      const body = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(190, time);
      body.frequency.exponentialRampToValueAtTime(105, time + 0.07);
      bodyGain.gain.setValueAtTime(0.14, time);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
      body.connect(bodyGain);
      bodyGain.connect(this.bgmGain);
      body.start(time);
      body.stop(time + 0.09);
      return;
    }

    if (hit === 'H') {
      this.playNoiseBurst(time, 0.035, 7200, 'highpass', 0.07, this.bgmGain);
      return;
    }

    // Open hat 'O'
    this.playNoiseBurst(time, 0.12, 6200, 'highpass', 0.085, this.bgmGain);
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    filterHz: number,
    filterType: BiquadFilterType,
    peakGain: number,
    dest: AudioNode,
    endFilterHz?: number
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterHz, startTime);
    if (endFilterHz !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFilterHz), startTime + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // --- Signature SFX ---

  /** Soft short laser-bubble pip (very gentle volume so rapid fire never fatigues). */
  private sfxShoot(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.018);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.055);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.075, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  /** Crisp light impact tick for enemy armor hits. */
  private sfxHit(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.045);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.055);
    this.playNoiseBurst(t, 0.028, 2800, 'bandpass', 0.06, this.sfxGain);
  }

  /** Retro crunchy filtered noise boom. */
  private sfxExplode(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playNoiseBurst(t, 0.36, 1600, 'lowpass', 0.32, this.sfxGain, 90);
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.28);
    subGain.gain.setValueAtTime(0.24, t);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.32);
  }

  /** Sparkling high crystalline tick for bullet graze. */
  private sfxGraze(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2200, t);
    osc.frequency.exponentialRampToValueAtTime(3300, t + 0.045);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  /** Cheerful double-blip arcade gem/coin pickup. */
  private sfxPickup(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playTone(987.77, t, 0.06, 'square', 0.12, this.sfxGain, 4000);
    this.playTone(1318.51, t + 0.055, 0.11, 'square', 0.13, this.sfxGain, 4400);
  }

  /** Happy ascending major-triad arcade chime for Golden Arch pass-through. */
  private sfxArch(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, idx) => {
      const onset = t + idx * 0.055;
      this.playTone(hz, onset, 0.16, 'triangle', 0.2, this.sfxGain!);
      this.playTone(hz * 2, onset, 0.11, 'sine', 0.08, this.sfxGain!);
    });
  }

  /** Sparkling rising arpeggio for weapon/fizz upgrades. */
  private sfxPowerup(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((hz, idx) => {
      const onset = t + idx * 0.048;
      this.playTone(hz, onset, 0.14, 'square', 0.13, this.sfxGain!, 4200);
    });
  }

  /** Crisp soda-can tab click + fizzy filtered white-noise whoosh. */
  private sfxDash(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Metallic pull-tab click
    this.playTone(1950, t, 0.025, 'triangle', 0.2, this.sfxGain);
    this.playTone(2850, t + 0.012, 0.03, 'square', 0.11, this.sfxGain, 5000);
    // Carbonated fizz whoosh
    this.playNoiseBurst(t + 0.015, 0.22, 4800, 'bandpass', 0.22, this.sfxGain, 1100);
  }

  /**
   * Iconic resonant metallic Golden Market Bell "DONG!"
   * (stacked inharmonic FM/triangle partials decaying over ~1.4s) + triumphant fizz roar!
   */
  private sfxIpo(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const fundamental = 440;
    const partials: ReadonlyArray<readonly [number, number, number]> = [
      [1.0, 0.3, 1.45],
      [2.0, 0.18, 1.2],
      [2.76, 0.14, 0.95],
      [4.07, 0.09, 0.7],
      [5.43, 0.06, 0.5],
    ];

    // FM strike modulator for authentic bronze bell clang transient
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(fundamental * 2.41, t);
    modGain.gain.setValueAtTime(420, t);
    modGain.gain.exponentialRampToValueAtTime(2, t + 0.28);
    mod.connect(modGain);
    mod.start(t);
    mod.stop(t + 0.3);

    partials.forEach(([ratio, amp, decay], index) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = index === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(fundamental * ratio, t);
      if (index === 0 || index === 2) {
        modGain.connect(osc.frequency);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    });

    // Triumphant carbonated fizz roar underneath
    this.playNoiseBurst(t + 0.02, 0.58, 5200, 'bandpass', 0.24, this.sfxGain, 900);
  }

  /** Comic punchy descending triangle thump + quick pop. */
  private sfxBonk(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(260, t);
    thump.frequency.exponentialRampToValueAtTime(68, t + 0.13);
    thumpGain.gain.setValueAtTime(0.3, t);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    thump.connect(thumpGain);
    thumpGain.connect(this.sfxGain);
    thump.start(t);
    thump.stop(t + 0.15);

    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(420, t + 0.035);
    pop.frequency.exponentialRampToValueAtTime(740, t + 0.085);
    popGain.gain.setValueAtTime(0.14, t + 0.035);
    popGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
    pop.connect(popGain);
    popGain.connect(this.sfxGain);
    pop.start(t + 0.035);
    pop.stop(t + 0.1);
  }

  /** Icy crunch noise burst + low pitch drop. */
  private sfxHurt(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playNoiseBurst(t, 0.2, 3400, 'highpass', 0.26, this.sfxGain, 600);
    const drop = this.ctx.createOscillator();
    const dropGain = this.ctx.createGain();
    drop.type = 'sawtooth';
    drop.frequency.setValueAtTime(240, t);
    drop.frequency.exponentialRampToValueAtTime(52, t + 0.22);
    dropGain.gain.setValueAtTime(0.24, t);
    dropGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    drop.connect(dropGain);
    dropGain.connect(this.sfxGain);
    drop.start(t);
    drop.stop(t + 0.25);
  }

  /** Bright triumphant 4-note chord fanfare for stage clear. */
  private sfxClear(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((hz, idx) => {
      const onset = t + idx * 0.11;
      const dur = idx === fanfare.length - 1 ? 0.55 : 0.16;
      this.playTone(hz, onset, dur, 'square', 0.15, this.sfxGain!, 4200);
      this.playTone(hz * 0.5, onset, dur, 'triangle', 0.14, this.sfxGain!);
    });
  }

  /** Clean tactile retro button chirp. */
  private sfxUi(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playTone(1046.5, t, 0.045, 'square', 0.1, this.sfxGain, 3600);
    this.playTone(1396.91, t + 0.032, 0.055, 'triangle', 0.1, this.sfxGain);
  }

  /** Unmistakable metallic coin-insert KA-CHINK! (B5 -> E6 sustained dual-harmonic ring). */
  private sfxCoin(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Crisp B5 strike
    this.playTone(987.77, t, 0.075, 'square', 0.15, this.sfxGain, 4800);
    this.playTone(1975.53, t, 0.045, 'sine', 0.09, this.sfxGain);

    // Bright E6 sustained dual-harmonic ring at t + 0.075 decaying ~0.45s
    const ringStart = t + 0.075;
    const ringDecay = 0.45;
    const partials: ReadonlyArray<readonly [number, OscillatorType, number]> = [
      [1318.51, 'square', 0.14],
      [2637.02, 'sine', 0.12],
    ];
    for (const [hz, wave, peak] of partials) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(hz, ringStart);
      gain.gain.setValueAtTime(0.0001, ringStart);
      gain.gain.linearRampToValueAtTime(peak, ringStart + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, ringStart + ringDecay);
      if (wave === 'square') {
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(4800, ringStart);
        osc.connect(lp);
        lp.connect(gain);
      } else {
        osc.connect(gain);
      }
      gain.connect(this.sfxGain);
      osc.start(ringStart);
      osc.stop(ringStart + ringDecay + 0.02);
    }
  }

  /** Authentic 90s Boss Klaxon siren (480Hz -> 880Hz -> 480Hz sawtooth+square through lowpass). */
  private sfxWarning(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const dur = 0.58;
    const mid = t + dur * 0.5;
    const end = t + dur;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(3.0, t);
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.linearRampToValueAtTime(2800, mid);
    filter.frequency.linearRampToValueAtTime(1400, end);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.025);
    gain.gain.setValueAtTime(0.2, end - 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    filter.connect(gain);
    gain.connect(this.sfxGain);

    const waves: ReadonlyArray<OscillatorType> = ['sawtooth', 'square'];
    for (const wave of waves) {
      const osc = this.ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.linearRampToValueAtTime(880, mid);
      osc.frequency.linearRampToValueAtTime(480, end);
      osc.connect(filter);
      osc.start(t);
      osc.stop(end + 0.02);
    }
  }

  /** Joyful 6-note rising 1UP / EXTEND fanfare (C5-E5-G5-C6-E6-G6). */
  private sfxExtend(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98] as const;
    notes.forEach((hz, idx) => {
      const onset = t + idx * 0.068;
      const dur = idx === notes.length - 1 ? 0.34 : 0.1;
      this.playTone(hz, onset, dur, 'square', 0.12, this.sfxGain!, 4400);
      this.playTone(hz, onset, dur, 'triangle', 0.15, this.sfxGain!);
    });
  }

  /** Ultra-short crisp digital counter blip for score tally ticks. */
  private sfxTally(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playTone(1567.98, t, 0.028, 'square', 0.09, this.sfxGain, 4400);
  }

  /** Heavy comic ink-stamp thud (low sine drop + short noise slap) + bright ping. */
  private sfxStamp(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(190, t);
    thud.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    thudGain.gain.setValueAtTime(0.34, t);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    thud.connect(thudGain);
    thudGain.connect(this.sfxGain);
    thud.start(t);
    thud.stop(t + 0.15);

    this.playNoiseBurst(t, 0.045, 1800, 'bandpass', 0.22, this.sfxGain, 400);
    this.playTone(1318.51, t + 0.02, 0.12, 'triangle', 0.16, this.sfxGain);
    this.playTone(2637.02, t + 0.02, 0.08, 'sine', 0.08, this.sfxGain);
  }

  /** Triumphant formation-clear chord chime (G5, B5, D6, G6 quick arpeggio). */
  private sfxWipe(t: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const notes = [783.99, 987.77, 1174.66, 1567.98] as const;
    notes.forEach((hz, idx) => {
      const onset = t + idx * 0.045;
      const dur = idx === notes.length - 1 ? 0.28 : 0.13;
      this.playTone(hz, onset, dur, 'triangle', 0.17, this.sfxGain!);
      this.playTone(hz * 2, onset, dur * 0.75, 'sine', 0.07, this.sfxGain!);
    });
  }
}
