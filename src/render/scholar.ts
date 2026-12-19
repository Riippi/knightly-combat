import { TARGET } from '../data/fighters';
import type { Fighter } from '../sim/types';
import { collapsePose, type Pt } from './collapse';
import { type Gfx, GOLD, INK } from './draw';
import { PixelGrid } from './pixelGrid';
import { weaponPose } from './pose';

/**
 * Ser Fiorello, 64 px tall: long dark hair and beard, a blue quilted jacket,
 * red and slate hose, a gold garter, brown gauntlets and boots. Each tick a
 * skeleton is posed from the fighter's state, and the parts are painted over
 * it from back to front. Everything is drawn facing right and mirrored.
 */

const SEAM = 0x1c2740;
const FLASH = 0xfffaf0;
const BLUE = { lit: 0x5690cc, mid: 0x3f76b6, quilt: 0x2f5c98, shade: 0x2a4f86 };
const RED = { lit: 0xc4242c, shade: 0x8c1830 };
const FAR_RED = { lit: 0x8c1830, shade: 0x64122a };
const SLATE = { lit: 0x3c465e, shade: 0x2a3146 };
const LEATHER = { lit: 0xa0643a, mid: 0x7e4a28, shade: 0x5a321c };
const STEEL = { lit: 0xf0f4f8, mid: 0xb4bec8, shade: 0x7c8894 };
const GOLD_LIT = 0xf0b82c;

/** The head facing right; the neck joint is at HEAD_NECK. */
const HEAD = [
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
];
const HEAD_NECK: Pt = [5, 14];
const HEAD_COLORS: Readonly<Record<string, number>> = {
  h: 0x2e2422,
  H: 0x56473e,
  b: 0x3a2c28,
  s: 0xf0ba8c,
  S: 0xc88058,
  k: 0x241a18,
};

/** How far the jacket reaches behind and before the spine, row by row from the collar down. */
const JACKET: ReadonlyArray<readonly [number, number]> = [
  [3, 3],
  [5, 5],
  [6, 6],
  ...Array<[number, number]>(8).fill([7, 7]),
  ...Array<[number, number]>(3).fill([7, 6]),
  ...Array<[number, number]>(5).fill([6, 6]),
  [7, 6],
  [7, 7],
  [7, 7],
  [8, 7],
  [8, 8],
  [8, 8],
];
const BELT_ROW = 16;
/** From the neck to the hips along the spine; the skirt hangs a little lower. */
const SPINE = 22;

const THIGH = 12;
const SHIN = 12;
const UPPER_ARM = 12;
const FOREARM = 11;

/** Joints relative to the feet: x forward, y negative upward. Near is the side toward the viewer. */
interface Pose {
  neck: Pt;
  hip: Pt;
  /** Where the crown of the head points from the neck. */
  up: Pt;
  footNear: Pt;
  footFar: Pt;
  hand: Pt;
  /** Null once the sword has fallen from his hands. */
  sword: number | null;
  /** How thick the body is seen, 1 standing. */
  girth: number;
}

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

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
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

/** Ticks for one whole stride; a planted foot slides back as fast as he walks. */
const STRIDE_TICKS = 28;
const STRIDE = 13;

function walkingFoot(ticks: number, offset: number): Pt {
  const p = (((ticks / STRIDE_TICKS + offset) % 1) + 1) % 1;
  if (p < 0.5) return [mix(STRIDE, -STRIDE, p * 2), 0];
  const k = (p - 0.5) * 2;
  return [mix(-STRIDE, STRIDE, k), -4 * Math.sin(k * Math.PI)];
}

/** The pose for a fighter `tOffset` ticks ago. */
export function scholarPose(f: Fighter, tick: number, tOffset = 0): Pose {
  if (f.state === 'down') {
    const t = f.z > 0 ? TARGET.collapse.slump : f.t;
    const s = collapsePose(t);
    const lying = clamp01((t - TARGET.collapse.kneel) / (TARGET.collapse.lie - TARGET.collapse.kneel));
    const lift = 3 * lying;
    return {
      neck: [s.neck[0], s.neck[1] - lift],
      hip: [s.hip[0], s.hip[1] - lift],
      up: [s.head[0] - s.neck[0], s.head[1] - s.neck[1]],
      // the skeleton's feet are ankles while he stands
      footNear: [s.footBack[0], Math.min(0, s.footBack[1] + 4)],
      footFar: [s.footFront[0], Math.min(0, s.footFront[1] + 4)],
      hand: [mix(s.hand[0], 30, lying), mix(s.hand[1], -4, lying)],
      sword: null,
      girth: mix(1, 0.6, lying),
    };
  }

  const w = weaponPose(f, tick, tOffset);
  const t = f.t - tOffset;
  // forward shift of the hips, lean of the neck over them, sink of both, reach of the leading foot
  let hip = 0;
  let lean = 0;
  let sink = 0;
  let step = 0;
  // 1 with the hands low before the belt, 0 out along the cut
  let low = 1;
  let nod = 0;
  let footNear: Pt = [-11, 0];
  let footFar: Pt = [10, 0];

  if (f.state === 'attack' && f.attack) {
    const m = f.attack.move;
    const raise = clamp01(t / m.windup);
    const blow = clamp01((t - m.windup) / m.active);
    const back = clamp01((t - m.windup - m.active) / m.recovery);
    const out = blow * (1 - back);
    const drawn = raise * (1 - blow);
    low = t <= m.windup ? 1 - raise : back;
    lean = -3 * drawn + (m.thrust ? 7 : 5) * out;
    hip = -2 * drawn + (m.thrust ? 9 : 4) * out;
    step = (m.thrust ? 12 : 5) * out;
    sink = (m.thrust ? 4 : 2) * out;
  } else if (f.state === 'guard') {
    low = 0;
    lean = -1;
    sink = 2;
  } else if (f.state === 'hurt') {
    const jolt = 1 - clamp01(t / Math.max(1, f.stateTicks));
    lean = -7 * jolt;
    hip = -3 * jolt;
    sink = 2;
    nod = -2 * jolt;
  } else if (f.state === 'stun') {
    lean = 4 + Math.round(Math.sin(t / 9) * 2);
    sink = 3;
    nod = 2;
  } else if (f.state === 'walk') {
    footNear = walkingFoot(f.walkTicks, 0.5);
    footFar = walkingFoot(f.walkTicks, 0);
    lean = 1;
    // lowest with the feet apart, highest as they pass
    sink = Math.abs(footNear[0] - footFar[0]) > STRIDE ? 1 : 0;
  } else if (Math.sin((tick + f.id * 17) / 22) > 0) {
    // he breathes
    sink = 1;
  }

  const base: Pt = f.state === 'guard' ? [9, -42] : handFor(w.angle);
  // a thrust is reached with the hips as well as the arms
  const reach = f.state === 'guard' ? 0 : w.ext * (w.ext > 0 ? 0.35 : 0.7);
  return {
    neck: [hip + lean, -50 + sink],
    hip: [hip, -28 + sink],
    up: [nod, -12],
    footNear,
    footFar: [footFar[0] + step, footFar[1]],
    hand: [base[0] + hip + lean - 4 * low + reach, base[1] + sink + 8 * low],
    sword: w.angle,
    girth: 1,
  };
}

/** Where the scholar's sword hand is on screen, for the swing trail. */
export function scholarHand(f: Fighter, tick: number, tOffset: number): [number, number] {
  const [x, y] = scholarPose(f, tick, tOffset).hand;
  return [Math.round(f.x) + f.face * x, Math.round(f.y - f.z) + y];
}

/** The joint between two bones, on the side nearer to `pole`; the limb stretches if it must. */
function joint(a: Pt, b: Pt, la: number, lb: number, pole: Pt): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 1;
  if (d >= la + lb) return [a[0] + (dx * la) / (la + lb), a[1] + (dy * la) / (la + lb)];
  const along = (la * la - lb * lb + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, la * la - along * along));
  const mx = a[0] + (dx * along) / d;
  const my = a[1] + (dy * along) / d;
  const one: Pt = [mx - (dy * off) / d, my + (dx * off) / d];
  const two: Pt = [mx + (dy * off) / d, my - (dx * off) / d];
  const far = (p: Pt) => Math.hypot(p[0] - pole[0], p[1] - pole[1]);
  return far(one) <= far(two) ? one : two;
}

// 88 px each way holds the longest thrust, 114 px up the highest sword
const figure = new PixelGrid(176, 124, 88, 114);
const part = new PixelGrid(176, 124, 88, 114);

/** Paints one part and stamps it onto the figure with its ink line. */
function layer(paint: (p: PixelGrid) => void): void {
  part.clear();
  paint(part);
  figure.stamp(part, INK, SEAM);
}

function limb(p: PixelGrid, a: Pt, b: Pt, w: number, c: { lit: number; shade: number }): void {
  p.line(a[0], a[1], b[0], b[1], w, c.shade);
  // the light falls from the front and above
  p.line(a[0] + 1, a[1], b[0] + 1, b[1], w - 2, c.lit);
}

function boot(p: PixelGrid, foot: Pt): void {
  const x = Math.round(foot[0]);
  const y = Math.round(foot[1]);
  p.fill(x - 3, y - 7, 6, 2, LEATHER.lit);
  p.fill(x - 2, y - 5, 4, 2, LEATHER.mid);
  p.fill(x - 3, y - 3, 7, 1, LEATHER.lit);
  p.fill(x - 3, y - 2, 10, 1, LEATHER.mid);
  p.fill(x - 3, y - 1, 10, 1, LEATHER.shade);
}

function leg(hip: Pt, foot: Pt, near: boolean): void {
  const ankle: Pt = [foot[0], foot[1] - 5];
  const bend = joint(hip, ankle, THIGH, SHIN, [hip[0] + 20, hip[1] + 10]);
  const knee: Pt = [bend[0], Math.min(-4, bend[1])];
  layer((p) => {
    limb(p, knee, ankle, 4, near ? SLATE : FAR_RED);
    limb(p, hip, knee, 6, near ? RED : FAR_RED);
    boot(p, foot);
    if (near) {
      const x = Math.round(knee[0]);
      const y = Math.round(knee[1]) + 1;
      p.fill(x - 2, y, 6, 2, GOLD);
      p.fill(x - 1, y, 4, 1, GOLD_LIT);
      // the garter's loose ends, tied behind the knee
      p.fill(x - 4, y, 2, 3, GOLD_LIT);
      if (y < -6) {
        p.fill(x - 5, y + 3, 1, 3, GOLD);
        p.fill(x - 3, y + 3, 1, 2, GOLD);
      }
    }
  });
}

function scabbard(pose: Pose): void {
  const x = pose.hip[0] - 3;
  const y = pose.hip[1] - 4;
  // swings a little against the hips; on the ground it lies along the legs
  const tipX = x - 17;
  const tipY = Math.min(-3, y + 16);
  layer((p) => {
    p.line(x, y, tipX, tipY, 3, LEATHER.mid);
    p.line(x, y - 1, tipX, tipY - 1, 1, LEATHER.lit);
    p.line(tipX + 2, tipY - 2, tipX, tipY, 3, STEEL.mid);
  });
}

/** The jacket's colour at a row down from the collar and a column forward of the spine. */
function jacketColor(u: number, v: number): number | null {
  const row = JACKET[u];
  if (!row || v < -row[0] || v > row[1]) return null;
  if (u === BELT_ROW || u === BELT_ROW + 1) {
    if (v === 3 || v === 4) return STEEL.mid;
    return u === BELT_ROW ? LEATHER.lit : LEATHER.shade;
  }
  // the belt's loose end
  if (v === 2 && u > BELT_ROW && u < BELT_ROW + 6) return LEATHER.mid;
  if (v === 4 && u < BELT_ROW) return u % 4 === 3 ? LEATHER.lit : BLUE.shade;
  if (v === 3 && u < BELT_ROW && u % 4 === 3) return LEATHER.lit;
  if (u === 0) return BLUE.shade;
  if (v <= -row[0] + 1) return BLUE.shade;
  const quilt = (u + v + 60) % 6 === 0 || (u - v + 60) % 6 === 0;
  if (quilt) return BLUE.quilt;
  return v > 0 && u < 12 ? BLUE.lit : BLUE.mid;
}

/** The body's own axes on screen: down along the spine, and forward across it. */
function axes(pose: Pose): { down: Pt; fore: Pt } {
  const dx = pose.hip[0] - pose.neck[0];
  const dy = pose.hip[1] - pose.neck[1];
  const d = Math.hypot(dx, dy) || 1;
  const down: Pt = [dx / d, dy / d];
  return { down, fore: [down[1], -down[0]] };
}

function torso(pose: Pose): void {
  const { neck, hip } = pose;
  const { down, fore } = axes(pose);
  // upright he leans row by row, which keeps the quilting clean; falling, he turns
  const upright = down[1] > 0.8;
  const length = Math.hypot(hip[0] - neck[0], hip[1] - neck[1]) / SPINE;
  layer((p) => {
    for (let y = -34; y <= 34; y++)
      for (let x = -34; x <= 34; x++) {
        const u = upright ? y : (x * down[0] + y * down[1]) / length;
        const v = upright ? x - Math.round((down[0] / down[1]) * y) : x * fore[0] + y * fore[1];
        const c = jacketColor(Math.round(u), Math.round(v / pose.girth));
        if (c !== null) p.set(Math.round(neck[0]) + x, Math.round(neck[1]) + y, c);
      }
  });
}

function head(pose: Pose): void {
  const [ux, uy] = pose.up;
  const upright = -uy > Math.abs(ux) * 2;
  const d = Math.hypot(ux, uy) || 1;
  const down: Pt = upright ? [0, 1] : [-ux / d, -uy / d];
  const nx = Math.round(pose.neck[0] + (upright ? ux : 0));
  const ny = Math.round(pose.neck[1]) + (upright && ux > 0 ? 1 : 0);
  layer((p) => {
    for (let y = -16; y <= 16; y++)
      for (let x = -16; x <= 16; x++) {
        const row = HEAD[Math.round(x * down[0] + y * down[1]) + HEAD_NECK[1]];
        const c = HEAD_COLORS[row?.[Math.round(x * down[1] - y * down[0]) + HEAD_NECK[0]] ?? '.'];
        if (c !== undefined) p.set(nx + x, ny + y, c);
      }
  });
}

/** The sword: 42 px from the hands to the point. `cross` is how long each arm of the hilt is seen. */
function sword(at: Pt, angle: number, cross = 5): void {
  const a = (angle * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const along = (d: number, side = 0): Pt => [at[0] + ux * d - uy * side, at[1] + uy * d + ux * side];
  const stroke = (p: PixelGrid, from: Pt, to: Pt, w: number, c: number) =>
    p.line(from[0], from[1], to[0], to[1], w, c);
  layer((p) => {
    stroke(p, along(38), along(42), 1, STEEL.lit);
    stroke(p, along(4), along(39), 2, STEEL.mid);
    stroke(p, along(4), along(39), 1, STEEL.lit);
    stroke(p, along(-8), along(2), 2, LEATHER.mid);
    stroke(p, along(3, -cross), along(3, cross), 2, STEEL.shade);
    stroke(p, along(-9), along(-9), 3, STEEL.mid);
  });
}

function gauntlet(p: PixelGrid, elbow: Pt, hand: Pt): void {
  const cuff: Pt = [mix(elbow[0], hand[0], 0.45), mix(elbow[1], hand[1], 0.45)];
  p.line(cuff[0], cuff[1], hand[0], hand[1], 4, LEATHER.mid);
  p.line(cuff[0], cuff[1], cuff[0], cuff[1], 5, LEATHER.lit);
  p.line(hand[0], hand[1], hand[0], hand[1], 4, LEATHER.lit);
}

function paintScholar(f: Fighter, tick: number): void {
  const pose = scholarPose(f, tick);
  const { down, fore } = axes(pose);
  const shoulder = (side: number): Pt => [
    pose.neck[0] + down[0] * 5 + fore[0] * side * pose.girth,
    pose.neck[1] + down[1] * 5 + fore[1] * side * pose.girth,
  ];
  const near = shoulder(-4);
  const far = shoulder(4);
  const angle = pose.sword;
  const a = ((angle ?? 0) * Math.PI) / 180;
  // the far hand holds the grip behind the near one
  const farHand: Pt =
    angle === null ? pose.hand : [pose.hand[0] - Math.cos(a) * 6, pose.hand[1] - Math.sin(a) * 6];
  const farElbow = joint(far, farHand, UPPER_ARM, FOREARM, [far[0] - 12, far[1] + 14]);
  const nearElbow = joint(near, pose.hand, UPPER_ARM, FOREARM, [near[0] - 8, near[1] + 10]);
  const behind = pose.hand[0] < pose.neck[0];

  figure.clear();
  if (angle === null && f.z === 0) sword([-10, -2], 0, 1);
  scabbard(pose);
  if (angle !== null && behind) sword(pose.hand, angle);
  layer((p) => {
    limb(p, far, farElbow, 5, { lit: BLUE.quilt, shade: BLUE.shade });
    limb(p, farElbow, farHand, 4, { lit: BLUE.quilt, shade: BLUE.shade });
    gauntlet(p, farElbow, farHand);
  });
  leg([pose.hip[0] + 3, pose.hip[1]], pose.footFar, false);
  leg([pose.hip[0] - 3, pose.hip[1]], pose.footNear, true);
  torso(pose);
  head(pose);
  if (angle !== null && !behind) {
    sword(pose.hand, angle);
    layer((p) => p.line(farHand[0], farHand[1], farHand[0], farHand[1], 4, LEATHER.mid));
  }
  layer((p) => {
    limb(p, near, nearElbow, 5, { lit: BLUE.mid, shade: BLUE.shade });
    limb(p, nearElbow, pose.hand, 5, { lit: BLUE.mid, shade: BLUE.shade });
    gauntlet(p, nearElbow, pose.hand);
  });
}

export function drawScholar(g: Gfx, f: Fighter, tick: number): void {
  paintScholar(f, tick);
  const flash = f.flashTicks > 0;
  figure.draw(g, Math.round(f.x), Math.round(f.y - f.z), f.face, (c) =>
    flash && c !== INK && c !== SEAM ? FLASH : c,
  );
}
