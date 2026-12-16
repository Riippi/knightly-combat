import { FIGHTERS, MASTER_AI, PEASANT_AI, ROCK, THROWER_AI } from '../data/fighters';
import { MOVES } from '../data/moves';
import { setState, startAttack, updateAttack } from './combat';
import { SCREEN_W } from './constants';
import { random, spread } from './random';
import type { Fighter, FighterState, World } from './types';

/**
 * The village's AI, ported from the demo. Melee peasants walk up to the
 * player, but only the nearest few (PEASANT_AI.attackers) close in and swing;
 * the rest hang back and wait their turn, so a crowd never swarms the player
 * at once. Rock throwers keep their distance and lob rocks. Conte Gabella
 * keeps a distance of his own choosing, strikes, and takes guard. Tuning
 * lives in PEASANT_AI, THROWER_AI and MASTER_AI.
 */

const isMelee = (f: Fighter) => FIGHTERS[f.kind].ai === 'melee';

/** The crowd rule: mark the nearest living melee peasants as engaged, the rest as waiting. */
export function assignAttackers(world: World, player: Fighter): void {
  // a peasant mid-swing keeps his place until the swing ends; the nearest of the rest fill the others
  const crowd = world.fighters
    .filter((f) => isMelee(f) && f.state !== 'down')
    .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
  let free = PEASANT_AI.attackers - crowd.filter((f) => f.state === 'attack').length;
  for (const f of crowd) {
    if (f.state === 'attack') f.engaged = true;
    else {
      f.engaged = free > 0;
      if (f.engaged) free--;
    }
  }
}

/** Whether a peasant standing where he is may start his strike this tick. */
export function canSwing(f: Fighter, player: Fighter, viewX: number): boolean {
  const strike = FIGHTERS[f.kind].strike;
  if (!strike || !f.engaged || f.cooldown > 0) return false;
  const m = MOVES[strike];
  const dx = Math.abs(player.x - f.x);
  const dy = Math.abs(player.y - f.y);
  const onScreen = f.x > viewX + PEASANT_AI.screenMargin && f.x < viewX + SCREEN_W - PEASANT_AI.screenMargin;
  return onScreen && dy <= m.depth - 1 && dx <= m.reach && dx >= PEASANT_AI.minDistance;
}

/**
 * Where a foe stands `distance` from the player on his `side`, kept `margin`
 * inside the screen: when that spot is beyond the edge and the other side has
 * more room, he takes the other side.
 */
export function standX(
  playerX: number,
  side: -1 | 1,
  distance: number,
  margin: number,
  viewX: number,
): number {
  const left = viewX + margin;
  const right = viewX + SCREEN_W - margin;
  const room = (s: -1 | 1) => (s < 0 ? playerX - left : right - playerX);
  const take: -1 | 1 = room(side) < distance && room(-side as -1 | 1) > room(side) ? (-side as -1 | 1) : side;
  return Math.min(right, Math.max(left, playerX + take * distance));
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
  const distance = f.engaged ? reach * PEASANT_AI.engagedReach : PEASANT_AI.holdDistance + f.holdBack;
  const tx = standX(player.x, side, distance, PEASANT_AI.standMargin, world.viewX);
  const ty = player.y + f.laneOffset * (f.engaged ? PEASANT_AI.engagedLane : 1);
  walk(f, tx, ty);

  if (strike && canSwing(f, player, world.viewX)) {
    f.face = player.x >= f.x ? 1 : -1;
    startAttack(world, f, strike);
  }
}

/** One tick of a rock thrower who is free to act. */
export function updateThrower(world: World, f: Fighter, player: Fighter): void {
  if (f.state === 'throw') {
    if (f.t === THROWER_AI.releaseTick) throwRock(world, f, player);
    if (f.t >= THROWER_AI.throwTicks) {
      setState(f, 'idle');
      f.cooldown = spread(world, THROWER_AI.cooldown);
    }
    return;
  }
  const dx = player.x - f.x;
  if (Math.abs(dx) > 2) f.face = dx > 0 ? 1 : -1;
  if (player.state === 'down') {
    if (f.state !== 'idle') setState(f, 'idle');
    return;
  }
  // stand off at his distance, on whichever side keeps him on screen
  const side = f.x < player.x ? -1 : 1;
  const tx = standX(player.x, side, THROWER_AI.standDistance, THROWER_AI.screenMargin, world.viewX);
  walk(f, tx, player.y + f.laneOffset * THROWER_AI.laneShare);

  const adx = Math.abs(dx);
  const inLane = Math.abs(player.y - f.y) < THROWER_AI.throwDepth;
  const onScreen =
    f.x > world.viewX + THROWER_AI.throwEdge && f.x < world.viewX + SCREEN_W - THROWER_AI.throwEdge;
  if (f.cooldown <= 0 && inLane && onScreen && adx > THROWER_AI.throwMin && adx < THROWER_AI.throwMax) {
    setState(f, 'throw');
    f.face = dx >= 0 ? 1 : -1;
    world.events.push({ type: 'throw', fighter: f.id });
  }
}

/** The rock leaves his hand, aimed to come down where the player stands now. */
function throwRock(world: World, f: Fighter, player: Fighter): void {
  const x = f.x + f.face * ROCK.handForward;
  world.projectiles.push({
    id: world.nextId++,
    owner: f.id,
    x,
    y: f.y,
    z: ROCK.handHeight,
    vx: (player.x - x) / ROCK.flightTicks,
    vy: (player.y - f.y) / ROCK.flightTicks,
    vz: ROCK.rise,
    harmless: false,
  });
}

/** One tick of Conte Gabella when he is free to act (not hurt, stunned, in guard or down). */
export function updateMaster(world: World, f: Fighter, player: Fighter): void {
  if (f.state === 'attack') {
    updateAttack(world, f);
    if ((f.state as FighterState) === 'idle') f.cooldown = spread(world, MASTER_AI.cooldown);
    return;
  }
  const dx = player.x - f.x;
  const adx = Math.abs(dx);
  const dy = Math.abs(player.y - f.y);
  f.face = dx >= 0 ? 1 : -1;
  if (player.state === 'down') {
    if (f.state !== 'idle') setState(f, 'idle');
    return;
  }

  // take guard: at once after a blow landed on him, or now and then as the scholar winds up
  if (f.guardNext) {
    f.guardNext = false;
    setState(f, 'guard', MASTER_AI.guardAfterHurtTicks);
    return;
  }
  const windingUp = player.state === 'attack' && player.attack && player.t < player.attack.move.windup;
  if (windingUp && adx < MASTER_AI.guardRange && dy < MASTER_AI.guardDepth && f.guardCooldown <= 0) {
    const chance = f.hp < f.maxHp / 2 ? MASTER_AI.guardChanceHurt : MASTER_AI.guardChance;
    if (random(world) < chance) {
      setState(f, 'guard', MASTER_AI.guardTicks);
      return;
    }
  }

  if (world.tick % MASTER_AI.rethink === 0) f.wantDistance = spread(world, MASTER_AI.distance);
  const side = f.x < player.x ? -1 : 1;
  walk(f, standX(player.x, side, f.wantDistance, MASTER_AI.screenMargin, world.viewX), player.y);

  if (
    f.cooldown <= 0 &&
    dy < MASTER_AI.strikeDepth &&
    adx < MASTER_AI.strikeMax &&
    adx > MASTER_AI.strikeMin
  ) {
    const strikes = MASTER_AI.strikes;
    const move =
      adx > MASTER_AI.puntaBeyond
        ? 'masterPunta'
        : (strikes[Math.floor(random(world) * strikes.length)] ?? 'masterFendente');
    startAttack(world, f, move);
  }
}

/** Walks toward a spot, switching between walking and standing. */
function walk(f: Fighter, tx: number, ty: number): void {
  if (moveToward(f, tx, ty, FIGHTERS[f.kind].speed)) {
    if (f.state !== 'walk') setState(f, 'walk');
    f.walkTicks++;
  } else if (f.state !== 'idle') {
    setState(f, 'idle');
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

/** Foes standing on top of each other push apart, so a crowd never stacks into one figure. */
export function keepApart(world: World): void {
  const crowd = world.fighters.filter((f) => FIGHTERS[f.kind].ai && f.state !== 'down');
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
