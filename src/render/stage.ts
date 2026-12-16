import { SCREEN_H, SCREEN_W } from '../sim/constants';
import { type Gfx, PARCHMENT, RUBRIC, rect, SCENERY, thick } from './draw';

/**
 * A plain parchment stage: horizon, ground and hatching. The full manuscript
 * scenery (village, fence, castle) is ported from the demo in a later step.
 */
export function drawStage(g: Gfx): void {
  let seed = 4321;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  rect(g, 0, 0, SCREEN_W, SCREEN_H, PARCHMENT);
  for (let i = 0; i < 1600; i++)
    rect(g, rnd() * SCREEN_W, rnd() * SCREEN_H, 1, 1, rnd() < 0.5 ? 0xdfcc9e : 0xf2e6c6);
  for (let y = 8; y < 62; y += 9)
    for (let x = 12; x < SCREEN_W - 12; x++) if (rnd() < 0.8) rect(g, x, y, 1, 1, 0xe0cda2);
  rect(g, 0, 106, SCREEN_W, SCREEN_H - 106, 0xe2cfa2);
  rect(g, 0, 106, SCREEN_W, 1, SCENERY);
  for (let y = 112; y < SCREEN_H; y += 4) {
    const density = 0.12 + ((y - 112) / (SCREEN_H - 112)) * 0.45;
    for (let x = 0; x < SCREEN_W; x += 6)
      if (rnd() < density) rect(g, x, y, 3 + ((rnd() * 4) | 0), 1, 0xcdb88c);
  }
  // rubricated frame
  thick(g, 1, 1, SCREEN_W - 2, 1, 1, RUBRIC);
  thick(g, 1, SCREEN_H - 2, SCREEN_W - 2, SCREEN_H - 2, 1, RUBRIC);
  thick(g, 1, 1, 1, SCREEN_H - 2, 1, RUBRIC);
  thick(g, SCREEN_W - 2, 1, SCREEN_W - 2, SCREEN_H - 2, 1, RUBRIC);
}
