import { describe, expect, it } from 'vitest';

import { dayDots, dayEntries, entryParts, initials, type TeamEvent } from '../src/lib/calendar';
import type { Absence, ChatMsg } from '../src/lib/chat';

const ev = (
  id: string,
  title: string,
  start?: number,
  extra: Partial<TeamEvent> = {},
): TeamEvent => ({
  id,
  uid: 'kari',
  name: 'Kari',
  title,
  day: '2026-12-11',
  start,
  ...extra,
});
const abs = (
  id: string,
  kind: 'syk' | 'fravaer',
  from: string,
  to: string,
  name: string,
): Absence =>
  ({
    id,
    uid: name,
    name,
    kind,
    sub: kind === 'syk' ? undefined : 'ferie',
    from,
    to,
    createdAt: 0,
  }) as unknown as Absence;
const late = {
  id: 'm1',
  uid: 'a',
  name: 'Anna',
  at: 0,
  kind: 'sent',
  day: '2026-12-11',
  sub: '09:30',
} as unknown as ChatMsg;

describe('ukestripa (skisse A)', () => {
  const day = '2026-12-11';
  const entries = dayEntries(
    day,
    [ev('e1', 'Kakefredag', 14 * 60, { minutes: 30 }), ev('e2', 'Morgenmøte', 8 * 60)],
    [abs('a1', 'fravaer', '2026-12-11', '2026-12-18', 'Kari'), abs('a2', 'syk', day, day, 'Ola')],
    [late],
  );

  it('gir høyst tre prikker i fast rekkefølge', () => {
    expect(dayDots(entries)).toEqual(['event', 'away', 'sick']);
    expect(dayDots([])).toEqual([]);
    expect(dayDots(dayEntries(day, [], [], [late]))).toEqual(['late']);
  });

  it('lager tid, tittel og undertekst', () => {
    const byKey = Object.fromEntries(entries.map((e) => [e.key, entryParts(e)]));
    expect(byKey['e-e2']).toEqual({ time: '08:00', title: 'Morgenmøte', sub: '08:00' });
    expect(byKey['e-e1']).toEqual({ time: '14:00', title: 'Kakefredag', sub: '14:00–14:30' });
    expect(byKey['a-a1'].title).toBe('Kari – ferie');
    expect(byKey['a-a1'].sub).toBe('til og med fredag 18. des');
    expect(byKey['a-a2']).toEqual({ time: 'Hele dagen', title: 'Ola – syk', sub: '' });
    expect(byKey['l-m1']).toEqual({ time: '09:30', title: 'Anna kommer sent', sub: '' });
  });

  it('lager to bokstaver', () => {
    expect(initials('Kari Nord')).toBe('KN');
    expect(initials('Ola')).toBe('OL');
    expect(initials('  ')).toBe('?');
  });
});

describe('faste teammøter i teamkalenderen (Plan › Team)', () => {
  const MEETINGS = [
    { id: 'fagmote', name: 'Fagmøte', weekday: 1, start: 840, minutes: 60, place: 'moterom' },
    { id: 'seksjonsmote', name: 'Seksjonsmøte', weekday: 3, start: 750, minutes: 45 },
  ];

  it('viser teamets møter på riktig ukedag', async () => {
    const {
      teamMeetingsOn,
      withTeamMeetings,
      entryParts: parts,
    } = await import('../src/lib/calendar');
    const mandag = teamMeetingsOn('2026-12-14', MEETINGS);
    expect(mandag.map((e) => (e.type === 'fixed' ? e.meeting.id : ''))).toEqual(['fagmote']);
    expect(parts(mandag[0])).toEqual({
      time: '14:00',
      title: 'Fagmøte',
      sub: '14:00–15:00 · fast hver uke',
    });
    expect(teamMeetingsOn('2026-12-11', MEETINGS)).toEqual([]);
    expect(withTeamMeetings('2026-12-16', [], MEETINGS).map((e) => e.key)).toEqual([
      'f-seksjonsmote',
    ]);
  });

  it('viser «du deltar ikke» på møter jeg har valgt bort', async () => {
    const { teamMeetingsOn, entryParts: parts } = await import('../src/lib/calendar');
    const [e] = teamMeetingsOn('2026-12-14', MEETINGS, new Set(['fagmote']));
    expect(parts(e).sub).toBe('14:00–15:00 · du deltar ikke');
  });

  it('faste møter gir ingen prikk i ukestripa', async () => {
    const { teamMeetingsOn } = await import('../src/lib/calendar');
    expect(dayDots(teamMeetingsOn('2026-12-14', MEETINGS))).toEqual([]);
  });
});
