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
  loopReached?: 1 | 2;
  tlbDefeated?: boolean;
  coopMode?: boolean;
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
  const effectiveScore = Math.max(0, Math.floor(input.score)) + Math.max(0, input.arches) * 2500;
  const { mode, victory, oneCC, stageReached, endlessLoop, bossRushStep, playTimeSec, continuesUsed } = input;

  if (mode === 'campaign') {
    if (victory && input.tlbDefeated && oneCC) return 'SSS';
    if (victory && oneCC && effectiveScore >= 850_000) return 'SSS';
    if (victory && ((oneCC && effectiveScore >= 420_000) || effectiveScore >= 520_000)) return 'S';
    if (victory && input.loopReached === 2 && !input.tlbDefeated && oneCC) return 'S';
    if (victory && (continuesUsed <= 1 || effectiveScore >= 280_000)) return 'A';
    if (victory && input.loopReached === 2 && !input.tlbDefeated) return 'A';
    if (victory || (!victory && stageReached >= 3 && effectiveScore >= 240_000)) return 'B';
    if (
      !victory &&
      ((stageReached >= 2 && effectiveScore >= 90_000) ||
        (playTimeSec >= 30 && effectiveScore >= 140_000))
    ) {
      return 'C';
    }
    return 'D';
  }

  if (mode === 'daily') {
    if (victory && oneCC && effectiveScore >= 320_000) return 'SSS';
    if (victory && effectiveScore >= 180_000) return 'S';
    if (victory && effectiveScore >= 95_000) return 'A';
    if (victory || (!victory && playTimeSec >= 30 && effectiveScore >= 90_000)) return 'B';
    if (!victory && playTimeSec >= 18 && effectiveScore >= 40_000) return 'C';
    return 'D';
  }

  if (mode === 'caravan') {
    if (victory && oneCC && effectiveScore >= 340_000) return 'SSS';
    if (victory && effectiveScore >= 190_000) return 'S';
    if (victory && effectiveScore >= 100_000) return 'A';
    if (victory || (!victory && playTimeSec >= 40 && effectiveScore >= 85_000)) return 'B';
    if (!victory && playTimeSec >= 18 && effectiveScore >= 35_000) return 'C';
    return 'D';
  }

  if (mode === 'boss_rush') {
    if (victory && oneCC && effectiveScore >= 350_000) return 'SSS';
    if (victory && effectiveScore >= 200_000) return 'S';
    if (victory) return 'A';
    if (!victory && bossRushStep >= 3 && effectiveScore >= 100_000) return 'B';
    if (!victory && bossRushStep >= 1 && effectiveScore >= 40_000) return 'C';
    return 'D';
  }

  if (mode === 'endless') {
    if (oneCC && endlessLoop >= 1 && effectiveScore >= 1_000_000) return 'SSS';
    if ((endlessLoop >= 1 || stageReached >= 3) && effectiveScore >= 520_000) return 'S';
    if (stageReached >= 2 && effectiveScore >= 260_000) return 'A';
    if (playTimeSec >= 35 && effectiveScore >= 130_000) return 'B';
    if (playTimeSec >= 18 && effectiveScore >= 55_000) return 'C';
    return 'D';
  }

  // Practice mode
  if (victory && oneCC && effectiveScore >= 240_000) return 'SSS';
  if (victory && effectiveScore >= 130_000) return 'S';
  if (victory) return 'A';
  if (effectiveScore >= 65_000) return 'B';
  if (effectiveScore >= 25_000) return 'C';
  return 'D';
}

/**
 * Calibrated per-stage clear grade rewarding clean/low-hit clears with S/A while gating C to multi-continue clears.
 */
export function computeStageGrade(input: StageGradeInput): 'S' | 'A' | 'B' | 'C' {
  if (
    input.continuesUsedInStage === 0 &&
    (input.stageHits === 0 ||
      (input.stageHits <= 1 && (input.stageArches >= 3 || input.stageScore >= 100_000)))
  ) {
    return 'S';
  }
  if (
    (input.continuesUsedInStage === 0 && input.stageHits <= 3) ||
    (input.continuesUsedInStage <= 1 && (input.stageArches >= 3 || input.stageScore >= 110_000))
  ) {
    return 'A';
  }
  if (input.continuesUsedInStage <= 1) return 'B';
  return 'C';
}
