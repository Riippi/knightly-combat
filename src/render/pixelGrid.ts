import { type Gfx, rect } from './draw';

const EMPTY = -1;

/**
 * A small canvas of whole pixels. A figure is painted on it part by part, each
 * part stamped with its own ink line, then sent to the screen in one go.
 */
export class PixelGrid {
  private readonly px: Int32Array;
  // the painted area, so clearing and stamping skip the empty rest
  private x0 = Number.POSITIVE_INFINITY;
  private y0 = Number.POSITIVE_INFINITY;
  private x1 = Number.NEGATIVE_INFINITY;
  private y1 = Number.NEGATIVE_INFINITY;

  /** Coordinates run from -originX and -originY, so (0, 0) can be a figure's feet. */
  constructor(
    readonly width: number,
    readonly height: number,
    readonly originX: number,
    readonly originY: number,
  ) {
    this.px = new Int32Array(width * height).fill(EMPTY);
  }

  clear(): void {
    for (let y = this.y0; y <= this.y1; y++) {
      const row = (y + this.originY) * this.width + this.originX;
      this.px.fill(EMPTY, row + this.x0, row + this.x1 + 1);
    }
    this.x0 = this.y0 = Number.POSITIVE_INFINITY;
    this.x1 = this.y1 = Number.NEGATIVE_INFINITY;
  }

  /** The colour at a pixel, or null where nothing is painted. */
  get(x: number, y: number): number | null {
    const gx = x + this.originX;
    const gy = y + this.originY;
    if (gx < 0 || gy < 0 || gx >= this.width || gy >= this.height) return null;
    const c = this.px[gy * this.width + gx] as number;
    return c === EMPTY ? null : c;
  }

  set(x: number, y: number, color: number): void {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const gx = rx + this.originX;
    const gy = ry + this.originY;
    if (gx < 0 || gy < 0 || gx >= this.width || gy >= this.height) return;
    this.px[gy * this.width + gx] = color;
    if (rx < this.x0) this.x0 = rx;
    if (rx > this.x1) this.x1 = rx;
    if (ry < this.y0) this.y0 = ry;
    if (ry > this.y1) this.y1 = ry;
  }

  fill(x: number, y: number, w: number, h: number, color: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color);
  }

  /** A stroke with a brush w pixels wide, its corners rounded off from 4 px up. */
  line(x0: number, y0: number, x1: number, y1: number, w: number, color: number): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const o = (w - 1) >> 1;
    for (let k = 0; k <= n; k++) {
      const cx = Math.round(x0 + ((x1 - x0) * k) / n) - o;
      const cy = Math.round(y0 + ((y1 - y0) * k) / n) - o;
      for (let j = 0; j < w; j++)
        for (let i = 0; i < w; i++) {
          if (w >= 4 && (i === 0 || i === w - 1) && (j === 0 || j === w - 1)) continue;
          this.set(cx + i, cy + j, color);
        }
    }
  }

  /**
   * Lays a part over this grid with a 1 px line around it: `ink` against the
   * background, `seam` where it crosses what is already painted.
   */
  stamp(part: PixelGrid, ink: number, seam: number): void {
    for (let y = part.y0 - 1; y <= part.y1 + 1; y++)
      for (let x = part.x0 - 1; x <= part.x1 + 1; x++) {
        const c = part.get(x, y);
        if (c !== null) this.set(x, y, c);
        else if (
          part.get(x - 1, y) !== null ||
          part.get(x + 1, y) !== null ||
          part.get(x, y - 1) !== null ||
          part.get(x, y + 1) !== null
        ) {
          const under = this.get(x, y);
          this.set(x, y, under === null || under === ink ? ink : seam);
        }
      }
  }

  /** Draws the grid with its origin at (x, y), mirrored when facing left, in runs of one colour. */
  draw(g: Gfx, x: number, y: number, face: 1 | -1, recolor: (c: number) => number = (c) => c): void {
    for (let py = this.y0; py <= this.y1; py++) {
      let start = this.x0;
      while (start <= this.x1) {
        const c = this.get(start, py);
        let end = start + 1;
        while (end <= this.x1 && this.get(end, py) === c) end++;
        if (c !== null) rect(g, face > 0 ? x + start : x - end + 1, y + py, end - start, 1, recolor(c));
        start = end;
      }
    }
  }
}
