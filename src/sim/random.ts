import type { World } from './types';

/**
 * The simulation's only source of chance: a seeded mulberry32 kept in the
 * world, so a seed and a list of inputs always replay the same fight (tests,
 * the playthrough bot). Never use Math.random inside src/sim/.
 */
export function random(world: World): number {
  world.rng = (world.rng + 0x6d2b79f5) >>> 0;
  let t = world.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A [base, spread] pair from the data: base plus a random share of spread. */
export const spread = (world: World, [base, extra]: readonly [number, number]): number =>
  base + random(world) * extra;
