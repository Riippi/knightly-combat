import { describe, expect, it } from 'vitest';
import { FIGHTERS, MASTER_AI, PLAYER, ROCK, THROWER_AI } from '../src/data/fighters';
import { MOVES } from '../src/data/moves';
import { STAGE } from '../src/data/stage';
import { WAVE_TIMING, WAVES } from '../src/data/waves';
import { assignAttackers } from '../src/sim/ai';
import { receiveBlow, startAttack } from '../src/sim/combat';
import { GROUND_MAX_Y, GROUND_MIN_Y, SCREEN_W } from '../src/sim/constants';
import type { Fighter, World } from '../src/sim/types';
import { startWaves } from '../src/sim/waves';
import { addFighter, createWorld, getPlayer } from '../src/sim/world';
import { ofType, run, tick } from './helpers';

/** The scholar alone in the village, the waves started. */
function village(from = 0) {
  const world = createWorld(3);
  const player = addFighter(world, 'scholar', 160, 140, 1);
  startWaves(world, from);
  return { world, player };
}

const foes = (world: World) => world.fighters.filter((f) => f.team === 'foe');
/** Lets the first wave walk in, then fells it. */
function clearFirstWave(world: World): void {
  run(world, WAVE_TIMING.firstSpawn + WAVE_TIMING.spawnGap * 2 + 1);
  for (const f of foes(world)) fell(f);
}

const fell = (f: Fighter) => {
  f.hp = 0;
  f.state = 'down';
  f.t = 0;
};

describe('the waves', () => {
  it('walk the first fighter in exactly firstSpawn ticks after the banner', () => {
    const { world } = village();
    run(world, WAVE_TIMING.firstSpawn - 1);
    expect(foes(world)).toHaveLength(0);
    expect(ofType(tick(world), 'spawn')).toHaveLength(1);
  });

  it('bring the rest one by one, spawnGap apart, from alternating edges', () => {
    const { world } = village();
    run(world, WAVE_TIMING.firstSpawn);
    const [first] = foes(world) as [Fighter];
    expect(first.x).toBeLessThan(0);
    run(world, WAVE_TIMING.spawnGap - 1);
    expect(foes(world)).toHaveLength(1);
    tick(world);
    const second = foes(world)[1] as Fighter;
    expect(second.x).toBeGreaterThan(SCREEN_W);
    for (const f of [first, second]) {
      expect(f.y).toBeGreaterThanOrEqual(GROUND_MIN_Y);
      expect(f.y).toBeLessThanOrEqual(GROUND_MAX_Y);
    }
  });

  it('spawn each wave in its listed order', () => {
    const { world } = village(2);
    // hitstop from blows landing on the scholar holds the wave's clock, so allow some slack
    run(world, WAVE_TIMING.firstSpawn + WAVE_TIMING.spawnGap * 5 + 40);
    expect(foes(world).map((f) => f.kind)).toEqual(WAVES[2]?.spawn);
  });

  it('free the view exactly clearPause ticks after the last foe falls, and start no wave', () => {
    const { world } = village();
    clearFirstWave(world);
    expect(ofType(run(world, WAVE_TIMING.clearPause - 1), 'onward')).toHaveLength(0);
    const events = tick(world);
    expect(ofType(events, 'onward')).toHaveLength(1);
    expect(ofType(events, 'wave')).toHaveLength(0);
    expect(world.waves?.phase).toBe('onward');
  });

  it('follow the scholar forward only, keeping him at its follow share', () => {
    const { world, player } = village();
    clearFirstWave(world);
    run(world, WAVE_TIMING.clearPause);
    player.x = 200;
    tick(world);
    expect(world.viewX).toBeCloseTo(200 - SCREEN_W * STAGE.follow);
    const reached = world.viewX;
    player.x = reached + 40;
    tick(world);
    expect(world.viewX).toBe(reached);
  });

  it('lock exactly where the next fight is, and begin it there', () => {
    const { world, player } = village();
    clearFirstWave(world);
    run(world, WAVE_TIMING.clearPause);
    const next = WAVES[1] as (typeof WAVES)[number];
    let began = false;
    for (let i = 0; i < 200 && !began; i++) {
      player.x = world.viewX + SCREEN_W - 20;
      began = ofType(tick(world), 'wave').length > 0;
      expect(world.viewX).toBeLessThanOrEqual(next.at);
    }
    expect(began).toBe(true);
    expect(world.viewX).toBe(next.at);
    expect(world.waves).toMatchObject({ index: 1, phase: 'fight' });
    run(world, 30);
    expect(world.viewX).toBe(next.at);
  });

  it('bring the next fight in from the edges of the view, not of the street', () => {
    const { world, player } = village(1);
    expect(world.viewX).toBe(WAVES[1]?.at);
    expect(player.x).toBe(160 + world.viewX);
    run(world, WAVE_TIMING.firstSpawn);
    const [first] = foes(world) as [Fighter];
    expect(first.x).toBeLessThan(world.viewX);
    run(world, WAVE_TIMING.spawnGap);
    const second = foes(world)[1] as Fighter;
    expect(second.x).toBeGreaterThan(world.viewX + SCREEN_W);
  });

  it('keep the scholar inside the view, at its exact margin', () => {
    const { world, player } = village(1);
    player.x = world.viewX - 50;
    tick(world);
    expect(player.x).toBe(world.viewX + STAGE.playerMargin);
    player.x = world.viewX + SCREEN_W + 50;
    tick(world);
    expect(player.x).toBe(world.viewX + SCREEN_W - STAGE.playerMargin);
  });

  it('carry the felled off once they have lain carryOff ticks', () => {
    const { world } = village();
    run(world, WAVE_TIMING.firstSpawn + 1);
    const [f] = foes(world) as [Fighter];
    fell(f);
    run(world, WAVE_TIMING.carryOff - 1);
    expect(world.fighters).toContain(f);
    tick(world);
    expect(world.fighters).not.toContain(f);
  });

  it('end in victory after the master falls, and never while the player is down', () => {
    const won = village(WAVES.length - 1);
    run(won.world, WAVE_TIMING.firstSpawn);
    const [master] = foes(won.world) as [Fighter];
    expect(master.kind).toBe('gabella');
    expect(master.x).toBeGreaterThan(won.world.viewX + SCREEN_W);
    expect(master.y).toBe((GROUND_MIN_Y + GROUND_MAX_Y) / 2);
    fell(master);
    expect(ofType(run(won.world, WAVE_TIMING.clearPause), 'victory')).toHaveLength(1);
    expect(won.world.waves?.won).toBe(true);

    const lost = village();
    fell(lost.player);
    expect(ofType(run(lost.world, 600), 'spawn')).toHaveLength(0);
  });
});

describe('the rock thrower', () => {
  /** A thrower ready to throw, `dx` px to the player's left, in his lane. */
  function thrower(dx: number) {
    const world = createWorld(1);
    const player = addFighter(world, 'scholar', 200, 140, -1);
    const f = addFighter(world, 'rock', 200 - dx, 140, 1);
    f.laneOffset = 0;
    f.cooldown = 0;
    return { world, player, f };
  }

  it('throws only from between throwMin and throwMax', () => {
    expect(ofType(tick(thrower(THROWER_AI.throwMin).world), 'throw')).toHaveLength(0);
    expect(ofType(tick(thrower(THROWER_AI.throwMin + 2).world), 'throw')).toHaveLength(1);
  });

  it('lets the rock go on its release tick', () => {
    const { world, f } = thrower(120);
    tick(world);
    expect(f.state).toBe('throw');
    run(world, THROWER_AI.releaseTick - 1);
    expect(world.projectiles).toHaveLength(0);
    tick(world);
    expect(world.projectiles).toHaveLength(1);
  });

  it('hits a player who stands still', () => {
    const { world, player } = thrower(120);
    const events = run(world, THROWER_AI.releaseTick + ROCK.flightTicks + 5);
    expect(ofType(events, 'hit')).toHaveLength(1);
    expect(player.hp).toBe(FIGHTERS.scholar.maxHp - ROCK.damage);
  });

  it('is turned by a guard facing it, which can only block it, never remedy it', () => {
    const { world, player } = thrower(120);
    const events = [
      ...run(world, THROWER_AI.releaseTick + ROCK.flightTicks - 6),
      ...tick(world, { guardPressed: true, guardHeld: true }),
      ...run(world, 20, { guardHeld: true }),
    ];
    expect(ofType(events, 'block')).toHaveLength(1);
    expect(ofType(events, 'remedy')).toHaveLength(0);
    expect(player.hp).toBe(FIGHTERS.scholar.maxHp);
    expect(player.openingTicks).toBe(0);
  });

  it('gets through a guard turned away from it', () => {
    const { world, player } = thrower(120);
    player.face = 1;
    const events = run(world, THROWER_AI.releaseTick + ROCK.flightTicks + 5, { guardHeld: true });
    expect(ofType(events, 'block')).toHaveLength(0);
    expect(player.hp).toBe(FIGHTERS.scholar.maxHp - ROCK.damage);
  });

  it('is not counted in the crowd rule', () => {
    const world = createWorld(1);
    const player = addFighter(world, 'scholar', 160, 140);
    addFighter(world, 'rock', 150, 140);
    const sticks = [addFighter(world, 'stick', 100, 140), addFighter(world, 'stick', 220, 140)];
    assignAttackers(world, player);
    expect(sticks.every((f) => f.engaged)).toBe(true);
  });
});

describe('the pitchfork', () => {
  it('outreaches the fendente, and the punta outreaches it', () => {
    expect(MOVES.pitchforkJab.reach).toBeGreaterThan(MOVES.fendente.reach);
    expect(MOVES.punta.reach).toBeGreaterThan(MOVES.pitchforkJab.reach);
  });

  it('can be remedied like the stick', () => {
    const world = createWorld(1);
    const player = addFighter(world, 'scholar', 200, 140, -1);
    const fork = addFighter(world, 'fork', 200 - MOVES.pitchforkJab.reach + 5, 140, 1);
    startAttack(world, fork, 'pitchforkJab');
    run(world, MOVES.pitchforkJab.windup - 5);
    const events = [
      ...tick(world, { guardPressed: true, guardHeld: true }),
      ...run(world, 10, { guardHeld: true }),
    ];
    expect(ofType(events, 'remedy')).toHaveLength(1);
    expect(fork.stateTicks).toBe(MOVES.pitchforkJab.remedyStun);
    expect(player.openingTicks).toBeGreaterThan(0);
  });
});

describe('Conte Gabella', () => {
  function duel(gap = 60) {
    const world = createWorld(1);
    const player = addFighter(world, 'scholar', 100, 140, 1);
    const master = addFighter(world, 'gabella', 100 + gap, 140, -1);
    return { world, player, master };
  }

  it('beats a blow struck into his guard aside, and stuns the scholar', () => {
    const { world, player, master } = duel();
    master.state = 'guard';
    master.stateTicks = 999;
    const events = [...tick(world, { cut: true }), ...run(world, MOVES.fendente.windup + 1)];
    expect(ofType(events, 'beaten')).toHaveLength(1);
    expect(ofType(events, 'hit')).toHaveLength(0);
    expect(player.state).toBe('stun');
    expect(player.stateTicks).toBe(MASTER_AI.beatStun);
    expect(master.hp).toBe(FIGHTERS.gabella.maxHp);
    expect(master.guardCooldown).toBe(MASTER_AI.beatCooldown);
  });

  it('takes a blow from behind his guard', () => {
    const { world, master } = duel();
    master.state = 'guard';
    master.stateTicks = 999;
    master.face = 1; // turned away
    const events = [...tick(world, { cut: true }), ...run(world, MOVES.fendente.windup + 1)];
    expect(ofType(events, 'hit')).toHaveLength(1);
  });

  it('stands his ground: less knockback, and no rising blow lifts him', () => {
    const { world, player, master } = duel();
    const peasant = addFighter(world, 'stick', 40, 140, 1);
    peasant.hp = 99;
    receiveBlow(world, player, master, MOVES.sottano, false);
    receiveBlow(world, player, peasant, MOVES.sottano, false);
    expect(Math.abs(master.vx)).toBeCloseTo(MOVES.sottano.knockback * FIGHTERS.gabella.knockbackTaken, 5);
    expect(master.z).toBe(0);
    expect(peasant.z).toBeGreaterThan(0);
    expect(master.stateTicks).toBe(FIGHTERS.gabella.hurtTicks[0]);
  });

  it('takes guard as he recovers when a struck blow tells him to', () => {
    const { world, master } = duel(200);
    master.guardNext = true;
    tick(world);
    expect(master.state).toBe('guard');
    expect(master.stateTicks).toBe(MASTER_AI.guardAfterHurtTicks);
    run(world, MASTER_AI.guardAfterHurtTicks - 1);
    expect(master.state).toBe('guard');
    tick(world);
    expect(master.state).not.toBe('guard');
    expect(master.guardCooldown).toBe(MASTER_AI.guardCooldown);
  });

  it('thrusts from beyond puntaBeyond and cuts from closer', () => {
    const far = duel(MASTER_AI.puntaBeyond + 5);
    far.master.cooldown = 0;
    far.master.wantDistance = MASTER_AI.puntaBeyond + 5;
    expect(ofType(tick(far.world), 'strike')[0]?.move).toBe('masterPunta');

    const near = duel(MASTER_AI.puntaBeyond - 5);
    near.master.cooldown = 0;
    near.master.wantDistance = MASTER_AI.puntaBeyond - 5;
    const move = ofType(tick(near.world), 'strike')[0]?.move;
    expect(['masterFendente', 'masterMezzano', 'masterPunta']).toContain(move);
  });

  it('can be remedied, and is open to the doubled strike', () => {
    const { world, player, master } = duel(70);
    startAttack(world, master, 'masterFendente');
    run(world, MOVES.masterFendente.windup - 5);
    const events = [
      ...tick(world, { guardPressed: true, guardHeld: true }),
      ...run(world, 8, { guardHeld: true }),
    ];
    expect(ofType(events, 'remedy')).toHaveLength(1);
    expect(master.state).toBe('stun');
    expect(master.stateTicks).toBe(MOVES.masterFendente.remedyStun);
    expect(player.openingTicks).toBeGreaterThan(PLAYER.openingTicks - 10);
    expect(getPlayer(world).hp).toBe(FIGHTERS.scholar.maxHp);
  });
});
