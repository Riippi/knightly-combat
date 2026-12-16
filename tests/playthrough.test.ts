import { describe, expect, it } from 'vitest';
import { addFighter, createWorld } from '../src/sim/world';
import type { Style } from '../tools/bot';
import { invariants, playthrough, type Report, summary, YARD } from '../tools/playthrough';

/**
 * Whole fights played by the bot, headless, over many seeds. They fail the
 * build when a change breaks a rule of the simulation, makes the yard
 * unwinnable for good play, or stops the peasants from being a threat.
 * `npm run bot` prints the fight-by-fight report.
 */

const SEEDS = 25;
const fights = (style: Style): Report[] => Array.from({ length: SEEDS }, (_, i) => playthrough(i + 1, style));
const results: Record<Style, Report[]> = {
  striker: fights('striker'),
  fiore: fights('fiore'),
  idle: fights('idle'),
};

for (const style of ['striker', 'fiore', 'idle'] as const) {
  console.log(`\n${summary(results[style])}`);
}

describe('the playthrough bot', () => {
  it('never breaks a rule of the simulation, in any style or seed', () => {
    const broken = Object.values(results)
      .flat()
      .flatMap((r) => r.violations.map((v) => `${r.style} seed ${r.seed}, ${v}`));
    expect(broken).toEqual([]);
  });

  it('clears the yard every time by cutting the peasants down', () => {
    expect(results.striker.filter((r) => !r.won).map((r) => r.seed)).toEqual([]);
  });

  it("clears the yard every time with Fiore's lesson: remedy the blow, strike the opening", () => {
    const fiore = results.fiore;
    expect(fiore.filter((r) => !r.won).map((r) => r.seed)).toEqual([]);
    const remedies = fiore.reduce((s, r) => s + r.remedies, 0) / fiore.length;
    expect(remedies).toBeGreaterThanOrEqual(YARD.peasants / 2);
    expect(fiore.every((r) => r.doubled > 0)).toBe(true);
  });

  it('loses when it stands still: the peasants are a real threat', () => {
    for (const r of results.idle) {
      expect(r.won).toBe(false);
      expect(r.hpLeft).toBe(0);
      expect(r.ticks).toBeLessThan(YARD.maxTicks);
    }
  });

  it('plays the same fight from the same seed', () => {
    expect(playthrough(5, 'fiore')).toEqual(playthrough(5, 'fiore'));
  });
});

describe('the invariant check', () => {
  it('reports broken rules, so a clean run means something', () => {
    const world = createWorld();
    addFighter(world, 'scholar', 160, 140);
    const peasant = addFighter(world, 'stick', 100, 140);
    peasant.hp = -1;
    peasant.x = Number.NaN;
    peasant.y = 20;
    const found = invariants(world, []).join('\n');
    expect(found).toMatch(/hp -1/);
    expect(found).toMatch(/x is NaN/);
    expect(found).toMatch(/off the ground band/);
  });
});
