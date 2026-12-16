import { FIGHTERS } from '../src/data/fighters';
import { MOVES, type MoveDef } from '../src/data/moves';
import { GROUND_MAX_Y, GROUND_MIN_Y, HIT_BEHIND, SCREEN_W } from '../src/sim/constants';
import { type Actions, type Fighter, NO_ACTIONS, type World } from '../src/sim/types';
import { getPlayer } from '../src/sim/world';

/**
 * The playthrough bot: a player that reads the fight and answers with the
 * same Actions the keyboard produces, one tick at a time. It plays the way
 * Fiore teaches against a peasant: wait for the wild blow, remedy it, then
 * strike the opening. It never touches the world directly.
 */

/** How many ticks before a blow lands the bot taps its guard (inside PLAYER.remedyWindow). */
export const REMEDY_LEAD = 4;
/** Where the bot likes to stand from its target: inside the fendente's reach, outside the peasant's. */
const STRIKE_DISTANCE = MOVES.fendente.reach * 0.75;

interface Threat {
  readonly f: Fighter;
  /** Steps from now until the blow lands: 1 means the very next step. */
  readonly lands: number;
}

/** A blow that will land on `p` where both stand now, and when. */
function threatOf(f: Fighter, p: Fighter): Threat | null {
  if (f.state !== 'attack' || !f.attack) return null;
  const m = f.attack.move;
  const lands = m.windup + 1 - f.t;
  if (lands < 1 || !within(f, p, m, 6)) return null;
  return { f, lands };
}

/** Whether `target` stands inside `m` thrown by `from` (facing it), with some slack. */
function within(from: Fighter, target: Fighter, m: MoveDef, slack = 0): boolean {
  const dx = (target.x - from.x) * (target.x >= from.x ? 1 : -1);
  return Math.abs(target.y - from.y) <= m.depth - 1 && dx >= -HIT_BEHIND && dx <= m.reach + slack;
}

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
  if (p.state === 'guard') return { ...NO_ACTIONS, guardHeld: threats.length > 0 || p.t < 2 };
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
  if (p.state === 'attack') {
    // keep a chain going only while someone stands in its reach and nothing is about to land
    const m = p.attack?.move;
    const next = m?.next ? MOVES[m.next] : null;
    return { ...NO_ACTIONS, cut: Boolean(next && !first && foes.some((f) => within(p, f, next))) };
  }

  // 2. Pick the foe to fight: one left open by a remedy first, else the nearest on screen.
  const onScreen = foes
    .filter((f) => f.x > 0 && f.x < SCREEN_W)
    .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
  const target = onScreen.find((f) => f.state === 'stun') ?? onScreen[0];
  if (!target) {
    const home = (GROUND_MIN_Y + GROUND_MAX_Y) / 2;
    return { ...NO_ACTIONS, moveX: towards(p.x, SCREEN_W / 2, 6), moveY: towards(p.y, home, 3) };
  }
  const side = target.x >= p.x ? 1 : -1;
  const open = target.state === 'stun';

  // 3. Strike when facing it in reach: the striker always, Fiore only into an opening.
  if (p.face === side && (style === 'striker' || open)) {
    if (within(p, target, MOVES.fendente)) return { ...NO_ACTIONS, cut: true };
    const safe = !within(target, p, MOVES.colpoDiVillano, 20);
    if (style === 'striker' && safe && within(p, target, MOVES.punta)) return { ...NO_ACTIONS, thrust: true };
  }

  // 4. Fiore waits where he stands, facing the nearest, and lets him come; the striker walks in.
  if (style === 'fiore' && !open) return { ...NO_ACTIONS, moveX: p.face !== side ? side : 0 };
  const moveX = towards(p.x, target.x - side * STRIKE_DISTANCE, 3) || (p.face !== side ? side : 0);
  const moveY = towards(p.y, target.y, MOVES.fendente.depth - 4);
  return { ...NO_ACTIONS, moveX, moveY };
}
