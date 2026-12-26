import assert from 'node:assert/strict';
import test from 'node:test';

import { type GamepadLike, sampleDualGamepads } from '../src/game/input/gamepad.ts';
import {
  findBindingConflicts,
  isActionHeld,
  isControlModeLockedToKeyboard,
  matchesPlayerAction,
  resolveEffectiveControlMode,
  sanitizeTwoPlayerBindings,
} from '../src/game/input/inputManager.ts';
import {
  ARCADE_KEY_BINDINGS,
  DEFAULT_CREW_LOADOUT,
  DEFAULT_KEY_BINDINGS,
  DEFAULT_P2_KEY_BINDINGS,
  IJKL_P2_KEY_BINDINGS,
  KEY_ACTION_ORDER,
  VALID_CREW_IDS,
  formatKeyCode,
  loadSettings,
  sanitizeCrewLoadout,
  saveSettings,
} from '../src/game/storage.ts';

function makeButtons(pressedIndices: readonly number[] = []): Array<{ pressed: boolean }> {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
  for (const idx of pressedIndices) {
    buttons[idx] = { pressed: true };
  }
  return buttons;
}

function makePad(
  axes: readonly number[] = [0, 0],
  pressedIndices: readonly number[] = [],
  connected = true,
): GamepadLike & { connected: boolean } {
  return {
    connected,
    axes,
    buttons: makeButtons(pressedIndices),
  };
}

function withMockLocalStorage(fn: (store: Map<string, string>) => void): void {
  const store = new Map<string, string>();
  const prev = (globalThis as { localStorage?: Storage }).localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
      key: () => null,
      get length() {
        return store.size;
      },
    },
  });

  try {
    fn(store);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prev });
  }
}

test('sampleDualGamepads handles 0, 1, and 2 connected pads including sparse arrays', () => {
  // 0 pads connected
  const zeroEmpty = sampleDualGamepads([], [[], []]);
  assert.equal(zeroEmpty.samples[0].connected, false);
  assert.equal(zeroEmpty.samples[1].connected, false);
  assert.equal(zeroEmpty.samples[0].moveX, 0);
  assert.equal(zeroEmpty.samples[1].moveY, 0);
  assert.equal(zeroEmpty.nextButtons[0].every((b) => !b), true);
  assert.equal(zeroEmpty.nextButtons[1].every((b) => !b), true);

  const zeroDisconnected = sampleDualGamepads(
    [null, makePad([0.9, 0.9], [0], false), null],
    [[], []],
  );
  assert.equal(zeroDisconnected.samples[0].connected, false);
  assert.equal(zeroDisconnected.samples[1].connected, false);

  // 1 pad connected
  const onePad = sampleDualGamepads([null, makePad([0.8, 0], [4])], [[], []]);
  assert.equal(onePad.samples[0].connected, true);
  assert.ok(onePad.samples[0].moveX > 0.5);
  assert.equal(onePad.samples[0].focus, true);
  assert.equal(onePad.samples[1].connected, false);
  assert.equal(onePad.samples[1].moveX, 0);
  assert.equal(onePad.samples[1].focus, false);

  // 2 pads connected in sparse array [null, padA, null, padB]
  const padAFrame1 = makePad([-0.9, 0], [0, 4]); // left + A (dash) + L1 (focus)
  const padBFrame1 = makePad([0, 0.9], []); // down, no focus/buttons
  const frame1 = sampleDualGamepads([null, padAFrame1, null, padBFrame1], [[], []]);

  assert.equal(frame1.samples[0].connected, true);
  assert.equal(frame1.samples[1].connected, true);
  assert.ok(frame1.samples[0].moveX < -0.5);
  assert.equal(frame1.samples[0].moveY, 0);
  assert.equal(frame1.samples[0].focus, true);
  assert.equal(frame1.samples[0].dashPressed, true);
  assert.equal(frame1.samples[0].superPressed, false);

  // Pressing button on pad 0 must NOT trigger pad 1 rising edge or focus
  assert.equal(frame1.samples[1].moveX, 0);
  assert.ok(frame1.samples[1].moveY > 0.5);
  assert.equal(frame1.samples[1].focus, false);
  assert.equal(frame1.samples[1].dashPressed, false);
  assert.equal(frame1.samples[1].superPressed, false);

  // Frame 2: pad 0 holds dash+focus; pad 1 presses super (B) and focus (R1)
  const padAFrame2 = makePad([-0.9, 0], [0, 4]);
  const padBFrame2 = makePad([0.7, 0.9], [1, 5]);
  const frame2 = sampleDualGamepads([null, padAFrame2, null, padBFrame2], frame1.nextButtons);

  assert.equal(frame2.samples[0].focus, true);
  assert.equal(frame2.samples[0].dashPressed, false);
  assert.equal(frame2.samples[0].superPressed, false);
  assert.equal(frame2.samples[1].focus, true);
  assert.equal(frame2.samples[1].dashPressed, false);
  assert.equal(frame2.samples[1].superPressed, true);
  assert.ok(frame2.samples[1].moveX > 0.4);
  assert.ok(frame2.samples[1].moveY > 0.5);

  // Duplicate reference to the same pad object should only occupy slot 0
  const sharedPad = makePad([0.8, 0], [0]);
  const deduped = sampleDualGamepads([sharedPad, sharedPad], [[], []]);
  assert.equal(deduped.samples[0].connected, true);
  assert.equal(deduped.samples[1].connected, false);
});

test('matchesPlayerAction and isActionHeld enforce 1P aliases, blocks, rebinds, and 2P separation', () => {
  // 1P mode (allowAliases = true)
  assert.equal(matchesPlayerAction('ArrowUp', DEFAULT_KEY_BINDINGS, 'up', true), true);
  assert.equal(matchesPlayerAction('ShiftRight', DEFAULT_KEY_BINDINGS, 'focus', true), true);
  assert.equal(matchesPlayerAction('KeyE', DEFAULT_KEY_BINDINGS, 'formation', true), true);
  assert.equal(matchesPlayerAction('KeyC', DEFAULT_KEY_BINDINGS, 'dash', true), true);
  assert.equal(matchesPlayerAction('KeyK', DEFAULT_KEY_BINDINGS, 'super', true), true);
  assert.equal(matchesPlayerAction('Escape', DEFAULT_KEY_BINDINGS, 'pause', true), true);

  assert.equal(isActionHeld(new Set(['ArrowUp']), DEFAULT_KEY_BINDINGS, 'up', true), true);
  assert.equal(isActionHeld(new Set(['ShiftRight']), DEFAULT_KEY_BINDINGS, 'focus', true), true);
  assert.equal(isActionHeld(new Set(['KeyE']), DEFAULT_KEY_BINDINGS, 'formation', true), true);
  assert.equal(isActionHeld(new Set(['KeyC']), DEFAULT_KEY_BINDINGS, 'dash', true), true);
  assert.equal(isActionHeld(new Set(['KeyK']), DEFAULT_KEY_BINDINGS, 'super', true), true);
  assert.equal(isActionHeld(new Set(['Escape']), DEFAULT_KEY_BINDINGS, 'pause', true), true);

  // Blocked alias codes suppress secondary aliases without breaking primary bindings
  const blocked = new Set(['ArrowUp', 'ShiftRight', 'KeyC']);
  assert.equal(matchesPlayerAction('ArrowUp', DEFAULT_KEY_BINDINGS, 'up', true, blocked), false);
  assert.equal(matchesPlayerAction('KeyW', DEFAULT_KEY_BINDINGS, 'up', true, blocked), true);
  assert.equal(matchesPlayerAction('ShiftRight', DEFAULT_KEY_BINDINGS, 'focus', true, blocked), false);
  assert.equal(matchesPlayerAction('KeyC', DEFAULT_KEY_BINDINGS, 'dash', true, blocked), false);
  assert.equal(isActionHeld(new Set(['ArrowUp']), DEFAULT_KEY_BINDINGS, 'up', true, blocked), false);
  assert.equal(
    isActionHeld(new Set(['ArrowUp', 'KeyW']), DEFAULT_KEY_BINDINGS, 'up', true, blocked),
    true,
  );

  // Explicit rebind prevents the rebound key from firing as a secondary alias for another action
  const reboundP1 = { ...DEFAULT_KEY_BINDINGS, dash: 'ArrowUp' };
  assert.equal(matchesPlayerAction('ArrowUp', reboundP1, 'dash', true), true);
  assert.equal(matchesPlayerAction('ArrowUp', reboundP1, 'up', true), false);
  assert.equal(isActionHeld(new Set(['ArrowUp']), reboundP1, 'up', true), false);
  assert.equal(isActionHeld(new Set(['ArrowUp']), reboundP1, 'dash', true), true);

  // 2P mode (allowAliases = false)
  assert.equal(matchesPlayerAction('ArrowUp', DEFAULT_KEY_BINDINGS, 'up', false), false);
  assert.equal(matchesPlayerAction('ShiftRight', DEFAULT_KEY_BINDINGS, 'focus', false), false);
  assert.equal(matchesPlayerAction('Escape', DEFAULT_KEY_BINDINGS, 'pause', false), false);
  assert.equal(isActionHeld(new Set(['ArrowUp', 'ShiftRight', 'Escape']), DEFAULT_KEY_BINDINGS, 'up', false), false);

  assert.deepEqual(DEFAULT_P2_KEY_BINDINGS, {
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    focus: 'KeyL',
    formation: 'KeyU',
    dash: 'KeyJ',
    super: 'KeyK',
    pause: 'Escape',
  });

  assert.equal(matchesPlayerAction('ArrowUp', DEFAULT_P2_KEY_BINDINGS, 'up', false), true);
  assert.equal(matchesPlayerAction('KeyL', DEFAULT_P2_KEY_BINDINGS, 'focus', false), true);
  assert.equal(matchesPlayerAction('KeyU', DEFAULT_P2_KEY_BINDINGS, 'formation', false), true);
  assert.equal(matchesPlayerAction('KeyJ', DEFAULT_P2_KEY_BINDINGS, 'dash', false), true);
  assert.equal(matchesPlayerAction('KeyK', DEFAULT_P2_KEY_BINDINGS, 'super', false), true);
  assert.equal(matchesPlayerAction('Escape', DEFAULT_P2_KEY_BINDINGS, 'pause', false), true);

  // Verify zero collision across all actions between default P1 and P2 in 2P mode
  for (const p1Action of KEY_ACTION_ORDER) {
    const p1Code = DEFAULT_KEY_BINDINGS[p1Action];
    for (const p2Action of KEY_ACTION_ORDER) {
      assert.equal(matchesPlayerAction(p1Code, DEFAULT_P2_KEY_BINDINGS, p2Action, false), false);
      const p2Code = DEFAULT_P2_KEY_BINDINGS[p2Action];
      assert.equal(matchesPlayerAction(p2Code, DEFAULT_KEY_BINDINGS, p1Action, false), false);
    }
  }
});

test('findBindingConflicts and sanitizeTwoPlayerBindings resolve cross-player and internal overlaps', () => {
  assert.deepEqual(findBindingConflicts(DEFAULT_KEY_BINDINGS, DEFAULT_P2_KEY_BINDINGS), []);

  const overlappingP2 = {
    ...DEFAULT_P2_KEY_BINDINGS,
    up: 'KeyW', // collides with P1 up
    dash: 'Space', // collides with P1 dash
  };
  const conflicts = findBindingConflicts(DEFAULT_KEY_BINDINGS, overlappingP2);
  assert.deepEqual(conflicts, [
    { action1: 'up', action2: 'up', code: 'KeyW' },
    { action1: 'dash', action2: 'dash', code: 'Space' },
  ]);

  const sanitized = sanitizeTwoPlayerBindings(DEFAULT_KEY_BINDINGS, overlappingP2);
  // P1 bindings are preserved verbatim
  assert.deepEqual(sanitized.p1, DEFAULT_KEY_BINDINGS);
  // Zero conflicts remain between P1 and P2
  assert.deepEqual(findBindingConflicts(sanitized.p1, sanitized.p2), []);

  // Both players remain internally unique
  const p1Vals = Object.values(sanitized.p1);
  const p2Vals = Object.values(sanitized.p2);
  assert.equal(new Set(p1Vals).size, KEY_ACTION_ORDER.length);
  assert.equal(new Set(p2Vals).size, KEY_ACTION_ORDER.length);
  assert.equal(new Set([...p1Vals, ...p2Vals]).size, KEY_ACTION_ORDER.length * 2);

  // Also test with internal duplicate inside P2 colliding with P1
  const messyP2 = {
    ...DEFAULT_P2_KEY_BINDINGS,
    up: 'KeyW',
    down: 'KeyW',
  };
  const cleaned = sanitizeTwoPlayerBindings(DEFAULT_KEY_BINDINGS, messyP2);
  assert.deepEqual(cleaned.p1, DEFAULT_KEY_BINDINGS);
  assert.deepEqual(findBindingConflicts(cleaned.p1, cleaned.p2), []);
  assert.equal(new Set(Object.values(cleaned.p2)).size, KEY_ACTION_ORDER.length);
});

test('storage migrates v1.5 settings to v2.0, sanitizes crewLoadout, and isolates mutations', () => {
  withMockLocalStorage((store) => {
    const legacyKeyBindings = {
      up: 'KeyI',
      down: 'KeyK',
      left: 'KeyJ',
      right: 'KeyL',
      focus: 'ShiftLeft',
      formation: 'KeyU',
      dash: 'Space',
      super: 'KeyO',
      pause: 'KeyP',
    };
    const legacyDip = {
      difficulty: 'maniac',
      startIce: 4,
      autoDash: true,
      alwaysHitbox: true,
      dynamicRank: false,
      visualFilter: 'clean',
    };

    store.set(
      'umiusi_gt_settings_v1',
      JSON.stringify({
        lang: 'en',
        crt: false,
        chassis: 'zero',
        cabinetTheme: 'miami84',
        keyBindings: legacyKeyBindings,
        dip: legacyDip,
      }),
    );

    const migrated = loadSettings();
    assert.equal(migrated.lang, 'en');
    assert.equal(migrated.crt, false);
    assert.equal(migrated.chassis, 'zero');
    assert.equal(migrated.cabinetTheme, 'miami84');
    assert.deepEqual(migrated.keyBindings, legacyKeyBindings);
    assert.deepEqual(migrated.dip, legacyDip);
    assert.deepEqual(migrated.p2KeyBindings, DEFAULT_P2_KEY_BINDINGS);
    assert.equal(migrated.p2Chassis, 'classic');
    assert.deepEqual(migrated.crewLoadout, DEFAULT_CREW_LOADOUT);

    // sanitizeCrewLoadout supports 4-slot free selection, legacy 3-companion migration, deduplication, and padding
    assert.deepEqual(
      sanitizeCrewLoadout(['heron', 'octopus', 'mantis', 'pufferfish']),
      ['heron', 'octopus', 'mantis', 'pufferfish'],
    );
    assert.deepEqual(
      sanitizeCrewLoadout(['heron', 'octopus', 'mantis']),
      ['pigeon', 'heron', 'octopus', 'mantis'],
    );

    const sanitized1 = sanitizeCrewLoadout(['pigeon', 'octopus', 'octopus', 'unknown', 123]);
    assert.equal(sanitized1.length, 4);
    assert.equal(new Set(sanitized1).size, 4);
    assert.equal(sanitized1[0], 'pigeon');
    assert.equal(sanitized1[1], 'octopus');
    for (const id of sanitized1) {
      assert.equal(VALID_CREW_IDS.includes(id), true);
    }

    const sanitizedInvalid = sanitizeCrewLoadout(['bogus', null, undefined]);
    assert.deepEqual(sanitizedInvalid, DEFAULT_CREW_LOADOUT);

    const sanitizedValidDup = sanitizeCrewLoadout(['heron', 'heron', 'mantis']);
    assert.equal(sanitizedValidDup.length, 4);
    assert.equal(sanitizedValidDup[0], 'heron');
    assert.equal(sanitizedValidDup[1], 'mantis');
    assert.equal(new Set(sanitizedValidDup).size, 4);
    for (const id of sanitizedValidDup) {
      assert.equal(VALID_CREW_IDS.includes(id), true);
    }

    // Mutating returned objects must NOT mutate defaults or subsequent loadSettings() calls
    const beforeDefaultsP2 = { ...DEFAULT_P2_KEY_BINDINGS };
    const beforeDefaultsCrew = [...DEFAULT_CREW_LOADOUT];
    const snapshot = loadSettings();
    snapshot.p2KeyBindings.up = 'KeyZ';
    snapshot.crewLoadout[0] = 'octopus';

    assert.deepEqual(DEFAULT_P2_KEY_BINDINGS, beforeDefaultsP2);
    assert.deepEqual(DEFAULT_CREW_LOADOUT, beforeDefaultsCrew);

    const reloaded = loadSettings();
    assert.equal(reloaded.p2KeyBindings.up, DEFAULT_P2_KEY_BINDINGS.up);
    assert.deepEqual(reloaded.crewLoadout, DEFAULT_CREW_LOADOUT);

    // Saving partial v2.0 field preserves migrated fields and free 4-slot squad without pigeon
    const customSquad = ['heron', 'octopus', 'mantis', 'pufferfish'] as const;
    const saved = saveSettings({ p2Chassis: 'lemon', crewLoadout: [...customSquad] });
    assert.equal(saved.lang, 'en');
    assert.equal(saved.chassis, 'zero');
    assert.equal(saved.p2Chassis, 'lemon');
    assert.deepEqual(saved.crewLoadout, [...customSquad]);

    saved.crewLoadout[0] = 'jellyfish';
    saved.p2KeyBindings.dash = 'KeyZ';
    const afterSaveMutation = loadSettings();
    assert.deepEqual(afterSaveMutation.crewLoadout, [...customSquad]);
    assert.equal(afterSaveMutation.p2KeyBindings.dash, DEFAULT_P2_KEY_BINDINGS.dash);
  });
});

test('loadSettings auto-upgrades exact legacy punctuation P2 bindings while preserving custom P2 bindings', () => {
  withMockLocalStorage((store) => {
    store.set(
      'umiusi_gt_settings_v1',
      JSON.stringify({
        p2KeyBindings: {
          up: 'ArrowUp',
          down: 'ArrowDown',
          left: 'ArrowLeft',
          right: 'ArrowRight',
          focus: 'ShiftRight',
          formation: 'Period',
          dash: 'Comma',
          super: 'Semicolon',
          pause: 'Escape',
        },
      }),
    );

    const upgraded = loadSettings();
    assert.deepEqual(upgraded.p2KeyBindings, DEFAULT_P2_KEY_BINDINGS);

    const customP2 = {
      ...DEFAULT_P2_KEY_BINDINGS,
      dash: 'KeyZ',
    };
    store.set(
      'umiusi_gt_settings_v1',
      JSON.stringify({
        p2KeyBindings: customP2,
      }),
    );

    const preserved = loadSettings();
    assert.deepEqual(preserved.p2KeyBindings, customP2);
  });
});

test('formatKeyCode formats Numpad keys concisely', () => {
  assert.equal(formatKeyCode('Numpad0'), 'Num0');
  assert.equal(formatKeyCode('NumpadEnter'), 'Num↵');
  assert.equal(formatKeyCode('NumpadAdd'), 'Num+');
  assert.equal(formatKeyCode('NumpadSubtract'), 'Num-');
  assert.equal(formatKeyCode('NumpadMultiply'), 'Num*');
  assert.equal(formatKeyCode('NumpadDivide'), 'Num/');
  assert.equal(formatKeyCode('NumpadDecimal'), 'Num.');
});

test('isControlModeLockedToKeyboard and resolveEffectiveControlMode enforce 2P keyboard lock', () => {
  // 1P Title: unlocked, preserves saved mode
  assert.equal(isControlModeLockedToKeyboard(false, 1, 'title'), false);
  assert.equal(resolveEffectiveControlMode('mouse', false, 1, 'title'), 'mouse');
  assert.equal(resolveEffectiveControlMode('keyboard', false, 1, 'title'), 'keyboard');

  // 2P selected on Title: locked to keyboard even when savedMode is 'mouse'
  assert.equal(isControlModeLockedToKeyboard(false, 2, 'title'), true);
  assert.equal(resolveEffectiveControlMode('mouse', false, 2, 'title'), 'keyboard');
  assert.equal(resolveEffectiveControlMode('keyboard', false, 2, 'title'), 'keyboard');

  // Active 2P run across all in-run states: locked to keyboard even if preferredPlayers === 1 (mid-run drop-in)
  const activeRunStates = [
    'playing',
    'warning',
    'paused',
    'cutin',
    'stage_intro',
    'stage_clear',
    'continue',
    'victory',
    'gameover',
  ] as const;
  for (const state of activeRunStates) {
    assert.equal(isControlModeLockedToKeyboard(true, 1, state), true, `expected lock for state=${state} (pref=1)`);
    assert.equal(isControlModeLockedToKeyboard(true, 2, state), true, `expected lock for state=${state} (pref=2)`);
    assert.equal(resolveEffectiveControlMode('mouse', true, 1, state), 'keyboard', `expected keyboard for state=${state} (pref=1)`);
    assert.equal(resolveEffectiveControlMode('mouse', true, 2, state), 'keyboard', `expected keyboard for state=${state} (pref=2)`);
    assert.equal(resolveEffectiveControlMode('keyboard', true, 1, state), 'keyboard', `expected keyboard for state=${state} (pref=1)`);
  }

  // 1P-only mode (coopActive=false even if preferredPlayers=2): unlocked, preserves saved mode
  assert.equal(isControlModeLockedToKeyboard(false, 2, 'playing'), false);
  assert.equal(resolveEffectiveControlMode('mouse', false, 2, 'playing'), 'mouse');
  assert.equal(resolveEffectiveControlMode('keyboard', false, 2, 'playing'), 'keyboard');

  // Returning to 1P Title: unlocked, restores saved 'mouse' mode
  assert.equal(isControlModeLockedToKeyboard(false, 1, 'title'), false);
  assert.equal(resolveEffectiveControlMode('mouse', false, 1, 'title'), 'mouse');
});

test('all 4 P1/P2 preset combinations resolve conflicts cleanly', () => {
  // WASD + Arrows+JKL: 0 conflicts
  assert.deepEqual(findBindingConflicts(DEFAULT_KEY_BINDINGS, DEFAULT_P2_KEY_BINDINGS), []);

  // WASD + IJKL: 0 conflicts
  assert.deepEqual(findBindingConflicts(DEFAULT_KEY_BINDINGS, IJKL_P2_KEY_BINDINGS), []);

  // Arcade + IJKL: 0 conflicts
  assert.deepEqual(findBindingConflicts(ARCADE_KEY_BINDINGS, IJKL_P2_KEY_BINDINGS), []);

  // Arcade + Arrows+JKL: arrow key conflicts
  const arcadeArrowConflicts = findBindingConflicts(ARCADE_KEY_BINDINGS, DEFAULT_P2_KEY_BINDINGS);
  assert.ok(arcadeArrowConflicts.length > 0);
  assert.deepEqual(arcadeArrowConflicts, [
    { action1: 'up', action2: 'up', code: 'ArrowUp' },
    { action1: 'down', action2: 'down', code: 'ArrowDown' },
    { action1: 'left', action2: 'left', code: 'ArrowLeft' },
    { action1: 'right', action2: 'right', code: 'ArrowRight' },
  ]);

  const sanitized = sanitizeTwoPlayerBindings(ARCADE_KEY_BINDINGS, DEFAULT_P2_KEY_BINDINGS);
  // P1 ARCADE_KEY_BINDINGS preserved verbatim
  assert.deepEqual(sanitized.p1, ARCADE_KEY_BINDINGS);
  // Zero conflicts remain
  assert.deepEqual(findBindingConflicts(sanitized.p1, sanitized.p2), []);
  // 18 distinct keys across P1 and P2
  const p1Vals = Object.values(sanitized.p1);
  const p2Vals = Object.values(sanitized.p2);
  assert.equal(new Set(p1Vals).size, KEY_ACTION_ORDER.length);
  assert.equal(new Set(p2Vals).size, KEY_ACTION_ORDER.length);
  assert.equal(new Set([...p1Vals, ...p2Vals]).size, 18);
  // P2 movement reassigned cleanly to WASD while keeping non-conflicting P2 actions
  assert.deepEqual(sanitized.p2, {
    up: 'KeyW',
    down: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    focus: 'KeyL',
    formation: 'KeyU',
    dash: 'KeyJ',
    super: 'KeyK',
    pause: 'Escape',
  });
});
