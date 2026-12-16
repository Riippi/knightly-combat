import { FIGHTERS, HITSTOP, PLAYER, TARGET } from '../data/fighters';
import { MOVES, type MoveDef, type MoveId } from '../data/moves';
import { GUARD_BEHIND, HIT_BEHIND, MAX_HIT_HEIGHT } from './constants';
import type { Fighter, FighterState, World } from './types';

export function setState(f: Fighter, state: FighterState, stateTicks = 0): void {
  f.state = state;
  f.t = 0;
  f.stateTicks = stateTicks;
  if (state !== 'attack') f.attack = null;
}

/** Starts a strike. An open opening is spent on it: the strike is doubled. */
export function startAttack(world: World, f: Fighter, moveId: MoveId): void {
  const doubled = f.openingTicks > 0;
  f.openingTicks = 0;
  setState(f, 'attack');
  f.attack = { move: MOVES[moveId], struck: new Set(), doubled };
  world.events.push({ type: 'strike', fighter: f.id, move: moveId, doubled });
}

export const isActive = (m: MoveDef, t: number): boolean => t > m.windup && t <= m.windup + m.active;

/** Advances an attacking fighter by one tick: lunge, land blows, chain, recover. */
export function updateAttack(world: World, f: Fighter): void {
  const a = f.attack;
  if (!a) {
    setState(f, 'idle');
    return;
  }
  const m = a.move;
  if (f.t === m.windup + 1) world.events.push({ type: 'swing', fighter: f.id, move: m.id });
  if (isActive(m, f.t)) {
    f.x += f.face * m.lunge;
    for (const target of world.fighters) {
      if (target.team === f.team || target.state === 'down' || a.struck.has(target.id)) continue;
      const dx = (target.x - f.x) * f.face;
      const dy = Math.abs(target.y - f.y);
      if (dy <= m.depth && dx >= -HIT_BEHIND && dx <= m.reach && target.z < MAX_HIT_HEIGHT) {
        a.struck.add(target.id);
        receiveBlow(world, f, target, m, a.doubled);
        // a remedy stops the attack where it is
        if (f.state !== 'attack') return;
      }
    }
  }
  if (f.t >= m.windup + m.active && f.buffer === 'cut' && m.next) {
    f.buffer = null;
    f.bufferTicks = 0;
    startAttack(world, f, m.next);
    return;
  }
  if (f.t >= m.windup + m.active + m.recovery) setState(f, 'idle');
}

export type BlowResult = 'miss' | 'block' | 'remedy' | 'hit' | 'down';

/**
 * A blow reaches a target. A guard facing the blow blocks it; a guard tapped
 * just before the blow applies the remedy, which stuns the attacker and opens
 * him to a doubled strike.
 */
export function receiveBlow(
  world: World,
  attacker: Fighter,
  target: Fighter,
  m: MoveDef,
  doubled: boolean,
): BlowResult {
  if (target.state === 'down' || target.invulnTicks > 0) return 'miss';
  const facing = (attacker.x - target.x) * target.face >= -GUARD_BEHIND;
  if (target.state === 'guard' && facing) {
    if (target.remedyTicks > 0) {
      setState(attacker, 'stun', m.remedyStun);
      attacker.vx = target.face * PLAYER.remedyPush;
      target.remedyTicks = 0;
      target.openingTicks = PLAYER.openingTicks;
      world.hitstop = HITSTOP.remedy;
      world.events.push({ type: 'remedy', attacker: attacker.id, defender: target.id, move: m.id });
      return 'remedy';
    }
    target.vx = -target.face * PLAYER.blockPush;
    world.hitstop = HITSTOP.block;
    world.events.push({ type: 'block', attacker: attacker.id, defender: target.id });
    return 'block';
  }

  const isPlayer = target.id === world.playerId;
  const heavy = m.heavy || doubled;
  const damage = m.damage * (doubled ? PLAYER.openingDamage : 1);
  const knockback = m.knockback * (doubled ? PLAYER.openingKnockback : 1);
  const dir = Math.sign(target.x - attacker.x) || attacker.face;
  target.flashTicks = 6;
  world.hitstop = isPlayer ? HITSTOP.hurt : heavy ? HITSTOP.heavy : HITSTOP.light;
  world.events.push({ type: 'hit', attacker: attacker.id, target: target.id, damage, heavy });

  if (FIGHTERS[target.kind].anchored) return 'hit';

  target.hp = Math.max(0, target.hp - damage);
  if (target.hp <= 0) {
    // no flying: he staggers a step and collapses where he stands (a launched one falls first)
    setState(target, 'down');
    target.vx = dir * TARGET.downPush;
    world.events.push({ type: 'down', fighter: target.id });
    return 'down';
  }
  target.vx = dir * knockback;
  if (m.launch > 0) {
    target.vz = m.launch;
    target.z = Math.max(target.z, 0.01);
  }
  if (isPlayer) {
    setState(target, 'hurt', PLAYER.hurtTicks);
    target.invulnTicks = PLAYER.invulnTicks;
  } else {
    setState(target, 'hurt', heavy ? TARGET.hurtHeavy : TARGET.hurtLight);
  }
  return 'hit';
}
