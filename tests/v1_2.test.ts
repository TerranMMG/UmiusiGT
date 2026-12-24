import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_DIP_SETTINGS,
  getDifficultyTuning,
  isAuthenticOneCC,
  sanitizeDipSettings,
} from '../src/game/systems/dip.ts';
import {
  BOSS_RUSH_ENCOUNTERS,
  CARAVAN_BOSS_TIME_SEC,
  CARAVAN_DURATION_SEC,
  buildCaravanWaves,
  sanitizePracticeConfig,
} from '../src/game/systems/modes.ts';
import { buildReceiptLines } from '../src/game/render/receiptCard.ts';
import {
  formatRunTime,
  loadLeaderboard,
  loadSettings,
  qualifiesForBoard,
  saveScore,
} from '../src/game/storage.ts';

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

test('DIP difficulty tuning, authentic 1CC rules, and legacy crt migration', () => {
  const novice = getDifficultyTuning('novice');
  const arcade = getDifficultyTuning('arcade');
  const maniac = getDifficultyTuning('maniac');

  assert.ok(novice.bulletSpeedMult < arcade.bulletSpeedMult);
  assert.ok(maniac.bulletSpeedMult > arcade.bulletSpeedMult);
  assert.equal(arcade.revengeBullets, false);
  assert.equal(maniac.revengeBullets, true);

  assert.equal(isAuthenticOneCC(0, DEFAULT_DIP_SETTINGS), true);
  assert.equal(isAuthenticOneCC(1, DEFAULT_DIP_SETTINGS), false);
  assert.equal(isAuthenticOneCC(0, { ...DEFAULT_DIP_SETTINGS, difficulty: 'novice' }), false);
  assert.equal(isAuthenticOneCC(0, { ...DEFAULT_DIP_SETTINGS, startIce: 4 }), false);
  assert.equal(isAuthenticOneCC(0, { ...DEFAULT_DIP_SETTINGS, autoDash: true }), false);
  assert.equal(isAuthenticOneCC(0, { ...DEFAULT_DIP_SETTINGS, difficulty: 'maniac' }), true);

  assert.equal(sanitizeDipSettings(undefined, false).visualFilter, 'clean');
  assert.equal(sanitizeDipSettings(undefined, true).visualFilter, 'crt');
  assert.equal(
    sanitizeDipSettings({ visualFilter: 'gameboy', startIce: 4, difficulty: 'maniac' }).visualFilter,
    'gameboy',
  );
  assert.equal(sanitizeDipSettings({ startIce: 99 as 3 }).startIce, 3);
});

test('Boss Rush, Caravan waves, and Practice config integrity', () => {
  assert.equal(BOSS_RUSH_ENCOUNTERS.length, 6);
  assert.equal(BOSS_RUSH_ENCOUNTERS[0].kind, 'midboss');
  assert.equal(BOSS_RUSH_ENCOUNTERS[5].kind, 'boss');
  assert.equal(BOSS_RUSH_ENCOUNTERS[5].bossKind, 'emperor-boss');

  const waves = buildCaravanWaves();
  assert.ok(waves.length >= 10);
  for (let i = 0; i < waves.length; i++) {
    assert.ok(waves[i].time < CARAVAN_BOSS_TIME_SEC);
    assert.ok(waves[i].time < CARAVAN_DURATION_SEC);
    if (i > 0) assert.ok(waves[i].time > waves[i - 1].time, 'caravan waves must be ascending');
    assert.ok(waves[i].spawn({ endlessLoop: 0 }).length > 0);
  }

  const pCfg = sanitizePracticeConfig({ stageIndex: 2, startAtBoss: true, weaponLv: 99 as 3, crew: ['mantis'] });
  assert.equal(pCfg.stageIndex, 2);
  assert.equal(pCfg.startAtBoss, true);
  assert.equal(pCfg.weaponLv, 3);
  assert.deepEqual(pCfg.crew, ['mantis']);
});

test('v1.2 storage migrates DIP from v1.1 crt boolean and ranks boss_rush by fastest clear time', () => {
  withMockStorage((store) => {
    store.set(
      'umiusi_gt_settings_v1',
      JSON.stringify({ lang: 'zh', crt: false, muted: false, volume: 0.7 }),
    );
    const s = loadSettings();
    assert.equal(s.dip.visualFilter, 'clean');
    assert.equal(s.crt, false);

    assert.equal(formatRunTime(142560), '02:22.56');

    const br = loadLeaderboard('boss_rush');
    assert.ok(br.length >= 3);
    assert.equal(br[0].clearTimeMs, 142500);

    const updatedBr = saveScore('boss_rush', {
      initials: 'ACE',
      score: 99000,
      arches: 6,
      rank: 'S',
      oneCC: true,
      stageReached: 6,
      date: '2026-12-24',
      difficulty: 'maniac',
      clearTimeMs: 118400,
    });
    assert.equal(updatedBr[0].initials, 'ACE');
    assert.equal(updatedBr[0].difficulty, 'maniac');
    assert.equal(qualifiesForBoard('boss_rush', 50000, 100000), true);

    const caravan = saveScore('caravan', {
      initials: 'CRV',
      score: 155000,
      arches: 16,
      rank: 'SSS',
      oneCC: true,
      stageReached: 1,
      date: '2026-12-24',
      difficulty: 'arcade',
    });
    assert.equal(caravan[0].initials, 'CRV');
  });
});

test('receiptCard includes Boss Rush clear time and difficulty row', () => {
  const model = buildReceiptLines({
    lang: 'en',
    mode: 'boss_rush',
    initials: 'ACE',
    score: 142000,
    arches: 6,
    rank: 'SSS',
    oneCC: true,
    maxCombo: 60,
    enemiesListed: 44,
    ly: 4.24,
    stageReached: 6,
    continuesUsed: 0,
    comboHistory: [1, 3, 6, 8],
    date: '2026-12-24',
    difficulty: 'maniac',
    clearTimeMs: 121450,
  });
  assert.ok(model.rows.some((r) => r.label === 'MODE' && r.value === 'BOSS RUSH'));
  assert.ok(model.rows.some((r) => r.label === 'DIFFICULTY' && r.value === 'MANIAC'));
  assert.ok(model.rows.some((r) => r.label === 'CLEAR TIME' && r.value === '02:01.45'));
});
