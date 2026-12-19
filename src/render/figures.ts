import type { Fighter } from '../sim/types';
import { type BodyPose, bodyPose, mix } from './bodyPose';
import { collapseProgress, type Pt } from './collapse';
import { type Gfx, GOLD, INK, thick } from './draw';
import { GOLD_LIT, type Look, lookOf, STEEL, type Tone, WOOD } from './looks';
import { PixelGrid } from './pixelGrid';
import { weaponPose } from './pose';

/**
 * The figures, 64 px tall. Each tick a skeleton is posed from the fighter's
 * state (bodyPose.ts) and his parts, as looks.ts dresses them, are painted over
 * it from back to front, each with its own ink line. Everything is drawn facing
 * right and mirrored.
 */

const FLASH = 0xfffaf0;
/** From the neck to the hips along the spine; a skirt hangs lower. */
const SPINE = 22;
const THIGH = 12;
const SHIN = 12;
const UPPER_ARM = 12;
const FOREARM = 11;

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

/** The line between parts of the figure being painted (Look.seam). */
let seam = INK;

/** Paints one part and stamps it onto the figure with its ink line. */
function layer(paint: (p: PixelGrid) => void): void {
  part.clear();
  paint(part);
  figure.stamp(part, INK, seam);
}

const stroke = (p: PixelGrid, a: Pt, b: Pt, w: number, c: number) => p.line(a[0], a[1], b[0], b[1], w, c);

function limb(p: PixelGrid, a: Pt, b: Pt, w: number, c: Tone): void {
  stroke(p, a, b, w, c.shade);
  // the light falls from the front and above
  stroke(p, [a[0] + 1, a[1]], [b[0] + 1, b[1]], w - 2, c.lit);
}

function shoe(p: PixelGrid, foot: Pt, look: Look): void {
  const x = Math.round(foot[0]);
  const y = Math.round(foot[1]);
  const { lit, mid, shade } = look.shoe;
  if (look.footwear === 'boot') {
    p.fill(x - 3, y - 7, 6, 2, lit);
    p.fill(x - 2, y - 5, 4, 2, mid);
  } else {
    p.fill(x - 2, y - 4, 4, 1, mid);
  }
  p.fill(x - 3, y - 3, 7, 1, lit);
  p.fill(x - 3, y - 2, 10, 1, mid);
  p.fill(x - 3, y - 1, 10, 1, shade);
  if (look.footwear === 'pointed') {
    p.fill(x + 7, y - 2, 3, 1, mid);
    p.fill(x + 9, y - 3, 1, 1, lit);
  }
}

function leg(look: Look, hip: Pt, foot: Pt, near: boolean): void {
  const ankle: Pt = [foot[0], foot[1] - 5];
  const bend = joint(hip, ankle, THIGH, SHIN, [hip[0] + 20, hip[1] + 10]);
  const knee: Pt = [bend[0], Math.min(-4, bend[1])];
  const { thigh, shin } = near ? look.legNear : look.legFar;
  layer((p) => {
    limb(p, knee, ankle, 4, shin);
    if (look.wraps !== null)
      for (const k of [0.3, 0.6, 0.9]) {
        const x = Math.round(mix(knee[0], ankle[0], k));
        const y = Math.round(mix(knee[1], ankle[1], k));
        for (let i = -1; i <= 2; i++) if (p.get(x + i, y) !== null) p.set(x + i, y, look.wraps);
      }
    limb(p, hip, knee, 6, thigh);
    shoe(p, foot, look);
    if (near && look.garter) {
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

function scabbard(pose: BodyPose, tone: Tone): void {
  const from: Pt = [pose.hip[0] - 3, pose.hip[1] - 4];
  const tip: Pt = [from[0] - 17, Math.min(-3, from[1] + 16)];
  layer((p) => {
    stroke(p, from, tip, 3, tone.mid);
    stroke(p, [from[0], from[1] - 1], [tip[0], tip[1] - 1], 1, tone.lit);
    stroke(p, [tip[0] + 2, tip[1] - 2], tip, 3, STEEL.mid);
  });
}

/** The body's own axes on screen: down along the spine, and forward across it. */
function axes(pose: BodyPose): { down: Pt; fore: Pt } {
  const dx = pose.hip[0] - pose.neck[0];
  const dy = pose.hip[1] - pose.neck[1];
  const d = Math.hypot(dx, dy) || 1;
  const down: Pt = [dx / d, dy / d];
  return { down, fore: [down[1], -down[0]] };
}

function torso(pose: BodyPose, look: Look): void {
  const { neck, hip } = pose;
  const { down, fore } = axes(pose);
  // upright he leans row by row, which keeps the patterns clean; falling, he turns
  const upright = down[1] > 0.8;
  const length = Math.hypot(hip[0] - neck[0], hip[1] - neck[1]) / SPINE;
  const nx = Math.round(neck[0]);
  const ny = Math.round(neck[1]);
  layer((p) => {
    for (let y = -36; y <= 36 && ny + y < 0; y++)
      for (let x = -36; x <= 36; x++) {
        const u = upright ? y : (x * down[0] + y * down[1]) / length;
        const v = upright
          ? x - Math.round((down[0] / down[1]) * Math.min(y, SPINE))
          : x * fore[0] + y * fore[1];
        const c = look.garment(Math.round(u), Math.round(v / pose.girth));
        if (c !== null) p.set(nx + x, ny + y, c);
      }
  });
}

function head(pose: BodyPose, look: Look): void {
  const { rows, neck, colors } = look.head;
  const [ux, uy] = pose.up;
  const upright = -uy > Math.abs(ux) * 2;
  const d = Math.hypot(ux, uy) || 1;
  const down: Pt = upright ? [0, 1] : [-ux / d, -uy / d];
  const nx = Math.round(pose.neck[0] + (upright ? ux : 0));
  const ny = Math.round(pose.neck[1]) + (upright && ux > 0 ? 1 : 0);
  layer((p) => {
    for (let y = -20; y <= 20 && ny + y < 0; y++)
      for (let x = -20; x <= 20; x++) {
        const row = rows[Math.round(x * down[0] + y * down[1]) + neck[1]];
        const c = colors[row?.[Math.round(x * down[1] - y * down[0]) + neck[0]] ?? '.'];
        if (c !== undefined) p.set(nx + x, ny + y, c);
      }
  });
}

/** The weapon held at `at`. `flat` is how it lies on the ground, seen edge on. */
function weapon(look: Look, at: Pt, angle: number, flat = false): void {
  const a = (angle * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const along = (d: number, side = 0): Pt => [at[0] + ux * d - uy * side, at[1] + uy * d + ux * side];
  layer((p) => {
    if (look.weapon === 'sword') {
      const cross = flat ? 1 : 5;
      stroke(p, along(38), along(42), 1, STEEL.lit);
      stroke(p, along(4), along(39), 2, STEEL.mid);
      stroke(p, along(4), along(39), 1, STEEL.lit);
      stroke(p, along(-8), along(2), 2, look.hilt.mid);
      stroke(p, along(3, -cross), along(3, cross), 2, look.hilt.shade);
      stroke(p, along(-9), along(-9), 3, look.hilt.lit);
    } else if (look.weapon === 'stick') {
      // a cut branch, thick and knotted toward the end
      stroke(p, along(-7), along(31), 2, WOOD.mid);
      stroke(p, along(18), along(31), 3, WOOD.mid);
      stroke(p, along(-7), along(31), 1, WOOD.lit);
      for (const d of [10, 20, 27]) stroke(p, along(d), along(d), 2, WOOD.shade);
    } else if (look.weapon === 'fork') {
      stroke(p, along(-18), along(34), 2, WOOD.mid);
      stroke(p, along(-18), along(34), 1, WOOD.lit);
      const spread = flat ? 1 : 4;
      stroke(p, along(34, -spread), along(34, spread), 2, STEEL.shade);
      for (const side of [-spread, 0, spread]) stroke(p, along(34, side), along(41, side), 1, STEEL.mid);
    }
  });
}

function rock(at: Pt): void {
  const x = Math.round(at[0]);
  const y = Math.round(at[1]);
  layer((p) => {
    p.fill(x - 2, y - 4, 5, 6, 0x9a9690);
    p.fill(x - 3, y - 3, 7, 4, 0x9a9690);
    p.fill(x - 1, y - 4, 3, 2, 0xbab6ae);
    p.fill(x - 2, y + 1, 5, 1, 0x74706a);
  });
}

function arm(look: Look, shoulder: Pt, hand: Pt, near: boolean): void {
  const pole: Pt = near ? [shoulder[0] - 8, shoulder[1] + 10] : [shoulder[0] - 12, shoulder[1] + 14];
  const elbow = joint(shoulder, hand, UPPER_ARM, FOREARM, pole);
  const sleeve = near ? look.sleeve : look.sleeveFar;
  layer((p) => {
    limb(p, shoulder, elbow, 5, sleeve);
    if (look.glove) {
      limb(p, elbow, hand, near ? 5 : 4, sleeve);
      const cuff: Pt = [mix(elbow[0], hand[0], 0.45), mix(elbow[1], hand[1], 0.45)];
      stroke(p, cuff, hand, 4, look.glove.mid);
      stroke(p, cuff, cuff, 5, look.cuff ?? look.glove.lit);
    } else {
      // working sleeves, rolled to the elbow or worn to the wrist
      const wrist: Pt = [mix(elbow[0], hand[0], 0.7), mix(elbow[1], hand[1], 0.7)];
      if (look.rolled) {
        limb(p, elbow, hand, 4, look.skin);
        stroke(p, elbow, elbow, 5, sleeve.lit);
      } else limb(p, elbow, wrist, 4, sleeve);
    }
    fist(p, hand, look, near);
  });
}

const fist = (p: PixelGrid, hand: Pt, look: Look, near: boolean) =>
  stroke(p, hand, hand, 4, look.glove ? (near ? look.glove.lit : look.glove.mid) : look.skin.lit);

function paintFigure(f: Fighter, look: Look, tick: number): void {
  const pose = bodyPose(f, tick);
  const { down, fore } = axes(pose);
  const shoulder = (side: number): Pt => [
    pose.neck[0] + down[0] * 5 + fore[0] * side * pose.girth,
    pose.neck[1] + down[1] * 5 + fore[1] * side * pose.girth,
  ];
  const angle = pose.weapon;
  // swung back over the shoulder, the weapon passes behind him
  const behind = pose.grip[0] < pose.neck[0];
  const hold = () => {
    if (look.weapon === 'rock') {
      if (pose.holding) rock([pose.grip[0] + 1, pose.grip[1] - 2]);
    } else if (angle !== null) weapon(look, pose.grip, angle);
  };

  figure.clear();
  seam = look.seam;
  if (angle === null && f.z === 0 && look.weapon !== 'rock') weapon(look, [-10, -2], 0, true);
  if (look.scabbard) scabbard(pose, look.scabbard);
  if (behind) hold();
  arm(look, shoulder(4), pose.handFar, false);
  leg(look, [pose.hip[0] + 3, pose.hip[1]], pose.footFar, false);
  leg(look, [pose.hip[0] - 3, pose.hip[1]], pose.footNear, true);
  torso(pose, look);
  head(pose, look);
  if (!behind) {
    hold();
    if (angle !== null && look.weapon !== 'rock') layer((p) => fist(p, pose.handFar, look, false));
  }
  arm(look, shoulder(-4), pose.handNear, true);
}

/** The training post: a bound oak stake on a cross foot. */
function paintPost(): void {
  figure.clear();
  seam = INK;
  layer((p) => {
    p.fill(-8, -4, 17, 4, WOOD.shade);
    p.fill(-4, -56, 9, 54, WOOD.mid);
    p.fill(1, -56, 3, 54, WOOD.lit);
    for (let y = -52; y < -6; y += 7) p.fill(-2 + (y % 3), y, 1, 4, WOOD.shade);
    for (const y of [-44, -42, -22, -20]) p.fill(-4, y, 9, 1, 0xd8c48a);
  });
}

export function drawFighter(g: Gfx, f: Fighter, tick: number): void {
  // the player blinks while invulnerable after a hit
  if (f.kind === 'scholar' && f.invulnTicks > 0 && f.state !== 'hurt' && (f.invulnTicks >> 2) % 2) return;
  if (f.kind === 'pell') paintPost();
  else paintFigure(f, lookOf(f.kind, f.id), tick);
  const flash = f.flashTicks > 0;
  figure.draw(g, Math.round(f.x), Math.round(f.y - f.z), f.face, (c) =>
    flash && c !== INK && c !== seam ? FLASH : c,
  );
}

/** How far from the grip each weapon's point is, for the swing trail. */
const WEAPON_LENGTH = { sword: 42, fork: 41, stick: 32, rock: 0 } as const;

/** Swing trails: the blade's line on the last three ticks. */
export function drawTrails(g: Gfx, f: Fighter, tick: number): void {
  if (f.kind === 'pell' || !weaponPose(f, tick).trail) return;
  const length = WEAPON_LENGTH[lookOf(f.kind, f.id).weapon];
  const fx = Math.round(f.x);
  const fy = Math.round(f.y - f.z);
  for (let k = 1; k <= 3; k++) {
    const { grip, weapon: angle } = bodyPose(f, tick, k);
    const a = ((angle ?? 0) * Math.PI) / 180;
    const at = (d: number): Pt => [fx + f.face * (grip[0] + Math.cos(a) * d), fy + grip[1] + Math.sin(a) * d];
    const [from, to] = [at(17), at(length)];
    thick(g, from[0], from[1], to[0], to[1], 2, INK, 0.45 - k * 0.1);
  }
}

export function drawShadow(g: Gfx, f: Fighter): void {
  const w = f.state === 'down' && f.z === 0 ? 26 + 28 * collapseProgress(f.t) : 26;
  const ww = Math.max(6, Math.round(w * Math.max(0.4, 1 - f.z / 100)));
  const x0 = Math.round(f.x - ww / 2);
  const y0 = Math.round(f.y);
  g.fillStyle(INK, 0.55);
  for (let i = 0; i < ww; i++) {
    if (i % 2 === 0) g.fillRect(x0 + i, y0 - 1, 1, 1);
    else if (i < ww - 1) g.fillRect(x0 + i, y0, 1, 1);
  }
}
