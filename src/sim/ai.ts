import { FIGHTERS, PEASANT_AI } from '../data/fighters';
import { MOVES } from '../data/moves';
import { setState, startAttack, updateAttack } from './combat';
import { SCREEN_W } from './constants';
import { spread } from './random';
import type { Fighter, FighterState, World } from './types';

/**
 * Peasant AI, ported from the demo. A peasant walks up to the player, but
 * only the nearest few (PEASANT_AI.attackers) close in and swing; the rest
 * hang back at a distance and wait their turn, so a crowd never swarms the
 * player at once. Tuning lives in PEASANT_AI.
 */

const isMelee = (f: Fighter) => FIGHTERS[f.kind].ai === 'melee';

/** The crowd rule: mark the nearest living melee peasants as engaged, the rest as waiting. */
export function assignAttackers(world: World, player: Fighter): void {
  const crowd = world.fighters
    .filter((f) => isMelee(f) && f.state !== 'down')
    .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
  crowd.forEach((f, i) => {
    f.engaged = i < PEASANT_AI.attackers;
  });
}

/** Whether a peasant standing where he is may start his strike this tick. */
export function canSwing(f: Fighter, player: Fighter): boolean {
  const strike = FIGHTERS[f.kind].strike;
  if (!strike || !f.engaged || f.cooldown > 0) return false;
  const m = MOVES[strike];
  const dx = Math.abs(player.x - f.x);
  const dy = Math.abs(player.y - f.y);
  const onScreen = f.x > PEASANT_AI.screenMargin && f.x < SCREEN_W - PEASANT_AI.screenMargin;
  return onScreen && dy <= m.depth - 1 && dx <= m.reach && dx >= PEASANT_AI.minDistance;
}

/** One tick of a peasant who is free to act (not hurt, stunned or down). */
export function updatePeasant(world: World, f: Fighter, player: Fighter): void {
  if (f.state === 'attack') {
    updateAttack(world, f);
    // updateAttack ends the attack by returning him to idle
    if ((f.state as FighterState) === 'idle') f.cooldown = spread(world, PEASANT_AI.cooldown);
    return;
  }
  const dx = player.x - f.x;
  if (Math.abs(dx) > 2) f.face = dx > 0 ? 1 : -1;
  if (player.state === 'down') {
    if (f.state !== 'idle') setState(f, 'idle');
    return;
  }

  // where he wants to stand: close in if engaged, else wait at a distance on his own lane
  const strike = FIGHTERS[f.kind].strike;
  const reach = strike ? MOVES[strike].reach : 0;
  const side = f.x < player.x ? -1 : 1;
  const tx = f.engaged
    ? player.x + side * reach * PEASANT_AI.engagedReach
    : player.x + side * (PEASANT_AI.holdDistance + f.holdBack);
  const ty = player.y + f.laneOffset * (f.engaged ? PEASANT_AI.engagedLane : 1);
  const moved = moveToward(f, tx, ty, FIGHTERS[f.kind].speed);
  if (moved) {
    if (f.state !== 'walk') setState(f, 'walk');
    f.walkTicks++;
  } else if (f.state !== 'idle') {
    setState(f, 'idle');
  }

  if (strike && canSwing(f, player)) {
    f.face = player.x >= f.x ? 1 : -1;
    startAttack(world, f, strike);
  }
}

/** Steps toward a spot at `speed` (slower across the ground); false once he is there. */
function moveToward(f: Fighter, tx: number, ty: number, speed: number): boolean {
  const mx = tx - f.x;
  const my = ty - f.y;
  const d = Math.hypot(mx, my);
  if (d <= 2) return false;
  f.x += (mx / d) * speed;
  f.y += (my / d) * speed * PEASANT_AI.laneSpeed;
  return true;
}

/** Peasants standing on top of each other push apart, so a crowd never stacks into one figure. */
export function keepApart(world: World): void {
  const crowd = world.fighters.filter((f) => isMelee(f) && f.state !== 'down');
  for (let i = 0; i < crowd.length; i++) {
    for (let j = i + 1; j < crowd.length; j++) {
      const a = crowd[i] as Fighter;
      const b = crowd[j] as Fighter;
      const dx = b.x - a.x;
      if (Math.abs(dx) >= PEASANT_AI.personalSpace || Math.abs(b.y - a.y) >= PEASANT_AI.personalDepth)
        continue;
      const push = (PEASANT_AI.personalSpace - Math.abs(dx)) * PEASANT_AI.push * (dx >= 0 ? 1 : -1);
      a.x -= push;
      b.x += push;
    }
  }
}
