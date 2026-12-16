import type { Actions } from '../sim/types';

export type Button = 'left' | 'right' | 'up' | 'down' | 'cut' | 'thrust' | 'guard';

/** Which device holds a button, so letting go on one never releases the other. */
export type Source = 'keys' | 'pad';

/**
 * Collects input between simulation ticks. Presses are latched until a tick
 * reads them, so a tap is never lost when a frame runs no tick, and never
 * read twice when a frame runs two. A button is held while any source holds
 * it. No Phaser here: keyboard and gamepad adapters call press and release.
 */
export class ActionLatch {
  private readonly held = new Map<Button, Set<Source>>();
  private readonly pressed = new Set<Button>();

  press(b: Button, source: Source = 'keys'): void {
    const by = this.held.get(b) ?? new Set<Source>();
    if (by.size === 0) this.pressed.add(b);
    by.add(source);
    this.held.set(b, by);
  }

  release(b: Button, source: Source = 'keys'): void {
    this.held.get(b)?.delete(source);
  }

  /** Lets go of everything one source holds, or of everything when no source is given. */
  releaseAll(source?: Source): void {
    if (!source) this.held.clear();
    else for (const by of this.held.values()) by.delete(source);
  }

  /** The actions for one tick; clears the presses it reports. */
  sample(): Actions {
    const h = (b: Button) => (this.held.get(b)?.size ?? 0) > 0;
    const actions: Actions = {
      moveX: ((h('right') ? 1 : 0) - (h('left') ? 1 : 0)) as Actions['moveX'],
      moveY: ((h('down') ? 1 : 0) - (h('up') ? 1 : 0)) as Actions['moveY'],
      cut: this.pressed.has('cut'),
      thrust: this.pressed.has('thrust'),
      guardPressed: this.pressed.has('guard'),
      guardHeld: h('guard'),
    };
    this.pressed.clear();
    return actions;
  }
}
