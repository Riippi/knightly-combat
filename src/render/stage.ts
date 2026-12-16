import { STAGE } from '../data/stage';
import { GROUND_MAX_Y, GROUND_MIN_Y, HORIZON_Y, SCREEN_H, SCREEN_W } from '../sim/constants';
import { type Gfx, GOLD, INK, PARCHMENT, RUBRIC, rect, SCENERY, SCENERY_LIGHT, thick } from './draw';

/** The scenery's washes: pale and flat, so the figures' dark outlines stand out in front. */
const WASH = {
  speckDark: 0xdfcc9e,
  speckLight: 0xf2e6c6,
  ruling: 0xe0cda2,
  hatch: 0xcdb88c,
  sun: 0xe2b850,
  wall: 0xefe0ba,
  thatch: 0xd8b878,
  straw: 0xa88850,
  door: 0x5a4028,
  doorSeam: 0x3e2c1a,
  window: 0xe0b040,
  shutter: 0x8a6a46,
  chimney: 0xb8a080,
  stone: 0xd6ccb4,
  stoneDark: 0xb4a88c,
  trunk: 0x8a6a46,
  bark: 0x6a4e30,
  leaf: 0xc4c48a,
  leafDark: 0xa8a870,
  hill: 0xd8d4a4,
  hillHatch: 0xbcb482,
  fence: 0xa88458,
  ground: 0xe2cfa2,
  grass: 0x8a9a58,
  pebble: 0xc8b282,
  dither: 0xd6c08e,
} as const;

/** Where the near scenery stands: on the horizon, behind the ground figures walk on. */
const BASE = HORIZON_Y - 2;

/** The far layer's width: enough to cover the screen at the end of the street, at its slower scroll. */
export const FAR_WIDTH = Math.ceil(SCREEN_W + (STAGE.length - SCREEN_W) * STAGE.farParallax);

/** Where the manor wall begins and its gate stands, near the street's end, where Gabella waits. */
const MANOR_WALL = 1296;
const MANOR_GATE = 1448;

/**
 * The manuscript stage, in three layers baked once into textures: the sky,
 * fixed to the screen; the far hills with a church, a windmill and the
 * castle, scrolling slower for depth; and the street itself, five screens of
 * village from the first huts to the gate of Conte Gabella's manor. Scenery
 * near the figures is drawn at their scale: a hut wall is half a man, the
 * fence comes to his hip. Deterministic: the same street every time.
 */

/** Draws with whole-pixel helpers and a seeded speckle, as the demo did. */
function pen(g: Gfx, seed: number) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const px = (x: number, y: number, c: number) => rect(g, x, y, 1, 1, c);
  const ln = (x0: number, y0: number, x1: number, y1: number, c: number) => thick(g, x0, y0, x1, y1, 1, c);
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: number = WASH.wall,
    edge: number = SCENERY,
  ) => {
    rect(g, x, y, w, h, fill);
    ln(x, y, x + w - 1, y, edge);
    ln(x, y + h - 1, x + w - 1, y + h - 1, edge);
    ln(x, y, x, y + h - 1, edge);
    ln(x + w - 1, y, x + w - 1, y + h - 1, edge);
  };
  const merlons = (x: number, y: number, w: number) => {
    for (let k = x; k < x + w - 1; k += 5) box(k, y - 3, 3, 3);
  };
  return { rnd, px, ln, box, merlons };
}

/** The sky, fixed to the screen: speckled, ruled parchment, the gilded sun and birds. */
export function drawSky(g: Gfx): void {
  const { rnd, px, ln } = pen(g, 4321);
  rect(g, 0, 0, SCREEN_W, SCREEN_H, PARCHMENT);
  for (let i = 0; i < 1600; i++)
    px(rnd() * SCREEN_W, rnd() * SCREEN_H, rnd() < 0.5 ? WASH.speckDark : WASH.speckLight);
  for (let y = 8; y < BASE - 44; y += 9)
    for (let x = 12; x < SCREEN_W - 12; x++) if (rnd() < 0.8) px(x, y, WASH.ruling);
  const sx = 228;
  const sy = 22;
  for (let dy = -8; dy <= 8; dy++) {
    const w = Math.round(Math.sqrt(64 - dy * dy) * 2);
    rect(g, sx - w / 2, sy + dy, w, 1, WASH.sun);
  }
  for (let a = 0; a < 360; a += 4) {
    const t = (a * Math.PI) / 180;
    px(sx + Math.cos(t) * 9, sy + Math.sin(t) * 9, SCENERY);
  }
  for (let k = 0; k < 12; k++) {
    const t = (k * Math.PI) / 6;
    ln(
      sx + Math.cos(t) * 11,
      sy + Math.sin(t) * 11,
      sx + Math.cos(t) * 16,
      sy + Math.sin(t) * 16,
      SCENERY_LIGHT,
    );
  }
  for (const [bx, by] of [
    [150, 20],
    [164, 13],
    [176, 24],
    [290, 12],
  ] as const) {
    ln(bx - 4, by - 2, bx - 1, by, SCENERY);
    ln(bx - 1, by, bx + 3, by - 3, SCENERY);
  }
}

/** The far layer, FAR_WIDTH wide: hills, a church and a windmill early on, Gabella's castle toward the end. */
export function drawFar(g: Gfx): void {
  const { px, ln, box, merlons } = pen(g, 977);
  const farY = BASE - 36;
  const far = (x: number) => Math.round(farY + Math.sin(x * 0.022) * 5 + Math.sin(x * 0.07 + 1) * 2);
  for (let x = 0; x < FAR_WIDTH; x++) {
    px(x, far(x), SCENERY_LIGHT);
    if (x % 6 === 0) {
      px(x, far(x) + 3, WASH.hatch);
      px(x + 1, far(x) + 4, WASH.hatch);
    }
  }

  // a church: the nave, a tower with a spire and a cross
  const cx = 60;
  const cb = far(cx) + 2;
  box(cx, cb - 12, 28, 12);
  box(cx + 26, cb - 24, 9, 24);
  for (let i = 0; i < 10; i++)
    ln(cx + 26 + Math.floor(i / 2), cb - 24 - i, cx + 34 - Math.floor(i / 2), cb - 24 - i, SCENERY);
  ln(cx + 30, cb - 38, cx + 30, cb - 33, SCENERY);
  ln(cx + 28, cb - 36, cx + 32, cb - 36, SCENERY);
  rect(g, cx + 29, cb - 19, 2, 4, INK);
  for (let k = cx + 4; k < cx + 24; k += 6) rect(g, k, cb - 9, 2, 4, INK);

  // a windmill: a tapered tower and four sails
  const wx = 236;
  const wb = far(wx) + 2;
  for (let i = 0; i < 20; i++) {
    const half = 6 - Math.floor(i / 6);
    rect(g, wx - half, wb - i, half * 2, 1, WASH.wall);
    px(wx - half, wb - i, SCENERY);
    px(wx + half - 1, wb - i, SCENERY);
  }
  ln(wx - 3, wb - 20, wx + 2, wb - 20, SCENERY);
  rect(g, wx - 1, wb - 6, 2, 6, INK);
  const hub = [wx, wb - 22] as const;
  for (const [dx, dy] of [
    [11, -9],
    [-9, -11],
    [-11, 9],
    [9, 11],
  ] as const) {
    ln(hub[0], hub[1], hub[0] + dx, hub[1] + dy, SCENERY);
    ln(
      hub[0] + Math.round(dx * 0.4),
      hub[1] + Math.round(dy * 0.4) + 1,
      hub[0] + dx,
      hub[1] + dy + 1,
      SCENERY_LIGHT,
    );
  }

  castle(560, far(596) + 4);

  /** Conte Gabella's castle on the hill, where the taxes go. */
  function castle(x: number, base: number): void {
    box(x + 14, base - 20, 46, 20);
    merlons(x + 15, base - 20, 44);
    box(x + 28, base - 30, 18, 10);
    merlons(x + 28, base - 30, 18);
    box(x, base - 34, 16, 34);
    merlons(x, base - 34, 16);
    box(x + 58, base - 28, 14, 28);
    merlons(x + 58, base - 28, 14);
    rect(g, x + 6, base - 27, 2, 5, INK);
    rect(g, x + 6, base - 16, 2, 5, INK);
    rect(g, x + 64, base - 21, 2, 4, INK);
    rect(g, x + 36, base - 27, 2, 4, INK);
    rect(g, x + 32, base - 10, 10, 10, INK);
    rect(g, x + 33, base - 11, 8, 1, INK);
    rect(g, x + 34, base - 12, 6, 1, INK);
    for (let k = x + 18; k < x + 56; k += 6) px(k, base - 15, SCENERY_LIGHT);
    ln(x + 8, base - 48, x + 8, base - 37, SCENERY);
    rect(g, x + 9, base - 48, 8, 2, RUBRIC);
    rect(g, x + 9, base - 46, 5, 2, RUBRIC);
    rect(g, x + 9, base - 44, 2, 1, RUBRIC);
  }
}

/** The street, STAGE.length wide: near hills, the village, its fence, the manor at the end, and the ground. */
export function drawStreet(g: Gfx): void {
  const W = STAGE.length;
  const { rnd, px, ln, box } = pen(g, 2718);

  // near hills with a pale green wash, down to the horizon
  const near = (x: number) => Math.round(BASE - 20 + Math.sin(x * 0.035 + 2) * 4 + Math.sin(x * 0.1) * 2);
  for (let x = 0; x < W; x++) {
    const h = near(x);
    rect(g, x, h, 1, HORIZON_Y - h, WASH.hill);
    px(x, h, SCENERY);
    if (x % 4 === 0) px(x + 1, h + 3, WASH.hillHatch);
  }

  // the first fight: the village as the demo had it
  hut(4, 54, 30, 18, {});
  tree(160, 24, [
    [0, -8, 12],
    [-9, -2, 9],
    [9, -1, 9],
    [0, -18, 8],
  ]);
  hut(180, 58, 32, 20, { chimney: true, doorAt: 0.2, winAt: 0.66 });
  tree(254, 18, [
    [0, -6, 9],
    [-6, 0, 7],
    [7, 0, 7],
  ]);
  hut(272, 54, 28, 17, { doorAt: 0.3, winAt: 0.7 });
  // the walk on and the second fight
  well(352);
  hut(392, 56, 30, 19, { doorAt: 0.62, winAt: 0.16 });
  haystack(470);
  tree(520, 22, [
    [0, -8, 11],
    [-8, -1, 8],
    [8, -2, 8],
  ]);
  hut(552, 60, 32, 21, { chimney: true, doorAt: 0.25, winAt: 0.68 });
  haystack(632);
  hut(664, 52, 28, 17, { doorAt: 0.55, winAt: 0.2 });
  // the third
  tree(748, 26, [
    [0, -10, 12],
    [-10, -2, 9],
    [10, -3, 9],
    [0, -20, 8],
  ]);
  hut(780, 56, 30, 19, { doorAt: 0.3, winAt: 0.7 });
  well(860);
  hut(900, 60, 32, 21, { chimney: true, doorAt: 0.6, winAt: 0.18 });
  haystack(986);
  tree(1030, 20, [
    [0, -6, 10],
    [-7, 0, 7],
    [7, 0, 7],
  ]);
  hut(1060, 54, 29, 18, { doorAt: 0.2, winAt: 0.64 });
  hut(1140, 56, 30, 19, { chimney: true, doorAt: 0.58, winAt: 0.2 });
  tree(1232, 24, [
    [0, -8, 12],
    [-9, -2, 9],
    [9, -1, 9],
  ]);
  // the master's: the wall and gate of Conte Gabella's manor
  manor();

  // wattle fence at hip height, in front of the village, up to the manor wall
  const fenceTop = HORIZON_Y - 21;
  for (let x = 2; x < MANOR_WALL - 4; x += 16) {
    box(x, fenceTop, 3, 21, WASH.fence);
    px(x + 1, fenceTop - 1, SCENERY);
  }
  for (const y of [fenceTop + 6, fenceTop + 14]) {
    ln(0, y, MANOR_WALL - 4, y, SCENERY);
    ln(0, y + 1, MANOR_WALL - 4, y + 1, SCENERY_LIGHT);
  }

  // the ground: darker parchment, grass at the edge, ink hatching that thickens toward the viewer
  rect(g, 0, HORIZON_Y, W, SCREEN_H - HORIZON_Y, WASH.ground);
  ln(0, HORIZON_Y, W, HORIZON_Y, SCENERY);
  for (let x = 0; x < W; x += 2)
    if (rnd() < 0.6) {
      const h = 2 + ((rnd() * 3) | 0);
      ln(x, HORIZON_Y + 1, x + (rnd() < 0.5 ? -1 : 1), HORIZON_Y + 1 + h, WASH.grass);
    }
  const hatchFrom = HORIZON_Y + 6;
  for (let y = hatchFrom; y < SCREEN_H; y += 4) {
    const density = 0.12 + ((y - hatchFrom) / (SCREEN_H - hatchFrom)) * 0.45;
    for (let x = 0; x < W; x += 6) if (rnd() < density) ln(x, y, x + 3 + ((rnd() * 4) | 0), y, WASH.hatch);
  }
  for (let i = 0; i < (W / SCREEN_W) * 16; i++) {
    const x = (rnd() * W) | 0;
    const y = GROUND_MIN_Y + 2 + ((rnd() * (GROUND_MAX_Y - GROUND_MIN_Y - 4)) | 0);
    rect(g, x, y, 3, 2, WASH.pebble);
    rect(g, x, y + 2, 3, 1, SCENERY_LIGHT);
  }
  const third = (GROUND_MAX_Y - GROUND_MIN_Y) / 3;
  for (let x = 0; x < W; x += 7) {
    rect(g, x, Math.round(GROUND_MIN_Y + third), 4, 1, WASH.pebble);
    rect(g, x + 3, Math.round(GROUND_MIN_Y + third * 2), 4, 1, WASH.pebble);
  }
  for (let y = SCREEN_H - 12; y < SCREEN_H; y++) for (let x = y % 2; x < W; x += 2) px(x, y, WASH.dither);

  /** A tree: overlapping round blobs of wash, inked only on the outside edge. */
  function tree(cx: number, trunkH: number, blobs: readonly (readonly [number, number, number])[]): void {
    box(cx - 2, BASE - trunkH, 5, trunkH, WASH.trunk);
    ln(cx, BASE - trunkH + 4, cx, BASE - 2, WASH.bark);
    const top = BASE - trunkH;
    const inside = (x: number, y: number) =>
      blobs.some(([bx, by, br]) => (x - cx - bx) ** 2 + (y - top - by) ** 2 <= br * br);
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const [bx, by, br] of blobs) {
      x0 = Math.min(x0, cx + bx - br);
      x1 = Math.max(x1, cx + bx + br);
      y0 = Math.min(y0, top + by - br);
      y1 = Math.max(y1, top + by + br);
    }
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        px(x, y, edge ? SCENERY : (x * 7 + y * 3) % 11 === 0 ? WASH.leafDark : WASH.leaf);
      }
  }

  /** A half-timbered hut with a thatched roof, a plank door and a shuttered window. */
  function hut(
    x: number,
    w: number,
    wallH: number,
    roofH: number,
    o: { chimney?: boolean; doorAt?: number; winAt?: number },
  ): void {
    const top = BASE - wallH;
    const beam = top + Math.round(wallH * 0.45);
    box(x, top, w, wallH);
    ln(x + 3, top, x + 3, BASE - 1, SCENERY_LIGHT);
    ln(x + w - 4, top, x + w - 4, BASE - 1, SCENERY_LIGHT);
    ln(x, beam, x + w - 1, beam, SCENERY_LIGHT);
    ln(x + 4, beam, x + 12, top + 1, SCENERY_LIGHT);
    ln(x + w - 5, beam, x + w - 13, top + 1, SCENERY_LIGHT);
    const dx = x + Math.round(w * (o.doorAt ?? 0.58));
    box(dx, BASE - 19, 10, 19, WASH.door);
    ln(dx + 5, BASE - 18, dx + 5, BASE - 2, WASH.doorSeam);
    rect(g, dx + 7, BASE - 10, 1, 2, GOLD);
    const wx = x + Math.round(w * (o.winAt ?? 0.2));
    box(wx, top + 8, 9, 8, WASH.window);
    ln(wx + 4, top + 8, wx + 4, top + 15, SCENERY);
    ln(wx, top + 11, wx + 8, top + 11, SCENERY);
    box(wx - 4, top + 8, 4, 8, WASH.shutter);
    // thatch: a trapezoid of straw rows, overhanging the walls
    for (let i = 0; i < roofH; i++) {
      const k = (i + 1) / roofH;
      const rw = Math.round(w * 0.4 + (w + 10 - w * 0.4) * k);
      const lx = Math.round(x + w / 2 - rw / 2);
      const y = top - roofH + i;
      rect(g, lx, y, rw, 1, WASH.thatch);
      px(lx, y, SCENERY);
      px(lx + rw - 1, y, SCENERY);
      for (let q = ((i >> 1) % 3) + 1; q < rw - 1; q += 3) if ((i + q) % 4 !== 0) px(lx + q, y, WASH.straw);
    }
    const tw = Math.round(w * 0.4 + (w + 10 - w * 0.4) / roofH);
    ln(Math.round(x + w / 2 - tw / 2), top - roofH, Math.round(x + w / 2 + tw / 2) - 1, top - roofH, SCENERY);
    ln(x - 5, top, x + w + 4, top, SCENERY);
    ln(x - 5, top + 1, x + w + 4, top + 1, WASH.straw);
    if (o.chimney) {
      const cx = x + Math.round(w * 0.7);
      box(cx, top - roofH - 6, 6, 12, WASH.chimney);
      // smoke, kept below the HUD
      for (let i = 0; i < 10; i++)
        px(cx + 3 + Math.round(Math.sin(i * 0.7) * 3), top - roofH - 8 - i * 2, SCENERY_LIGHT);
    }
  }

  /** A stone well with a little roof on two posts. */
  function well(x: number): void {
    box(x, BASE - 10, 20, 10, WASH.stone);
    for (let k = x + 3; k < x + 18; k += 5) ln(k, BASE - 9, k, BASE - 2, WASH.stoneDark);
    ln(x + 1, BASE - 6, x + 18, BASE - 6, WASH.stoneDark);
    ln(x + 3, BASE - 27, x + 3, BASE - 11, SCENERY);
    ln(x + 16, BASE - 27, x + 16, BASE - 11, SCENERY);
    for (let i = 0; i < 6; i++) {
      const half = 3 + i * 2;
      rect(g, x + 10 - half, BASE - 33 + i, half * 2, 1, WASH.thatch);
      px(x + 10 - half, BASE - 33 + i, SCENERY);
      px(x + 9 + half, BASE - 33 + i, SCENERY);
    }
    ln(x - 2, BASE - 27, x + 21, BASE - 27, SCENERY);
    ln(x + 10, BASE - 26, x + 10, BASE - 18, WASH.bark);
    box(x + 8, BASE - 18, 5, 4, WASH.door);
  }

  /** A haystack: a dome of straw, raked in rows. */
  function haystack(x: number): void {
    const w = 26;
    const h = 17;
    for (let i = 0; i < h; i++) {
      const k = Math.sqrt(1 - ((h - i) / h) ** 2);
      const half = Math.max(2, Math.round((w / 2) * k));
      const y = BASE - h + i;
      rect(g, x + w / 2 - half, y, half * 2, 1, WASH.thatch);
      px(x + w / 2 - half, y, SCENERY);
      px(x + w / 2 + half - 1, y, SCENERY);
      if (i % 3 === 1) for (let q = -half + 2; q < half - 2; q += 3) px(x + w / 2 + q, y, WASH.straw);
    }
    ln(x + w / 2 - 2, BASE - h, x + w / 2 + 1, BASE - h, SCENERY);
  }

  /** The manor: a crenellated stone wall to the street's end, broken by a gatehouse flying Gabella's red. */
  function manor(): void {
    const top = BASE - 36;
    box(MANOR_WALL, top, W - MANOR_WALL, 36, WASH.stone);
    for (let k = MANOR_WALL + 2; k < W - 3; k += 6) box(k, top - 4, 4, 4, WASH.stone);
    for (let row = 0, y = top + 6; y < BASE - 2; row++, y += 6)
      for (let x = MANOR_WALL + (row % 2 ? 3 : 7); x < W - 2; x += 9) ln(x, y, x + 5, y, WASH.stoneDark);
    // the gatehouse: two towers and an arch with the portcullis down
    const gx = MANOR_GATE;
    const gw = 72;
    const gt = BASE - 60;
    box(gx, gt, 20, 60, WASH.stone);
    box(gx + gw - 20, gt, 20, 60, WASH.stone);
    box(gx + 19, gt + 12, gw - 38, 48, WASH.stone);
    for (const tx of [gx, gx + gw - 20]) {
      for (let k = tx + 1; k < tx + 19; k += 5) box(k, gt - 4, 3, 4, WASH.stone);
      rect(g, tx + 9, gt + 12, 2, 7, INK);
      rect(g, tx + 9, gt + 30, 2, 7, INK);
    }
    const ax = gx + 22;
    const aw = gw - 44;
    for (let i = 0; i < 8; i++) {
      const half = Math.round((aw / 2) * Math.sqrt(1 - ((8 - i) / 8) ** 2));
      rect(g, ax + aw / 2 - half, gt + 26 + i, half * 2, 1, INK);
    }
    rect(g, ax, gt + 34, aw, 26, INK);
    for (let x = ax + 3; x < ax + aw - 1; x += 5) ln(x, gt + 28, x, BASE - 1, SCENERY_LIGHT);
    for (let y = gt + 36; y < BASE - 1; y += 6) ln(ax + 1, y, ax + aw - 2, y, SCENERY_LIGHT);
    // Gabella's banners hang from the towers
    for (const bx of [gx + 4, gx + gw - 16]) {
      rect(g, bx, gt + 4, 12, 22, RUBRIC);
      ln(bx, gt + 4, bx + 11, gt + 4, INK);
      for (let i = 0; i < 4; i++) rect(g, bx + i, gt + 26 + i, 12 - i * 2, 1, RUBRIC);
      rect(g, bx + 4, gt + 10, 4, 4, GOLD);
      rect(g, bx + 3, gt + 9, 1, 2, GOLD);
      rect(g, bx + 8, gt + 9, 1, 2, GOLD);
    }
  }
}

/** The rubricated frame around the page, drawn over everything on the screen. */
export function drawFrame(g: Gfx): void {
  thick(g, 1, 1, SCREEN_W - 2, 1, 1, RUBRIC);
  thick(g, 1, SCREEN_H - 2, SCREEN_W - 2, SCREEN_H - 2, 1, RUBRIC);
  thick(g, 1, 1, 1, SCREEN_H - 2, 1, RUBRIC);
  thick(g, SCREEN_W - 2, 1, SCREEN_W - 2, SCREEN_H - 2, 1, RUBRIC);
}
