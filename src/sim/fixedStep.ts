import { TICK_HZ } from './constants';

/**
 * Turns uneven frame times into whole simulation ticks, so combo windows and
 * frame data behave the same on a 60 Hz or a 144 Hz monitor.
 */
export class FixedStep {
  private acc = 0;

  constructor(
    private readonly stepMs = 1000 / TICK_HZ,
    /** A long stall (tab in the background) is not caught up in one burst. */
    private readonly maxFrameMs = 100,
  ) {}

  /** Adds a frame's elapsed time and returns how many ticks to run now. */
  advance(elapsedMs: number): number {
    this.acc += Math.min(Math.max(elapsedMs, 0), this.maxFrameMs);
    let ticks = 0;
    // a small epsilon keeps 1000/60 ms frames from losing a tick to rounding
    while (this.acc + 1e-6 >= this.stepMs) {
      this.acc -= this.stepMs;
      ticks++;
    }
    return ticks;
  }

  /** How far into the next tick we are, 0 to 1, for interpolation. */
  get alpha(): number {
    return Math.max(0, this.acc) / this.stepMs;
  }
}
