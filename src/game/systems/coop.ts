// Pure, DOM-free rules for 2P local co-op mode.

export const COOP_HP_SCALE = 1.45;
export const COOP_TETHER_RADIUS = 150;
export const COOP_TETHER_GRAZE_SHARE = 1.5;
export const COOP_CROSSFIRE_SCORE_MULT = 1.1;
export const COOP_RESCUE_RADIUS = 74;
export const COOP_DASH_RESCUE_RADIUS = 72;
export const COOP_RESCUE_HOLD_SEC = 0.9;
export const COOP_RESCUE_LOW_FIZZ_HOLD_SEC = 1.5;
export const COOP_RESCUE_TOW_FIZZ_COST = 20;
export const COOP_RESCUE_FATIGUE_STEP_SEC = 0.35;
export const COOP_RESCUE_FATIGUE_MAX_SEC = 1.4;
export const COOP_RESCUE_DECAY_RATE = 0.45;
export const COOP_QUICK_RESCUE_SEC = 8.0;
export const COOP_QUICK_RESCUE_BONUS = 3000;
export const COOP_CAPSULE_STEER_SPEED = 96;
export const COOP_CAPSULE_DRIFT_SPEED = 24;
export const COOP_RESCUE_CLEAR_RADIUS = 135;
export const TAG_SUPER_GRACE_SEC = 1.0;
export const TAG_SUPER_ACTIVE_TIME = 2.4;
export const TAG_SUPER_BOSS_MULT = 1.6;

export function splitCoopCrew<T extends string>(
  unlockedCrew: readonly T[],
  p1Alive: boolean,
  p2Alive: boolean,
): [T[], T[]] {
  if (p1Alive && p2Alive) {
    const p1Crew: T[] = [];
    const p2Crew: T[] = [];
    for (let i = 0; i < unlockedCrew.length; i++) {
      if (i % 2 === 0) {
        p1Crew.push(unlockedCrew[i]);
      } else {
        p2Crew.push(unlockedCrew[i]);
      }
    }
    return [p1Crew, p2Crew];
  }
  if (p1Alive) {
    return [[...unlockedCrew], []];
  }
  if (p2Alive) {
    return [[], [...unlockedCrew]];
  }
  return [[], []];
}

export function isFizzTetherActive(
  p1: { x: number; y: number; alive: boolean },
  p2: { x: number; y: number; alive: boolean },
): boolean {
  if (!p1.alive || !p2.alive) return false;
  return Math.hypot(p1.x - p2.x, p1.y - p2.y) <= COOP_TETHER_RADIUS;
}

export function computeCoopHpMult(activeAlivePlayers: number): number {
  return activeAlivePlayers >= 2 ? COOP_HP_SCALE : 1.0;
}

export function computeWeaponCatchUp(lvA: number, lvB: number): [number, number] {
  if (lvA - lvB >= 2) return [lvA, lvB + 1];
  if (lvB - lvA >= 2) return [lvA + 1, lvB];
  return [lvA, lvB];
}

export function stepCryoBubbleMovement(
  downed: { x: number; y: number },
  rescuer: { x: number; y: number; alive: boolean } | null,
  inputX: number,
  inputY: number,
  dt: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
): { x: number; y: number } {
  let x = downed.x;
  let y = downed.y;
  if (inputX !== 0 || inputY !== 0) {
    const mag = Math.max(1, Math.hypot(inputX, inputY));
    x += (inputX / mag) * COOP_CAPSULE_STEER_SPEED * dt;
    y += (inputY / mag) * COOP_CAPSULE_STEER_SPEED * dt;
  } else if (rescuer && rescuer.alive) {
    const dx = rescuer.x - downed.x;
    const dy = rescuer.y - downed.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 36) {
      const step = Math.min(dist - 36, COOP_CAPSULE_DRIFT_SPEED * dt);
      x += (dx / dist) * step;
      y += (dy / dist) * step;
    }
  }
  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, x)),
    y: Math.max(bounds.minY, Math.min(bounds.maxY, y)),
  };
}

export function computeRescueHoldDuration(
  rescuerFizz: number,
  priorStageRescues = 0,
): number {
  const base =
    rescuerFizz >= COOP_RESCUE_TOW_FIZZ_COST
      ? COOP_RESCUE_HOLD_SEC
      : COOP_RESCUE_LOW_FIZZ_HOLD_SEC;
  const fatigue = Math.min(
    COOP_RESCUE_FATIGUE_MAX_SEC,
    Math.max(0, priorStageRescues) * COOP_RESCUE_FATIGUE_STEP_SEC,
  );
  return base + fatigue;
}

export type CryoRescueMode = 'dash' | 'tow' | null;

export interface CryoRescueStepResult {
  rescued: boolean;
  mode: CryoRescueMode;
  progress: number;
  charging: boolean;
  fizzCost: number;
  revivedIce: number;
  quickBonus: boolean;
}

export function stepCryoBubbleRescue(
  rescuer: {
    x: number;
    y: number;
    ice: number;
    fizz: number;
    alive: boolean;
    dashTimer: number;
  },
  downed: {
    x: number;
    y: number;
    alive: boolean;
    rescueProgress: number;
    maxIce: number;
    downTimer: number;
  },
  dt: number,
  priorStageRescues = 0,
): CryoRescueStepResult {
  if (!rescuer.alive || downed.alive || rescuer.ice < 1) {
    return {
      rescued: false,
      mode: null,
      progress: Math.max(0, downed.rescueProgress - dt * COOP_RESCUE_DECAY_RATE),
      charging: false,
      fizzCost: 0,
      revivedIce: 0,
      quickBonus: false,
    };
  }

  const dist = Math.hypot(rescuer.x - downed.x, rescuer.y - downed.y);

  // Path 1 — Instant Dash Rescue
  if (rescuer.dashTimer > 0 && dist <= COOP_DASH_RESCUE_RADIUS) {
    return {
      rescued: true,
      mode: 'dash',
      progress: 0,
      charging: false,
      fizzCost: 0,
      revivedIce: Math.max(1, Math.min(downed.maxIce, 2)),
      quickBonus: downed.downTimer > 0,
    };
  }

  // Path 2 — Proximity Tow / Charge Rescue
  if (dist <= COOP_RESCUE_RADIUS) {
    const holdSec = computeRescueHoldDuration(rescuer.fizz, priorStageRescues);
    const next = downed.rescueProgress + dt / holdSec;
    if (next >= 1) {
      return {
        rescued: true,
        mode: 'tow',
        progress: 0,
        charging: true,
        fizzCost: rescuer.fizz >= COOP_RESCUE_TOW_FIZZ_COST ? COOP_RESCUE_TOW_FIZZ_COST : 0,
        revivedIce: 1,
        quickBonus: downed.downTimer > 0,
      };
    }
    return {
      rescued: false,
      mode: null,
      progress: next,
      charging: true,
      fizzCost: 0,
      revivedIce: 0,
      quickBonus: false,
    };
  }

  return {
    rescued: false,
    mode: null,
    progress: Math.max(0, downed.rescueProgress - dt * COOP_RESCUE_DECAY_RATE),
    charging: false,
    fizzCost: 0,
    revivedIce: 0,
    quickBonus: false,
  };
}

export function canTriggerTagSuper(
  p1: { alive: boolean; fizz: number },
  p2: { alive: boolean; fizz: number },
  graceTimer: number,
): boolean {
  if (!p1.alive || !p2.alive) return false;
  return (
    (p1.fizz >= 100 && p2.fizz >= 100) ||
    (graceTimer > 0 && (p1.fizz >= 100 || p2.fizz >= 100))
  );
}
