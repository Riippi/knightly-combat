import { describe, expect, it } from 'vitest';
import { ActionLatch } from '../src/input/actionLatch';
import { FixedStep } from '../src/sim/fixedStep';

describe('FixedStep', () => {
  it('runs 60 ticks for a second of 60 Hz frames', () => {
    const clock = new FixedStep();
    let ticks = 0;
    for (let i = 0; i < 60; i++) ticks += clock.advance(1000 / 60);
    expect(ticks).toBe(60);
  });

  it('runs 60 ticks for a second of 144 Hz frames', () => {
    const clock = new FixedStep();
    let ticks = 0;
    for (let i = 0; i < 144; i++) ticks += clock.advance(1000 / 144);
    expect(ticks).toBe(60);
  });

  it('carries leftover time to the next frame', () => {
    const clock = new FixedStep();
    expect(clock.advance(8)).toBe(0);
    expect(clock.advance(8)).toBe(0);
    expect(clock.advance(8)).toBe(1);
  });

  it('does not catch up more than 100 ms after a stall', () => {
    expect(new FixedStep().advance(5000)).toBe(6);
  });
});

describe('ActionLatch', () => {
  it('keeps a tap until a tick reads it, and reports it once', () => {
    const latch = new ActionLatch();
    latch.press('cut');
    latch.release('cut');
    expect(latch.sample().cut).toBe(true);
    expect(latch.sample().cut).toBe(false);
  });

  it('reports a held guard on every tick but its press only on the first', () => {
    const latch = new ActionLatch();
    latch.press('guard');
    const first = latch.sample();
    const second = latch.sample();
    expect(first.guardPressed && first.guardHeld).toBe(true);
    expect(second.guardPressed).toBe(false);
    expect(second.guardHeld).toBe(true);
  });

  it('cancels opposite directions', () => {
    const latch = new ActionLatch();
    latch.press('left');
    latch.press('right');
    expect(latch.sample().moveX).toBe(0);
  });
});
