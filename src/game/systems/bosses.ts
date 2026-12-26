import type { SfxId } from '../audio/synth.ts';
import { GAME_W, PALETTE, PLAYER_HITBOX_R } from '../constants.ts';
import type { BossState, Bullet, BulletStyle, DialogueKey, PickupKind } from '../types.ts';
import { OCTOPUS_VENOM_DURATION, computeVenomDamage } from './crew.ts';
import { pickNearestTarget } from './enemies.ts';

export interface BossTarget {
  x: number;
  y: number;
  iframeTimer: number;
}

export interface BossStepCallbacks {
  fxRand: () => number;
  spawnBullet: (
    style: BulletStyle,
    x: number,
    y: number,
    vx: number,
    vy: number,
    r?: number,
  ) => void;
  spawnExplosion: (
    x: number,
    y: number,
    color: string,
    count: number,
    comicFireball?: boolean,
  ) => void;
  clearEnemyBulletsToFries: (
    cx: number,
    cy: number,
    radius: number,
    convertToFries: boolean,
  ) => void;
  playSfx: (id: SfxId) => void;
  setShakeMag: (mag: number) => void;
  setScreenFlash: (flash: number) => void;
  addPowPopup: (x: number, y: number) => void;
  speak: (key: DialogueKey, duration?: number) => void;
  onLaserHitTarget: (targetIndex: number, target: BossTarget) => void;
  onStageClear: () => void;
  onHeatwavePulse?: () => void;
  onSpawnDriveThruGate?: (xLeft: number, xRight: number, groupId: number) => void;
}

export interface BossHitCallbacks {
  simRand: () => number;
  spawnImpactSparks: (x: number, y: number, color: string, count: number) => void;
  playSfx: (id: SfxId) => void;
  setMinShakeMag: (mag: number) => void;
  setHitstop: (timer: number) => void;
  spawnExplosion: (
    x: number,
    y: number,
    color: string,
    count: number,
    comicFireball?: boolean,
  ) => void;
  spawnPickup: (kind: PickupKind, x: number, y: number, value: number) => void;
  addTurretDownPopup: (x: number, y: number) => void;
  addScoreFloat: (x: number, y: number, text: string, color: string, scale?: number) => void;
  addScore: (base: number) => void;
  rumble: (intensity: 'light' | 'medium' | 'heavy') => void;
  triggerBossDefeated: () => void;
  onVenomMarked?: (x: number, y: number, fresh: boolean) => void;
}

function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** Returns the HP floor that caps burst/DoT damage before a phase transition. */
export function nextBossPhaseFloor(b: BossState): number {
  if (b.totalPhases === 2 && b.phase === 1) return Math.ceil(b.maxHp * 0.5);
  if (b.totalPhases === 3 && b.phase === 1) return Math.ceil(b.maxHp * 0.66);
  if (b.totalPhases === 3 && b.phase === 2) return Math.ceil(b.maxHp * 0.33);
  if (b.totalPhases === 4 && b.phase === 1) return Math.ceil(b.maxHp * 0.75);
  if (b.totalPhases === 4 && b.phase === 2) return Math.ceil(b.maxHp * 0.5);
  if (b.totalPhases === 4 && b.phase === 3) return Math.ceil(b.maxHp * 0.22);
  return 0;
}

export const DRIVE_THRU_WINDOW_X = [118, 270, 422] as const;

const LANE_CENTERS = [90, 270, 450] as const;

function snapToLaneCenter(x: number): number {
  let best: number = LANE_CENTERS[1];
  let bestDist = Infinity;
  for (const cx of LANE_CENTERS) {
    const d = Math.abs(x - cx);
    if (d < bestDist) {
      bestDist = d;
      best = cx;
    }
  }
  return best;
}

/**
 * Advances boss entrance, defeated sequence, movement, phase transitions,
 * turret firing, laser state/hits, and boss attack patterns.
 */
export function updateBossState(
  b: BossState,
  dt: number,
  targets: readonly BossTarget[],
  cb: BossStepCallbacks,
): void {
  b.age += dt;
  b.hitFlash = Math.max(0, b.hitFlash - dt);
  b.venomTimer = Math.max(0, b.venomTimer - dt);
  b.phaseShiftTimer = Math.max(0, b.phaseShiftTimer - dt);

  if (b.entering) {
    b.y += (b.targetY - b.y) * Math.min(1, dt * 2.5);
    if (Math.abs(b.y - b.targetY) < 2) {
      b.y = b.targetY;
      b.entering = false;
    }
    return;
  }

  if (b.defeatedTimer > 0) {
    b.defeatedTimer -= dt;
    if (cb.fxRand() < 0.65) {
      cb.spawnExplosion(
        b.x + (cb.fxRand() - 0.5) * 140,
        b.y + (cb.fxRand() - 0.5) * 90,
        PALETTE.orangeHot,
        10,
        true,
      );
      cb.playSfx('explode');
    }
    if (b.defeatedTimer <= 0) {
      cb.setScreenFlash(0.7);
      cb.spawnExplosion(b.x, b.y, PALETTE.archYellow, 22, true);
      cb.onStageClear();
    }
    return;
  }

  if (b.kind === 'emperor-boss') {
    b.x = GAME_W / 2 + Math.sin(b.age * (0.78 + b.phase * 0.18)) * 144;
    b.y = b.targetY + Math.sin(b.age * 1.65) * 20;
  } else if (b.kind === 'tlb-fortress') {
    b.x = GAME_W / 2 + Math.sin(b.age * (0.85 + b.phase * 0.22)) * 138;
    b.y = b.targetY + Math.sin(b.age * 1.45) * 16;
  } else if (b.kind === 'drive-thru-boss') {
    const seq =
      b.phase === 1
        ? ([1, 0, 2, 1, 2, 0] as const)
        : b.phase === 2
          ? ([0, 2, 1, 2, 0, 1] as const)
          : ([0, 1, 2, 1] as const);
    const seqIdx =
      b.phase === 3 ? b.burstIndex % seq.length : Math.floor(b.burstIndex / 2) % seq.length;
    b.targetX = DRIVE_THRU_WINDOW_X[seq[seqIdx]];
    b.x += (b.targetX - b.x) * Math.min(1, dt * (b.phase === 3 ? 6.2 : 4.8));
    b.y = b.targetY + Math.sin(b.age * 2.4) * 8;
  } else {
    b.x = GAME_W / 2 + Math.sin(b.age * (0.82 + b.phase * 0.24)) * 130;
  }

  const ratio = b.hp / b.maxHp;
  if (b.totalPhases === 2 && b.phase === 1 && ratio <= 0.5) {
    b.phase = 2;
    b.hp = Math.ceil(b.maxHp * 0.5);
    b.phaseShiftTimer = 0.75;
    cb.clearEnemyBulletsToFries(b.x, b.y, 900, true);
    cb.setShakeMag(9);
    cb.setScreenFlash(0.4);
    cb.playSfx('bonk');
    cb.addPowPopup(b.x, b.y);
  } else if (b.totalPhases === 3) {
    if (b.phase === 1 && ratio <= 0.66) {
      b.phase = 2;
      b.hp = Math.ceil(b.maxHp * 0.66);
      b.phaseShiftTimer = 0.95;
      cb.clearEnemyBulletsToFries(b.x, b.y, 900, true);
      cb.setShakeMag(9);
      cb.setScreenFlash(0.4);
      cb.playSfx('bonk');
      cb.addPowPopup(b.x, b.y);
    } else if (b.phase === 2 && ratio <= 0.33) {
      b.phase = 3;
      b.hp = Math.ceil(b.maxHp * 0.33);
      b.phaseShiftTimer = 0.95;
      cb.clearEnemyBulletsToFries(b.x, b.y, 900, true);
      cb.setShakeMag(11);
      cb.setScreenFlash(0.5);
      cb.playSfx('ipo');
      cb.speak(b.kind === 'drive-thru-boss' ? 's4_boss_p3' : 's3_boss_p3', 4.2);
    }
  } else if (b.totalPhases === 4) {
    if (b.phase === 1 && ratio <= 0.75) {
      b.phase = 2;
      b.hp = Math.ceil(b.maxHp * 0.75);
      b.phaseShiftTimer = 0.95;
      cb.clearEnemyBulletsToFries(b.x, b.y, 900, true);
      cb.setShakeMag(9);
      cb.setScreenFlash(0.4);
      cb.playSfx('bonk');
      cb.addPowPopup(b.x, b.y);
    } else if (b.phase === 2 && ratio <= 0.5) {
      b.phase = 3;
      b.hp = Math.ceil(b.maxHp * 0.5);
      b.phaseShiftTimer = 0.95;
      cb.clearEnemyBulletsToFries(b.x, b.y, 900, true);
      cb.setShakeMag(10);
      cb.setScreenFlash(0.45);
      cb.playSfx('bonk');
      cb.addPowPopup(b.x, b.y);
    } else if (b.phase === 3 && ratio <= 0.22) {
      b.phase = 4;
      b.hp = Math.ceil(b.maxHp * 0.22);
      b.phaseShiftTimer = 1.05;
      cb.clearEnemyBulletsToFries(b.x, b.y, 900, true);
      cb.setShakeMag(12);
      cb.setScreenFlash(0.55);
      cb.playSfx('ipo');
      cb.speak('tlb_p4', 4.5);
    }
  }

  for (const pt of b.parts) {
    if (!pt.alive) continue;
    pt.hitFlash = Math.max(0, pt.hitFlash - dt);
    pt.venomTimer = Math.max(0, pt.venomTimer - dt);
    pt.fireTimer -= dt;
    if (pt.fireTimer <= 0) {
      const isEmperor = b.kind === 'emperor-boss';
      const isTlb = b.kind === 'tlb-fortress';
      const isDriveThru = b.kind === 'drive-thru-boss';
      const tx = b.x + pt.offsetX;
      const ty = b.y + pt.offsetY;
      if (isDriveThru) {
        pt.fireTimer = b.phase >= 3 ? 1.4 : b.phase === 2 ? 1.55 : 1.75;
        const angles =
          pt.id === 'horn-l'
            ? [Math.PI * 0.5 + 0.16, Math.PI * 0.5 + 0.42]
            : [Math.PI * 0.5 - 0.16, Math.PI * 0.5 - 0.42];
        for (const a of angles) {
          cb.spawnBullet('cone-shot', tx, ty + 10, Math.cos(a) * 198, Math.sin(a) * 198, 6);
        }
      } else {
        pt.fireTimer = isTlb
          ? b.phase >= 3
            ? 1.48
            : 1.75
          : isEmperor
            ? b.phase >= 2
              ? 1.48
              : 1.72
            : 1.5;
        const target = pickNearestTarget(tx, ty, targets);
        if (target) {
          const a = Math.atan2(target.y - ty, target.x - tx);
          const speed = isTlb ? 212 : isEmperor ? 196 : 192;
          const style: BulletStyle = isTlb
            ? pt.id === 'tlb-core'
              ? 'ketchup'
              : 'orb-red'
            : isEmperor
              ? 'orb-red'
              : 'orb-orange';
          const spread = isTlb
            ? pt.id === 'tlb-core'
              ? b.phase >= 3
                ? [-0.18, 0.18]
                : [0]
              : [-0.24, 0.24]
            : [-0.26, 0.26];
          for (const d of spread) {
            cb.spawnBullet(style, tx, ty + 10, Math.cos(a + d) * speed, Math.sin(a + d) * speed, 6);
          }
        }
      }
    }
  }

  if (b.laserState === 'warn') {
    b.laserTimer -= dt;
    if (b.laserTimer <= 0) {
      b.laserState = 'fire';
      b.laserTimer = b.kind === 'emperor-boss' || b.kind === 'tlb-fortress' ? 1.15 : 1.05;
      cb.playSfx('bonk');
    }
  } else if (b.laserState === 'fire') {
    b.laserTimer -= dt;
    if (b.kind !== 'tlb-fortress' && b.kind !== 'drive-thru-boss') {
      const trackRate = b.kind === 'emperor-boss' ? 0.48 : 0.44;
      const laserTarget = pickNearestTarget(b.laserX, b.y, targets);
      if (laserTarget) {
        b.laserX += (laserTarget.x - b.laserX) * Math.min(1, dt * trackRate);
      }
    }
    for (let ti = 0; ti < targets.length; ti++) {
      const t = targets[ti];
      if (
        t.iframeTimer <= 0 &&
        t.y > b.y + 20 &&
        Math.abs(t.x - b.laserX) < 16 + PLAYER_HITBOX_R
      ) {
        cb.onLaserHitTarget(ti, t);
      }
    }
    if (b.laserTimer <= 0) b.laserState = 'idle';
  }

  b.patternTimer -= dt;
  if (b.patternTimer <= 0) {
    b.burstIndex += 1;
    const aimTarget = pickNearestTarget(b.x, b.y, targets);
    const aim = aimTarget ? Math.atan2(aimTarget.y - b.y, aimTarget.x - b.x) : Math.PI / 2;

    if (b.kind === 'hauler-boss') {
      if (b.phase === 1) {
        b.patternTimer = 1.18;
        cb.spawnBullet('arch-boom', b.x - 42, b.y + 10, -68, 176, 11);
        cb.spawnBullet('arch-boom', b.x + 42, b.y + 10, 68, 176, 11);
        const span = b.burstIndex % 3 === 0 ? 2 : 1;
        for (let i = -span; i <= span; i++) {
          cb.spawnBullet(
            'orb-red',
            b.x,
            b.y + 20,
            Math.cos(aim + i * 0.22) * 204,
            Math.sin(aim + i * 0.22) * 204,
            6,
          );
        }
      } else {
        b.patternTimer = 1.04;
        const count = 10;
        const baseA = b.burstIndex * 0.22;
        for (let i = 0; i < count; i++) {
          const a = baseA + (i / count) * Math.PI * 2;
          cb.spawnBullet('orb-orange', b.x, b.y + 12, Math.cos(a) * 172, Math.sin(a) * 172, 6);
        }
        if (b.burstIndex % 3 === 0) {
          for (const d of [-0.22, 0, 0.22]) {
            cb.spawnBullet(
              'ketchup',
              b.x,
              b.y + 24,
              Math.cos(aim + d) * 226,
              Math.sin(aim + d) * 226,
              6,
            );
          }
        }
      }
    } else if (b.kind === 'burger-boss') {
      if (b.phase === 1) {
        b.patternTimer = 1.12;
        const count = 12;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + b.age;
          const spd = i % 2 === 0 ? 168 : 134;
          cb.spawnBullet('cheese-ring', b.x, b.y + 16, Math.cos(a) * spd, Math.sin(a) * spd, 6);
        }
      } else {
        b.patternTimer = 1.22;
        if (b.burstIndex % 3 === 0 && b.laserState === 'idle') {
          b.laserState = 'warn';
          b.laserTimer = 0.84;
          b.laserX = aimTarget ? aimTarget.x : b.x;
        } else {
          for (let i = -2; i <= 2; i++) {
            cb.spawnBullet('ketchup', b.x + i * 16, b.y + 22, i * 44, 210, 6);
          }
          if (b.burstIndex % 2 === 1 && b.laserState !== 'fire') {
            for (let i = 0; i < 8; i++) {
              const a = b.age * 1.6 + (i / 8) * Math.PI * 2;
              cb.spawnBullet('orb-orange', b.x, b.y + 12, Math.cos(a) * 158, Math.sin(a) * 158, 6);
            }
          }
        }
      }
    } else if (b.kind === 'drive-thru-boss') {
      if (b.phase === 1) {
        // Phase 1: Menu-Receipt Curtain & Window Order Columns
        b.patternTimer = 1.08;
        if (b.burstIndex % 2 === 0) {
          const safeLane = (Math.floor(b.burstIndex / 2) * 2) % 3;
          for (let x = 34; x <= 506; x += 36) {
            if (Math.abs(x - LANE_CENTERS[safeLane]) < 68) continue;
            cb.spawnBullet('cheese-ring', x, b.y + 20, 0, 168, 6);
          }
        } else {
          cb.spawnBullet('ketchup', b.x - 32, b.y + 22, 0, 228, 6);
          cb.spawnBullet('ketchup', b.x, b.y + 26, 0, 252, 6);
          cb.spawnBullet('ketchup', b.x + 32, b.y + 22, 0, 228, 6);
          cb.spawnBullet('cone-shot', b.x - 40, b.y + 18, -68, 210, 6);
          cb.spawnBullet('cone-shot', b.x + 40, b.y + 18, 68, 210, 6);
        }
        if (b.burstIndex % 3 === 0 && b.laserState === 'idle') {
          b.laserState = 'warn';
          b.laserTimer = 0.85;
          b.laserX = snapToLaneCenter(b.targetX);
        }
      } else if (b.phase === 2) {
        // Phase 2: Diagonal Toll-Boom Sweeps & Boss-Deployed Dashable Toll Gate
        b.patternTimer = 0.96;
        const dir = b.burstIndex % 2 === 0 ? 1 : -1;
        for (let t = 0; t <= 5; t++) {
          const x = dir > 0 ? 48 + t * 88 : GAME_W - 48 - t * 88;
          cb.spawnBullet('cone-shot', x, b.y + 18, dir * 32, 162 + t * 18, 6);
        }
        if (b.burstIndex % 4 === 2) {
          const leftGate = ((b.burstIndex - 2) / 4) % 2 === 0;
          cb.onSpawnDriveThruGate?.(
            leftGate ? 105 : 245,
            leftGate ? 295 : 435,
            9400 + b.burstIndex,
          );
        }
        if (b.burstIndex % 2 === 1) {
          cb.spawnBullet('ketchup', b.x - 24, b.y + 22, 0, 236, 6);
          cb.spawnBullet('ketchup', b.x + 24, b.y + 22, 0, 236, 6);
        }
        if (b.burstIndex % 3 === 0 && b.laserState === 'idle') {
          b.laserState = 'warn';
          b.laserTimer = 0.84;
          b.laserX = aimTarget ? snapToLaneCenter(aimTarget.x) : LANE_CENTERS[b.burstIndex % 3];
        }
      } else {
        // Phase 3: Rush-Hour 3-Lane Wave Cascade & Shifting Safe-Slot Gate Bars
        b.patternTimer = 0.8;
        cb.spawnBullet('ketchup', b.x - 26, b.y + 22, 0, 190, 6);
        cb.spawnBullet('ketchup', b.x, b.y + 26, 0, 235, 6);
        cb.spawnBullet('ketchup', b.x + 26, b.y + 22, 0, 275, 6);
        cb.spawnBullet('cone-shot', b.x - 36, b.y + 18, -58, 205, 6);
        cb.spawnBullet('cone-shot', b.x + 36, b.y + 18, 58, 205, 6);
        if (b.burstIndex % 2 === 0) {
          const safeLane = Math.floor(b.burstIndex / 2) % 3;
          for (let x = 34; x <= 506; x += 38) {
            if (Math.abs(x - LANE_CENTERS[safeLane]) < 62) continue;
            cb.spawnBullet('cheese-ring', x, b.y + 20, 0, 186, 6);
          }
        }
        if (b.burstIndex % 3 === 0 && b.laserState === 'idle') {
          b.laserState = 'warn';
          b.laserTimer = 0.82;
          b.laserX = LANE_CENTERS[Math.floor(b.burstIndex / 3) % 3];
        }
      }
    } else if (b.kind === 'tlb-fortress') {
      if (b.phase === 1) {
        // Phase 1: Grand Arch Pendulum
        b.patternTimer = 0.90;
        const swing = Math.sin(b.age * 2.2) * 38;
        cb.spawnBullet('arch-boom', b.x - 56, b.y + 12, -80 + swing, 196, 11);
        cb.spawnBullet('arch-boom', b.x + 56, b.y + 12, 80 + swing, 196, 11);
        const count = 8;
        for (let i = 0; i < count; i++) {
          const a = b.age * 1.9 + (i / count) * Math.PI * 2;
          cb.spawnBullet('orb-red', b.x, b.y + 8, Math.cos(a) * 186, Math.sin(a) * 186, 6);
        }
      } else if (b.phase === 2) {
        // Phase 2: Orbital Flank Pincer & Lane Scanner
        b.patternTimer = 0.86;
        if (b.burstIndex % 3 === 0 && b.laserState === 'idle') {
          b.laserState = 'warn';
          b.laserTimer = 0.84;
          b.laserX = LANE_CENTERS[(Math.floor(b.burstIndex / 3) + (aimTarget && aimTarget.x < 180 ? 0 : 1)) % 3];
        }
        for (const a of [Math.PI * 0.5 - 0.34, Math.PI * 0.5 - 0.18, Math.PI * 0.5 - 0.02]) {
          cb.spawnBullet('cone-shot', b.x - 72, b.y + 14, Math.cos(a) * 198, Math.sin(a) * 198, 6);
        }
        for (const a of [Math.PI * 0.5 + 0.02, Math.PI * 0.5 + 0.18, Math.PI * 0.5 + 0.34]) {
          cb.spawnBullet('cone-shot', b.x + 72, b.y + 14, Math.cos(a) * 198, Math.sin(a) * 198, 6);
        }
        if (b.burstIndex % 2 === 0) {
          for (let i = -1; i <= 1; i++) {
            cb.spawnBullet(
              'ketchup',
              b.x,
              b.y + 22,
              Math.cos(aim + i * 0.20) * 236,
              Math.sin(aim + i * 0.20) * 236,
              6,
            );
          }
        }
      } else if (b.phase === 3) {
        // Phase 3: Solar Lattice Overdrive
        b.patternTimer = 0.78;
        if (b.burstIndex % 6 === 1) {
          cb.onHeatwavePulse?.();
        }
        if (b.burstIndex % 2 === 0) {
          for (let i = 0; i < 8; i++) {
            const a = b.age * 1.9 + (i / 8) * Math.PI * 2;
            cb.spawnBullet('cheese-ring', b.x, b.y + 8, Math.cos(a) * 184, Math.sin(a) * 184, 6);
          }
        } else {
          for (let i = 0; i < 8; i++) {
            const a = b.age * 1.9 + ((i + 0.5) / 8) * Math.PI * 2;
            cb.spawnBullet('orb-orange', b.x, b.y + 8, Math.cos(a) * 198, Math.sin(a) * 198, 6);
          }
        }
        if (b.burstIndex % 4 === 0 && b.laserState === 'idle') {
          b.laserState = 'warn';
          b.laserTimer = 0.84;
          b.laserX = aimTarget ? snapToLaneCenter(aimTarget.x) : LANE_CENTERS[1];
        }
      } else {
        // Phase 4: Final Golden Bell Symphony
        b.patternTimer = 0.64;
        const petals = 8;
        for (let i = 0; i < petals; i++) {
          const a = b.age * 2.8 + (i / petals) * Math.PI * 2;
          cb.spawnBullet(
            i % 2 === 0 ? 'cone-shot' : 'orb-orange',
            b.x,
            b.y + 6,
            Math.cos(a) * 208,
            Math.sin(a) * 208,
            6,
          );
        }
        if (b.burstIndex % 3 === 0) {
          cb.spawnBullet('arch-boom', b.x - 56, b.y + 10, -92, 204, 11);
          cb.spawnBullet('arch-boom', b.x + 56, b.y + 10, 92, 204, 11);
        }
        if (b.burstIndex % 5 === 0) {
          for (let i = -1; i <= 1; i++) {
            cb.spawnBullet(
              'ketchup',
              b.x,
              b.y + 20,
              Math.cos(aim + i * 0.19) * 240,
              Math.sin(aim + i * 0.19) * 240,
              6,
            );
          }
        }
      }
    } else {
      if (b.phase === 1) {
        // Phase 1: Proxima Solar Flare Ring
        b.patternTimer = 1.06;
        const count = 10;
        const spd = b.burstIndex % 2 === 0 ? 178 : 152;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + b.burstIndex * 0.28;
          cb.spawnBullet('orb-red', b.x, b.y + 10, Math.cos(a) * spd, Math.sin(a) * spd, 6);
        }
        if (b.burstIndex % 2 === 0) {
          for (let i = -1; i <= 1; i++) {
            cb.spawnBullet(
              'ketchup',
              b.x,
              b.y + 22,
              Math.cos(aim + i * 0.24) * 220,
              Math.sin(aim + i * 0.24) * 220,
              6,
            );
          }
        }
      } else if (b.phase === 2) {
        // Phase 2: Solar Pinwheel
        b.patternTimer = 0.86;
        if (b.burstIndex % 5 === 0 && b.laserState === 'idle') {
          b.laserState = 'warn';
          b.laserTimer = 0.88;
          b.laserX = aimTarget ? aimTarget.x : b.x;
        }
        for (let i = 0; i < 6; i++) {
          const a = b.age * 2.1 + (i / 6) * Math.PI * 2;
          cb.spawnBullet('orb-orange', b.x, b.y + 6, Math.cos(a) * 182, Math.sin(a) * 182, 6);
        }
        for (let i = 0; i < 4; i++) {
          const a = -b.age * 1.7 + (i / 4) * Math.PI * 2;
          cb.spawnBullet('cone-shot', b.x, b.y + 6, Math.cos(a) * 148, Math.sin(a) * 148, 6);
        }
        if (b.burstIndex % 3 === 0 && b.laserState !== 'fire') {
          for (const d of [-0.22, 0, 0.22]) {
            cb.spawnBullet(
              'ketchup',
              b.x,
              b.y + 24,
              Math.cos(aim + d) * 220,
              Math.sin(aim + d) * 220,
              6,
            );
          }
        }
      } else {
        // Phase 3: Sunburst Petal Finale
        b.patternTimer = 0.72;
        const petals = b.laserState === 'fire' ? 5 : 7;
        for (let i = 0; i < petals; i++) {
          const a = b.age * 2.7 + (i / petals) * Math.PI * 2;
          cb.spawnBullet(
            i % 2 === 0 ? 'cone-shot' : 'orb-orange',
            b.x,
            b.y + 4,
            Math.cos(a) * 196,
            Math.sin(a) * 196,
            6,
          );
        }
        if (b.burstIndex % 4 === 0) {
          for (const vx of [-92, 92]) {
            cb.spawnBullet('arch-boom', b.x + (vx < 0 ? -56 : 56), b.y + 10, vx, 194, 11);
          }
        }
        if (b.burstIndex % 5 === 0 && b.laserState !== 'fire') {
          for (let i = -1; i <= 1; i++) {
            cb.spawnBullet(
              'ketchup',
              b.x,
              b.y + 20,
              Math.cos(aim + i * 0.19) * 224,
              Math.sin(aim + i * 0.19) * 224,
              6,
            );
          }
        }
        if (b.burstIndex % 7 === 0 && b.laserState === 'idle') {
          b.laserState = 'warn';
          b.laserTimer = 0.88;
          b.laserX = aimTarget ? aimTarget.x : b.x;
        }
      }
    }
  }
}

/**
 * Resolves a player bullet collision against a boss's destructible turrets first,
 * then its main hull, honoring phase-shift immunity, armor break, and turret armor scaling.
 */
export function resolveBulletHitBoss(
  b: BossState,
  bullet: Bullet,
  ipoActive: boolean,
  cb: BossHitCallbacks,
): boolean {
  const ipoScale = ipoActive ? (b.kind === 'emperor-boss' ? 0.45 : 0.55) : 1;

  for (const pt of b.parts) {
    if (!pt.alive) continue;
    const px = b.x + pt.offsetX;
    const py = b.y + pt.offsetY;
    if (distSq(bullet.x, bullet.y, px, py) < (bullet.r + pt.r) ** 2) {
      if (b.phaseShiftTimer > 0) {
        cb.spawnImpactSparks(bullet.x, bullet.y, PALETTE.iceCyan, 2);
        return true;
      }
      if (pt.hitFlash <= 0) pt.hitFlash = 0.12;
      const dmg = computeVenomDamage(bullet.damage, pt.venomTimer);
      if (bullet.appliesVenom) {
        const fresh = pt.venomTimer <= 0;
        pt.venomTimer = OCTOPUS_VENOM_DURATION;
        cb.onVenomMarked?.(bullet.x, bullet.y, fresh);
      }
      pt.hp -= dmg * (bullet.armorBreak ? 1.5 : 1) * ipoScale;
      cb.spawnImpactSparks(bullet.x, bullet.y, PALETTE.archYellow, 3);
      cb.playSfx(bullet.armorBreak ? 'bonk' : 'hit');
      if (pt.hp <= 0) {
        pt.alive = false;
        cb.setMinShakeMag(9);
        cb.setHitstop(0.06);
        cb.spawnExplosion(px, py, PALETTE.archYellow, 20, true);
        for (let i = 0; i < 8; i++) {
          cb.spawnPickup(
            'fries',
            px + (cb.simRand() - 0.5) * 32,
            py + (cb.simRand() - 0.5) * 24,
            150,
          );
        }
        cb.spawnPickup('soda', px, py, 500);
        cb.addTurretDownPopup(px, py);
        cb.addScoreFloat(px, py - 24, '+4500', PALETTE.slugYellow, 1.2);
        cb.addScore(4500);
        cb.rumble('light');
      }
      return true;
    }
  }

  if (distSq(bullet.x, bullet.y, b.x, b.y) < (bullet.r + b.r * 0.85) ** 2) {
    if (b.phaseShiftTimer > 0) {
      cb.spawnImpactSparks(bullet.x, bullet.y, PALETTE.iceCyan, 2);
      return true;
    }
    const aliveTurrets = b.parts.filter((pt) => pt.alive).length;
    const tlbOuterAlive =
      b.kind === 'tlb-fortress' &&
      b.parts.some((pt) => pt.alive && (pt.id === 'tlb-l' || pt.id === 'tlb-r'));
    const dmgMult =
      b.kind === 'tlb-fortress' && tlbOuterAlive
        ? 0.5
        : b.kind === 'drive-thru-boss'
          ? aliveTurrets === 2
            ? 0.6
            : aliveTurrets === 1
              ? 0.8
              : 1
          : b.kind === 'burger-boss' && aliveTurrets > 0
            ? 0.55
            : b.kind === 'emperor-boss'
              ? aliveTurrets === 2
                ? 0.55
                : aliveTurrets === 1
                  ? 0.78
                  : 1
              : 1;
    const dmg = computeVenomDamage(bullet.damage, b.venomTimer);
    if (bullet.appliesVenom) {
      const fresh = b.venomTimer <= 0;
      b.venomTimer = OCTOPUS_VENOM_DURATION;
      cb.onVenomMarked?.(bullet.x, bullet.y, fresh);
    }
    b.hp -= dmg * dmgMult * ipoScale;
    if (b.hitFlash <= 0) b.hitFlash = 0.12;
    cb.spawnImpactSparks(bullet.x, bullet.y, PALETTE.cream, 2);
    cb.playSfx(bullet.armorBreak ? 'bonk' : 'hit');
    if (b.hp <= 0) {
      cb.triggerBossDefeated();
    }
    return true;
  }

  return false;
}
