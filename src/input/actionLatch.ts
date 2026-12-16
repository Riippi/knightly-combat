import type { Actions } from '../sim/types';

export type Button = 'left' | 'right' | 'up' | 'down' | 'cut' | 'thrust' | 'guard';

/**
 * Collects input between simulation ticks. Presses are latched until a tick
 * reads them, so a tap is never lost when a frame runs no tick, and never
 * read twice when a frame runs two. No Phaser here: keyboard and gamepad
 * adapters call press and release.
 */
export class ActionLatch {
  private readonly held = new Set<Button>();
  private readonly pressed = new Set<Button>();

  press(b: Button): void {
    if (!this.held.has(b)) this.pressed.add(b);
    this.held.add(b);
  }

  release(b: Button): void {
    this.held.delete(b);
  }

  releaseAll(): void {
    this.held.clear();
  }

  /** The actions for one tick; clears the presses it reports. */
  sample(): Actions {
    const h = (b: Button) => this.held.has(b);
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
