import { type Actions, NO_ACTIONS, type SimEvent, type World } from '../src/sim/types';
import { drainEvents, step } from '../src/sim/world';

/** Runs n ticks with the same actions and returns the events they produced. */
export function run(world: World, n: number, actions: Partial<Actions> = {}): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    step(world, { ...NO_ACTIONS, ...actions });
    out.push(...drainEvents(world));
  }
  return out;
}

/** Runs one tick. */
export const tick = (world: World, actions: Partial<Actions> = {}): SimEvent[] => run(world, 1, actions);

export const ofType = <T extends SimEvent['type']>(events: SimEvent[], type: T) =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
