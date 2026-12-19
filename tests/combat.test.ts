import { describe, expect, it } from 'vitest';
import { HITSTOP, PLAYER, TARGET } from '../src/data/fighters';
import { MOVES } from '../src/data/moves';
import { collapsePose } from '../src/render/collapse';
import { receiveBlow, startAttack } from '../src/sim/combat';
import { addFighter, createWorld, getPlayer } from '../src/sim/world';
import { ofType, run, tick } from './helpers';

/** The scholar alone with a pell `distance` px in front of him. */
function yard(distance: number) {
  const world = createWorld();
  const player = addFighter(world, 'scholar', 100, 140, 1);
  const pell = addFighter(world, 'pell', 100 + distance, 140, -1);
  return { world, player, pell };
}

/** The scholar facing a stick peasant 40 px to his left, both in the same lane. */
function lesson() {
  const world = createWorld();
  const player = addFighter(world, 'scholar', 140, 140, -1);
  const villano = addFighter(world, 'stick', 100, 140, 1);
  return { world, player, villano };
}

describe("the player's strikes", () => {
  it('lands a fendente only once its wind-up is over', () => {
    const { world } = yard(60);
    tick(world, { cut: true }); // the fendente starts
    // the blade is active from its 10th tick
    expect(ofType(run(world, MOVES.fendente.windup), 'hit')).toHaveLength(0);
    expect(ofType(tick(world), 'hit')).toHaveLength(1);
  });

  it('chains fendente, sottano and mezzano on repeated cuts', () => {
    const { world } = yard(300);
    const strikes: string[] = [];
    for (let i = 0; i < 120; i++) {
      for (const e of ofType(tick(world, { cut: i % 8 === 0 }), 'strike')) strikes.push(e.move);
    }
    expect(strikes.slice(0, 3)).toEqual(['fendente', 'sottano', 'mezzano']);
  });

  it('forgets a cut pressed more than ten ticks before the chain point', () => {
    const { world } = yard(300);
    tick(world, { cut: true });
    tick(world, { cut: true }); // too early: the fendente's chain point is 13 ticks away
    const strikes = ofType(run(world, 30), 'strike');
    expect(strikes).toHaveLength(0);
  });

  it('chains on a cut pressed during recovery, and returns to guard when none comes', () => {
    const chained = yard(300);
    tick(chained.world, { cut: true });
    run(chained.world, MOVES.fendente.windup + MOVES.fendente.active + 4); // into recovery
    const [strike] = ofType(tick(chained.world, { cut: true }), 'strike');
    expect(strike?.move).toBe('sottano');

    const alone = yard(300);
    tick(alone.world, { cut: true });
    run(alone.world, MOVES.fendente.windup + MOVES.fendente.active + MOVES.fendente.recovery);
    expect(getPlayer(alone.world).state).toBe('idle');
  });

  it('reaches a pell with the punta that a fendente cannot', () => {
    const far = 90;
    const cut = yard(far);
    tick(cut.world, { cut: true });
    expect(ofType(run(cut.world, 40), 'hit')).toHaveLength(0);

    const thrust = yard(far);
    tick(thrust.world, { thrust: true });
    expect(ofType(run(thrust.world, 40), 'hit')).toHaveLength(1);
  });

  it('freezes the whole simulation during hitstop', () => {
    const { world, player } = yard(60);
    tick(world, { cut: true });
    run(world, MOVES.fendente.windup + 1);
    expect(world.hitstop).toBe(HITSTOP.light);
    const t = player.t;
    run(world, HITSTOP.light);
    expect(player.t).toBe(t);
    tick(world);
    expect(player.t).toBe(t + 1);
  });
});

describe('how many a strike lands on', () => {
  /** The scholar with two pells in line before him, the far one added first. */
  function line() {
    const world = createWorld();
    const player = addFighter(world, 'scholar', 100, 140, 1);
    const far = addFighter(world, 'pell', 165, 140, -1);
    const near = addFighter(world, 'pell', 140, 140, -1);
    return { world, player, near, far };
  }
  const targets = (events: ReturnType<typeof run>) => ofType(events, 'hit').map((e) => e.target);
  const whole = (id: 'fendente' | 'sottano' | 'mezzano' | 'punta') => {
    const m = MOVES[id];
    return m.windup + m.active + m.recovery + 20; // and the hitstop
  };

  it('drives a punta into the nearest foe only, through all its active ticks', () => {
    const { world, player, near } = line();
    startAttack(world, player, 'punta');
    expect(targets(run(world, whole('punta')))).toEqual([near.id]);
  });

  it('reaches the far foe with a punta once the near one is down', () => {
    const { world, player, near, far } = line();
    near.state = 'down';
    startAttack(world, player, 'punta');
    expect(targets(run(world, whole('punta')))).toEqual([far.id]);
  });

  it.each(['fendente', 'sottano', 'mezzano'] as const)(
    'sweeps a %s through everyone in reach, nearest first',
    (id) => {
      const { world, player, near, far } = line();
      startAttack(world, player, id);
      expect(targets(run(world, whole(id)))).toEqual([near.id, far.id]);
    },
  );
});

describe('guard and remedy', () => {
  const landsOn = MOVES.colpoDiVillano.windup + 1; // the tick the peasant's blow first lands

  it('blocks a blow from the front while the guard is held', () => {
    const { world, player, villano } = lesson();
    tick(world, { guardHeld: true });
    startAttack(world, villano, 'colpoDiVillano');
    const events = run(world, 40, { guardHeld: true });
    expect(ofType(events, 'block')).toHaveLength(1);
    expect(ofType(events, 'remedy')).toHaveLength(0);
    expect(player.hp).toBe(12);
  });

  it('remedies a blow when the guard is tapped just before it lands', () => {
    const { world, player, villano } = lesson();
    startAttack(world, villano, 'colpoDiVillano');
    run(world, landsOn - 6);
    const events = [
      ...tick(world, { guardPressed: true, guardHeld: true }),
      ...run(world, 20, { guardHeld: true }),
    ];
    expect(ofType(events, 'remedy')).toHaveLength(1);
    expect(villano.state).toBe('stun');
    expect(villano.stateTicks).toBe(MOVES.colpoDiVillano.remedyStun);
    expect(player.openingTicks).toBeGreaterThan(0);
    expect(player.hp).toBe(12);
  });

  it('only blocks when the guard was tapped too early', () => {
    const { world, villano } = lesson();
    startAttack(world, villano, 'colpoDiVillano');
    run(world, landsOn - PLAYER.remedyWindow - 6);
    const events = [
      ...tick(world, { guardPressed: true, guardHeld: true }),
      ...run(world, 30, { guardHeld: true }),
    ];
    expect(ofType(events, 'remedy')).toHaveLength(0);
    expect(ofType(events, 'block')).toHaveLength(1);
  });

  it('doubles the strike that follows a remedy', () => {
    const { world, villano } = lesson();
    startAttack(world, villano, 'colpoDiVillano');
    run(world, landsOn - 6);
    tick(world, { guardPressed: true, guardHeld: true });
    run(world, 20, { guardHeld: true });
    tick(world); // release the guard
    const events = [...tick(world, { cut: true }), ...run(world, 30)];
    const [strike] = ofType(events, 'strike');
    const [hit] = ofType(events, 'hit');
    expect(strike?.doubled).toBe(true);
    expect(hit?.damage).toBe(MOVES.fendente.damage * PLAYER.openingDamage);
    expect(villano.state).toBe('down');
  });

  it('turns in guard without taking a step', () => {
    const { world, player } = lesson();
    tick(world, { guardHeld: true });
    run(world, 10, { guardHeld: true, moveX: 1, moveY: 1 });
    expect(player).toMatchObject({ state: 'guard', face: 1, x: 140, y: 140 });
  });

  it('turns on the very tick the guard is taken', () => {
    const { world, player } = lesson();
    tick(world, { guardPressed: true, guardHeld: true, moveX: 1 });
    expect(player).toMatchObject({ state: 'guard', face: 1, x: 140 });
  });

  it('blocks on the new side when he turns on the tick the blow lands, but does not remedy', () => {
    const { world, player, villano } = lesson();
    player.face = 1; // his back to the peasant
    startAttack(world, villano, 'colpoDiVillano');
    const events = [
      ...tick(world, { guardPressed: true, guardHeld: true }),
      ...run(world, landsOn - 2, { guardHeld: true }),
    ];
    expect([...ofType(events, 'hit'), ...ofType(events, 'block')]).toHaveLength(0);
    const landing = tick(world, { guardHeld: true, moveX: -1 });
    expect(ofType(landing, 'block')).toHaveLength(1);
    expect(ofType(landing, 'remedy')).toHaveLength(0);
    expect(player.hp).toBe(12);
  });

  it('is struck when the turn comes a tick too late', () => {
    const { world, player, villano } = lesson();
    player.face = 1;
    startAttack(world, villano, 'colpoDiVillano');
    const events = run(world, landsOn, { guardHeld: true });
    expect(ofType(events, 'hit')).toHaveLength(1);
    expect(player.hp).toBeLessThan(12);
  });

  it('still remedies after a turn while the window from the tap is open', () => {
    const { world, player, villano } = lesson();
    player.face = 1;
    startAttack(world, villano, 'colpoDiVillano');
    run(world, landsOn - 3);
    const events = [
      ...tick(world, { guardPressed: true, guardHeld: true }),
      ...run(world, 5, { guardHeld: true, moveX: -1 }),
    ];
    expect(ofType(events, 'remedy')).toHaveLength(1);
  });

  it('leaves his back open to the side he turned from', () => {
    const { world, player, villano } = lesson();
    tick(world, { guardHeld: true });
    startAttack(world, villano, 'colpoDiVillano');
    const events = run(world, landsOn, { guardHeld: true, moveX: 1 });
    expect(ofType(events, 'block')).toHaveLength(0);
    expect(ofType(events, 'hit')).toHaveLength(1);
    expect(player.hp).toBeLessThan(12);
  });

  it('does not guard against a blow from behind', () => {
    const { world, player, villano } = lesson();
    player.face = 1; // turned away from the peasant
    tick(world, { guardHeld: true });
    startAttack(world, villano, 'colpoDiVillano');
    const events = run(world, 40, { guardHeld: true });
    expect(ofType(events, 'block')).toHaveLength(0);
    expect(player.hp).toBe(12 - MOVES.colpoDiVillano.damage);
  });
});

describe('peasants', () => {
  it('fall when their health runs out', () => {
    const { world, player, villano } = lesson();
    villano.cooldown = 999; // keep him from swinging during the test
    for (let i = 0; i < 200 && villano.state !== 'down'; i++) tick(world, { cut: i % 8 === 0, moveX: -1 });
    expect(villano.state).toBe('down');
    expect(player.hp).toBe(12);
  });

  it('collapse where they stand instead of flying back', () => {
    const { world, villano } = lesson();
    villano.cooldown = 999;
    let x = 0;
    for (let i = 0; i < 200 && villano.state !== 'down'; i++) {
      tick(world, { cut: i % 8 === 0, moveX: -1 });
      x = villano.x;
    }
    let highest = villano.z;
    for (let i = 0; i < 60; i++) {
      tick(world);
      highest = Math.max(highest, villano.z);
    }
    expect(highest).toBe(0);
    expect(Math.abs(villano.x - x)).toBeLessThan(15);
    expect(villano.vx).toBe(0);
  });

  it('land slumped when felled in the air, and lie down from there', () => {
    const { world, villano } = lesson();
    villano.hp = 0.5;
    villano.z = 30;
    villano.vz = 1;
    receiveBlow(world, getPlayer(world), villano, MOVES.fendente, false);
    expect(villano.state).toBe('down');
    for (let i = 0; i < 120 && villano.z > 0; i++) tick(world);
    expect(villano.z).toBe(0);
    expect(villano.t).toBeGreaterThanOrEqual(TARGET.collapse.slump);
  });
});

describe('the collapse pose', () => {
  it('goes from standing to lying, the head always lower than a moment before', () => {
    let last = collapsePose(0).head[1];
    expect(last).toBeLessThan(-50);
    for (let t = 5; t <= TARGET.collapse.lie; t++) {
      const y = collapsePose(t).head[1];
      expect(y).toBeGreaterThanOrEqual(last - 0.001);
      last = y;
    }
    expect(collapsePose(TARGET.collapse.lie + 100).head[1]).toBeGreaterThan(-10);
  });
});
