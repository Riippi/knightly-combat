import type { Scene } from 'phaser';
import type { ActionLatch, Button } from './actionLatch';

/** Keyboard layout from the demo: arrows or WASD, J/Z cut, K/X thrust, L/C guard. */
const KEYS: Readonly<Record<string, Button>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  KeyJ: 'cut',
  KeyZ: 'cut',
  KeyK: 'thrust',
  KeyX: 'thrust',
  KeyL: 'guard',
  KeyC: 'guard',
};

export interface KeyboardHooks {
  onPause?: () => void;
  /** Enter or Space: begin, or play again. */
  onStart?: () => void;
  /** M: sound on or off. */
  onMute?: () => void;
  /** Any key: browsers allow sound only after one. */
  onAnyKey?: () => void;
}

/** Feeds browser key events into the latch. Uses `code`, so the layout works on any keyboard language. */
export function bindKeyboard(scene: Scene, latch: ActionLatch, hooks: KeyboardHooks = {}): void {
  const down = (e: KeyboardEvent) => {
    hooks.onAnyKey?.();
    const b = KEYS[e.code];
    if (b) {
      e.preventDefault();
      if (!e.repeat) latch.press(b);
    } else if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
      hooks.onPause?.();
    } else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && !e.repeat) {
      e.preventDefault();
      hooks.onStart?.();
    } else if (e.code === 'KeyM' && !e.repeat) {
      hooks.onMute?.();
    }
  };
  const up = (e: KeyboardEvent) => {
    const b = KEYS[e.code];
    if (b) latch.release(b);
  };
  const blur = () => latch.releaseAll('keys');
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  scene.events.once('shutdown', () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
  });
}
