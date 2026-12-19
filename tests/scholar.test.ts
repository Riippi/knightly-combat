import { describe, expect, it } from 'vitest';
import { MOVES, type MoveId, moveTotal } from '../src/data/moves';
import type { Gfx } from '../src/render/draw';
import { drawScholar } from '../src/render/scholar';
import type { Facing, Fighter } from '../src/sim/types';
import { addFighter, createWorld } from '../src/sim/world';

const FEET = { x: 100, y: 150 };

/** Draws the scholar on a bare canvas and returns the colour of every painted pixel. */
function paint(state: Partial<Fighter>, face: Facing = 1): Map<string, number> {
  const f = addFighter(createWorld(), 'scholar', FEET.x, FEET.y);
  Object.assign(f, { ...FEET, face, ...state });
  const px = new Map<string, number>();
  let color = 0;
  const g = {
    fillStyle: (c: number) => {
      color = c;
    },
    fillRect: (x: number, y: number, w: number, h: number) => {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px.set(`${x + i},${y + j}`, color);
    },
  } as unknown as Gfx;
  drawScholar(g, f, 0);
  return px;
}

const points = (px: Map<string, number>) =>
  [...px.keys()].map((k) => k.split(',').map(Number) as [number, number]);
const striking = (id: MoveId, t: number): Partial<Fighter> => ({
  state: 'attack',
  t,
  attack: { move: MOVES[id], struck: new Set(), doubled: false },
});

describe('the scholar figure', () => {
  it('stands 64 px tall on the ground line, his ink line around him', () => {
    // body only: the sword is ahead of him, below the top of his head
    const ys = points(paint({})).map(([, y]) => y);
    expect(Math.max(...ys)).toBe(FEET.y);
    expect(FEET.y - Math.min(...ys)).toBeGreaterThanOrEqual(63);
    expect(FEET.y - Math.min(...ys)).toBeLessThanOrEqual(66);
  });

  it('is an exact mirror image facing left', () => {
    const right = paint(striking('punta', 10));
    const left = paint(striking('punta', 10), -1);
    expect(left.size).toBe(right.size);
    for (const [x, y] of points(right))
      expect(left.get(`${2 * FEET.x - x},${y}`)).toBe(right.get(`${x},${y}`));
  });

  it('draws the sword whole through every tick of every cut and thrust', () => {
    for (const id of ['fendente', 'sottano', 'mezzano', 'punta'] as const)
      for (let t = 0; t <= moveTotal(MOVES[id]); t++) {
        const xy = points(paint(striking(id, t)));
        // the canvas he is painted on ends 88 px to each side and 114 px up
        expect(Math.max(...xy.map(([x]) => Math.abs(x - FEET.x)))).toBeLessThan(87);
        expect(FEET.y - Math.min(...xy.map(([, y]) => y))).toBeLessThan(114);
      }
  });

  it('collapses to lie on the ground', () => {
    const ys = points(paint({ state: 'down', t: 60 })).map(([, y]) => y);
    expect(FEET.y - Math.min(...ys)).toBeLessThan(20);
    expect(Math.max(...ys)).toBeLessThanOrEqual(FEET.y + 2);
  });

  it('flashes pale when struck, keeping only his ink lines', () => {
    expect(new Set(paint({ flashTicks: 3 }).values()).size).toBe(3);
  });
});
