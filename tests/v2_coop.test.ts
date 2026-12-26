import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_KEY_BINDINGS,
  IJKL_P2_KEY_BINDINGS,
  formatKeyCode,
  loadLeaderboard,
  qualifiesForBoard,
  saveScore,
  type LeaderboardEntry,
} from '../src/game/storage.ts';
import { findBindingConflicts } from '../src/game/input/inputManager.ts';
import {
  COOP_CAPSULE_DRIFT_SPEED,
  COOP_CAPSULE_STEER_SPEED,
  COOP_DASH_RESCUE_RADIUS,
  COOP_HP_SCALE,
  COOP_RESCUE_DECAY_RATE,
  COOP_RESCUE_FATIGUE_MAX_SEC,
  COOP_RESCUE_FATIGUE_STEP_SEC,
  COOP_RESCUE_HOLD_SEC,
  COOP_RESCUE_LOW_FIZZ_HOLD_SEC,
  COOP_RESCUE_RADIUS,
  COOP_RESCUE_TOW_FIZZ_COST,
  COOP_TETHER_RADIUS,
  canTriggerTagSuper,
  computeCoopHpMult,
  computeRescueHoldDuration,
  computeWeaponCatchUp,
  isFizzTetherActive,
  splitCoopCrew,
  stepCryoBubbleMovement,
  stepCryoBubbleRescue,
} from '../src/game/systems/coop.ts';

function withMockLocalStorage<T>(fn: (store: Map<string, string>) => T): T {
  const store = new Map<string, string>();
  const originalDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });

  try {
    return fn(store);
  } finally {
    if (originalDesc) {
      Object.defineProperty(globalThis, 'localStorage', originalDesc);
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
  }
}

// ---------------------------------------------------------------------------
// 1. splitCoopCrew
// ---------------------------------------------------------------------------

test('splitCoopCrew alternates indices [0,2] and [1,3] when both players are alive for 1..4 crew', () => {
  assert.deepEqual(splitCoopCrew([], true, true), [[], []]);
  assert.deepEqual(splitCoopCrew(['pigeon'], true, true), [['pigeon'], []]);
  assert.deepEqual(splitCoopCrew(['pigeon', 'jellyfish'], true, true), [
    ['pigeon'],
    ['jellyfish'],
  ]);
  assert.deepEqual(splitCoopCrew(['pigeon', 'jellyfish', 'pufferfish'], true, true), [
    ['pigeon', 'pufferfish'],
    ['jellyfish'],
  ]);
  assert.deepEqual(splitCoopCrew(['pigeon', 'jellyfish', 'pufferfish', 'mantis'], true, true), [
    ['pigeon', 'pufferfish'],
    ['jellyfish', 'mantis'],
  ]);
});

test('splitCoopCrew transfers all unlocked crew to the sole living player and returns empty arrays when both downed', () => {
  const crew = ['pigeon', 'jellyfish', 'pufferfish', 'mantis'] as const;

  // P1 alive, P2 downed
  assert.deepEqual(splitCoopCrew(crew, true, false), [
    ['pigeon', 'jellyfish', 'pufferfish', 'mantis'],
    [],
  ]);

  // P2 alive, P1 downed
  assert.deepEqual(splitCoopCrew(crew, false, true), [
    [],
    ['pigeon', 'jellyfish', 'pufferfish', 'mantis'],
  ]);

  // Both downed
  assert.deepEqual(splitCoopCrew(crew, false, false), [[], []]);
});

test('splitCoopCrew does not mutate the input array or share mutable references with it', () => {
  const crew = ['pigeon', 'heron', 'octopus', 'mantis'];
  const snapshot = [...crew];

  const [p1Both, p2Both] = splitCoopCrew(crew, true, true);
  p1Both.push('extra');
  p2Both.pop();
  assert.deepEqual(crew, snapshot);

  const [p1Solo] = splitCoopCrew(crew, true, false);
  p1Solo.push('extra');
  assert.deepEqual(crew, snapshot);

  const [, p2Solo] = splitCoopCrew(crew, false, true);
  p2Solo.shift();
  assert.deepEqual(crew, snapshot);

  splitCoopCrew(crew, false, false);
  assert.deepEqual(crew, snapshot);
});

// ---------------------------------------------------------------------------
// 2. isFizzTetherActive
// ---------------------------------------------------------------------------

test('isFizzTetherActive checks alive status and inclusive COOP_TETHER_RADIUS (150)', () => {
  assert.equal(COOP_TETHER_RADIUS, 150);

  // Within range
  assert.equal(
    isFizzTetherActive({ x: 100, y: 200, alive: true }, { x: 100, y: 200, alive: true }),
    true,
  );
  // Exact boundary (horizontal)
  assert.equal(
    isFizzTetherActive({ x: 0, y: 0, alive: true }, { x: 150, y: 0, alive: true }),
    true,
  );
  // Exact boundary (3-4-5 diagonal: 90^2 + 120^2 = 150^2)
  assert.equal(
    isFizzTetherActive({ x: 10, y: 20, alive: true }, { x: 100, y: 140, alive: true }),
    true,
  );

  // Strictly beyond boundary
  assert.equal(
    isFizzTetherActive({ x: 0, y: 0, alive: true }, { x: 150.1, y: 0, alive: true }),
    false,
  );
  assert.equal(
    isFizzTetherActive({ x: 0, y: 0, alive: true }, { x: 90, y: 120.2, alive: true }),
    false,
  );

  // Either or both players downed
  assert.equal(
    isFizzTetherActive({ x: 0, y: 0, alive: false }, { x: 10, y: 0, alive: true }),
    false,
  );
  assert.equal(
    isFizzTetherActive({ x: 0, y: 0, alive: true }, { x: 10, y: 0, alive: false }),
    false,
  );
  assert.equal(
    isFizzTetherActive({ x: 0, y: 0, alive: false }, { x: 0, y: 0, alive: false }),
    false,
  );
});

// ---------------------------------------------------------------------------
// 3. computeCoopHpMult
// ---------------------------------------------------------------------------

test('computeCoopHpMult scales HP to 1.45 only when both players are alive', () => {
  assert.equal(COOP_HP_SCALE, 1.45);
  assert.equal(computeCoopHpMult(2), 1.45);
  assert.equal(computeCoopHpMult(1), 1.0);
  assert.equal(computeCoopHpMult(0), 1.0);
});

// ---------------------------------------------------------------------------
// 4. computeWeaponCatchUp
// ---------------------------------------------------------------------------

test('computeWeaponCatchUp boosts the trailing weapon by 1 when gap is at least 2', () => {
  assert.deepEqual(computeWeaponCatchUp(4, 1), [4, 2]);
  assert.deepEqual(computeWeaponCatchUp(1, 4), [2, 4]);
  assert.deepEqual(computeWeaponCatchUp(3, 1), [3, 2]);
  assert.deepEqual(computeWeaponCatchUp(1, 3), [2, 3]);
  assert.deepEqual(computeWeaponCatchUp(3, 2), [3, 2]);
  assert.deepEqual(computeWeaponCatchUp(2, 3), [2, 3]);
  assert.deepEqual(computeWeaponCatchUp(2, 2), [2, 2]);
});

// ---------------------------------------------------------------------------
// 5. stepCryoBubbleMovement
// ---------------------------------------------------------------------------

test('stepCryoBubbleMovement normalizes diagonal steering and moves at COOP_CAPSULE_STEER_SPEED', () => {
  assert.equal(COOP_CAPSULE_STEER_SPEED, 96);
  const bounds = { minX: 0, maxX: 400, minY: 0, maxY: 600 };

  // Cardinal right for 0.5s -> +48 px
  const right = stepCryoBubbleMovement({ x: 100, y: 200 }, null, 1, 0, 0.5, bounds);
  assert.ok(Math.abs(right.x - 148) < 1e-9);
  assert.ok(Math.abs(right.y - 200) < 1e-9);

  // Diagonal (1, 1) for 1.0s -> total displacement equals COOP_CAPSULE_STEER_SPEED (96)
  const diag = stepCryoBubbleMovement({ x: 100, y: 200 }, null, 1, 1, 1.0, bounds);
  const expected = 96 / Math.SQRT2;
  assert.ok(Math.abs(diag.x - (100 + expected)) < 1e-9);
  assert.ok(Math.abs(diag.y - (200 + expected)) < 1e-9);
  assert.ok(Math.abs(Math.hypot(diag.x - 100, diag.y - 200) - COOP_CAPSULE_STEER_SPEED) < 1e-9);

  // Steering overrides idle drift toward rescuer
  const override = stepCryoBubbleMovement(
    { x: 100, y: 200 },
    { x: 300, y: 200, alive: true },
    -1,
    0,
    0.5,
    bounds,
  );
  assert.ok(Math.abs(override.x - 52) < 1e-9);
  assert.ok(Math.abs(override.y - 200) < 1e-9);
});

test('stepCryoBubbleMovement gently drifts toward alive rescuer and stops at distance 36', () => {
  assert.equal(COOP_CAPSULE_DRIFT_SPEED, 24);
  const bounds = { minX: 0, maxX: 400, minY: 0, maxY: 600 };

  // Far from alive rescuer: drifts at 24 px/s
  const moved = stepCryoBubbleMovement(
    { x: 100, y: 200 },
    { x: 200, y: 200, alive: true },
    0,
    0,
    1.0,
    bounds,
  );
  assert.ok(Math.abs(moved.x - 124) < 1e-9);
  assert.ok(Math.abs(moved.y - 200) < 1e-9);

  // Near distance 36: stops cleanly at exactly 36 px away without overshooting
  const snap = stepCryoBubbleMovement(
    { x: 150, y: 200 },
    { x: 200, y: 200, alive: true },
    0,
    0,
    2.0,
    bounds,
  );
  assert.ok(Math.abs(snap.x - 164) < 1e-9);
  assert.ok(Math.abs(snap.y - 200) < 1e-9);

  // Already at or inside distance 36: stays put
  const atStop = stepCryoBubbleMovement(
    { x: 164, y: 200 },
    { x: 200, y: 200, alive: true },
    0,
    0,
    1.0,
    bounds,
  );
  assert.deepEqual(atStop, { x: 164, y: 200 });

  const insideStop = stepCryoBubbleMovement(
    { x: 180, y: 200 },
    { x: 200, y: 200, alive: true },
    0,
    0,
    1.0,
    bounds,
  );
  assert.deepEqual(insideStop, { x: 180, y: 200 });
});

test('stepCryoBubbleMovement stays put when idle with null or downed rescuer and clamps strictly to bounds', () => {
  const bounds = { minX: 20, maxX: 380, minY: 40, maxY: 560 };

  assert.deepEqual(
    stepCryoBubbleMovement({ x: 150, y: 250 }, null, 0, 0, 1.0, bounds),
    { x: 150, y: 250 },
  );
  assert.deepEqual(
    stepCryoBubbleMovement({ x: 150, y: 250 }, { x: 300, y: 400, alive: false }, 0, 0, 1.0, bounds),
    { x: 150, y: 250 },
  );

  // Clamps upper-left and lower-right strictly within bounds
  assert.deepEqual(
    stepCryoBubbleMovement({ x: 25, y: 45 }, null, -1, -1, 5.0, bounds),
    { x: 20, y: 40 },
  );
  assert.deepEqual(
    stepCryoBubbleMovement({ x: 375, y: 555 }, null, 1, 1, 5.0, bounds),
    { x: 380, y: 560 },
  );
});

// ---------------------------------------------------------------------------
// 6. computeRescueHoldDuration
// ---------------------------------------------------------------------------

test('computeRescueHoldDuration scales by fizz threshold and caps fatigue accumulation', () => {
  assert.equal(COOP_RESCUE_HOLD_SEC, 0.9);
  assert.equal(COOP_RESCUE_LOW_FIZZ_HOLD_SEC, 1.5);
  assert.equal(COOP_RESCUE_TOW_FIZZ_COST, 20);
  assert.equal(COOP_RESCUE_FATIGUE_STEP_SEC, 0.35);
  assert.equal(COOP_RESCUE_FATIGUE_MAX_SEC, 1.4);

  // Base durations with zero prior rescues
  assert.ok(Math.abs(computeRescueHoldDuration(20) - 0.9) < 1e-9);
  assert.ok(Math.abs(computeRescueHoldDuration(100, 0) - 0.9) < 1e-9);
  assert.ok(Math.abs(computeRescueHoldDuration(19.99, 0) - 1.5) < 1e-9);
  assert.ok(Math.abs(computeRescueHoldDuration(0, 0) - 1.5) < 1e-9);

  // Fatigue adds 0.35 per prior rescue, capped at 1.4 (4 rescues)
  assert.ok(Math.abs(computeRescueHoldDuration(20, 1) - 1.25) < 1e-9);
  assert.ok(Math.abs(computeRescueHoldDuration(20, 2) - 1.6) < 1e-9);
  assert.ok(Math.abs(computeRescueHoldDuration(20, 4) - 2.3) < 1e-9);
  assert.ok(Math.abs(computeRescueHoldDuration(20, 10) - 2.3) < 1e-9);

  assert.ok(Math.abs(computeRescueHoldDuration(0, 1) - 1.85) < 1e-9);
  assert.ok(Math.abs(computeRescueHoldDuration(0, 4) - 2.9) < 1e-9);
  assert.ok(Math.abs(computeRescueHoldDuration(0, 9) - 2.9) < 1e-9);

  // Negative prior rescues clamp to 0
  assert.ok(Math.abs(computeRescueHoldDuration(20, -3) - 0.9) < 1e-9);
});

// ---------------------------------------------------------------------------
// 7. stepCryoBubbleRescue
// ---------------------------------------------------------------------------

test('stepCryoBubbleRescue Path 1: Dash Rescue triggers instantly within 72px and not beyond', () => {
  assert.equal(COOP_DASH_RESCUE_RADIUS, 72);
  assert.equal(COOP_RESCUE_RADIUS, 74);

  // Exact boundary (72px), quick bonus active, maxIce 4 -> revivedIce 2
  const quick = stepCryoBubbleRescue(
    { x: 172, y: 100, ice: 1, fizz: 0, alive: true, dashTimer: 0.15 },
    { x: 100, y: 100, alive: false, rescueProgress: 0.25, maxIce: 4, downTimer: 5.0 },
    0.016,
  );
  assert.deepEqual(quick, {
    rescued: true,
    mode: 'dash',
    progress: 0,
    charging: false,
    fizzCost: 0,
    revivedIce: 2,
    quickBonus: true,
  });

  // downTimer === 0 -> still dash-rescuable with quickBonus: false; maxIce 1 -> revivedIce 1
  const late = stepCryoBubbleRescue(
    { x: 100, y: 100, ice: 1, fizz: 50, alive: true, dashTimer: 0.05 },
    { x: 100, y: 100, alive: false, rescueProgress: 0, maxIce: 1, downTimer: 0 },
    0.016,
  );
  assert.deepEqual(late, {
    rescued: true,
    mode: 'dash',
    progress: 0,
    charging: false,
    fizzCost: 0,
    revivedIce: 1,
    quickBonus: false,
  });

  // dist = 73 (> 72 dash radius, <= 74 tow radius): does NOT dash rescue, starts tow charge
  const justOutsideDash = stepCryoBubbleRescue(
    { x: 173, y: 100, ice: 2, fizz: 20, alive: true, dashTimer: 0.2 },
    { x: 100, y: 100, alive: false, rescueProgress: 0, maxIce: 4, downTimer: 4.0 },
    0.1,
  );
  assert.equal(justOutsideDash.rescued, false);
  assert.equal(justOutsideDash.mode, null);
  assert.equal(justOutsideDash.charging, true);
  assert.equal(justOutsideDash.fizzCost, 0);
  assert.ok(Math.abs(justOutsideDash.progress - 0.1 / 0.9) < 1e-9);

  // dist = 75 (> 74): does NOT dash rescue and decays
  const farDash = stepCryoBubbleRescue(
    { x: 175, y: 100, ice: 2, fizz: 20, alive: true, dashTimer: 0.2 },
    { x: 100, y: 100, alive: false, rescueProgress: 0.5, maxIce: 4, downTimer: 4.0 },
    0.1,
  );
  assert.equal(farDash.rescued, false);
  assert.equal(farDash.mode, null);
  assert.equal(farDash.charging, false);
  assert.ok(Math.abs(farDash.progress - (0.5 - 0.1 * COOP_RESCUE_DECAY_RATE)) < 1e-9);
});

test('stepCryoBubbleRescue Path 2: Tow Rescue works at ice===1 and fizz===0 with fatigue scaling', () => {
  // With fizz >= 20 and ice === 1 (Zero-Soda safe): finishes in 0.9s, costs 20 fizz, revives 1 ice
  const rescuerFizz = { x: 100, y: 100, ice: 1, fizz: 20, alive: true, dashTimer: 0 };
  const downed = { x: 174, y: 100, alive: false, rescueProgress: 0, maxIce: 4, downTimer: 3.0 };

  const f1 = stepCryoBubbleRescue(rescuerFizz, downed, 0.3);
  assert.equal(f1.rescued, false);
  assert.equal(f1.mode, null);
  assert.equal(f1.charging, true);
  assert.ok(Math.abs(f1.progress - 1 / 3) < 1e-9);

  downed.rescueProgress = f1.progress;
  const f2 = stepCryoBubbleRescue(rescuerFizz, downed, 0.3);
  assert.equal(f2.rescued, false);
  assert.ok(Math.abs(f2.progress - 2 / 3) < 1e-9);

  downed.rescueProgress = f2.progress;
  const f3 = stepCryoBubbleRescue(rescuerFizz, downed, 0.3);
  assert.deepEqual(f3, {
    rescued: true,
    mode: 'tow',
    progress: 0,
    charging: true,
    fizzCost: 20,
    revivedIce: 1,
    quickBonus: true,
  });

  // With fizz === 0 and ice === 1 (no soft-lock!): finishes in 1.5s, costs 0 fizz, revives 1 ice
  const rescuerEmpty = { x: 100, y: 100, ice: 1, fizz: 0, alive: true, dashTimer: 0 };
  const downedEmpty = { x: 120, y: 100, alive: false, rescueProgress: 0, maxIce: 4, downTimer: 0 };

  const e1 = stepCryoBubbleRescue(rescuerEmpty, downedEmpty, 0.9);
  assert.equal(e1.rescued, false);
  assert.equal(e1.charging, true);
  assert.ok(Math.abs(e1.progress - 0.9 / 1.5) < 1e-9);

  downedEmpty.rescueProgress = e1.progress;
  const e2 = stepCryoBubbleRescue(rescuerEmpty, downedEmpty, 0.6);
  assert.deepEqual(e2, {
    rescued: true,
    mode: 'tow',
    progress: 0,
    charging: true,
    fizzCost: 0,
    revivedIce: 1,
    quickBonus: false,
  });

  // Fatigue: priorStageRescues = 2 with fizz >= 20 -> hold duration 0.9 + 0.7 = 1.6s
  const downedFatigue = { x: 110, y: 100, alive: false, rescueProgress: 0, maxIce: 4, downTimer: 2.0 };
  const ft1 = stepCryoBubbleRescue(rescuerFizz, downedFatigue, 1.0, 2);
  assert.equal(ft1.rescued, false);
  assert.ok(Math.abs(ft1.progress - 1.0 / 1.6) < 1e-9);

  downedFatigue.rescueProgress = ft1.progress;
  const ft2 = stepCryoBubbleRescue(rescuerFizz, downedFatigue, 0.6, 2);
  assert.equal(ft2.rescued, true);
  assert.equal(ft2.mode, 'tow');
  assert.equal(ft2.fizzCost, 20);
  assert.equal(ft2.revivedIce, 1);
  assert.equal(ft2.quickBonus, true);
});

test('stepCryoBubbleRescue decays progress at COOP_RESCUE_DECAY_RATE (0.45) when invalid or out of range', () => {
  assert.equal(COOP_RESCUE_DECAY_RATE, 0.45);
  const baseDowned = { x: 100, y: 100, alive: false, rescueProgress: 0.5, maxIce: 4, downTimer: 4.0 };
  const expectedDecay = 0.5 - 0.2 * COOP_RESCUE_DECAY_RATE;

  // rescuer.ice === 0 cannot rescue (even if dashing)
  const zeroIce = stepCryoBubbleRescue(
    { x: 100, y: 100, ice: 0, fizz: 100, alive: true, dashTimer: 0.2 },
    baseDowned,
    0.2,
  );
  assert.equal(zeroIce.rescued, false);
  assert.equal(zeroIce.mode, null);
  assert.equal(zeroIce.charging, false);
  assert.ok(Math.abs(zeroIce.progress - expectedDecay) < 1e-9);

  // Out of range (74.1 > 74)
  const tooFar = stepCryoBubbleRescue(
    { x: 174.1, y: 100, ice: 3, fizz: 50, alive: true, dashTimer: 0 },
    baseDowned,
    0.2,
  );
  assert.equal(tooFar.rescued, false);
  assert.equal(tooFar.charging, false);
  assert.ok(Math.abs(tooFar.progress - expectedDecay) < 1e-9);

  // Rescuer downed
  const rescuerDown = stepCryoBubbleRescue(
    { x: 100, y: 100, ice: 3, fizz: 50, alive: false, dashTimer: 0 },
    baseDowned,
    0.2,
  );
  assert.equal(rescuerDown.rescued, false);
  assert.ok(Math.abs(rescuerDown.progress - expectedDecay) < 1e-9);

  // Target already alive
  const targetAlive = stepCryoBubbleRescue(
    { x: 100, y: 100, ice: 3, fizz: 50, alive: true, dashTimer: 0 },
    { ...baseDowned, alive: true },
    0.2,
  );
  assert.equal(targetAlive.rescued, false);
  assert.ok(Math.abs(targetAlive.progress - expectedDecay) < 1e-9);

  // Clamps cleanly to 0 on large decay
  const clamped = stepCryoBubbleRescue(
    { x: 300, y: 300, ice: 0, fizz: 0, alive: true, dashTimer: 0 },
    { ...baseDowned, rescueProgress: 0.05 },
    1.0,
  );
  assert.equal(clamped.rescued, false);
  assert.equal(clamped.progress, 0);
});

// ---------------------------------------------------------------------------
// 8. canTriggerTagSuper
// ---------------------------------------------------------------------------

test('canTriggerTagSuper requires both alive and either both full fizz or one full during graceTimer', () => {
  // Both alive & both >= 100
  assert.equal(
    canTriggerTagSuper({ alive: true, fizz: 100 }, { alive: true, fizz: 100 }, 0),
    true,
  );
  assert.equal(
    canTriggerTagSuper({ alive: true, fizz: 120 }, { alive: true, fizz: 100 }, 0),
    true,
  );

  // One alive, one downed (even with both fizz >= 100 and graceTimer > 0)
  assert.equal(
    canTriggerTagSuper({ alive: true, fizz: 100 }, { alive: false, fizz: 100 }, 1.0),
    false,
  );
  assert.equal(
    canTriggerTagSuper({ alive: false, fizz: 100 }, { alive: true, fizz: 100 }, 1.0),
    false,
  );
  assert.equal(
    canTriggerTagSuper({ alive: false, fizz: 100 }, { alive: false, fizz: 100 }, 1.0),
    false,
  );

  // One at 100, other at 50: depends on graceTimer > 0
  assert.equal(
    canTriggerTagSuper({ alive: true, fizz: 100 }, { alive: true, fizz: 50 }, 0.5),
    true,
  );
  assert.equal(
    canTriggerTagSuper({ alive: true, fizz: 50 }, { alive: true, fizz: 100 }, 0.01),
    true,
  );
  assert.equal(
    canTriggerTagSuper({ alive: true, fizz: 100 }, { alive: true, fizz: 50 }, 0),
    false,
  );
  assert.equal(
    canTriggerTagSuper({ alive: true, fizz: 50 }, { alive: true, fizz: 100 }, 0),
    false,
  );

  // Neither at 100 even with graceTimer > 0
  assert.equal(
    canTriggerTagSuper({ alive: true, fizz: 99 }, { alive: true, fizz: 99 }, 1.0),
    false,
  );
});

// ---------------------------------------------------------------------------
// 9. storage.ts 'coop' and 'boss_rush_ex' leaderboards
// ---------------------------------------------------------------------------

test('storage.ts seeds, saves, sorts, and persists coop and boss_rush_ex independently from campaign and boss_rush', () => {
  withMockLocalStorage((store) => {
    // 1. Seed all four boards independently
    const campaignSeed = loadLeaderboard('campaign');
    const bossRushSeed = loadLeaderboard('boss_rush');
    const bossRushExSeed = loadLeaderboard('boss_rush_ex');
    const coopSeed = loadLeaderboard('coop');

    assert.equal(campaignSeed.length, 5);
    assert.equal(bossRushSeed.length, 3);
    assert.equal(bossRushExSeed.length, 3);
    assert.equal(coopSeed.length, 3);

    // Distinct seed signatures
    assert.equal(bossRushSeed[0].stageReached, 6);
    assert.equal(bossRushExSeed[0].stageReached, 8);
    assert.equal(coopSeed[0].score, 128400);
    assert.equal(campaignSeed[0].score, 68000);

    // Separate storage keys persisted
    const campaignKey = 'umiusi_gt_leaderboard_campaign_v1';
    const bossRushKey = 'umiusi_gt_leaderboard_boss_rush_v1';
    const bossRushExKey = 'umiusi_gt_leaderboard_boss_rush_ex_v1';
    const coopKey = 'umiusi_gt_leaderboard_coop_v1';

    assert.ok(store.has(campaignKey));
    assert.ok(store.has(bossRushKey));
    assert.ok(store.has(bossRushExKey));
    assert.ok(store.has(coopKey));

    // 2. Save to 'coop': sorts descending by score, caps at 8, persists to coop key only
    const coopTop: LeaderboardEntry = {
      initials: 'tag',
      score: 250000,
      arches: 44,
      rank: 'SSS',
      oneCC: true,
      stageReached: 4,
      date: '2026-12-26',
      difficulty: 'arcade',
    };
    const coopAfterTop = saveScore('coop', coopTop);
    assert.equal(coopAfterTop[0].initials, 'TAG');
    assert.equal(coopAfterTop[0].score, 250000);
    assert.equal(coopAfterTop[1].score, 128400);

    // Fill past 8 entries to verify descending score cap on 'coop'
    for (let i = 0; i < 6; i++) {
      saveScore('coop', {
        initials: `P${i}`,
        score: 10000 + i * 1000,
        arches: 5 + i,
        rank: 'B',
        oneCC: false,
        stageReached: 2,
        date: '2026-12-26',
      });
    }
    const coopFull = loadLeaderboard('coop');
    assert.equal(coopFull.length, 8);
    for (let i = 1; i < coopFull.length; i++) {
      assert.ok(coopFull[i - 1].score >= coopFull[i].score);
    }
    assert.equal(qualifiesForBoard('coop', coopFull[7].score), false);
    assert.equal(qualifiesForBoard('coop', coopFull[7].score + 1), true);

    // Verify JSON persisted under coopKey matches loaded board
    const persistedCoop = JSON.parse(store.get(coopKey)!) as LeaderboardEntry[];
    assert.deepEqual(persistedCoop, coopFull);

    // 3. Save to 'boss_rush_ex': sorts finished runs by fastest clearTimeMs, unfinished after finished
    const exFastLowerScore = saveScore('boss_rush_ex', {
      initials: 'fst',
      score: 100000,
      arches: 8,
      rank: 'S',
      oneCC: true,
      stageReached: 8,
      date: '2026-12-26',
      difficulty: 'arcade',
      clearTimeMs: 190000,
    });
    assert.equal(exFastLowerScore[0].initials, 'FST');
    assert.equal(exFastLowerScore[0].clearTimeMs, 190000);
    assert.equal(exFastLowerScore[1].clearTimeMs, 214500);
    assert.equal(exFastLowerScore[2].clearTimeMs, 246800);
    assert.equal(exFastLowerScore[3].clearTimeMs, undefined);

    const exWithDnf = saveScore('boss_rush_ex', {
      initials: 'dnf',
      score: 999999,
      arches: 7,
      rank: 'A',
      oneCC: false,
      stageReached: 7,
      date: '2026-12-26',
      difficulty: 'arcade',
    });
    assert.equal(exWithDnf[0].initials, 'FST');
    assert.equal(exWithDnf[3].initials, 'DNF');
    assert.equal(exWithDnf[4].initials, 'HRN');

    const persistedEx = JSON.parse(store.get(bossRushExKey)!) as LeaderboardEntry[];
    assert.deepEqual(persistedEx, exWithDnf);

    // 4. Verify 'campaign' and 6-boss 'boss_rush' were NOT mutated in memory or localStorage
    assert.deepEqual(loadLeaderboard('campaign'), campaignSeed);
    assert.deepEqual(loadLeaderboard('boss_rush'), bossRushSeed);
    assert.deepEqual(JSON.parse(store.get(campaignKey)!), campaignSeed);
    assert.deepEqual(JSON.parse(store.get(bossRushKey)!), bossRushSeed);
  });
});

// ---------------------------------------------------------------------------
// 10. IJKL_P2_KEY_BINDINGS & formatKeyCode
// ---------------------------------------------------------------------------

test('IJKL_P2_KEY_BINDINGS has ergonomic layout, 9 unique keys, zero conflicts with DEFAULT_KEY_BINDINGS, and formatKeyCode labels shifts', () => {
  assert.deepEqual(IJKL_P2_KEY_BINDINGS, {
    up: 'KeyI',
    down: 'KeyK',
    left: 'KeyJ',
    right: 'KeyL',
    focus: 'ShiftRight',
    formation: 'KeyU',
    dash: 'KeyN',
    super: 'KeyM',
    pause: 'Escape',
  });

  const conflicts = findBindingConflicts(DEFAULT_KEY_BINDINGS, IJKL_P2_KEY_BINDINGS);
  assert.deepEqual(conflicts, []);

  const values = Object.values(IJKL_P2_KEY_BINDINGS);
  assert.equal(values.length, 9);
  assert.equal(new Set(values).size, 9);

  assert.equal(formatKeyCode('ShiftLeft'), 'Shift');
  assert.equal(formatKeyCode('ShiftRight'), 'RShift');
});
