import assert from 'node:assert/strict';
import test from 'node:test';

import {
  INP_DASH,
  INP_DOWN,
  INP_FOCUS,
  INP_FORM,
  INP_LEFT,
  INP_RIGHT,
  INP_SUPER,
  INP_UP,
  PREFIX_V3,
  type ReplayHeader,
  type ReplayTickInput,
  decodeReplay,
  encodeReplay,
} from '../src/game/systems/replay.ts';
import {
  CABINET_THEMES,
  TROPHY_ORDER,
  type TrophyId,
  evaluateTrophies,
  isThemeUnlocked,
  sanitizeCabinetTheme,
} from '../src/game/systems/trophies.ts';
import { buildReceiptLines } from '../src/game/render/receiptCard.ts';
import { EN_DICT } from '../src/i18n/en.ts';
import { ZH_DICT } from '../src/i18n/zh.ts';

const ORIGINAL_16_TROPHIES: readonly TrophyId[] = [
  'first_launch',
  'proxima_clear',
  'one_cc',
  'rank_sss',
  'ipo_35',
  'fry_max',
  'overfizz_peak',
  'secret_hunter',
  'no_miss_stage',
  'zero_soda_clear',
  'lemon_cool',
  'boss_rush_clear',
  'caravan_100k',
  'daily_runner',
  'maniac_survivor',
  'full_crew',
];

const NEW_V2_TROPHIES: readonly TrophyId[] = [
  'return_tour_entry',
  'two_all_clear',
  'tlb_slayer',
  'drive_thru_dash',
  'heron_parry_20',
  'octopus_mark_15',
  'coop_tag_ipo',
  'coop_ice_rescue',
];

const FORBIDDEN_TERMS: readonly string[] = [
  '丰川',
  '祥子',
  'Sakiko',
  'Togawa',
  'Ave Mujica',
  'Oblivionis',
  'BanG Dream',
  'MyGO',
];

function assertTicksExact(
  actual: readonly ReplayTickInput[],
  expected: readonly ReplayTickInput[],
  checkP2 = false,
): void {
  assert.equal(actual.length, expected.length, 'tick count mismatch');
  for (let i = 0; i < expected.length; i++) {
    assert.equal(actual[i].mask, expected[i].mask, `P1 mask mismatch at tick ${i}`);
    if (expected[i].pointer) {
      assert.ok(actual[i].pointer, `expected P1 pointer at tick ${i}`);
      assert.ok(
        Math.abs(actual[i].pointer!.x - expected[i].pointer!.x) < 1e-9,
        `P1 pointer.x mismatch at tick ${i}`,
      );
      assert.ok(
        Math.abs(actual[i].pointer!.y - expected[i].pointer!.y) < 1e-9,
        `P1 pointer.y mismatch at tick ${i}`,
      );
    } else {
      assert.equal(actual[i].pointer, undefined, `unexpected P1 pointer at tick ${i}`);
    }
    if (checkP2) {
      assert.equal(
        actual[i].p2Mask ?? 0,
        expected[i].p2Mask ?? 0,
        `P2 mask mismatch at tick ${i}`,
      );
    } else {
      assert.equal(actual[i].p2Mask, undefined, `unexpected P2 mask at tick ${i}`);
    }
  }
}

function ptr(qx: number, qy: number): { x: number; y: number } {
  return { x: qx * 2.2, y: qy * 3.0 };
}

// ============================================================================
// 1. UGT3- Replay Codec
// ============================================================================

test('UGT3- roundtrips 1P v2.0 header and every tick losslessly', () => {
  const ticks: ReplayTickInput[] = [
    { mask: INP_RIGHT },
    { mask: INP_RIGHT },
    { mask: INP_UP | INP_RIGHT },
    { mask: INP_FOCUS | INP_DASH },
    { mask: INP_FORM },
    { mask: INP_SUPER },
    { mask: 0, pointer: ptr(100, 120) },
    { mask: 0, pointer: ptr(102, 120) },
    { mask: 0, pointer: ptr(104, 121) },
    { mask: INP_FOCUS, pointer: ptr(108, 123) },
    { mask: INP_DOWN | INP_LEFT },
    { mask: INP_DOWN | INP_LEFT },
  ];

  const header: ReplayHeader = {
    v: 3,
    mode: 'boss_rush',
    seed: 0x20261226,
    chassis: 'lemon',
    dip: {
      difficulty: 'maniac',
      startIce: 4,
      autoDash: true,
      alwaysHitbox: true,
      dynamicRank: false,
      visualFilter: 'halftone',
    },
    score: 1234567,
    rank: 'SSS',
    initials: 'V20',
    totalTicks: ticks.length,
    crewLoadout: ['heron', 'octopus', 'mantis', 'pufferfish'],
    loop2Policy: 'always',
    bossRushEx: true,
  };

  const code = encodeReplay(header, ticks);
  assert.ok(code.startsWith(PREFIX_V3), `expected UGT3- prefix, got ${code.slice(0, 8)}`);

  const decoded = decodeReplay(code);
  assert.ok(decoded !== null);
  assert.deepEqual(decoded!.header, {
    v: 3,
    mode: 'boss_rush',
    seed: 0x20261226,
    chassis: 'lemon',
    dip: {
      difficulty: 'maniac',
      startIce: 4,
      autoDash: true,
      alwaysHitbox: true,
      dynamicRank: false,
      visualFilter: 'halftone',
    },
    score: 1234567,
    rank: 'SSS',
    initials: 'V20',
    totalTicks: ticks.length,
    playerCount: 1,
    p2Chassis: 'classic',
    crewLoadout: ['heron', 'octopus', 'mantis', 'pufferfish'],
    loop2Policy: 'always',
    bossRushEx: true,
  });
  assertTicksExact(decoded!.ticks, ticks, false);
});

test('UGT3- encodes 600+ tick 2P co-op run compactly and decodes P1 (digital + pointer) and P2 losslessly', () => {
  const ticks: ReplayTickInput[] = [];
  const dirCycle = [
    INP_UP,
    INP_UP | INP_RIGHT,
    INP_RIGHT,
    INP_DOWN | INP_RIGHT,
    INP_DOWN,
    INP_DOWN | INP_LEFT,
    INP_LEFT,
    INP_UP | INP_LEFT,
  ];

  // 720 ticks mixing P1 digital runs, P1 pointer steering + actions, and independent P2 digital inputs
  for (let i = 0; i < 720; i++) {
    let p2Mask = dirCycle[Math.floor(i / 18) % dirCycle.length];
    if (i % 90 === 15) p2Mask |= INP_DASH;
    if (i % 150 === 45) p2Mask |= INP_FOCUS;
    if (i % 240 === 120) p2Mask |= INP_SUPER;
    if (i % 180 === 70) p2Mask |= INP_FORM;

    if (i >= 200 && i < 420) {
      const local = i - 200;
      const qx = Math.max(0, Math.min(255, 60 + Math.floor(local * 0.7)));
      const qy = Math.max(0, Math.min(255, 110 + Math.round(Math.sin(local / 12) * 35)));
      const ptrMask =
        local === 80 ? INP_FOCUS | INP_DASH : local === 160 ? INP_SUPER : 0;
      ticks.push({ mask: ptrMask, pointer: ptr(qx, qy), p2Mask });
    } else {
      let p1Mask = dirCycle[Math.floor(i / 24) % dirCycle.length];
      if (i % 60 === 10) p1Mask |= INP_DASH;
      if (i % 110 === 20) p1Mask |= INP_FOCUS;
      if (i % 300 === 50) p1Mask |= INP_SUPER;
      if (i === 520) p1Mask = 0;
      ticks.push({ mask: p1Mask, p2Mask });
    }
  }

  const header: ReplayHeader = {
    v: 3,
    mode: 'campaign',
    seed: 99887766,
    chassis: 'classic',
    dip: {
      difficulty: 'arcade',
      startIce: 3,
      autoDash: false,
      alwaysHitbox: false,
      dynamicRank: true,
      visualFilter: 'crt',
    },
    score: 2845000,
    rank: 'S',
    initials: 'C2P',
    totalTicks: ticks.length,
    playerCount: 2,
    p2Chassis: 'zero',
    crewLoadout: ['jellyfish', 'heron', 'octopus', 'pigeon'],
    loop2Policy: 'auto',
    bossRushEx: false,
  };

  const code = encodeReplay(header, ticks);
  assert.ok(code.startsWith('UGT3-'));
  assert.ok(
    code.length < 25000,
    `expected compact 2P UGT3- (<25000 chars), got ${code.length}`,
  );

  const decoded = decodeReplay(code);
  assert.ok(decoded !== null);
  assert.equal(decoded!.header.v, 3);
  assert.equal(decoded!.header.playerCount, 2);
  assert.equal(decoded!.header.p2Chassis, 'zero');
  assert.deepEqual(decoded!.header.crewLoadout, ['jellyfish', 'heron', 'octopus', 'pigeon']);
  assert.equal(decoded!.header.loop2Policy, 'auto');
  assert.equal(decoded!.header.bossRushEx, false);
  assert.equal(decoded!.header.totalTicks, ticks.length);
  assert.equal(decoded!.header.score, 2845000);
  assert.equal(decoded!.header.rank, 'S');
  assert.equal(decoded!.header.initials, 'C2P');
  assertTicksExact(decoded!.ticks, ticks, true);
});

test('UGT3- preserves dailyDate on daily replays', () => {
  const ticks: ReplayTickInput[] = [
    { mask: INP_UP, p2Mask: INP_DOWN },
    { mask: INP_UP, p2Mask: INP_DOWN },
    { mask: INP_LEFT | INP_FOCUS, p2Mask: INP_RIGHT | INP_DASH },
    { mask: INP_SUPER, p2Mask: INP_FORM },
  ];

  const code = encodeReplay(
    {
      v: 3,
      mode: 'daily',
      seed: 0x01020304,
      chassis: 'zero',
      dip: {
        difficulty: 'novice',
        startIce: 2,
        autoDash: true,
        alwaysHitbox: false,
        dynamicRank: true,
        visualFilter: 'gameboy',
      },
      dailyDate: '2026-12-26',
      score: 345678,
      rank: 'A',
      initials: 'DLY',
      totalTicks: ticks.length,
      playerCount: 2,
      p2Chassis: 'lemon',
      crewLoadout: ['pufferfish', 'heron', 'octopus', 'mantis'],
      loop2Policy: 'off',
      bossRushEx: false,
    },
    ticks,
  );

  assert.ok(code.startsWith('UGT3-'));
  const decoded = decodeReplay(code);
  assert.ok(decoded !== null);
  assert.equal(decoded!.header.mode, 'daily');
  assert.equal(decoded!.header.dailyDate, '2026-12-26');
  assert.equal(decoded!.header.p2Chassis, 'lemon');
  assert.deepEqual(decoded!.header.crewLoadout, ['pufferfish', 'heron', 'octopus', 'mantis']);
  assert.equal(decoded!.header.loop2Policy, 'off');
  assertTicksExact(decoded!.ticks, ticks, true);
});

test('decodeReplay safely returns null for malformed, truncated, or garbage UGT3- strings', () => {
  const valid = encodeReplay(
    {
      v: 3,
      mode: 'campaign',
      seed: 1234,
      chassis: 'classic',
      dip: {
        difficulty: 'arcade',
        startIce: 3,
        autoDash: false,
        alwaysHitbox: false,
        dynamicRank: true,
        visualFilter: 'clean',
      },
      score: 50000,
      rank: 'B',
      initials: 'BAD',
      totalTicks: 40,
      playerCount: 2,
      p2Chassis: 'zero',
      crewLoadout: ['heron', 'mantis', 'octopus', 'pufferfish'],
      loop2Policy: 'always',
      bossRushEx: false,
    },
    Array.from({ length: 40 }, (_, i) => ({
      mask: i % 2 === 0 ? INP_LEFT : INP_RIGHT,
      p2Mask: i % 3 === 0 ? INP_UP : INP_DOWN,
    })),
  );

  const malformedSamples = [
    'UGT3-',
    'UGT3-A',
    'UGT3-!!!invalid!!!',
    'UGT3-AAAAAAAAAAAAAAAA',
    'UGT3-________________',
    'UGT3-' + 'Z'.repeat(30000),
    valid.slice(0, 8),
    valid.slice(0, 16),
    // Daily flag set with truncated header
    'UGT3-gAAAmQAAAAAAAAAAA',
    // Invalid crew byte >= 1296
    'UGT3-AAAAfQAAAAAAAAAAAAA',
  ];

  for (const sample of malformedSamples) {
    assert.doesNotThrow(() => {
      assert.equal(decodeReplay(sample), null, `expected null for sample length=${sample.length}`);
    });
  }
});

test('decodeReplay rejects corrupted UGT3- packed crew bytes (>= 1296 or duplicate crew slots)', () => {
  const valid = encodeReplay(
    {
      v: 3,
      mode: 'campaign',
      seed: 1234,
      chassis: 'classic',
      dip: {
        difficulty: 'arcade',
        startIce: 3,
        autoDash: false,
        alwaysHitbox: false,
        dynamicRank: true,
        visualFilter: 'clean',
      },
      score: 50000,
      rank: 'B',
      initials: 'CRW',
      totalTicks: 12,
      playerCount: 1,
      p2Chassis: 'classic',
      crewLoadout: ['heron', 'octopus', 'mantis', 'pufferfish'],
      loop2Policy: 'auto',
      bossRushEx: false,
    },
    Array.from({ length: 12 }, (_, i) => ({ mask: i % 2 === 0 ? INP_LEFT : INP_RIGHT })),
  );

  const patchCrewPacked = (packed: number): string => {
    const bytes = Buffer.from(valid.slice(PREFIX_V3.length), 'base64url');
    bytes[3] = (packed >> 8) & 0xff;
    bytes[4] = packed & 0xff;
    return PREFIX_V3 + bytes.toString('base64url');
  };

  // Sanity check: patching to another valid 4-unique combo decodes properly
  const validPatched = ((1 * 6 + 2) * 6 + 3) * 6 + 5; // jellyfish, pufferfish, mantis, octopus
  const decodedValid = decodeReplay(patchCrewPacked(validPatched));
  assert.ok(decodedValid !== null);
  assert.deepEqual(decodedValid!.header.crewLoadout, ['jellyfish', 'pufferfish', 'mantis', 'octopus']);

  // Out-of-range packed crew (>= 1296)
  assert.equal(decodeReplay(patchCrewPacked(1296)), null);
  assert.equal(decodeReplay(patchCrewPacked(65535)), null);

  // Duplicate crew slot indices
  const dupFirstTwo = ((4 * 6 + 4) * 6 + 5) * 6 + 3;
  const dupEnds = ((0 * 6 + 2) * 6 + 3) * 6 + 0;
  assert.equal(decodeReplay(patchCrewPacked(dupFirstTwo)), null);
  assert.equal(decodeReplay(patchCrewPacked(dupEnds)), null);
});

test('classic v1.5 1P header without v2.0 fields still encodes as UGT2-', () => {
  const ticks: ReplayTickInput[] = [
    { mask: INP_UP },
    { mask: INP_UP | INP_RIGHT },
    { mask: INP_DASH },
  ];
  const code = encodeReplay(
    {
      v: 1,
      mode: 'campaign',
      seed: 424242,
      chassis: 'classic',
      dip: {
        difficulty: 'arcade',
        startIce: 3,
        autoDash: false,
        alwaysHitbox: false,
        dynamicRank: true,
        visualFilter: 'clean',
      },
      score: 12000,
      rank: 'C',
      initials: 'V15',
      totalTicks: ticks.length,
    },
    ticks,
  );
  assert.ok(code.startsWith('UGT2-'), `expected UGT2- prefix, got ${code.slice(0, 8)}`);
  const decoded = decodeReplay(code);
  assert.ok(decoded !== null);
  assert.equal(decoded!.header.v, 1);
  assertTicksExact(decoded!.ticks, ticks, false);
});

// ============================================================================
// 2. Trophies & Cabinet Themes
// ============================================================================

test('TROPHY_ORDER has 24 unique stamps preserving the original 16 at indices 0..15', () => {
  assert.equal(TROPHY_ORDER.length, 24);
  assert.equal(new Set(TROPHY_ORDER).size, 24);
  assert.deepEqual(TROPHY_ORDER.slice(0, 16), ORIGINAL_16_TROPHIES);
  for (const id of NEW_V2_TROPHIES) {
    assert.ok(
      TROPHY_ORDER.slice(16).includes(id),
      `expected new v2.0 stamp ${id} in TROPHY_ORDER[16..23]`,
    );
  }
});

test('CABINET_THEMES has 6 themes with exact unlock thresholds and sanitization', () => {
  assert.equal(CABINET_THEMES.length, 6);
  assert.deepEqual(
    CABINET_THEMES.map((t) => t.unlockAt),
    [0, 4, 8, 12, 16, 20],
  );
  assert.equal(new Set(CABINET_THEMES.map((t) => t.swatch)).size, 6);
  for (const theme of CABINET_THEMES) {
    assert.ok(theme.swatch.trim().length > 0, `expected non-empty swatch for ${theme.id}`);
  }

  assert.equal(isThemeUnlocked('drive_thru_neon', 15), false);
  assert.equal(isThemeUnlocked('drive_thru_neon', 16), true);
  assert.equal(isThemeUnlocked('solar_return_gold', 19), false);
  assert.equal(isThemeUnlocked('solar_return_gold', 20), true);

  for (const theme of CABINET_THEMES) {
    assert.equal(sanitizeCabinetTheme(theme.id), theme.id);
  }
  assert.equal(sanitizeCabinetTheme('invalid_theme'), 'candy');
  assert.equal(sanitizeCabinetTheme(null), 'candy');
  assert.equal(sanitizeCabinetTheme(123), 'candy');
});

test('evaluateTrophies gates all 8 new v2.0 stamps by threshold and ignores practice mode', () => {
  // Meets every single v2.0 threshold
  const allEarned = evaluateTrophies(
    {
      mode: 'campaign',
      victory: true,
      loopReached: 2,
      tlbDefeated: true,
      gateDashCount: 3,
      heronParryCount: 20,
      octopusMarkedKills: 15,
      tagSuperUsed: 1,
      iceRescueCount: 1,
    },
    new Set(),
  );
  for (const id of NEW_V2_TROPHIES) {
    assert.ok(allEarned.includes(id), `expected ${id} to be awarded at threshold`);
  }

  // Strictly below every v2.0 threshold
  const noneEarned = evaluateTrophies(
    {
      mode: 'campaign',
      victory: false,
      loopReached: 1,
      tlbDefeated: false,
      gateDashCount: 2,
      heronParryCount: 19,
      octopusMarkedKills: 14,
      tagSuperUsed: 0,
      iceRescueCount: 0,
    },
    new Set(),
  );
  for (const id of NEW_V2_TROPHIES) {
    assert.equal(noneEarned.includes(id), false, `did not expect ${id} below threshold`);
  }

  // Entering Loop 2 without victory grants return_tour_entry only, not two_all_clear
  const loop2NoWin = evaluateTrophies(
    { mode: 'campaign', victory: false, loopReached: 2 },
    new Set(),
  );
  assert.ok(loop2NoWin.includes('return_tour_entry'));
  assert.equal(loop2NoWin.includes('two_all_clear'), false);

  // Victory on Loop 1 grants neither return_tour_entry nor two_all_clear
  const loop1Win = evaluateTrophies(
    { mode: 'campaign', victory: true, loopReached: 1 },
    new Set(),
  );
  assert.equal(loop1Win.includes('return_tour_entry'), false);
  assert.equal(loop1Win.includes('two_all_clear'), false);

  // Practice mode never awards trophies even when every threshold is exceeded
  const practiceEarned = evaluateTrophies(
    {
      runStarted: true,
      mode: 'practice',
      victory: true,
      oneCC: true,
      rank: 'SSS',
      loopReached: 2,
      tlbDefeated: true,
      gateDashCount: 99,
      heronParryCount: 99,
      octopusMarkedKills: 99,
      tagSuperUsed: 9,
      iceRescueCount: 9,
    },
    new Set(),
  );
  assert.deepEqual(practiceEarned, []);
});

test('ZH and EN dictionaries cover all 24 trophies and 6 themes without forbidden terms', () => {
  for (const [label, dict] of [
    ['ZH_DICT', ZH_DICT],
    ['EN_DICT', EN_DICT],
  ] as const) {
    assert.equal(Object.keys(dict.v15.trophies).length, 24, `${label} trophy entry count`);
    for (const id of TROPHY_ORDER) {
      const entry = dict.v15.trophies[id];
      assert.ok(entry, `${label} missing trophy ${id}`);
      assert.ok(entry.name.trim().length > 0, `${label} empty trophy name for ${id}`);
      assert.ok(entry.desc.trim().length > 0, `${label} empty trophy desc for ${id}`);
    }

    assert.equal(Object.keys(dict.v15.themeNames).length, 6, `${label} themeNames count`);
    for (const theme of CABINET_THEMES) {
      const name = dict.v15.themeNames[theme.id];
      assert.ok(
        typeof name === 'string' && name.trim().length > 0,
        `${label} missing/empty theme name for ${theme.id}`,
      );
    }

    const serialized = JSON.stringify(dict).toLowerCase();
    for (const term of FORBIDDEN_TERMS) {
      assert.equal(
        serialized.includes(term.toLowerCase()),
        false,
        `${label} must not contain forbidden term "${term}"`,
      );
    }
  }
});

// ============================================================================
// 3. v2.0 Thermal Receipt Card
// ============================================================================

test('buildReceiptLines renders 2-ALL★ TLB clear tier, dawn banner, and seals in ZH and EN', () => {
  const base = {
    mode: 'campaign',
    initials: 'TLB',
    score: 4240000,
    arches: 24,
    rank: 'SSS' as const,
    victory: true,
    maxCombo: 120,
    enemiesListed: 310,
    ly: 0.0,
    stageReached: 4,
    date: '2026-12-26',
    allClearBadge: '2-ALL★' as const,
  };

  const zh1cc = buildReceiptLines({ ...base, lang: 'zh', oneCC: true, continuesUsed: 0 });
  assert.ok(zh1cc.rows.some((r) => r.label === '周目达成' && r.value === '2-ALL★'));
  assert.ok(zh1cc.statusBanner.includes('黎明凯旋'));
  assert.equal(zh1cc.statusClear, true);
  assert.ok(zh1cc.oneCCSeal.includes('2-ALL★'));
  assert.ok(zh1cc.oneCCSeal.includes('1CC'));

  const zhCont = buildReceiptLines({ ...base, lang: 'zh', oneCC: false, continuesUsed: 2 });
  assert.ok(zhCont.rows.some((r) => r.label === '周目达成' && r.value === '2-ALL★'));
  assert.ok(zhCont.statusBanner.includes('黎明凯旋'));
  assert.ok(zhCont.oneCCSeal.includes('2-ALL★'));
  assert.equal(zhCont.oneCCSeal.includes('1CC'), false);

  const en1cc = buildReceiptLines({ ...base, lang: 'en', oneCC: true, continuesUsed: 0 });
  assert.ok(en1cc.rows.some((r) => r.label === 'CLEAR TIER' && r.value === '2-ALL★'));
  assert.ok(en1cc.statusBanner.includes('GRAND RETURN CLEAR'));
  assert.equal(en1cc.statusClear, true);
  assert.ok(en1cc.oneCCSeal.includes('2-ALL★'));
  assert.ok(en1cc.oneCCSeal.includes('1CC'));

  const enCont = buildReceiptLines({ ...base, lang: 'en', oneCC: false, continuesUsed: 1 });
  assert.ok(enCont.rows.some((r) => r.label === 'CLEAR TIER' && r.value === '2-ALL★'));
  assert.ok(enCont.statusBanner.includes('GRAND RETURN CLEAR'));
  assert.ok(enCont.oneCCSeal.includes('2-ALL★'));
  assert.equal(enCont.oneCCSeal.includes('1CC'), false);
});

test('buildReceiptLines renders 2-ALL clear without TLB in ZH and EN', () => {
  const base = {
    mode: 'campaign',
    initials: 'RET',
    score: 2100000,
    arches: 18,
    rank: 'S' as const,
    victory: true,
    oneCC: false,
    continuesUsed: 1,
    maxCombo: 85,
    enemiesListed: 205,
    ly: 0.5,
    stageReached: 4,
    date: '2026-12-26',
    allClearBadge: '2-ALL' as const,
  };

  const zh = buildReceiptLines({ ...base, lang: 'zh' });
  assert.ok(zh.rows.some((r) => r.label === '周目达成' && r.value === '2-ALL'));
  assert.ok(zh.statusBanner.includes('2-ALL'));
  assert.ok(zh.oneCCSeal.includes('2-ALL'));
  assert.ok(zh.oneCCSeal.includes('CLEAR ★'));
  assert.equal(zh.oneCCSeal.includes('2-ALL★'), false);

  const en = buildReceiptLines({ ...base, lang: 'en' });
  assert.ok(en.rows.some((r) => r.label === 'CLEAR TIER' && r.value === '2-ALL'));
  assert.ok(en.statusBanner.includes('2-ALL'));
  assert.ok(en.oneCCSeal.includes('2-ALL'));
  assert.equal(en.oneCCSeal.includes('2-ALL★'), false);
});

test('buildReceiptLines renders 2P CO-OP Boss Rush EX with split scores and v2.0 squad labels', () => {
  const base = {
    mode: 'boss_rush',
    initials: 'DUO',
    score: 222221,
    arches: 12,
    rank: 'S' as const,
    oneCC: true,
    victory: true,
    maxCombo: 64,
    enemiesListed: 8,
    ly: 4.24,
    stageReached: 4,
    continuesUsed: 0,
    date: '2026-12-26',
    coopActive: true,
    p1Score: 123456,
    p2Score: 98765,
    chassis: 'lemon',
    p2Chassis: 'zero',
    bossRushEx: true,
    activeCrew: ['pigeon', 'heron', 'mantis', 'octopus'],
  };

  const en = buildReceiptLines({ ...base, lang: 'en' });
  assert.ok(
    en.rows.some((r) => r.label === 'MODE' && r.value === 'BOSS RUSH EX (8) (2P CO-OP)'),
  );
  assert.ok(
    en.rows.some((r) => r.label === 'COLA ICE' && r.value === '1P LEMON / 2P ZERO COLA'),
  );
  assert.ok(
    en.rows.some((r) => r.label === '2P SPLIT' && r.value === '1P 123,456 / 2P 98,765'),
  );
  assert.ok(en.rows.some((r) => r.label === 'SQUAD' && r.value === 'PIG · HRN · MTS · OCT'));

  const zh = buildReceiptLines({ ...base, lang: 'zh' });
  assert.ok(
    zh.rows.some((r) => r.label === '机台模式' && r.value === '首领连战 EX (8战) (2P 双打)'),
  );
  assert.ok(
    zh.rows.some((r) => r.label === '可乐冰底盘' && r.value === '1P 海盐柠檬 / 2P 零度苏打'),
  );
  assert.ok(
    zh.rows.some((r) => r.label === '双打贡献' && r.value === '1P 123,456 / 2P 98,765'),
  );
  assert.ok(zh.rows.some((r) => r.label === '出战伙伴' && r.value === '鸽子 · 夜鹭 · 皮皮虾 · 蓝环'));
});
