import { S } from '../sim/constants';
import type { MoveId } from './moves';

export type FighterKind = 'scholar' | 'stick' | 'pell';
export type Team = 'noble' | 'peasant';

export interface FighterDef {
  readonly kind: FighterKind;
  readonly team: Team;
  readonly maxHp: number;
  /** A training post: takes blows, never moves, never falls. */
  readonly anchored: boolean;
  /** The strike this fighter uses when it attacks on its own. */
  readonly strike: MoveId | null;
}

export const FIGHTERS: Readonly<Record<FighterKind, FighterDef>> = {
  scholar: { kind: 'scholar', team: 'noble', maxHp: 12, anchored: false, strike: null },
  stick: { kind: 'stick', team: 'peasant', maxHp: 3, anchored: false, strike: 'colpoDiVillano' },
  pell: { kind: 'pell', team: 'peasant', maxHp: Number.POSITIVE_INFINITY, anchored: true, strike: null },
};

/** The player's tuning, from the demo. */
export const PLAYER = {
  walkSpeed: 2,
  laneSpeed: 1,
  /** A cut or thrust pressed during another move is remembered this many ticks. */
  inputBuffer: 10,
  /** Ticks after a guard tap in which an incoming blow is remedied rather than blocked. */
  remedyWindow: 10,
  /** Ticks after a remedy in which the next strike is doubled. */
  openingTicks: 100,
  openingDamage: 2,
  openingKnockback: 1.3,
  hurtTicks: 18,
  invulnTicks: 50,
  blockPush: 1.6 * S,
  /** How far the remedied attacker is pushed back, px per tick. */
  remedyPush: 1.5 * S,
  cut: 'fendente' as MoveId,
  thrust: 'punta' as MoveId,
} as const;

/** Ticks the hurt target stays hurt, and how a felled target collapses. */
export const TARGET = {
  hurtLight: 18,
  hurtHeavy: 26,
  /** A felled fighter staggers a step from the blow (px per tick) and collapses where he stands. */
  downPush: 0.6 * S,
  /** Collapse timeline, ticks after the fatal blow: on his knees, slumped forward, lying face down. */
  collapse: { kneel: 10, slump: 18, lie: 28 },
} as const;

/** Ticks the whole simulation freezes on impact. */
export const HITSTOP = {
  light: 4,
  heavy: 7,
  hurt: 5,
  block: 3,
  remedy: 10,
} as const;
