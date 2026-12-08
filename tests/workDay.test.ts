import { describe, expect, it } from 'vitest';

import { workDayFor } from '../src/lib/workDay';

describe('workDayFor', () => {
  it('kl. 02.59 norsk tid hører til dagen før', () => {
    // 8. des 02:59 i Oslo (vintertid, UTC+1) = 01:59 UTC
    expect(workDayFor(new Date('2026-12-08T01:59:00Z'))).toBe('2026-12-07');
  });

  it('kl. 03.00 norsk tid starter ny arbeidsdag', () => {
    expect(workDayFor(new Date('2026-12-08T02:00:00Z'))).toBe('2026-12-08');
  });

  it('midt på dagen er samme dato', () => {
    expect(workDayFor(new Date('2026-12-08T11:00:00Z'))).toBe('2026-12-08');
  });
});
