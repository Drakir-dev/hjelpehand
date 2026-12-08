import { describe, expect, it } from 'vitest';

import { isInactive } from '../src/lib/inactive';

describe('isInactive', () => {
  const now = new Date('2026-12-20T10:00:00Z');
  it('aktiv for 13 dager siden', () => {
    expect(isInactive(new Date('2026-12-07T10:00:00Z'), now)).toBe(false);
  });
  it('inaktiv etter mer enn 14 dager', () => {
    expect(isInactive(new Date('2026-12-06T09:00:00Z'), now)).toBe(true);
  });
});
