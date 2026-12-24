import assert from 'node:assert/strict';
import test from 'node:test';

import { sampleGamepadLike } from '../src/game/input/gamepad.ts';
import { buildReceiptLines } from '../src/game/render/receiptCard.ts';
import {
  ARCADE_KEY_BINDINGS,
  DEFAULT_KEY_BINDINGS,
  formatKeyCode,
  loadSettings,
  rebindKeyAction,
  sanitizeKeyBindings,
  saveSettings,
} from '../src/game/storage.ts';

test('storage migrates v1.0 settings safely without losing preferences', () => {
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
    store.set(
      'umiusi_gt_settings_v1',
      JSON.stringify({
        lang: 'en',
        controlMode: 'mouse',
        crt: false,
        muted: true,
        volume: 0.42,
      }),
    );

    const migrated = loadSettings();
    assert.equal(migrated.lang, 'en');
    assert.equal(migrated.controlMode, 'mouse');
    assert.equal(migrated.crt, false);
    assert.equal(migrated.muted, true);
    assert.equal(migrated.volume, 0.42);
    assert.equal(migrated.highContrastBullets, false);
    assert.equal(migrated.reducedFlash, false);
    assert.equal(migrated.gamepadVibration, true);
    assert.deepEqual(migrated.keyBindings, DEFAULT_KEY_BINDINGS);

    const updated = saveSettings({ highContrastBullets: true, reducedFlash: true });
    assert.equal(updated.lang, 'en');
    assert.equal(updated.highContrastBullets, true);
    assert.equal(updated.reducedFlash, true);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prev });
  }
});

test('keybind sanitization, duplicate swap, and formatting', () => {
  const sanitized = sanitizeKeyBindings({
    up: 'ArrowUp',
    down: 'ArrowUp', // duplicate should be replaced safely
    dash: '',
    super: 'KeyZ',
  });
  const values = Object.values(sanitized);
  assert.equal(new Set(values).size, values.length, 'all key codes must be unique');
  assert.equal(sanitized.up, 'ArrowUp');
  assert.equal(sanitized.super, 'KeyZ');
  assert.equal(sanitized.dash, DEFAULT_KEY_BINDINGS.dash);

  const swapped = rebindKeyAction(ARCADE_KEY_BINDINGS, 'dash', 'KeyX');
  assert.equal(swapped.dash, 'KeyX');
  assert.equal(swapped.super, ARCADE_KEY_BINDINGS.dash);

  assert.equal(formatKeyCode('KeyW'), 'W');
  assert.equal(formatKeyCode('ArrowLeft'), '←');
  assert.equal(formatKeyCode('ShiftLeft'), 'Shift');
  assert.equal(formatKeyCode('Space'), 'Space');
  assert.equal(formatKeyCode('Digit5'), '5');
});

test('gamepad sampler enforces deadzone, D-pad priority, held focus, and rising-edge buttons', () => {
  const empty = sampleGamepadLike(null, []);
  assert.equal(empty.sample.connected, false);
  assert.equal(empty.sample.moveX, 0);

  // Small stick drift inside deadzone should produce zero movement
  const drift = sampleGamepadLike(
    { axes: [0.15, -0.18], buttons: new Array(16).fill({ pressed: false }) },
    [],
  );
  assert.equal(drift.sample.connected, true);
  assert.equal(drift.sample.moveX, 0);
  assert.equal(drift.sample.moveY, 0);

  // First press triggers edge events
  const btns = new Array(16).fill(null).map(() => ({ pressed: false }));
  btns[0] = { pressed: true }; // A -> dash & confirm
  btns[1] = { pressed: true }; // B -> super
  btns[3] = { pressed: true }; // Y -> formation
  btns[4] = { pressed: true }; // L1 -> focus held
  btns[9] = { pressed: true }; // Start -> pause
  btns[14] = { pressed: true }; // D-pad left
  const first = sampleGamepadLike({ axes: [0.8, 0], buttons: btns }, []);
  assert.equal(first.sample.moveX, -1, 'D-pad should override stick');
  assert.equal(first.sample.focus, true);
  assert.equal(first.sample.dashPressed, true);
  assert.equal(first.sample.superPressed, true);
  assert.equal(first.sample.formationPressed, true);
  assert.equal(first.sample.pausePressed, true);
  assert.equal(first.sample.navLeft, true);

  // Holding same buttons must NOT re-fire rising edges, while Focus remains held
  const second = sampleGamepadLike({ axes: [0.8, 0], buttons: btns }, first.nextButtons);
  assert.equal(second.sample.focus, true);
  assert.equal(second.sample.dashPressed, false);
  assert.equal(second.sample.superPressed, false);
  assert.equal(second.sample.formationPressed, false);
  assert.equal(second.sample.pausePressed, false);
  assert.equal(second.sample.navLeft, false);
});

test('receiptCard builds localized receipt lines and deterministic PNG filename', () => {
  const zh = buildReceiptLines({
    lang: 'zh',
    mode: 'campaign',
    initials: 'ab!',
    score: 123456,
    arches: 18,
    rank: 'S',
    oneCC: true,
    maxCombo: 42,
    enemiesListed: 95,
    ly: 4.24,
    stageReached: 3,
    continuesUsed: 0,
    comboHistory: [1, 2, 4, 8],
    date: '2026-12-24',
  });
  assert.equal(zh.filename, 'umiusi-gt-receipt-AB-123456.png');
  assert.equal(zh.totalValue, '123,456');
  assert.ok(zh.rows.some((r) => r.value.includes('一币通关')));

  const en = buildReceiptLines({
    lang: 'en',
    mode: 'campaign',
    initials: 'UMI',
    score: 8800,
    arches: 4,
    rank: 'C',
    oneCC: false,
    maxCombo: 9,
    enemiesListed: 12,
    ly: 1.2,
    stageReached: 2,
    continuesUsed: 2,
    comboHistory: [1, 1.5],
    date: '2026-12-24',
  });
  assert.equal(en.filename, 'umiusi-gt-receipt-UMI-8800.png');
  assert.ok(en.rows.some((r) => r.label === 'CONTINUES' && r.value === '2'));

  const goZeroCont = buildReceiptLines({
    lang: 'zh',
    mode: 'daily',
    initials: 'UMI',
    score: 2387,
    arches: 0,
    rank: 'D',
    oneCC: false,
    maxCombo: 1,
    enemiesListed: 1,
    ly: 3.06,
    stageReached: 3,
    continuesUsed: 0,
    comboHistory: [1, 1],
    date: '2026-12-24',
  });
  const contRow = goZeroCont.rows.find((r) => r.label === '续币次数');
  assert.ok(contRow);
  assert.equal(contRow.value, '0');
  assert.equal(Boolean(contRow.highlight), false);
});
