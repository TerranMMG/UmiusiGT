import {
  DEFAULT_KEY_BINDINGS,
  DEFAULT_P2_KEY_BINDINGS,
  KEY_ACTION_ORDER,
  type ControlMode,
  type KeyAction,
  type KeyBindings,
  sanitizeKeyBindings,
} from '../storage.ts';
import type { GameState } from '../types.ts';

export const P1_SECONDARY_ALIASES: Readonly<Record<KeyAction, readonly string[]>> = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  focus: ['ShiftRight'],
  formation: ['KeyE'],
  dash: ['KeyC'],
  super: ['KeyK'],
  pause: ['Escape'],
};

const FALLBACK_KEY_POOL: readonly string[] = [
  'KeyI',
  'KeyJ',
  'KeyK',
  'KeyL',
  'KeyU',
  'KeyO',
  'KeyY',
  'KeyH',
  'KeyN',
  'KeyM',
  'KeyB',
  'KeyG',
  'KeyT',
  'KeyR',
  'KeyF',
  'KeyV',
  'KeyC',
  'KeyE',
  'KeyZ',
  'Slash',
  'Quote',
  'BracketLeft',
  'BracketRight',
  'Enter',
  'Numpad8',
  'Numpad2',
  'Numpad4',
  'Numpad6',
  'Numpad0',
  'Numpad1',
  'Numpad3',
  'Numpad5',
  'Numpad7',
  'Numpad9',
];

/**
 * Checks whether a KeyboardEvent.code triggers a player's bound action,
 * optionally consulting P1 secondary aliases unless bound elsewhere or blocked.
 */
export function matchesPlayerAction(
  code: string,
  bindings: KeyBindings,
  action: KeyAction,
  allowAliases: boolean,
  blockedAliasCodes?: ReadonlySet<string>,
): boolean {
  if (bindings[action] === code) return true;
  if (!allowAliases) return false;
  if (!P1_SECONDARY_ALIASES[action].includes(code)) return false;
  if (blockedAliasCodes?.has(code)) return false;

  for (const other of KEY_ACTION_ORDER) {
    if (bindings[other] === code) return false;
  }
  return true;
}

/**
 * Returns true if any currently held key code matches the given player action.
 */
export function isActionHeld(
  heldCodes: ReadonlySet<string>,
  bindings: KeyBindings,
  action: KeyAction,
  allowAliases: boolean,
  blockedAliasCodes?: ReadonlySet<string>,
): boolean {
  for (const code of heldCodes) {
    if (matchesPlayerAction(code, bindings, action, allowAliases, blockedAliasCodes)) {
      return true;
    }
  }
  return false;
}

/**
 * Finds all key-code collisions shared between Player 1 and Player 2 bindings.
 */
export function findBindingConflicts(
  p1: KeyBindings,
  p2: KeyBindings,
): Array<{ action1: KeyAction; action2: KeyAction; code: string }> {
  const conflicts: Array<{ action1: KeyAction; action2: KeyAction; code: string }> = [];
  for (const action1 of KEY_ACTION_ORDER) {
    const code = p1[action1];
    for (const action2 of KEY_ACTION_ORDER) {
      if (p2[action2] === code) {
        conflicts.push({ action1, action2, code });
      }
    }
  }
  return conflicts;
}

/**
 * Guarantees valid, internally unique bindings for both players and resolves any
 * cross-player overlaps by preserving P1's bindings and reassigning conflicting P2 keys.
 */
export function sanitizeTwoPlayerBindings(
  p1: KeyBindings,
  p2: KeyBindings,
): { p1: KeyBindings; p2: KeyBindings } {
  const cleanP1 = sanitizeKeyBindings(p1, DEFAULT_KEY_BINDINGS);
  const preCleanP2 = sanitizeKeyBindings(p2, DEFAULT_P2_KEY_BINDINGS);
  const used = new Set<string>(Object.values(cleanP1));
  const cleanP2: KeyBindings = { ...preCleanP2 };
  const resolved = new Set<KeyAction>();

  // Pass 1: keep non-conflicting P2 choices in place.
  for (const action of KEY_ACTION_ORDER) {
    const candidate = preCleanP2[action];
    if (!used.has(candidate)) {
      cleanP2[action] = candidate;
      used.add(candidate);
      resolved.add(action);
    }
  }

  // Pass 2: reassign any P2 action that collided with P1 to an unused code.
  const allP2Defaults = Object.values(DEFAULT_P2_KEY_BINDINGS);
  const allP1Defaults = Object.values(DEFAULT_KEY_BINDINGS);

  for (const action of KEY_ACTION_ORDER) {
    if (resolved.has(action)) continue;
    const candidates = [
      DEFAULT_P2_KEY_BINDINGS[action],
      DEFAULT_KEY_BINDINGS[action],
      ...allP2Defaults,
      ...allP1Defaults,
      ...FALLBACK_KEY_POOL,
    ];
    const fallback = candidates.find((code) => !used.has(code));
    if (fallback) {
      cleanP2[action] = fallback;
      used.add(fallback);
    }
  }

  return { p1: cleanP1, p2: cleanP2 };
}

/**
 * Returns true when control mode must be locked to keyboard/gamepad
 * (during active 2P co-op, or on the title screen with 2P selected).
 */
export function isControlModeLockedToKeyboard(
  coopActive: boolean,
  preferredPlayers: 1 | 2,
  state: GameState,
): boolean {
  return coopActive || (state === 'title' && preferredPlayers === 2);
}

/**
 * Resolves the active control mode, forcing `'keyboard'` whenever
 * the 2P keyboard/gamepad lock is engaged.
 */
export function resolveEffectiveControlMode(
  savedMode: ControlMode,
  coopActive: boolean,
  preferredPlayers: 1 | 2,
  state: GameState,
): ControlMode {
  return isControlModeLockedToKeyboard(coopActive, preferredPlayers, state)
    ? 'keyboard'
    : savedMode;
}
