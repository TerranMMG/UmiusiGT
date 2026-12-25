import type { SfxId } from './synth.ts';

export const SFX_COOLDOWN_MS: Readonly<Record<SfxId, number>> = {
  shoot: 46,
  hit: 48,
  graze: 48,
  pickup: 55,
  arch: 80,
  powerup: 85,
  explode: 65,
  bonk: 55,
  wipe: 90,
  tally: 45,
  coin: 65,
  ui: 35,
  dash: 60,
  hurt: 80,
  ipo: 120,
  warning: 120,
  clear: 120,
  extend: 120,
  stamp: 60,
  medal: 48,
  tag_ipo: 120,
  join_2p: 80,
  lane_warn: 90,
  heron_parry: 55,
  venom_mark: 55,
};

export const MEDAL_MIN_STEP_SEC = 0.048;
export const MEDAL_MAX_QUEUE_SEC = 0.145;
export const MAX_NONCRITICAL_VOICES = 10;

const NONCRITICAL_SFX: ReadonlySet<SfxId> = new Set<SfxId>([
  'shoot',
  'hit',
  'graze',
  'pickup',
  'tally',
  'ui',
  'bonk',
  'explode',
  'heron_parry',
  'venom_mark',
]);

const SFX_VOICE_DURATION_SEC: Readonly<Record<SfxId, number>> = {
  shoot: 0.06,
  hit: 0.055,
  graze: 0.06,
  pickup: 0.14,
  arch: 0.32,
  powerup: 0.34,
  explode: 0.36,
  bonk: 0.14,
  wipe: 0.36,
  tally: 0.04,
  coin: 0.45,
  ui: 0.08,
  dash: 0.24,
  hurt: 0.25,
  ipo: 0.9,
  warning: 0.58,
  clear: 0.72,
  extend: 0.68,
  stamp: 0.16,
  medal: 0.22,
  tag_ipo: 1.05,
  join_2p: 0.5,
  lane_warn: 0.32,
  heron_parry: 0.15,
  venom_mark: 0.16,
};

/**
 * Attenuates individual SFX gain smoothly as active overlapping voices rise
 * so dense bursts stay punchy without summing past full scale.
 */
export function computePolyphonyGainScale(activeVoices: number): number {
  const excess = Math.max(0, activeVoices - 2);
  return Math.max(0.42, Math.min(1, 1 / Math.sqrt(1 + excess * 0.45)));
}

/**
 * Generates an odd-symmetric soft-clipping WaveShaper lookup curve:
 * linear identity for |x| <= linearKnee, smooth tanh saturation bounded inside (-ceiling, +ceiling).
 */
export function buildSoftClipCurve(
  samples = 1024,
  linearKnee = 0.72,
  ceiling = 0.95,
): Float32Array {
  const len = Math.max(3, Math.floor(samples));
  const curve = new Float32Array(len);
  const knee = Math.max(0.05, Math.min(0.95, linearKnee));
  const ceil = Math.max(knee + 0.01, Math.min(0.99, ceiling));
  const headroom = ceil - knee;

  for (let i = 0; i < len; i++) {
    const x = (i / (len - 1)) * 2 - 1;
    const ax = Math.abs(x);
    if (ax <= knee) {
      curve[i] = x;
    } else {
      const shaped = knee + headroom * Math.tanh((ax - knee) / headroom);
      curve[i] = x < 0 ? -shaped : shaped;
    }
  }
  return curve;
}

export interface MedalScheduleResult {
  allowed: boolean;
  startTime: number;
  gainScale: number;
}

export interface SfxGateResult {
  allowed: boolean;
  gainScale: number;
}

/**
 * Tracks per-SFX cooldowns, active polyphony, and rapid medal staggering
 * to eliminate phase-aligned clipping during pickup vacuums and dense combat.
 */
export class SfxRateLimiter {
  private lastTriggerSec = new Map<SfxId, number>();
  private nextMedalTimeSec = 0;
  private activeVoiceEnds: number[] = [];

  private pruneVoices(nowSec: number): void {
    let write = 0;
    for (let i = 0; i < this.activeVoiceEnds.length; i++) {
      const end = this.activeVoiceEnds[i];
      if (end > nowSec) {
        this.activeVoiceEnds[write++] = end;
      }
    }
    this.activeVoiceEnds.length = write;
  }

  public scheduleMedal(nowSec: number): MedalScheduleResult {
    this.pruneVoices(nowSec);

    // Handle audio clock resets cleanly
    if (this.nextMedalTimeSec > nowSec + 1.0) {
      this.nextMedalTimeSec = nowSec;
    }

    const startTime = Math.max(nowSec, this.nextMedalTimeSec);
    const waitAhead = startTime - nowSec;
    if (waitAhead > MEDAL_MAX_QUEUE_SEC) {
      return { allowed: false, startTime: nowSec, gainScale: 0 };
    }

    this.nextMedalTimeSec = startTime + MEDAL_MIN_STEP_SEC;
    const queuedSteps = Math.max(0, Math.round(waitAhead / MEDAL_MIN_STEP_SEC));
    const baseScale = computePolyphonyGainScale(this.activeVoiceEnds.length);
    const gainScale = Math.max(0.42, baseScale * Math.pow(0.92, queuedSteps));
    this.activeVoiceEnds.push(startTime + SFX_VOICE_DURATION_SEC.medal);
    this.lastTriggerSec.set('medal', nowSec);

    return { allowed: true, startTime, gainScale };
  }

  public tryTriggerSfx(sfx: SfxId, nowSec: number): SfxGateResult {
    this.pruneVoices(nowSec);

    const last = this.lastTriggerSec.get(sfx);
    const cooldownSec = SFX_COOLDOWN_MS[sfx] / 1000;
    if (last !== undefined && nowSec >= last && nowSec - last < cooldownSec) {
      return { allowed: false, gainScale: 0 };
    }

    if (NONCRITICAL_SFX.has(sfx) && this.activeVoiceEnds.length >= MAX_NONCRITICAL_VOICES) {
      return { allowed: false, gainScale: 0 };
    }

    const gainScale = computePolyphonyGainScale(this.activeVoiceEnds.length);
    this.activeVoiceEnds.push(nowSec + SFX_VOICE_DURATION_SEC[sfx]);
    this.lastTriggerSec.set(sfx, nowSec);
    return { allowed: true, gainScale };
  }

  public reset(): void {
    this.lastTriggerSec.clear();
    this.nextMedalTimeSec = 0;
    this.activeVoiceEnds.length = 0;
  }
}
