import type { Difficulty } from './dip.ts';

export type Loop2Policy = 'auto' | 'always' | 'off';

export const LOOP2_POLICY_LIST: readonly Loop2Policy[] = ['auto', 'always', 'off'];

export const LOOP2_ENEMY_HP_MULT = 1.32;
export const LOOP2_BULLET_SPEED_MULT = 1.14;
export const LOOP2_FIRE_INTERVAL_MULT = 0.86;
export const LOOP2_SCORE_MULT = 1.5;

export const POINT_BLANK_SEAL_R = 120;
export const TLB_ARCH_THRESHOLD = 36;
export const LOOP2_ARCH_THRESHOLD = 12;
export const LOOP2_ARCH_TALLY_BONUS = 5000;
export const GATE_DASH_SCORE = 3000;
export const LANE_WIDTH = 180;

export interface ReturnSectorSpec {
  returnIndex: 0 | 1 | 2 | 3;
  stageIndex: 0 | 1 | 2 | 3;
  startLy: number;
  endLy: number;
  durationSec: number;
  bossKind: 'hauler-boss' | 'burger-boss' | 'drive-thru-boss' | 'tlb-fortress';
  hasHeatwave: boolean;
  bgm: 'return_cruise' | 'stage4';
}

export const RETURN_SECTORS: readonly [
  ReturnSectorSpec,
  ReturnSectorSpec,
  ReturnSectorSpec,
  ReturnSectorSpec,
] = [
  {
    returnIndex: 0,
    stageIndex: 2,
    startLy: 4.24,
    endLy: 3.1,
    durationSec: 42,
    bossKind: 'hauler-boss',
    hasHeatwave: true,
    bgm: 'return_cruise',
  },
  {
    returnIndex: 1,
    stageIndex: 1,
    startLy: 3.1,
    endLy: 1.85,
    durationSec: 42,
    bossKind: 'burger-boss',
    hasHeatwave: false,
    bgm: 'return_cruise',
  },
  {
    returnIndex: 2,
    stageIndex: 3,
    startLy: 1.85,
    endLy: 0.5,
    durationSec: 54,
    bossKind: 'drive-thru-boss',
    hasHeatwave: false,
    bgm: 'stage4',
  },
  {
    returnIndex: 3,
    stageIndex: 3,
    startLy: 0.5,
    endLy: 0.0,
    durationSec: 46,
    bossKind: 'tlb-fortress',
    hasHeatwave: true,
    bgm: 'stage4',
  },
];

export function sanitizeLoop2Policy(raw: unknown): Loop2Policy {
  if (raw === 'auto' || raw === 'always' || raw === 'off') {
    return raw;
  }
  return 'auto';
}

export function qualifiesForLoop2(params: {
  mode: string;
  difficulty: Difficulty;
  continuesUsed: number;
  arches: number;
  policy: Loop2Policy;
}): boolean {
  if (params.mode !== 'campaign') return false;
  if (params.policy === 'off') return false;
  if (params.policy === 'always') return true;
  return params.continuesUsed <= 2 || params.arches >= LOOP2_ARCH_THRESHOLD;
}

export function qualifiesForTlb(params: {
  difficulty: Difficulty;
  continuesUsed: number;
  loop2ContinuesUsed: number;
  arches: number;
  policy: Loop2Policy;
}): boolean {
  if (params.policy === 'off') return false;
  if (params.policy === 'always') return true;
  if (params.difficulty === 'novice') return false;
  return (
    params.continuesUsed === 0 ||
    (params.loop2ContinuesUsed === 0 &&
      params.continuesUsed <= 1 &&
      params.arches >= TLB_ARCH_THRESHOLD)
  );
}

export function computeReturnLy(returnIndex: number, progress: number): number {
  const safeIndex = Number.isFinite(returnIndex) ? Math.floor(returnIndex) : 0;
  const clampedIdx = Math.max(0, Math.min(3, safeIndex));
  const safeProgress = Number.isFinite(progress) ? progress : 0;
  const clampedProg = Math.max(0, Math.min(1, safeProgress));
  const sector = RETURN_SECTORS[clampedIdx];
  const rawLy = sector.startLy + (sector.endLy - sector.startLy) * clampedProg;
  const clampedLy = Math.max(0, Math.min(4.24, rawLy));
  return Number(clampedLy.toFixed(2));
}

export function shouldFireLoop2Revenge(params: {
  loop: 1 | 2;
  difficulty: Difficulty;
  enemyX: number;
  enemyY: number;
  nearestPlayerX: number;
  nearestPlayerY: number;
  isEligibleEnemy: boolean;
  fromIpo: boolean;
}): 0 | 1 | 3 {
  if (params.loop !== 2 || params.fromIpo || !params.isEligibleEnemy) {
    return 0;
  }
  const dx = params.enemyX - params.nearestPlayerX;
  const dy = params.enemyY - params.nearestPlayerY;
  if (dx * dx + dy * dy <= POINT_BLANK_SEAL_R * POINT_BLANK_SEAL_R) {
    return 0;
  }
  return params.difficulty === 'maniac' ? 3 : 1;
}

export interface LaneSignalState {
  phase: 'idle' | 'warn' | 'active';
  lane: 0 | 1 | 2;
  kind: 'express' | 'convoy';
  timer: number;
  cooldown: number;
  convoySpawned: boolean;
}

export function createIdleLaneSignal(cooldown = 5.5): LaneSignalState {
  return {
    phase: 'idle',
    lane: 1,
    kind: 'express',
    timer: 0,
    cooldown,
    convoySpawned: false,
  };
}

export function laneCenterX(lane: 0 | 1 | 2): number {
  return lane * LANE_WIDTH + LANE_WIDTH / 2;
}

export function isInsideLane(x: number, lane: 0 | 1 | 2): boolean {
  return x >= lane * LANE_WIDTH && x <= (lane + 1) * LANE_WIDTH;
}
