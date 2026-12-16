import { FIGHTERS, type FighterKind } from '../data/fighters';
import { WAVE_TIMING, WAVES } from '../data/waves';
import { GROUND_MAX_Y, GROUND_MIN_Y, SCREEN_W } from './constants';
import { random } from './random';
import type { World } from './types';
import { addFighter, getPlayer } from './world';

/**
 * The village's waves, from src/data/waves.ts: each wave's fighters walk in
 * one by one from alternating edges; once all of them are down the next wave
 * begins, and after the last one the scholar has won. Felled foes are carried
 * off after a while.
 */

/** Starts the waves, from the first or (for testing) from wave `from`. */
export function startWaves(world: World, from = 0): void {
  world.waves = { index: -1, queue: [], spawnTicks: 0, clearTicks: 0, spawns: 0, won: false };
  beginWave(world, Math.min(Math.max(0, from), WAVES.length - 1));
}

function beginWave(world: World, index: number): void {
  const run = world.waves;
  const wave = WAVES[index];
  if (!run || !wave) return;
  run.index = index;
  run.queue = [...wave.spawn];
  run.spawnTicks = WAVE_TIMING.firstSpawn;
  run.clearTicks = 0;
  world.events.push({ type: 'wave', index });
}

function spawn(world: World, kind: FighterKind): void {
  const run = world.waves;
  if (!run) return;
  let f: ReturnType<typeof addFighter>;
  if (FIGHTERS[kind].ai === 'master') {
    // the master walks in alone from the right, on the middle of the ground
    f = addFighter(world, kind, SCREEN_W + 30, (GROUND_MIN_Y + GROUND_MAX_Y) / 2, -1);
  } else {
    const left = run.spawns++ % 2 === 0;
    const y = GROUND_MIN_Y + 6 + random(world) * (GROUND_MAX_Y - GROUND_MIN_Y - 10);
    f = addFighter(world, kind, left ? -30 : SCREEN_W + 30, y, left ? 1 : -1);
  }
  world.events.push({ type: 'spawn', fighter: f.id });
}

/** One tick of the waves; runs after the fight has moved. */
export function updateWaves(world: World): void {
  const run = world.waves;
  if (!run) return;
  const player = getPlayer(world);
  world.fighters = world.fighters.filter(
    (f) => f === player || f.state !== 'down' || f.z > 0 || f.t < WAVE_TIMING.carryOff,
  );
  if (run.won || player.state === 'down') return;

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
    beginWave(world, run.index + 1);
  } else {
    run.won = true;
    world.events.push({ type: 'victory' });
  }
}
