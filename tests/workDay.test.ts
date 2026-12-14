import { describe, expect, it } from 'vitest';

import {
  isUncertain,
  needsDailyReset,
  osloClock,
  onDutyToday,
  shownStatus,
  workDayFor,
} from '../src/lib/workDay';

const at = (iso: string) => new Date(iso);

describe('arbeidsdag (vintertid, UTC+1), dagen skifter ved midnatt', () => {
  it('kl. 23.59 hører til samme dato', () => {
    expect(workDayFor(at('2026-12-07T22:59:00Z'))).toBe('2026-12-07');
  });
  it('kl. 00.00 starter ny arbeidsdag', () => {
    expect(workDayFor(at('2026-12-07T23:00:00Z'))).toBe('2026-12-08');
  });
  it('kl. 02.30 er også ny dag (ikke lenger dagen før)', () => {
    expect(workDayFor(at('2026-12-08T01:30:00Z'))).toBe('2026-12-08');
  });
  it('midt på dagen er samme dato', () => {
    expect(workDayFor(at('2026-12-08T11:00:00Z'))).toBe('2026-12-08');
  });
  it('nyttår og månedsskifte', () => {
    expect(workDayFor(at('2026-12-31T22:59:00Z'))).toBe('2026-12-31'); // 23.59 nyttårsaften
    expect(workDayFor(at('2026-12-31T23:00:00Z'))).toBe('2027-01-01'); // 00.00 1. jan
    expect(workDayFor(at('2027-02-28T23:00:00Z'))).toBe('2027-03-01'); // 00.00 1. mars
  });
});

describe('arbeidsdag (sommertid, UTC+2)', () => {
  it('kl. 23.59 hører til samme dato', () => {
    expect(workDayFor(at('2027-06-14T21:59:00Z'))).toBe('2027-06-14');
  });
  it('kl. 00.00 starter ny arbeidsdag', () => {
    expect(workDayFor(at('2027-06-14T22:00:00Z'))).toBe('2027-06-15');
  });
});

describe('overgang til sommertid (28. mars 2027, 02.00 → 03.00)', () => {
  it('rundt hoppet er det samme dag', () => {
    expect(workDayFor(at('2027-03-28T00:59:00Z'))).toBe('2027-03-28'); // 01.59
    expect(workDayFor(at('2027-03-28T01:00:00Z'))).toBe('2027-03-28'); // 03.00
  });
});

describe('overgang til vintertid (25. okt. 2026, 03.00 → 02.00)', () => {
  it('begge gangene klokken er 02.30 er samme dag', () => {
    expect(workDayFor(at('2026-10-25T00:30:00Z'))).toBe('2026-10-25'); // 02.30 sommertid
    expect(workDayFor(at('2026-10-25T01:30:00Z'))).toBe('2026-10-25'); // 02.30 vintertid
  });
  it('midnatt (sommertid) starter dagen', () => {
    expect(workDayFor(at('2026-10-24T21:59:00Z'))).toBe('2026-10-24');
    expect(workDayFor(at('2026-10-24T22:00:00Z'))).toBe('2026-10-25');
  });
});

describe('klokkeslett', () => {
  it('viser norsk tid', () => {
    expect(osloClock(at('2026-12-08T07:05:00Z'))).toBe('08:05');
    expect(osloClock(at('2027-06-15T07:05:00Z'))).toBe('09:05');
  });
});

describe('gammel status (over 3 timer)', () => {
  const now = at('2026-12-08T12:00:00Z');
  it('akkurat 3 timer gammel er ikke gammel', () => {
    expect(isUncertain('ledig', at('2026-12-08T09:00:00Z'), now)).toBe(false);
  });
  it('mer enn 3 timer gammel er gammel', () => {
    expect(isUncertain('ledig', at('2026-12-08T08:59:00Z'), now)).toBe(true);
    expect(isUncertain('opptatt', at('2026-12-08T08:59:00Z'), now)).toBe(true);
    expect(isUncertain('pause', at('2026-12-08T08:59:00Z'), now)).toBe(true);
  });
  it('Borte blir aldri gammel', () => {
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
  it('gammel status i dag vises som Borte (ingen «Ukjent»)', () => {
    const stale = {
      status: 'opptatt' as const,
      workDay: '2026-12-08',
      updatedAt: at('2026-12-08T07:00:00Z'),
    };
    expect(shownStatus(stale, now)).toBe('ikke_pa_jobb');
    // …men regnes fortsatt som på jobb i dag (varsler til «alle på jobb»).
    expect(onDutyToday(stale, now)).toBe(true);
  });
  it('på jobb i dag: ikke Borte og ikke en annen dag', () => {
    expect(onDutyToday({ status: 'ikke_pa_jobb', workDay: '2026-12-08' }, now)).toBe(false);
    expect(onDutyToday({ status: 'ledig', workDay: '2026-12-07' }, now)).toBe(false);
    expect(onDutyToday({ status: 'pause', workDay: '2026-12-08' }, now)).toBe(true);
  });
});

describe('nattlig nullstilling', () => {
  it('trengs når egen arbeidsdag er gammel', () => {
    expect(needsDailyReset('2026-12-07', at('2026-12-08T06:00:00Z'))).toBe(true);
  });
  it('trengs ikke samme arbeidsdag, sent på kvelden', () => {
    expect(needsDailyReset('2026-12-07', at('2026-12-07T22:30:00Z'))).toBe(false); // 23.30
  });
  it('trengs rett etter midnatt', () => {
    expect(needsDailyReset('2026-12-07', at('2026-12-07T23:30:00Z'))).toBe(true); // 00.30
  });
});
