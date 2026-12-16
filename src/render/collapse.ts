import { TARGET } from '../data/fighters';

/** A point relative to the figure's feet: dx forward along its facing, dy up is negative. */
export type Pt = readonly [number, number];

/** A stick skeleton for poses the flat parts cannot make, such as falling. */
export interface Skeleton {
  hip: Pt;
  kneeFront: Pt;
  footFront: Pt;
  kneeBack: Pt;
  footBack: Pt;
  neck: Pt;
  head: Pt;
  hand: Pt;
}

const STAND: Skeleton = {
  hip: [0, -30],
  kneeFront: [3, -17],
  footFront: [6, -4],
  kneeBack: [-3, -17],
  footBack: [-6, -4],
  neck: [0, -50],
  head: [0, -58],
  hand: [5, -34],
};
// the blow lands: his head snaps back and the weapon falls from his hand
const STAGGER: Skeleton = {
  hip: [-1, -29],
  kneeFront: [3, -16],
  footFront: [6, -4],
  kneeBack: [-4, -16],
  footBack: [-7, -4],
  neck: [-3, -49],
  head: [-5, -57],
  hand: [2, -36],
};
const KNEEL: Skeleton = {
  hip: [-3, -17],
  kneeFront: [4, -3],
  footFront: [-8, -2],
  kneeBack: [0, -3],
  footBack: [-12, -2],
  neck: [-1, -37],
  head: [0, -45],
  hand: [3, -20],
};
const SLUMP: Skeleton = {
  hip: [-6, -14],
  kneeFront: [2, -3],
  footFront: [-10, -2],
  kneeBack: [-2, -3],
  footBack: [-14, -2],
  neck: [10, -26],
  head: [16, -28],
  hand: [12, -6],
};
// face down, arms forward, legs straight behind
const LIE: Skeleton = {
  hip: [-8, -5],
  kneeFront: [-20, -4],
  footFront: [-32, -3],
  kneeBack: [-21, -5],
  footBack: [-33, -4],
  neck: [13, -5],
  head: [20, -5],
  hand: [24, -2],
};

const { kneel, slump, lie } = TARGET.collapse;
const KEYS: ReadonlyArray<readonly [number, Skeleton]> = [
  [0, STAND],
  [4, STAGGER],
  [kneel, KNEEL],
  [slump, SLUMP],
  [lie, LIE],
];

const ease = (k: number) => k * k * (3 - 2 * k);
const mix = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** The collapse pose `t` ticks after the fatal blow; it holds the last pose once he lies still. */
export function collapsePose(t: number): Skeleton {
  for (let i = 1; i < KEYS.length; i++) {
    const [t1, b] = KEYS[i] as readonly [number, Skeleton];
    if (t < t1) {
      const [t0, a] = KEYS[i - 1] as readonly [number, Skeleton];
      const k = ease(Math.max(0, (t - t0) / (t1 - t0)));
      const out = {} as Record<keyof Skeleton, Pt>;
      for (const key of Object.keys(a) as (keyof Skeleton)[]) out[key] = mix(a[key], b[key], k);
      return out;
    }
  }
  return LIE;
}

/** How far through the fall he is, 0 standing to 1 lying, for the shadow. */
export const collapseProgress = (t: number): number => Math.min(1, Math.max(0, (t - kneel) / (lie - kneel)));
