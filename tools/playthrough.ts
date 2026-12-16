import { FIGHTERS, HITSTOP, PEASANT_AI } from '../src/data/fighters';
import { moveTotal } from '../src/data/moves';
import { GROUND_MAX_Y, GROUND_MIN_Y, SCREEN_W } from '../src/sim/constants';
import { random } from '../src/sim/random';
import type { SimEvent, World } from '../src/sim/types';
import { addFighter, createWorld, drainEvents, getPlayer, step } from '../src/sim/world';
import { decide, type Style } from './bot';

/**
 * Plays whole fights headless with the bot and reports how they went, checking
 * the simulation's invariants on every tick. Runs in the tests, and so in CI.
 *
 * Until the waves exist the fight is the training yard's: peasants walk in
 * from alternating edges, `onField` at a time, until `peasants` have fallen.
 */

export interface Scenario {
  readonly peasants: number;
  readonly onField: number;
  /** A fight still going after this long is stuck: it counts as lost. */
  readonly maxTicks: number;
}

export const YARD: Scenario = { peasants: 12, onField: 3, maxTicks: 60 * 60 * 5 };

export interface Report {
  readonly seed: number;
  readonly style: Style;
  readonly won: boolean;
  readonly ticks: number;
  readonly hpLeft: number;
  readonly felled: number;
  readonly remedies: number;
  readonly blocks: number;
  readonly hitsTaken: number;
  readonly doubled: number;
  /** Broken rules of the simulation, each with the tick it happened on. Should always be empty. */
  readonly violations: string[];
}

/** Ticks a felled peasant lies before he is carried off and the next one comes. */
const CARRY_OFF = 60;

export function playthrough(seed: number, style: Style = 'striker', scenario: Scenario = YARD): Report {
  const world = createWorld(seed);
  const player = addFighter(world, 'scholar', SCREEN_W / 2, 140, 1);
  let spawnLeft = true;
  let spawned = 0;
  const spawn = () => {
    const y = GROUND_MIN_Y + 8 + random(world) * (GROUND_MAX_Y - GROUND_MIN_Y - 12);
    addFighter(world, 'stick', spawnLeft ? -30 : SCREEN_W + 30, y, spawnLeft ? 1 : -1);
    spawnLeft = !spawnLeft;
    spawned++;
  };
  for (let i = 0; i < Math.min(scenario.onField, scenario.peasants); i++) spawn();

  const lying = new Map<number, number>();
  const violations: string[] = [];
  let felled = 0;
  let remedies = 0;
  let blocks = 0;
  let hitsTaken = 0;
  let doubled = 0;

  while (world.tick < scenario.maxTicks && player.state !== 'down' && felled < scenario.peasants) {
    step(world, decide(world, style));
    const events = drainEvents(world);
    for (const e of events) {
      if (e.type === 'remedy') remedies++;
      else if (e.type === 'block') blocks++;
      else if (e.type === 'hit' && e.target === player.id) hitsTaken++;
      else if (e.type === 'strike' && e.doubled) doubled++;
      else if (e.type === 'down' && e.fighter !== player.id) felled++;
    }
    for (const v of invariants(world, events)) violations.push(`tick ${world.tick}: ${v}`);

    // the yard's rule: the felled are carried off and the next peasant walks in
    for (const f of [...world.fighters]) {
      if (f === player || f.state !== 'down' || f.z > 0) continue;
      const t = (lying.get(f.id) ?? 0) + 1;
      lying.set(f.id, t);
      if (t < CARRY_OFF) continue;
      world.fighters = world.fighters.filter((o) => o !== f);
      lying.delete(f.id);
      if (spawned < scenario.peasants) spawn();
    }
  }

  return {
    seed,
    style,
    won: felled >= scenario.peasants && player.state !== 'down',
    ticks: world.tick,
    hpLeft: player.hp,
    felled,
    remedies,
    blocks,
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
  }
  if (player.x < 16 || player.x > SCREEN_W - 16) out.push(`player off screen (x ${player.x})`);
  const swinging = world.fighters.filter((f) => f.team !== player.team && f.state === 'attack').length;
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
      `${r.style.padEnd(7)} seed ${String(r.seed).padStart(3)}  ${r.won ? 'won ' : 'LOST'}  ${String(r.felled).padStart(2)} felled  ` +
      `hp ${r.hpLeft.toFixed(0).padStart(2)}  ${(r.ticks / 60).toFixed(0).padStart(4)} s  ` +
      `${r.remedies} remedies, ${r.blocks} blocks, ${r.hitsTaken} hits taken`,
  );
  lines.push(
    `won ${won} of ${reports.length}; average hp left ${avg('hpLeft')}, remedies ${avg('remedies')}, ` +
      `hits taken ${avg('hitsTaken')}, ${(Number(avg('ticks')) / 60).toFixed(0)} s per fight`,
  );
  return lines.join('\n');
}
