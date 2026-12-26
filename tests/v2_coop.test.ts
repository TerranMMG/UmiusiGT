import assert from 'node:assert/strict';
import test from 'node:test';

import {
  loadLeaderboard,
  qualifiesForBoard,
  saveScore,
  type LeaderboardEntry,
} from '../src/game/storage.ts';
import {
  COOP_HP_SCALE,
  COOP_RESCUE_HOLD_SEC,
  COOP_RESCUE_MIN_ICE,
  COOP_RESCUE_RADIUS,
  COOP_TETHER_RADIUS,
  canTriggerTagSuper,
  computeCoopHpMult,
  computeWeaponCatchUp,
  isFizzTetherActive,
  splitCoopCrew,
  stepIceShareRescue,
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
// 5. stepIceShareRescue
// ---------------------------------------------------------------------------

test('stepIceShareRescue accumulates across ticks to completion at >= 0.6s', () => {
  assert.equal(COOP_RESCUE_RADIUS, 46);
  assert.equal(COOP_RESCUE_HOLD_SEC, 0.6);
  assert.equal(COOP_RESCUE_MIN_ICE, 3);

  const rescuer = { x: 100, y: 100, ice: 3, alive: true };
  const downed = { x: 146, y: 100, ice: 0, alive: false, rescueProgress: 0 };

  // 3 ticks of 0.2s -> 0.2, 0.4, 0.6 (rescued, reset progress to 0)
  const step1 = stepIceShareRescue(rescuer, downed, 0.2);
  assert.equal(step1.rescued, false);
  assert.ok(Math.abs(step1.progress - 0.2) < 1e-9);

  downed.rescueProgress = step1.progress;
  const step2 = stepIceShareRescue(rescuer, downed, 0.2);
  assert.equal(step2.rescued, false);
  assert.ok(Math.abs(step2.progress - 0.4) < 1e-9);

  downed.rescueProgress = step2.progress;
  const step3 = stepIceShareRescue(rescuer, downed, 0.2);
  assert.equal(step3.rescued, true);
  assert.equal(step3.progress, 0);

  // Also completes if single tick overshoots 0.6
  downed.rescueProgress = 0.5;
  const overshoot = stepIceShareRescue(rescuer, downed, 0.25);
  assert.equal(overshoot.rescued, true);
  assert.equal(overshoot.progress, 0);
});

test('stepIceShareRescue fails and decays progress when ice < 3, distance > 46, rescuer downed, or target already alive', () => {
  const baseDowned = { x: 100, y: 100, ice: 0, alive: false, rescueProgress: 0.4 };

  // Insufficient ice
  const lowIce = stepIceShareRescue(
    { x: 100, y: 100, ice: 2, alive: true },
    baseDowned,
    0.1,
  );
  assert.equal(lowIce.rescued, false);
  assert.ok(Math.abs(lowIce.progress - (0.4 - 0.1 * 1.2)) < 1e-9);

  // Out of radius (46.1 > 46)
  const tooFar = stepIceShareRescue(
    { x: 146.1, y: 100, ice: 5, alive: true },
    baseDowned,
    0.1,
  );
  assert.equal(tooFar.rescued, false);
  assert.ok(Math.abs(tooFar.progress - (0.4 - 0.1 * 1.2)) < 1e-9);

  // Rescuer downed
  const rescuerDown = stepIceShareRescue(
    { x: 100, y: 100, ice: 5, alive: false },
    baseDowned,
    0.1,
  );
  assert.equal(rescuerDown.rescued, false);
  assert.ok(Math.abs(rescuerDown.progress - (0.4 - 0.1 * 1.2)) < 1e-9);

  // Target already alive
  const targetAlive = stepIceShareRescue(
    { x: 100, y: 100, ice: 5, alive: true },
    { ...baseDowned, alive: true },
    0.1,
  );
  assert.equal(targetAlive.rescued, false);
  assert.ok(Math.abs(targetAlive.progress - (0.4 - 0.1 * 1.2)) < 1e-9);

  // Progress clamps cleanly at 0 on large decay
  const clamped = stepIceShareRescue(
    { x: 300, y: 300, ice: 0, alive: true },
    { ...baseDowned, rescueProgress: 0.05 },
    1.0,
  );
  assert.equal(clamped.rescued, false);
  assert.equal(clamped.progress, 0);
});

// ---------------------------------------------------------------------------
// 6. canTriggerTagSuper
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
// 7. storage.ts 'coop' and 'boss_rush_ex' leaderboards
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
