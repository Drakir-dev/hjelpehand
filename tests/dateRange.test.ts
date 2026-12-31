import { describe, expect, it } from 'vitest';

import { addMonths, monthTitle, monthWeeks, pickRange, rangeDays } from '../src/lib/dateRange';

describe('månedskalender', () => {
  it('blar over nyttår', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-12', 12)).toBe('2027-12');
    expect(monthTitle('2027-07')).toBe('Juli 2027');
  });

  it('uker fra mandag, med tomme plasser rundt', () => {
    const jan = monthWeeks('2027-01');
    expect(jan[0]).toEqual([null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(jan.flat().filter(Boolean)).toHaveLength(31);
    // Februar 2027 starter på en mandag og har nøyaktig fire uker.
    expect(monthWeeks('2027-02')).toHaveLength(4);
    // August 2027 starter på en søndag: seks uker.
    expect(monthWeeks('2027-08')).toHaveLength(6);
  });
});

describe('fra og til', () => {
  const one = { from: '2027-01-01', to: '2027-01-01' };

  it('sommerferie med to trykk', () => {
    const a = pickRange(one, 'from', '2027-07-05');
    expect(a).toEqual({ range: { from: '2027-07-05', to: '2027-07-05' }, next: 'to' });
    const b = pickRange(a.range, a.next, '2027-07-25');
    expect(b.range).toEqual({ from: '2027-07-05', to: '2027-07-25' });
    expect(rangeDays(b.range)).toBe(21);
  });

  it('en tidligere «Fra» på én dag drar ikke med seg den gamle dagen', () => {
    expect(pickRange(one, 'from', '2026-12-31').range).toEqual({
      from: '2026-12-31',
      to: '2026-12-31',
    });
  });

  it('«Fra» kan flyttes uten å miste «Til»', () => {
    const r = { from: '2027-07-05', to: '2027-07-25' };
    expect(pickRange(r, 'from', '2027-07-07').range).toEqual({ from: '2027-07-07', to: r.to });
    expect(pickRange(r, 'from', '2027-08-01').range.to).toBe('2027-08-01');
  });

  it('«Til» før «Fra» blir ny «Fra»', () => {
    const r = { from: '2027-07-05', to: '2027-07-25' };
    expect(pickRange(r, 'to', '2027-07-01')).toEqual({
      range: { from: '2027-07-01', to: '2027-07-01' },
      next: 'to',
    });
  });
});
