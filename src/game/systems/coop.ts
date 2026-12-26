// Pure, DOM-free rules for 2P local co-op mode.

export const COOP_HP_SCALE = 1.45;
export const COOP_TETHER_RADIUS = 150;
export const COOP_TETHER_GRAZE_SHARE = 1.5;
export const COOP_CROSSFIRE_SCORE_MULT = 1.1;
export const COOP_RESCUE_RADIUS = 46;
export const COOP_RESCUE_HOLD_SEC = 0.6;
export const COOP_RESCUE_MIN_ICE = 3;
export const COOP_DOWN_TIMEOUT_SEC = 10;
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

export function stepIceShareRescue(
  rescuer: { x: number; y: number; ice: number; alive: boolean },
  downed: { x: number; y: number; ice: number; alive: boolean; rescueProgress: number },
  dt: number,
): { rescued: boolean; progress: number } {
  const canRescue =
    rescuer.alive &&
    !downed.alive &&
    rescuer.ice >= COOP_RESCUE_MIN_ICE &&
    Math.hypot(rescuer.x - downed.x, rescuer.y - downed.y) <= COOP_RESCUE_RADIUS;

  if (canRescue) {
    const next = downed.rescueProgress + dt;
    if (next >= COOP_RESCUE_HOLD_SEC) {
      return { rescued: true, progress: 0 };
    }
    return { rescued: false, progress: next };
  }

  return {
    rescued: false,
    progress: Math.max(0, downed.rescueProgress - dt * 1.2),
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
