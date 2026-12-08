import { describe, expect, it } from 'vitest';

import {
  activeItem,
  addDays,
  dateText,
  busyText,
  clock,
  durationText,
  eventKey,
  expiredItems,
  itemsForDay,
  planEvents,
  repeatText,
  statusFor,
  toPlanItem,
  weekdayOf,
  type PlanItem,
} from '../src/lib/plan';
import { osloMinutes } from '../src/lib/workDay';

const TUE = '2026-12-08';
const item = (o: Partial<PlanItem> = {}): PlanItem => ({
  id: 'p1',
  uid: 'meg',
  type: 'mote',
  place: 'moterom',
  start: 9 * 60,
  minutes: 60,
  repeat: 'once',
  date: TUE,
  ...o,
});

describe('tid og tekst', () => {
  it('klokke, varighet og ukedag', () => {
    expect(clock(570)).toBe('09:30');
    expect(durationText(30)).toBe('30 min');
    expect(durationText(90)).toBe('1,5 t');
    expect(weekdayOf(TUE)).toBe(2);
    expect(weekdayOf('2026-12-13')).toBe(7);
    expect(repeatText({ repeat: 'weekly', weekday: 2 })).toBe('Hver tirsdag');
    expect(busyText(item())).toBe('Møte til 10:00');
    expect(busyText(item({ type: 'poliklinikk', clinic: 'orttek', minutes: 390 }))).toBe(
      'ORTTEK til 15:30',
    );
    expect(statusFor('fleks')).toBe('ikke_pa_jobb');
    expect(statusFor('poliklinikk')).toBe('opptatt');
  });
  it('norsk tid, også om sommeren', () => {
    expect(osloMinutes(new Date('2026-12-08T08:30:00Z'))).toBe(9 * 60 + 30);
    expect(osloMinutes(new Date('2026-07-01T08:30:00Z'))).toBe(10 * 60 + 30);
  });
});

describe('hvilke dager', () => {
  it('bare i dag, hver tirsdag og hver hverdag', () => {
    const items = [
      item({ id: 'a', start: 600 }),
      item({ id: 'b', repeat: 'weekly', weekday: 2, date: undefined, start: 480 }),
      item({ id: 'c', repeat: 'weekly', weekday: 3, date: undefined }),
      item({ id: 'd', repeat: 'weekdays', date: undefined, start: 700 }),
    ];
    expect(itemsForDay(items, TUE).map((i) => i.id)).toEqual(['b', 'a', 'd']);
    expect(itemsForDay(items, '2026-12-13').map((i) => i.id)).toEqual([]);
    expect(expiredItems(items, '2026-12-09').map((i) => i.id)).toEqual(['a']);
  });
  it('pågående avtale', () => {
    const items = [item()];
    expect(activeItem(items, TUE, 8 * 60 + 59)).toBeNull();
    expect(activeItem(items, TUE, 9 * 60)?.id).toBe('p1');
    expect(activeItem(items, TUE, 10 * 60)).toBeNull();
  });
});

describe('påminnelser', () => {
  const none = new Set<string>();
  it('10 min før, ved start, og etter slutt bare hvis jeg sa ja', () => {
    const items = [item()];
    expect(planEvents(items, TUE, 8 * 60 + 49, none, none)).toEqual([]);
    expect(planEvents(items, TUE, 8 * 60 + 50, none, none).map((e) => e.kind)).toEqual(['snart']);
    expect(planEvents(items, TUE, 9 * 60 + 5, none, none).map((e) => e.kind)).toEqual(['start']);
    expect(planEvents(items, TUE, 10 * 60 + 5, none, none)).toEqual([]);
    const yes = new Set([eventKey(TUE, 'p1', 'start')]);
    expect(planEvents(items, TUE, 10 * 60 + 5, yes, yes).map((e) => e.kind)).toEqual(['slutt']);
    expect(planEvents(items, TUE, 10 * 60 + 31, yes, yes)).toEqual([]);
  });
  it('ingenting gjentas når det er håndtert', () => {
    const items = [item()];
    const handled = new Set([eventKey(TUE, 'p1', 'snart'), eventKey(TUE, 'p1', 'start')]);
    expect(planEvents(items, TUE, 8 * 60 + 55, handled, none)).toEqual([]);
    expect(planEvents(items, TUE, 9 * 60 + 30, handled, none)).toEqual([]);
  });
});

describe('lesing', () => {
  it('godtar gyldige og avviser rare dokumenter', () => {
    expect(
      toPlanItem('x', { uid: 'a', type: 'fleks', start: 480, minutes: 120, repeat: 'weekdays' }),
    ).toMatchObject({ id: 'x', type: 'fleks', place: undefined });
    expect(toPlanItem('x', { uid: 'a', type: 'fest', start: 1, minutes: 1, repeat: 'once' })).toBe(
      null,
    );
    expect(toPlanItem('x', { type: 'mote' })).toBeNull();
  });
});

describe('datovalg for engangsavtaler', () => {
  it('legger til dager over månedsskifte', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-12-08', 7)).toBe('2026-12-15');
  });
  it('viser I dag, I morgen og ukedag med dato', () => {
    expect(dateText('2026-12-08', '2026-12-08')).toBe('I dag');
    expect(dateText('2026-12-09', '2026-12-08')).toBe('I morgen');
    expect(dateText('2026-12-15', '2026-12-08')).toBe('tir 15.12');
  });
});
