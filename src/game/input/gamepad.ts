/**
 * Standard Gamepad API adapter with deadzone filtering, edge-triggered actions,
 * menu navigation, and safe dual-rumble haptic feedback.
 */

export interface GamepadButtonLike {
  pressed: boolean;
  value?: number;
}

export interface GamepadLike {
  axes?: readonly number[];
  buttons?: readonly GamepadButtonLike[];
}

export interface GamepadSample {
  connected: boolean;
  moveX: number;
  moveY: number;
  focus: boolean;
  dashPressed: boolean;
  superPressed: boolean;
  formationPressed: boolean;
  pausePressed: boolean;
  coinPressed: boolean;
  confirmPressed: boolean;
  navUp: boolean;
  navDown: boolean;
  navLeft: boolean;
  navRight: boolean;
}

export type RumbleIntensity = 'light' | 'medium' | 'heavy';

const STICK_DEADZONE = 0.22;
const NAV_STICK_THRESHOLD = 0.55;
const VIRTUAL_BTN_COUNT = 20; // 0..15 hardware + 16..19 stick-as-dpad edge slots

function btnPressed(pad: GamepadLike, index: number): boolean {
  const btn = pad.buttons?.[index];
  if (!btn) return false;
  return Boolean(btn.pressed || (typeof btn.value === 'number' && btn.value > 0.5));
}

function applyDeadzone(val: number, deadzone = STICK_DEADZONE): number {
  if (!Number.isFinite(val)) return 0;
  const abs = Math.abs(val);
  if (abs <= deadzone) return 0;
  const scaled = (abs - deadzone) / (1 - deadzone);
  return Math.max(-1, Math.min(1, Math.sign(val) * scaled));
}

export function createEmptyGamepadSample(): GamepadSample {
  return {
    connected: false,
    moveX: 0,
    moveY: 0,
    focus: false,
    dashPressed: false,
    superPressed: false,
    formationPressed: false,
    pausePressed: false,
    coinPressed: false,
    confirmPressed: false,
    navUp: false,
    navDown: false,
    navLeft: false,
    navRight: false,
  };
}

/**
 * Pure, DOM-free Gamepad sampler supporting standard mapping:
 * - Left stick (`axes[0..1]`) + D-pad (`buttons[12..15]`)
 * - Focus hold: `L1`/`R1`/`L2` (`buttons[4,5,6]`)
 * - Dash: `A` (`0`) or `R2` (`7`)
 * - Super: `B` (`1`) or `X` (`2`)
 * - Formation: `Y` (`3`)
 * - Coin: `Select` (`8`)
 * - Pause / Start: `Start` (`9`)
 */
export function sampleGamepadLike(
  pad: GamepadLike | null,
  prevButtons: readonly boolean[],
): { sample: GamepadSample; nextButtons: boolean[] } {
  if (!pad) {
    return {
      sample: createEmptyGamepadSample(),
      nextButtons: new Array<boolean>(VIRTUAL_BTN_COUNT).fill(false),
    };
  }

  const rawX = pad.axes?.[0] ?? 0;
  const rawY = pad.axes?.[1] ?? 0;
  const stickX = applyDeadzone(rawX);
  const stickY = applyDeadzone(rawY);

  const dpadUp = btnPressed(pad, 12);
  const dpadDown = btnPressed(pad, 13);
  const dpadLeft = btnPressed(pad, 14);
  const dpadRight = btnPressed(pad, 15);

  let moveX = stickX;
  let moveY = stickY;
  if (dpadLeft || dpadRight) moveX = (dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0);
  if (dpadUp || dpadDown) moveY = (dpadDown ? 1 : 0) - (dpadUp ? 1 : 0);

  const nextButtons = new Array<boolean>(VIRTUAL_BTN_COUNT).fill(false);
  for (let i = 0; i < 16; i++) {
    nextButtons[i] = btnPressed(pad, i);
  }
  nextButtons[16] = rawY < -NAV_STICK_THRESHOLD;
  nextButtons[17] = rawY > NAV_STICK_THRESHOLD;
  nextButtons[18] = rawX < -NAV_STICK_THRESHOLD;
  nextButtons[19] = rawX > NAV_STICK_THRESHOLD;

  const rising = (i: number): boolean => Boolean(nextButtons[i] && !prevButtons[i]);

  const sample: GamepadSample = {
    connected: true,
    moveX,
    moveY,
    focus: nextButtons[4] || nextButtons[5] || nextButtons[6],
    dashPressed: rising(0) || rising(7),
    superPressed: rising(1) || rising(2),
    formationPressed: rising(3),
    coinPressed: rising(8),
    pausePressed: rising(9),
    confirmPressed: rising(0) || rising(9),
    navUp: rising(12) || rising(16),
    navDown: rising(13) || rising(17),
    navLeft: rising(14) || rising(18),
    navRight: rising(15) || rising(19),
  };

  return { sample, nextButtons };
}

function isPadConnected(pad: GamepadLike | null | undefined): pad is GamepadLike {
  if (!pad) return false;
  return (pad as { connected?: unknown }).connected !== false;
}

/**
 * Pure, DOM-free dual-gamepad sampler picking up to 2 distinct connected pads
 * in slot order `[0, 1]`.
 */
export function sampleDualGamepads(
  pads: readonly (GamepadLike | null)[],
  prevButtons: readonly [readonly boolean[], readonly boolean[]],
): { samples: [GamepadSample, GamepadSample]; nextButtons: [boolean[], boolean[]] } {
  const picked: [GamepadLike | null, GamepadLike | null] = [null, null];
  let slot = 0;

  for (const pad of pads) {
    if (!isPadConnected(pad)) continue;
    if (slot === 1 && picked[0] === pad) continue;
    picked[slot] = pad;
    slot++;
    if (slot >= 2) break;
  }

  const res0 = sampleGamepadLike(picked[0], prevButtons[0] ?? []);
  const res1 = sampleGamepadLike(picked[1], prevButtons[1] ?? []);

  return {
    samples: [res0.sample, res1.sample],
    nextButtons: [res0.nextButtons, res1.nextButtons],
  };
}

type RumbleCapableGamepad = Gamepad & {
  vibrationActuator?: {
    playEffect?: (
      type: string,
      params: {
        startDelay?: number;
        duration: number;
        weakMagnitude: number;
        strongMagnitude: number;
      },
    ) => Promise<unknown>;
  };
};

function triggerPadRumble(
  pad: RumbleCapableGamepad | null,
  intensity: RumbleIntensity,
  enabled: boolean,
): void {
  if (!enabled) return;
  try {
    const actuator = pad?.vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') return;

    const cfg =
      intensity === 'heavy'
        ? { duration: 240, weakMagnitude: 0.75, strongMagnitude: 0.9 }
        : intensity === 'medium'
          ? { duration: 140, weakMagnitude: 0.45, strongMagnitude: 0.55 }
          : { duration: 75, weakMagnitude: 0.28, strongMagnitude: 0.14 };

    void actuator.playEffect('dual-rumble', { startDelay: 0, ...cfg }).catch(() => {
      // Ignore browser haptic permission rejections
    });
  } catch {
    // Ignore unsupported Gamepad vibration APIs
  }
}

export class GamepadPoller {
  private prevButtons: boolean[] = new Array<boolean>(VIRTUAL_BTN_COUNT).fill(false);
  private connected = false;
  private activePadIndex: number | null = null;

  private findPad(): RumbleCapableGamepad | null {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
        return null;
      }
      const pads = navigator.getGamepads();
      if (!pads) return null;
      if (this.activePadIndex !== null && pads[this.activePadIndex]?.connected) {
        return pads[this.activePadIndex] as RumbleCapableGamepad;
      }
      for (const pad of pads) {
        if (pad && pad.connected) {
          this.activePadIndex = pad.index;
          return pad as RumbleCapableGamepad;
        }
      }
      this.activePadIndex = null;
      return null;
    } catch {
      return null;
    }
  }

  public poll(): GamepadSample {
    const pad = this.findPad();
    const { sample, nextButtons } = sampleGamepadLike(pad, this.prevButtons);
    this.prevButtons = nextButtons;
    this.connected = sample.connected;
    return sample;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public rumble(intensity: RumbleIntensity, enabled: boolean): void {
    if (!enabled) return;
    triggerPadRumble(this.findPad(), intensity, enabled);
  }
}

export class DualGamepadPoller {
  private activePadIndices: [number | null, number | null] = [null, null];
  private prevButtons: [boolean[], boolean[]] = [
    new Array<boolean>(VIRTUAL_BTN_COUNT).fill(false),
    new Array<boolean>(VIRTUAL_BTN_COUNT).fill(false),
  ];
  private connectedSlots: [boolean, boolean] = [false, false];

  private resolveSlotPads(): [RumbleCapableGamepad | null, RumbleCapableGamepad | null] {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
        this.activePadIndices = [null, null];
        return [null, null];
      }
      const pads = navigator.getGamepads();
      if (!pads) {
        this.activePadIndices = [null, null];
        return [null, null];
      }

      const slotPads: [RumbleCapableGamepad | null, RumbleCapableGamepad | null] = [null, null];
      const usedIndices = new Set<number>();

      // Preserve existing slot assignments stably while connected.
      for (let slot = 0; slot < 2; slot++) {
        const idx = this.activePadIndices[slot];
        if (idx !== null && !usedIndices.has(idx) && pads[idx]?.connected) {
          slotPads[slot] = pads[idx] as RumbleCapableGamepad;
          usedIndices.add(idx);
        } else {
          this.activePadIndices[slot] = null;
        }
      }

      // Fill any vacant slots with newly connected gamepads in array order.
      for (let slot = 0; slot < 2; slot++) {
        if (this.activePadIndices[slot] !== null) continue;
        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          if (pad && pad.connected && !usedIndices.has(i)) {
            this.activePadIndices[slot] = i;
            slotPads[slot] = pad as RumbleCapableGamepad;
            usedIndices.add(i);
            break;
          }
        }
      }

      return slotPads;
    } catch {
      this.activePadIndices = [null, null];
      return [null, null];
    }
  }

  public pollAll(): [GamepadSample, GamepadSample] {
    const [pad0, pad1] = this.resolveSlotPads();
    const res0 = sampleGamepadLike(pad0, this.prevButtons[0]);
    const res1 = sampleGamepadLike(pad1, this.prevButtons[1]);
    this.prevButtons = [res0.nextButtons, res1.nextButtons];
    this.connectedSlots = [res0.sample.connected, res1.sample.connected];
    return [res0.sample, res1.sample];
  }

  public isConnected(slot?: 0 | 1): boolean {
    if (slot === 0) return this.connectedSlots[0];
    if (slot === 1) return this.connectedSlots[1];
    return this.connectedSlots[0] || this.connectedSlots[1];
  }

  public rumbleSlot(slot: 0 | 1, intensity: RumbleIntensity, enabled: boolean): void {
    if (!enabled) return;
    const slotPads = this.resolveSlotPads();
    triggerPadRumble(slotPads[slot], intensity, enabled);
  }
}
