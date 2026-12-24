export type Difficulty = 'novice' | 'arcade' | 'maniac';
export type VisualFilter = 'clean' | 'crt' | 'gameboy' | 'halftone';

export interface DipSettings {
  difficulty: Difficulty;
  startIce: 2 | 3 | 4;
  autoDash: boolean;
  alwaysHitbox: boolean;
  dynamicRank: boolean;
  visualFilter: VisualFilter;
}

export interface DifficultyTuning {
  enemyHpMult: number;
  bulletSpeedMult: number;
  fireIntervalMult: number;
  heatRateMult: number;
  scoreMult: number;
  revengeBullets: boolean;
}

export const DIFFICULTY_LIST: readonly Difficulty[] = ['novice', 'arcade', 'maniac'];
export const VISUAL_FILTER_LIST: readonly VisualFilter[] = ['clean', 'crt', 'gameboy', 'halftone'];
export const START_ICE_OPTIONS: readonly (2 | 3 | 4)[] = [2, 3, 4];

export const DEFAULT_DIP_SETTINGS: DipSettings = {
  difficulty: 'arcade',
  startIce: 3,
  autoDash: false,
  alwaysHitbox: false,
  dynamicRank: true,
  visualFilter: 'crt',
};

const TUNING_TABLE: Record<Difficulty, DifficultyTuning> = {
  novice: {
    enemyHpMult: 0.8,
    bulletSpeedMult: 0.82,
    fireIntervalMult: 1.18,
    heatRateMult: 0.65,
    scoreMult: 0.85,
    revengeBullets: false,
  },
  arcade: {
    enemyHpMult: 1.0,
    bulletSpeedMult: 1.0,
    fireIntervalMult: 1.0,
    heatRateMult: 1.0,
    scoreMult: 1.0,
    revengeBullets: false,
  },
  maniac: {
    enemyHpMult: 1.18,
    bulletSpeedMult: 1.18,
    fireIntervalMult: 0.84,
    heatRateMult: 1.2,
    scoreMult: 1.35,
    revengeBullets: true,
  },
};

export function getDifficultyTuning(diff: Difficulty): DifficultyTuning {
  return { ...TUNING_TABLE[diff] };
}

/**
 * Determines whether a 0-continue clear earns an authentic arcade 1CC seal.
 */
export function isAuthenticOneCC(continuesUsed: number, dip: DipSettings): boolean {
  return (
    continuesUsed === 0 &&
    dip.difficulty !== 'novice' &&
    dip.startIce <= 3 &&
    !dip.autoDash
  );
}

/**
 * Validates DIP switch settings and migrates legacy v1.0/v1.1 `crt` booleans cleanly.
 */
export function sanitizeDipSettings(raw: unknown, fallbackCrt?: boolean): DipSettings {
  const defaultFilter: VisualFilter = fallbackCrt === false ? 'clean' : 'crt';
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_DIP_SETTINGS, visualFilter: defaultFilter };
  }
  const src = raw as Partial<DipSettings>;
  const difficulty: Difficulty =
    src.difficulty === 'novice' || src.difficulty === 'arcade' || src.difficulty === 'maniac'
      ? src.difficulty
      : DEFAULT_DIP_SETTINGS.difficulty;
  const startIce: 2 | 3 | 4 =
    src.startIce === 2 || src.startIce === 3 || src.startIce === 4
      ? src.startIce
      : DEFAULT_DIP_SETTINGS.startIce;
  const visualFilter: VisualFilter =
    src.visualFilter === 'clean' ||
    src.visualFilter === 'crt' ||
    src.visualFilter === 'gameboy' ||
    src.visualFilter === 'halftone'
      ? src.visualFilter
      : defaultFilter;

  return {
    difficulty,
    startIce,
    autoDash: typeof src.autoDash === 'boolean' ? src.autoDash : DEFAULT_DIP_SETTINGS.autoDash,
    alwaysHitbox:
      typeof src.alwaysHitbox === 'boolean' ? src.alwaysHitbox : DEFAULT_DIP_SETTINGS.alwaysHitbox,
    dynamicRank:
      typeof src.dynamicRank === 'boolean' ? src.dynamicRank : DEFAULT_DIP_SETTINGS.dynamicRank,
    visualFilter,
  };
}
