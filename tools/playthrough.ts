import { FIGHTERS, HITSTOP, PEASANT_AI, THROWER_AI } from '../src/data/fighters';
import { moveTotal } from '../src/data/moves';
import { STAGE } from '../src/data/stage';
import { GROUND_MAX_Y, GROUND_MIN_Y, SCREEN_W } from '../src/sim/constants';
import type { SimEvent, World } from '../src/sim/types';
import { startWaves } from '../src/sim/waves';
import { addFighter, createWorld, drainEvents, getPlayer, step } from '../src/sim/world';
import { decide, type Style } from './bot';

/**
 * Plays the village headless with the bot, all its waves and the master, and
 * reports how it went, checking the simulation's invariants on every tick.
 * Runs in the tests, and so in CI.
 */

/** A game still going after this long is stuck: it counts as lost. */
export const MAX_TICKS = 60 * 60 * 8;

export interface Report {
  readonly seed: number;
  readonly style: Style;
  readonly won: boolean;
  /** The wave the game ended in, counted from 1. */
  readonly wave: number;
  readonly ticks: number;
  readonly hpLeft: number;
  readonly felled: number;
  readonly remedies: number;
  readonly blocks: number;
  readonly beaten: number;
  readonly hitsTaken: number;
  readonly doubled: number;
  /** Broken rules of the simulation, each with the tick it happened on. Should always be empty. */
  readonly violations: string[];
}

export function playthrough(seed: number, style: Style = 'striker', from = 0): Report {
  const world = createWorld(seed);
  const player = addFighter(world, 'scholar', 70, 142, 1);
  startWaves(world, from);
  const violations: string[] = [];
  let felled = 0;
  let remedies = 0;
  let blocks = 0;
  let beaten = 0;
  let hitsTaken = 0;
  let doubled = 0;

  let lastView = world.viewX;
  while (world.tick < MAX_TICKS && player.state !== 'down' && !world.waves?.won) {
    step(world, decide(world, style));
    const events = drainEvents(world);
    if (world.viewX < lastView)
      violations.push(`tick ${world.tick}: view moved back (${lastView} to ${world.viewX})`);
    lastView = world.viewX;
    for (const e of events) {
      if (e.type === 'remedy') remedies++;
      else if (e.type === 'block') blocks++;
      else if (e.type === 'beaten') beaten++;
      else if (e.type === 'hit' && e.target === player.id) hitsTaken++;
      else if (e.type === 'strike' && e.doubled) doubled++;
      else if (e.type === 'down' && e.fighter !== player.id) felled++;
    }
    for (const v of invariants(world, events)) violations.push(`tick ${world.tick}: ${v}`);
  }

  return {
    seed,
    style,
    won: Boolean(world.waves?.won),
    wave: (world.waves?.index ?? 0) + 1,
    ticks: world.tick,
    hpLeft: player.hp,
    felled,
    remedies,
    blocks,
    beaten,
    hitsTaken,
    doubled,
    violations,
  };
}

const MAX_HITSTOP = Math.max(...Object.values(HITSTOP));

/** The rules no fight may ever break, whatever the inputs. */
export function invariants(world: World, events: SimEvent[]): string[] {
  const out: string[] = [];
  const player = getPlayer(world);
  if (world.hitstop < 0 || world.hitstop > MAX_HITSTOP) out.push(`hitstop ${world.hitstop}`);
  for (const f of world.fighters) {
    const who = `${f.kind} #${f.id}`;
    for (const [k, v] of Object.entries({ x: f.x, y: f.y, z: f.z, vx: f.vx, vz: f.vz })) {
      if (!Number.isFinite(v)) out.push(`${who} ${k} is ${v}`);
    }
    if (!(f.hp >= 0 && f.hp <= f.maxHp)) out.push(`${who} hp ${f.hp} of ${f.maxHp}`);
    if (f.z < 0) out.push(`${who} below the ground (z ${f.z})`);
    if (f.y < GROUND_MIN_Y || f.y > GROUND_MAX_Y) out.push(`${who} off the ground band (y ${f.y})`);
    if (f.state === 'down' && f.hp > 0 && !FIGHTERS[f.kind].anchored) out.push(`${who} down with ${f.hp} hp`);
    if (f.state === 'attack') {
      if (!f.attack) out.push(`${who} attacking with no attack`);
      else if (f.t > moveTotal(f.attack.move)) out.push(`${who} stuck in ${f.attack.move.id} (t ${f.t})`);
    }
    if ((f.state === 'hurt' || f.state === 'stun') && f.t > f.stateTicks + 1)
      out.push(`${who} stuck ${f.state}`);
    if (f.state === 'guard' && f !== player && f.t > f.stateTicks + 1) out.push(`${who} stuck in guard`);
    if (f.state === 'throw' && f.t > THROWER_AI.throwTicks + 1) out.push(`${who} stuck throwing`);
  }
  for (const r of world.projectiles) {
    if (![r.x, r.y, r.z, r.vx, r.vy, r.vz].every(Number.isFinite)) out.push(`rock #${r.id} is not finite`);
  }
  const view = world.viewX;
  if (player.x < view + STAGE.playerMargin || player.x > view + SCREEN_W - STAGE.playerMargin)
    out.push(`player out of view (x ${player.x}, view ${view})`);
  if (view < 0 || view > STAGE.length - SCREEN_W) out.push(`view off the street (${view})`);
  const swinging = world.fighters.filter(
    (f) => FIGHTERS[f.kind].ai === 'melee' && f.state === 'attack',
  ).length;
  if (swinging > PEASANT_AI.attackers) out.push(`${swinging} peasants swinging at once`);
  for (const e of events) {
    if (e.type !== 'strike') continue;
    const f = world.fighters.find((o) => o.id === e.fighter);
    if (f?.state === 'down') out.push(`${f.kind} #${f.id} struck while down`);
  }
  return out;
}

/** A one-line summary per fight and the totals, for the test log. */
export function summary(reports: readonly Report[]): string {
  const won = reports.filter((r) => r.won).length;
  const avg = (k: keyof Report) =>
    (reports.reduce((s, r) => s + Number(r[k]), 0) / reports.length).toFixed(1);
  const lines = reports.map(
    (r) =>
      `${r.style.padEnd(7)} seed ${String(r.seed).padStart(3)}  ${r.won ? 'won ' : `LOST in wave ${r.wave}`.padEnd(14)}  ` +
      `${String(r.felled).padStart(2)} felled  hp ${r.hpLeft.toFixed(0).padStart(2)}  ${(r.ticks / 60).toFixed(0).padStart(4)} s  ` +
      `${r.remedies} remedies, ${r.blocks} blocks, ${r.beaten} beaten aside, ${r.hitsTaken} hits taken`,
  );
  lines.push(
    `won ${won} of ${reports.length}; average hp left ${avg('hpLeft')}, remedies ${avg('remedies')}, ` +
      `hits taken ${avg('hitsTaken')}, ${(Number(avg('ticks')) / 60).toFixed(0)} s per fight`,
  );
  return lines.join('\n');
}
