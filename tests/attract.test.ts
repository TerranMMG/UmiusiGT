import assert from 'node:assert/strict';
import test from 'node:test';
import { ATTRACT_IDLE_DELAY, MIN_SAVED_DEMO_TICKS } from '../src/game/constants.ts';
import {
  isPureModifierKey,
  isTitleBackdropOnly,
  isUsableSavedDemoTicks,
} from '../src/game/systems/attract.ts';

test('ATTRACT_IDLE_DELAY is calibrated to 12 seconds', () => {
  assert.equal(ATTRACT_IDLE_DELAY, 12.0);
});

test('isTitleBackdropOnly returns true only on idle title screen', () => {
  assert.equal(isTitleBackdropOnly('title', false, false), true);
  assert.equal(isTitleBackdropOnly('title', true, false), false);
  assert.equal(isTitleBackdropOnly('title', false, true), false);
  assert.equal(isTitleBackdropOnly('playing', false, false), false);
  assert.equal(isTitleBackdropOnly('playing', true, false), false);
  assert.equal(isTitleBackdropOnly('paused', false, false), false);
});

test('isUsableSavedDemoTicks enforces minimum 3s (180 tick) threshold', () => {
  assert.equal(MIN_SAVED_DEMO_TICKS, 180);
  assert.equal(isUsableSavedDemoTicks(0), false);
  assert.equal(isUsableSavedDemoTicks(179), false);
  assert.equal(isUsableSavedDemoTicks(180), true);
  assert.equal(isUsableSavedDemoTicks(600), true);
});

test('isPureModifierKey matches only standalone modifier keys', () => {
  assert.equal(isPureModifierKey('Meta'), true);
  assert.equal(isPureModifierKey('Shift'), true);
  assert.equal(isPureModifierKey('Control'), true);
  assert.equal(isPureModifierKey('Alt'), true);
  assert.equal(isPureModifierKey('Enter'), false);
  assert.equal(isPureModifierKey('Space'), false);
  assert.equal(isPureModifierKey('a'), false);
});
