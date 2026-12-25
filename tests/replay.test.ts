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
  type ReplayTickInput,
  decodeReplay,
  encodeReplay,
} from '../src/game/systems/replay.ts';

// Real 12,152-tick Endless replay shared by user (2,932 chars in legacy UGT1 format)
const REAL_USER_UGT1 =
  'UGT1-APh7InYiOjEsIm1vZGUiOiJlbmRsZXNzIiwic2VlZCI6NDEwMjE0NDEwOCwiY2hhc3NpcyI6ImNsYXNzaWMiLCJkaXAiOnsiZGlmZmljdWx0eSI6ImFyY2FkZSIsInN0YXJ0SWNlIjozLCJhdXRvRGFzaCI6ZmFsc2UsImFsd2F5c0hpdGJveCI6ZmFsc2UsImR5bmFtaWNSYW5rIjp0cnVlLCJ2aXN1YWxGaWx0ZXIiOiJjbGVhbiJ9LCJzY29yZSI6MjkxOTQ4NywicmFuayI6IlMiLCJpbml0aWFscyI6IlVNSSIsInRvdGFsVGlja3MiOjEyMTUyfX8AfwB_ADMABAgJAAcEBQUAAQIFGQQBBgUCAQodCAIAFAQKBSQBCgkRCCIKFwgAAAQEEgU2BAEGAgIFCgICFQoLCAMEFQUBBAQAEAgACgQCCAAWAQAFEwQKAhMKLQgCABQBAQUlBAUGFAIECicIAQkEASUFCwQhBgECBQoUCDAJAQgCAAgEQgYCAgEABwgeCQMBfwBQAAIBCAUIBAgGCQISCh4IAQAMAQkFAAQIAICznYC0m4C0mYC1l4C2lYC2koC3kIC3joC4jIC5ioC5iIC6hYC6g4C7gYC7f4C8fYC9e4C9eYC-doC-dIC_coC8coC6coC3coC1coCycoCvcoCtcoCqcoCncoClcoCicoCgcoCdcoCacoCYcoCVcoCTcoCQcoCNcoCLcoCIcoCGcoCDcoCAcoB-coB7coB4coB6cIB8boB-bYB_a4CBaYCDZ4CEZYCGY4CIYoCKYYCNYYCOZICOZoCNaICMaoCMbICLboCKcICJc4CIdYCId4CHeYCGe4CGfYCFf4CEgoCDhICDhoCCiICBioCAjICAjoB_kIB-k4B9lYB7l4B6mYB5m4B3nIB1noB0oIByooBwo4BtpYBrpoBpqIBmqYBkqoBirIBfrYBdroBasIBYsYBVsoBTs4BQtIBNtYBKtYBHtoBEtoBCt4A_t4A8uIA5uYA3uoA3uoA3uoA5u4A8u4A_u4BCu4BFu4BIu4BLuoBOuoBRuoBUuYBXuYBauIBduIBgt4Bjt4Bmt4BptoBstoBvtYBytYB1tIB4tIB7tIB-s4CBs4CEs4CGsoCJsoCMsoCPsYCSsYCVsYCYsICbsICesIChsICkr4Cnr4Cqr4CtroCwroCzroCzroCzroCzroCzroCzroCzroCzroCzroCwroCuroCrroCproCmroCkrICiq4CgqoCfqICdp4CbpoCZpICXo4CXoYCXn4CXnYCXm4CXmYCYl4CZlYCak4CbkYCcj4CdjYCei4CfiYCghoChhICigoCjgICjfoCkfICleoCmeICndoCodICpcYCqb4CrbYCsa4CtaYCuZ4CvZYCwYwgAAAQ5BgACNQAoCAkAGQR_AAoAHwQFAD0IAAACASoFCwQHBgsCbgoDAggABARfBQABPggBAAwEPgYAAgoAQQgCAAUEIAULBA0GCgIGCAIAEwESBRsEAQAqCAoAAgIOCgECBAAKBAUFCwEDAAcEHAYAAhAKKwgKCRABAgUEBAkFCAEHBRAEBwYBAiYKAQICBi0EAwABAQgJNQgTBAAADAEUABEFAQEACQ8IAgoGAkIGAwQCAAYIEwofCAAEVwUBBAIAKwh_AAsAAAIhBgUEBgUqAQgABAgCChUIAgoPAh0KBAgEBC4FAAEBCQcIAwoNAgUGHQQBACAIAwA-BQQEAQAACD8KBAIVBggEBQAoCAEJGQECABkEBgAKCAwADAQFBgwCLwoFAgAADwQpBQoEAQYDAikKAQIPADgIEQBcBBYABwQGBRYBAQANCBIADQEBCRYIBAoXAggKCggBAAUEFQUMBAcGCAILCgwIBAACBBcFBAQDABcIBAoAAhcGCAIKCgwIAwAaAQ4FAAEDCQ4IAAAIBAUGIgIEChUIDAkdAQQFNAQHAAcEAwAACCQKAgINAAsEBgYDAgIKCAgFAAgEBQUMAQgJFQgBCgcCCgYOBAUFEwEECRMIAQADBAkGCQIQCicIAQkAASwFDgQIBgECDAoBAggGGgQGABQIBAkFAQ0FAQEACQYIAgoJAgUKAAJ_AD0AAAEICQMICQADBAYGAgIBCggIAQACBAgFBgEBAAkEBAYIAgoKEAgDBBIFCAQFBgQCBwopCBkJAAEUBQgEBwYUAgQGIAQEACkIAgAYBAAACAgBCRkBBwUQBAQGBgIaCgECAAYSBAYFFAENABYCAwoSCAAABQQPAC4IAAACBAMFEAEBBUMEAwYBAhcKJggAAAcEBwABBCMFGAQBBREBCgAAAikKOwgAAAEEQAUHBAQGEgIICiIIAABFBCYAPAgAACcEAABGCAAACQQOBgQCEQoAAgAGMQQDAB8IAwkDARcFJgQHBQUBCgk9CAEKBQIrBgIEAgAQCBQJAAELBTUEBgAyCAAAAgQqBgACBQoOCAAAAwQpCAMJAQEYBQMBCgkAAQcFDQRCBhMEAQUVAQIJOwh_AD4AAwQuBgECAgoJCAEAHAQIBRABAgkVCAMKDAIhCg4IBwkEAQ0JAAEFBVIEAwBaCH8AIwBIBAoACAhJAAECLgoKCAUJHQEFBTUEAQAXCAMKDgIeChMIAAkcAUkFCAQbBgACQwoNCAEAAAQQBTQEAABECAEACgQOBRcEAwAKCAUKBQIQCgkIBAkDASsFDgQIBgICJQoiCAQJAAEeBRIEEgYEAgcKFAgBAB4EAgA7CAMAAgQSBQsEFAYNBAIAEwgAAA0EAAAQCAAACgQTCAAAAgEBBQsEAwANAQAADQQUBgICGgoQCAMJHgEGBSoEAQAzCCUKAQIABjEEEAUFAQQJNAgBAD8EAwBPCAEARQQHBgMCWAoCCAEACQRCBRABBQkXCAEKBAIiBgkCIAoHCAEJMgEQCRQBDQA';

function assertTicksEqual(actual: ReplayTickInput[], expected: ReplayTickInput[]): void {
  assert.equal(actual.length, expected.length);
  for (let i = 0; i < expected.length; i++) {
    assert.equal(actual[i].mask, expected[i].mask, `mask mismatch at tick ${i}`);
    if (expected[i].pointer) {
      assert.ok(actual[i].pointer, `expected pointer at tick ${i}`);
      assert.ok(Math.abs(actual[i].pointer!.x - expected[i].pointer!.x) < 1e-9, `px mismatch at tick ${i}`);
      assert.ok(Math.abs(actual[i].pointer!.y - expected[i].pointer!.y) < 1e-9, `py mismatch at tick ${i}`);
    } else {
      assert.equal(actual[i].pointer, undefined, `unexpected pointer at tick ${i}`);
    }
  }
}

test('UGT1 legacy replay decodes and re-encodes as compact lossless UGT2 (<960 chars)', () => {
  const legacy = decodeReplay(REAL_USER_UGT1);
  assert.ok(legacy !== null);
  assert.equal(legacy!.header.mode, 'endless');
  assert.equal(legacy!.header.seed, 4102144108);
  assert.equal(legacy!.header.score, 2919487);
  assert.equal(legacy!.header.rank, 'S');
  assert.equal(legacy!.header.initials, 'UMI');
  assert.equal(legacy!.ticks.length, 12152);

  const compact = encodeReplay(legacy!.header, legacy!.ticks);
  assert.ok(compact.startsWith('UGT2-'));
  assert.ok(
    compact.length < 960,
    `Expected UGT2 < 960 chars (was ${REAL_USER_UGT1.length} in UGT1), got ${compact.length}`,
  );

  const decoded = decodeReplay(compact);
  assert.ok(decoded !== null);
  assert.deepEqual(decoded!.header, legacy!.header);
  assertTicksEqual(decoded!.ticks, legacy!.ticks);
});

test('UGT2 preserves Daily headers, all DIP flags, and 1/2/3-char initials', () => {
  const cases = [
    {
      initials: 'A',
      difficulty: 'novice' as const,
      startIce: 2 as const,
      autoDash: true,
      alwaysHitbox: true,
      dynamicRank: false,
      visualFilter: 'gameboy' as const,
      dailyDate: '2026-12-25',
    },
    {
      initials: 'Z9',
      difficulty: 'arcade' as const,
      startIce: 3 as const,
      autoDash: false,
      alwaysHitbox: true,
      dynamicRank: true,
      visualFilter: 'halftone' as const,
      dailyDate: '2030-01-02',
    },
    {
      initials: '90K',
      difficulty: 'maniac' as const,
      startIce: 4 as const,
      autoDash: true,
      alwaysHitbox: false,
      dynamicRank: false,
      visualFilter: 'crt' as const,
      dailyDate: '2025-07-04',
    },
  ];

  const ticks: ReplayTickInput[] = [
    { mask: INP_LEFT },
    { mask: INP_LEFT },
    { mask: INP_UP | INP_LEFT },
    { mask: INP_DOWN | INP_RIGHT },
  ];

  for (const c of cases) {
    const code = encodeReplay(
      {
        v: 1,
        mode: 'daily',
        seed: 0xdeadbeef,
        chassis: 'lemon',
        dip: {
          difficulty: c.difficulty,
          startIce: c.startIce,
          autoDash: c.autoDash,
          alwaysHitbox: c.alwaysHitbox,
          dynamicRank: c.dynamicRank,
          visualFilter: c.visualFilter,
        },
        dailyDate: c.dailyDate,
        score: 0xffffffff,
        rank: 'SSS',
        initials: c.initials,
        totalTicks: ticks.length,
      },
      ticks,
    );
    assert.ok(code.startsWith('UGT2-'));
    const decoded = decodeReplay(code);
    assert.ok(decoded !== null);
    assert.equal(decoded!.header.initials, c.initials);
    assert.equal(decoded!.header.dailyDate, c.dailyDate);
    assert.equal(decoded!.header.score, 0xffffffff);
    assert.deepEqual(decoded!.header.dip, {
      difficulty: c.difficulty,
      startIce: c.startIce,
      autoDash: c.autoDash,
      alwaysHitbox: c.alwaysHitbox,
      dynamicRank: c.dynamicRank,
      visualFilter: c.visualFilter,
    });
    assertTicksEqual(decoded!.ticks, ticks);
  }
});

test('UGT2 handles pointer holds, smooth velocity, small/medium deltas, teleports, and actions', () => {
  const ticks: ReplayTickInput[] = [
    // Stationary anchor + hold
    { mask: 0, pointer: { x: 100 * 2.2, y: 120 * 3.0 } },
    { mask: 0, pointer: { x: 100 * 2.2, y: 120 * 3.0 } },
    { mask: 0, pointer: { x: 100 * 2.2, y: 120 * 3.0 } },
    // Small 2nd-order delta then constant velocity run
    { mask: 0, pointer: { x: 101 * 2.2, y: 120 * 3.0 } },
    { mask: 0, pointer: { x: 102 * 2.2, y: 120 * 3.0 } },
    { mask: 0, pointer: { x: 103 * 2.2, y: 120 * 3.0 } },
    { mask: 0, pointer: { x: 104 * 2.2, y: 120 * 3.0 } },
    // Medium 2nd-order delta (|ddx|=5, |ddy|=6)
    { mask: 0, pointer: { x: 110 * 2.2, y: 126 * 3.0 } },
    // Huge teleport anchor + action bits
    { mask: INP_FOCUS | INP_DASH | INP_SUPER, pointer: { x: 20 * 2.2, y: 200 * 3.0 } },
    // Exit pointer back to digital
    { mask: INP_UP | INP_RIGHT },
    { mask: INP_UP | INP_RIGHT },
    // Re-enter pointer with action bits
    { mask: INP_FOCUS, pointer: { x: 180 * 2.2, y: 150 * 3.0 } },
    { mask: 0, pointer: { x: 181 * 2.2, y: 149 * 3.0 } },
  ];
  const code = encodeReplay(
    {
      v: 1,
      mode: 'boss_rush',
      seed: 12345,
      chassis: 'zero',
      dip: {
        difficulty: 'arcade',
        startIce: 3,
        autoDash: false,
        alwaysHitbox: false,
        dynamicRank: true,
        visualFilter: 'clean',
      },
      score: 42000,
      rank: 'A',
      initials: 'PTR',
      totalTicks: ticks.length,
    },
    ticks,
  );
  const decoded = decodeReplay(code);
  assert.ok(decoded !== null);
  assertTicksEqual(decoded!.ticks, ticks);
});

test('UGT2 handles single-tick, long 2500-tick hold, and literal action masks', () => {
  const single: ReplayTickInput[] = [{ mask: INP_FORM | INP_DASH | INP_SUPER }];
  const singleCode = encodeReplay(
    {
      v: 1,
      mode: 'campaign',
      seed: 1,
      chassis: 'classic',
      dip: {
        difficulty: 'arcade',
        startIce: 3,
        autoDash: false,
        alwaysHitbox: false,
        dynamicRank: true,
        visualFilter: 'clean',
      },
      score: 0,
      rank: 'D',
      initials: 'ONE',
      totalTicks: 1,
    },
    single,
  );
  const singleDecoded = decodeReplay(singleCode);
  assert.ok(singleDecoded !== null);
  assertTicksEqual(singleDecoded!.ticks, single);

  const longRun: ReplayTickInput[] = [
    ...Array.from({ length: 2500 }, () => ({ mask: 0 })),
    { mask: INP_DOWN | INP_LEFT | INP_FOCUS },
    { mask: INP_DASH },
  ];
  const longCode = encodeReplay(
    {
      v: 1,
      mode: 'caravan',
      seed: 777,
      chassis: 'classic',
      dip: {
        difficulty: 'arcade',
        startIce: 3,
        autoDash: false,
        alwaysHitbox: false,
        dynamicRank: true,
        visualFilter: 'clean',
      },
      score: 99999,
      rank: 'B',
      initials: 'LNG',
      totalTicks: longRun.length,
    },
    longRun,
  );
  assert.ok(longCode.length < 60, `Expected ultra-compact long hold, got ${longCode.length}`);
  const longDecoded = decodeReplay(longCode);
  assert.ok(longDecoded !== null);
  assertTicksEqual(longDecoded!.ticks, longRun);
});

test('decodeReplay safely rejects malformed, truncated, and corrupt UGT2/UGT1 strings', () => {
  const samples = [
    '',
    'INVALID',
    'UGT1-',
    'UGT1-!!!bad!!!',
    'UGT2-',
    'UGT2-A',
    'UGT2-!!!bad!!!',
    'UGT2-AAAAAAAAAAAA',
    'UGT2-______________',
    'UGT2-' + 'A'.repeat(20000),
    REAL_USER_UGT1.slice(0, 40),
  ];
  for (const s of samples) {
    assert.equal(decodeReplay(s), null, `Expected null for malformed input length=${s.length}`);
  }

  // Truncated valid UGT2 code
  const valid = encodeReplay(
    {
      v: 1,
      mode: 'campaign',
      seed: 42,
      chassis: 'classic',
      dip: {
        difficulty: 'arcade',
        startIce: 3,
        autoDash: false,
        alwaysHitbox: false,
        dynamicRank: true,
        visualFilter: 'clean',
      },
      score: 100,
      rank: 'C',
      initials: 'FUZ',
      totalTicks: 50,
    },
    Array.from({ length: 50 }, (_, idx) => ({ mask: idx % 2 === 0 ? INP_LEFT : INP_RIGHT })),
  );
  assert.equal(decodeReplay(valid.slice(0, 12)), null);
});
