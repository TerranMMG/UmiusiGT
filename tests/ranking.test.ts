import assert from 'node:assert/strict';
import test from 'node:test';
import { computeFinalRank, computeStageGrade } from '../src/game/systems/ranking.ts';

test('early Stage 1 deaths always receive D even with inflated points and 0 continues', () => {
  const rank = computeFinalRank({
    mode: 'campaign',
    victory: false,
    oneCC: false,
    score: 120_000,
    arches: 2,
    stageReached: 1,
    endlessLoop: 0,
    bossRushStep: 0,
    ly: 0.45,
    continuesUsed: 0,
    playTimeSec: 15,
  });
  assert.equal(rank, 'D');

  const dailyQuick = computeFinalRank({
    mode: 'daily',
    victory: false,
    oneCC: false,
    score: 95_000,
    arches: 3,
    stageReached: 1,
    endlessLoop: 0,
    bossRushStep: 0,
    ly: 0.6,
    continuesUsed: 0,
    playTimeSec: 14,
  });
  assert.equal(dailyQuick, 'D');
});

test('non-victory runs in Campaign, Daily, Boss Rush, and Caravan never receive S or SSS', () => {
  for (const mode of ['campaign', 'daily', 'boss_rush', 'caravan'] as const) {
    const rank = computeFinalRank({
      mode,
      victory: false,
      oneCC: false,
      score: 2_500_000,
      arches: 40,
      stageReached: 3,
      endlessLoop: 0,
      bossRushStep: 5,
      ly: 4.1,
      continuesUsed: 0,
      playTimeSec: 118,
    });
    assert.notEqual(rank, 'S', `${mode} failed run must not get S`);
    assert.notEqual(rank, 'SSS', `${mode} failed run must not get SSS`);
    assert.equal(rank, 'B');
  }
});

test('campaign victory tiers scale cleanly from B to SSS based on score and 1CC', () => {
  const base = {
    mode: 'campaign' as const,
    victory: true,
    arches: 10,
    stageReached: 3,
    endlessLoop: 0,
    bossRushStep: 0,
    ly: 4.24,
    playTimeSec: 210,
  };

  assert.equal(computeFinalRank({ ...base, oneCC: false, score: 250_000, continuesUsed: 2 }), 'B');
  assert.equal(computeFinalRank({ ...base, oneCC: false, score: 500_000, continuesUsed: 1 }), 'A');
  assert.equal(computeFinalRank({ ...base, oneCC: false, score: 900_000, continuesUsed: 1 }), 'S');
  assert.equal(computeFinalRank({ ...base, oneCC: false, score: 1_800_000, continuesUsed: 1 }), 'S');
  assert.equal(computeFinalRank({ ...base, oneCC: true, score: 1_550_000, continuesUsed: 0 }), 'SSS');
});

test('endless rank gates SSS behind loop 1+ and 1CC', () => {
  assert.equal(
    computeFinalRank({
      mode: 'endless',
      victory: false,
      oneCC: true,
      score: 1_900_000,
      arches: 30,
      stageReached: 3,
      endlessLoop: 0,
      bossRushStep: 0,
      ly: 4.0,
      continuesUsed: 0,
      playTimeSec: 180,
    }),
    'S',
  );
  assert.equal(
    computeFinalRank({
      mode: 'endless',
      victory: false,
      oneCC: true,
      score: 1_900_000,
      arches: 35,
      stageReached: 5,
      endlessLoop: 1,
      bossRushStep: 0,
      ly: 6.4,
      continuesUsed: 0,
      playTimeSec: 320,
    }),
    'SSS',
  );
});

test('computeStageGrade requires zero hits, zero continues, and solid arches/score for S', () => {
  assert.equal(
    computeStageGrade({ stageHits: 0, continuesUsedInStage: 0, stageArches: 2, stageScore: 40_000 }),
    'S',
  );
  assert.equal(
    computeStageGrade({ stageHits: 0, continuesUsedInStage: 0, stageArches: 0, stageScore: 130_000 }),
    'S',
  );
  assert.equal(
    computeStageGrade({ stageHits: 0, continuesUsedInStage: 0, stageArches: 1, stageScore: 60_000 }),
    'A',
  );
  assert.equal(
    computeStageGrade({ stageHits: 1, continuesUsedInStage: 0, stageArches: 4, stageScore: 180_000 }),
    'A',
  );
  assert.equal(
    computeStageGrade({ stageHits: 3, continuesUsedInStage: 0, stageArches: 4, stageScore: 180_000 }),
    'B',
  );
  assert.equal(
    computeStageGrade({ stageHits: 0, continuesUsedInStage: 1, stageArches: 4, stageScore: 180_000 }),
    'C',
  );
});
