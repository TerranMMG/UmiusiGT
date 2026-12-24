export type StorageGameMode = 'campaign' | 'endless';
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
}

export interface LeaderboardEntry {
  initials: string;
  score: number;
  arches: number;
  rank: RankGrade;
  oneCC: boolean;
  stageReached: number;
  date: string;
}

const SETTINGS_KEY = 'umiusi_gt_settings_v1';
const LEADERBOARD_KEYS: Record<StorageGameMode, string> = {
  campaign: 'umiusi_gt_leaderboard_campaign_v1',
  endless: 'umiusi_gt_leaderboard_endless_v1',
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
};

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
      const fallback = Object.values(DEFAULT_KEY_BINDINGS).find((code) => !used.has(code));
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
  switch (code) {
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'Shift';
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

function normalizeSettings(raw: Partial<GameSettings> | null | undefined, base: GameSettings = DEFAULT_SETTINGS): GameSettings {
  const source = raw ?? {};
  return {
    lang: source.lang === 'zh' || source.lang === 'en' ? source.lang : base.lang,
    controlMode: source.controlMode === 'keyboard' || source.controlMode === 'mouse' ? source.controlMode : base.controlMode,
    crt: typeof source.crt === 'boolean' ? source.crt : base.crt,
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
  return {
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
}

function sortAndCapBoard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => b.score - a.score || b.arches - a.arches)
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

/**
 * Loads persisted game settings with safe defaults when unset or unreadable.
 */
export function loadSettings(): GameSettings {
  const raw = readRawStorage(SETTINGS_KEY);
  if (raw === null) {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ...DEFAULT_SETTINGS };
    }
    return normalizeSettings(parsed as Partial<GameSettings>);
  } catch {
    return { ...DEFAULT_SETTINGS };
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
  return { ...next };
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
        return sortAndCapBoard(sanitized);
      }
    } catch {
      // Fall through to seed defaults on corrupt storage.
    }
  }

  const seeded = sortAndCapBoard(SEED_ENTRIES[mode].map((entry) => ({ ...entry })));
  writeRawStorage(key, JSON.stringify(seeded));
  return seeded;
}

/**
 * Sanitizes a score entry, inserts it into the mode leaderboard, keeps the top 8 descending, and saves.
 */
export function saveScore(mode: StorageGameMode, entry: LeaderboardEntry): LeaderboardEntry[] {
  const board = loadLeaderboard(mode);
  const cleanEntry = sanitizeEntry(entry);
  const nextBoard = sortAndCapBoard([...board, cleanEntry]);
  writeRawStorage(LEADERBOARD_KEYS[mode], JSON.stringify(nextBoard));
  return nextBoard.map((item) => ({ ...item }));
}

/**
 * Returns true if the leaderboard has fewer than 8 entries or the score beats the lowest entry.
 */
export function qualifiesForBoard(mode: StorageGameMode, score: number): boolean {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return false;
  }
  const board = loadLeaderboard(mode);
  if (board.length < MAX_LEADERBOARD_ENTRIES) {
    return true;
  }
  const lowest = board[board.length - 1];
  return score > lowest.score;
}
