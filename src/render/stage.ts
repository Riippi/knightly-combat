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

/**
 * The manuscript stage, ported from the demo: a ruled parchment page with a
 * gilded sun, the castle on the hill where the taxes go, three thatched huts,
 * trees and a wattle fence, and the inked ground. Scenery near the figures is
 * drawn at their scale (a hut wall is half a man, the fence comes to his hip).
 * The horizon sits higher than in the demo, so the ground is deep enough for
 * 64 px figures to stand one behind another. Deterministic, drawn once.
 */
export function drawStage(g: Gfx): void {
  let seed = 4321;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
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

  // the page: speckled parchment, faint ruling lines like a scribe's
  rect(g, 0, 0, SCREEN_W, SCREEN_H, PARCHMENT);
  for (let i = 0; i < 1600; i++)
    px(rnd() * SCREEN_W, rnd() * SCREEN_H, rnd() < 0.5 ? WASH.speckDark : WASH.speckLight);
  for (let y = 8; y < BASE - 44; y += 9)
    for (let x = 12; x < SCREEN_W - 12; x++) if (rnd() < 0.8) px(x, y, WASH.ruling);

  // gilded sun with inked rays, and birds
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

  // far hills: an inked outline with sparse hatching
  const farY = BASE - 36;
  const far = (x: number) => Math.round(farY + Math.sin(x * 0.022) * 5 + Math.sin(x * 0.07 + 1) * 2);
  for (let x = 0; x < SCREEN_W; x++) {
    px(x, far(x), SCENERY_LIGHT);
    if (x % 6 === 0) {
      px(x, far(x) + 3, WASH.hatch);
      px(x + 1, far(x) + 4, WASH.hatch);
    }
  }

  castle(96, BASE - 30);

  // near hills with a pale green wash, down to the horizon
  const near = (x: number) => Math.round(BASE - 20 + Math.sin(x * 0.035 + 2) * 4 + Math.sin(x * 0.1) * 2);
  for (let x = 0; x < SCREEN_W; x++) {
    const h = near(x);
    rect(g, x, h, 1, HORIZON_Y - h, WASH.hill);
    px(x, h, SCENERY);
    if (x % 4 === 0) px(x + 1, h + 3, WASH.hillHatch);
  }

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

  // wattle fence at hip height, in front of the village
  const fenceTop = HORIZON_Y - 21;
  for (let x = 2; x < SCREEN_W; x += 16) {
    box(x, fenceTop, 3, 21, WASH.fence);
    px(x + 1, fenceTop - 1, SCENERY);
  }
  for (const y of [fenceTop + 6, fenceTop + 14]) {
    ln(0, y, SCREEN_W, y, SCENERY);
    ln(0, y + 1, SCREEN_W, y + 1, SCENERY_LIGHT);
  }

  // the ground: darker parchment, grass at the edge, ink hatching that thickens toward the viewer
  rect(g, 0, HORIZON_Y, SCREEN_W, SCREEN_H - HORIZON_Y, WASH.ground);
  ln(0, HORIZON_Y, SCREEN_W, HORIZON_Y, SCENERY);
  for (let x = 0; x < SCREEN_W; x += 2)
    if (rnd() < 0.6) {
      const h = 2 + ((rnd() * 3) | 0);
      ln(x, HORIZON_Y + 1, x + (rnd() < 0.5 ? -1 : 1), HORIZON_Y + 1 + h, WASH.grass);
    }
  const hatchFrom = HORIZON_Y + 6;
  for (let y = hatchFrom; y < SCREEN_H; y += 4) {
    const density = 0.12 + ((y - hatchFrom) / (SCREEN_H - hatchFrom)) * 0.45;
    for (let x = 0; x < SCREEN_W; x += 6)
      if (rnd() < density) ln(x, y, x + 3 + ((rnd() * 4) | 0), y, WASH.hatch);
  }
  for (let i = 0; i < 16; i++) {
    const x = (rnd() * SCREEN_W) | 0;
    const y = GROUND_MIN_Y + 2 + ((rnd() * (GROUND_MAX_Y - GROUND_MIN_Y - 4)) | 0);
    rect(g, x, y, 3, 2, WASH.pebble);
    rect(g, x, y + 2, 3, 1, SCENERY_LIGHT);
  }
  const third = (GROUND_MAX_Y - GROUND_MIN_Y) / 3;
  for (let x = 0; x < SCREEN_W; x += 7) {
    rect(g, x, Math.round(GROUND_MIN_Y + third), 4, 1, WASH.pebble);
    rect(g, x + 3, Math.round(GROUND_MIN_Y + third * 2), 4, 1, WASH.pebble);
  }
  for (let y = SCREEN_H - 12; y < SCREEN_H; y++)
    for (let x = y % 2; x < SCREEN_W; x += 2) px(x, y, WASH.dither);

  // rubricated frame
  thick(g, 1, 1, SCREEN_W - 2, 1, 1, RUBRIC);
  thick(g, 1, SCREEN_H - 2, SCREEN_W - 2, SCREEN_H - 2, 1, RUBRIC);
  thick(g, 1, 1, 1, SCREEN_H - 2, 1, RUBRIC);
  thick(g, SCREEN_W - 2, 1, SCREEN_W - 2, SCREEN_H - 2, 1, RUBRIC);

  /** The castle on the hill, where the taxes go: small with distance. */
  function castle(x: number, base: number): void {
    box(x + 14, base - 20, 46, 20);
    merlons(x + 15, base - 20, 44);
    box(x + 28, base - 30, 18, 10);
    merlons(x + 28, base - 30, 18);
    box(x, base - 34, 16, 34);
    merlons(x, base - 34, 16);
    box(x + 58, base - 28, 14, 28);
    merlons(x + 58, base - 28, 14);
    // arrow slits and the gate
    rect(g, x + 6, base - 27, 2, 5, INK);
    rect(g, x + 6, base - 16, 2, 5, INK);
    rect(g, x + 64, base - 21, 2, 4, INK);
    rect(g, x + 36, base - 27, 2, 4, INK);
    rect(g, x + 32, base - 10, 10, 10, INK);
    rect(g, x + 33, base - 11, 8, 1, INK);
    rect(g, x + 34, base - 12, 6, 1, INK);
    for (let k = x + 18; k < x + 56; k += 6) px(k, base - 15, SCENERY_LIGHT);
    // the banner
    ln(x + 8, base - 48, x + 8, base - 37, SCENERY);
    rect(g, x + 9, base - 48, 8, 2, RUBRIC);
    rect(g, x + 9, base - 46, 5, 2, RUBRIC);
    rect(g, x + 9, base - 44, 2, 1, RUBRIC);
  }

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
}
