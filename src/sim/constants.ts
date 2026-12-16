/** Internal resolution; the canvas is scaled up by whole numbers. */
export const SCREEN_W = 320;
export const SCREEN_H = 180;

/** Simulation rate. Every frame count in the data files is a tick at this rate. */
export const TICK_HZ = 60;

/** Where the ground meets the scenery. The demo had it at 106, sized for 26 px figures. */
export const HORIZON_Y = 92;

/**
 * The walkable ground band: the y of a figure's feet. 72 px deep (the demo's
 * was 58), so 64 px figures can stand one behind another without hiding each other.
 */
export const GROUND_MIN_Y = 100;
export const GROUND_MAX_Y = 172;

/** Figures are 64 px tall. */
export const FIGURE_HEIGHT = 64;

/**
 * The demo's tuning was written for 26 px figures. Body-relative distances
 * (reach, knockback, jump heights) are those values times S, so they stay
 * comparable with the numbers in docs/handoff.md.
 */
export const S = 2.5;

export const GRAVITY = 0.25 * S;
export const GROUND_FRICTION = 0.8;
export const AIR_FRICTION = 0.98;

/** A blow still lands on a target this high in the air, px. */
export const MAX_HIT_HEIGHT = 60;
/** A blow lands this far behind the attacker's centre, px. */
export const HIT_BEHIND = 10;
/** A guard covers blows from up to this far behind the defender's centre, px. */
export const GUARD_BEHIND = 5;
