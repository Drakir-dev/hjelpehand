import { describe, expect, it } from 'vitest';

import { colleagueSummary } from '../src/lib/colleagueSummary';

describe('oppsummering under «Alle kolleger»', () => {
  it('teller hver status i fast rekkefølge og hopper over tomme', () => {
    const parts = colleagueSummary(['ikke_pa_jobb', 'ledig', 'opptatt', 'ledig', 'ledig', 'pause']);
    expect(parts.map((p) => p.text).join(' · ')).toBe('3 ledige · 1 opptatt · 1 pause · 1 borte');
  });
  it('bruker entall der det trengs', () => {
    expect(colleagueSummary(['ledig', 'ikke_pa_jobb']).map((p) => p.text)).toEqual([
      '1 ledig',
      '1 borte',
    ]);
    expect(colleagueSummary([])).toEqual([]);
  });
});
