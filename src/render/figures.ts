import { TARGET } from '../data/fighters';
import type { Fighter } from '../sim/types';
import { collapsePose, collapseProgress, type Pt } from './collapse';
import { type Gfx, GOLD, INK, rect, thick } from './draw';
import { type WeaponPose, weaponPose } from './pose';
import { drawScholar, scholarHand } from './scholar';

/**
 * The scholar's foes: placeholder figures, 64 px tall, built from flat parts
 * and wrapped in a 1 px ink line. They stand in until the pixel-art sprite
 * sheets exist; the proportions follow docs/handoff.md (small head, long legs,
 * short doublet). The scholar himself is drawn in scholar.ts.
 */

interface Look {
  skin: number;
  body: number;
  legBack: number;
  legFront: number;
  shoes: number;
  head: number;
  weapon: 'sword' | 'stick' | 'fork' | 'rock' | null;
  garter: boolean;
  tunic: boolean;
  /** What sits on the head, drawn in the `head` colour: hair or cap, a wide straw hat, a hood. */
  hat: 'hair' | 'straw' | 'hood';
  crown: boolean;
  beard: boolean;
}

const plain = { hat: 'hair', crown: false, beard: false } as const;

const LOOKS: Record<Exclude<Fighter['kind'], 'scholar'>, Look> = {
  stick: {
    skin: 0xd8a878,
    body: 0xa0804e,
    legBack: 0x8a6a48,
    legFront: 0x8a6a48,
    shoes: 0x4a3420,
    head: 0x6e5a3a,
    weapon: 'stick',
    garter: false,
    tunic: true,
    ...plain,
  },
  fork: {
    skin: 0xd0a070,
    body: 0x8a6a7a,
    legBack: 0x6e5a46,
    legFront: 0x6e5a46,
    shoes: 0x3a2a1a,
    head: 0x5e4a56,
    weapon: 'fork',
    garter: false,
    tunic: true,
    ...plain,
    hat: 'hood',
  },
  rock: {
    skin: 0xe0b080,
    body: 0x7e8a5a,
    legBack: 0x8a7458,
    legFront: 0x8a7458,
    shoes: 0x4a3420,
    head: 0xc8a850,
    weapon: 'rock',
    garter: false,
    tunic: true,
    ...plain,
    hat: 'straw',
  },
  gabella: {
    skin: 0xe8c098,
    body: 0x8e2a2a,
    legBack: 0x3a3038,
    legFront: 0xc8a040,
    shoes: INK,
    head: 0x2a1c10,
    weapon: 'sword',
    garter: true,
    tunic: false,
    hat: 'hair',
    crown: true,
    beard: true,
  },
  pell: {
    skin: 0x8a6a46,
    body: 0x8a6a46,
    legBack: 0x8a6a46,
    legFront: 0x8a6a46,
    shoes: 0x6a4e30,
    head: 0x8a6a46,
    weapon: null,
    garter: false,
    tunic: false,
    ...plain,
  },
};

type Part =
  | { k: 'r'; x: number; y: number; w: number; h: number; c: number }
  | { k: 'l'; x0: number; y0: number; x1: number; y1: number; w: number; c: number };

const ARM = 12;
const FLASH = 0xfffaf0;

function handAt(p: WeaponPose, sx: number, sy: number, face: number): [number, number] {
  const aa = ((p.angle * 0.45 + 35) * Math.PI) / 180;
  return [sx + face * (Math.cos(aa) * ARM + p.ext), sy + Math.sin(aa) * ARM];
}

function weaponParts(parts: Part[], look: Look, hx: number, hy: number, p: WeaponPose, face: number): void {
  const a = (p.angle * Math.PI) / 180;
  const ux = face * Math.cos(a);
  const uy = Math.sin(a);
  if (look.weapon === 'sword') {
    parts.push({
      k: 'l',
      x0: hx - ux * 9,
      y0: hy - uy * 9,
      x1: hx + ux * 2,
      y1: hy + uy * 2,
      w: 2,
      c: 0x5a3a1a,
    });
    parts.push({
      k: 'l',
      x0: hx + ux * 3 - uy * 5,
      y0: hy + uy * 3 + ux * 5,
      x1: hx + ux * 3 + uy * 5,
      y1: hy + uy * 3 - ux * 5,
      w: 2,
      c: 0xa8b0b8,
    });
    parts.push({
      k: 'l',
      x0: hx + ux * 4,
      y0: hy + uy * 4,
      x1: hx + ux * 42,
      y1: hy + uy * 42,
      w: 2,
      c: 0xd8dee6,
    });
  } else if (look.weapon === 'fork') {
    // a long ash shaft and three iron tines
    parts.push({
      k: 'l',
      x0: hx - ux * 16,
      y0: hy - uy * 16,
      x1: hx + ux * 34,
      y1: hy + uy * 34,
      w: 2,
      c: 0x8a6a3a,
    });
    const bx = hx + ux * 34;
    const by = hy + uy * 34;
    parts.push({
      k: 'l',
      x0: bx - uy * 4,
      y0: by + ux * 4,
      x1: bx + uy * 4,
      y1: by - ux * 4,
      w: 1,
      c: 0x6a6a6a,
    });
    for (const o of [-4, 0, 4]) {
      const tx = bx + uy * o;
      const ty = by - ux * o;
      parts.push({ k: 'l', x0: tx, y0: ty, x1: tx + ux * 7, y1: ty + uy * 7, w: 1, c: 0x6a6a6a });
    }
  } else if (look.weapon === 'rock') {
    if (p.holding)
      parts.push({ k: 'r', x: Math.round(hx) - 3, y: Math.round(hy) - 5, w: 6, h: 5, c: 0x9a9690 });
  } else if (look.weapon === 'stick') {
    parts.push({
      k: 'l',
      x0: hx - ux * 7,
      y0: hy - uy * 7,
      x1: hx + ux * 32,
      y1: hy + uy * 32,
      w: 2,
      c: 0x7a5230,
    });
  }
}

/** Swing trails: the blade's line on the last three ticks. */
export function drawTrails(g: Gfx, f: Fighter, tick: number): void {
  const weapon = f.kind === 'scholar' ? 'sword' : LOOKS[f.kind].weapon;
  if (!weapon || !weaponPose(f, tick).trail) return;
  const len = weapon === 'sword' ? 42 : weapon === 'fork' ? 40 : 32;
  const fx = Math.round(f.x);
  const fy = Math.round(f.y - f.z);
  for (let k = 1; k <= 3; k++) {
    const q = weaponPose(f, tick, k);
    const [hx, hy] = f.kind === 'scholar' ? scholarHand(f, tick, k) : handAt(q, fx + f.face, fy - 48, f.face);
    const a = (q.angle * Math.PI) / 180;
    const ux = f.face * Math.cos(a);
    const uy = Math.sin(a);
    thick(g, hx + ux * 17, hy + uy * 17, hx + ux * len, hy + uy * len, 2, INK, 0.45 - k * 0.1);
  }
}

/**
 * A felled fighter collapses: staggers, drops to his knees, slumps forward
 * and lies face down. Drawn from a stick skeleton with thick strokes, the
 * weapon dropped on the ground beside him. In the air he holds the slump.
 */
function collapseParts(parts: Part[], look: Look, f: Fighter, fx: number, fy: number): void {
  const s = collapsePose(f.z > 0 ? TARGET.collapse.slump : f.t);
  const X = (p: Pt) => fx + f.face * p[0];
  const Y = (p: Pt) => fy + p[1];
  const seg = (a: Pt, b: Pt, w: number, c: number) =>
    parts.push({ k: 'l', x0: X(a), y0: Y(a), x1: X(b), y1: Y(b), w, c });
  const box = (p: Pt, w: number, h: number, c: number) =>
    parts.push({ k: 'r', x: Math.round(X(p) - w / 2), y: Math.round(Y(p) - h / 2), w, h, c });

  if (look.weapon && look.weapon !== 'rock' && f.z === 0) {
    const c = look.weapon === 'sword' ? 0xd8dee6 : look.weapon === 'fork' ? 0x8a6a3a : 0x7a5230;
    parts.push({ k: 'l', x0: fx - f.face * 12, y0: fy - 1, x1: fx + f.face * 26, y1: fy - 2, w: 2, c });
  }
  seg(s.hip, s.kneeBack, 4, look.legBack);
  seg(s.kneeBack, s.footBack, 4, look.legBack);
  box(s.footBack, 5, 3, look.shoes);
  seg(s.hip, s.kneeFront, 4, look.legFront);
  seg(s.kneeFront, s.footFront, 4, look.legFront);
  box(s.footFront, 5, 3, look.shoes);
  if (look.garter) box(s.kneeFront, 4, 2, GOLD);
  if (look.tunic)
    seg(s.hip, [(s.kneeFront[0] + s.hip[0]) / 2, (s.kneeFront[1] + s.hip[1]) / 2], 12, look.body);
  seg(s.hip, s.neck, look.tunic ? 12 : 10, look.body);
  seg(s.neck, s.hand, 3, look.body);
  box(s.hand, 3, 3, look.skin);
  // hair or cap on the crown of the head, which points from the neck to the head
  const dx = s.head[0] - s.neck[0];
  const dy = s.head[1] - s.neck[1];
  const d = Math.hypot(dx, dy) || 1;
  box(s.head, 7, 7, look.skin);
  box([s.head[0] + (dx / d) * 3, s.head[1] + (dy / d) * 3], 7, 4, look.head);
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

export function drawFighter(g: Gfx, f: Fighter, tick: number): void {
  if (f.kind === 'scholar') {
    // the player blinks while invulnerable after a hit
    if (f.invulnTicks === 0 || f.state === 'hurt' || (f.invulnTicks >> 2) % 2 === 0) drawScholar(g, f, tick);
    return;
  }
  const look = LOOKS[f.kind];
  const fx = Math.round(f.x);
  const fy = Math.round(f.y - f.z);
  const face = f.face;
  const parts: Part[] = [];
  // a facing-aware rectangle: dx counts forward from the centre column
  const R = (dx: number, y: number, w: number, h: number, c: number) =>
    parts.push({ k: 'r', x: face > 0 ? fx + dx : fx - dx - w + 1, y, w, h, c });

  if (f.kind === 'pell') {
    R(-4, fy - 56, 9, 54, look.body);
    R(-8, fy - 4, 17, 4, look.shoes);
  } else if (f.state === 'down') {
    collapseParts(parts, look, f, fx, fy);
  } else {
    const pose = weaponPose(f, tick);
    const walking = f.state === 'walk';
    const phase = walking ? Math.floor(f.walkTicks / 7) % 4 : -1;
    const stride: [number, number] =
      phase < 0
        ? [6, -6]
        : ([
            [8, -8],
            [2, -2],
            [-8, 8],
            [-2, 2],
          ][phase] as [number, number]);
    const bob = phase === 1 || phase === 3 ? -2 : 0;
    const hipY = fy - 30 + bob;
    const ty = fy - 52 + bob;
    const hy = ty - 11;
    const leg = (hip: number, foot: number, c: number) => {
      parts.push({ k: 'l', x0: fx + face * hip, y0: hipY, x1: fx + face * foot, y1: fy - 4, w: 4, c });
      R(foot - 2, fy - 3, 7, 3, look.shoes);
    };
    leg(-2, stride[1], look.legBack);
    leg(1, stride[0], look.legFront);
    if (look.garter) {
      const k = 0.55;
      parts.push({
        k: 'r',
        x: Math.round(fx + face * (1 + (stride[0] - 1) * k)) - 1,
        y: Math.round(hipY + (fy - 4 - hipY) * k),
        w: 4,
        h: 2,
        c: GOLD,
      });
    }
    if (look.tunic) R(-6, ty, 13, 28, look.body);
    else R(-5, ty, 11, 22, look.body);
    R(-1, ty - 2, 3, 2, look.skin);
    R(-3, hy, 7, 9, look.skin);
    R(2, hy + 3, 1, 1, INK);
    if (look.hat === 'hood') {
      R(-5, hy - 2, 10, 4, look.head);
      R(-5, hy + 2, 4, 8, look.head);
      R(-7, ty - 2, 15, 4, look.head);
    } else if (look.hat === 'straw') {
      R(-8, hy - 1, 17, 2, look.head);
      R(-4, hy - 4, 9, 3, look.head);
    } else {
      R(-4, hy - 1, 8, 3, look.head);
    }
    if (look.beard) {
      R(0, hy + 6, 5, 3, look.head);
      R(-2, hy + 5, 2, 3, look.head);
    }
    if (look.crown) {
      R(-4, hy - 4, 9, 3, GOLD);
      R(-4, hy - 6, 1, 2, GOLD);
      R(0, hy - 7, 1, 3, GOLD);
      R(4, hy - 6, 1, 2, GOLD);
      R(0, hy - 4, 1, 1, 0xa8281e);
    }
    const sx = fx + face;
    const sy = ty + 4;
    const [hx, hy2] = handAt(pose, sx, sy, face);
    parts.push({ k: 'l', x0: sx, y0: sy, x1: hx, y1: hy2, w: 3, c: look.body });
    weaponParts(parts, look, hx, hy2, pose, face);
    parts.push({ k: 'r', x: Math.round(hx) - 1, y: Math.round(hy2) - 1, w: 3, h: 3, c: look.skin });
  }

  // ink line first, one pixel wider on every side, then the flat colour on top
  for (const p of parts) {
    if (p.k === 'r') rect(g, p.x - 1, p.y - 1, p.w + 2, p.h + 2, INK);
    else thick(g, p.x0, p.y0, p.x1, p.y1, p.w + 2, INK);
  }
  const flash = f.flashTicks > 0;
  for (const p of parts) {
    const c = flash ? FLASH : p.c;
    if (p.k === 'r') rect(g, p.x, p.y, p.w, p.h, c);
    else thick(g, p.x0, p.y0, p.x1, p.y1, p.w, c);
  }
}
