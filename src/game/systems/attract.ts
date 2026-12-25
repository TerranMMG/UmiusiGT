import { MIN_SAVED_DEMO_TICKS } from '../constants.ts';
import type { GameState } from '../types.ts';

/**
 * Title screen idle backdrop (no Stage 1 Earth/highway, props, or player ship)
 * shown behind the title overlay and any modal opened from the title screen.
 */
export function isTitleBackdropOnly(
  state: GameState,
  attractDemo: boolean,
  replayPlaying: boolean,
): boolean {
  return state === 'title' && !attractDemo && !replayPlaying;
}

/**
 * Saved replays shorter than 3 seconds (180 ticks at 60 Hz) fall back to the
 * built-in AI attract demo so idle mode never blinks out instantaneously.
 */
export function isUsableSavedDemoTicks(tickCount: number): boolean {
  return tickCount >= MIN_SAVED_DEMO_TICKS;
}

/**
 * Ignore standalone modifier keys (e.g. Cmd+Tab, Shift, Alt) when waking
 * from attract demo or resetting the title idle timer.
 */
export function isPureModifierKey(key: string): boolean {
  return key === 'Meta' || key === 'Control' || key === 'Alt' || key === 'Shift';
}
