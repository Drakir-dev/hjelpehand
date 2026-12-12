import { describe, expect, it } from 'vitest';

import {
  awayAllWeek,
  entryDoneFor,
  dayEntries,
  daySummary,
  eventAnnouncement,
  eventOn,
  eventTime,
  expiredEvents,
  longDay,
  mondayOf,
  titleProblem,
  toEvent,
  weekNumber,
  weekOf,
  weekTitle,
  type TeamEvent,
} from '../src/lib/calendar';
import type { Absence, ChatMsg } from '../src/lib/chat';

const ev = (id: string, day: string, title: string, start?: number): TeamEvent => ({
  id,
  uid: 'kari',
  name: 'Kari',
  title,
  day,
  start,
});
const abs = (id: string, from: string, to: string, name = 'Ola'): Absence => ({
  id,
  uid: id,
  name,
  kind: 'fravaer',
  sub: 'ferie',
  from,
  to,
  at: new Date(),
});
const msg = (id: string, kind: 'sent' | 'bytte', day: string, sub?: string): ChatMsg => ({
  id,
  uid: 'per',
  name: 'Per',
  at: new Date(),
  kind,
  day,
  sub,
  month: day.slice(0, 7),
  raw: {},
});

describe('uker', () => {
  it('finner mandagen og hele uka', () => {
    expect(mondayOf('2026-12-16')).toBe('2026-12-14');
    expect(mondayOf('2026-12-20')).toBe('2026-12-14');
    expect(mondayOf('2026-12-14')).toBe('2026-12-14');
    expect(weekOf('2026-12-14')).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
  });

  it('ukenummer som i papirkalenderen (ISO)', () => {
    expect(weekNumber('2026-12-14')).toBe(51);
    expect(weekNumber('2026-12-28')).toBe(53);
    expect(weekNumber('2027-01-04')).toBe(1);
    expect(weekNumber('2025-12-29')).toBe(1);
  });

  it('tittel for uka, også over månedsskifte', () => {
    expect(weekTitle('2026-12-14')).toBe('Uke 51 · 14.–20. des');
    expect(weekTitle('2026-12-28')).toBe('Uke 53 · 28. des – 3. jan');
    expect(longDay('2026-12-16')).toBe('Onsdag 16. des');
  });
});

describe('dagens innhold', () => {
  it('hele dagen først, så etter klokkeslett, så borte, sent og bytte', () => {
    const list = dayEntries(
      '2026-12-16',
      [
        ev('a', '2026-12-16', 'Julelunsj', 720),
        ev('b', '2026-12-16', 'Fagdag'),
        ev('c', '2026-12-17', 'X'),
      ],
      [abs('ola', '2026-12-15', '2026-12-16')],
      [msg('m1', 'bytte', '2026-12-16'), msg('m2', 'sent', '2026-12-16', '09:30')],
    );
    expect(list.map((e) => e.key)).toEqual(['e-b', 'e-a', 'a-ola', 'l-m2', 's-m1']);
  });

  it('ordnet vaktbytte vises ikke', () => {
    const list = dayEntries(
      '2026-12-16',
      [],
      [],
      [{ ...msg('m1', 'bytte', '2026-12-16'), ordnet: true }],
    );
    expect(list).toEqual([]);
  });

  it('hopper over fravær som vises som «hele uka»', () => {
    const list = dayEntries(
      '2026-12-16',
      [],
      [abs('ola', '2026-12-14', '2026-12-18')],
      [],
      new Set(['ola']),
    );
    expect(list).toEqual([]);
  });

  it('borte hele uka = dekker mandag til fredag', () => {
    const a = [abs('ola', '2026-12-12', '2026-12-18'), abs('kari', '2026-12-14', '2026-12-17')];
    expect(awayAllWeek(a, '2026-12-14').map((x) => x.id)).toEqual(['ola']);
  });

  it('sammendrag', () => {
    const list = dayEntries(
      '2026-12-16',
      [ev('a', '2026-12-16', 'Julelunsj', 720)],
      [abs('ola', '2026-12-16', '2026-12-16')],
      [],
    );
    expect(daySummary(list)).toBe('Julelunsj 12:00 · 1 borte');
  });
});

describe('arrangement', () => {
  it('tittel 2–40 tegn og ikke fødselsnummer', () => {
    expect(titleProblem('Julelunsj')).toBeNull();
    expect(titleProblem(' x ')).not.toBeNull();
    expect(titleProblem('a'.repeat(41))).not.toBeNull();
    expect(titleProblem('Møte 010190 12345')).toMatch(/fødselsnummer/);
  });

  it('klokkeslett og beskjed i chatten', () => {
    expect(eventTime({ start: 750 })).toBe('12:30');
    expect(eventTime({})).toBe('Hele dagen');
    expect(eventAnnouncement({ title: 'Julelunsj ', day: '2026-12-16', start: 720 })).toBe(
      '📌 Julelunsj · ons 16. des kl. 12:00',
    );
    expect(eventAnnouncement({ title: 'Fagdag', day: '2026-12-16' })).toBe(
      '📌 Fagdag · ons 16. des',
    );
  });

  it('varighet og flere dager', () => {
    expect(eventTime({ start: 720, minutes: 60 })).toBe('12:00–13:00');
    expect(eventTime({ start: 510, minutes: 90 })).toBe('08:30–10:00');
    expect(
      eventAnnouncement({ title: 'Julelunsj', day: '2026-12-16', start: 720, minutes: 90 }),
    ).toBe('📌 Julelunsj · ons 16. des kl. 12:00–13:30');
    expect(eventAnnouncement({ title: 'Kurs', day: '2026-12-16', to: '2026-12-18' })).toBe(
      '📌 Kurs · ons 16. des – fre 18. des',
    );
    const kurs = { ...ev('k', '2026-12-16', 'Kurs'), to: '2026-12-18' };
    expect(eventOn(kurs, '2026-12-15')).toBe(false);
    expect(eventOn(kurs, '2026-12-17')).toBe(true);
    expect(eventOn(kurs, '2026-12-19')).toBe(false);
    expect(dayEntries('2026-12-18', [kurs], [], [])).toHaveLength(1);
    expect(expiredEvents([kurs], '2026-12-18')).toHaveLength(0);
    expect(expiredEvents([kurs], '2026-12-19')).toHaveLength(1);
    expect(
      toEvent('x', { uid: 'k', name: 'K', title: 'T', day: '2026-12-08', start: 60, minutes: 30 })
        ?.minutes,
    ).toBe(30);
  });

  it('gamle slettes, ukjent form avvises', () => {
    expect(
      expiredEvents([ev('a', '2026-12-07', 'X'), ev('b', '2026-12-08', 'Y')], '2026-12-08'),
    ).toHaveLength(1);
    expect(
      toEvent('x', { uid: 'k', name: 'K', title: 'T', day: '2026-12-08', start: 60 })?.start,
    ).toBe(60);
    expect(toEvent('x', { uid: 'k', name: 'K', day: '2026-12-08' })).toBeNull();
  });
});

describe('entryDoneFor (gjennomført skjules 30 min etter slutt)', () => {
  // 12. des 2026 er vintertid: Oslo = UTC + 1.
  const at = (hhmm: string) => new Date(`2026-12-12T${hhmm}:00+01:00`);
  const lunsj = {
    type: 'event' as const,
    key: 'e1',
    sort: 675,
    event: {
      id: 'e1',
      uid: 'u',
      name: 'Kari',
      title: 'Lunsj',
      day: '2026-12-12',
      start: 675,
      minutes: 30,
    },
  };
  const fagmote = {
    type: 'fixed' as const,
    key: 'f-fag',
    sort: 840,
    meeting: { id: 'fag', name: 'Fagmøte', weekday: 6, start: 840, minutes: 60 },
  };
  it('arrangement 11:15–11:45 vises til 12:15', () => {
    expect(entryDoneFor(lunsj, at('12:14'))).toBe(false);
    expect(entryDoneFor(lunsj, at('12:15'))).toBe(true);
  });
  it('fast teammøte 14–15 skjules 15:30', () => {
    expect(entryDoneFor(fagmote, at('15:29'))).toBe(false);
    expect(entryDoneFor(fagmote, at('15:30'))).toBe(true);
  });
  it('arrangement hele dagen skjules aldri', () => {
    const { start: _s, minutes: _m, ...rest } = lunsj.event;
    expect(entryDoneFor({ ...lunsj, event: rest }, at('23:00'))).toBe(false);
  });
});
