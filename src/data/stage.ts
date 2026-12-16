/**
 * Chapter 1's street: one long stage the scholar walks along, left to right.
 * The view (the part on screen, SCREEN_W wide) follows him and only moves
 * forward; at each wave's `at` (src/data/waves.ts) it stops and the fight
 * begins, and once the wave is cleared it is free again.
 */
export const STAGE = {
  /** The street's length, px: five screens. */
  length: 1600,
  /** While the view is free, it keeps the scholar this share of a screen from its left edge. */
  follow: 0.4,
  /** The scholar keeps this far inside the view's edges. */
  playerMargin: 16,
  /** Foes still standing are kept within this far past the view's edges. */
  foeMargin: 50,
  /** The far hills and castle scroll at this share of the street's speed, for depth. */
  farParallax: 0.35,
} as const;
