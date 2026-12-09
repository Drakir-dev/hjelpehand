import { describe, expect, it } from 'vitest';

import { dipsCheckLines, dipsCheckText, toDipsCheck } from '../src/lib/dips';
import { workDayFor } from '../src/lib/workDay';

const now = new Date('2026-12-09T10:40:00Z'); // 11:40 norsk tid
const today = workDayFor(now);

describe('Sist sjekket DIPS', () => {
  it('viser tid, navn og antall i dag', () => {
    const c = toDipsCheck({ uid: 'r', name: 'Rikard', count: 0, workDay: today }, now);
    expect(dipsCheckText(c, now)).toBe('Sist sjekket DIPS 11:40 · Rikard · ingen nye');
    expect(dipsCheckText({ ...c!, count: 3 }, now)).toBe(
      'Sist sjekket DIPS 11:40 · Rikard · 3 nye',
    );
    expect(dipsCheckText({ ...c!, count: 1 }, now)).toContain('1 ny');
    expect(dipsCheckLines(c, now)).toEqual({
      main: 'DIPS sjekket 11:40',
      sub: 'Rikard · ingen nye',
    });
    expect(dipsCheckLines(null, now)).toEqual({ main: 'DIPS ikke sjekket i dag' });
  });
  it('i går eller aldri: ikke sjekket i dag', () => {
    const old = toDipsCheck({ uid: 'r', name: 'Rikard', count: 0, workDay: '2026-12-08' }, now);
    expect(dipsCheckText(old, now)).toBe('DIPS er ikke sjekket i appen i dag');
    expect(dipsCheckText(null, now)).toBe('DIPS er ikke sjekket i appen i dag');
    expect(toDipsCheck({ name: 1 }, now)).toBeNull();
  });
});
