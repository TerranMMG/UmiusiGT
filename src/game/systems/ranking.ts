import type { RankGrade } from '../../i18n/types.ts';
import type { GameMode } from '../types.ts';

export interface FinalRankInput {
  mode: GameMode;
  victory: boolean;
  oneCC: boolean;
  score: number;
  arches: number;
  stageReached: number;
  endlessLoop: number;
  bossRushStep: number;
  ly: number;
  continuesUsed: number;
  playTimeSec: number;
}

export interface StageGradeInput {
  stageHits: number;
  continuesUsedInStage: number;
  stageArches: number;
  stageScore: number;
}

/**
 * Calibrated, mode-aware, completion-gated final rank computation.
 * Removes unearned starter ice/1CC padding so short or failed runs never earn S/SSS.
 */
export function computeFinalRank(input: FinalRankInput): RankGrade {
  const effectiveScore = Math.max(0, Math.floor(input.score)) + Math.max(0, input.arches) * 1500;
  const { mode, victory, oneCC, stageReached, endlessLoop, bossRushStep, playTimeSec } = input;

  if (mode === 'campaign') {
    if (victory && oneCC && effectiveScore >= 1_500_000) return 'SSS';
    if (victory && effectiveScore >= 850_000) return 'S';
    if (victory && effectiveScore >= 450_000) return 'A';
    if (victory || (!victory && stageReached >= 3 && effectiveScore >= 400_000)) return 'B';
    if (
      !victory &&
      ((stageReached >= 2 && effectiveScore >= 150_000) ||
        (playTimeSec >= 30 && effectiveScore >= 260_000))
    ) {
      return 'C';
    }
    return 'D';
  }

  if (mode === 'daily') {
    if (victory && oneCC && effectiveScore >= 520_000) return 'SSS';
    if (victory && effectiveScore >= 300_000) return 'S';
    if (victory && effectiveScore >= 160_000) return 'A';
    if (victory || (!victory && playTimeSec >= 35 && effectiveScore >= 140_000)) return 'B';
    if (playTimeSec >= 20 && effectiveScore >= 55_000) return 'C';
    return 'D';
  }

  if (mode === 'caravan') {
    if (victory && oneCC && effectiveScore >= 500_000) return 'SSS';
    if (victory && effectiveScore >= 280_000) return 'S';
    if (victory && effectiveScore >= 150_000) return 'A';
    if (victory || (!victory && playTimeSec >= 45 && effectiveScore >= 120_000)) return 'B';
    if (playTimeSec >= 20 && effectiveScore >= 45_000) return 'C';
    return 'D';
  }

  if (mode === 'boss_rush') {
    if (victory && oneCC && effectiveScore >= 600_000) return 'SSS';
    if (victory && effectiveScore >= 360_000) return 'S';
    if (victory) return 'A';
    if (!victory && bossRushStep >= 4 && effectiveScore >= 180_000) return 'B';
    if (!victory && bossRushStep >= 2 && effectiveScore >= 70_000) return 'C';
    return 'D';
  }

  if (mode === 'endless') {
    if (oneCC && endlessLoop >= 1 && effectiveScore >= 1_800_000) return 'SSS';
    if ((endlessLoop >= 1 || stageReached >= 3) && effectiveScore >= 950_000) return 'S';
    if (stageReached >= 2 && effectiveScore >= 480_000) return 'A';
    if (playTimeSec >= 40 && effectiveScore >= 220_000) return 'B';
    if (playTimeSec >= 20 && effectiveScore >= 85_000) return 'C';
    return 'D';
  }

  // Practice mode
  if (victory && oneCC && effectiveScore >= 400_000) return 'SSS';
  if (victory && effectiveScore >= 220_000) return 'S';
  if (victory && effectiveScore >= 110_000) return 'A';
  if (victory || effectiveScore >= 90_000) return 'B';
  if (effectiveScore >= 35_000) return 'C';
  return 'D';
}

/**
 * Calibrated per-stage clear grade requiring zero hits, zero continues, and solid output for S.
 */
export function computeStageGrade(input: StageGradeInput): 'S' | 'A' | 'B' | 'C' {
  if (
    input.continuesUsedInStage === 0 &&
    input.stageHits === 0 &&
    (input.stageArches >= 2 || input.stageScore >= 120_000)
  ) {
    return 'S';
  }
  if (input.continuesUsedInStage === 0 && input.stageHits <= 1) return 'A';
  if (input.continuesUsedInStage === 0 && input.stageHits <= 3) return 'B';
  return 'C';
}
