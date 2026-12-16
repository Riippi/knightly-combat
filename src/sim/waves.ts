import { FIGHTERS, type FighterKind } from '../data/fighters';
import { STAGE } from '../data/stage';
import { WAVE_TIMING, WAVES } from '../data/waves';
import { GROUND_MAX_Y, GROUND_MIN_Y, SCREEN_W } from './constants';
import { random } from './random';
import type { World } from './types';
import { addFighter, getPlayer } from './world';

/**
 * The street's fights, from src/data/waves.ts. Each fight happens where its
 * wave says: the view locks there and the wave's fighters walk in one by one
 * from alternating edges of the view. Once all are down the view is free and
 * follows the scholar on to the next fight; after the last one he has won.
 * Felled foes are carried off after a while.
 */

/** Starts the street, at the first fight or (for testing) at fight `from`, the scholar moved along with the view. */
export function startWaves(world: World, from = 0): void {
  const index = Math.min(Math.max(0, from), WAVES.length - 1);
  world.waves = { index: -1, queue: [], spawnTicks: 0, clearTicks: 0, spawns: 0, phase: 'fight', won: false };
  const at = WAVES[index]?.at ?? 0;
  const player = world.fighters.find((f) => f.id === world.playerId);
  if (player) player.x += at - world.viewX;
  world.viewX = at;
  beginWave(world, index);
}

function beginWave(world: World, index: number): void {
  const run = world.waves;
  const wave = WAVES[index];
  if (!run || !wave) return;
  run.index = index;
  run.queue = [...wave.spawn];
  run.spawnTicks = WAVE_TIMING.firstSpawn;
  run.clearTicks = 0;
  run.phase = 'fight';
  world.viewX = wave.at;
  world.events.push({ type: 'wave', index });
}

function spawn(world: World, kind: FighterKind): void {
  const run = world.waves;
  if (!run) return;
  const left = world.viewX - 30;
  const right = world.viewX + SCREEN_W + 30;
  let f: ReturnType<typeof addFighter>;
  if (FIGHTERS[kind].ai === 'master') {
    // the master walks in alone from the right, on the middle of the ground
    f = addFighter(world, kind, right, (GROUND_MIN_Y + GROUND_MAX_Y) / 2, -1);
  } else {
    const fromLeft = run.spawns++ % 2 === 0;
    const y = GROUND_MIN_Y + 6 + random(world) * (GROUND_MAX_Y - GROUND_MIN_Y - 10);
    f = addFighter(world, kind, fromLeft ? left : right, y, fromLeft ? 1 : -1);
  }
  world.events.push({ type: 'spawn', fighter: f.id });
}

/** One tick of the street; runs after the fight has moved. */
export function updateWaves(world: World): void {
  const run = world.waves;
  if (!run) return;
  const player = getPlayer(world);
  world.fighters = world.fighters.filter(
    (f) => f === player || f.state !== 'down' || f.z > 0 || f.t < WAVE_TIMING.carryOff,
  );
  if (run.won || player.state === 'down') return;

  if (run.phase === 'onward') {
    // the view follows the scholar forward only, and stops where the next fight is
    const next = WAVES[run.index + 1];
    if (!next) return;
    const want = player.x - SCREEN_W * STAGE.follow;
    world.viewX = Math.min(next.at, Math.max(world.viewX, want));
    if (world.viewX >= next.at) beginWave(world, run.index + 1);
    return;
  }

  if (run.queue.length > 0) {
    if (--run.spawnTicks <= 0) {
      const next = run.queue.shift();
      if (next) spawn(world, next);
      run.spawnTicks = WAVE_TIMING.spawnGap;
    }
    return;
  }
  if (world.fighters.some((f) => f.team !== player.team && f.state !== 'down')) return;
  if (++run.clearTicks < WAVE_TIMING.clearPause) return;
  if (run.index + 1 < WAVES.length) {
    run.phase = 'onward';
    world.events.push({ type: 'onward' });
  } else {
    run.won = true;
    world.events.push({ type: 'victory' });
  }
}
