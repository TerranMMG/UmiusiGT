import type { CrewId } from '../../i18n/types.ts';

export const ALL_CREW_V2 = [
  'pigeon',
  'jellyfish',
  'pufferfish',
  'mantis',
  'heron',
  'octopus',
] as const;

export const COMPANION_POOL = [
  'jellyfish',
  'pufferfish',
  'mantis',
  'heron',
  'octopus',
] as const;

export type CompanionCrewId = (typeof COMPANION_POOL)[number];

export type CrewLoadout = [CrewId, CrewId, CrewId, CrewId];

export type CrewPresetId = 'classic' | 'night_watch' | 'score_attack';

export const DEFAULT_CREW_LOADOUT: CrewLoadout = [
  'pigeon',
  'jellyfish',
  'pufferfish',
  'mantis',
];

export const CREW_PRESETS: Readonly<
  Record<CrewPresetId, readonly [CrewId, CrewId, CrewId, CrewId]>
> = {
  classic: ['pigeon', 'jellyfish', 'pufferfish', 'mantis'],
  night_watch: ['heron', 'octopus', 'mantis', 'pufferfish'],
  score_attack: ['pigeon', 'jellyfish', 'pufferfish', 'octopus'],
};

export const HERON_BASE_COOLDOWN = 1.65;
export const HERON_FOCUS_COOLDOWN = 1.35;
export const HERON_BULLET_CANCEL_CAP = 2;
export const HERON_PARRY_RADIUS = 34;
export const HERON_PARRY_SCORE = 250;
export const HERON_PARRY_FIZZ = 2;
export const HERON_HEAT_MULT = 0.85;

export const OCTOPUS_COOLDOWN = 1.15;
export const OCTOPUS_VENOM_DURATION = 3.5;
export const OCTOPUS_VENOM_DMG_MULT = 1.2;

const ALL_CREW_SET = new Set<string>(ALL_CREW_V2);
const COMPANION_SET = new Set<string>(COMPANION_POOL);
const PRESET_ORDER: readonly CrewPresetId[] = ['classic', 'night_watch', 'score_attack'];

/**
 * Normalizes a raw loadout into 4 unique CrewIds (all 6 crewmates selectable).
 * Legacy 3-companion loadouts (unique non-'pigeon' IDs) are migrated with
 * `'pigeon'` placed in slot 0.
 */
export function sanitizeCrewLoadout(raw: unknown): CrewLoadout {
  if (
    Array.isArray(raw) &&
    raw.length === 3 &&
    raw.every(
      (item): item is CompanionCrewId =>
        typeof item === 'string' && COMPANION_SET.has(item),
    ) &&
    new Set(raw).size === 3
  ) {
    return ['pigeon', raw[0], raw[1], raw[2]];
  }

  const picked: CrewId[] = [];
  const seen = new Set<CrewId>();

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && ALL_CREW_SET.has(item)) {
        const id = item as CrewId;
        if (!seen.has(id)) {
          seen.add(id);
          picked.push(id);
          if (picked.length === 4) break;
        }
      }
    }
  }

  for (const fallback of [...DEFAULT_CREW_LOADOUT, ...ALL_CREW_V2]) {
    if (picked.length === 4) break;
    if (!seen.has(fallback)) {
      seen.add(fallback);
      picked.push(fallback);
    }
  }

  return [picked[0], picked[1], picked[2], picked[3]];
}

/**
 * Returns the 4-member active crew order with slot 0 as the Starter wingmate.
 */
export function buildActiveCrewOrder(loadout: readonly CrewId[]): CrewId[] {
  return [...sanitizeCrewLoadout(loadout)];
}

/**
 * Returns the matching preset ID if the sanitized 4-member loadout matches a
 * preset's crew set (regardless of selection order), otherwise `null`.
 */
export function detectCrewPreset(loadout: readonly CrewId[]): CrewPresetId | null {
  const sanitized = sanitizeCrewLoadout(loadout);
  const activeSet = new Set<CrewId>(sanitized);
  for (const presetId of PRESET_ORDER) {
    const presetMembers = CREW_PRESETS[presetId];
    if (presetMembers.every((id) => activeSet.has(id))) {
      return presetId;
    }
  }
  return null;
}

/**
 * Returns the Night Heron spear-wave cooldown based on focus state or formation.
 */
export function computeHeronCooldown(focusing: boolean, formation: 'wide' | 'focus'): number {
  return focusing || formation === 'focus' ? HERON_FOCUS_COOLDOWN : HERON_BASE_COOLDOWN;
}

/**
 * Returns the heat buildup multiplier granted when Night Heron is in the crew.
 */
export function computeHeronHeatMult(crew: readonly string[]): number {
  return crew.includes('heron') ? HERON_HEAT_MULT : 1.0;
}

/**
 * Applies the Blue-Ringed Octopus venom vulnerability multiplier while active.
 */
export function computeVenomDamage(baseDamage: number, venomTimer: number): number {
  return venomTimer > 0 ? Math.round(baseDamage * OCTOPUS_VENOM_DMG_MULT) : baseDamage;
}
