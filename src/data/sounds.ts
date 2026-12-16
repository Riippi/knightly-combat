/**
 * The game's sound effects, synthesized like the demo's: square, sawtooth
 * and triangle tones and filtered noise bursts, no audio files. Each sound
 * is a list of notes; `at` delays a note in seconds, `slide` bends a tone's
 * pitch by that factor over its length.
 */

export type SoundId =
  'swing' | 'whoosh' | 'hit' | 'block' | 'remedy' | 'hurt' | 'throw' | 'thud' | 'fall' | 'wave' | 'win';

export type Note =
  | {
      readonly kind: 'tone';
      readonly freq: number;
      readonly dur: number;
      readonly wave: OscillatorType;
      readonly vol: number;
      readonly slide?: number;
      readonly at?: number;
    }
  | {
      readonly kind: 'noise';
      /** Centre of the band-pass filter, Hz. */
      readonly freq: number;
      readonly dur: number;
      readonly vol: number;
      readonly at?: number;
    };

const tone = (
  freq: number,
  dur: number,
  wave: OscillatorType,
  vol: number,
  slide?: number,
  at?: number,
): Note => ({
  kind: 'tone',
  freq,
  dur,
  wave,
  vol,
  ...(slide ? { slide } : {}),
  ...(at ? { at } : {}),
});
const noise = (dur: number, vol: number, freq: number): Note => ({ kind: 'noise', freq, dur, vol });
const fanfare = (freqs: number[], dur: number, vol: number, gap: number): Note[] =>
  freqs.map((f, i) => tone(f, dur, 'square', vol, undefined, i * gap));

export const SOUNDS: Readonly<Record<SoundId, readonly Note[]>> = {
  /** The scholar's or the master's blade. */
  swing: [noise(0.12, 0.07, 3200)],
  /** A peasant's stick or fork. */
  whoosh: [noise(0.1, 0.035, 1600)],
  /** A blow landing on a foe. */
  hit: [noise(0.14, 0.18, 900), tone(150, 0.1, 'square', 0.06, 0.5)],
  block: [tone(900, 0.07, 'square', 0.045), tone(1350, 0.05, 'square', 0.03)],
  /** A remedy, or the master beating a blow aside. */
  remedy: [tone(700, 0.07, 'square', 0.06), tone(1400, 0.16, 'square', 0.06, undefined, 0.06)],
  /** The scholar struck. */
  hurt: [tone(240, 0.22, 'sawtooth', 0.07, 0.4)],
  throw: [noise(0.08, 0.05, 1300)],
  /** A launched foe landing hard. */
  thud: [noise(0.08, 0.06, 400)],
  /** Anyone felled. */
  fall: [tone(320, 0.35, 'triangle', 0.08, 0.3)],
  wave: fanfare([392, 523, 659], 0.14, 0.045, 0.11),
  win: fanfare([523, 659, 784, 1047], 0.2, 0.05, 0.14),
};
