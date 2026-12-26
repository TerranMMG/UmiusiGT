import { GAME_W } from '../constants.ts';
import type {
  BossKind,
  CrewId,
  EnemyKind,
  EnemySpec,
  FormationMotion,
  GameMode,
  WaveEvent,
} from '../types.ts';

export function modeAllowsUnlimitedContinues(mode: GameMode): boolean {
  return mode === 'campaign' || mode === 'endless' || mode === 'practice';
}

export interface PracticeConfig {
  stageIndex: 0 | 1 | 2 | 3 | 4;
  startAtBoss: boolean;
  weaponLv: 1 | 2 | 3 | 4 | 5;
  crew: CrewId[];
}

export const ALL_CREW: readonly CrewId[] = [
  'pigeon',
  'jellyfish',
  'pufferfish',
  'mantis',
  'heron',
  'octopus',
];

export const DEFAULT_PRACTICE_CONFIG: PracticeConfig = {
  stageIndex: 0,
  startAtBoss: false,
  weaponLv: 3,
  crew: ['pigeon', 'jellyfish', 'pufferfish', 'mantis'],
};

export function sanitizePracticeConfig(raw: Partial<PracticeConfig> | null | undefined): PracticeConfig {
  const src = raw ?? {};
  const stageIndex: 0 | 1 | 2 | 3 | 4 =
    src.stageIndex === 0 ||
    src.stageIndex === 1 ||
    src.stageIndex === 2 ||
    src.stageIndex === 3 ||
    src.stageIndex === 4
      ? src.stageIndex
      : DEFAULT_PRACTICE_CONFIG.stageIndex;
  const weaponLvNum = Number(src.weaponLv);
  const weaponLv: 1 | 2 | 3 | 4 | 5 =
    weaponLvNum === 1 ||
    weaponLvNum === 2 ||
    weaponLvNum === 3 ||
    weaponLvNum === 4 ||
    weaponLvNum === 5
      ? weaponLvNum
      : DEFAULT_PRACTICE_CONFIG.weaponLv;
  const crew = Array.isArray(src.crew)
    ? ALL_CREW.filter((c) => src.crew!.includes(c)).slice(0, 4)
    : [...DEFAULT_PRACTICE_CONFIG.crew];

  return {
    stageIndex,
    startAtBoss: Boolean(src.startAtBoss),
    weaponLv,
    crew,
  };
}

export interface BossRushEncounter {
  id: string;
  stageIndex: 0 | 1 | 2 | 3 | 4;
  kind: 'midboss' | 'boss';
  enemyKind?: EnemyKind;
  bossKind?: BossKind;
  hpMult: number;
}

export const BOSS_RUSH_ENCOUNTERS: readonly BossRushEncounter[] = [
  { id: 's1-mid', stageIndex: 0, kind: 'midboss', enemyKind: 'hauler', hpMult: 6.2 },
  { id: 's1-boss', stageIndex: 0, kind: 'boss', bossKind: 'hauler-boss', hpMult: 0.92 },
  { id: 's2-mid', stageIndex: 1, kind: 'midboss', enemyKind: 'fryer', hpMult: 7.4 },
  { id: 's2-boss', stageIndex: 1, kind: 'boss', bossKind: 'burger-boss', hpMult: 0.9 },
  { id: 's3-mid', stageIndex: 2, kind: 'midboss', enemyKind: 'elite-slug', hpMult: 8.2 },
  { id: 's3-boss', stageIndex: 2, kind: 'boss', bossKind: 'emperor-boss', hpMult: 0.88 },
];

export const BOSS_RUSH_EX_ENCOUNTERS: readonly BossRushEncounter[] = [
  ...BOSS_RUSH_ENCOUNTERS,
  { id: 's4-boss', stageIndex: 3, kind: 'boss', bossKind: 'drive-thru-boss', hpMult: 0.92 },
  { id: 'tlb', stageIndex: 3, kind: 'boss', bossKind: 'tlb-fortress', hpMult: 0.85 },
];

export const CARAVAN_DURATION_SEC = 120;
export const CARAVAN_BOSS_TIME_SEC = 92;

function row(
  kind: EnemyKind,
  count: number,
  yStart: number,
  formationId: number,
  motion: FormationMotion,
  hpMult: number,
  opts: Partial<EnemySpec> = {},
): EnemySpec[] {
  const out: EnemySpec[] = [];
  const margin = 56;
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

function train(
  kind: EnemyKind,
  count: number,
  side: 'left' | 'right',
  formationId: number,
  hpMult: number,
): EnemySpec[] {
  const out: EnemySpec[] = [];
  const x = side === 'left' ? 74 : GAME_W - 74;
  const motion: FormationMotion = side === 'left' ? 'swoop-l' : 'swoop-r';
  for (let i = 0; i < count; i++) {
    out.push({ kind, x, y: -36 - i * 44, hpMult, formationId, motion });
  }
  return out;
}

/**
 * Tightly choreographed 2-minute Caravan score-attack wave script (all spawns < 92s).
 */
export function buildCaravanWaves(): WaveEvent[] {
  return [
    { time: 0.8, triggered: false, spawn: () => train('snail', 6, 'left', 901, 0.9) },
    { time: 2.8, triggered: false, spawn: () => train('snail', 6, 'right', 902, 0.9) },
    {
      time: 5.5,
      triggered: false,
      spawn: () => [
        { kind: 'hauler', x: 120, y: -40, dropsArch: true, dropsPower: true, motion: 'sine', formationId: 903, hpMult: 1.0 },
        { kind: 'hauler', x: GAME_W - 120, y: -40, dropsArch: true, dropsSoda: true, motion: 'sine', formationId: 903, hpMult: 1.0 },
        ...row('ketchup', 5, -90, 904, 'straight', 0.95),
      ],
    },
    {
      time: 12.0,
      triggered: false,
      spawn: () => [
        ...train('ketchup', 5, 'left', 905, 1.0),
        ...train('ketchup', 5, 'right', 906, 1.0),
      ],
    },
    {
      time: 18.5,
      triggered: false,
      spawn: () => [
        ...row('cone', 5, -36, 907, 'straight', 1.0),
        { kind: 'hauler', x: GAME_W / 2, y: -70, dropsArch: true, dropsSoda: true, motion: 'sine', hpMult: 1.1 },
      ],
    },
    {
      time: 26.0,
      triggered: false,
      spawn: () => [
        { kind: 'cheese-guard', x: 130, y: -46, formationId: 908, hpMult: 1.0 },
        { kind: 'cheese-guard', x: GAME_W - 130, y: -46, dropsSoda: true, formationId: 908, hpMult: 1.0 },
        ...row('snail', 7, -86, 909, 'sine', 1.05, { paramA: 1 }),
      ],
    },
    {
      time: 34.5,
      triggered: false,
      spawn: () => [
        { kind: 'fryer', x: 110, y: -44, dropsSoda: true, formationId: 910, hpMult: 1.05 },
        { kind: 'fryer', x: GAME_W / 2, y: -64, dropsPower: true, dropsArch: true, formationId: 910, hpMult: 1.1 },
        { kind: 'fryer', x: GAME_W - 110, y: -44, formationId: 910, hpMult: 1.05 },
      ],
    },
    {
      time: 44.0,
      triggered: false,
      spawn: () => [
        {
          kind: 'fryer',
          x: GAME_W / 2,
          y: -80,
          isMidBoss: true,
          motion: 'midboss',
          hpMult: 6.4,
          dropsArch: true,
          dropsSoda: true,
          dropsPower: true,
        },
        { kind: 'ketchup', x: -34, y: 180, formationId: 911, motion: 'flank-l', hpMult: 1.0 },
        { kind: 'ketchup', x: GAME_W + 34, y: 180, formationId: 911, motion: 'flank-r', hpMult: 1.0 },
      ],
    },
    {
      time: 56.5,
      triggered: false,
      spawn: () => [
        ...row('snail', 8, -32, 912, 'sine', 1.15, { paramA: -1 }),
        { kind: 'hauler', x: 135, y: -88, dropsArch: true, dropsIce: true, motion: 'sine', hpMult: 1.15 },
        { kind: 'hauler', x: GAME_W - 135, y: -88, dropsArch: true, dropsSoda: true, motion: 'sine', hpMult: 1.15 },
      ],
    },
    {
      time: 65.5,
      triggered: false,
      spawn: () => [
        ...train('cone', 4, 'left', 913, 1.1),
        ...train('cone', 4, 'right', 914, 1.1),
        { kind: 'elite-slug', x: GAME_W / 2, y: -60, dropsArch: true, hpMult: 1.15 },
      ],
    },
    {
      time: 74.0,
      triggered: false,
      spawn: () => [
        { kind: 'cheese-guard', x: 118, y: -42, dropsSoda: true, formationId: 915, hpMult: 1.1 },
        { kind: 'cheese-guard', x: GAME_W - 118, y: -42, dropsPower: true, formationId: 915, hpMult: 1.1 },
        { kind: 'flare-mirror', x: GAME_W / 2, y: -74, dropsArch: true, hpMult: 1.0 },
      ],
    },
    {
      time: 82.0,
      triggered: false,
      spawn: () => [
        { kind: 'elite-slug', x: 112, y: -48, formationId: 916, hpMult: 1.15 },
        { kind: 'elite-slug', x: GAME_W - 112, y: -48, formationId: 916, hpMult: 1.15 },
        ...row('ketchup', 6, -92, 917, 'straight', 1.15),
        { kind: 'hauler', x: GAME_W / 2, y: -120, dropsArch: true, dropsSoda: true, motion: 'sine', hpMult: 1.2 },
      ],
    },
  ];
}
