import { describe, expect, it } from 'vitest';
import { WAVES } from '../src/data/waves';
import { addFighter, createWorld } from '../src/sim/world';
import type { Style } from '../tools/bot';
import { invariants, MAX_TICKS, playthrough, type Report, summary } from '../tools/playthrough';

/**
 * The whole game played by the bot, headless, over many seeds: three
 * chapters of peasants and Conte Gabella. They fail the build when a change
 * breaks a rule of the simulation, makes the village unwinnable for good
 * play, or stops the peasants from being a threat. `npm run bot` prints the
 * game-by-game report.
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

  it('wins every game by cutting the village down', () => {
    expect(results.striker.filter((r) => !r.won).map((r) => r.seed)).toEqual([]);
  });

  it("wins every game with Fiore's lesson: remedy the blow, strike the opening", () => {
    const fiore = results.fiore;
    expect(fiore.filter((r) => !r.won).map((r) => r.seed)).toEqual([]);
    const remedies = fiore.reduce((s, r) => s + r.remedies, 0) / fiore.length;
    expect(remedies).toBeGreaterThanOrEqual(8);
    expect(fiore.every((r) => r.doubled > 0)).toBe(true);
  });

  it('fells every peasant of every wave on the way', () => {
    const peasants = WAVES.flatMap((w) => w.spawn).length;
    for (const r of [...results.striker, ...results.fiore]) expect(r.felled).toBe(peasants);
  });

  it('loses in the first wave when it stands still: the peasants are a real threat', () => {
    for (const r of results.idle) {
      expect(r.won).toBe(false);
      expect(r.wave).toBe(1);
      expect(r.hpLeft).toBe(0);
      expect(r.ticks).toBeLessThan(MAX_TICKS);
    }
  });

  it('plays the same game from the same seed', () => {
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
