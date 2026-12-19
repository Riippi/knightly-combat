import {
  FIGHTERS,
  type FighterKind,
  MASTER_AI,
  PEASANT_AI,
  PLAYER,
  TARGET,
  THROWER_AI,
} from '../data/fighters';
import { STAGE } from '../data/stage';
import { assignAttackers, keepApart, updateMaster, updatePeasant, updateThrower } from './ai';
import { setState, startAttack, updateAttack } from './combat';
import { AIR_FRICTION, GRAVITY, GROUND_FRICTION, GROUND_MAX_Y, GROUND_MIN_Y, S, SCREEN_W } from './constants';
import { random, spread } from './random';
import { updateRocks } from './rocks';
import type { Actions, Facing, Fighter, SimEvent, World } from './types';
import { updateWaves } from './waves';

export function createWorld(seed = 1): World {
  return {
    tick: 0,
    hitstop: 0,
    fighters: [],
    playerId: -1,
    events: [],
    nextId: 1,
    rng: seed >>> 0,
    projectiles: [],
    viewX: 0,
    waves: null,
  };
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
    engaged: false,
    laneOffset: 0,
    holdBack: 0,
    guardCooldown: 0,
    guardNext: false,
    wantDistance: 0,
  };
  if (def.ai === 'master') {
    f.cooldown = spread(world, MASTER_AI.firstCooldown);
    f.wantDistance = spread(world, MASTER_AI.distance);
  } else if (def.ai) {
    f.cooldown = spread(world, def.ai === 'thrower' ? THROWER_AI.firstCooldown : PEASANT_AI.firstCooldown);
    f.laneOffset = (random(world) - 0.5) * PEASANT_AI.laneSpread;
    f.holdBack = random(world) * PEASANT_AI.holdSpread;
  }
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
    if (f.guardCooldown > 0) f.guardCooldown--;
  }
  const player = getPlayer(world);
  updatePlayer(world, player, actions);
  assignAttackers(world, player);
  for (const f of world.fighters) {
    if (f !== player) updateOther(world, f, player);
  }
  updateRocks(world);
  keepApart(world);
  for (const f of world.fighters) physics(world, f);
  updateWaves(world);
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
      // planted, but he may turn to cover his other side; a turn opens no new remedy window
      if (!a.guardHeld) setState(p, 'idle');
      else if (a.moveX) p.face = a.moveX;
      return;
    case 'attack':
      updateAttack(world, p);
      return;
    default:
      break;
  }

  if (a.guardHeld || a.guardPressed) {
    setState(p, 'guard');
    if (a.moveX) p.face = a.moveX;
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

/** Fighters other than the player: their states run out, and AI fighters think. */
function updateOther(world: World, f: Fighter, player: Fighter): void {
  switch (f.state) {
    case 'down':
      return;
    case 'hurt':
    case 'stun':
      if (f.t >= f.stateTicks) setState(f, 'idle');
      return;
    case 'guard':
      // only the master takes guard on his own; it lasts its time, then he may not again for a while
      if (f.t >= f.stateTicks) {
        setState(f, 'idle');
        f.guardCooldown = MASTER_AI.guardCooldown;
      }
      return;
    default:
      break;
  }
  const ai = FIGHTERS[f.kind].ai;
  if (ai === 'melee') updatePeasant(world, f, player);
  else if (ai === 'thrower') updateThrower(world, f, player);
  else if (ai === 'master') updateMaster(world, f, player);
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
  // the scholar stays inside the view; foes still standing stay near it, the felled lie where they fell
  if (f.state === 'down' && f.id !== world.playerId) return;
  const margin = f.id === world.playerId ? STAGE.playerMargin : -STAGE.foeMargin;
  f.x = Math.min(world.viewX + SCREEN_W - margin, Math.max(world.viewX + margin, f.x));
}
