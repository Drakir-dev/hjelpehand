import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));

const { EMPTY_MEMORY, markBusy, markDone, pruneBusy } = await import('../src/lib/helpMemory');

describe('helpMemory', () => {
  it('husker «Jeg kommer» så lenge jeg er Opptatt', () => {
    const m = markBusy(EMPTY_MEMORY, 'r1', 1000);
    expect(pruneBusy(m, 'opptatt', new Date(5000))).toBe(m);
  });

  it('glemmer det når jeg selv har byttet status etterpå', () => {
    const m = markBusy(EMPTY_MEMORY, 'r1', 1000);
    expect(pruneBusy(m, 'ledig', new Date(2000)).busy).toEqual({});
  });

  it('beholder det hvis statusen er eldre enn «Jeg kommer» (skrivingen er ikke kommet ennå)', () => {
    const m = markBusy(EMPTY_MEMORY, 'r1', 3000);
    expect(pruneBusy(m, 'ledig', new Date(2000)).busy).toEqual({ r1: 3000 });
  });

  it('«Ferdig» fjerner fra busy og legger i done, uten dubletter', () => {
    let m = markBusy(EMPTY_MEMORY, 'r1', 1000);
    m = markDone(m, ['r1']);
    m = markDone(m, ['r1']);
    expect(m).toEqual({ busy: {}, done: ['r1'] });
  });

  it('done holdes kort', () => {
    let m = EMPTY_MEMORY;
    for (let i = 0; i < 60; i++) m = markDone(m, [`r${i}`]);
    expect(m.done).toHaveLength(50);
    expect(m.done[49]).toBe('r59');
  });
});
