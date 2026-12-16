import type { GameObjects } from 'phaser';

export type Gfx = GameObjects.Graphics;

/** The manuscript palette (docs/handoff.md, Art and audio direction). */
export const INK = 0x2a1c10;
export const SCENERY = 0x7a6040;
export const SCENERY_LIGHT = 0xa88c62;
export const RUBRIC = 0xa8281e;
export const INK_BLUE = 0x2a4a8a;
export const GOLD = 0xc8961e;
export const PARCHMENT = 0xead9b0;
export const HALO = 0xf4ead0;

/** A rectangle on whole pixels. */
export function rect(g: Gfx, x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

/** A stroke drawn with a square brush w pixels wide, so lines stay on the pixel grid. */
export function thick(
  g: Gfx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  color: number,
  alpha = 1,
): void {
  g.fillStyle(color, alpha);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const n = Math.max(1, Math.abs(dx), Math.abs(dy)) | 0;
  const o = (w - 1) >> 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    g.fillRect(Math.round(x0 + dx * t) - o, Math.round(y0 + dy * t) - o, w, w);
  }
}
