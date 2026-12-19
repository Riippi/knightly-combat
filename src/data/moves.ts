import { S } from '../sim/constants';

export type MoveId =
  | 'fendente'
  | 'sottano'
  | 'mezzano'
  | 'punta'
  | 'colpoDiVillano'
  | 'pitchforkJab'
  | 'masterFendente'
  | 'masterMezzano'
  | 'masterPunta';

/**
 * A strike. Times are ticks at 60 Hz; distances are px for 64 px figures.
 * Values come from the HTML demo (`demo/index.html`), where distances were
 * written for 26 px figures and multiplied by S.
 */
export interface MoveDef {
  readonly id: MoveId;
  /** Shown as a rubric when the move starts. Every term must be checked against Fiore's text. */
  readonly label: string;
  readonly windup: number;
  readonly active: number;
  readonly recovery: number;
  /** How far in front of the attacker's centre the blow lands. */
  readonly reach: number;
  /** Lane tolerance: how far up or down the ground plane the blow still lands. */
  readonly depth: number;
  readonly damage: number;
  /** Horizontal speed given to the target, px per tick. */
  readonly knockback: number;
  /** Upward speed given to the target, px per tick; 0 keeps it on the ground. */
  readonly launch: number;
  /** Forward step on each active tick. */
  readonly lunge: number;
  /** Heavy blows hold the hitstop longer and keep the target hurt longer. */
  readonly heavy: boolean;
  readonly thrust: boolean;
  /** How many fighters one strike can land on, nearest first. A cut sweeps through all; a point goes into one man. */
  readonly maxTargets: number;
  /** The move a repeated cut chains into once this move's active ticks end. */
  readonly next: MoveId | null;
  /** Ticks the attacker is stunned when the defender applies the remedy to this blow. */
  readonly remedyStun: number;
  /** For the renderer: weapon angle in degrees at the end of the wind-up and at the end of the blow. */
  readonly arc: readonly [number, number];
}

export const MOVES: Readonly<Record<MoveId, MoveDef>> = {
  fendente: {
    id: 'fendente',
    label: 'FENDENTE',
    windup: 9,
    active: 5,
    recovery: 13,
    reach: 30 * S,
    depth: 9,
    damage: 3,
    knockback: 3.2 * S,
    launch: 0,
    lunge: 0.6 * S,
    heavy: false,
    thrust: false,
    maxTargets: Infinity,
    next: 'sottano',
    remedyStun: 75,
    arc: [-140, 45],
  },
  sottano: {
    id: 'sottano',
    label: 'SOTTANO',
    windup: 6,
    active: 5,
    recovery: 12,
    reach: 28 * S,
    depth: 9,
    damage: 2,
    knockback: 1.4 * S,
    launch: 2.4 * S,
    lunge: 0.6 * S,
    heavy: false,
    thrust: false,
    maxTargets: Infinity,
    next: 'mezzano',
    remedyStun: 75,
    arc: [75, -110],
  },
  mezzano: {
    id: 'mezzano',
    label: 'MEZZANO',
    windup: 8,
    active: 6,
    recovery: 18,
    reach: 33 * S,
    depth: 11,
    damage: 3.5,
    knockback: 4.6 * S,
    launch: 1.2 * S,
    lunge: 0.6 * S,
    heavy: true,
    thrust: false,
    maxTargets: Infinity,
    next: null,
    remedyStun: 75,
    arc: [-175, 10],
  },
  punta: {
    id: 'punta',
    label: 'PUNTA',
    windup: 5,
    active: 5,
    recovery: 11,
    reach: 41 * S,
    depth: 6,
    damage: 1.6,
    knockback: 1.8 * S,
    launch: 0,
    lunge: 0.6 * S,
    heavy: false,
    thrust: true,
    maxTargets: 1,
    next: null,
    remedyStun: 75,
    arc: [-6, -2],
  },
  // The peasant's wild blow, long and telegraphed: Fiore's first lesson is its remedy.
  colpoDiVillano: {
    id: 'colpoDiVillano',
    label: 'VILLANO!',
    windup: 30,
    active: 6,
    recovery: 24,
    reach: 21 * S,
    depth: 7,
    damage: 1,
    knockback: 2.2 * S,
    launch: 0,
    lunge: 0,
    heavy: false,
    thrust: false,
    maxTargets: Infinity,
    next: null,
    remedyStun: 95,
    arc: [-165, 45],
  },
  // A peasant's jab with a pitchfork. Fiore has no name for it, so it shows no label in game.
  pitchforkJab: {
    id: 'pitchforkJab',
    label: '',
    windup: 30,
    active: 7,
    recovery: 26,
    reach: 38 * S,
    depth: 6,
    damage: 1.5,
    knockback: 2.4 * S,
    launch: 0,
    lunge: 0,
    heavy: false,
    thrust: true,
    maxTargets: 1,
    next: null,
    remedyStun: 75,
    arc: [-10, -6],
  },
  // Conte Gabella's strikes: the scholar's own fendente, mezzano and punta, slower and harder.
  masterFendente: {
    id: 'masterFendente',
    label: 'FENDENTE',
    windup: 16,
    active: 6,
    recovery: 22,
    reach: 32 * S,
    depth: 8,
    damage: 2,
    knockback: 3 * S,
    launch: 0,
    lunge: 0.5 * S,
    heavy: false,
    thrust: false,
    maxTargets: Infinity,
    next: null,
    remedyStun: 60,
    arc: [-140, 45],
  },
  masterMezzano: {
    id: 'masterMezzano',
    label: 'MEZZANO',
    windup: 13,
    active: 6,
    recovery: 26,
    reach: 34 * S,
    depth: 10,
    damage: 2.5,
    knockback: 4 * S,
    launch: 0,
    lunge: 0.5 * S,
    heavy: false,
    thrust: false,
    maxTargets: Infinity,
    next: null,
    remedyStun: 60,
    arc: [-175, 10],
  },
  masterPunta: {
    id: 'masterPunta',
    label: 'PUNTA',
    windup: 11,
    active: 5,
    recovery: 20,
    reach: 42 * S,
    depth: 6,
    damage: 1.5,
    knockback: 2 * S,
    launch: 0,
    lunge: 0.5 * S,
    heavy: false,
    thrust: true,
    maxTargets: 1,
    next: null,
    remedyStun: 60,
    arc: [-6, -2],
  },
};

export const moveTotal = (m: MoveDef): number => m.windup + m.active + m.recovery;
