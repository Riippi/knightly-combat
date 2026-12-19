import { FIGHTERS, HITSTOP, MASTER_AI, PLAYER, ROCK, TARGET } from '../data/fighters';
import { MOVES, type MoveDef, type MoveId } from '../data/moves';
import { GUARD_BEHIND, HIT_BEHIND, MAX_HIT_HEIGHT } from './constants';
import { random } from './random';
import type { Fighter, FighterState, Projectile, World } from './types';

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
    const inReach = world.fighters
      .filter((target) => {
        if (target.team === f.team || target.state === 'down' || a.struck.has(target.id)) return false;
        const dx = (target.x - f.x) * f.face;
        const dy = Math.abs(target.y - f.y);
        return dy <= m.depth && dx >= -HIT_BEHIND && dx <= m.reach && target.z < MAX_HIT_HEIGHT;
      })
      .sort((p, q) => Math.abs(p.x - f.x) - Math.abs(q.x - f.x));
    for (const target of inReach) {
      if (a.struck.size >= m.maxTargets) break;
      a.struck.add(target.id);
      receiveBlow(world, f, target, m, a.doubled);
      // a remedy stops the attack where it is
      if (f.state !== 'attack') return;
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

export type BlowResult = 'miss' | 'block' | 'remedy' | 'beaten' | 'hit' | 'down';

/** Whether `target` faces a blow coming from x, with a little slack behind. */
const faces = (target: Fighter, x: number): boolean => (x - target.x) * target.face >= -GUARD_BEHIND;

/**
 * A blow reaches a target. The player's guard facing the blow blocks it; a
 * guard tapped just before the blow applies the remedy, which stuns the
 * attacker and opens him to a doubled strike. A master's guard beats the blow
 * aside and stuns the attacker instead.
 */
export function receiveBlow(
  world: World,
  attacker: Fighter,
  target: Fighter,
  m: MoveDef,
  doubled: boolean,
): BlowResult {
  if (target.state === 'down' || target.invulnTicks > 0) return 'miss';
  const isPlayer = target.id === world.playerId;
  if (target.state === 'guard' && faces(target, attacker.x)) {
    if (!isPlayer) {
      setState(attacker, 'stun', MASTER_AI.beatStun);
      attacker.vx = -attacker.face * MASTER_AI.beatPush;
      setState(target, 'idle');
      target.cooldown = 0;
      target.guardCooldown = MASTER_AI.beatCooldown;
      world.hitstop = HITSTOP.beaten;
      world.events.push({ type: 'beaten', attacker: attacker.id, defender: target.id });
      return 'beaten';
    }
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
  const heavy = m.heavy || doubled;
  const damage = m.damage * (doubled ? PLAYER.openingDamage : 1);
  const knockback = m.knockback * (doubled ? PLAYER.openingKnockback : 1);
  const dir = Math.sign(target.x - attacker.x) || attacker.face;
  return applyHit(world, attacker.id, target, { damage, knockback, launch: m.launch, heavy, dir });
}

/**
 * A rock reaches a fighter. A guard facing it turns it, and it bounces back
 * harmless; there is no remedy against a rock.
 */
export function receiveRock(world: World, rock: Projectile, target: Fighter): BlowResult {
  if (target.state === 'down' || target.invulnTicks > 0) return 'miss';
  if (target.state === 'guard' && faces(target, rock.x)) {
    target.vx = -target.face * ROCK.blockPush;
    rock.harmless = true;
    rock.vx *= -ROCK.bounceBack;
    rock.vy = 0;
    rock.vz = ROCK.bounceRise;
    world.hitstop = HITSTOP.block;
    world.events.push({ type: 'block', attacker: rock.owner, defender: target.id });
    return 'block';
  }
  const dir = rock.vx > 0 ? 1 : -1;
  return applyHit(world, rock.owner, target, {
    damage: ROCK.damage,
    knockback: ROCK.knockback,
    launch: 0,
    heavy: false,
    dir,
  });
}

interface Blow {
  readonly damage: number;
  readonly knockback: number;
  readonly launch: number;
  readonly heavy: boolean;
  /** The way the blow pushes him along the stage. */
  readonly dir: number;
}

/** A blow that got through: damage, knockback, and hurt or down. */
function applyHit(world: World, attackerId: number, target: Fighter, b: Blow): BlowResult {
  const def = FIGHTERS[target.kind];
  const isPlayer = target.id === world.playerId;
  target.flashTicks = 6;
  world.hitstop = isPlayer ? HITSTOP.hurt : b.heavy ? HITSTOP.heavy : HITSTOP.light;
  world.events.push({
    type: 'hit',
    attacker: attackerId,
    target: target.id,
    damage: b.damage,
    heavy: b.heavy,
  });

  if (def.anchored) return 'hit';

  target.hp = Math.max(0, target.hp - b.damage);
  if (target.hp <= 0) {
    // no flying: he staggers a step and collapses where he stands (a launched one falls first)
    setState(target, 'down');
    target.vx = b.dir * TARGET.downPush;
    world.events.push({ type: 'down', fighter: target.id });
    return 'down';
  }
  target.vx = b.dir * b.knockback * def.knockbackTaken;
  if (b.launch > 0 && def.launchable) {
    target.vz = b.launch;
    target.z = Math.max(target.z, 0.01);
  }
  if (isPlayer) {
    setState(target, 'hurt', PLAYER.hurtTicks);
    target.invulnTicks = PLAYER.invulnTicks;
  } else {
    setState(target, 'hurt', def.hurtTicks[b.heavy ? 1 : 0]);
    // a master struck may take guard as soon as he recovers
    if (def.ai === 'master' && target.guardCooldown <= 0 && random(world) < MASTER_AI.guardAfterHurtChance) {
      target.guardNext = true;
    }
  }
  return 'hit';
}
