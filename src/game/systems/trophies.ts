import type { ChassisId } from './chassis.ts';
import type { Difficulty } from './dip.ts';

export type TrophyId =
  | 'first_launch'
  | 'proxima_clear'
  | 'one_cc'
  | 'rank_sss'
  | 'ipo_35'
  | 'fry_max'
  | 'overfizz_peak'
  | 'secret_hunter'
  | 'no_miss_stage'
  | 'zero_soda_clear'
  | 'lemon_cool'
  | 'boss_rush_clear'
  | 'caravan_100k'
  | 'daily_runner'
  | 'maniac_survivor'
  | 'full_crew'
  | 'return_tour_entry'
  | 'two_all_clear'
  | 'tlb_slayer'
  | 'drive_thru_dash'
  | 'heron_parry_20'
  | 'octopus_mark_15'
  | 'coop_tag_ipo'
  | 'coop_ice_rescue';

export const TROPHY_ORDER: readonly TrophyId[] = [
  'first_launch',
  'proxima_clear',
  'one_cc',
  'rank_sss',
  'ipo_35',
  'fry_max',
  'overfizz_peak',
  'secret_hunter',
  'no_miss_stage',
  'zero_soda_clear',
  'lemon_cool',
  'boss_rush_clear',
  'caravan_100k',
  'daily_runner',
  'maniac_survivor',
  'full_crew',
  'return_tour_entry',
  'two_all_clear',
  'tlb_slayer',
  'drive_thru_dash',
  'heron_parry_20',
  'octopus_mark_15',
  'coop_tag_ipo',
  'coop_ice_rescue',
];

export type CabinetThemeId =
  | 'candy'
  | 'miami84'
  | 'proxima_gold'
  | 'deep_abyss'
  | 'drive_thru_neon'
  | 'solar_return_gold';

export interface CabinetThemeMeta {
  id: CabinetThemeId;
  unlockAt: number;
  swatch: string;
}

export const CABINET_THEMES: readonly CabinetThemeMeta[] = [
  { id: 'candy', unlockAt: 0, swatch: '#FFC928' },
  { id: 'miami84', unlockAt: 4, swatch: '#FF66A6' },
  { id: 'proxima_gold', unlockAt: 8, swatch: '#FF7D2E' },
  { id: 'deep_abyss', unlockAt: 12, swatch: '#63F2FF' },
  { id: 'drive_thru_neon', unlockAt: 16, swatch: '#2CF28A' },
  { id: 'solar_return_gold', unlockAt: 20, swatch: 'linear-gradient(135deg, #fff7e0 0 44%, #e5b32a 44% 58%, #b52030 58% 100%)' },
];

export function isThemeUnlocked(theme: CabinetThemeId, unlockedCount: number): boolean {
  const meta = CABINET_THEMES.find((t) => t.id === theme);
  return meta ? unlockedCount >= meta.unlockAt : false;
}

export function sanitizeCabinetTheme(raw: unknown): CabinetThemeId {
  if (
    raw === 'candy' ||
    raw === 'miami84' ||
    raw === 'proxima_gold' ||
    raw === 'deep_abyss' ||
    raw === 'drive_thru_neon' ||
    raw === 'solar_return_gold'
  ) {
    return raw;
  }
  return 'candy';
}

export interface TrophyCheckContext {
  runStarted?: boolean;
  mode: 'campaign' | 'endless' | 'boss_rush' | 'caravan' | 'daily' | 'practice';
  victory?: boolean;
  oneCC?: boolean;
  rank?: 'D' | 'C' | 'B' | 'A' | 'S' | 'SSS';
  score?: number;
  chassis?: ChassisId;
  difficulty?: Difficulty;
  crewCount?: number;
  stageNoMissClear?: boolean;
  stageIndexCleared?: number;
  medalStep?: number;
  maxIpoConvert?: number;
  overfizz?: number;
  secretPropsDestroyed?: number;
  loopReached?: 1 | 2;
  tlbDefeated?: boolean;
  gateDashCount?: number;
  heronParryCount?: number;
  octopusMarkedKills?: number;
  tagSuperUsed?: number;
  iceRescueCount?: number;
}

/**
 * Pure trophy evaluator returning newly earned stamp IDs not yet in `alreadyUnlocked`.
 */
export function evaluateTrophies(
  ctx: TrophyCheckContext,
  alreadyUnlocked: ReadonlySet<TrophyId>,
): TrophyId[] {
  const earned = new Set<TrophyId>();
  const add = (id: TrophyId): void => {
    if (!alreadyUnlocked.has(id)) earned.add(id);
  };

  if (ctx.mode === 'practice') return [];

  if (ctx.runStarted) add('first_launch');
  if ((ctx.crewCount ?? 0) >= 4) add('full_crew');
  if ((ctx.medalStep ?? 0) >= 5) add('fry_max');
  if ((ctx.maxIpoConvert ?? 0) >= 35) add('ipo_35');
  if ((ctx.overfizz ?? 0) >= 0.99) add('overfizz_peak');
  if ((ctx.secretPropsDestroyed ?? 0) >= 2) add('secret_hunter');
  if (ctx.stageNoMissClear) add('no_miss_stage');
  if (ctx.mode === 'daily') add('daily_runner');
  if (ctx.mode === 'caravan' && (ctx.score ?? 0) >= 100000) add('caravan_100k');
  if ((ctx.loopReached ?? 1) >= 2) add('return_tour_entry');
  if (Boolean(ctx.victory && (ctx.loopReached ?? 1) >= 2)) add('two_all_clear');
  if (Boolean(ctx.tlbDefeated)) add('tlb_slayer');
  if ((ctx.gateDashCount ?? 0) >= 3) add('drive_thru_dash');
  if ((ctx.heronParryCount ?? 0) >= 20) add('heron_parry_20');
  if ((ctx.octopusMarkedKills ?? 0) >= 15) add('octopus_mark_15');
  if ((ctx.tagSuperUsed ?? 0) >= 1) add('coop_tag_ipo');
  if ((ctx.iceRescueCount ?? 0) >= 1) add('coop_ice_rescue');

  if (ctx.victory) {
    if (ctx.mode === 'campaign') add('proxima_clear');
    if (ctx.oneCC) add('one_cc');
    if (ctx.rank === 'SSS') add('rank_sss');
    if (ctx.chassis === 'zero' && ctx.mode === 'campaign') add('zero_soda_clear');
    if (ctx.chassis === 'lemon' && (ctx.mode === 'campaign' || ctx.mode === 'daily')) {
      add('lemon_cool');
    }
    if (ctx.mode === 'boss_rush') add('boss_rush_clear');
    if (ctx.difficulty === 'maniac') add('maniac_survivor');
  }

  return TROPHY_ORDER.filter((id) => earned.has(id));
}

const TROPHIES_KEY = 'umiusi_gt_trophies_v1';
const memoryFallback = new Map<string, string>();
const VALID_SET = new Set<string>(TROPHY_ORDER);

function readRaw(): string | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      const val = globalThis.localStorage.getItem(TROPHIES_KEY);
      if (val !== null) return val;
    }
  } catch {
    // Fallback below
  }
  return memoryFallback.get(TROPHIES_KEY) ?? null;
}

function writeRaw(val: string): void {
  memoryFallback.set(TROPHIES_KEY, val);
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(TROPHIES_KEY, val);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadUnlockedTrophies(): TrophyId[] {
  const raw = readRaw();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const unique = new Set<TrophyId>();
    for (const item of parsed) {
      if (typeof item === 'string' && VALID_SET.has(item)) {
        unique.add(item as TrophyId);
      }
    }
    return TROPHY_ORDER.filter((id) => unique.has(id));
  } catch {
    return [];
  }
}

export function saveUnlockedTrophies(ids: readonly TrophyId[]): TrophyId[] {
  const unique = new Set<TrophyId>(ids.filter((id) => VALID_SET.has(id)));
  const ordered = TROPHY_ORDER.filter((id) => unique.has(id));
  writeRaw(JSON.stringify(ordered));
  return ordered;
}

export function unlockTrophies(ids: readonly TrophyId[]): {
  unlocked: TrophyId[];
  newlyAdded: TrophyId[];
} {
  const existing = loadUnlockedTrophies();
  const set = new Set<TrophyId>(existing);
  const newlyAdded: TrophyId[] = [];
  for (const id of ids) {
    if (VALID_SET.has(id) && !set.has(id)) {
      set.add(id);
      newlyAdded.push(id);
    }
  }
  if (newlyAdded.length === 0) {
    return { unlocked: existing, newlyAdded: [] };
  }
  return { unlocked: saveUnlockedTrophies([...set]), newlyAdded };
}
