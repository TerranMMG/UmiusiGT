import type { CrewId } from '../i18n/types.ts';
import { type ChassisId, sanitizeChassisId } from './systems/chassis.ts';
import {
  DEFAULT_DIP_SETTINGS,
  type Difficulty,
  type DipSettings,
  sanitizeDipSettings,
} from './systems/dip.ts';
import { type Loop2Policy, sanitizeLoop2Policy } from './systems/returnLoop.ts';
import { type CabinetThemeId, sanitizeCabinetTheme } from './systems/trophies.ts';

export type { Difficulty, DipSettings, ChassisId, CabinetThemeId, Loop2Policy };
export type StorageGameMode =
  | 'campaign'
  | 'endless'
  | 'boss_rush'
  | 'boss_rush_ex'
  | 'caravan'
  | 'daily'
  | 'coop';
export type ControlMode = 'keyboard' | 'mouse';
export type RankGrade = 'D' | 'C' | 'B' | 'A' | 'S' | 'SSS';

export type KeyAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'focus'
  | 'formation'
  | 'dash'
  | 'super'
  | 'pause';

export type KeyBindings = Record<KeyAction, string>;

export const KEY_ACTION_ORDER: readonly KeyAction[] = [
  'up',
  'down',
  'left',
  'right',
  'focus',
  'formation',
  'dash',
  'super',
  'pause',
];

export type CompanionId = 'jellyfish' | 'pufferfish' | 'mantis' | 'heron' | 'octopus';
export type CrewLoadout = [CrewId, CrewId, CrewId, CrewId];

export const VALID_COMPANION_IDS: readonly CompanionId[] = [
  'jellyfish',
  'pufferfish',
  'mantis',
  'heron',
  'octopus',
];

export const VALID_CREW_IDS: readonly CrewId[] = [
  'pigeon',
  'jellyfish',
  'pufferfish',
  'mantis',
  'heron',
  'octopus',
];

export const DEFAULT_CREW_LOADOUT: CrewLoadout = ['pigeon', 'jellyfish', 'pufferfish', 'mantis'];

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  focus: 'ShiftLeft',
  formation: 'KeyQ',
  dash: 'Space',
  super: 'KeyX',
  pause: 'KeyP',
};

export const DEFAULT_P2_KEY_BINDINGS: KeyBindings = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  focus: 'KeyL',
  formation: 'KeyU',
  dash: 'KeyJ',
  super: 'KeyK',
  pause: 'Escape',
};

export const IJKL_P2_KEY_BINDINGS: KeyBindings = {
  up: 'KeyI',
  down: 'KeyK',
  left: 'KeyJ',
  right: 'KeyL',
  focus: 'ShiftRight',
  formation: 'KeyU',
  dash: 'KeyN',
  super: 'KeyM',
  pause: 'Escape',
};

const LEGACY_PUNCTUATION_P2_KEY_BINDINGS: KeyBindings = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  focus: 'ShiftRight',
  formation: 'Period',
  dash: 'Comma',
  super: 'Semicolon',
  pause: 'Escape',
};

const LEGACY_OLD_IJKL_P2_KEY_BINDINGS: KeyBindings = {
  up: 'KeyI',
  down: 'KeyK',
  left: 'KeyJ',
  right: 'KeyL',
  focus: 'KeyU',
  formation: 'KeyO',
  dash: 'KeyN',
  super: 'KeyM',
  pause: 'Escape',
};

function isLegacyPunctuationP2Bindings(kb: KeyBindings): boolean {
  return KEY_ACTION_ORDER.every((action) => kb[action] === LEGACY_PUNCTUATION_P2_KEY_BINDINGS[action]);
}

function isLegacyOldIjklP2Bindings(kb: KeyBindings): boolean {
  return KEY_ACTION_ORDER.every((action) => kb[action] === LEGACY_OLD_IJKL_P2_KEY_BINDINGS[action]);
}

export const ARCADE_KEY_BINDINGS: KeyBindings = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  focus: 'ShiftLeft',
  formation: 'KeyV',
  dash: 'KeyC',
  super: 'KeyX',
  pause: 'KeyP',
};

export interface GameSettings {
  lang: 'zh' | 'en';
  controlMode: ControlMode;
  crt: boolean;
  muted: boolean;
  volume: number;
  highContrastBullets: boolean;
  reducedFlash: boolean;
  gamepadVibration: boolean;
  keyBindings: KeyBindings;
  p2KeyBindings: KeyBindings;
  dip: DipSettings;
  chassis: ChassisId;
  p2Chassis: ChassisId;
  cabinetTheme: CabinetThemeId;
  crewLoadout: CrewLoadout;
  loop2Policy: Loop2Policy;
}

export interface LeaderboardEntry {
  initials: string;
  score: number;
  arches: number;
  rank: RankGrade;
  oneCC: boolean;
  stageReached: number;
  date: string;
  difficulty?: Difficulty;
  clearTimeMs?: number;
  chassis?: ChassisId;
}

const SETTINGS_KEY = 'umiusi_gt_settings_v1';
const LEADERBOARD_KEYS: Record<StorageGameMode, string> = {
  campaign: 'umiusi_gt_leaderboard_campaign_v1',
  endless: 'umiusi_gt_leaderboard_endless_v1',
  boss_rush: 'umiusi_gt_leaderboard_boss_rush_v1',
  boss_rush_ex: 'umiusi_gt_leaderboard_boss_rush_ex_v1',
  caravan: 'umiusi_gt_leaderboard_caravan_v1',
  daily: 'umiusi_gt_leaderboard_daily_v1',
  coop: 'umiusi_gt_leaderboard_coop_v1',
};

const MAX_LEADERBOARD_ENTRIES = 8;
const VALID_RANKS: readonly RankGrade[] = ['D', 'C', 'B', 'A', 'S', 'SSS'];

const DEFAULT_SETTINGS: GameSettings = {
  lang: 'zh',
  controlMode: 'keyboard',
  crt: true,
  muted: false,
  volume: 0.65,
  highContrastBullets: false,
  reducedFlash: false,
  gamepadVibration: true,
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
  p2KeyBindings: { ...DEFAULT_P2_KEY_BINDINGS },
  dip: { ...DEFAULT_DIP_SETTINGS },
  chassis: 'classic',
  p2Chassis: 'classic',
  cabinetTheme: 'candy',
  crewLoadout: [...DEFAULT_CREW_LOADOUT],
  loop2Policy: 'auto',
};

const SEED_ENTRIES: Record<StorageGameMode, readonly LeaderboardEntry[]> = {
  campaign: [
    { initials: 'UMI', score: 68000, arches: 42, rank: 'SSS', oneCC: true, stageReached: 3, date: '1994-08-19' },
    { initials: 'PG1', score: 52400, arches: 31, rank: 'S', oneCC: true, stageReached: 3, date: '1994-08-19' },
    { initials: 'JLY', score: 39200, arches: 24, rank: 'A', oneCC: false, stageReached: 3, date: '1994-08-19' },
    { initials: 'PUF', score: 26800, arches: 16, rank: 'B', oneCC: false, stageReached: 2, date: '1994-08-19' },
    { initials: 'MTS', score: 15000, arches: 9, rank: 'C', oneCC: false, stageReached: 1, date: '1994-08-19' },
  ],
  endless: [
    { initials: 'UMI', score: 68000, arches: 48, rank: 'SSS', oneCC: false, stageReached: 6, date: '1994-08-19' },
    { initials: 'PG1', score: 52400, arches: 36, rank: 'S', oneCC: false, stageReached: 5, date: '1994-08-19' },
    { initials: 'JLY', score: 39200, arches: 25, rank: 'A', oneCC: false, stageReached: 4, date: '1994-08-19' },
    { initials: 'PUF', score: 26800, arches: 17, rank: 'B', oneCC: false, stageReached: 3, date: '1994-08-19' },
    { initials: 'MTS', score: 15000, arches: 10, rank: 'C', oneCC: false, stageReached: 2, date: '1994-08-19' },
  ],
  boss_rush: [
    { initials: 'UMI', score: 138000, arches: 6, rank: 'SSS', oneCC: true, stageReached: 6, date: '1994-08-19', difficulty: 'arcade', clearTimeMs: 142500 },
    { initials: 'MTS', score: 112000, arches: 6, rank: 'S', oneCC: true, stageReached: 6, date: '1994-08-19', difficulty: 'arcade', clearTimeMs: 168200 },
    { initials: 'PG1', score: 88000, arches: 5, rank: 'A', oneCC: false, stageReached: 5, date: '1994-08-19', difficulty: 'arcade' },
  ],
  boss_rush_ex: [
    { initials: 'UMI', score: 248000, arches: 8, rank: 'SSS', oneCC: true, stageReached: 8, date: '1994-08-19', difficulty: 'arcade', clearTimeMs: 214500 },
    { initials: 'OCT', score: 196000, arches: 8, rank: 'S', oneCC: true, stageReached: 8, date: '1994-08-19', difficulty: 'arcade', clearTimeMs: 246800 },
    { initials: 'HRN', score: 142000, arches: 6, rank: 'A', oneCC: false, stageReached: 6, date: '1994-08-19', difficulty: 'arcade' },
  ],
  caravan: [
    { initials: 'UMI', score: 124500, arches: 14, rank: 'SSS', oneCC: true, stageReached: 1, date: '1994-08-19', difficulty: 'arcade' },
    { initials: 'JLY', score: 96400, arches: 11, rank: 'S', oneCC: true, stageReached: 1, date: '1994-08-19', difficulty: 'arcade' },
    { initials: 'PUF', score: 72000, arches: 8, rank: 'A', oneCC: true, stageReached: 1, date: '1994-08-19', difficulty: 'arcade' },
  ],
  daily: [
    { initials: 'UMI', score: 98500, arches: 12, rank: 'S', oneCC: true, stageReached: 1, date: '1994-08-19', difficulty: 'arcade', chassis: 'zero' },
    { initials: 'PG1', score: 74200, arches: 9, rank: 'A', oneCC: true, stageReached: 1, date: '1994-08-19', difficulty: 'arcade', chassis: 'classic' },
    { initials: 'LMN', score: 58400, arches: 7, rank: 'B', oneCC: false, stageReached: 1, date: '1994-08-19', difficulty: 'arcade', chassis: 'lemon' },
  ],
  coop: [
    { initials: 'UMI', score: 128400, arches: 36, rank: 'SSS', oneCC: true, stageReached: 3, date: '1994-08-19', difficulty: 'arcade' },
    { initials: 'P2G', score: 96200, arches: 28, rank: 'S', oneCC: true, stageReached: 3, date: '1994-08-19', difficulty: 'arcade' },
    { initials: 'HRN', score: 68500, arches: 19, rank: 'A', oneCC: false, stageReached: 3, date: '1994-08-19', difficulty: 'arcade' },
  ],
};

export function formatRunTime(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const centis = Math.floor((clamped % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

// In-memory fallback so private browsing or restricted storage never throws or loses session state.
const memoryStorage = new Map<string, string>();

function readRawStorage(key: string): string | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      const value = globalThis.localStorage.getItem(key);
      if (value !== null) {
        return value;
      }
    }
  } catch {
    // Fallback to in-memory store below.
  }
  return memoryStorage.get(key) ?? null;
}

function writeRawStorage(key: string, value: string): void {
  memoryStorage.set(key, value);
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota/security errors; memoryStorage retains the value.
  }
}

function clampVolume(value: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/**
 * Validates key bindings, fills missing entries with defaults, and prevents duplicate codes.
 */
export function sanitizeKeyBindings(
  raw: unknown,
  base: KeyBindings = DEFAULT_KEY_BINDINGS,
): KeyBindings {
  const source =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Partial<Record<KeyAction, unknown>>)
      : {};
  const result: KeyBindings = { ...base };
  const used = new Set<string>();

  for (const action of KEY_ACTION_ORDER) {
    const candidate = source[action];
    if (
      typeof candidate === 'string' &&
      candidate.trim().length > 0 &&
      candidate.length <= 24 &&
      !used.has(candidate)
    ) {
      result[action] = candidate;
      used.add(candidate);
    } else if (!used.has(base[action])) {
      result[action] = base[action];
      used.add(base[action]);
    } else {
      const fallback = [...Object.values(base), ...Object.values(DEFAULT_KEY_BINDINGS)].find(
        (code) => !used.has(code),
      );
      if (fallback) {
        result[action] = fallback;
        used.add(fallback);
      }
    }
  }
  return result;
}

/**
 * Formats a DOM KeyboardEvent.code into a concise cabinet key label.
 */
export function formatKeyCode(code: string): string {
  if (!code) return '?';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code.startsWith('Numpad') && code.length === 7 && code[6] >= '0' && code[6] <= '9') {
    return 'Num' + code[6];
  }
  switch (code) {
    case 'NumpadEnter':
      return 'Num↵';
    case 'NumpadAdd':
      return 'Num+';
    case 'NumpadSubtract':
      return 'Num-';
    case 'NumpadMultiply':
      return 'Num*';
    case 'NumpadDivide':
      return 'Num/';
    case 'NumpadDecimal':
      return 'Num.';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'ShiftLeft':
      return 'Shift';
    case 'ShiftRight':
      return 'RShift';
    case 'ControlLeft':
    case 'ControlRight':
      return 'Ctrl';
    case 'AltLeft':
    case 'AltRight':
      return 'Alt';
    case 'Space':
      return 'Space';
    case 'Escape':
      return 'Esc';
    case 'Enter':
      return 'Enter';
    case 'Tab':
      return 'Tab';
    case 'Backspace':
      return 'Bksp';
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    case 'Semicolon':
      return ';';
    case 'Quote':
      return "'";
    case 'Comma':
      return ',';
    case 'Period':
      return '.';
    case 'Slash':
      return '/';
    default:
      return code;
  }
}

/**
 * Updates a single action binding and cleanly swaps if another action already uses that code.
 */
export function rebindKeyAction(
  current: KeyBindings,
  action: KeyAction,
  nextCode: string,
): KeyBindings {
  const prevCode = current[action];
  const updated: KeyBindings = { ...current };
  for (const other of KEY_ACTION_ORDER) {
    if (other !== action && updated[other] === nextCode) {
      updated[other] = prevCode;
    }
  }
  updated[action] = nextCode;
  return updated;
}

/**
 * Validates a 4-slot crew loadout, migrating legacy 3-companion loadouts with
 * `'pigeon'` in slot 0 and preserving valid unique entries otherwise.
 */
export function sanitizeCrewLoadout(
  raw: unknown,
  fallback: CrewLoadout = DEFAULT_CREW_LOADOUT,
): CrewLoadout {
  if (
    Array.isArray(raw) &&
    raw.length === 3 &&
    raw.every(
      (item): item is CompanionId =>
        typeof item === 'string' && (VALID_COMPANION_IDS as readonly string[]).includes(item),
    ) &&
    new Set(raw).size === 3
  ) {
    return ['pigeon', raw[0], raw[1], raw[2]];
  }

  const picked: CrewId[] = [];
  const used = new Set<CrewId>();

  if (Array.isArray(raw)) {
    for (const candidate of raw) {
      if (
        typeof candidate === 'string' &&
        (VALID_CREW_IDS as readonly string[]).includes(candidate) &&
        !used.has(candidate as CrewId)
      ) {
        picked.push(candidate as CrewId);
        used.add(candidate as CrewId);
        if (picked.length === 4) break;
      }
    }
  }

  for (const fb of [...fallback, ...DEFAULT_CREW_LOADOUT, ...VALID_CREW_IDS]) {
    if (picked.length === 4) break;
    if (!used.has(fb)) {
      picked.push(fb);
      used.add(fb);
    }
  }

  return [picked[0], picked[1], picked[2], picked[3]];
}

function cloneSettings(settings: GameSettings): GameSettings {
  return {
    ...settings,
    keyBindings: { ...settings.keyBindings },
    p2KeyBindings: { ...settings.p2KeyBindings },
    dip: { ...settings.dip },
    crewLoadout: [...settings.crewLoadout],
  };
}

function normalizeSettings(raw: Partial<GameSettings> | null | undefined, base: GameSettings = DEFAULT_SETTINGS): GameSettings {
  const source = raw ?? {};
  const explicitCrt = typeof source.crt === 'boolean' ? source.crt : undefined;
  const dip =
    source.dip !== undefined
      ? sanitizeDipSettings(source.dip, explicitCrt ?? base.crt)
      : {
          ...sanitizeDipSettings(base.dip, base.crt),
          visualFilter:
            explicitCrt !== undefined
              ? explicitCrt
                ? 'crt'
                : 'clean'
              : base.dip.visualFilter,
        };
  const crt = dip.visualFilter === 'crt';
  const sanitizedP2 =
    source.p2KeyBindings !== undefined
      ? sanitizeKeyBindings(source.p2KeyBindings, base.p2KeyBindings)
      : { ...base.p2KeyBindings };
  const p2KeyBindings =
    source.p2KeyBindings !== undefined && isLegacyPunctuationP2Bindings(sanitizedP2)
      ? { ...DEFAULT_P2_KEY_BINDINGS }
      : source.p2KeyBindings !== undefined && isLegacyOldIjklP2Bindings(sanitizedP2)
        ? { ...IJKL_P2_KEY_BINDINGS }
        : sanitizedP2;
  return {
    lang: source.lang === 'zh' || source.lang === 'en' ? source.lang : base.lang,
    controlMode: source.controlMode === 'keyboard' || source.controlMode === 'mouse' ? source.controlMode : base.controlMode,
    crt,
    muted: typeof source.muted === 'boolean' ? source.muted : base.muted,
    volume: typeof source.volume === 'number' ? clampVolume(source.volume, base.volume) : base.volume,
    highContrastBullets:
      typeof source.highContrastBullets === 'boolean'
        ? source.highContrastBullets
        : base.highContrastBullets,
    reducedFlash: typeof source.reducedFlash === 'boolean' ? source.reducedFlash : base.reducedFlash,
    gamepadVibration:
      typeof source.gamepadVibration === 'boolean'
        ? source.gamepadVibration
        : base.gamepadVibration,
    keyBindings:
      source.keyBindings !== undefined
        ? sanitizeKeyBindings(source.keyBindings, base.keyBindings)
        : { ...base.keyBindings },
    p2KeyBindings,
    dip,
    chassis: source.chassis !== undefined ? sanitizeChassisId(source.chassis) : base.chassis,
    p2Chassis: source.p2Chassis !== undefined ? sanitizeChassisId(source.p2Chassis) : base.p2Chassis,
    cabinetTheme:
      source.cabinetTheme !== undefined
        ? sanitizeCabinetTheme(source.cabinetTheme)
        : base.cabinetTheme,
    crewLoadout:
      source.crewLoadout !== undefined
        ? sanitizeCrewLoadout(source.crewLoadout, base.crewLoadout)
        : [...base.crewLoadout],
    loop2Policy:
      source.loop2Policy !== undefined
        ? sanitizeLoop2Policy(source.loop2Policy)
        : base.loop2Policy,
  };
}

function sanitizeInitials(initials: unknown): string {
  if (typeof initials !== 'string') {
    return 'GT1';
  }
  const cleaned = initials
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3);
  return cleaned.length > 0 ? cleaned : 'GT1';
}

function sanitizeRank(rank: unknown): RankGrade {
  if (typeof rank === 'string' && (VALID_RANKS as readonly string[]).includes(rank)) {
    return rank as RankGrade;
  }
  return 'C';
}

function sanitizeNonNegInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.floor(value));
}

function sanitizeEntry(raw: Partial<LeaderboardEntry>): LeaderboardEntry {
  const entry: LeaderboardEntry = {
    initials: sanitizeInitials(raw.initials),
    score: sanitizeNonNegInt(raw.score, 0),
    arches: sanitizeNonNegInt(raw.arches, 0),
    rank: sanitizeRank(raw.rank),
    oneCC: Boolean(raw.oneCC),
    stageReached: sanitizeNonNegInt(raw.stageReached, 1),
    date: typeof raw.date === 'string' && raw.date.trim().length > 0
      ? raw.date.trim()
      : new Date().toISOString().slice(0, 10),
  };
  if (raw.difficulty === 'novice' || raw.difficulty === 'arcade' || raw.difficulty === 'maniac') {
    entry.difficulty = raw.difficulty;
  }
  if (typeof raw.clearTimeMs === 'number' && Number.isFinite(raw.clearTimeMs) && raw.clearTimeMs > 0) {
    entry.clearTimeMs = Math.round(raw.clearTimeMs);
  }
  if (raw.chassis === 'classic' || raw.chassis === 'zero' || raw.chassis === 'lemon') {
    entry.chassis = raw.chassis;
  }
  return entry;
}

function sortAndCapBoard(entries: LeaderboardEntry[], mode: StorageGameMode = 'campaign'): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => {
      if (mode === 'boss_rush' || mode === 'boss_rush_ex') {
        const aFin = typeof a.clearTimeMs === 'number' && a.clearTimeMs > 0;
        const bFin = typeof b.clearTimeMs === 'number' && b.clearTimeMs > 0;
        if (aFin && bFin) return a.clearTimeMs! - b.clearTimeMs! || b.score - a.score;
        if (aFin !== bFin) return aFin ? -1 : 1;
      }
      return b.score - a.score || b.arches - a.arches;
    })
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

/**
 * Loads persisted game settings with safe defaults when unset or unreadable.
 */
export function loadSettings(): GameSettings {
  const raw = readRawStorage(SETTINGS_KEY);
  if (raw === null) {
    return cloneSettings(DEFAULT_SETTINGS);
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return cloneSettings(DEFAULT_SETTINGS);
    }
    return cloneSettings(normalizeSettings(parsed as Partial<GameSettings>));
  } catch {
    return cloneSettings(DEFAULT_SETTINGS);
  }
}

/**
 * Merges partial settings with existing values, clamps volume to [0, 1], and persists safely.
 */
export function saveSettings(partial: Partial<GameSettings>): GameSettings {
  const current = loadSettings();
  const next = normalizeSettings(partial, current);
  try {
    writeRawStorage(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // JSON.stringify will not fail on plain GameSettings, kept for completeness.
  }
  return cloneSettings(next);
}

/**
 * Loads the sorted top-8 leaderboard for a mode, seeding 5 retro arcade defaults on first run.
 */
export function loadLeaderboard(mode: StorageGameMode): LeaderboardEntry[] {
  const key = LEADERBOARD_KEYS[mode];
  const raw = readRawStorage(key);

  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const sanitized = parsed
          .filter((item): item is Partial<LeaderboardEntry> => typeof item === 'object' && item !== null)
          .map(sanitizeEntry);
        return sortAndCapBoard(sanitized, mode);
      }
    } catch {
      // Fall through to seed defaults on corrupt storage.
    }
  }

  const seeded = sortAndCapBoard(SEED_ENTRIES[mode].map((entry) => ({ ...entry })), mode);
  writeRawStorage(key, JSON.stringify(seeded));
  return seeded;
}

/**
 * Sanitizes a score entry, inserts it into the mode leaderboard, keeps the top 8 descending, and saves.
 */
export function saveScore(mode: StorageGameMode, entry: LeaderboardEntry): LeaderboardEntry[] {
  const board = loadLeaderboard(mode);
  const cleanEntry = sanitizeEntry(entry);
  const nextBoard = sortAndCapBoard([...board, cleanEntry], mode);
  writeRawStorage(LEADERBOARD_KEYS[mode], JSON.stringify(nextBoard));
  return nextBoard.map((item) => ({ ...item }));
}

/**
 * Returns true if the leaderboard has fewer than 8 entries or the score beats the lowest entry.
 */
export function qualifiesForBoard(
  mode: StorageGameMode,
  score: number,
  clearTimeMs?: number,
): boolean {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return false;
  }
  const board = loadLeaderboard(mode);
  if (board.length < MAX_LEADERBOARD_ENTRIES) {
    return true;
  }
  const lowest = board[board.length - 1];
  if (
    (mode === 'boss_rush' || mode === 'boss_rush_ex') &&
    typeof clearTimeMs === 'number' &&
    clearTimeMs > 0
  ) {
    if (!lowest.clearTimeMs) return true;
    return clearTimeMs < lowest.clearTimeMs;
  }
  return score > lowest.score;
}
