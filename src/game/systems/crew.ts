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

export type CrewPresetId = 'classic' | 'night_watch' | 'score_attack';

export const DEFAULT_CREW_LOADOUT: [CompanionCrewId, CompanionCrewId, CompanionCrewId] = [
  'jellyfish',
  'pufferfish',
  'mantis',
];

export const CREW_PRESETS: Readonly<
  Record<CrewPresetId, readonly [CompanionCrewId, CompanionCrewId, CompanionCrewId]>
> = {
  classic: ['jellyfish', 'pufferfish', 'mantis'],
  night_watch: ['heron', 'mantis', 'octopus'],
  score_attack: ['jellyfish', 'pufferfish', 'octopus'],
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

const COMPANION_SET = new Set<string>(COMPANION_POOL);
const PRESET_ORDER: readonly CrewPresetId[] = ['classic', 'night_watch', 'score_attack'];

/**
 * Normalizes a raw loadout into 3 unique companion IDs, dropping invalid values
 * and `'pigeon'`, then padding from DEFAULT_CREW_LOADOUT and COMPANION_POOL.
 */
export function sanitizeCrewLoadout(
  raw: unknown,
): [CompanionCrewId, CompanionCrewId, CompanionCrewId] {
  const picked: CompanionCrewId[] = [];
  const seen = new Set<CompanionCrewId>();

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && COMPANION_SET.has(item)) {
        const id = item as CompanionCrewId;
        if (!seen.has(id)) {
          seen.add(id);
          picked.push(id);
          if (picked.length === 3) break;
        }
      }
    }
  }

  for (const fallback of [...DEFAULT_CREW_LOADOUT, ...COMPANION_POOL]) {
    if (picked.length === 3) break;
    if (!seen.has(fallback)) {
      seen.add(fallback);
      picked.push(fallback);
    }
  }

  return [picked[0], picked[1], picked[2]];
}

/**
 * Always returns the 4-member active crew order with `'pigeon'` fixed in slot 0.
 */
export function buildActiveCrewOrder(loadout: readonly CompanionCrewId[]): CrewId[] {
  const sanitized = sanitizeCrewLoadout(loadout);
  return ['pigeon', sanitized[0], sanitized[1], sanitized[2]];
}

/**
 * Returns the matching preset ID if the sanitized loadout matches a preset's
 * 3 companions (regardless of selection order), otherwise `null`.
 */
export function detectCrewPreset(loadout: readonly CompanionCrewId[]): CrewPresetId | null {
  const sanitized = sanitizeCrewLoadout(loadout);
  const activeSet = new Set<CompanionCrewId>(sanitized);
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
