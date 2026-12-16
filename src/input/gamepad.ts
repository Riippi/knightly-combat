import type { ActionLatch, Button } from './actionLatch';

/** What a gamepad can do: fight, plus the menu buttons. */
export type PadControl = Button | 'start' | 'mute';

/** The part of the browser's Gamepad the mapping reads, so it can be tested without one. */
export interface PadState {
  readonly buttons: readonly { readonly pressed: boolean }[];
  readonly axes: readonly number[];
}

/** Stick travel before it counts as a push. */
export const DEADZONE = 0.35;

/**
 * The demo's layout on a standard-mapping pad: A cut, X thrust, B or either
 * bumper guard, d-pad or left stick to move, Start to begin and pause, and
 * Back/Select to mute.
 */
const BUTTONS: Readonly<Record<number, PadControl>> = {
  0: 'cut',
  2: 'thrust',
  1: 'guard',
  4: 'guard',
  5: 'guard',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
  9: 'start',
  8: 'mute',
};

/** The controls a pad holds down right now. */
export function padControls(pad: PadState): Set<PadControl> {
  const out = new Set<PadControl>();
  pad.buttons.forEach((b, i) => {
    const c = BUTTONS[i];
    if (b.pressed && c) out.add(c);
  });
  const [ax = 0, ay = 0] = pad.axes;
  if (ax <= -DEADZONE) out.add('left');
  if (ax >= DEADZONE) out.add('right');
  if (ay <= -DEADZONE) out.add('up');
  if (ay >= DEADZONE) out.add('down');
  return out;
}

export interface PadHooks {
  /** Start pressed. */
  onStart?: () => void;
  /** Back/Select pressed. */
  onMute?: () => void;
  /** A cut pressed: on menu screens it also begins, as in the demo. */
  onCut?: () => void;
}

/**
 * Reads the first connected gamepad once a frame and feeds changes into the
 * latch, the same way the keyboard does. Browsers only report pads after a
 * button has been pressed on them.
 */
export class GamepadInput {
  private held = new Set<PadControl>();

  poll(latch: ActionLatch, hooks: PadHooks = {}): void {
    const pad = firstPad();
    const now = pad ? padControls(pad) : new Set<PadControl>();
    for (const c of now) {
      if (this.held.has(c)) continue;
      if (c === 'start') hooks.onStart?.();
      else if (c === 'mute') hooks.onMute?.();
      else {
        latch.press(c, 'pad');
        if (c === 'cut') hooks.onCut?.();
      }
    }
    for (const c of this.held) {
      if (!now.has(c) && c !== 'start' && c !== 'mute') latch.release(c, 'pad');
    }
    this.held = now;
  }
}

function firstPad(): Gamepad | null {
  try {
    for (const p of navigator.getGamepads?.() ?? []) if (p?.connected) return p;
  } catch {
    // gamepads blocked (permissions policy): play on the keyboard
  }
  return null;
}
