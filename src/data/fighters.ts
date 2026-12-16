import { S } from '../sim/constants';
import type { MoveId } from './moves';

export type FighterKind = 'scholar' | 'stick' | 'fork' | 'rock' | 'gabella' | 'pell';
/** Which side of the fight: blows only land on the other side. Conte Gabella is a noble, but a foe. */
export type Team = 'scholar' | 'foe';

/**
 * How the simulation moves a fighter: 'melee' closes in and swings (the crowd
 * rule applies), 'thrower' keeps its distance and throws rocks, 'master' is
 * Conte Gabella, null stands still or is the player.
 */
export type AiKind = 'melee' | 'thrower' | 'master' | null;

export interface FighterDef {
  readonly kind: FighterKind;
  readonly team: Team;
  /** The name shown in game. */
  readonly name: string;
  readonly maxHp: number;
  /** A training post: takes blows, never moves, never falls. */
  readonly anchored: boolean;
  /** The strike a melee fighter uses when it attacks on its own. */
  readonly strike: MoveId | null;
  readonly ai: AiKind;
  /** Walking speed along the stage, px per tick. */
  readonly speed: number;
  /** Share of a blow's knockback this fighter takes; a master stands his ground. */
  readonly knockbackTaken: number;
  /** Whether rising blows lift him off his feet. */
  readonly launchable: boolean;
  /** Ticks he stays hurt after a light and a heavy blow. */
  readonly hurtTicks: readonly [number, number];
}

const peasant = {
  team: 'foe',
  anchored: false,
  knockbackTaken: 1,
  launchable: true,
  hurtTicks: [18, 26],
} as const;

export const FIGHTERS: Readonly<Record<FighterKind, FighterDef>> = {
  scholar: {
    kind: 'scholar',
    team: 'scholar',
    name: 'SER FIORELLO',
    maxHp: 12,
    anchored: false,
    strike: null,
    ai: null,
    speed: 2,
    knockbackTaken: 1,
    launchable: true,
    hurtTicks: [18, 18],
  },
  stick: {
    ...peasant,
    kind: 'stick',
    name: 'VILLANO',
    maxHp: 3,
    strike: 'colpoDiVillano',
    ai: 'melee',
    speed: 0.8,
  },
  fork: {
    ...peasant,
    kind: 'fork',
    name: 'VILLANO',
    maxHp: 4,
    strike: 'pitchforkJab',
    ai: 'melee',
    speed: 0.7,
  },
  rock: { ...peasant, kind: 'rock', name: 'VILLANO', maxHp: 2, strike: null, ai: 'thrower', speed: 0.9 },
  gabella: {
    kind: 'gabella',
    team: 'foe',
    name: 'CONTE GABELLA',
    maxHp: 30,
    anchored: false,
    strike: null,
    ai: 'master',
    speed: 1.3,
    knockbackTaken: 0.45,
    launchable: false,
    hurtTicks: [12, 12],
  },
  pell: {
    kind: 'pell',
    team: 'foe',
    name: 'PELL',
    maxHp: Number.POSITIVE_INFINITY,
    anchored: true,
    strike: null,
    ai: null,
    speed: 0,
    knockbackTaken: 0,
    launchable: false,
    hurtTicks: [0, 0],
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
  laneSpread: 40,
  /**
   * His spot stays this far inside the screen: when it would fall beyond the
   * edge he takes the other side of the player, so the crowd stays in view.
   */
  standMargin: 20,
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

/** The rock thrower keeps his distance and lobs rocks, ported from the demo's throwerAI. */
export const THROWER_AI = {
  /** He stands this far from the player, on whichever side keeps him on screen. */
  standDistance: 130,
  /** He throws only from this far, up to throwMax, and with the player nearly in his lane. */
  throwMin: 70,
  throwMax: 200,
  throwDepth: 6,
  /** Keeps this far inside the screen edges while he walks, and throws only this far inside. */
  screenMargin: 20,
  throwEdge: 10,
  /** Engaged throwers keep this share of their lane offset. */
  laneShare: 0.15,
  /** The rock leaves his hand on this tick of the throw; the throw lasts throwTicks. */
  releaseTick: 20,
  throwTicks: 36,
  firstCooldown: [50, 60] as const,
  cooldown: [100, 80] as const,
} as const;

/** A thrown rock. It can be blocked but not remedied: there is no blade to beat aside. */
export const ROCK = {
  /** Released this far in front of the thrower, at this height. */
  handForward: 15,
  handHeight: 20 * S,
  /** Ticks in the air to reach where the player stood when it left the hand. */
  flightTicks: 36,
  rise: 1.11 * S,
  gravity: 0.08 * S,
  damage: 1,
  knockback: 1.5 * S,
  /** It strikes a fighter within this box, between these heights. */
  hitX: 8,
  hitY: 5,
  hitLow: 2 * S,
  hitHigh: 26 * S,
  /** A blocked rock bounces back harmless and pushes the blocker back a little. */
  blockPush: 0.8 * S,
  bounceBack: 0.5,
  bounceRise: 1.4 * S,
} as const;

/**
 * Conte Gabella, ported from the demo's bossAI. He keeps a distance he picks
 * afresh, strikes with the scholar's own cuts and thrust, and stands in guard
 * now and then: a blow into his guard is beaten aside and stuns the scholar.
 */
export const MASTER_AI = {
  /** He picks a new distance from the player every this many ticks. */
  rethink: 90,
  distance: [28 * S, 26 * S] as const,
  screenMargin: 20,
  /** He strikes from this range and in lane; beyond puntaBeyond he thrusts. */
  strikeMin: 8 * S,
  strikeMax: 46 * S,
  strikeDepth: 6,
  puntaBeyond: 36 * S,
  strikes: ['masterFendente', 'masterMezzano', 'masterPunta'] as const satisfies readonly MoveId[],
  firstCooldown: [50, 60] as const,
  cooldown: [30, 50] as const,
  /** Each tick the scholar winds up near him, the chance he takes guard (and below half health). */
  guardChance: 0.05,
  guardChanceHurt: 0.08,
  guardRange: 125,
  guardDepth: 12,
  guardTicks: 26,
  /** After a blow lands, the chance he takes guard at once, and for how long. */
  guardAfterHurtChance: 0.45,
  guardAfterHurtTicks: 40,
  /** Ticks before he takes guard again, after a guard ends and after he beats a blow aside. */
  guardCooldown: 50,
  beatCooldown: 40,
  /** A blow into his guard: the scholar is stunned this long and pushed back. */
  beatStun: 30,
  beatPush: 2 * S,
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

/** How a felled target collapses. (How long a hurt one stays hurt is FighterDef.hurtTicks.) */
export const TARGET = {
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
  /** A blow beaten aside by the master's guard. */
  beaten: 8,
} as const;
