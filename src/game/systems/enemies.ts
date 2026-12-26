import { GAME_W } from '../constants.ts';
import type { BulletStyle, Enemy, GameMode } from '../types.ts';

export type EnemyBulletSpawner = (
  style: BulletStyle,
  x: number,
  y: number,
  vx: number,
  vy: number,
  r?: number,
) => void;

export interface EnemyMotionContext {
  dt: number;
  mode: GameMode;
  hasDoubleFries: boolean;
}

export interface EnemyFireContext {
  targets: readonly { x: number; y: number }[];
  fireIntervalMult: number;
  stageIndex: number;
  spawnBullet: EnemyBulletSpawner;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Returns the nearest target to `(x, y)` by squared Euclidean distance, or null if empty. */
export function pickNearestTarget<T extends { x: number; y: number }>(
  x: number,
  y: number,
  targets: readonly T[],
): T | null {
  if (targets.length === 0) return null;
  let best = targets[0];
  let bestD2 = (best.x - x) ** 2 + (best.y - y) ** 2;
  for (let i = 1; i < targets.length; i++) {
    const t = targets[i];
    const d2 = (t.x - x) ** 2 + (t.y - y) ** 2;
    if (d2 < bestD2) {
      best = t;
      bestD2 = d2;
    }
  }
  return best;
}

/**
 * Updates enemy timers (`age`, `hitFlash`, `slowTimer`, `knockbackY`) and position
 * according to `motion` and `kind`. Returns `speedMult` for reuse by `fireTimer`.
 */
export function updateEnemyMotion(
  e: Enemy,
  dt: number,
  mode: GameMode,
  hasDoubleFries: boolean,
): number {
  e.age += dt;
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  e.slowTimer = Math.max(0, e.slowTimer - dt);
  e.venomTimer = Math.max(0, e.venomTimer - dt);
  e.knockbackY *= Math.pow(0.05, dt);
  const speedMult = (e.slowTimer > 0 ? 0.55 : 1) * (hasDoubleFries ? 1.12 : 1);

  if (e.motion === 'midboss') {
    const hoverY = 148;
    if (e.y < hoverY && (mode === 'boss_rush' || e.age < 13)) {
      e.y += 120 * dt;
    } else if (mode !== 'boss_rush' && e.age > 14) {
      e.y += 110 * dt;
    } else {
      e.x = GAME_W / 2 + Math.sin(e.age * 1.35) * 145;
    }
  } else if (e.motion === 'swoop-l' || e.motion === 'swoop-r') {
    const dir = e.motion === 'swoop-l' ? 1 : -1;
    e.y += e.vy * 1.15 * speedMult * dt;
    e.x = e.startX + dir * (1 - Math.cos(clamp(e.age * 0.95, 0, Math.PI))) * 210;
  } else if (e.motion === 'flank-l' || e.motion === 'flank-r') {
    const dir = e.motion === 'flank-l' ? 1 : -1;
    const pauseSpot = e.motion === 'flank-l' ? 128 : GAME_W - 128;
    if (e.age < 1.1) {
      e.x += (pauseSpot - e.x) * Math.min(1, dt * 3.8);
    } else if (e.age < 3.6) {
      e.y += Math.sin(e.age * 3.5) * 28 * dt;
    } else {
      e.x += dir * 185 * speedMult * dt;
      e.y += 75 * speedMult * dt;
    }
  } else if (e.motion === 'sine') {
    e.x += Math.sin(e.age * 2.8) * 95 * e.paramA * speedMult * dt;
    e.y += e.vy * speedMult * dt;
  } else if (e.kind === 'flare-mirror' || e.kind === 'fryer' || e.kind === 'cheese-guard') {
    const hoverY = 140 + (e.id % 3) * 52;
    if (e.y < hoverY || e.age > 9.5) {
      e.y += e.vy * speedMult * dt;
    }
    e.x += Math.sin(e.age * 1.3 + e.id) * 28 * speedMult * dt;
  } else if (e.kind === 'order-drone') {
    const hoverY = 135 + (e.id % 3) * 44;
    if (e.y < hoverY || e.age > 3.8) {
      e.y += e.vy * speedMult * dt;
    }
    e.x += Math.sin(e.age * 2.1 + e.id) * 42 * speedMult * dt;
  } else if (e.kind === 'delivery-van') {
    e.y += e.vy * 1.15 * speedMult * dt;
  } else if (e.kind === 'toll-barrier') {
    e.y += e.vy * 0.92 * speedMult * dt;
  } else {
    e.y += e.vy * speedMult * dt;
  }

  return speedMult;
}

/** Fires an enemy's attack pattern aimed at the nearest target and resets `e.fireTimer`. */
export function fireEnemyPattern(
  e: Enemy,
  targets: readonly { x: number; y: number }[],
  fireIntervalMult: number,
  stageIndex: number,
  spawnBullet: EnemyBulletSpawner,
): void {
  const target = pickNearestTarget(e.x, e.y, targets);
  if (!target) return;
  const aim = Math.atan2(target.y - e.y, target.x - e.x);

  if (e.isMidBoss) {
    e.fireTimer = 0.95 * fireIntervalMult;
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + e.age * 1.4;
      spawnBullet('orb-orange', e.x, e.y + 8, Math.cos(a) * 205, Math.sin(a) * 205, 6);
    }
    for (const d of [-0.26, 0, 0.26]) {
      spawnBullet('ketchup', e.x, e.y + 18, Math.cos(aim + d) * 265, Math.sin(aim + d) * 265, 6);
    }
    if (stageIndex === 2) {
      spawnBullet('arch-boom', e.x - 36, e.y + 10, -56, 205, 11);
      spawnBullet('arch-boom', e.x + 36, e.y + 10, 56, 205, 11);
    } else if (stageIndex === 3) {
      spawnBullet('arch-boom', e.x - 42, e.y + 10, -68, 215, 11);
      spawnBullet('arch-boom', e.x + 42, e.y + 10, 68, 215, 11);
      const ringCount = 8;
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2 - e.age * 1.1;
        spawnBullet('cheese-ring', e.x, e.y + 8, Math.cos(a) * 180, Math.sin(a) * 180, 6);
      }
    }
    return;
  }

  if (e.kind === 'ketchup') {
    e.fireTimer = 1.25 * fireIntervalMult;
    spawnBullet('ketchup', e.x, e.y + 12, Math.cos(aim) * 270, Math.sin(aim) * 270, 6);
  } else if (e.kind === 'hauler') {
    e.fireTimer = 1.52 * fireIntervalMult;
    for (const d of [-0.28, 0, 0.28]) {
      spawnBullet('orb-orange', e.x, e.y + 12, Math.cos(aim + d) * 215, Math.sin(aim + d) * 215, 6);
    }
  } else if (e.kind === 'fryer') {
    e.fireTimer = 1.25 * fireIntervalMult;
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + e.age;
      spawnBullet('orb-orange', e.x, e.y, Math.cos(a) * 188, Math.sin(a) * 188, 6);
    }
  } else if (e.kind === 'cone') {
    e.fireTimer = 1.12 * fireIntervalMult;
    for (const d of [-0.36, 0, 0.36]) {
      spawnBullet('cone-shot', e.x, e.y + 12, Math.cos(aim + d) * 255, Math.sin(aim + d) * 255, 6);
    }
  } else if (e.kind === 'order-drone') {
    e.fireTimer = 1.28 * fireIntervalMult;
    for (const d of [-0.24, 0, 0.24]) {
      spawnBullet('cone-shot', e.x, e.y + 12, Math.cos(aim + d) * 245, Math.sin(aim + d) * 245, 6);
    }
  } else if (e.kind === 'delivery-van') {
    e.fireTimer = 1.16 * fireIntervalMult;
    spawnBullet('ketchup', e.x - 14, e.y + 8, Math.cos(aim - 0.14) * 260, Math.sin(aim - 0.14) * 260, 6);
    spawnBullet('ketchup', e.x + 14, e.y + 8, Math.cos(aim + 0.14) * 260, Math.sin(aim + 0.14) * 260, 6);
    spawnBullet('orb-orange', e.x, e.y + 16, 0, 170, 6);
  } else if (e.kind === 'toll-barrier') {
    e.fireTimer = 1.85 * fireIntervalMult;
    spawnBullet('orb-red', e.x, e.y + 10, Math.cos(aim) * 165, Math.sin(aim) * 165, 6);
  } else if (e.kind === 'cheese-guard') {
    e.fireTimer = 1.38 * fireIntervalMult;
    for (let i = -2; i <= 2; i++) {
      spawnBullet('cheese-ring', e.x, e.y + 16, i * 60, 220, 7);
    }
  } else if (e.kind === 'elite-slug') {
    e.fireTimer = 1.0 * fireIntervalMult;
    for (const d of [-0.46, -0.23, 0, 0.23, 0.46]) {
      spawnBullet('orb-red', e.x, e.y + 12, Math.cos(aim + d) * 275, Math.sin(aim + d) * 275, 6);
    }
  } else {
    e.fireTimer = 1.72 * fireIntervalMult;
    spawnBullet('orb-red', e.x, e.y + 8, Math.cos(aim) * 215, Math.sin(aim) * 215, 5);
  }
}
