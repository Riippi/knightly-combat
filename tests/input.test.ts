import { afterEach, describe, expect, it, vi } from 'vitest';
import { cueFor } from '../src/audio/cues';
import { SOUNDS } from '../src/data/sounds';
import { ActionLatch } from '../src/input/actionLatch';
import { DEADZONE, GamepadInput, type PadState, padControls } from '../src/input/gamepad';
import type { SimEvent } from '../src/sim/types';
import { addFighter, createWorld } from '../src/sim/world';

/** A standard-mapping pad with these buttons down and the left stick at (x, y). */
function pad(down: number[] = [], x = 0, y = 0): PadState & { connected: boolean } {
  return {
    connected: true,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
    axes: [x, y, 0, 0],
  };
}

describe('the gamepad layout', () => {
  it("maps the demo's buttons: A cut, X thrust, B and the bumpers guard, Start, Back mutes", () => {
    expect([...padControls(pad([0]))]).toEqual(['cut']);
    expect([...padControls(pad([2]))]).toEqual(['thrust']);
    for (const b of [1, 4, 5]) expect([...padControls(pad([b]))]).toEqual(['guard']);
    expect([...padControls(pad([9]))]).toEqual(['start']);
    expect([...padControls(pad([8]))]).toEqual(['mute']);
  });

  it('moves with the d-pad', () => {
    expect(padControls(pad([12, 14]))).toEqual(new Set(['up', 'left']));
    expect(padControls(pad([13, 15]))).toEqual(new Set(['down', 'right']));
  });

  it('moves with the stick only past the dead zone', () => {
    expect(padControls(pad([], DEADZONE, -DEADZONE))).toEqual(new Set(['right', 'up']));
    expect(padControls(pad([], DEADZONE - 0.001, -(DEADZONE - 0.001))).size).toBe(0);
    expect(padControls(pad([], -1, 1))).toEqual(new Set(['left', 'down']));
  });
});

describe('the gamepad feeding the latch', () => {
  afterEach(() => vi.unstubAllGlobals());

  const connect = (state: () => PadState) =>
    vi.stubGlobal('navigator', { getGamepads: () => [null, state()] });

  it('latches a press once, holds it while held, and lets go on release', () => {
    let current = pad([1]);
    connect(() => current);
    const latch = new ActionLatch();
    const input = new GamepadInput();
    input.poll(latch);
    input.poll(latch);
    expect(latch.sample()).toMatchObject({ guardPressed: true, guardHeld: true });
    input.poll(latch);
    expect(latch.sample()).toMatchObject({ guardPressed: false, guardHeld: true });
    current = pad();
    input.poll(latch);
    expect(latch.sample().guardHeld).toBe(false);
  });

  it('calls Start, Back and a cut on the press, not while held', () => {
    connect(() => pad([9, 8, 0]));
    const calls: string[] = [];
    const input = new GamepadInput();
    const hooks = {
      onStart: () => calls.push('start'),
      onMute: () => calls.push('mute'),
      onCut: () => calls.push('cut'),
    };
    input.poll(new ActionLatch(), hooks);
    input.poll(new ActionLatch(), hooks);
    expect(calls.sort()).toEqual(['cut', 'mute', 'start']);
  });

  it('reads nothing when no pad is connected', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [null, null] });
    const latch = new ActionLatch();
    new GamepadInput().poll(latch);
    expect(latch.sample()).toMatchObject({ moveX: 0, cut: false, guardHeld: false });
  });
});

describe('the latch with two devices', () => {
  it('keeps a button held while either device holds it', () => {
    const latch = new ActionLatch();
    latch.press('left', 'keys');
    latch.press('left', 'pad');
    latch.release('left', 'pad');
    expect(latch.sample().moveX).toBe(-1);
    latch.release('left', 'keys');
    expect(latch.sample().moveX).toBe(0);
  });

  it('counts a press only when the first device takes the button', () => {
    const latch = new ActionLatch();
    latch.press('cut', 'keys');
    latch.sample();
    latch.press('cut', 'pad');
    expect(latch.sample().cut).toBe(false);
  });

  it("lets go of one device's buttons when its window loses focus", () => {
    const latch = new ActionLatch();
    latch.press('guard', 'pad');
    latch.press('right', 'keys');
    latch.releaseAll('keys');
    expect(latch.sample()).toMatchObject({ moveX: 0, guardHeld: true });
  });
});

describe('sound cues', () => {
  const world = createWorld();
  const player = addFighter(world, 'scholar', 100, 140);
  const stick = addFighter(world, 'stick', 140, 140);
  const master = addFighter(world, 'gabella', 200, 140);
  const cue = (e: SimEvent) => cueFor(e, world);

  it('sings for a blade and whooshes for a stick', () => {
    expect(cue({ type: 'swing', fighter: player.id, move: 'fendente' })).toBe('swing');
    expect(cue({ type: 'swing', fighter: master.id, move: 'masterFendente' })).toBe('swing');
    expect(cue({ type: 'swing', fighter: stick.id, move: 'colpoDiVillano' })).toBe('whoosh');
  });

  it('tells a blow landing on a foe from one landing on the scholar', () => {
    const hit = { type: 'hit', damage: 1, heavy: false } as const;
    expect(cue({ ...hit, attacker: player.id, target: stick.id })).toBe('hit');
    expect(cue({ ...hit, attacker: stick.id, target: player.id })).toBe('hurt');
  });

  it('rings for a remedy and for a blow beaten aside', () => {
    expect(cue({ type: 'remedy', attacker: stick.id, defender: player.id, move: 'colpoDiVillano' })).toBe(
      'remedy',
    );
    expect(cue({ type: 'beaten', attacker: player.id, defender: master.id })).toBe('remedy');
  });

  it('thuds only for a foe landing hard', () => {
    expect(cue({ type: 'land', fighter: stick.id, hard: true })).toBe('thud');
    expect(cue({ type: 'land', fighter: stick.id, hard: false })).toBeNull();
    expect(cue({ type: 'land', fighter: player.id, hard: true })).toBeNull();
  });

  it('plays the fanfares for a wave and for victory, and nothing for a rock landing', () => {
    expect(cue({ type: 'wave', index: 0 })).toBe('wave');
    expect(cue({ type: 'victory' })).toBe('win');
    expect(cue({ type: 'rockLanded', x: 0, y: 0 })).toBeNull();
  });

  it('has notes for every sound, short and quiet', () => {
    for (const [id, notes] of Object.entries(SOUNDS)) {
      expect(notes.length, id).toBeGreaterThan(0);
      for (const n of notes) {
        expect(n.dur, id).toBeGreaterThan(0);
        expect(n.dur, id).toBeLessThanOrEqual(0.4);
        expect(n.vol, id).toBeGreaterThan(0);
        expect(n.vol, id).toBeLessThanOrEqual(0.2);
      }
    }
  });
});
