import { FIGHTERS, type FighterKind, PLAYER, TARGET } from '../data/fighters';
import { MOVES } from '../data/moves';
import { setState, startAttack, updateAttack } from './combat';
import { AIR_FRICTION, GRAVITY, GROUND_FRICTION, GROUND_MAX_Y, GROUND_MIN_Y, S, SCREEN_W } from './constants';
import type { Actions, Facing, Fighter, FighterState, SimEvent, World } from './types';

export function createWorld(): World {
  return { tick: 0, hitstop: 0, fighters: [], playerId: -1, events: [], nextId: 1 };
}

export function addFighter(world: World, kind: FighterKind, x: number, y: number, face: Facing = 1): Fighter {
  const def = FIGHTERS[kind];
  const f: Fighter = {
    id: world.nextId++,
    kind,
    team: def.team,
    x,
    y,
    z: 0,
    vx: 0,
    vz: 0,
    face,
    hp: def.maxHp,
    maxHp: def.maxHp,
    state: 'idle',
    t: 0,
    stateTicks: 0,
    attack: null,
    buffer: null,
    bufferTicks: 0,
    remedyTicks: 0,
    openingTicks: 0,
    invulnTicks: 0,
    flashTicks: 0,
    walkTicks: 0,
    cooldown: 0,
  };
  world.fighters.push(f);
  if (kind === 'scholar' && world.playerId < 0) world.playerId = f.id;
  return f;
}

export function getPlayer(world: World): Fighter {
  const p = world.fighters.find((f) => f.id === world.playerId);
  if (!p) throw new Error('the world has no player');
  return p;
}

export function getFighter(world: World, id: number): Fighter | undefined {
  return world.fighters.find((f) => f.id === id);
}

/** Hands the renderer everything that happened since the last call. */
export function drainEvents(world: World): SimEvent[] {
  const events = world.events;
  world.events = [];
  return events;
}

/** Advances the world by one tick at 60 Hz. */
export function step(world: World, actions: Actions): void {
  world.tick++;
  if (world.hitstop > 0) {
    world.hitstop--;
    return;
  }
  for (const f of world.fighters) {
    f.t++;
    if (f.invulnTicks > 0) f.invulnTicks--;
    if (f.flashTicks > 0) f.flashTicks--;
    if (f.remedyTicks > 0) f.remedyTicks--;
    if (f.openingTicks > 0) f.openingTicks--;
    if (f.cooldown > 0) f.cooldown--;
  }
  const player = getPlayer(world);
  updatePlayer(world, player, actions);
  for (const f of world.fighters) {
    if (f !== player) updateOther(world, f);
  }
  for (const f of world.fighters) physics(world, f);
}

function updatePlayer(world: World, p: Fighter, a: Actions): void {
  if (a.cut) {
    p.buffer = 'cut';
    p.bufferTicks = PLAYER.inputBuffer;
  } else if (a.thrust) {
    p.buffer = 'thrust';
    p.bufferTicks = PLAYER.inputBuffer;
  } else if (p.bufferTicks > 0 && --p.bufferTicks === 0) {
    p.buffer = null;
  }

  switch (p.state) {
    case 'down':
      return;
    case 'hurt':
    case 'stun':
      if (p.t >= p.stateTicks) setState(p, 'idle');
      return;
    case 'guard':
      if (!a.guardHeld) setState(p, 'idle');
      return;
    case 'attack':
      updateAttack(world, p);
      return;
    default:
      break;
  }

  if (a.guardHeld || a.guardPressed) {
    setState(p, 'guard');
    if (a.guardPressed) p.remedyTicks = PLAYER.remedyWindow;
    return;
  }
  if (p.buffer) {
    const move = p.buffer === 'cut' ? PLAYER.cut : PLAYER.thrust;
    p.buffer = null;
    p.bufferTicks = 0;
    startAttack(world, p, move);
    return;
  }
  if (a.moveX || a.moveY) {
    p.x += a.moveX * PLAYER.walkSpeed;
    p.y += a.moveY * PLAYER.laneSpeed;
    if (a.moveX) p.face = a.moveX;
    if (p.state !== 'walk') setState(p, 'walk');
    p.walkTicks++;
  } else if (p.state !== 'idle') {
    setState(p, 'idle');
  }
}

/**
 * Fighters other than the player. Peasant AI arrives with the stick peasant
 * port; for now a peasant only drills: it turns to the player and swings its
 * strike whenever the player stands in reach.
 */
function updateOther(world: World, f: Fighter): void {
  switch (f.state) {
    case 'down':
      return;
    case 'hurt':
    case 'stun':
      if (f.t >= f.stateTicks) setState(f, 'idle');
      return;
    case 'attack':
      updateAttack(world, f);
      // updateAttack may have ended the attack
      if ((f.state as FighterState) === 'idle') f.cooldown = 60;
      return;
    default:
      break;
  }
  const strike = FIGHTERS[f.kind].strike;
  if (!strike) return;
  const p = getPlayer(world);
  if (p.state === 'down') return;
  const dx = p.x - f.x;
  if (Math.abs(dx) > 2) f.face = dx > 0 ? 1 : -1;
  const m = MOVES[strike];
  if (f.cooldown <= 0 && Math.abs(dx) <= m.reach && Math.abs(p.y - f.y) < m.depth) {
    startAttack(world, f, strike);
  }
}

function physics(world: World, f: Fighter): void {
  if (FIGHTERS[f.kind].anchored) {
    f.vx = 0;
    return;
  }
  f.x += f.vx;
  if (f.z > 0 || f.vz > 0) {
    f.z += f.vz;
    f.vz -= GRAVITY;
    f.vx *= AIR_FRICTION;
    if (f.z <= 0) {
      world.events.push({ type: 'land', fighter: f.id, hard: f.vz < -1.8 * S });
      f.z = 0;
      f.vz = 0;
      // felled in the air: he lands already slumped and goes straight to lying down
      if (f.state === 'down') f.t = Math.max(f.t, TARGET.collapse.slump);
    }
  } else {
    f.vx *= GROUND_FRICTION;
  }
  if (Math.abs(f.vx) < 0.05) f.vx = 0;
  f.y = Math.min(GROUND_MAX_Y, Math.max(GROUND_MIN_Y, f.y));
  const margin = f.id === world.playerId ? 16 : -50;
  f.x = Math.min(SCREEN_W - margin, Math.max(margin, f.x));
}
