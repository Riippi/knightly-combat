import { type Gfx, HALO } from './draw';

/**
 * The demo's 3×5 pixel font. Each glyph is five rows; each digit is a row's
 * three pixels as bits (4 = left, 2 = middle, 1 = right).
 */
const GLYPHS: Readonly<Record<string, string>> = {
  A: '25755',
  B: '65656',
  C: '34443',
  D: '65556',
  E: '74647',
  F: '74644',
  G: '34553',
  H: '55755',
  I: '72227',
  J: '11152',
  K: '55655',
  L: '44447',
  M: '57755',
  N: '65555',
  O: '25552',
  P: '65644',
  Q: '25573',
  R: '65655',
  S: '34216',
  T: '72222',
  U: '55557',
  V: '55552',
  W: '55775',
  X: '55255',
  Y: '55222',
  Z: '71247',
  '0': '75557',
  '1': '26227',
  '2': '61247',
  '3': '61216',
  '4': '55711',
  '5': '74616',
  '6': '34757',
  '7': '71222',
  '8': '75757',
  '9': '75711',
  '.': '00002',
  ',': '00024',
  '!': '22202',
  '?': '61202',
  ':': '02020',
  '-': '00700',
  "'": '22000',
  '(': '24442',
  ')': '42224',
  '/': '11244',
  '+': '02720',
};

export type Align = 'left' | 'center' | 'right';

export const textWidth = (s: string, scale = 1): number => s.length * 4 * scale - scale;

export function text(
  g: Gfx,
  s: string,
  x: number,
  y: number,
  color: number,
  scale = 1,
  align: Align = 'left',
  alpha = 1,
): void {
  const str = s.toUpperCase();
  const w = textWidth(str, scale);
  let x0 = x;
  if (align === 'center') x0 -= Math.floor(w / 2);
  else if (align === 'right') x0 -= w;
  g.fillStyle(color, alpha);
  for (let i = 0; i < str.length; i++) {
    const glyph = GLYPHS[str[i] ?? ''];
    if (!glyph) continue;
    for (let r = 0; r < 5; r++) {
      const bits = Number(glyph[r]);
      for (let c = 0; c < 3; c++) {
        if (bits & (4 >> c)) {
          g.fillRect(Math.round(x0 + (i * 4 + c) * scale), Math.round(y + r * scale), scale, scale);
        }
      }
    }
  }
}

/** Ink text with a pale parchment halo, so it reads over scenery and figures. */
export function haloText(
  g: Gfx,
  s: string,
  x: number,
  y: number,
  color: number,
  scale = 1,
  align: Align = 'left',
  alpha = 1,
): void {
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const) {
    text(g, s, x + dx, y + dy, HALO, scale, align, alpha);
  }
  text(g, s, x, y, color, scale, align, alpha);
}
