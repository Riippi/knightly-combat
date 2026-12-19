import type { FighterKind } from '../data/fighters';
import type { Pt } from './collapse';
import { GOLD, RUBRIC } from './draw';

/** One colour in light, plain and in shade. */
export interface Tone {
  readonly lit: number;
  readonly mid: number;
  readonly shade: number;
}

interface Leg {
  readonly thigh: Tone;
  readonly shin: Tone;
}

/** A head facing right, one letter a pixel; `neck` is the column and row where it sits on the spine. */
interface Head {
  readonly rows: readonly string[];
  readonly neck: Pt;
  readonly colors: Readonly<Record<string, number>>;
}

/**
 * What covers the body: the colour `u` rows down from the collar and `v`
 * columns forward of the spine, or null outside the cloth. The hips are at
 * row 22; what hangs lower is skirt.
 */
type Garment = (u: number, v: number) => number | null;

/** How a figure is dressed and armed. All of them are painted over the same skeleton. */
export interface Look {
  readonly head: Head;
  readonly garment: Garment;
  readonly sleeve: Tone;
  readonly sleeveFar: Tone;
  readonly skin: Tone;
  /** Sleeves rolled to the elbow. */
  readonly rolled: boolean;
  readonly glove: Tone | null;
  /** The glove's cuff, where it has a colour of its own. */
  readonly cuff: number | null;
  readonly legNear: Leg;
  readonly legFar: Leg;
  /** Bands wound round the shins. */
  readonly wraps: number | null;
  readonly footwear: 'boot' | 'shoe' | 'pointed';
  readonly shoe: Tone;
  /** The scholar's badge in Fiore's drawings; a master of the counter wears it with a crown. */
  readonly garter: boolean;
  readonly scabbard: Tone | null;
  readonly weapon: 'sword' | 'stick' | 'fork' | 'rock';
  /** Pommel, grip and cross. */
  readonly hilt: Tone;
  /** The softer line where one part crosses another. */
  readonly seam: number;
}

const tone = (lit: number, mid: number, shade: number): Tone => ({ lit, mid, shade });

export const GOLD_LIT = 0xf0b82c;
export const STEEL = tone(0xf0f4f8, 0xb4bec8, 0x7c8894);
export const WOOD = tone(0xa87c48, 0x835a30, 0x5a3a1e);
const LEATHER = tone(0xa0643a, 0x7e4a28, 0x5a321c);
const SKIN = tone(0xe2a878, 0xd09468, 0xb0744c);

/** Rows of a garment's outline: how far it reaches behind and before the spine, repeated n times. */
const rows = (...runs: ReadonlyArray<readonly [n: number, back: number, fore: number]>) =>
  runs.flatMap(([n, back, fore]) => Array<readonly [number, number]>(n).fill([back, fore]));

const mod = (n: number, m: number) => ((n % m) + m) % m;

// ---------------------------------------------------------------- Ser Fiorello

const BLUE = tone(0x5690cc, 0x3f76b6, 0x2a4f86);
const BLUE_QUILT = 0x2f5c98;
const JACKET = rows(
  [1, 3, 3],
  [1, 5, 5],
  [1, 6, 6],
  [8, 7, 7],
  [3, 7, 6],
  [5, 6, 6],
  [1, 7, 6],
  [2, 7, 7],
  [1, 8, 7],
  [2, 8, 8],
);

/** A blue quilted jacket, buttoned down the front, under a brown belt. */
const jacket: Garment = (u, v) => {
  const row = JACKET[u];
  if (!row || v < -row[0] || v > row[1]) return null;
  if (u === 16 || u === 17) {
    if (v === 3 || v === 4) return STEEL.mid;
    return u === 16 ? LEATHER.lit : LEATHER.shade;
  }
  // the belt's loose end
  if (v === 2 && u > 16 && u < 22) return LEATHER.mid;
  if (v === 4 && u < 16) return u % 4 === 3 ? LEATHER.lit : BLUE.shade;
  if (v === 3 && u < 16 && u % 4 === 3) return LEATHER.lit;
  if (u === 0 || v <= -row[0] + 1) return BLUE.shade;
  if (mod(u + v, 6) === 0 || mod(u - v, 6) === 0) return BLUE_QUILT;
  return v > 0 && u < 12 ? BLUE.lit : BLUE.mid;
};

const RED = tone(0xc4242c, 0xa81e2e, 0x8c1830);
const DARK_RED = tone(0x8c1830, 0x781628, 0x64122a);
const SLATE = tone(0x3c465e, 0x343c52, 0x2a3146);

const SCHOLAR: Look = {
  head: {
    rows: [
      '....hhhhh...',
      '..hhHHhhhhh.',
      '.hhHHhhhHhh.',
      '.hHHhhhHhhh.',
      'hhHhhhhsshh.',
      'hHhhhhsssss.',
      'hhhhhskkskk.',
      'hhHhhsskssk.',
      'hHhhSsssssss',
      'hhhhhssssSs.',
      'hhHhhbbbbbb.',
      '.hHhbbbSSbb.',
      'hhhhSbbbbbb.',
      '.hh.SSbbbb..',
      'hh..SSS.....',
      '.h..........',
    ],
    neck: [5, 14],
    colors: { h: 0x2e2422, H: 0x56473e, b: 0x3a2c28, s: 0xf0ba8c, S: 0xc88058, k: 0x241a18 },
  },
  garment: jacket,
  sleeve: tone(BLUE.mid, BLUE.mid, BLUE.shade),
  sleeveFar: tone(BLUE_QUILT, BLUE_QUILT, BLUE.shade),
  skin: SKIN,
  rolled: false,
  glove: LEATHER,
  cuff: null,
  legNear: { thigh: RED, shin: SLATE },
  legFar: { thigh: DARK_RED, shin: DARK_RED },
  wraps: null,
  footwear: 'boot',
  shoe: LEATHER,
  garter: true,
  scabbard: LEATHER,
  weapon: 'sword',
  hilt: tone(STEEL.mid, LEATHER.mid, STEEL.shade),
  seam: 0x1c2740,
};

// --------------------------------------------------------------- Conte Gabella

const CRIMSON = tone(0xb03430, 0x8e2428, 0x64161e);
const ERMINE = tone(0xf6efdf, 0xe4d8c0, 0xc0ae92);
const DOUBLET = rows(
  [1, 4, 4],
  [1, 7, 7],
  [3, 8, 8],
  [7, 7, 7],
  [6, 6, 6],
  [1, 7, 6],
  [1, 7, 7],
  [2, 8, 8],
  [3, 9, 8],
  [1, 9, 8],
);

/** Crimson brocade under an ermine collar: a man who has collected every tax. */
const doublet: Garment = (u, v) => {
  const row = DOUBLET[u];
  if (!row || v < -row[0] || v > row[1]) return null;
  // the collar, flecked with black tails
  if (u < 5) {
    if ((u === 2 && mod(v, 5) === 1) || (u === 4 && mod(v, 5) === 3)) return 0x2a2024;
    return v < -row[0] + 2 || u === 4 ? ERMINE.mid : ERMINE.lit;
  }
  if (u === 17 || u === 18) {
    if (v === 3 || v === 4) return RUBRIC;
    return u === 17 ? GOLD_LIT : GOLD;
  }
  // a dagged hem, edged with gold
  if (u === DOUBLET.length - 1) return mod(v, 3) === 0 ? null : GOLD;
  if (v === 4 && u < 17) return u % 3 === 1 ? GOLD_LIT : CRIMSON.shade;
  if (v <= -row[0] + 1) return CRIMSON.shade;
  // gold sprigs woven in staggered rows
  if (u % 4 === 0 && mod(v + (u % 8 === 0 ? 0 : 3), 6) === 1) return GOLD;
  return v > 0 && u < 14 ? CRIMSON.lit : CRIMSON.mid;
};

const SABLE = tone(0x4c4250, 0x3a323e, 0x28222c);
const OCHRE = tone(0xb08a34, 0x98742a, 0x765822);

const GABELLA: Look = {
  head: {
    rows: [
      '..g...g...g.',
      '..gg.gGg.gg.',
      '..ggggrgggg.',
      '..GGGGGGGGG.',
      '.hhhhhhhhhh.',
      '.hHHhhhhhhh.',
      'hhHhhhhhsss.',
      'hHhhhhsssss.',
      'hhhhhskkskk.',
      'hhHhhsskssk.',
      'hHhhSssssssS',
      'hhhhhsssssSs',
      'hhHhhsbbbbbb',
      'hHhhsbSSSss.',
      '.hhhSssbbs..',
      '..h.SSSbbb..',
      '....SSS.bb..',
      '....SSS.b...',
      '....SSS.....',
    ],
    neck: [5, 18],
    colors: {
      g: GOLD_LIT,
      G: GOLD,
      r: RUBRIC,
      h: 0x221a1e,
      H: 0x443a44,
      b: 0x2a2024,
      s: 0xeec8a4,
      S: 0xc08c6a,
      k: 0x201616,
    },
  },
  garment: doublet,
  sleeve: tone(CRIMSON.mid, CRIMSON.mid, CRIMSON.shade),
  sleeveFar: tone(CRIMSON.shade, CRIMSON.shade, 0x4c1018),
  skin: SKIN,
  rolled: false,
  glove: SABLE,
  cuff: GOLD,
  legNear: { thigh: SABLE, shin: SABLE },
  legFar: { thigh: OCHRE, shin: OCHRE },
  wraps: null,
  footwear: 'pointed',
  shoe: tone(0x5a2a2a, 0x44201f, 0x301616),
  garter: true,
  scabbard: tone(0x6a2a2e, 0x4e1c22, 0x341216),
  weapon: 'sword',
  hilt: tone(GOLD_LIT, 0x4e1c22, GOLD),
  seam: 0x32101a,
};

// ---------------------------------------------------------------- the peasants

const TUNIC = rows(
  [1, 3, 3],
  [1, 5, 5],
  [1, 6, 6],
  [10, 7, 7],
  [4, 7, 6],
  [3, 6, 6],
  [3, 7, 7],
  [4, 8, 7],
  [4, 8, 8],
  [2, 9, 8],
);

/** A homespun tunic to the knee, gathered by a rope or a strap. */
const tunic =
  (cloth: Tone, belt: Tone, extra: Garment = () => null): Garment =>
  (u, v) => {
    const row = TUNIC[u];
    const worn = extra(u, v);
    if (worn !== null) return worn;
    if (!row || v < -row[0] || v > row[1]) return null;
    if (u === 18 || u === 19) return u === 18 ? belt.lit : belt.shade;
    if (v === 3 && u > 19 && u < 25) return belt.mid;
    // the neck is slit and laced
    if (v === 4 && u < 6) return u % 2 ? belt.lit : cloth.shade;
    if (v <= -row[0] + 1 || u === TUNIC.length - 1) return cloth.shade;
    // folds fall from the belt
    if (u > 20 && (v === -4 || v === 0 || (v === 5 && u > 23))) return cloth.shade;
    if (u > 13 && u < 18 && (v === -2 || v === 2) && u % 2) return cloth.shade;
    return v > 0 && u < 14 ? cloth.lit : cloth.mid;
  };

const ROPE = tone(0xd0b47c, 0xb09058, 0x86683c);
const STRAP = tone(0x7a5432, 0x5e3e24, 0x442c1a);
const HOSE = tone(0x8c7254, 0x7a6248, 0x604a34);
const HOSE_FAR = tone(0x705a42, 0x604c38, 0x4c3a28);
const CLOG = tone(0x6a4a2e, 0x543a24, 0x3e2a1a);

const peasant = {
  skin: SKIN,
  glove: null,
  cuff: null,
  legNear: { thigh: HOSE, shin: HOSE },
  legFar: { thigh: HOSE_FAR, shin: HOSE_FAR },
  wraps: null,
  footwear: 'shoe',
  shoe: CLOG,
  garter: false,
  scabbard: null,
  hilt: WOOD,
  seam: 0x3e2a1a,
} as const;

const inCloth = (cloth: Tone) => ({
  sleeve: tone(cloth.mid, cloth.mid, cloth.shade),
  sleeveFar: tone(cloth.shade, cloth.shade, cloth.shade),
});

/** The stick peasant: felt cap, full beard, sleeves rolled, a patch on his tunic. */
const stick = (cloth: Tone, patch: number, hair: number, hairLit: number): Look => ({
  ...peasant,
  ...inCloth(cloth),
  head: {
    rows: [
      '....cccc....',
      '..cccCCccc..',
      '.ccCCCccccc.',
      '.ccCcccccccc',
      '.ddddddddddd',
      'hhHhhhsssss.',
      'hHhhhskkskk.',
      'hhhhsssksskS',
      '.hhSSsssssss',
      '.hhhsssssSs.',
      '.hhhbbbbbbb.',
      '..hbbBSSSbb.',
      '...bBbbbbbb.',
      '...SbBbbbb..',
      '....SSbb....',
    ],
    neck: [5, 14],
    colors: {
      c: 0x7c6444,
      C: 0x98805c,
      d: 0x584430,
      h: hair,
      H: hairLit,
      b: hair,
      B: hairLit,
      s: SKIN.lit,
      S: SKIN.shade,
      k: 0x2a1c14,
    },
  },
  garment: tunic(cloth, ROPE, (u, v) => {
    if (u < 24 || u > 28 || v < -3 || v > 1) return null;
    // stitched on at the corners
    return (u === 24 || u === 28) && (v === -3 || v === 1) ? cloth.shade : patch;
  }),
  rolled: true,
  weapon: 'stick',
});

/** The pitchfork man: a hood with its long tail and shoulder cape, shins bound against the stubble. */
const fork = (cloth: Tone, hood: Tone): Look => ({
  ...peasant,
  ...inCloth(cloth),
  head: {
    rows: [
      '......ccccc...',
      '....ccCCcccc..',
      '...cCCCcccccc.',
      '..ccCCccccccd.',
      '.cccCcccddsss.',
      '.cdccccdsssss.',
      'cc.ccccdskkskk',
      'cd.ccccdssksk.',
      'cd.cccSdsssssS',
      'cc.ccccdssssS.',
      '.cdccccdbbbbb.',
      '.ccccccddSSbb.',
      '.dc.cccccdbb..',
      '..d.cccccdd...',
      '....cccccc....',
    ],
    neck: [7, 14],
    colors: {
      c: hood.mid,
      C: hood.lit,
      d: hood.shade,
      b: 0x4a3626,
      s: SKIN.lit,
      S: SKIN.shade,
      k: 0x2a1c14,
    },
  },
  garment: tunic(cloth, STRAP, (u, v) => {
    // the hood's cape over his shoulders, its edge cut in points
    const half = [5, 7, 8, 8, 8, 8][u];
    if (half === undefined || Math.abs(v) > half || (u === 5 && mod(v, 3) === 0)) return null;
    return u === 5 || v < -half + 2 ? hood.shade : v > 0 ? hood.lit : hood.mid;
  }),
  rolled: false,
  wraps: 0xb8a47c,
  weapon: 'fork',
});

/** The rock thrower: young, fair, under a wide straw hat, a bag of stones at his belt. */
const rock = (cloth: Tone): Look => ({
  ...peasant,
  ...inCloth(cloth),
  head: {
    rows: [
      '.......yYYyyy......',
      '......yYYyyyyy.....',
      '......yYyyyyyy.....',
      '.....rrrrrrrrrr....',
      '..yYYYYYYYyyyyyyyy.',
      'yYYyyyyyyyyyyyyyyyy',
      'yooooooooooooooooyy',
      '.....hHhhskkskk....',
      '.....hhhssskssk....',
      '......hhSsssssss...',
      '......hhsssssSs....',
      '.......hssssSSs....',
      '.......SSsssss.....',
      '........SSsss......',
      '........SSS........',
    ],
    neck: [9, 14],
    colors: {
      y: 0xd2b056,
      Y: 0xecd07c,
      o: 0x96762e,
      r: 0x8a4a34,
      h: 0xa87838,
      H: 0xc89a50,
      s: SKIN.lit,
      S: SKIN.shade,
      k: 0x2a1c14,
    },
  },
  garment: tunic(cloth, STRAP, (u, v) => {
    if (u < 20 || u > 27 || v < -6 || v > -1) return null;
    if ((u === 20 || u === 27) && (v === -6 || v === -1)) return null;
    return u < 22 ? LEATHER.shade : v > -4 && u < 26 ? LEATHER.lit : LEATHER.mid;
  }),
  rolled: true,
  weapon: 'rock',
});

/** Each peasant type keeps its hat and weapon, so it reads at a glance; cloth and hair vary. */
const PEASANTS: Readonly<Record<'stick' | 'fork' | 'rock', readonly Look[]>> = {
  stick: [
    stick(tone(0xb89660, 0xa0804e, 0x7a5e38), 0x8a6a7a, 0x6a3c1e, 0x8e5a30),
    stick(tone(0xb07850, 0x98623e, 0x70452a), 0xa0804e, 0x4a3626, 0x6a503a),
    stick(tone(0xa09a80, 0x88826a, 0x645e4a), 0x98623e, 0x7c7468, 0xa09888),
  ],
  fork: [
    fork(tone(0x9c8468, 0x846c54, 0x624e3a), tone(0x96708a, 0x7a5870, 0x583e52)),
    fork(tone(0x8e8a86, 0x76706c, 0x565050), tone(0x9a5e48, 0x7e4836, 0x5a3226)),
    fork(tone(0xa08a5c, 0x887248, 0x645232), tone(0x6e8068, 0x566850, 0x3e4c3a)),
  ],
  rock: [rock(tone(0x98a670, 0x7e8a5a, 0x5c663e)), rock(tone(0x7c9e90, 0x648476, 0x476256))],
};

/** How a fighter is dressed; `id` picks among a peasant's clothes. */
export function lookOf(kind: Exclude<FighterKind, 'pell'>, id: number): Look {
  if (kind === 'scholar') return SCHOLAR;
  if (kind === 'gabella') return GABELLA;
  const looks = PEASANTS[kind];
  return looks[id % looks.length] as Look;
}
