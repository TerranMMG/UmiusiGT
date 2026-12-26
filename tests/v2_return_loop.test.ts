import assert from 'node:assert/strict';
import test from 'node:test';

import { UNLIMITED_CONTINUES } from '../src/game/constants.ts';
import {
  loadLeaderboard,
  loadSettings,
  qualifiesForBoard,
  saveScore,
  saveSettings,
} from '../src/game/storage.ts';
import {
  DRIVE_THRU_WINDOW_X,
  nextBossPhaseFloor,
  resolveBulletHitBoss,
  updateBossState,
} from '../src/game/systems/bosses.ts';
import { getDailyConfig } from '../src/game/systems/daily.ts';
import { DEFAULT_DIP_SETTINGS } from '../src/game/systems/dip.ts';
import {
  BOSS_RUSH_ENCOUNTERS,
  BOSS_RUSH_EX_ENCOUNTERS,
  modeAllowsUnlimitedContinues,
  sanitizePracticeConfig,
} from '../src/game/systems/modes.ts';
import { computeFinalRank } from '../src/game/systems/ranking.ts';
import {
  LANE_WIDTH,
  LOOP2_ARCH_THRESHOLD,
  POINT_BLANK_SEAL_R,
  RETURN_SECTORS,
  TLB_ARCH_THRESHOLD,
  computeReturnLy,
  createIdleLaneSignal,
  isInsideLane,
  laneCenterX,
  qualifiesForLoop2,
  qualifiesForTlb,
  sanitizeLoop2Policy,
  shouldFireLoop2Revenge,
} from '../src/game/systems/returnLoop.ts';
import {
  ENEMY_STATS,
  STAGES,
  buildTlbSprintWaves,
  createBoss,
} from '../src/game/systems/stages.ts';
import type { BossState, Bullet, BulletStyle, DialogueKey } from '../src/game/types.ts';

function makeBullet(x: number, y: number, damage = 100): Bullet {
  return {
    x,
    y,
    vx: 0,
    vy: -400,
    r: 6,
    damage,
    kind: 'main',
    fromPlayer: true,
    owner: 'p1',
  };
}

function makeNoopBossHitCallbacks() {
  return {
    simRand: () => 0.5,
    spawnImpactSparks: () => {},
    playSfx: () => {},
    setMinShakeMag: () => {},
    setHitstop: () => {},
    spawnExplosion: () => {},
    spawnPickup: () => {},
    addTurretDownPopup: () => {},
    addScoreFloat: () => {},
    addScore: () => {},
    rumble: () => {},
    triggerBossDefeated: () => {},
  };
}

function makeNoopBossStepCallbacks() {
  return {
    fxRand: () => 0.5,
    spawnBullet: () => {},
    spawnExplosion: () => {},
    clearEnemyBulletsToFries: () => {},
    playSfx: () => {},
    setShakeMag: () => {},
    setScreenFlash: () => {},
    addPowPopup: () => {},
    speak: () => {},
    onLaserHitTarget: () => {},
    onStageClear: () => {},
  };
}

function centerBossForTest(boss: BossState): BossState {
  return {
    ...boss,
    x: 270,
    y: 146,
    entering: false,
    phaseShiftTimer: 0,
  };
}

// ---------------------------------------------------------------------------
// 1. returnLoop.ts qualification, policy, progression, revenge & lane helpers
// ---------------------------------------------------------------------------

test('sanitizeLoop2Policy accepts valid policies and defaults invalid values to auto', () => {
  assert.equal(sanitizeLoop2Policy('auto'), 'auto');
  assert.equal(sanitizeLoop2Policy('always'), 'always');
  assert.equal(sanitizeLoop2Policy('off'), 'off');

  assert.equal(sanitizeLoop2Policy('invalid'), 'auto');
  assert.equal(sanitizeLoop2Policy(''), 'auto');
  assert.equal(sanitizeLoop2Policy('AUTO'), 'auto');
  assert.equal(sanitizeLoop2Policy(null), 'auto');
  assert.equal(sanitizeLoop2Policy(undefined), 'auto');
  assert.equal(sanitizeLoop2Policy(123), 'auto');
  assert.equal(sanitizeLoop2Policy({}), 'auto');
});

test('qualifiesForLoop2 enforces campaign mode, policy, continues, and arch threshold', () => {
  assert.equal(LOOP2_ARCH_THRESHOLD, 12);

  // Campaign qualifies on novice, arcade, and maniac when continuesUsed <= 2 even with 0 arches
  for (const difficulty of ['novice', 'arcade', 'maniac'] as const) {
    assert.equal(
      qualifiesForLoop2({
        mode: 'campaign',
        difficulty,
        continuesUsed: 0,
        arches: 0,
        policy: 'auto',
      }),
      true,
      `difficulty=${difficulty} with 0 continues should qualify`,
    );
    assert.equal(
      qualifiesForLoop2({
        mode: 'campaign',
        difficulty,
        continuesUsed: 2,
        arches: 0,
        policy: 'auto',
      }),
      true,
      `difficulty=${difficulty} with 2 continues should qualify`,
    );
  }

  // 3 continues requires at least 12 arches under auto
  assert.equal(
    qualifiesForLoop2({
      mode: 'campaign',
      difficulty: 'novice',
      continuesUsed: 3,
      arches: 12,
      policy: 'auto',
    }),
    true,
  );
  assert.equal(
    qualifiesForLoop2({
      mode: 'campaign',
      difficulty: 'arcade',
      continuesUsed: 3,
      arches: 12,
      policy: 'auto',
    }),
    true,
  );
  assert.equal(
    qualifiesForLoop2({
      mode: 'campaign',
      difficulty: 'arcade',
      continuesUsed: 3,
      arches: 11,
      policy: 'auto',
    }),
    false,
  );

  // Policy overrides inside campaign
  assert.equal(
    qualifiesForLoop2({
      mode: 'campaign',
      difficulty: 'novice',
      continuesUsed: 5,
      arches: 0,
      policy: 'always',
    }),
    true,
  );
  assert.equal(
    qualifiesForLoop2({
      mode: 'campaign',
      difficulty: 'maniac',
      continuesUsed: 0,
      arches: 99,
      policy: 'off',
    }),
    false,
  );

  // Non-campaign modes never qualify even with policy: 'always'
  for (const mode of ['endless', 'boss_rush', 'boss_rush_ex', 'caravan', 'daily', 'practice', 'coop']) {
    assert.equal(
      qualifiesForLoop2({
        mode,
        difficulty: 'arcade',
        continuesUsed: 0,
        arches: 99,
        policy: 'always',
      }),
      false,
      `mode=${mode} should not qualify for Loop 2`,
    );
  }
});

test('qualifiesForTlb enforces non-novice difficulty, continues, loop2 continues, arch threshold, and policy overrides', () => {
  assert.equal(TLB_ARCH_THRESHOLD, 36);

  // Novice never qualifies under auto even with 0 continues and plenty of arches
  assert.equal(
    qualifiesForTlb({
      difficulty: 'novice',
      continuesUsed: 0,
      loop2ContinuesUsed: 0,
      arches: 50,
      policy: 'auto',
    }),
    false,
  );

  // 0 continues qualifies on arcade and maniac even with 0 arches
  for (const difficulty of ['arcade', 'maniac'] as const) {
    assert.equal(
      qualifiesForTlb({
        difficulty,
        continuesUsed: 0,
        loop2ContinuesUsed: 0,
        arches: 0,
        policy: 'auto',
      }),
      true,
      `difficulty=${difficulty} 1CC should qualify for TLB`,
    );

    // 1 continue in Loop 1 only, 0 in Loop 2, and >= 36 arches qualifies
    assert.equal(
      qualifiesForTlb({
        difficulty,
        continuesUsed: 1,
        loop2ContinuesUsed: 0,
        arches: 36,
        policy: 'auto',
      }),
      true,
      `difficulty=${difficulty} with 1 Loop 1 continue and 36 arches should qualify for TLB`,
    );
  }

  // Missing arch threshold when continuesUsed === 1
  assert.equal(
    qualifiesForTlb({
      difficulty: 'arcade',
      continuesUsed: 1,
      loop2ContinuesUsed: 0,
      arches: 35,
      policy: 'auto',
    }),
    false,
  );

  // Any Loop 2 continue disqualifies even with 50 arches
  assert.equal(
    qualifiesForTlb({
      difficulty: 'arcade',
      continuesUsed: 1,
      loop2ContinuesUsed: 1,
      arches: 50,
      policy: 'auto',
    }),
    false,
  );

  // 2+ total continues disqualifies even with 0 Loop 2 continues and 50 arches
  assert.equal(
    qualifiesForTlb({
      difficulty: 'arcade',
      continuesUsed: 2,
      loop2ContinuesUsed: 0,
      arches: 50,
      policy: 'auto',
    }),
    false,
  );

  // Policy overrides
  assert.equal(
    qualifiesForTlb({
      difficulty: 'novice',
      continuesUsed: 3,
      loop2ContinuesUsed: 3,
      arches: 0,
      policy: 'always',
    }),
    true,
  );
  assert.equal(
    qualifiesForTlb({
      difficulty: 'maniac',
      continuesUsed: 0,
      loop2ContinuesUsed: 0,
      arches: 99,
      policy: 'off',
    }),
    false,
  );
});

test('computeReturnLy follows exact reverse progression 4.24 -> 3.10 -> 1.85 -> 0.50 -> 0.00 with clamping', () => {
  assert.equal(RETURN_SECTORS.length, 4);

  assert.equal(computeReturnLy(0, 0), 4.24);
  assert.equal(computeReturnLy(0, 1), 3.1);
  assert.equal(computeReturnLy(1, 0), 3.1);
  assert.equal(computeReturnLy(1, 1), 1.85);
  assert.equal(computeReturnLy(2, 0), 1.85);
  assert.equal(computeReturnLy(2, 1), 0.5);
  assert.equal(computeReturnLy(3, 0), 0.5);
  assert.equal(computeReturnLy(3, 1), 0.0);

  // Midpoint sanity check (sector 0: (4.24 + 3.10) / 2 = 3.67)
  assert.equal(computeReturnLy(0, 0.5), 3.67);

  // Progress clamping
  assert.equal(computeReturnLy(0, -0.5), 4.24);
  assert.equal(computeReturnLy(3, 1.5), 0.0);
  assert.equal(computeReturnLy(1, Number.NaN), 3.1);

  // Index clamping and invalid indices
  assert.equal(computeReturnLy(-3, 0), 4.24);
  assert.equal(computeReturnLy(99, 1), 0.0);
  assert.equal(computeReturnLy(Number.NaN, 0), 4.24);
  assert.equal(computeReturnLy(Number.POSITIVE_INFINITY, 0), 4.24);
});

test('shouldFireLoop2Revenge seals point-blank <= 120px and scales by difficulty', () => {
  assert.equal(POINT_BLANK_SEAL_R, 120);

  const base = {
    loop: 2 as const,
    difficulty: 'arcade' as const,
    enemyX: 270,
    enemyY: 200,
    nearestPlayerX: 270,
    nearestPlayerY: 400, // distance = 200 > 120
    isEligibleEnemy: true,
    fromIpo: false,
  };

  // Loop 1 never fires revenge
  assert.equal(shouldFireLoop2Revenge({ ...base, loop: 1 }), 0);

  // IPO kills never fire revenge
  assert.equal(shouldFireLoop2Revenge({ ...base, fromIpo: true }), 0);

  // Ineligible enemies never fire revenge
  assert.equal(shouldFireLoop2Revenge({ ...base, isEligibleEnemy: false }), 0);

  // Point-blank sealed at <= 120px (including exact boundary)
  assert.equal(shouldFireLoop2Revenge({ ...base, nearestPlayerY: 250 }), 0); // dist = 50
  assert.equal(shouldFireLoop2Revenge({ ...base, nearestPlayerY: 320 }), 0); // dist = 120
  assert.equal(
    shouldFireLoop2Revenge({ ...base, difficulty: 'maniac', nearestPlayerY: 320 }),
    0,
  );

  // Beyond 120px: 1 on arcade (and non-maniac), 3 on maniac
  assert.equal(shouldFireLoop2Revenge({ ...base, nearestPlayerY: 321 }), 1); // dist = 121
  assert.equal(shouldFireLoop2Revenge(base), 1);
  assert.equal(shouldFireLoop2Revenge({ ...base, difficulty: 'maniac' }), 3);
  assert.equal(shouldFireLoop2Revenge({ ...base, difficulty: 'novice' }), 1);
});

test('laneCenterX, isInsideLane, and createIdleLaneSignal behave cleanly at boundaries', () => {
  assert.equal(LANE_WIDTH, 180);
  assert.equal(laneCenterX(0), 90);
  assert.equal(laneCenterX(1), 270);
  assert.equal(laneCenterX(2), 450);

  // Lane 0: [0, 180]
  assert.equal(isInsideLane(0, 0), true);
  assert.equal(isInsideLane(90, 0), true);
  assert.equal(isInsideLane(180, 0), true);
  assert.equal(isInsideLane(-1, 0), false);
  assert.equal(isInsideLane(181, 0), false);

  // Lane 1: [180, 360]
  assert.equal(isInsideLane(179, 1), false);
  assert.equal(isInsideLane(180, 1), true);
  assert.equal(isInsideLane(270, 1), true);
  assert.equal(isInsideLane(360, 1), true);
  assert.equal(isInsideLane(361, 1), false);

  // Lane 2: [360, 540]
  assert.equal(isInsideLane(359, 2), false);
  assert.equal(isInsideLane(360, 2), true);
  assert.equal(isInsideLane(450, 2), true);
  assert.equal(isInsideLane(540, 2), true);
  assert.equal(isInsideLane(541, 2), false);

  const idle = createIdleLaneSignal(4.5);
  assert.equal(idle.phase, 'idle');
  assert.equal(idle.cooldown, 4.5);
  assert.equal(idle.convoySpawned, false);
});

// ---------------------------------------------------------------------------
// 2. Stage 4 & TLB definitions (stages.ts)
// ---------------------------------------------------------------------------

test('STAGES includes Stage 4 with valid metadata and ascending waves covering new enemies, paired toll barriers, and mid-boss', () => {
  assert.equal(STAGES.length, 4);

  const stage4 = STAGES[3];
  assert.equal(stage4.index, 3);
  assert.equal(stage4.bgm, 'stage4');
  assert.equal(stage4.bossKind, 'drive-thru-boss');
  assert.equal(stage4.durationSec, 54);
  assert.equal(RETURN_SECTORS[2].durationSec, 54);

  const waves = stage4.waves();
  assert.ok(waves.length >= 12, `Stage 4 wave count ${waves.length} should be >= 12`);

  let prevTime = -1;
  let sawOrderDrone = false;
  let sawDeliveryVan = false;
  let sawMidBoss = false;
  const tollGroups = new Map<number, number>();

  for (const wave of waves) {
    assert.ok(wave.time > prevTime, `wave time ${wave.time} should exceed ${prevTime}`);
    assert.ok(wave.time < stage4.durationSec, `wave time ${wave.time} should be < ${stage4.durationSec}`);
    prevTime = wave.time;

    const specs = wave.spawn({ endlessLoop: 0 });
    assert.ok(specs.length > 0, `wave at ${wave.time}s should spawn enemies`);

    for (const spec of specs) {
      if (spec.kind === 'order-drone') sawOrderDrone = true;
      if (spec.kind === 'delivery-van') sawDeliveryVan = true;
      if (spec.isMidBoss) sawMidBoss = true;
      if (spec.kind === 'toll-barrier' && spec.tollGroupId !== undefined) {
        tollGroups.set(spec.tollGroupId, (tollGroups.get(spec.tollGroupId) ?? 0) + 1);
      }
    }
  }

  assert.equal(sawOrderDrone, true, 'Stage 4 should spawn order-drone');
  assert.equal(sawDeliveryVan, true, 'Stage 4 should spawn delivery-van');
  assert.equal(sawMidBoss, true, 'Stage 4 should include a mid-boss');
  assert.equal(tollGroups.size, 6, 'Stage 4 should spawn 6 paired toll-barrier groups');
  for (const [groupId, count] of tollGroups.entries()) {
    assert.equal(count, 2, `tollGroupId ${groupId} should spawn a paired toll-barrier`);
  }
});

test('buildTlbSprintWaves has >= 10 ascending waves under 46s covering mid-boss, paired toll barriers, and new enemies', () => {
  assert.equal(RETURN_SECTORS[3].durationSec, 46);

  const waves = buildTlbSprintWaves();
  assert.ok(waves.length >= 10, `TLB sprint wave count ${waves.length} should be >= 10`);

  let prevTime = -1;
  let sawMidBoss = false;
  let sawFlareMirror = false;
  let sawDeliveryVan = false;
  let sawOrderDrone = false;
  const tollGroups = new Map<number, number>();

  for (const wave of waves) {
    assert.ok(wave.time > prevTime, `TLB sprint wave time ${wave.time} should exceed ${prevTime}`);
    assert.ok(wave.time < 46, `TLB sprint wave time ${wave.time} should be < 46`);
    prevTime = wave.time;
    const specs = wave.spawn({ endlessLoop: 0 });
    assert.ok(specs.length > 0);

    for (const spec of specs) {
      if (spec.isMidBoss) sawMidBoss = true;
      if (spec.kind === 'flare-mirror') sawFlareMirror = true;
      if (spec.kind === 'delivery-van') sawDeliveryVan = true;
      if (spec.kind === 'order-drone') sawOrderDrone = true;
      if (spec.kind === 'toll-barrier' && spec.tollGroupId !== undefined) {
        tollGroups.set(spec.tollGroupId, (tollGroups.get(spec.tollGroupId) ?? 0) + 1);
      }
    }
  }

  assert.equal(sawMidBoss, true, 'Stage 5 should include a mid-boss');
  assert.equal(sawFlareMirror, true, 'Stage 5 should spawn flare-mirror');
  assert.equal(sawDeliveryVan, true, 'Stage 5 should spawn delivery-van');
  assert.equal(sawOrderDrone, true, 'Stage 5 should spawn order-drone');
  assert.ok(tollGroups.size > 0, 'Stage 5 should spawn paired toll-barrier groups');
  for (const [groupId, count] of tollGroups.entries()) {
    assert.equal(count, 2, `tollGroupId ${groupId} should spawn a paired toll-barrier`);
  }
});

test('ENEMY_STATS includes order-drone, delivery-van, and toll-barrier with exact HP', () => {
  assert.equal(ENEMY_STATS['order-drone'].hp, 78);
  assert.equal(ENEMY_STATS['delivery-van'].hp, 165);
  assert.equal(ENEMY_STATS['toll-barrier'].hp, 110);
});

test('createBoss constructs drive-thru-boss and tlb-fortress with expected HP, phases, and parts', () => {
  const driveThru = createBoss('drive-thru-boss', 3, 0);
  assert.equal(driveThru.maxHp, 16500);
  assert.equal(driveThru.hp, 16500);
  assert.equal(driveThru.totalPhases, 3);
  assert.equal(driveThru.parts.length, 2);
  assert.deepEqual(
    driveThru.parts.map((p) => p.id),
    ['horn-l', 'horn-r'],
  );
  for (const horn of driveThru.parts) {
    assert.equal(horn.maxHp, 2600);
    assert.equal(horn.hp, 2600);
  }

  const tlb = createBoss('tlb-fortress', 3, 0);
  assert.equal(tlb.maxHp, 21500);
  assert.equal(tlb.hp, 21500);
  assert.equal(tlb.totalPhases, 4);
  assert.equal(tlb.parts.length, 3);
  assert.deepEqual(
    tlb.parts.map((p) => p.id),
    ['tlb-l', 'tlb-r', 'tlb-core'],
  );
  for (const mod of tlb.parts) {
    assert.equal(mod.maxHp, 3000);
    assert.equal(mod.hp, 3000);
  }
});

// ---------------------------------------------------------------------------
// 3. TLB 4-phase floors & outer-tower 50% core armor reduction (bosses.ts)
// ---------------------------------------------------------------------------

test('nextBossPhaseFloor returns exact 4-phase thresholds for TLB fortress', () => {
  const base = createBoss('tlb-fortress', 3, 0);
  assert.equal(base.maxHp, 21500);

  assert.equal(nextBossPhaseFloor({ ...base, phase: 1 }), Math.ceil(base.maxHp * 0.75));
  assert.equal(nextBossPhaseFloor({ ...base, phase: 2 }), Math.ceil(base.maxHp * 0.5));
  assert.equal(nextBossPhaseFloor({ ...base, phase: 3 }), Math.ceil(base.maxHp * 0.22));
  assert.equal(nextBossPhaseFloor({ ...base, phase: 4 }), 0);

  // Also check non-round maxHp uses Math.ceil
  const odd = { ...base, maxHp: 1001 };
  assert.equal(nextBossPhaseFloor({ ...odd, phase: 1 }), Math.ceil(1001 * 0.75));
  assert.equal(nextBossPhaseFloor({ ...odd, phase: 2 }), Math.ceil(1001 * 0.5));
  assert.equal(nextBossPhaseFloor({ ...odd, phase: 3 }), Math.ceil(1001 * 0.22));
  assert.equal(nextBossPhaseFloor({ ...odd, phase: 4 }), 0);
});

test('resolveBulletHitBoss halves TLB core damage while either outer tower is alive and restores 100% once both fall', () => {
  const cb = makeNoopBossHitCallbacks();
  const bulletDamage = 100;

  // Hit directly on boss center (270, 146), offset clear of tlb-core at (270, 174)
  const hitCore = (boss: BossState): number => {
    const before = boss.hp;
    const hit = resolveBulletHitBoss(boss, makeBullet(boss.x, boss.y - 20, bulletDamage), false, cb);
    assert.equal(hit, true);
    return before - boss.hp;
  };

  // Both outer towers alive -> 50% damage
  const bothAlive = centerBossForTest(createBoss('tlb-fortress', 3, 0));
  assert.equal(hitCore(bothAlive), 50);

  // Only tlb-l alive -> still 50% damage
  const onlyLeft = centerBossForTest(createBoss('tlb-fortress', 3, 0));
  onlyLeft.parts.find((p) => p.id === 'tlb-r')!.alive = false;
  assert.equal(hitCore(onlyLeft), 50);

  // Only tlb-r alive -> still 50% damage
  const onlyRight = centerBossForTest(createBoss('tlb-fortress', 3, 0));
  onlyRight.parts.find((p) => p.id === 'tlb-l')!.alive = false;
  assert.equal(hitCore(onlyRight), 50);

  // Both outer towers destroyed (even while tlb-core remains alive) -> 100% damage
  const outerDestroyed = centerBossForTest(createBoss('tlb-fortress', 3, 0));
  outerDestroyed.parts.find((p) => p.id === 'tlb-l')!.alive = false;
  outerDestroyed.parts.find((p) => p.id === 'tlb-r')!.alive = false;
  assert.equal(hitCore(outerDestroyed), 100);
});

// ---------------------------------------------------------------------------
// 4. Modes, Daily & Storage integrity
// ---------------------------------------------------------------------------

test('BOSS_RUSH_ENCOUNTERS stays 6 and BOSS_RUSH_EX_ENCOUNTERS has 8 including drive-thru-boss and tlb-fortress', () => {
  assert.equal(BOSS_RUSH_ENCOUNTERS.length, 6);
  assert.equal(BOSS_RUSH_EX_ENCOUNTERS.length, 8);

  const exBossKinds = BOSS_RUSH_EX_ENCOUNTERS.map((e) => e.bossKind).filter(Boolean);
  assert.ok(exBossKinds.includes('drive-thru-boss'));
  assert.ok(exBossKinds.includes('tlb-fortress'));

  const baseBossKinds = BOSS_RUSH_ENCOUNTERS.map((e) => e.bossKind).filter(Boolean);
  assert.equal(baseBossKinds.includes('drive-thru-boss'), false);
  assert.equal(baseBossKinds.includes('tlb-fortress'), false);
});

test('sanitizePracticeConfig accepts stageIndex 0..4 and rejects 5 back to 0', () => {
  for (const idx of [0, 1, 2, 3, 4] as const) {
    assert.equal(sanitizePracticeConfig({ stageIndex: idx }).stageIndex, idx);
  }
  assert.equal(sanitizePracticeConfig({ stageIndex: 5 as 0 }).stageIndex, 0);
  assert.equal(sanitizePracticeConfig({ stageIndex: -1 as 0 }).stageIndex, 0);
});

test('getDailyConfig stays deterministic and supports Stage 4 boss without exposing TLB fortress', () => {
  const cfgA = getDailyConfig('2026-12-26');
  const cfgB = getDailyConfig('2026-12-26');
  assert.deepEqual(cfgA, cfgB);
  assert.ok(cfgA.stageIndex >= 0 && cfgA.stageIndex <= 3);
  assert.notEqual(cfgA.bossKind, 'tlb-fortress');
});

test('storage persists loop2Policy without altering DipSettings shape', () => {
  const before = loadSettings();
  const expectedDipKeys = Object.keys(DEFAULT_DIP_SETTINGS).sort();
  assert.deepEqual(Object.keys(before.dip).sort(), expectedDipKeys);

  try {
    const always = saveSettings({ loop2Policy: 'always' });
    assert.equal(always.loop2Policy, 'always');
    assert.equal(loadSettings().loop2Policy, 'always');
    assert.deepEqual(Object.keys(loadSettings().dip).sort(), expectedDipKeys);

    const off = saveSettings({ loop2Policy: 'off' });
    assert.equal(off.loop2Policy, 'off');
    assert.equal(loadSettings().loop2Policy, 'off');

    const invalid = saveSettings({ loop2Policy: 'bogus' as 'auto' });
    assert.equal(invalid.loop2Policy, 'auto');
    assert.equal(loadSettings().loop2Policy, 'auto');
  } finally {
    saveSettings({ loop2Policy: before.loop2Policy });
  }
});

test('boss_rush_ex and coop leaderboards seed and sort independently (boss_rush_ex by fastest clearTimeMs)', () => {
  const initialBossRush = loadLeaderboard('boss_rush');
  const initialEx = loadLeaderboard('boss_rush_ex');
  const initialCoop = loadLeaderboard('coop');

  assert.equal(initialBossRush.length, 3);
  assert.equal(initialEx.length, 3);
  assert.equal(initialCoop.length, 3);
  assert.equal(initialEx[0].clearTimeMs, 214500);
  assert.equal(initialEx[1].clearTimeMs, 246800);
  assert.equal(initialEx[2].clearTimeMs, undefined);

  // Fast clear with lower score beats slower seed entry with higher score
  const updatedEx = saveScore('boss_rush_ex', {
    initials: 'SPD',
    score: 120000,
    arches: 8,
    rank: 'S',
    oneCC: true,
    stageReached: 8,
    date: '2026-12-26',
    difficulty: 'arcade',
    clearTimeMs: 180000,
  });
  assert.equal(updatedEx[0].initials, 'SPD');
  assert.equal(updatedEx[0].clearTimeMs, 180000);
  assert.equal(updatedEx[1].clearTimeMs, 214500);

  // Unfinished run with huge score still sorts behind finished runs in boss_rush_ex
  const withUnfinished = saveScore('boss_rush_ex', {
    initials: 'DNF',
    score: 999999,
    arches: 7,
    rank: 'A',
    oneCC: false,
    stageReached: 7,
    date: '2026-12-26',
    difficulty: 'arcade',
  });
  assert.equal(withUnfinished[0].initials, 'SPD');
  const dnfIdx = withUnfinished.findIndex((e) => e.initials === 'DNF');
  const lastFinishedIdx = withUnfinished.reduce(
    (last, entry, idx) => (entry.clearTimeMs && entry.clearTimeMs > 0 ? idx : last),
    -1,
  );
  assert.ok(dnfIdx > lastFinishedIdx, 'unfinished boss_rush_ex run should sort after finished runs');

  // Co-op and standard boss_rush remain independent and untouched
  assert.deepEqual(loadLeaderboard('boss_rush'), initialBossRush);
  assert.deepEqual(loadLeaderboard('coop'), initialCoop);
  assert.equal(qualifiesForBoard('boss_rush_ex', 1000, 150000), true);
});

// ---------------------------------------------------------------------------
// 5. Ranking Loop 2 / TLB upgrades (ranking.ts)
// ---------------------------------------------------------------------------

test('computeFinalRank upgrades campaign Loop 2 and TLB 1CC clears', () => {
  const baseInput = {
    mode: 'campaign' as const,
    victory: true,
    score: 100_000,
    arches: 0,
    stageReached: 4,
    endlessLoop: 0,
    bossRushStep: 0,
    ly: 0,
    playTimeSec: 240,
  };

  // TLB defeated + 1CC => SSS regardless of low score
  assert.equal(
    computeFinalRank({
      ...baseInput,
      oneCC: true,
      continuesUsed: 0,
      loopReached: 2,
      tlbDefeated: true,
    }),
    'SSS',
  );

  // Loop 2 victory without TLB + 1CC => S
  assert.equal(
    computeFinalRank({
      ...baseInput,
      oneCC: true,
      continuesUsed: 0,
      loopReached: 2,
      tlbDefeated: false,
    }),
    'S',
  );

  // Loop 2 victory without TLB and multiple continues => at least A
  assert.equal(
    computeFinalRank({
      ...baseInput,
      oneCC: false,
      continuesUsed: 3,
      loopReached: 2,
      tlbDefeated: false,
    }),
    'A',
  );
});

// ---------------------------------------------------------------------------
// 6. Boss laser warning fairness & trimmed HP values (Wave 1B / 1C)
// ---------------------------------------------------------------------------

test('hauler-boss, burger-boss, and emperor-boss have trimmed HP values', () => {
  const hauler = createBoss('hauler-boss', 0, 0);
  assert.equal(hauler.maxHp, 3600);
  assert.equal(hauler.hp, 3600);

  const burger = createBoss('burger-boss', 1, 0);
  assert.equal(burger.maxHp, 7000);
  assert.equal(burger.hp, 7000);
  assert.equal(burger.parts.length, 2);
  for (const part of burger.parts) {
    assert.equal(part.maxHp, 1450);
    assert.equal(part.hp, 1450);
  }

  const emperor = createBoss('emperor-boss', 2, 0);
  assert.equal(emperor.maxHp, 12800);
  assert.equal(emperor.hp, 12800);
  assert.equal(emperor.parts.length, 2);
  for (const part of emperor.parts) {
    assert.equal(part.maxHp, 2200);
    assert.equal(part.hp, 2200);
  }
});

test('boss laser warning durations are fair (>= 0.78s) across burger, emperor, drive-thru, and TLB', () => {
  const cb = makeNoopBossStepCallbacks();
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];

  const cases: Array<{
    kind: 'burger-boss' | 'emperor-boss' | 'drive-thru-boss' | 'tlb-fortress';
    stageIndex: number;
    phase: number;
    hpRatio: number;
  }> = [
    { kind: 'burger-boss', stageIndex: 1, phase: 2, hpRatio: 0.45 },
    { kind: 'emperor-boss', stageIndex: 2, phase: 2, hpRatio: 0.6 },
    { kind: 'emperor-boss', stageIndex: 2, phase: 3, hpRatio: 0.25 },
    { kind: 'drive-thru-boss', stageIndex: 3, phase: 1, hpRatio: 1.0 },
    { kind: 'drive-thru-boss', stageIndex: 3, phase: 2, hpRatio: 0.55 },
    { kind: 'drive-thru-boss', stageIndex: 3, phase: 3, hpRatio: 0.25 },
    { kind: 'tlb-fortress', stageIndex: 3, phase: 2, hpRatio: 0.7 },
    { kind: 'tlb-fortress', stageIndex: 3, phase: 3, hpRatio: 0.45 },
  ];

  for (const c of cases) {
    const boss = centerBossForTest(createBoss(c.kind, c.stageIndex, 0));
    boss.phase = c.phase;
    boss.hp = Math.ceil(boss.maxHp * c.hpRatio);
    boss.burstIndex = 0;
    boss.patternTimer = 0;
    boss.laserState = 'idle';
    boss.laserTimer = 0;

    let enteredWarn = false;
    for (let step = 0; step < 600; step++) {
      updateBossState(boss, 0.016, targets, cb);
      if (boss.laserState === 'warn') {
        enteredWarn = true;
        assert.ok(
          boss.laserTimer >= 0.78,
          `${c.kind} phase ${c.phase} laser warn timer ${boss.laserTimer} should be >= 0.78s`,
        );
        break;
      }
    }

    assert.equal(
      enteredWarn,
      true,
      `${c.kind} phase ${c.phase} should enter laserState === 'warn'`,
    );
  }
});

// ---------------------------------------------------------------------------
// 7. Redesigned drive-thru-boss mechanics
// ---------------------------------------------------------------------------

test('drive-thru-boss snaps strictly between DRIVE_THRU_WINDOW_X positions across bursts', () => {
  const cb = makeNoopBossStepCallbacks();
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  const boss = centerBossForTest(createBoss('drive-thru-boss', 3, 0));
  const allowed = new Set<number>(DRIVE_THRU_WINDOW_X);
  const visited = new Set<number>();

  boss.patternTimer = 0;
  for (let step = 0; step < 600; step++) {
    updateBossState(boss, 0.016, targets, cb);
    assert.equal(
      allowed.has(boss.targetX),
      true,
      `drive-thru-boss targetX=${boss.targetX} should be in DRIVE_THRU_WINDOW_X`,
    );
    visited.add(boss.targetX);
  }

  assert.equal(visited.size, 3, 'drive-thru-boss should visit all 3 DRIVE_THRU_WINDOW_X positions');
  for (const wx of DRIVE_THRU_WINDOW_X) {
    assert.equal(visited.has(wx), true, `drive-thru-boss should visit window X=${wx}`);
  }
});

test('drive-thru-boss emits zero recycled arch-boom/orb-orange bullets across all 3 phases', () => {
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  const styles = new Set<BulletStyle>();
  const cb = {
    ...makeNoopBossStepCallbacks(),
    spawnBullet: (style: BulletStyle) => {
      styles.add(style);
    },
  };

  const phases: Array<{ phase: number; hpRatio: number }> = [
    { phase: 1, hpRatio: 1.0 },
    { phase: 2, hpRatio: 0.55 },
    { phase: 3, hpRatio: 0.25 },
  ];

  for (const p of phases) {
    const boss = centerBossForTest(createBoss('drive-thru-boss', 3, 0));
    boss.phase = p.phase;
    boss.hp = Math.ceil(boss.maxHp * p.hpRatio);
    boss.patternTimer = 0;
    boss.burstIndex = 0;
    for (let step = 0; step < 400; step++) {
      updateBossState(boss, 0.016, targets, cb);
    }
  }

  assert.equal(styles.has('arch-boom'), false, 'drive-thru-boss should not emit arch-boom');
  assert.equal(styles.has('orb-orange'), false, 'drive-thru-boss should not emit orb-orange');
  assert.equal(styles.has('cheese-ring'), true, 'drive-thru-boss should emit cheese-ring');
  assert.equal(styles.has('ketchup'), true, 'drive-thru-boss should emit ketchup');
  assert.equal(styles.has('cone-shot'), true, 'drive-thru-boss should emit cone-shot');
});

test('drive-thru-boss Phase 1 menu-receipt curtain leaves a navigable gap >= 100px', () => {
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  const captureCurtain = (preBurstIndex: number): number[] => {
    const curtainX: number[] = [];
    const cb = {
      ...makeNoopBossStepCallbacks(),
      spawnBullet: (style: BulletStyle, x: number, _y: number, vx: number, vy: number) => {
        if (style === 'cheese-ring' && vx === 0 && vy === 168) {
          curtainX.push(x);
        }
      },
    };
    const boss = centerBossForTest(createBoss('drive-thru-boss', 3, 0));
    boss.phase = 1;
    boss.burstIndex = preBurstIndex;
    boss.patternTimer = 0;
    updateBossState(boss, 0.016, targets, cb);
    return curtainX.sort((a, b) => a - b);
  };

  // burstIndex 3 -> 4 yields safeLane 1 (center), giving an interior gap between bullets
  const centerCurtain = captureCurtain(3);
  assert.ok(centerCurtain.length >= 6, 'expected Phase 1 even burst to spawn a horizontal cheese-ring curtain');
  let maxAdjacentGap = 0;
  for (let i = 1; i < centerCurtain.length; i++) {
    maxAdjacentGap = Math.max(maxAdjacentGap, centerCurtain[i] - centerCurtain[i - 1]);
  }
  assert.ok(maxAdjacentGap >= 100, `largest adjacent horizontal gap (${maxAdjacentGap}px) should be >= 100px`);

  // burstIndex 1 -> 2 (right lane) and 5 -> 6 (left lane) also leave >= 100px navigable openings within [0, 540]
  for (const preIdx of [1, 5]) {
    const pts = [0, ...captureCurtain(preIdx), 540];
    let maxOpening = 0;
    for (let i = 1; i < pts.length; i++) {
      maxOpening = Math.max(maxOpening, pts[i] - pts[i - 1]);
    }
    assert.ok(maxOpening >= 100, `burst ${preIdx + 1} curtain max opening (${maxOpening}px) should be >= 100px`);
  }
});

test('drive-thru-boss Phase 2 invokes onSpawnDriveThruGate with valid arena bounds and unique groupIds', () => {
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  const gates: Array<{ xLeft: number; xRight: number; groupId: number }> = [];
  const cb = {
    ...makeNoopBossStepCallbacks(),
    onSpawnDriveThruGate: (xLeft: number, xRight: number, groupId: number) => {
      gates.push({ xLeft, xRight, groupId });
    },
  };

  const boss = centerBossForTest(createBoss('drive-thru-boss', 3, 0));
  boss.phase = 2;
  boss.hp = Math.ceil(boss.maxHp * 0.55);
  boss.burstIndex = 0;
  boss.patternTimer = 0;

  for (let step = 0; step < 600; step++) {
    updateBossState(boss, 0.016, targets, cb);
  }

  assert.ok(gates.length >= 2, `expected >= 2 drive-thru gate spawns in Phase 2, got ${gates.length}`);
  const uniqueGroupIds = new Set<number>();
  for (const g of gates) {
    assert.ok(g.xLeft > 0 && g.xLeft < g.xRight && g.xRight < 540, `invalid gate bounds: ${JSON.stringify(g)}`);
    assert.equal(uniqueGroupIds.has(g.groupId), false, `duplicate gate groupId ${g.groupId}`);
    uniqueGroupIds.add(g.groupId);
  }
});

test('drive-thru-boss Phase 2 to Phase 3 transition invokes speak(s4_boss_p3)', () => {
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  const spoken: DialogueKey[] = [];
  const cb = {
    ...makeNoopBossStepCallbacks(),
    speak: (key: DialogueKey) => {
      spoken.push(key);
    },
  };

  const boss = centerBossForTest(createBoss('drive-thru-boss', 3, 0));
  boss.phase = 2;
  boss.hp = Math.ceil(boss.maxHp * 0.33) + 10;
  boss.patternTimer = 10;

  updateBossState(boss, 0.016, targets, cb);
  assert.equal(boss.phase, 2, 'should remain in Phase 2 above 33% HP floor');
  assert.equal(spoken.includes('s4_boss_p3'), false);

  boss.hp = Math.ceil(boss.maxHp * 0.33) - 1;
  updateBossState(boss, 0.016, targets, cb);
  assert.equal(boss.phase, 3, 'should transition to Phase 3 at/below 33% HP');
  assert.equal(spoken.includes('s4_boss_p3'), true, 'should invoke cb.speak("s4_boss_p3", ...)');
});

test('resolveBulletHitBoss scales drive-thru-boss hull damage by alive horn count (0.6x / 0.8x / 1.0x)', () => {
  const cb = makeNoopBossHitCallbacks();
  const bulletDamage = 100;

  const hitHull = (boss: BossState): number => {
    const before = boss.hp;
    const hit = resolveBulletHitBoss(boss, makeBullet(boss.x, boss.y, bulletDamage), false, cb);
    assert.equal(hit, true);
    return before - boss.hp;
  };

  // Both horns alive (at x ± 78) -> 60 dmg (0.6x)
  const twoHorns = centerBossForTest(createBoss('drive-thru-boss', 3, 0));
  assert.equal(hitHull(twoHorns), 60);

  // One horn alive -> 80 dmg (0.8x)
  const oneHorn = centerBossForTest(createBoss('drive-thru-boss', 3, 0));
  oneHorn.parts.find((p) => p.id === 'horn-l')!.alive = false;
  assert.equal(hitHull(oneHorn), 80);

  // Zero horns alive -> 100 dmg (1.0x)
  const zeroHorns = centerBossForTest(createBoss('drive-thru-boss', 3, 0));
  for (const pt of zeroHorns.parts) {
    pt.alive = false;
  }
  assert.equal(hitHull(zeroHorns), 100);
});

// ---------------------------------------------------------------------------
// 8. 5-boss HP curve, emperor/TLB distinctness & unlimited continues
// ---------------------------------------------------------------------------

test('all 5 bosses follow a strictly ascending HP curve', () => {
  const hauler = createBoss('hauler-boss', 0, 0);
  const burger = createBoss('burger-boss', 1, 0);
  const emperor = createBoss('emperor-boss', 2, 0);
  const driveThru = createBoss('drive-thru-boss', 3, 0);
  const tlb = createBoss('tlb-fortress', 3, 0);

  assert.equal(hauler.maxHp, 3600);
  assert.equal(burger.maxHp, 7000);
  assert.equal(emperor.maxHp, 12800);
  assert.equal(driveThru.maxHp, 16500);
  assert.equal(tlb.maxHp, 21500);

  assert.ok(
    hauler.maxHp < burger.maxHp &&
      burger.maxHp < emperor.maxHp &&
      emperor.maxHp < driveThru.maxHp &&
      driveThru.maxHp < tlb.maxHp,
    'boss maxHp values must be strictly ascending',
  );
});

test('emperor-boss Phase 1 emits zero arch-boom bullets while emitting orb-red', () => {
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  const styles = new Set<BulletStyle>();
  const cb = {
    ...makeNoopBossStepCallbacks(),
    spawnBullet: (style: BulletStyle) => {
      styles.add(style);
    },
  };

  const boss = centerBossForTest(createBoss('emperor-boss', 2, 0));
  boss.phase = 1;
  boss.hp = boss.maxHp;
  boss.burstIndex = 0;
  boss.patternTimer = 0;

  for (let step = 0; step < 400; step++) {
    updateBossState(boss, 0.016, targets, cb);
  }

  assert.equal(styles.has('arch-boom'), false, 'emperor-boss Phase 1 should not emit arch-boom');
  assert.equal(styles.has('orb-red'), true, 'emperor-boss Phase 1 should emit orb-red');
});

test('tlb-fortress Phase 2 emits opposing flank cone-shot pincers and warns >= 0.78s', () => {
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  let sawLeftCone = false;
  let sawRightCone = false;
  let enteredWarn = false;
  let warnTimer = 0;

  const boss = centerBossForTest(createBoss('tlb-fortress', 3, 0));
  boss.phase = 2;
  boss.hp = Math.ceil(boss.maxHp * 0.7);
  boss.burstIndex = 0;
  boss.patternTimer = 0;
  boss.laserState = 'idle';
  boss.laserTimer = 0;

  const cb = {
    ...makeNoopBossStepCallbacks(),
    spawnBullet: (style: BulletStyle, x: number) => {
      if (style === 'cone-shot') {
        if (x < boss.x - 40) sawLeftCone = true;
        if (x > boss.x + 40) sawRightCone = true;
      }
    },
  };

  for (let step = 0; step < 400; step++) {
    updateBossState(boss, 0.016, targets, cb);
    if (!enteredWarn && boss.laserState === 'warn') {
      enteredWarn = true;
      warnTimer = boss.laserTimer;
    }
  }

  assert.equal(sawLeftCone, true, 'tlb-fortress Phase 2 should emit left flank cone-shot');
  assert.equal(sawRightCone, true, 'tlb-fortress Phase 2 should emit right flank cone-shot');
  assert.equal(enteredWarn, true, 'tlb-fortress Phase 2 should enter laserState === "warn"');
  assert.ok(warnTimer >= 0.78, `tlb-fortress Phase 2 laserTimer ${warnTimer} should be >= 0.78s`);
});

test('tlb-fortress Phase 3 alternates cheese-ring on even main bursts and orb-orange on odd main bursts', () => {
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  const boss = centerBossForTest(createBoss('tlb-fortress', 3, 0));
  boss.phase = 3;
  boss.hp = Math.ceil(boss.maxHp * 0.45);
  boss.burstIndex = 0;
  boss.patternTimer = 0;
  for (const pt of boss.parts) {
    pt.alive = false;
  }

  let tickStyles = new Set<BulletStyle>();
  const cb = {
    ...makeNoopBossStepCallbacks(),
    spawnBullet: (style: BulletStyle) => {
      tickStyles.add(style);
    },
  };

  let sawEvenBurst = false;
  let sawOddBurst = false;
  for (let step = 0; step < 500; step++) {
    tickStyles = new Set<BulletStyle>();
    const prevBurst = boss.burstIndex;
    updateBossState(boss, 0.016, targets, cb);
    if (boss.burstIndex > prevBurst) {
      assert.equal(
        tickStyles.has('cheese-ring') && tickStyles.has('orb-orange'),
        false,
        `burst ${boss.burstIndex} should not emit both cheese-ring and orb-orange`,
      );
      if (boss.burstIndex % 2 === 0) {
        sawEvenBurst = true;
        assert.equal(tickStyles.has('cheese-ring'), true, `even burst ${boss.burstIndex} should emit cheese-ring`);
        assert.equal(tickStyles.has('orb-orange'), false, `even burst ${boss.burstIndex} should not emit orb-orange`);
      } else {
        sawOddBurst = true;
        assert.equal(tickStyles.has('orb-orange'), true, `odd burst ${boss.burstIndex} should emit orb-orange`);
        assert.equal(tickStyles.has('cheese-ring'), false, `odd burst ${boss.burstIndex} should not emit cheese-ring`);
      }
    }
  }

  assert.equal(sawEvenBurst, true, 'expected to observe at least one even main burst in Phase 3');
  assert.equal(sawOddBurst, true, 'expected to observe at least one odd main burst in Phase 3');
});

test('tlb-fortress Phase 4 emits at most 2 arch-boom bullets per single burst', () => {
  const targets = [{ x: 270, y: 560, iframeTimer: 0 }];
  const boss = centerBossForTest(createBoss('tlb-fortress', 3, 0));
  boss.phase = 4;
  boss.hp = Math.ceil(boss.maxHp * 0.15);
  boss.burstIndex = 0;
  boss.patternTimer = 0;
  for (const pt of boss.parts) {
    pt.alive = false;
  }

  let archBoomThisTick = 0;
  const cb = {
    ...makeNoopBossStepCallbacks(),
    spawnBullet: (style: BulletStyle) => {
      if (style === 'arch-boom') archBoomThisTick += 1;
    },
  };

  let sawArchBoom = false;
  for (let step = 0; step < 500; step++) {
    archBoomThisTick = 0;
    const prevBurst = boss.burstIndex;
    updateBossState(boss, 0.016, targets, cb);
    if (boss.burstIndex > prevBurst) {
      assert.ok(
        archBoomThisTick <= 2,
        `burst ${boss.burstIndex} emitted ${archBoomThisTick} arch-boom bullets (expected <= 2)`,
      );
      if (archBoomThisTick > 0) sawArchBoom = true;
    }
  }

  assert.equal(sawArchBoom, true, 'expected tlb-fortress Phase 4 to emit arch-boom on some bursts');
});

test('UNLIMITED_CONTINUES and modeAllowsUnlimitedContinues enforce per-mode continue rules', () => {
  assert.equal(UNLIMITED_CONTINUES, -1);

  assert.equal(modeAllowsUnlimitedContinues('campaign'), true);
  assert.equal(modeAllowsUnlimitedContinues('endless'), true);
  assert.equal(modeAllowsUnlimitedContinues('practice'), true);

  assert.equal(modeAllowsUnlimitedContinues('boss_rush'), false);
  assert.equal(modeAllowsUnlimitedContinues('caravan'), false);
  assert.equal(modeAllowsUnlimitedContinues('daily'), false);
});
