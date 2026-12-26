import type { SfxId } from '../audio/synth.ts';
import { PALETTE } from '../constants.ts';
import type { Bullet, BulletStyle, Formation, PlayerState } from '../types.ts';
import {
  HERON_BULLET_CANCEL_CAP,
  OCTOPUS_COOLDOWN,
  computeHeronCooldown,
} from './crew.ts';

export interface WeaponFireContext {
  player: PlayerState;
  dt: number;
  attractDemo: boolean;
  bullets: Bullet[];
  shotDmgMult: number;
  playSfx: (id: SfxId) => void;
  addMuzzleFlash: (x: number, y: number, r: number, color: string) => void;
}

/** Returns relative crew offsets around the player ship for the current formation. */
export function getCrewOffsets(
  formation: Formation,
  focusing: boolean,
): Array<{ x: number; y: number }> {
  if (formation === 'focus' || focusing) {
    return [
      { x: -24, y: -22 },
      { x: 24, y: -22 },
      { x: -32, y: 12 },
      { x: 32, y: 12 },
    ];
  }
  return [
    { x: -48, y: -8 },
    { x: 48, y: -8 },
    { x: -44, y: 26 },
    { x: 44, y: 26 },
  ];
}

/** Pushes a standard player projectile with chassis damage scaling applied. */
export function spawnPlayerBullet(
  bullets: Bullet[],
  style: BulletStyle,
  x: number,
  y: number,
  vx: number,
  vy: number,
  damage: number,
  shotDmgMult = 1,
  pierce = 0,
): void {
  bullets.push({
    owner: 'player',
    style,
    x,
    y,
    vx,
    vy,
    r: style === 'salt' ? 6 : 5,
    damage: Math.round(damage * shotDmgMult),
    age: 0,
    maxAge: 2.0,
    pierce,
    homing: false,
    slowOnHit: false,
    armorBreak: false,
    grazed: false,
    spin: 0,
    dead: false,
  });
}

/** Advances weapon cooldowns and spawns main salt shots and active crew weapons. */
export function firePlayerWeapons(ctx: WeaponFireContext): void {
  const p = ctx.player;
  const tight = p.formation === 'focus' || p.focusing;

  p.fireCooldown -= ctx.dt;
  if (p.fireCooldown <= 0) {
    p.fireCooldown = Math.max(0.082, 0.12 - p.weaponLv * 0.008);
    if (!ctx.attractDemo) ctx.playSfx('shoot');
    const lv = p.weaponLv;
    const spread = tight ? 6 : 12;
    ctx.addMuzzleFlash(p.x, p.y - 28, 9 + lv, PALETTE.iceCyan);

    if (lv === 1) {
      spawnPlayerBullet(ctx.bullets, 'salt', p.x - 8, p.y - 22, 0, -760, 12, ctx.shotDmgMult);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x + 8, p.y - 22, 0, -760, 12, ctx.shotDmgMult);
    } else if (lv === 2) {
      spawnPlayerBullet(ctx.bullets, 'salt', p.x, p.y - 26, 0, -800, 13, ctx.shotDmgMult);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x - 12, p.y - 18, -spread * 3, -760, 11, ctx.shotDmgMult);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x + 12, p.y - 18, spread * 3, -760, 11, ctx.shotDmgMult);
    } else if (lv === 3) {
      spawnPlayerBullet(ctx.bullets, 'salt', p.x - 7, p.y - 24, 0, -820, 13, ctx.shotDmgMult);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x + 7, p.y - 24, 0, -820, 13, ctx.shotDmgMult);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x - 18, p.y - 14, -spread * 5, -760, 11, ctx.shotDmgMult);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x + 18, p.y - 14, spread * 5, -760, 11, ctx.shotDmgMult);
    } else {
      const pierce = lv >= 5 ? 1 : 0;
      const dmg = lv >= 5 ? 14 : 12;
      spawnPlayerBullet(ctx.bullets, 'salt', p.x, p.y - 28, 0, -840, dmg + 2, ctx.shotDmgMult, pierce);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x - 11, p.y - 22, -spread * 2, -800, dmg, ctx.shotDmgMult, pierce);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x + 11, p.y - 22, spread * 2, -800, dmg, ctx.shotDmgMult, pierce);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x - 22, p.y - 12, -spread * 7, -750, dmg - 1, ctx.shotDmgMult);
      spawnPlayerBullet(ctx.bullets, 'salt', p.x + 22, p.y - 12, spread * 7, -750, dmg - 1, ctx.shotDmgMult);
    }
  }

  const offsets = getCrewOffsets(p.formation, p.focusing);

  const pigIdx = p.crew.indexOf('pigeon');
  if (pigIdx >= 0 && offsets[pigIdx]) {
    p.pigeonCooldown -= ctx.dt;
    if (p.pigeonCooldown <= 0) {
      p.pigeonCooldown = 0.2;
      const o = offsets[pigIdx];
      ctx.addMuzzleFlash(p.x + o.x, p.y + o.y - 14, 7, PALETTE.cream);
      spawnPlayerBullet(ctx.bullets, 'feather', p.x + o.x, p.y + o.y - 12, 0, -860, 11, ctx.shotDmgMult);
    }
  }

  const jlyIdx = p.crew.indexOf('jellyfish');
  if (jlyIdx >= 0 && offsets[jlyIdx]) {
    p.jellyCooldown -= ctx.dt;
    if (p.jellyCooldown <= 0) {
      p.jellyCooldown = 0.42;
      const o = offsets[jlyIdx];
      ctx.addMuzzleFlash(p.x + o.x, p.y + o.y - 10, 8, PALETTE.jellyCyan);
      ctx.bullets.push({
        owner: 'player',
        style: 'jelly-arc',
        x: p.x + o.x,
        y: p.y + o.y - 8,
        vx: tight ? 0 : 90,
        vy: -420,
        r: 6,
        damage: 18,
        age: 0,
        maxAge: 3.0,
        pierce: 0,
        homing: true,
        slowOnHit: false,
        armorBreak: false,
        grazed: false,
        spin: 0,
        dead: false,
      });
    }
  }

  const pufIdx = p.crew.indexOf('pufferfish');
  if (pufIdx >= 0 && offsets[pufIdx]) {
    p.pufferCooldown -= ctx.dt;
    if (p.pufferCooldown <= 0) {
      p.pufferCooldown = 0.56;
      p.pufferPuffTimer = 0.22;
      const o = offsets[pufIdx];
      ctx.addMuzzleFlash(p.x + o.x, p.y + o.y - 8, 9, PALETTE.pufferCream);
      const angles = tight ? [-0.14, 0, 0.14] : [-0.42, -0.21, 0, 0.21, 0.42];
      for (const a of angles) {
        ctx.bullets.push({
          owner: 'player',
          style: 'puffer-spine',
          x: p.x + o.x,
          y: p.y + o.y - 6,
          vx: Math.sin(a) * 560,
          vy: -Math.cos(a) * 560,
          r: 5,
          damage: 9,
          age: 0,
          maxAge: 1.4,
          pierce: 0,
          homing: false,
          slowOnHit: true,
          armorBreak: false,
          grazed: false,
          spin: 0,
          dead: false,
        });
      }
    }
  }

  const mntIdx = p.crew.indexOf('mantis');
  if (mntIdx >= 0 && offsets[mntIdx]) {
    p.mantisCooldown -= ctx.dt;
    if (p.mantisCooldown <= 0) {
      p.mantisCooldown = 1.4;
      p.mantisPunchTimer = 0.28;
      const o = offsets[mntIdx];
      ctx.addMuzzleFlash(p.x + o.x, p.y + o.y - 16, 13, PALETTE.mantisEmerald);
      ctx.bullets.push({
        owner: 'player',
        style: 'mantis-orb',
        x: p.x + o.x,
        y: p.y + o.y - 12,
        vx: 0,
        vy: -520,
        r: 13,
        damage: 58,
        age: 0,
        maxAge: 2.0,
        pierce: 1,
        homing: false,
        slowOnHit: false,
        armorBreak: true,
        grazed: false,
        spin: 0,
        dead: false,
      });
    }
  }

  const heronIdx = p.crew.indexOf('heron');
  if (heronIdx >= 0 && offsets[heronIdx]) {
    p.heronCooldown -= ctx.dt;
    if (p.heronCooldown <= 0) {
      p.heronCooldown = computeHeronCooldown(p.focusing, p.formation);
      p.heronStrikeTimer = 0.24;
      const o = offsets[heronIdx];
      ctx.addMuzzleFlash(p.x + o.x, p.y + o.y - 14, 12, PALETTE.iceCyan);
      ctx.bullets.push({
        owner: 'player',
        style: 'heron-wave',
        x: p.x + o.x,
        y: p.y + o.y - 12,
        vx: 0,
        vy: -640,
        r: 26,
        damage: Math.round(32 * ctx.shotDmgMult),
        age: 0,
        maxAge: 1.6,
        pierce: 2,
        bulletCancels: HERON_BULLET_CANCEL_CAP,
        homing: false,
        slowOnHit: false,
        armorBreak: false,
        grazed: false,
        spin: 0,
        dead: false,
      });
    }
  }

  const octoIdx = p.crew.indexOf('octopus');
  if (octoIdx >= 0 && offsets[octoIdx]) {
    p.octopusCooldown -= ctx.dt;
    if (p.octopusCooldown <= 0) {
      p.octopusCooldown = OCTOPUS_COOLDOWN;
      p.octopusPulseTimer = 0.24;
      const o = offsets[octoIdx];
      ctx.addMuzzleFlash(p.x + o.x, p.y + o.y - 16, 10, '#3388FF');
      ctx.bullets.push({
        owner: 'player',
        style: 'octopus-beam',
        x: p.x + o.x,
        y: p.y + o.y - 14,
        vx: 0,
        vy: -980,
        r: 6,
        damage: Math.round(34 * ctx.shotDmgMult),
        age: 0,
        maxAge: 1.3,
        pierce: 2,
        appliesVenom: true,
        homing: false,
        slowOnHit: false,
        armorBreak: false,
        grazed: false,
        spin: 0,
        dead: false,
      });
    }
  }
}
