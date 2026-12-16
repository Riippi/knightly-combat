import { describe, expect, it } from 'vitest';
import { FIGHTERS, HITSTOP, PEASANT_AI } from '../src/data/fighters';
import { MOVES } from '../src/data/moves';
import { canSwing, standX } from '../src/sim/ai';
import { SCREEN_W } from '../src/sim/constants';
import type { Fighter, World } from '../src/sim/types';
import { addFighter, createWorld } from '../src/sim/world';
import { ofType, run, tick } from './helpers';

const villano = MOVES.colpoDiVillano;

/** The scholar in the middle of the yard and peasants at the given x positions, all on his lane. */
function crowd(xs: number[], seed = 1) {
  const world = createWorld(seed);
  const player = addFighter(world, 'scholar', 160, 140, 1);
  const peasants = xs.map((x) => addFighter(world, 'stick', x, 140, x < 160 ? 1 : -1));
  return { world, player, peasants };
}

/** A peasant ready to swing, `dx` px from the player along the stage and `dy` across it. */
function standing(dx: number, dy = 0) {
  const { world, player, peasants } = crowd([160 - dx]);
  const f = peasants[0] as Fighter;
  f.y = player.y + dy;
  f.cooldown = 0;
  f.engaged = true;
  return { world, player, f };
}

const strikesBy = (world: World, f: Fighter, ticks: number, guard = false) =>
  ofType(run(world, ticks, { guardHeld: guard }), 'strike').filter((e) => e.fighter === f.id);

describe('a peasant', () => {
  it('walks in from beyond the frame and stops at his striking distance', () => {
    const { world, player, peasants } = crowd([-30]);
    const f = peasants[0] as Fighter;
    f.cooldown = 9999; // only watch him walk
    tick(world);
    expect(f.state).toBe('walk');
    run(world, 400);
    const want = villano.reach * PEASANT_AI.engagedReach;
    expect(Math.abs(player.x - f.x - want)).toBeLessThanOrEqual(3);
    expect(f.state).toBe('idle');
    expect(f.face).toBe(1);
  });

  it('walks at his own speed, slower across the ground than along it', () => {
    const { world, peasants } = crowd([-30]);
    const f = peasants[0] as Fighter;
    f.laneOffset = 0;
    f.cooldown = 9999;
    const x0 = f.x;
    tick(world);
    expect(f.x - x0).toBeCloseTo(FIGHTERS.stick.speed, 5);
  });

  it('swings at the edges of his reach and minimum distance, and not beyond them', () => {
    expect(canSwing(standing(villano.reach).f, standing(villano.reach).player, 0)).toBe(true);
    const far = standing(villano.reach + 0.01);
    expect(canSwing(far.f, far.player, 0)).toBe(false);
    const near = standing(PEASANT_AI.minDistance);
    expect(canSwing(near.f, near.player, 0)).toBe(true);
    const tooNear = standing(PEASANT_AI.minDistance - 0.01);
    expect(canSwing(tooNear.f, tooNear.player, 0)).toBe(false);
  });

  it('swings only when the player is in his lane', () => {
    const inLane = standing(40, villano.depth - 1);
    expect(canSwing(inLane.f, inLane.player, 0)).toBe(true);
    const outOfLane = standing(40, villano.depth - 0.99);
    expect(canSwing(outOfLane.f, outOfLane.player, 0)).toBe(false);
  });

  it('does not swing while his cooldown runs, or from beyond the frame', () => {
    const cooling = standing(40);
    cooling.f.cooldown = 1;
    expect(canSwing(cooling.f, cooling.player, 0)).toBe(false);
    const offScreen = standing(40);
    offScreen.player.x = SCREEN_W + 20;
    offScreen.f.x = SCREEN_W + 60;
    offScreen.f.face = -1;
    expect(canSwing(offScreen.f, offScreen.player, 0)).toBe(false);
  });

  it('waits out his cooldown between swings', () => {
    const { world, f } = standing(40);
    const strikes: number[] = [];
    for (let i = 0; i < 600; i++) {
      if (ofType(tick(world, { guardHeld: true }), 'strike').some((e) => e.fighter === f.id)) strikes.push(i);
    }
    expect(strikes.length).toBeGreaterThanOrEqual(3);
    const moveTicks = villano.windup + villano.active + villano.recovery;
    for (let i = 1; i < strikes.length; i++) {
      const gap = (strikes[i] as number) - (strikes[i - 1] as number);
      expect(gap).toBeGreaterThanOrEqual(moveTicks + PEASANT_AI.cooldown[0]);
      // a blocked blow freezes the world for its hitstop, which the cooldown does not count
      expect(gap).toBeLessThanOrEqual(
        moveTicks + PEASANT_AI.cooldown[0] + PEASANT_AI.cooldown[1] + HITSTOP.block + 1,
      );
    }
  });

  it('stands still once the player is down', () => {
    const { world, player, f } = standing(40);
    player.hp = 0;
    player.state = 'down';
    const x = f.x;
    expect(strikesBy(world, f, 200)).toHaveLength(0);
    expect(f.x).toBe(x);
  });
});

describe('the crowd rule', () => {
  it(`lets only the nearest ${PEASANT_AI.attackers} close in`, () => {
    const { world, peasants } = crowd([20, 300, 110, 240]);
    tick(world);
    expect(peasants.map((f) => f.engaged)).toEqual([false, false, true, true]);
  });

  it('keeps the waiting peasants at a distance, and they never swing', () => {
    const { world, player, peasants } = crowd([20, 300, 110, 240]);
    tick(world);
    const engaged = new Set(peasants.filter((f) => f.engaged).map((f) => f.id));
    const swung = new Set<number>();
    for (let i = 0; i < 900; i++) {
      // pin the player where he stands: blocked blows would push him about and reshuffle the crowd
      player.x = 160;
      player.y = 140;
      for (const e of ofType(tick(world, { guardHeld: true }), 'strike')) swung.add(e.fighter);
    }
    expect(swung).toEqual(engaged);
    for (const f of peasants.filter((p) => !engaged.has(p.id))) {
      expect(f.engaged).toBe(false);
      expect(Math.abs(f.x - player.x)).toBeGreaterThanOrEqual(PEASANT_AI.holdDistance - 3);
    }
  });

  it('sends the next peasant in when an engaged one falls', () => {
    const { world, peasants } = crowd([110, 240, 20]);
    tick(world);
    const [near, , far] = peasants as [Fighter, Fighter, Fighter];
    expect(far.engaged).toBe(false);
    near.hp = 0;
    near.state = 'down';
    tick(world);
    expect(far.engaged).toBe(true);
  });

  it('lets a peasant mid-swing keep his place when another comes nearer', () => {
    const { world, player, peasants } = crowd([110, 240, 20]);
    const [near, other, far] = peasants as [Fighter, Fighter, Fighter];
    for (let i = 0; i < 600 && near.state !== 'attack'; i++) {
      player.x = 160;
      tick(world, { guardHeld: true });
    }
    expect(near.state).toBe('attack');
    far.x = 150;
    far.y = player.y;
    tick(world, { guardHeld: true });
    expect(near.engaged).toBe(true);
    expect(far.engaged).toBe(true);
    expect(other.engaged).toBe(false);
  });

  it('keeps the whole crowd on screen when the player stands near an edge', () => {
    const { world, player, peasants } = crowd([300, 280, 260, 240]);
    for (let i = 0; i < 900; i++) {
      player.x = 40;
      player.y = 140;
      tick(world, { guardHeld: true });
    }
    for (const f of peasants) {
      expect(f.x).toBeGreaterThanOrEqual(PEASANT_AI.standMargin - 6);
      expect(f.x).toBeLessThanOrEqual(SCREEN_W - PEASANT_AI.standMargin + 6);
      expect(f.x).toBeGreaterThan(player.x);
    }
  });

  it('keeps peasants from standing inside each other', () => {
    const { world, peasants } = crowd([100, 100]);
    for (const f of peasants) f.cooldown = 9999;
    const [a, b] = peasants as [Fighter, Fighter];
    a.laneOffset = 0;
    b.laneOffset = 0;
    run(world, 120);
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(5);
  });
});

describe('chance in the simulation', () => {
  it('plays out the same fight from the same seed, and a different one from another', () => {
    const fight = (seed: number) => {
      const { world, peasants } = crowd([20, 300, 110, 240], seed);
      const log: string[] = [];
      for (let i = 0; i < 600; i++) {
        for (const e of ofType(tick(world, { guardHeld: true }), 'strike')) log.push(`${i}:${e.fighter}`);
      }
      return [log.join(','), peasants.map((f) => f.x.toFixed(3)).join(',')].join('|');
    };
    expect(fight(7)).toBe(fight(7));
    expect(fight(7)).not.toBe(fight(8));
  });
});

describe('where a foe stands', () => {
  const m = 20;

  it('keeps his side while the spot fits on screen, up to the exact margin', () => {
    expect(standX(120, -1, 100, m, 0)).toBe(20);
    expect(standX(200, 1, 100, m, 0)).toBe(300);
  });

  it('takes the other side once the spot would fall past the margin', () => {
    expect(standX(119.5, -1, 100, m, 0)).toBeCloseTo(219.5);
    expect(standX(200.5, 1, 100, m, 0)).toBeCloseTo(100.5);
  });

  it('stays on the roomier side, at the margin, when neither side fits', () => {
    expect(standX(160, -1, 150, m, 0)).toBe(20);
    expect(standX(170, 1, 150, m, 0)).toBe(20);
  });
});
