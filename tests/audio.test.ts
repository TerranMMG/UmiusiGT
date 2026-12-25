import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MAX_NONCRITICAL_VOICES,
  MEDAL_MIN_STEP_SEC,
  SFX_COOLDOWN_MS,
  SfxRateLimiter,
  buildSoftClipCurve,
  computePolyphonyGainScale,
} from '../src/game/audio/mixerPolicy.ts';
import {
  ArcadeAudio,
  BGM_CATALOG_ORDER,
  SFX_CATALOG,
} from '../src/game/audio/synth.ts';

test('SfxRateLimiter.scheduleMedal staggers rapid fry vacuums into a capped 4-note cascade', () => {
  const limiter = new SfxRateLimiter();
  const scheduled: Array<{ startTime: number; gainScale: number }> = [];

  for (let i = 0; i < 30; i++) {
    const res = limiter.scheduleMedal(1.0);
    if (res.allowed) {
      scheduled.push({ startTime: res.startTime, gainScale: res.gainScale });
    }
  }

  assert.equal(scheduled.length, 4, '30 simultaneous fries should stagger into at most 4 chimes');
  for (let i = 1; i < scheduled.length; i++) {
    const delta = scheduled[i].startTime - scheduled[i - 1].startTime;
    assert.ok(
      delta >= MEDAL_MIN_STEP_SEC - 1e-6,
      `Expected stagger >= ${MEDAL_MIN_STEP_SEC}s, got ${delta}`,
    );
  }
  for (const s of scheduled) {
    assert.ok(s.gainScale >= 0.42 && s.gainScale <= 1.0);
  }
  assert.ok(scheduled[3].gainScale < scheduled[0].gainScale, 'Later stacked notes should attenuate smoothly');

  // After burst finishes, subsequent pickup plays immediately at full gain
  const later = limiter.scheduleMedal(1.4);
  assert.equal(later.allowed, true);
  assert.equal(later.startTime, 1.4);
  assert.equal(later.gainScale, 1.0);
});

test('SfxRateLimiter.tryTriggerSfx enforces cooldowns and preserves critical SFX under voice pressure', () => {
  const limiter = new SfxRateLimiter();
  const gated = ['explode', 'graze', 'arch', 'powerup', 'pickup', 'bonk', 'wipe'] as const;

  for (const sfx of gated) {
    limiter.reset();
    const first = limiter.tryTriggerSfx(sfx, 2.0);
    assert.equal(first.allowed, true, `${sfx} first call should pass`);

    const blocked = limiter.tryTriggerSfx(sfx, 2.02);
    assert.equal(blocked.allowed, false, `${sfx} immediate repeat should be throttled`);

    const recovered = limiter.tryTriggerSfx(sfx, 2.15);
    assert.equal(recovered.allowed, true, `${sfx} after cooldown should play again`);
  }

  // Saturate bus with MAX_NONCRITICAL_VOICES simultaneously active voices
  limiter.reset();
  const filler: ReadonlyArray<'ipo' | 'clear' | 'extend' | 'warning' | 'powerup' | 'arch' | 'wipe' | 'coin' | 'dash' | 'hurt'> = [
    'ipo',
    'clear',
    'extend',
    'warning',
    'powerup',
    'arch',
    'wipe',
    'coin',
    'dash',
    'hurt',
  ];
  for (let i = 0; i < MAX_NONCRITICAL_VOICES; i++) {
    assert.equal(limiter.tryTriggerSfx(filler[i], 5.0).allowed, true);
  }
  const tBusy = 5.01;
  assert.equal(limiter.tryTriggerSfx('graze', tBusy).allowed, false);
  assert.equal(limiter.tryTriggerSfx('hit', tBusy).allowed, false);
  assert.equal(limiter.tryTriggerSfx('shoot', tBusy).allowed, false);

  assert.equal(limiter.tryTriggerSfx('hurt', 5.1).allowed, true);
  assert.equal(limiter.tryTriggerSfx('clear', 5.15).allowed, true);
  assert.equal(limiter.tryTriggerSfx('extend', 5.15).allowed, true);

  assert.ok(computePolyphonyGainScale(0) === 1);
  assert.ok(computePolyphonyGainScale(12) < computePolyphonyGainScale(3));
  assert.ok(computePolyphonyGainScale(100) >= 0.42);
});

test('buildSoftClipCurve is odd-symmetric, monotonic, linear below knee, and strictly bounded', () => {
  const curve = buildSoftClipCurve(1025, 0.72, 0.95);
  assert.equal(curve.length, 1025);

  // Odd symmetry & monotonic non-decreasing
  for (let i = 0; i < curve.length; i++) {
    const mirror = curve.length - 1 - i;
    assert.ok(Math.abs(curve[i] + curve[mirror]) < 1e-5, `Symmetry failed at index ${i}`);
    if (i > 0) {
      assert.ok(curve[i] >= curve[i - 1], `Curve must be monotonically non-decreasing at ${i}`);
    }
    assert.ok(Math.abs(curve[i]) < 0.96, `Curve must remain bounded below 0.96, got ${curve[i]}`);
  }

  // Linear identity inside |x| <= 0.72
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    if (Math.abs(x) <= 0.72) {
      assert.ok(Math.abs(curve[i] - x) < 0.01, `Expected linear region at x=${x}, got y=${curve[i]}`);
    }
  }
});

test('BGM and SFX catalogs include v2.0 tracks and sound effects cleanly', () => {
  assert.equal(BGM_CATALOG_ORDER.length, 11);
  assert.equal(new Set(BGM_CATALOG_ORDER).size, 11);
  for (const id of ['stage4', 'return_cruise', 'tlb', 'true_victory'] as const) {
    assert.ok(BGM_CATALOG_ORDER.includes(id), `Expected ${id} in BGM_CATALOG_ORDER`);
  }

  const audio = new ArcadeAudio();
  const catalog = audio.getBgmCatalog();
  assert.equal(catalog.length, 11);
  const bpmById = new Map(catalog.map((entry) => [entry.id, entry.bpm]));
  assert.equal(bpmById.get('stage4'), 144);
  assert.equal(bpmById.get('return_cruise'), 150);
  assert.equal(bpmById.get('tlb'), 164);
  assert.equal(bpmById.get('true_victory'), 128);

  assert.equal(SFX_CATALOG.length, 25);
  assert.equal(new Set(SFX_CATALOG).size, 25);
  for (const id of SFX_CATALOG) {
    assert.equal(typeof SFX_COOLDOWN_MS[id], 'number', `Missing cooldown for ${id}`);
    assert.ok(SFX_COOLDOWN_MS[id] > 0, `Cooldown for ${id} should be positive`);
  }
});

test('v2.0 critical SFX bypass voice saturation while non-critical parry/venom SFX are gated with cooldowns', () => {
  const limiter = new SfxRateLimiter();

  // Cooldown gating for non-critical v2.0 SFX (55ms cooldown)
  for (const sfx of ['heron_parry', 'venom_mark'] as const) {
    limiter.reset();
    assert.equal(limiter.tryTriggerSfx(sfx, 1.0).allowed, true, `${sfx} initial trigger should pass`);
    assert.equal(limiter.tryTriggerSfx(sfx, 1.03).allowed, false, `${sfx} within 55ms cooldown should be blocked`);
    assert.equal(limiter.tryTriggerSfx(sfx, 1.06).allowed, true, `${sfx} after 55ms cooldown should recover`);
  }

  // Saturate bus with MAX_NONCRITICAL_VOICES active voices
  limiter.reset();
  const filler: ReadonlyArray<'ipo' | 'clear' | 'extend' | 'warning' | 'powerup' | 'arch' | 'wipe' | 'coin' | 'dash' | 'hurt'> = [
    'ipo',
    'clear',
    'extend',
    'warning',
    'powerup',
    'arch',
    'wipe',
    'coin',
    'dash',
    'hurt',
  ];
  for (let i = 0; i < MAX_NONCRITICAL_VOICES; i++) {
    assert.equal(limiter.tryTriggerSfx(filler[i], 10.0).allowed, true);
  }

  const tBusy = 10.01;
  // Non-critical v2.0 SFX should be suppressed under MAX_NONCRITICAL_VOICES pressure
  assert.equal(limiter.tryTriggerSfx('heron_parry', tBusy).allowed, false);
  assert.equal(limiter.tryTriggerSfx('venom_mark', tBusy).allowed, false);

  // Critical v2.0 SFX must still fire under MAX_NONCRITICAL_VOICES pressure
  assert.equal(limiter.tryTriggerSfx('tag_ipo', tBusy).allowed, true);
  assert.equal(limiter.tryTriggerSfx('join_2p', tBusy).allowed, true);
  assert.equal(limiter.tryTriggerSfx('lane_warn', tBusy).allowed, true);

  // Critical v2.0 SFX still respect their own cooldowns (120ms, 80ms, 90ms)
  assert.equal(limiter.tryTriggerSfx('tag_ipo', tBusy + 0.08).allowed, false);
  assert.equal(limiter.tryTriggerSfx('join_2p', tBusy + 0.05).allowed, false);
  assert.equal(limiter.tryTriggerSfx('lane_warn', tBusy + 0.06).allowed, false);

  assert.equal(limiter.tryTriggerSfx('tag_ipo', tBusy + 0.13).allowed, true);
  assert.equal(limiter.tryTriggerSfx('join_2p', tBusy + 0.09).allowed, true);
  assert.equal(limiter.tryTriggerSfx('lane_warn', tBusy + 0.10).allowed, true);
});
