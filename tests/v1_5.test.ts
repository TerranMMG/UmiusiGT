import assert from 'node:assert/strict';
import test from 'node:test';

import { CHASSIS_LIST, getChassisSpec, sanitizeChassisId } from '../src/game/systems/chassis.ts';
import { buildDailyWaves, getDailyConfig } from '../src/game/systems/daily.ts';
import { DEFAULT_DIP_SETTINGS } from '../src/game/systems/dip.ts';
import { createRng, dateToSeed, getUtcDateKey } from '../src/game/systems/prng.ts';
import {
  INP_DASH,
  INP_FOCUS,
  INP_RIGHT,
  INP_UP,
  decodeReplay,
  encodeReplay,
  loadBestReplayCode,
  saveBestReplayCode,
} from '../src/game/systems/replay.ts';
import {
  CABINET_THEMES,
  TROPHY_ORDER,
  evaluateTrophies,
  isThemeUnlocked,
  loadUnlockedTrophies,
  unlockTrophies,
} from '../src/game/systems/trophies.ts';
import { buildReceiptLines } from '../src/game/render/receiptCard.ts';
import { loadLeaderboard, loadSettings, saveScore } from '../src/game/storage.ts';

function withMockStorage(fn: (store: Map<string, string>) => void): void {
  const store = new Map<string, string>();
  const prev = (globalThis as { localStorage?: Storage }).localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
      key: () => null,
      get length() {
        return store.size;
      },
    },
  });
  try {
    fn(store);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prev });
  }
}

test('PRNG determinism, range bounds, and UTC date seeding', () => {
  const a = createRng(123456);
  const b = createRng(123456);
  const c = createRng(654321);

  const seqA = Array.from({ length: 8 }, () => a.next());
  const seqB = Array.from({ length: 8 }, () => b.next());
  const seqC = Array.from({ length: 8 }, () => c.next());

  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  for (const v of seqA) assert.ok(v >= 0 && v < 1);
  assert.equal(getUtcDateKey(new Date('2026-12-24T10:00:00Z')), '2026-12-24');
  assert.equal(dateToSeed('2026-12-24'), dateToSeed('2026-12-24'));
  assert.notEqual(dateToSeed('2026-12-24'), dateToSeed('2026-12-25'));
});

test('multi-flavor chassis specs and sanitization', () => {
  assert.deepEqual(CHASSIS_LIST, ['classic', 'zero', 'lemon']);
  const classic = getChassisSpec('classic');
  const zero = getChassisSpec('zero');
  const lemon = getChassisSpec('lemon');

  assert.equal(classic.dashCost, 30);
  assert.equal(zero.dashCost, 20);
  assert.ok(zero.grazeRadius > classic.grazeRadius);
  assert.equal(zero.baseIceDelta, -1);
  assert.ok(lemon.heatRateMult < classic.heatRateMult);
  assert.ok(lemon.shotDmgMult > classic.shotDmgMult);
  assert.equal(sanitizeChassisId('strawberry'), 'classic');
  assert.equal(sanitizeChassisId('lemon'), 'lemon');
});

test('Daily Grand Tour config determinism, modifiers, and wave ordering', () => {
  const d1 = getDailyConfig('2026-12-24');
  const d2 = getDailyConfig('2026-12-24');
  const d3 = getDailyConfig('2026-12-25');

  assert.deepEqual(d1, d2);
  assert.notEqual(d1.seed, d3.seed);
  assert.notEqual(d1.modifiers[0], d1.modifiers[1]);

  const waves = buildDailyWaves(d1);
  assert.equal(waves.length, 10);
  for (let i = 0; i < waves.length; i++) {
    assert.ok(waves[i].time < d1.durationSec);
    if (i > 0) assert.ok(waves[i].time > waves[i - 1].time);
    assert.ok(waves[i].spawn({ endlessLoop: 0 }).length > 0);
  }
});

test('Stamp trophy evaluation, persistence, and cabinet theme unlock thresholds', () => {
  assert.ok(TROPHY_ORDER.length >= 16);
  assert.deepEqual(
    CABINET_THEMES.slice(0, 4).map((t) => t.unlockAt),
    [0, 4, 8, 12],
  );
  assert.equal(isThemeUnlocked('candy', 0), true);
  assert.equal(isThemeUnlocked('miami84', 3), false);
  assert.equal(isThemeUnlocked('miami84', 4), true);
  assert.equal(isThemeUnlocked('deep_abyss', 12), true);

  const earned = evaluateTrophies(
    {
      runStarted: true,
      mode: 'campaign',
      victory: true,
      oneCC: true,
      rank: 'SSS',
      chassis: 'zero',
      difficulty: 'maniac',
      crewCount: 4,
      medalStep: 5,
      maxIpoConvert: 42,
      overfizz: 1,
      secretPropsDestroyed: 2,
      stageNoMissClear: true,
    },
    new Set(),
  );
  assert.ok(earned.includes('ipo_35'));
  assert.ok(earned.includes('overfizz_peak'));
  assert.ok(earned.includes('zero_soda_clear'));
  assert.ok(earned.includes('one_cc'));
  assert.ok(earned.includes('secret_hunter'));
  assert.ok(earned.includes('maniac_survivor'));

  withMockStorage(() => {
    const res = unlockTrophies(['first_launch', 'daily_runner']);
    assert.equal(res.newlyAdded.length, 2);
    assert.deepEqual(loadUnlockedTrophies(), ['first_launch', 'daily_runner']);
    const again = unlockTrophies(['daily_runner']);
    assert.equal(again.newlyAdded.length, 0);
  });
});

test('Replay binary RLE codec roundtrip (digital + pointer) and invalid rejection', () => {
  const ticks = [
    ...Array.from({ length: 180 }, () => ({ mask: INP_UP | INP_RIGHT })),
    { mask: INP_DASH | INP_FOCUS, pointer: { x: 220, y: 480 } },
    ...Array.from({ length: 30 }, () => ({ mask: 0 })),
  ];
  const code = encodeReplay(
    {
      v: 1,
      mode: 'daily',
      seed: 987654321,
      chassis: 'zero',
      dip: DEFAULT_DIP_SETTINGS,
      dailyDate: '2026-12-24',
      score: 145000,
      rank: 'SSS',
      initials: 'ace',
      totalTicks: ticks.length,
    },
    ticks,
  );

  assert.ok(code.startsWith('UGT2-'));
  assert.ok(code.length < 100, `Expected compact UGT2 replay code, got ${code.length} chars`);

  const decoded = decodeReplay(code);
  assert.ok(decoded !== null);
  assert.equal(decoded!.header.mode, 'daily');
  assert.equal(decoded!.header.chassis, 'zero');
  assert.equal(decoded!.header.dailyDate, '2026-12-24');
  assert.equal(decoded!.header.initials, 'ACE');
  assert.equal(decoded!.ticks.length, ticks.length);
  assert.equal(decoded!.ticks[0].mask, INP_UP | INP_RIGHT);
  assert.equal(decoded!.ticks[180].mask, INP_DASH | INP_FOCUS);
  assert.ok(decoded!.ticks[180].pointer);

  assert.equal(decodeReplay('INVALID'), null);
  assert.equal(decodeReplay('UGT1-!!!bad!!!'), null);
  assert.equal(decodeReplay('UGT2-!!!bad!!!'), null);

  withMockStorage(() => {
    saveBestReplayCode(code);
    assert.equal(loadBestReplayCode(), code);
  });
});

test('v1.5 storage migration, daily leaderboard, and receipt card chassis/daily formatting', () => {
  withMockStorage((store) => {
    store.set('umiusi_gt_settings_v1', JSON.stringify({ lang: 'en', crt: true, volume: 0.5 }));
    const s = loadSettings();
    assert.equal(s.chassis, 'classic');
    assert.equal(s.cabinetTheme, 'candy');

    const dailySeed = loadLeaderboard('daily');
    assert.ok(dailySeed.length >= 3);

    const saved = saveScore('daily', {
      initials: 'DAY',
      score: 162000,
      arches: 15,
      rank: 'SSS',
      oneCC: true,
      stageReached: 1,
      date: '2026-12-24',
      chassis: 'lemon',
    });
    assert.equal(saved[0].initials, 'DAY');
    assert.equal(saved[0].chassis, 'lemon');
  });

  const model = buildReceiptLines({
    lang: 'zh',
    mode: 'daily',
    initials: 'DAY',
    score: 162000,
    arches: 15,
    rank: 'SSS',
    oneCC: true,
    maxCombo: 52,
    enemiesListed: 66,
    ly: 3.1,
    stageReached: 1,
    continuesUsed: 0,
    comboHistory: [1, 4, 9, 15.2],
    date: '2026-12-24',
    chassis: 'lemon',
  });
  assert.ok(model.rows.some((r) => r.value === '每日特快'));
  assert.ok(model.rows.some((r) => r.label === '可乐冰底盘' && r.value === '海盐柠檬'));

  const zhManiac = buildReceiptLines({
    lang: 'zh',
    mode: 'endless',
    initials: 'UMI',
    score: 88000,
    arches: 12,
    rank: 'A',
    oneCC: false,
    victory: false,
    maxCombo: 1,
    enemiesListed: 30,
    ly: 2.5,
    stageReached: 2,
    continuesUsed: 1,
    difficulty: 'maniac',
    chassis: 'zero',
    date: '2026-12-24',
  });
  assert.equal(zhManiac.statusClear, false);
  assert.ok(zhManiac.statusBanner.includes('中途结账'));
  assert.ok(zhManiac.rows.some((r) => r.label === '难度档位' && r.value === '狂热'));
  assert.ok(zhManiac.rows.some((r) => r.label === '抵达航段' && r.value === '第 2 航段'));

  const enCopy = buildReceiptLines({
    lang: 'en',
    mode: 'endless',
    initials: 'ACE',
    score: 51200,
    arches: 9,
    rank: 'B',
    oneCC: false,
    victory: true,
    rankTitle: 'Starway Ace',
    maxCombo: 1,
    enemiesListed: 22,
    ly: 4.24,
    stageReached: 3,
    continuesUsed: 1,
    chassis: 'zero',
    date: '2026-12-24',
  });
  assert.equal(enCopy.statusClear, true);
  assert.equal(enCopy.rankEpithet, 'Starway Ace');
  assert.ok(enCopy.rows.some((r) => r.label === 'MODE' && r.value === 'ENDLESS GRAND TOUR'));
  assert.ok(enCopy.rows.some((r) => r.label === 'COLA ICE' && r.value === 'ZERO COLA'));
  assert.ok(enCopy.rows.some((r) => r.label === 'FOES SERVED' && r.value === '22'));
  assert.ok(enCopy.rows.some((r) => r.label === 'MAX COMBO' && r.value === '1 HIT'));
});
