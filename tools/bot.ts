import { FIGHTERS } from '../src/data/fighters';
import { MOVES, type MoveDef } from '../src/data/moves';
import { GROUND_MAX_Y, GROUND_MIN_Y, HIT_BEHIND, SCREEN_W } from '../src/sim/constants';
import { type Actions, type Fighter, NO_ACTIONS, type Projectile, type World } from '../src/sim/types';
import { getPlayer } from '../src/sim/world';

/**
 * The playthrough bot: a player that reads the fight and answers with the
 * same Actions the keyboard produces, one tick at a time. It remedies blows
 * it sees coming, turns rocks with its guard, and strikes; it never touches
 * the world directly.
 */

/** How many ticks before a blow lands the bot taps its guard (inside PLAYER.remedyWindow). */
export const REMEDY_LEAD = 4;
/** Where the bot likes to stand from its target: inside the fendente's reach, outside the peasant's. */
const STRIKE_DISTANCE = MOVES.fendente.reach * 0.75;

interface Threat {
  readonly f: Fighter;
  /** Steps from now until the blow can first land: 1 means the very next step (or it is landing now). */
  readonly lands: number;
}

/** A blow that will land on `p` where both stand now, and when. Allows for the lunge and the full lane depth. */
function threatOf(f: Fighter, p: Fighter): Threat | null {
  if (f.state !== 'attack' || !f.attack) return null;
  const m = f.attack.move;
  // a blow stays dangerous through all its active ticks: the lunge can bring it into reach late
  if (f.t >= m.windup + m.active || !within(f, p, m, m.lunge * m.active + 6, 1)) return null;
  return { f, lands: Math.max(1, m.windup + 1 - f.t) };
}

/** Whether `target` stands inside `m` thrown by `from` (facing it), with some slack along and across. */
function within(from: Fighter, target: Fighter, m: MoveDef, slack = 0, depthSlack = 0): boolean {
  const dx = (target.x - from.x) * (target.x >= from.x ? 1 : -1);
  const inLane = Math.abs(target.y - from.y) <= m.depth - 1 + depthSlack;
  return inLane && dx >= -HIT_BEHIND && dx <= m.reach + slack;
}

/** Foes this far past the screen edge can still be reached from the edge: the cut reaches 75 px. */
const REACHABLE_PAST_EDGE = 40;

/** A rock that will reach `p` within the next few ticks, if he stays where he is. */
function incomingRock(world: World, p: Fighter): Projectile | undefined {
  return world.projectiles.find((r) => {
    if (r.harmless || Math.abs(r.y - p.y) > 12 || r.vx === 0) return false;
    const ticks = (p.x - r.x) / r.vx;
    return ticks >= 0 && ticks < 14;
  });
}

/** Whether the foe fights back at close quarters: a thrower does not. */
const melee = (f: Fighter) => FIGHTERS[f.kind].ai !== 'thrower';
/** Whether the foe stands in guard facing `p`: a blow into it is beaten aside. */
const guarding = (f: Fighter, p: Fighter) => f.state === 'guard' && (p.x - f.x) * f.face > 0;

const towards = (from: number, to: number, dead: number): -1 | 0 | 1 =>
  Math.abs(to - from) <= dead ? 0 : to > from ? 1 : -1;

/**
 * How the bot plays:
 * - 'striker' cuts every peasant down before he can swing, the quickest way through.
 * - 'fiore' plays the lesson: lets each peasant swing, remedies the blow, strikes the opening.
 * - 'idle' stands still and lets the peasants have him; it should always lose.
 */
export type Style = 'striker' | 'fiore' | 'idle';

export function decide(world: World, style: Style = 'striker'): Actions {
  const p = getPlayer(world);
  if (style === 'idle' || p.state === 'down' || p.state === 'hurt' || p.state === 'stun')
    return { ...NO_ACTIONS };
  const foes = world.fighters.filter(
    (f) => f.team !== p.team && f.state !== 'down' && !FIGHTERS[f.kind].anchored,
  );

  // 1. A blow is coming: face it, then tap the guard just before it lands and hold it through.
  const threats = foes
    .map((f) => threatOf(f, p))
    .filter((t): t is Threat => t !== null)
    .sort((a, b) => a.lands - b.lands);
  const first = threats[0];
  const rock = incomingRock(world, p);
  if (p.state === 'guard')
    return { ...NO_ACTIONS, guardHeld: threats.length > 0 || Boolean(rock) || p.t < 2 };
  if (first && p.state !== 'attack') {
    const side = first.f.x >= p.x ? 1 : -1;
    // the striker's cut lands before the peasant's slow blow and stops it
    const beatsIt = first.lands > MOVES.fendente.windup + 2 && threats.length === 1;
    if (style === 'striker' && beatsIt && p.face === side && within(p, first.f, MOVES.fendente)) {
      return { ...NO_ACTIONS, cut: true };
    }
    if (p.face !== side) return { ...NO_ACTIONS, moveX: side };
    if (first.lands <= REMEDY_LEAD) return { ...NO_ACTIONS, guardPressed: true, guardHeld: true };
    return { ...NO_ACTIONS };
  }
  // a rock on its way: turn to it and take guard; it cannot be remedied, only turned
  if (rock && p.state !== 'attack') {
    const side = rock.x >= p.x ? 1 : -1;
    if (p.face !== side) return { ...NO_ACTIONS, moveX: side };
    return { ...NO_ACTIONS, guardPressed: true, guardHeld: true };
  }
  if (p.state === 'attack') {
    // keep a chain going only while someone stands in its reach and nothing is about to land
    const m = p.attack?.move;
    const next = m?.next ? MOVES[m.next] : null;
    return { ...NO_ACTIONS, cut: Boolean(next && !first && foes.some((f) => within(p, f, next))) };
  }

  // 2. Pick the foe to fight: one left open by a remedy first, else the nearest in reach of the view.
  const view = world.viewX;
  const onScreen = foes
    .filter((f) => f.x > view - REACHABLE_PAST_EDGE && f.x < view + SCREEN_W + REACHABLE_PAST_EDGE)
    .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
  const target = onScreen.find((f) => f.state === 'stun') ?? onScreen[0];
  if (!target) {
    // nobody to fight: walk on along the street when the view is free, else wait mid-view
    const home = (GROUND_MIN_Y + GROUND_MAX_Y) / 2;
    const onward = world.waves?.phase === 'onward';
    const moveX = onward ? 1 : towards(p.x, view + SCREEN_W / 2, 6);
    return { ...NO_ACTIONS, moveX, moveY: towards(p.y, home, 3) };
  }
  const side = target.x >= p.x ? 1 : -1;
  // open: stunned by a remedy, or a thrower, who has no blow to remedy
  const open = target.state === 'stun' || !melee(target);

  // 3. Strike when facing it in reach, never into a master's guard: the striker always, Fiore only into an opening.
  if (p.face === side && (style === 'striker' || open) && !guarding(target, p)) {
    if (within(p, target, MOVES.fendente)) return { ...NO_ACTIONS, cut: true };
    const strike = FIGHTERS[target.kind].strike;
    const safe = !strike || !within(target, p, MOVES[strike], 20);
    if (style === 'striker' && safe && within(p, target, MOVES.punta)) return { ...NO_ACTIONS, thrust: true };
  }

  // 4. Fiore waits where he stands, facing the nearest, and lets him come; the striker walks in.
  if (style === 'fiore' && !open) return { ...NO_ACTIONS, moveX: p.face !== side ? side : 0 };
  const moveX = towards(p.x, target.x - side * STRIKE_DISTANCE, 3) || (p.face !== side ? side : 0);
  const moveY = towards(p.y, target.y, MOVES.fendente.depth - 4);
  return { ...NO_ACTIONS, moveX, moveY };
}
