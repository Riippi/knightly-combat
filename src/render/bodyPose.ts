import { FIGHTERS, type FighterKind, TARGET, THROWER_AI } from '../data/fighters';
import type { Fighter } from '../sim/types';
import { collapsePose, type Pt } from './collapse';
import { weaponPose } from './pose';

/** Joints relative to the feet: x forward, y negative upward. Near is the side toward the viewer. */
export interface BodyPose {
  neck: Pt;
  hip: Pt;
  /** Where the crown of the head points from the neck. */
  up: Pt;
  footNear: Pt;
  footFar: Pt;
  /** Where the weapon is gripped, and the two hands that hold it. */
  grip: Pt;
  handNear: Pt;
  handFar: Pt;
  /** The weapon's angle, as in WeaponPose; null once it has fallen from his hands. */
  weapon: number | null;
  /** A thrower still has his rock in hand. */
  holding: boolean;
  /** How thick the body is seen, 1 standing. */
  girth: number;
}

/** How each fighter carries himself. */
interface Bearing {
  /** Where the feet stand at rest, behind and before him. */
  readonly stance: readonly [number, number];
  /** How far a step reaches either way. */
  readonly stride: number;
  /** How far the neck leans over the hips at rest. */
  readonly lean: number;
  /** How far he draws back as he winds up. */
  readonly windup: number;
  /** Where the near and far hands hold the weapon, measured along it from the grip. */
  readonly hands: readonly [number, number];
}

const BEARING: Readonly<Record<Exclude<FighterKind, 'pell'>, Bearing>> = {
  scholar: { stance: [-11, 10], stride: 13, lean: 0, windup: 3, hands: [0, -6] },
  stick: { stance: [-8, 8], stride: 8, lean: 2, windup: 5, hands: [0, -5] },
  fork: { stance: [-9, 9], stride: 8, lean: 2, windup: 4, hands: [-8, 6] },
  rock: { stance: [-7, 7], stride: 8, lean: 1, windup: 5, hands: [0, 0] },
  // the Conte stands tall and gives little away
  gabella: { stance: [-9, 9], stride: 10, lean: -1, windup: 3, hands: [0, -6] },
};

/**
 * Where the hands go through a cut, by the blade's angle: from behind the
 * shoulder, over the head and down before the body.
 */
const HAND_PATH: ReadonlyArray<readonly [number, Pt]> = [
  [-175, [-12, -53]],
  [-140, [-8, -61]],
  [-110, [3, -65]],
  [-82, [10, -54]],
  [-45, [15, -46]],
  [-6, [16, -42]],
  [20, [16, -37]],
  [45, [14, -32]],
  [75, [9, -28]],
];

export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const clamp01 = (k: number) => Math.min(1, Math.max(0, k));

function handFor(angle: number): Pt {
  let [prevAngle, prev] = HAND_PATH[0] as readonly [number, Pt];
  for (const [a, p] of HAND_PATH) {
    if (angle <= a) {
      const k = a === prevAngle ? 1 : clamp01((angle - prevAngle) / (a - prevAngle));
      return [mix(prev[0], p[0], k), mix(prev[1], p[1], k)];
    }
    prevAngle = a;
    prev = p;
  }
  return prev;
}

/** One foot through a stride: planted it slides back as fast as he walks, then it lifts and swings forward. */
function walkingFoot(ticks: number, offset: number, stride: number, speed: number): Pt {
  const p = (ticks * speed) / (4 * stride) + offset;
  const k = p - Math.floor(p);
  if (k < 0.5) return [mix(stride, -stride, k * 2), 0];
  const swing = (k - 0.5) * 2;
  return [mix(-stride, stride, swing), -4 * Math.sin(swing * Math.PI)];
}

/** The fall, the same for everyone: the weapon drops and the hands go out to the ground. */
function fallenPose(f: Fighter): BodyPose {
  const t = f.z > 0 ? TARGET.collapse.slump : f.t;
  const s = collapsePose(t);
  const lying = clamp01((t - TARGET.collapse.kneel) / (TARGET.collapse.lie - TARGET.collapse.kneel));
  const lift = 3 * lying;
  const hand: Pt = [mix(s.hand[0], 30, lying), mix(s.hand[1], -4, lying)];
  return {
    neck: [s.neck[0], s.neck[1] - lift],
    hip: [s.hip[0], s.hip[1] - lift],
    up: [s.head[0] - s.neck[0], s.head[1] - s.neck[1]],
    // the skeleton's feet are ankles while he stands
    footNear: [s.footBack[0], Math.min(0, s.footBack[1] + 4)],
    footFar: [s.footFront[0], Math.min(0, s.footFront[1] + 4)],
    grip: hand,
    handNear: hand,
    handFar: hand,
    weapon: null,
    holding: false,
    girth: mix(1, 0.6, lying),
  };
}

/** The pose of a fighter `tOffset` ticks ago. The training post has none. */
export function bodyPose(f: Fighter, tick: number, tOffset = 0): BodyPose {
  if (f.state === 'down' || f.kind === 'pell') return fallenPose(f);

  const bearing = BEARING[f.kind];
  const w = weaponPose(f, tick, tOffset);
  const t = f.t - tOffset;
  // forward shift of the hips, lean of the neck over them, sink of both, reach of the leading foot
  let hip = 0;
  let lean = bearing.lean;
  let sink = 0;
  let step = 0;
  // 1 with the hands low before the belt, 0 out along the cut
  let low = 1;
  let nod = 0;
  let footNear: Pt = [bearing.stance[0], 0];
  let footFar: Pt = [bearing.stance[1], 0];

  if (f.state === 'attack' && f.attack) {
    const m = f.attack.move;
    const raise = clamp01(t / m.windup);
    const blow = clamp01((t - m.windup) / m.active);
    const back = clamp01((t - m.windup - m.active) / m.recovery);
    const out = blow * (1 - back);
    const drawn = raise * (1 - blow);
    low = t <= m.windup ? 1 - raise : back;
    lean += -bearing.windup * drawn + (m.thrust ? 7 : 5) * out;
    hip = -2 * drawn + (m.thrust ? 9 : 4) * out;
    step = (m.thrust ? 12 : 5) * out;
    sink = (m.thrust ? 4 : 2) * out;
  } else if (f.state === 'throw') {
    const release = THROWER_AI.releaseTick;
    const drawn = clamp01(t / release) * (1 - clamp01((t - release) / 4));
    const out = clamp01((t - release) / 4) * (1 - clamp01((t - release - 6) / 10));
    lean += -bearing.windup * drawn + 6 * out;
    hip = -2 * drawn + 3 * out;
    step = 4 * out;
    sink = out;
  } else if (f.state === 'guard') {
    low = 0;
    lean -= 1;
    sink = 2;
  } else if (f.state === 'hurt') {
    const jolt = 1 - clamp01(t / Math.max(1, f.stateTicks));
    lean -= 7 * jolt;
    hip = -3 * jolt;
    sink = 2;
    nod = -2 * jolt;
  } else if (f.state === 'stun') {
    lean += 4 + Math.round(Math.sin(t / 9) * 2);
    sink = 3;
    nod = 2;
  } else if (f.state === 'walk') {
    const speed = FIGHTERS[f.kind].speed;
    footNear = walkingFoot(f.walkTicks, 0.5, bearing.stride, speed);
    footFar = walkingFoot(f.walkTicks, 0, bearing.stride, speed);
    lean += 1;
    // lowest with the feet apart, highest as they pass
    sink = Math.abs(footNear[0] - footFar[0]) > bearing.stride ? 1 : 0;
  } else if (Math.sin((tick + f.id * 17) / 22) > 0) {
    // he breathes
    sink = 1;
  }
  if (f.z > 0) {
    // knocked off his feet, his legs trail
    footNear = [footNear[0] - 4, -3];
    footFar = [footFar[0] - 2, -6];
  }

  const shift = hip + lean;
  const base: Pt = f.state === 'guard' ? [9, -42] : handFor(w.angle);
  // a thrust is reached with the hips as well as the arms
  const reach = f.state === 'guard' ? 0 : w.ext * (w.ext > 0 ? 0.35 : 0.7);
  // one hand with a rock hangs at his side; two on a weapon are held before the belt
  const hang = f.kind === 'rock' ? 0 : low;
  const grip: Pt = [base[0] + shift - 4 * hang + reach, base[1] + sink + 8 * hang];
  const a = (w.angle * Math.PI) / 180;
  const along = (d: number): Pt => [grip[0] + Math.cos(a) * d, grip[1] + Math.sin(a) * d];
  let handFar = along(bearing.hands[1]);
  if (f.kind === 'rock') {
    // the free hand points at the mark as he winds up, and swings back with the throw
    const aim = f.state === 'throw' ? clamp01(t / 10) * (1 - clamp01((t - THROWER_AI.releaseTick) / 6)) : 0;
    handFar = [mix(9, 24, aim) + shift, mix(-29, -50, aim) + sink];
  }
  return {
    neck: [shift, -50 + sink],
    hip: [hip, -28 + sink],
    up: [nod, -12],
    footNear,
    footFar: [footFar[0] + step, footFar[1]],
    grip,
    handNear: along(bearing.hands[0]),
    handFar,
    weapon: w.angle,
    holding: w.holding,
    girth: 1,
  };
}
