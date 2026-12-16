import type { FighterKind } from './fighters';

/** One wave of the village: a banner and the fighters who walk in, in order. */
export interface WaveDef {
  readonly title: string;
  readonly sub: string;
  readonly spawn: readonly FighterKind[];
  /** The master's wave: he walks in alone from the right, on the middle of the ground. */
  readonly boss: boolean;
}

/** The demo's three chapters and the master, in order. */
export const WAVES: readonly WaveDef[] = [
  {
    title: 'I. THE COLPO DI VILLANO',
    sub: 'PEASANTS SWING WILD. TAP GUARD AS THE BLOW FALLS TO REMEDY IT.',
    spawn: ['stick', 'stick', 'stick'],
    boss: false,
  },
  {
    title: 'II. PEASANT ARTILLERY',
    sub: 'ROCKS. HOLD POSTA DI FINESTRA TO TURN THEM.',
    spawn: ['stick', 'rock', 'stick', 'stick', 'rock'],
    boss: false,
  },
  {
    title: 'III. PITCHFORKS',
    sub: 'THEY OUTREACH YOUR CUTS. THE PUNTA OUTREACHES THEM.',
    spawn: ['stick', 'fork', 'rock', 'fork', 'stick', 'rock'],
    boss: false,
  },
  {
    title: 'CONTE GABELLA, MASTER',
    sub: 'A CROWNED MASTER DISPUTES YOUR RIGHT TO TAX THIS VILLAGE',
    spawn: ['gabella'],
    boss: true,
  },
];

/** Ticks between the moments of a wave. */
export const WAVE_TIMING = {
  /** From a wave's banner to its first fighter. */
  firstSpawn: 70,
  /** Between fighters of the same wave. */
  spawnGap: 50,
  /** From the last foe falling to the next wave's banner (or victory). */
  clearPause: 90,
  /** A felled foe lies this long before he is carried off the field. */
  carryOff: 100,
} as const;
