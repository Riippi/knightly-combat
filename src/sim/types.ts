import type { FighterKind, Team } from '../data/fighters';
import type { MoveDef, MoveId } from '../data/moves';

export type FighterState = 'idle' | 'walk' | 'guard' | 'attack' | 'hurt' | 'stun' | 'down';
export type Facing = 1 | -1;

export interface Attack {
  readonly move: MoveDef;
  /** Fighters this attack has already struck. */
  readonly struck: Set<number>;
  /** Started during an opening: double damage. */
  readonly doubled: boolean;
}

export interface Fighter {
  readonly id: number;
  readonly kind: FighterKind;
  readonly team: Team;
  /** x along the stage, y the depth lane (where the feet are), z height above the ground. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  face: Facing;
  hp: number;
  readonly maxHp: number;
  state: FighterState;
  /** Ticks spent in the current state. */
  t: number;
  /** How long a hurt or stun state lasts. */
  stateTicks: number;
  attack: Attack | null;
  buffer: 'cut' | 'thrust' | null;
  bufferTicks: number;
  remedyTicks: number;
  openingTicks: number;
  invulnTicks: number;
  flashTicks: number;
  walkTicks: number;
  /** Ticks before an AI fighter may swing again. */
  cooldown: number;
  /** AI: one of the nearest few allowed to close in and swing (the crowd rule). */
  engaged: boolean;
  /** AI: this fighter's own offset up or down the ground from the player's lane. */
  laneOffset: number;
  /** AI: how much farther than the others this one waits while not engaged. */
  holdBack: number;
}

/** One tick of player intent, already mapped from keyboard or gamepad. */
export interface Actions {
  moveX: -1 | 0 | 1;
  moveY: -1 | 0 | 1;
  /** Edge: pressed this tick. */
  cut: boolean;
  thrust: boolean;
  guardPressed: boolean;
  /** Level: held down. */
  guardHeld: boolean;
}

export const NO_ACTIONS: Readonly<Actions> = {
  moveX: 0,
  moveY: 0,
  cut: false,
  thrust: false,
  guardPressed: false,
  guardHeld: false,
};

/** What happened, for the renderer and audio. The simulation never reads these. */
export type SimEvent =
  | { type: 'strike'; fighter: number; move: MoveId; doubled: boolean }
  | { type: 'swing'; fighter: number; move: MoveId }
  | { type: 'hit'; attacker: number; target: number; damage: number; heavy: boolean }
  | { type: 'block'; attacker: number; defender: number }
  | { type: 'remedy'; attacker: number; defender: number; move: MoveId }
  | { type: 'down'; fighter: number }
  | { type: 'land'; fighter: number; hard: boolean };

export interface World {
  tick: number;
  /** While above zero the simulation is frozen. */
  hitstop: number;
  fighters: Fighter[];
  playerId: number;
  events: SimEvent[];
  nextId: number;
  /** Seeded random state: the same seed and inputs always play out the same. */
  rng: number;
}
