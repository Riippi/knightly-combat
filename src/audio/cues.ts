import { FIGHTERS } from '../data/fighters';
import type { SoundId } from '../data/sounds';
import type { SimEvent, World } from '../sim/types';
import { getFighter } from '../sim/world';

/**
 * Which sound each simulation event makes, as in the demo. Pure, so it is
 * tested without a browser; the Sfx player turns the ids into sound.
 */
export function cueFor(e: SimEvent, world: World): SoundId | null {
  switch (e.type) {
    case 'swing': {
      // blades sing, sticks and forks only whoosh
      const f = getFighter(world, e.fighter);
      const blade = f && (f.id === world.playerId || FIGHTERS[f.kind].ai === 'master');
      return blade ? 'swing' : 'whoosh';
    }
    case 'hit':
      return e.target === world.playerId ? 'hurt' : 'hit';
    case 'block':
      return 'block';
    case 'remedy':
    case 'beaten':
      return 'remedy';
    case 'down':
      return 'fall';
    case 'land':
      return e.hard && e.fighter !== world.playerId ? 'thud' : null;
    case 'throw':
      return 'throw';
    case 'wave':
      return 'wave';
    case 'victory':
      return 'win';
    default:
      return null;
  }
}
