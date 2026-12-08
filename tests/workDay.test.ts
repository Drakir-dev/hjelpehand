import { describe, expect, it } from 'vitest';

import {
  isUncertain,
  needsDailyReset,
  osloClock,
  shownStatus,
  workDayFor,
} from '../src/lib/workDay';

const at = (iso: string) => new Date(iso);

describe('arbeidsdag (vintertid, UTC+1)', () => {
  it('kl. 02.59 hører til dagen før', () => {
    expect(workDayFor(at('2026-12-08T01:59:00Z'))).toBe('2026-12-07');
  });
  it('kl. 03.00 starter ny arbeidsdag', () => {
    expect(workDayFor(at('2026-12-08T02:00:00Z'))).toBe('2026-12-08');
  });
  it('rett før og etter midnatt er samme arbeidsdag', () => {
    expect(workDayFor(at('2026-12-07T22:59:00Z'))).toBe('2026-12-07'); // 23.59
    expect(workDayFor(at('2026-12-07T23:00:00Z'))).toBe('2026-12-07'); // 00.00
  });
  it('midt på dagen er samme dato', () => {
    expect(workDayFor(at('2026-12-08T11:00:00Z'))).toBe('2026-12-08');
  });
  it('nyttår og månedsskifte', () => {
    expect(workDayFor(at('2027-01-01T01:30:00Z'))).toBe('2026-12-31'); // 02.30 1. jan
    expect(workDayFor(at('2027-03-01T01:00:00Z'))).toBe('2027-02-28'); // 02.00 1. mars
  });
});

describe('arbeidsdag (sommertid, UTC+2)', () => {
  it('kl. 02.59 hører til dagen før', () => {
    expect(workDayFor(at('2027-06-15T00:59:00Z'))).toBe('2027-06-14');
  });
  it('kl. 03.00 starter ny arbeidsdag', () => {
    expect(workDayFor(at('2027-06-15T01:00:00Z'))).toBe('2027-06-15');
  });
});

describe('overgang til sommertid (28. mars 2027, 02.00 → 03.00)', () => {
  it('01.59 norsk tid er fortsatt dagen før', () => {
    expect(workDayFor(at('2027-03-28T00:59:00Z'))).toBe('2027-03-27');
  });
  it('03.00 norsk tid (rett etter hoppet) er ny dag', () => {
    expect(workDayFor(at('2027-03-28T01:00:00Z'))).toBe('2027-03-28');
  });
});

describe('overgang til vintertid (25. okt. 2026, 03.00 → 02.00)', () => {
  it('begge gangene klokken er 02.30 hører til dagen før', () => {
    expect(workDayFor(at('2026-10-25T00:30:00Z'))).toBe('2026-10-24'); // 02.30 sommertid
    expect(workDayFor(at('2026-10-25T01:30:00Z'))).toBe('2026-10-24'); // 02.30 vintertid
  });
  it('03.00 vintertid er ny dag', () => {
    expect(workDayFor(at('2026-10-25T02:00:00Z'))).toBe('2026-10-25');
  });
});

describe('klokkeslett', () => {
  it('viser norsk tid', () => {
    expect(osloClock(at('2026-12-08T07:05:00Z'))).toBe('08:05');
    expect(osloClock(at('2027-06-15T07:05:00Z'))).toBe('09:05');
  });
});

describe('usikker status', () => {
  const now = at('2026-12-08T12:00:00Z');
  it('akkurat 3 timer gammel er ikke usikker', () => {
    expect(isUncertain('ledig', at('2026-12-08T09:00:00Z'), now)).toBe(false);
  });
  it('mer enn 3 timer gammel er usikker', () => {
    expect(isUncertain('ledig', at('2026-12-08T08:59:00Z'), now)).toBe(true);
    expect(isUncertain('opptatt', at('2026-12-08T08:59:00Z'), now)).toBe(true);
    expect(isUncertain('pause', at('2026-12-08T08:59:00Z'), now)).toBe(true);
  });
  it('Ikke på jobb blir aldri usikker', () => {
    expect(isUncertain('ikke_pa_jobb', at('2026-12-07T08:00:00Z'), now)).toBe(false);
  });
});

describe('vist status', () => {
  const now = at('2026-12-08T12:00:00Z'); // 13.00 norsk tid
  it('fersk status vises som den er', () => {
    expect(
      shownStatus(
        { status: 'ledig', workDay: '2026-12-08', updatedAt: at('2026-12-08T11:00:00Z') },
        now,
      ),
    ).toBe('ledig');
  });
  it('status fra en tidligere arbeidsdag vises som Ikke på jobb', () => {
    expect(
      shownStatus(
        { status: 'ledig', workDay: '2026-12-07', updatedAt: at('2026-12-08T01:00:00Z') },
        now,
      ),
    ).toBe('ikke_pa_jobb');
  });
  it('gammel status i dag vises som usikker', () => {
    expect(
      shownStatus(
        { status: 'opptatt', workDay: '2026-12-08', updatedAt: at('2026-12-08T07:00:00Z') },
        now,
      ),
    ).toBe('usikker');
  });
});

describe('nattlig nullstilling', () => {
  it('trengs når egen arbeidsdag er gammel', () => {
    expect(needsDailyReset('2026-12-07', at('2026-12-08T06:00:00Z'))).toBe(true);
  });
  it('trengs ikke samme arbeidsdag, heller ikke etter midnatt', () => {
    expect(needsDailyReset('2026-12-07', at('2026-12-07T23:30:00Z'))).toBe(false);
  });
});
