import { GAME_W } from '../constants.ts';
import type {
  BossKind,
  BossPart,
  BossState,
  CrewId,
  EnemyKind,
  EnemySpec,
  FormationMotion,
  WaveEvent,
} from '../types.ts';
import { laneCenterX } from './returnLoop.ts';

export interface StageConfig {
  index: number;
  startLy: number;
  endLy: number;
  durationSec: number;
  bossKind: BossKind;
  hasHeatwave: boolean;
  bgm: 'stage1' | 'stage2' | 'stage3' | 'stage4';
  waves: () => WaveEvent[];
}

export const CREW_ORDER: CrewId[] = ['pigeon', 'jellyfish', 'pufferfish', 'mantis'];

function squadRow(
  kind: EnemyKind,
  count: number,
  yStart: number,
  spacingY: number,
  formationId: number,
  motion: FormationMotion,
  hpMult = 1,
  opts: Partial<EnemySpec> = {},
): EnemySpec[] {
  const out: EnemySpec[] = [];
  const margin = 60;
  const span = GAME_W - margin * 2;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    out.push({
      kind,
      x: margin + span * t,
      y: yStart - Math.abs(i - (count - 1) / 2) * spacingY,
      hpMult,
      formationId,
      motion,
      ...opts,
    });
  }
  return out;
}

function swoopTrain(
  kind: EnemyKind,
  count: number,
  side: 'left' | 'right',
  formationId: number,
  hpMult = 1,
): EnemySpec[] {
  const out: EnemySpec[] = [];
  const x = side === 'left' ? 76 : GAME_W - 76;
  const motion: FormationMotion = side === 'left' ? 'swoop-l' : 'swoop-r';
  for (let i = 0; i < count; i++) {
    out.push({
      kind,
      x,
      y: -36 - i * 48,
      hpMult,
      formationId,
      motion,
    });
  }
  return out;
}

function flankPair(
  kind: EnemyKind,
  y: number,
  formationId: number,
  hpMult = 1,
  opts: Partial<EnemySpec> = {},
): EnemySpec[] {
  return [
    { kind, x: -34, y, formationId, motion: 'flank-l', hpMult, ...opts },
    { kind, x: GAME_W + 34, y: y + 18, formationId, motion: 'flank-r', hpMult, ...opts },
  ];
}

function buildStage1Waves(): WaveEvent[] {
  return [
    {
      time: 0.9,
      triggered: false,
      spawn: ({ endlessLoop }) =>
        swoopTrain('snail', 5, 'left', 101, 1 + endlessLoop * 0.35),
    },
    {
      time: 3.8,
      triggered: false,
      spawn: ({ endlessLoop }) =>
        swoopTrain('snail', 5, 'right', 102, 1 + endlessLoop * 0.35),
    },
    {
      time: 6.4,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'hauler', x: 120, y: -42, dropsArch: true, formationId: 103, motion: 'sine', hpMult: 1.05 + endlessLoop * 0.35 },
        { kind: 'hauler', x: GAME_W - 120, y: -70, dropsArch: true, dropsSoda: true, formationId: 103, motion: 'sine', hpMult: 1.05 + endlessLoop * 0.35 },
        ...flankPair('ketchup', 150, 104, 1 + endlessLoop * 0.35),
      ],
    },
    {
      time: 10.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('ketchup', 5, -36, 20, 105, 'straight', 1.05 + endlessLoop * 0.35),
      ],
    },
    {
      time: 14.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'hauler', x: GAME_W / 2, y: -45, dropsArch: true, dropsPower: true, motion: 'sine', hpMult: 1.2 + endlessLoop * 0.35 },
        ...swoopTrain('snail', 4, 'left', 106, 1 + endlessLoop * 0.3),
        ...swoopTrain('snail', 4, 'right', 107, 1 + endlessLoop * 0.3),
      ],
    },
    {
      time: 19.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...flankPair('cone', 165, 108, 1.05 + endlessLoop * 0.35),
        ...squadRow('snail', 6, -32, 16, 109, 'sine', 1.1 + endlessLoop * 0.35, { paramA: 1 }),
      ],
    },
    // Stage 1 Mid-Boss!
    {
      time: 23.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'hauler',
          x: GAME_W / 2,
          y: -80,
          isMidBoss: true,
          motion: 'midboss',
          hpMult: 6.5 + endlessLoop * 2.2,
          dropsArch: true,
          dropsCrate: true,
          dropsSoda: true,
        },
        ...flankPair('snail', 220, 110, 1 + endlessLoop * 0.3),
      ],
    },
    {
      time: 31.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('ketchup', 4, -36, 24, 111, 'straight', 1.15 + endlessLoop * 0.35),
        { kind: 'hauler', x: 110, y: -60, dropsArch: true, dropsIce: true, motion: 'sine', hpMult: 1.25 + endlessLoop * 0.35 },
        { kind: 'fryer', x: GAME_W - 110, y: -60, dropsSoda: true, motion: 'straight', hpMult: 1.2 + endlessLoop * 0.35 },
      ],
    },
    {
      time: 36.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...swoopTrain('ketchup', 4, 'left', 112, 1.15 + endlessLoop * 0.35),
        ...swoopTrain('ketchup', 4, 'right', 113, 1.15 + endlessLoop * 0.35),
        { kind: 'hauler', x: GAME_W * 0.5, y: -50, dropsArch: true, dropsPower: true, motion: 'sine', hpMult: 1.25 + endlessLoop * 0.35 },
      ],
    },
    {
      time: 41.4,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('snail', 7, -30, 16, 114, 'sine', 1.2 + endlessLoop * 0.35, { paramA: 1 }),
        { kind: 'fryer', x: 130, y: -100, hpMult: 1.25 + endlessLoop * 0.35 },
        { kind: 'fryer', x: GAME_W - 130, y: -100, hpMult: 1.25 + endlessLoop * 0.35 },
      ],
    },
  ];
}

function buildStage2Waves(): WaveEvent[] {
  return [
    {
      time: 0.9,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'fryer', x: 120, y: -40, dropsSoda: true, formationId: 201, hpMult: 1.05 + endlessLoop * 0.4 },
        { kind: 'fryer', x: GAME_W - 120, y: -40, formationId: 201, hpMult: 1.05 + endlessLoop * 0.4 },
        { kind: 'hauler', x: GAME_W / 2, y: -68, dropsArch: true, dropsPower: true, motion: 'sine', hpMult: 1.15 + endlessLoop * 0.4 },
      ],
    },
    {
      time: 5.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...swoopTrain('cone', 4, 'left', 202, 1.05 + endlessLoop * 0.4),
        ...flankPair('ketchup', 175, 203, 1.1 + endlessLoop * 0.4),
      ],
    },
    {
      time: 9.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'cheese-guard', x: GAME_W * 0.28, y: -48, formationId: 204, hpMult: 1.05 + endlessLoop * 0.4 },
        { kind: 'cheese-guard', x: GAME_W * 0.72, y: -48, formationId: 204, dropsSoda: true, hpMult: 1.05 + endlessLoop * 0.4 },
        ...squadRow('snail', 6, -90, 14, 205, 'sine', 1.2 + endlessLoop * 0.4, { paramA: -1 }),
      ],
    },
    {
      time: 14.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'hauler', x: 110, y: -42, dropsArch: true, hpMult: 1.2 + endlessLoop * 0.4 },
        { kind: 'cone', x: GAME_W / 2, y: -55, dropsPower: true, hpMult: 1.2 + endlessLoop * 0.4 },
        { kind: 'hauler', x: GAME_W - 110, y: -42, dropsArch: true, dropsIce: true, hpMult: 1.2 + endlessLoop * 0.4 },
        ...swoopTrain('ketchup', 4, 'right', 206, 1.15 + endlessLoop * 0.4),
      ],
    },
    // Stage 2 Mid-Boss!
    {
      time: 21.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'fryer',
          x: GAME_W / 2,
          y: -80,
          isMidBoss: true,
          motion: 'midboss',
          hpMult: 7.8 + endlessLoop * 2.8,
          dropsArch: true,
          dropsCrate: true,
          dropsSoda: true,
        },
        ...flankPair('cone', 200, 207, 1.15 + endlessLoop * 0.4),
      ],
    },
    {
      time: 29.8,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('fryer', 3, -48, 22, 208, 'straight', 1.3 + endlessLoop * 0.4, { dropsSoda: true }),
        ...swoopTrain('snail', 5, 'left', 209, 1.25 + endlessLoop * 0.4),
      ],
    },
    {
      time: 34.8,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'cheese-guard', x: 120, y: -42, hpMult: 1.25 + endlessLoop * 0.4 },
        { kind: 'cheese-guard', x: GAME_W - 120, y: -42, dropsIce: true, hpMult: 1.25 + endlessLoop * 0.4 },
        { kind: 'hauler', x: GAME_W / 2, y: -88, dropsArch: true, dropsCrate: true, motion: 'sine', hpMult: 1.35 + endlessLoop * 0.4 },
        ...flankPair('ketchup', 165, 210, 1.2 + endlessLoop * 0.4),
      ],
    },
    {
      time: 40.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('cone', 5, -40, 22, 211, 'straight', 1.25 + endlessLoop * 0.4),
        ...swoopTrain('ketchup', 4, 'right', 212, 1.2 + endlessLoop * 0.4),
      ],
    },
  ];
}

function buildStage3Waves(): WaveEvent[] {
  return [
    {
      time: 0.9,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'elite-slug', x: GAME_W * 0.25, y: -45, formationId: 301, hpMult: 1.1 + endlessLoop * 0.45 },
        { kind: 'elite-slug', x: GAME_W * 0.75, y: -45, formationId: 301, dropsSoda: true, hpMult: 1.1 + endlessLoop * 0.45 },
        // Backup guarantee: #4 Mantis Shrimp joins right at the start of Stage 3 if missed in late Stage 2!
        { kind: 'hauler', x: GAME_W / 2, y: -80, dropsArch: true, dropsCrate: true, motion: 'sine', hpMult: 1.25 + endlessLoop * 0.45 },
      ],
    },
    {
      time: 5.5,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'flare-mirror', x: 115, y: -50, formationId: 302, hpMult: 1.05 + endlessLoop * 0.45 },
        { kind: 'flare-mirror', x: GAME_W - 115, y: -50, formationId: 302, dropsIce: true, hpMult: 1.05 + endlessLoop * 0.45 },
        ...swoopTrain('snail', 5, 'left', 303, 1.3 + endlessLoop * 0.45),
        ...swoopTrain('snail', 5, 'right', 304, 1.3 + endlessLoop * 0.45),
      ],
    },
    {
      time: 11.4,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'cheese-guard', x: 135, y: -40, hpMult: 1.25 + endlessLoop * 0.45 },
        { kind: 'cheese-guard', x: GAME_W - 135, y: -40, hpMult: 1.25 + endlessLoop * 0.45 },
        { kind: 'elite-slug', x: GAME_W / 2, y: -80, dropsPower: true, dropsArch: true, hpMult: 1.3 + endlessLoop * 0.45 },
        ...flankPair('cone', 190, 305, 1.25 + endlessLoop * 0.45),
      ],
    },
    {
      time: 16.8,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('cone', 5, -36, 20, 306, 'straight', 1.25 + endlessLoop * 0.45),
        { kind: 'flare-mirror', x: GAME_W / 2, y: -90, dropsSoda: true, hpMult: 1.25 + endlessLoop * 0.45 },
      ],
    },
    // Stage 3 Mid-Boss!
    {
      time: 21.5,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'elite-slug',
          x: GAME_W / 2,
          y: -80,
          isMidBoss: true,
          motion: 'midboss',
          hpMult: 8.6 + endlessLoop * 3.0,
          dropsArch: true,
          dropsPower: true,
          dropsSoda: true,
        },
        ...flankPair('ketchup', 210, 307, 1.3 + endlessLoop * 0.45),
      ],
    },
    {
      time: 30.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'hauler', x: 100, y: -45, dropsArch: true, motion: 'sine', hpMult: 1.35 + endlessLoop * 0.45 },
        ...squadRow('fryer', 3, -65, 18, 308, 'straight', 1.35 + endlessLoop * 0.45),
        { kind: 'hauler', x: GAME_W - 100, y: -45, dropsArch: true, motion: 'sine', hpMult: 1.35 + endlessLoop * 0.45 },
      ],
    },
    {
      time: 35.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('elite-slug', 3, -42, 16, 309, 'straight', 1.35 + endlessLoop * 0.45, { dropsSoda: true }),
        ...swoopTrain('ketchup', 5, 'left', 310, 1.3 + endlessLoop * 0.45),
        ...swoopTrain('ketchup', 5, 'right', 311, 1.3 + endlessLoop * 0.45),
      ],
    },
    {
      time: 40.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        { kind: 'hauler', x: GAME_W * 0.25, y: -40, dropsArch: true, dropsPower: true, motion: 'sine', hpMult: 1.35 + endlessLoop * 0.45 },
        { kind: 'hauler', x: GAME_W * 0.75, y: -40, dropsArch: true, dropsIce: true, motion: 'sine', hpMult: 1.35 + endlessLoop * 0.45 },
        { kind: 'cheese-guard', x: GAME_W / 2, y: -85, dropsSoda: true, hpMult: 1.35 + endlessLoop * 0.45 },
        ...flankPair('flare-mirror', 160, 312, 1.2 + endlessLoop * 0.45),
      ],
    },
  ];
}

function buildStage4Waves(): WaveEvent[] {
  return [
    {
      time: 0.9,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('order-drone', 5, -36, 16, 401, 'straight', 1.05 + endlessLoop * 0.45),
        {
          kind: 'delivery-van',
          x: laneCenterX(1),
          y: -72,
          lane: 1,
          dropsSoda: true,
          hpMult: 1.05 + endlessLoop * 0.45,
        },
      ],
    },
    {
      time: 4.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 110,
          y: -44,
          tollGroupId: 4101,
          motion: 'straight',
          hpMult: 1.05 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 270,
          y: -44,
          tollGroupId: 4101,
          motion: 'straight',
          dropsArch: true,
          hpMult: 1.05 + endlessLoop * 0.45,
        },
        ...swoopTrain('order-drone', 5, 'right', 402, 1.05 + endlessLoop * 0.45),
      ],
    },
    {
      time: 8.8,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'delivery-van',
          x: laneCenterX(0),
          y: -48,
          lane: 0,
          hpMult: 1.1 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(2),
          y: -64,
          lane: 2,
          dropsSoda: true,
          hpMult: 1.1 + endlessLoop * 0.45,
        },
        {
          kind: 'hauler',
          x: GAME_W / 2,
          y: -80,
          dropsArch: true,
          dropsPower: true,
          motion: 'sine',
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        ...swoopTrain('order-drone', 4, 'left', 403, 1.08 + endlessLoop * 0.45),
      ],
    },
    {
      time: 13.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 270,
          y: -44,
          tollGroupId: 4102,
          motion: 'straight',
          hpMult: 1.1 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 430,
          y: -44,
          tollGroupId: 4102,
          motion: 'straight',
          dropsIce: true,
          hpMult: 1.1 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: laneCenterX(0),
          y: -62,
          dropsCrate: true,
          hpMult: 1.15 + endlessLoop * 0.45,
        },
        ...flankPair('order-drone', 175, 404, 1.1 + endlessLoop * 0.45),
      ],
    },
    {
      time: 17.4,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'delivery-van',
          x: laneCenterX(1),
          y: -48,
          lane: 1,
          dropsArch: true,
          dropsPower: true,
          hpMult: 1.15 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: 115,
          y: -60,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: GAME_W - 115,
          y: -60,
          dropsSoda: true,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        ...squadRow('order-drone', 4, -36, 18, 405, 'straight', 1.12 + endlessLoop * 0.45),
      ],
    },
    {
      time: 21.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 120,
          y: -44,
          tollGroupId: 4103,
          motion: 'straight',
          hpMult: 1.15 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 360,
          y: -44,
          tollGroupId: 4103,
          motion: 'straight',
          dropsArch: true,
          hpMult: 1.15 + endlessLoop * 0.45,
        },
        ...swoopTrain('cone', 4, 'left', 406, 1.15 + endlessLoop * 0.45),
        ...swoopTrain('cone', 4, 'right', 407, 1.15 + endlessLoop * 0.45),
      ],
    },
    // Stage 4 Mid-Boss!
    {
      time: 25.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'delivery-van',
          x: GAME_W / 2,
          y: -84,
          lane: 1,
          isMidBoss: true,
          motion: 'midboss',
          hpMult: 9.2 + endlessLoop * 3.0,
          dropsArch: true,
          dropsCrate: true,
          dropsSoda: true,
        },
        ...flankPair('order-drone', 200, 408, 1.15 + endlessLoop * 0.45),
      ],
    },
    {
      time: 33.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 120,
          y: -44,
          tollGroupId: 4104,
          motion: 'straight',
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 420,
          y: -44,
          tollGroupId: 4104,
          motion: 'straight',
          dropsArch: true,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        {
          kind: 'hauler',
          x: GAME_W / 2,
          y: -76,
          dropsArch: true,
          dropsPower: true,
          motion: 'sine',
          hpMult: 1.3 + endlessLoop * 0.45,
        },
        ...flankPair('ketchup', 165, 409, 1.2 + endlessLoop * 0.45),
      ],
    },
    {
      time: 37.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('order-drone', 5, -36, 18, 410, 'straight', 1.2 + endlessLoop * 0.45),
        {
          kind: 'delivery-van',
          x: laneCenterX(0),
          y: -82,
          lane: 0,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(2),
          y: -82,
          lane: 2,
          dropsSoda: true,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        {
          kind: 'elite-slug',
          x: laneCenterX(1),
          y: -64,
          dropsArch: true,
          hpMult: 1.22 + endlessLoop * 0.45,
        },
      ],
    },
    {
      time: 41.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 165,
          y: -44,
          tollGroupId: 4105,
          motion: 'straight',
          hpMult: 1.22 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 375,
          y: -44,
          tollGroupId: 4105,
          motion: 'straight',
          dropsIce: true,
          hpMult: 1.22 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: 110,
          y: -46,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: GAME_W - 110,
          y: -46,
          dropsSoda: true,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        ...swoopTrain('order-drone', 4, 'left', 411, 1.22 + endlessLoop * 0.45),
      ],
    },
    {
      time: 45.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'delivery-van',
          x: laneCenterX(0),
          y: -48,
          lane: 0,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(1),
          y: -76,
          lane: 1,
          dropsArch: true,
          dropsPower: true,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(2),
          y: -48,
          lane: 2,
          dropsSoda: true,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        ...flankPair('order-drone', 180, 412, 1.22 + endlessLoop * 0.45),
      ],
    },
    {
      time: 49.5,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 110,
          y: -44,
          tollGroupId: 4106,
          motion: 'straight',
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 430,
          y: -44,
          tollGroupId: 4106,
          motion: 'straight',
          dropsArch: true,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'elite-slug',
          x: 150,
          y: -58,
          hpMult: 1.28 + endlessLoop * 0.45,
        },
        {
          kind: 'elite-slug',
          x: GAME_W - 150,
          y: -58,
          dropsSoda: true,
          hpMult: 1.28 + endlessLoop * 0.45,
        },
        {
          kind: 'hauler',
          x: GAME_W / 2,
          y: -82,
          dropsArch: true,
          dropsIce: true,
          motion: 'sine',
          hpMult: 1.3 + endlessLoop * 0.45,
        },
      ],
    },
  ];
}

export function buildTlbSprintWaves(): WaveEvent[] {
  return [
    {
      time: 0.9,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('order-drone', 5, -34, 14, 451, 'straight', 1.2 + endlessLoop * 0.45),
        {
          kind: 'delivery-van',
          x: laneCenterX(1),
          y: -72,
          lane: 1,
          dropsArch: true,
          dropsSoda: true,
          hpMult: 1.15 + endlessLoop * 0.45,
        },
        ...flankPair('elite-slug', 165, 452, 1.2 + endlessLoop * 0.45),
      ],
    },
    {
      time: 5.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 115,
          y: -44,
          tollGroupId: 4501,
          motion: 'straight',
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 355,
          y: -44,
          tollGroupId: 4501,
          motion: 'straight',
          dropsArch: true,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        ...swoopTrain('order-drone', 5, 'left', 453, 1.2 + endlessLoop * 0.45),
        {
          kind: 'hauler',
          x: GAME_W / 2,
          y: -74,
          dropsPower: true,
          dropsSoda: true,
          motion: 'sine',
          hpMult: 1.25 + endlessLoop * 0.45,
        },
      ],
    },
    {
      time: 9.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'flare-mirror',
          x: 115,
          y: -52,
          hpMult: 1.18 + endlessLoop * 0.45,
        },
        {
          kind: 'flare-mirror',
          x: GAME_W - 115,
          y: -52,
          dropsIce: true,
          hpMult: 1.18 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(0),
          y: -52,
          lane: 0,
          dropsArch: true,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(2),
          y: -52,
          lane: 2,
          dropsSoda: true,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: laneCenterX(1),
          y: -66,
          hpMult: 1.2 + endlessLoop * 0.45,
        },
      ],
    },
    {
      time: 14.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 185,
          y: -44,
          tollGroupId: 4502,
          motion: 'straight',
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 425,
          y: -44,
          tollGroupId: 4502,
          motion: 'straight',
          dropsArch: true,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        ...squadRow('cone', 5, -36, 18, 454, 'straight', 1.22 + endlessLoop * 0.45),
        ...flankPair('order-drone', 175, 455, 1.2 + endlessLoop * 0.45),
      ],
    },
    {
      time: 18.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'elite-slug',
          x: 145,
          y: -50,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'elite-slug',
          x: GAME_W - 145,
          y: -50,
          dropsSoda: true,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: 100,
          y: -76,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: GAME_W - 100,
          y: -76,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'hauler',
          x: GAME_W / 2,
          y: -84,
          dropsArch: true,
          dropsPower: true,
          motion: 'sine',
          hpMult: 1.3 + endlessLoop * 0.45,
        },
      ],
    },
    // Stage 5 Mid-Boss!
    {
      time: 21.8,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'elite-slug',
          x: GAME_W / 2,
          y: -82,
          isMidBoss: true,
          motion: 'midboss',
          hpMult: 9.8 + endlessLoop * 3.2,
          dropsArch: true,
          dropsPower: true,
          dropsSoda: true,
          dropsIce: true,
        },
        ...flankPair('order-drone', 205, 456, 1.22 + endlessLoop * 0.45),
      ],
    },
    {
      time: 30.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 120,
          y: -44,
          tollGroupId: 4503,
          motion: 'straight',
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 420,
          y: -44,
          tollGroupId: 4503,
          motion: 'straight',
          dropsArch: true,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(0),
          y: -62,
          lane: 0,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(2),
          y: -62,
          lane: 2,
          dropsSoda: true,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
        {
          kind: 'flare-mirror',
          x: GAME_W / 2,
          y: -56,
          hpMult: 1.25 + endlessLoop * 0.45,
        },
      ],
    },
    {
      time: 34.2,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...swoopTrain('order-drone', 5, 'left', 457, 1.25 + endlessLoop * 0.45),
        ...swoopTrain('order-drone', 5, 'right', 458, 1.25 + endlessLoop * 0.45),
        {
          kind: 'elite-slug',
          x: 180,
          y: -64,
          hpMult: 1.28 + endlessLoop * 0.45,
        },
        {
          kind: 'elite-slug',
          x: GAME_W - 180,
          y: -64,
          dropsArch: true,
          hpMult: 1.28 + endlessLoop * 0.45,
        },
      ],
    },
    {
      time: 38.0,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        {
          kind: 'toll-barrier',
          x: 150,
          y: -44,
          tollGroupId: 4504,
          motion: 'straight',
          hpMult: 1.28 + endlessLoop * 0.45,
        },
        {
          kind: 'toll-barrier',
          x: 390,
          y: -44,
          tollGroupId: 4504,
          motion: 'straight',
          dropsIce: true,
          hpMult: 1.28 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: 115,
          y: -50,
          hpMult: 1.28 + endlessLoop * 0.45,
        },
        {
          kind: 'cheese-guard',
          x: GAME_W - 115,
          y: -50,
          dropsSoda: true,
          hpMult: 1.28 + endlessLoop * 0.45,
        },
        {
          kind: 'delivery-van',
          x: laneCenterX(1),
          y: -78,
          lane: 1,
          dropsArch: true,
          hpMult: 1.28 + endlessLoop * 0.45,
        },
      ],
    },
    {
      time: 41.6,
      triggered: false,
      spawn: ({ endlessLoop }) => [
        ...squadRow('elite-slug', 3, -42, 16, 459, 'straight', 1.3 + endlessLoop * 0.45, {
          dropsSoda: true,
        }),
        {
          kind: 'hauler',
          x: 120,
          y: -74,
          dropsArch: true,
          motion: 'sine',
          hpMult: 1.32 + endlessLoop * 0.45,
        },
        {
          kind: 'hauler',
          x: GAME_W - 120,
          y: -74,
          dropsIce: true,
          motion: 'sine',
          hpMult: 1.32 + endlessLoop * 0.45,
        },
        ...flankPair('flare-mirror', 165, 460, 1.25 + endlessLoop * 0.45),
      ],
    },
  ];
}

export const STAGES: StageConfig[] = [
  {
    index: 0,
    startLy: 0.0,
    endLy: 1.2,
    durationSec: 47,
    bossKind: 'hauler-boss',
    hasHeatwave: false,
    bgm: 'stage1',
    waves: buildStage1Waves,
  },
  {
    index: 1,
    startLy: 1.2,
    endLy: 3.0,
    durationSec: 46,
    bossKind: 'burger-boss',
    hasHeatwave: false,
    bgm: 'stage2',
    waves: buildStage2Waves,
  },
  {
    index: 2,
    startLy: 3.0,
    endLy: 4.24,
    durationSec: 46,
    bossKind: 'emperor-boss',
    hasHeatwave: true,
    bgm: 'stage3',
    waves: buildStage3Waves,
  },
  {
    index: 3,
    startLy: 1.85,
    endLy: 0.5,
    durationSec: 54,
    bossKind: 'drive-thru-boss',
    hasHeatwave: false,
    bgm: 'stage4',
    waves: buildStage4Waves,
  },
];

export interface EnemyBaseStats {
  hp: number;
  shieldHp: number;
  r: number;
  vy: number;
  score: number;
}

export const ENEMY_STATS: Record<EnemyKind, EnemyBaseStats> = {
  hauler: { hp: 72, shieldHp: 0, r: 24, vy: 64, score: 900 },
  ketchup: { hp: 48, shieldHp: 0, r: 19, vy: 94, score: 550 },
  snail: { hp: 26, shieldHp: 0, r: 16, vy: 126, score: 300 },
  fryer: { hp: 94, shieldHp: 0, r: 24, vy: 56, score: 1050 },
  'cheese-guard': { hp: 82, shieldHp: 105, r: 25, vy: 50, score: 1350 },
  cone: { hp: 60, shieldHp: 0, r: 20, vy: 86, score: 780 },
  'elite-slug': { hp: 118, shieldHp: 0, r: 23, vy: 70, score: 1500 },
  'flare-mirror': { hp: 102, shieldHp: 0, r: 22, vy: 48, score: 1550 },
  'order-drone': { hp: 78, shieldHp: 0, r: 20, vy: 76, score: 850 },
  'delivery-van': { hp: 165, shieldHp: 0, r: 24, vy: 118, score: 1650 },
  'toll-barrier': { hp: 110, shieldHp: 0, r: 20, vy: 82, score: 1100 },
};

export function createBoss(kind: BossKind, stageIndex: number, endlessLoop: number): BossState {
  const scale = 1 + endlessLoop * 0.45;
  if (kind === 'hauler-boss') {
    const maxHp = Math.round(3600 * scale);
    return {
      kind,
      stageIndex,
      x: GAME_W / 2,
      y: -120,
      targetX: GAME_W / 2,
      targetY: 142,
      r: 58,
      hp: maxHp,
      maxHp,
      phase: 1,
      totalPhases: 2,
      age: 0,
      patternTimer: 0.78,
      burstIndex: 0,
      hitFlash: 0,
      venomTimer: 0,
      entering: true,
      defeatedTimer: 0,
      phaseShiftTimer: 0,
      parts: [],
      laserState: 'idle',
      laserTimer: 0,
      laserX: GAME_W / 2,
    };
  }
  if (kind === 'burger-boss') {
    const maxHp = Math.round(7000 * scale);
    const turretHp = Math.round(1450 * scale);
    const parts: BossPart[] = [
      {
        id: 'turret-l',
        offsetX: -76,
        offsetY: 12,
        r: 26,
        hp: turretHp,
        maxHp: turretHp,
        alive: true,
        hitFlash: 0,
        fireTimer: 0.85,
        venomTimer: 0,
      },
      {
        id: 'turret-r',
        offsetX: 76,
        offsetY: 12,
        r: 26,
        hp: turretHp,
        maxHp: turretHp,
        alive: true,
        hitFlash: 0,
        fireTimer: 1.2,
        venomTimer: 0,
      },
    ];
    return {
      kind,
      stageIndex,
      x: GAME_W / 2,
      y: -130,
      targetX: GAME_W / 2,
      targetY: 148,
      r: 56,
      hp: maxHp,
      maxHp,
      phase: 1,
      totalPhases: 2,
      age: 0,
      patternTimer: 0.75,
      burstIndex: 0,
      hitFlash: 0,
      venomTimer: 0,
      entering: true,
      defeatedTimer: 0,
      phaseShiftTimer: 0,
      parts,
      laserState: 'idle',
      laserTimer: 0,
      laserX: GAME_W / 2,
    };
  }
  if (kind === 'drive-thru-boss') {
    const maxHp = Math.round(16500 * scale);
    const hornHp = Math.round(2600 * scale);
    const parts: BossPart[] = [
      {
        id: 'horn-l',
        offsetX: -78,
        offsetY: 8,
        r: 24,
        hp: hornHp,
        maxHp: hornHp,
        alive: true,
        hitFlash: 0,
        fireTimer: 0.9,
        venomTimer: 0,
      },
      {
        id: 'horn-r',
        offsetX: 78,
        offsetY: 8,
        r: 24,
        hp: hornHp,
        maxHp: hornHp,
        alive: true,
        hitFlash: 0,
        fireTimer: 1.3,
        venomTimer: 0,
      },
    ];
    return {
      kind,
      stageIndex,
      x: GAME_W / 2,
      y: -135,
      targetX: GAME_W / 2,
      targetY: 146,
      r: 62,
      hp: maxHp,
      maxHp,
      phase: 1,
      totalPhases: 3,
      age: 0,
      patternTimer: 0.75,
      burstIndex: 0,
      hitFlash: 0,
      venomTimer: 0,
      entering: true,
      defeatedTimer: 0,
      phaseShiftTimer: 0,
      parts,
      laserState: 'idle',
      laserTimer: 0,
      laserX: GAME_W / 2,
    };
  }
  if (kind === 'tlb-fortress') {
    const maxHp = Math.round(21500 * scale);
    const modHp = Math.round(3000 * scale);
    const parts: BossPart[] = [
      {
        id: 'tlb-l',
        offsetX: -74,
        offsetY: -6,
        r: 23,
        hp: modHp,
        maxHp: modHp,
        alive: true,
        hitFlash: 0,
        fireTimer: 0.85,
        venomTimer: 0,
      },
      {
        id: 'tlb-r',
        offsetX: 74,
        offsetY: -6,
        r: 23,
        hp: modHp,
        maxHp: modHp,
        alive: true,
        hitFlash: 0,
        fireTimer: 1.25,
        venomTimer: 0,
      },
      {
        id: 'tlb-core',
        offsetX: 0,
        offsetY: 28,
        r: 23,
        hp: modHp,
        maxHp: modHp,
        alive: true,
        hitFlash: 0,
        fireTimer: 1.05,
        venomTimer: 0,
      },
    ];
    return {
      kind,
      stageIndex,
      x: GAME_W / 2,
      y: -150,
      targetX: GAME_W / 2,
      targetY: 146,
      r: 72,
      hp: maxHp,
      maxHp,
      phase: 1,
      totalPhases: 4,
      age: 0,
      patternTimer: 0.65,
      burstIndex: 0,
      hitFlash: 0,
      venomTimer: 0,
      entering: true,
      defeatedTimer: 0,
      phaseShiftTimer: 0,
      parts,
      laserState: 'idle',
      laserTimer: 0,
      laserX: GAME_W / 2,
    };
  }
  const maxHp = Math.round(12800 * scale);
  const towerHp = Math.round(2200 * scale);
  const parts: BossPart[] = [
    {
      id: 'tower-l',
      offsetX: -62,
      offsetY: -10,
      r: 24,
      hp: towerHp,
      maxHp: towerHp,
      alive: true,
      hitFlash: 0,
      fireTimer: 0.9,
      venomTimer: 0,
    },
    {
      id: 'tower-r',
      offsetX: 62,
      offsetY: -10,
      r: 24,
      hp: towerHp,
      maxHp: towerHp,
      alive: true,
      hitFlash: 0,
      fireTimer: 1.35,
      venomTimer: 0,
    },
  ];
  return {
    kind: 'emperor-boss',
    stageIndex,
    x: GAME_W / 2,
    y: -140,
    targetX: GAME_W / 2,
    targetY: 148,
    r: 68,
    hp: maxHp,
    maxHp,
    phase: 1,
    totalPhases: 3,
    age: 0,
    patternTimer: 0.68,
    burstIndex: 0,
    hitFlash: 0,
    venomTimer: 0,
    entering: true,
    defeatedTimer: 0,
    phaseShiftTimer: 0,
    parts,
    laserState: 'idle',
    laserTimer: 0,
    laserX: GAME_W / 2,
  };
}
