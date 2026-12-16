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
  /** How the simulation moves it: 'melee' closes in and swings, null stands still or is the player. */
  readonly ai: 'melee' | null;
  /** Walking speed along the stage, px per tick. */
  readonly speed: number;
}

export const FIGHTERS: Readonly<Record<FighterKind, FighterDef>> = {
  scholar: { kind: 'scholar', team: 'noble', maxHp: 12, anchored: false, strike: null, ai: null, speed: 2 },
  stick: {
    kind: 'stick',
    team: 'peasant',
    maxHp: 3,
    anchored: false,
    strike: 'colpoDiVillano',
    ai: 'melee',
    speed: 0.8,
  },
  pell: {
    kind: 'pell',
    team: 'peasant',
    maxHp: Number.POSITIVE_INFINITY,
    anchored: true,
    strike: null,
    ai: null,
    speed: 0,
  },
};

/**
 * How peasants close in and pick their moment, ported from the demo's meleeAI.
 * Distances are px, times ticks; a [base, spread] pair means base plus a
 * seeded random share of spread.
 */
export const PEASANT_AI = {
  /** The crowd rule: only this many peasants, the nearest, close in and swing at once. */
  attackers: 2,
  /** An engaged peasant stands this share of his strike's reach from the player. */
  engagedReach: 0.75,
  /** A waiting peasant stands this far from the player, plus his own share of holdSpread. */
  holdDistance: 100,
  holdSpread: 52,
  /** Each peasant keeps his own lane offset, so a crowd spreads up and down the ground. */
  laneSpread: 28,
  /** Engaged peasants keep this share of their lane offset and step into the player's lane. */
  engagedLane: 0.2,
  /** Walking up or down the ground is slower than along it. */
  laneSpeed: 0.7,
  /** Closer than this he will not swing; he steps back to his distance first. */
  minDistance: 15,
  /** He swings only while standing on screen, never from beyond the frame. */
  screenMargin: 0,
  firstCooldown: [50, 60] as const,
  cooldown: [60, 80] as const,
  /** Peasants closer than this along the stage, and within personalDepth across it, push apart. */
  personalSpace: 22,
  personalDepth: 6,
  push: 0.08,
} as const;

/** The player's tuning, from the demo. */
export const PLAYER = {
  walkSpeed: FIGHTERS.scholar.speed,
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
