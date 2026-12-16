import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../src/data/fighters';
import { MOVES } from '../src/data/moves';

describe('move data', () => {
  const moves = Object.values(MOVES);

  it('gives every move a wind-up, active and recovery time in whole ticks', () => {
    for (const m of moves) {
      for (const v of [m.windup, m.active, m.recovery]) {
        expect(Number.isInteger(v), `${m.id}`).toBe(true);
        expect(v, `${m.id}`).toBeGreaterThan(0);
      }
    }
  });

  it('keys every move by its own id and chains only into moves that exist', () => {
    for (const [key, m] of Object.entries(MOVES)) {
      expect(m.id).toBe(key);
      if (m.next) expect(MOVES[m.next]).toBeDefined();
    }
  });

  it('keeps the chain finite', () => {
    for (const m of moves) {
      const seen = new Set<string>();
      let cur: string | null = m.id;
      while (cur) {
        expect(seen.has(cur), `loop through ${cur}`).toBe(false);
        seen.add(cur);
        cur = MOVES[cur as keyof typeof MOVES].next;
      }
    }
  });

  it('lets the punta outreach the cuts, and the cuts outreach the peasant stick', () => {
    expect(MOVES.punta.reach).toBeGreaterThan(MOVES.mezzano.reach);
    expect(MOVES.fendente.reach).toBeGreaterThan(MOVES.colpoDiVillano.reach);
  });

  it('gives fighters with a strike a move that exists', () => {
    for (const f of Object.values(FIGHTERS)) if (f.strike) expect(MOVES[f.strike]).toBeDefined();
  });
});
