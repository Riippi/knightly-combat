import { ROCK } from '../data/fighters';
import { receiveRock } from './combat';
import type { Projectile, World } from './types';
import { getPlayer } from './world';

/** Rocks in flight: they arc, strike the player if they meet him, and are gone when they land. */
export function updateRocks(world: World): void {
  const player = getPlayer(world);
  const flying: Projectile[] = [];
  for (const r of world.projectiles) {
    r.x += r.vx;
    r.y += r.vy;
    r.z += r.vz;
    r.vz -= ROCK.gravity;
    let gone = false;
    const meets =
      Math.abs(r.x - player.x) < ROCK.hitX &&
      Math.abs(r.y - player.y) < ROCK.hitY &&
      r.z > ROCK.hitLow &&
      r.z < ROCK.hitHigh;
    if (!r.harmless && meets) {
      const result = receiveRock(world, r, player);
      if (result === 'hit' || result === 'down') gone = true;
    }
    if (r.z <= 0) {
      gone = true;
      world.events.push({ type: 'rockLanded', x: r.x, y: r.y });
    }
    if (!gone) flying.push(r);
  }
  world.projectiles = flying;
}
