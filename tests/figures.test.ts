import { describe, expect, it } from 'vitest';
import type { FighterKind } from '../src/data/fighters';
import { MOVES, type MoveId, moveTotal } from '../src/data/moves';
import type { Gfx } from '../src/render/draw';
import { drawFighter } from '../src/render/figures';
import type { Facing, Fighter } from '../src/sim/types';
import { addFighter, createWorld } from '../src/sim/world';

const FEET = { x: 100, y: 150 };

/** Draws a figure on a bare canvas and returns the colour of every painted pixel. */
function paint(kind: FighterKind, state: Partial<Fighter> = {}, face: Facing = 1): Map<string, number> {
  const f = addFighter(createWorld(), kind, FEET.x, FEET.y);
  Object.assign(f, { face, ...state });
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
  drawFighter(g, f, 0);
  return px;
}

const points = (px: Map<string, number>) =>
  [...px.keys()].map((k) => k.split(',').map(Number) as [number, number]);
const striking = (id: MoveId, t: number): Partial<Fighter> => ({
  state: 'attack',
  t,
  attack: { move: MOVES[id], struck: new Set(), doubled: false },
});

const PEOPLE = ['scholar', 'stick', 'fork', 'rock', 'gabella'] as const;
const STRIKES: ReadonlyArray<readonly [FighterKind, MoveId]> = [
  ['scholar', 'fendente'],
  ['scholar', 'sottano'],
  ['scholar', 'mezzano'],
  ['scholar', 'punta'],
  ['stick', 'colpoDiVillano'],
  ['fork', 'pitchforkJab'],
  ['gabella', 'masterFendente'],
  ['gabella', 'masterMezzano'],
  ['gabella', 'masterPunta'],
];

describe.each(PEOPLE)('the %s figure', (kind) => {
  it('stands 64 px tall on the ground line, a crown on top of that', () => {
    const body = points(paint(kind)).filter(([x]) => Math.abs(x - FEET.x) <= 5);
    const ys = body.map(([, y]) => y);
    const crown = kind === 'gabella' ? 4 : 0;
    expect(Math.max(...ys)).toBeLessThanOrEqual(FEET.y);
    expect(Math.max(...points(paint(kind)).map(([, y]) => y))).toBe(FEET.y);
    expect(FEET.y - Math.min(...ys)).toBeGreaterThanOrEqual(63 + crown);
    expect(FEET.y - Math.min(...ys)).toBeLessThanOrEqual(66 + crown);
  });

  it('is an exact mirror image facing left', () => {
    const right = paint(kind, { state: 'walk', walkTicks: 9 });
    const left = paint(kind, { state: 'walk', walkTicks: 9 }, -1);
    expect(left.size).toBe(right.size);
    for (const [x, y] of points(right))
      expect(left.get(`${2 * FEET.x - x},${y}`)).toBe(right.get(`${x},${y}`));
  });

  it('collapses to lie on the ground', () => {
    const ys = points(paint(kind, { state: 'down', t: 60 })).map(([, y]) => y);
    expect(FEET.y - Math.min(...ys)).toBeLessThan(20);
    expect(Math.max(...ys)).toBeLessThanOrEqual(FEET.y + 2);
  });

  it('flashes pale when struck, keeping only the ink lines', () => {
    expect(new Set(paint(kind, { flashTicks: 3 }).values()).size).toBe(3);
  });
});

it.each(STRIKES)('%s: the weapon is drawn whole through every tick of %s', (kind, id) => {
  for (let t = 0; t <= moveTotal(MOVES[id]); t++) {
    const xy = points(paint(kind, striking(id, t)));
    // the canvas figures are painted on ends 88 px to each side and 114 px up
    expect(Math.max(...xy.map(([x]) => Math.abs(x - FEET.x)))).toBeLessThan(87);
    expect(FEET.y - Math.min(...xy.map(([, y]) => y))).toBeLessThan(114);
  }
});

it('gives a thrower his rock until it leaves his hand', () => {
  const held = [...paint('rock', { state: 'throw', t: 19 }).values()];
  const thrown = [...paint('rock', { state: 'throw', t: 20 }).values()];
  const stone = 0x9a9690;
  expect(held).toContain(stone);
  expect(thrown).not.toContain(stone);
});

it('dresses peasants of one type in different cloth', () => {
  for (const [kind, count] of [
    ['stick', 3],
    ['fork', 3],
    ['rock', 2],
  ] as const) {
    const coats = Array.from({ length: count }, (_, id) => JSON.stringify([...paint(kind, { id })]));
    expect(new Set(coats).size).toBe(count);
  }
});
