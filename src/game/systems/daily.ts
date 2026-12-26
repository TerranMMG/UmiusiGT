import { GAME_W } from '../constants.ts';
import type { BossKind, CrewId, EnemyKind, EnemySpec, FormationMotion, WaveEvent } from '../types.ts';
import { buildActiveCrewOrder } from './crew.ts';
import { createRng, dateToSeed, getUtcDateKey } from './prng.ts';

export const ARMOR_CONVOY_SHIELD_MULT = 1.6;

/**
 * Returns starting crew for a Daily run from the player's own 6-pick-4 loadout.
 * `armor_convoy` deploys slots ★1 and 2 instead of injecting a hardcoded Mantis.
 */
export function getDailyStarterCrew(
  crewLoadout: readonly CrewId[],
  modifiers: readonly DailyModifierId[],
): CrewId[] {
  const order = buildActiveCrewOrder(crewLoadout);
  return modifiers.includes('armor_convoy') ? [order[0], order[1]] : [order[0]];
}

/**
 * Returns the cheese-shield damage multiplier for a player bullet.
 */
export function computeShieldDamageMult(
  armorBreak: boolean,
  hasArmorConvoy: boolean,
): number {
  return (armorBreak ? 2.6 : 1) * (hasArmorConvoy ? ARMOR_CONVOY_SHIELD_MULT : 1);
}

export type DailyModifierId =
  | 'solar_flare'
  | 'double_fries'
  | 'turbo_fizz'
  | 'armor_convoy'
  | 'glass_cannon'
  | 'point_blank';

export const ALL_DAILY_MODIFIERS: readonly DailyModifierId[] = [
  'solar_flare',
  'double_fries',
  'turbo_fizz',
  'armor_convoy',
  'glass_cannon',
  'point_blank',
];

export interface DailyConfig {
  dateKey: string;
  seed: number;
  stageIndex: 0 | 1 | 2 | 3;
  bossKind: BossKind;
  modifiers: [DailyModifierId, DailyModifierId];
  durationSec: number;
}

const BOSS_OPTIONS: readonly BossKind[] = [
  'hauler-boss',
  'burger-boss',
  'emperor-boss',
  'drive-thru-boss',
];

/**
 * Generates a 100% deterministic Daily Grand Tour config for a UTC date key (`YYYY-MM-DD`).
 */
export function getDailyConfig(dateKey: string = getUtcDateKey()): DailyConfig {
  const seed = dateToSeed(dateKey);
  const rng = createRng(seed);
  const stageIndex = rng.int(0, 3) as 0 | 1 | 2 | 3;
  const bossKind = rng.pick(BOSS_OPTIONS);

  const pool = [...ALL_DAILY_MODIFIERS];
  const firstIdx = rng.int(0, pool.length - 1);
  const first = pool.splice(firstIdx, 1)[0];
  const second = rng.pick(pool);

  return {
    dateKey,
    seed,
    stageIndex,
    bossKind,
    modifiers: [first, second],
    durationSec: 75,
  };
}

function makeRow(
  kind: EnemyKind,
  count: number,
  yStart: number,
  formationId: number,
  motion: FormationMotion,
  hpMult: number,
  opts: Partial<EnemySpec> = {},
): EnemySpec[] {
  const out: EnemySpec[] = [];
  const margin = 58;
  const span = GAME_W - margin * 2;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    out.push({
      kind,
      x: margin + span * t,
      y: yStart - Math.abs(i - (count - 1) / 2) * 18,
      hpMult,
      formationId,
      motion,
      ...opts,
    });
  }
  return out;
}

function makeTrain(
  kind: EnemyKind,
  count: number,
  side: 'left' | 'right',
  formationId: number,
  hpMult: number,
): EnemySpec[] {
  const out: EnemySpec[] = [];
  const x = side === 'left' ? 76 : GAME_W - 76;
  const motion: FormationMotion = side === 'left' ? 'swoop-l' : 'swoop-r';
  for (let i = 0; i < count; i++) {
    out.push({ kind, x, y: -36 - i * 44, hpMult, formationId, motion });
  }
  return out;
}

/**
 * Builds 10 deterministic waves (`0.9s`–`68s`) for the Daily Grand Tour,
 * including a guaranteed mid-boss at `34s` and modifier-aware escorts.
 */
export function buildDailyWaves(config: DailyConfig): WaveEvent[] {
  const rng = createRng(config.seed ^ 0x9e3779b9);
  const hasArmor = config.modifiers.includes('armor_convoy');
  const hasDoubleFries = config.modifiers.includes('double_fries');

  const times = [0.9, 6.2, 12.8, 19.6, 26.5, 34.0, 44.5, 52.0, 59.5, 67.2];
  const fodderKinds: readonly EnemyKind[] = ['snail', 'ketchup', 'cone'];
  const midKinds: readonly EnemyKind[] = ['hauler', 'fryer', 'elite-slug'];
  const heavyKinds: readonly EnemyKind[] = ['hauler', 'fryer', 'cheese-guard', 'elite-slug', 'flare-mirror'];

  return times.map((time, idx) => {
    const formationBase = 1200 + idx * 10;
    const hpScale = 0.95 + idx * 0.05;

    if (idx === 5) {
      const midKind = rng.pick(midKinds);
      const specs: EnemySpec[] = [
        {
          kind: midKind,
          x: GAME_W / 2,
          y: -80,
          isMidBoss: true,
          motion: 'midboss',
          hpMult: 6.8,
          dropsArch: true,
          dropsCrate: true,
          dropsSoda: true,
          dropsPower: true,
        },
        { kind: 'ketchup', x: -34, y: 185, formationId: formationBase, motion: 'flank-l', hpMult: 1.05 },
        { kind: 'ketchup', x: GAME_W + 34, y: 185, formationId: formationBase, motion: 'flank-r', hpMult: 1.05 },
      ];
      if (hasArmor) {
        specs.push({ kind: 'cheese-guard', x: 130, y: -52, hpMult: 1.0 });
      }
      return { time, triggered: false, spawn: () => specs };
    }

    const pattern = rng.int(0, 2);
    const fKind = rng.pick(fodderKinds);
    const hKind = rng.pick(heavyKinds);
    const side: 'left' | 'right' = rng.next() < 0.5 ? 'left' : 'right';
    const powerWave = idx === 1 || idx === 6;
    const iceWave = idx === 3 || idx === 8;

    const specs: EnemySpec[] = [];
    if (pattern === 0) {
      specs.push(...makeTrain(fKind, 5, side, formationBase, hpScale));
      specs.push({
        kind: hKind,
        x: side === 'left' ? GAME_W - 120 : 120,
        y: -52,
        dropsArch: true,
        dropsCrate: idx === 2,
        dropsSoda: idx % 2 === 0,
        dropsPower: powerWave,
        dropsIce: iceWave,
        motion: 'sine',
        hpMult: hpScale,
      });
    } else if (pattern === 1) {
      specs.push(...makeRow(fKind, 5, -36, formationBase, 'straight', hpScale));
      specs.push({
        kind: 'hauler',
        x: GAME_W / 2,
        y: -78,
        dropsArch: true,
        dropsCrate: idx === 2,
        dropsPower: powerWave,
        dropsSoda: true,
        motion: 'sine',
        hpMult: hpScale,
      });
    } else {
      specs.push(...makeTrain(fKind, 4, 'left', formationBase, hpScale));
      specs.push(...makeTrain(fKind, 4, 'right', formationBase + 1, hpScale));
      specs.push({
        kind: hKind,
        x: GAME_W / 2,
        y: -60,
        dropsArch: true,
        dropsCrate: idx === 2,
        dropsIce: iceWave,
        motion: 'straight',
        hpMult: hpScale,
      });
    }

    if (hasDoubleFries && idx % 2 === 0) {
      specs.push({
        kind: 'hauler',
        x: idx % 4 === 0 ? 105 : GAME_W - 105,
        y: -96,
        dropsArch: true,
        dropsSoda: true,
        motion: 'sine',
        hpMult: 0.95,
      });
    }

    if (hasArmor && (idx === 2 || idx === 4 || idx === 7)) {
      specs.push({
        kind: 'cheese-guard',
        x: idx === 4 ? GAME_W - 125 : 125,
        y: -48,
        formationId: formationBase + 2,
        hpMult: 1.0,
      });
    }

    return { time, triggered: false, spawn: () => specs };
  });
}
