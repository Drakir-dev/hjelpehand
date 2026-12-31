import { describe, expect, it } from 'vitest';

import {
  activeItem,
  restOfDayLines,
  addDays,
  weekDays,
  dateText,
  busyText,
  clock,
  defaultStart,
  durationText,
  PLAN_STARTS,
  eventKey,
  expiredItems,
  isCancelledOn,
  isDoneFor,
  itemsForDay,
  planEvents,
  repeatText,
  statusFor,
  toggleCancelled,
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
    expect(busyText(item({ type: 'annet', title: 'Kurs' }))).toBe('Kurs til 10:00');
    expect(statusFor('fleks')).toBe('ikke_pa_jobb');
    expect(statusFor('poliklinikk')).toBe('opptatt');
  });
  it('norsk tid, også om sommeren', () => {
    expect(osloMinutes(new Date('2026-12-08T08:30:00Z'))).toBe(9 * 60 + 30);
    expect(osloMinutes(new Date('2026-07-01T08:30:00Z'))).toBe(10 * 60 + 30);
  });
});

describe('starttid', () => {
  it('foreslår neste hele time innenfor 07–17, og nedtrekket har hvert kvarter', () => {
    expect(defaultStart(9 * 60 + 20)).toBe(10 * 60);
    expect(defaultStart(5 * 60)).toBe(7 * 60);
    expect(defaultStart(19 * 60)).toBe(17 * 60);
    expect(PLAN_STARTS[0]).toBe(7 * 60);
    expect(PLAN_STARTS[PLAN_STARTS.length - 1]).toBe(17 * 60 + 45);
    expect(PLAN_STARTS).toHaveLength(44);
  });
  it('tittel leses, tom tittel ignoreres', () => {
    const base = { uid: 'u', type: 'annet', start: 600, minutes: 60, repeat: 'weekdays' };
    expect(toPlanItem('a', { ...base, title: 'Kurs' })?.title).toBe('Kurs');
    expect(toPlanItem('a', { ...base, title: '  ' })?.title).toBeUndefined();
  });
});

describe('resten av dagen (kortet for en kollega)', () => {
  it('viser det som pågår og kommer, ikke det som er ferdig eller huskelapper', () => {
    const items = [
      item({ id: 'a', start: 8 * 60, minutes: 30 }),
      item({ id: 'b', start: 9 * 60, minutes: 60 }),
      item({ id: 'c', start: 13 * 60, minutes: 60, title: 'Kurs', type: 'annet' }),
      item({ id: 'd', type: 'husk', place: undefined, minutes: 15, start: 14 * 60, title: 'Ring' }),
    ];
    const lines = restOfDayLines(items, TUE, 9 * 60 + 15);
    expect(lines).toHaveLength(2);
    expect(lines[0].startsWith('Nå: 09:00–10:00')).toBe(true);
    expect(lines[1]).toBe('13:00–14:00 Kurs');
  });
});

describe('huskelapp og valgt påminnelse', () => {
  it('påminnelse kommer når man har valgt, huskelapp vises ikke som opptatt', () => {
    const none = new Set<string>();
    const early = item({ remind: 30 });
    expect(planEvents([early], TUE, 9 * 60 - 31, none, none)).toEqual([]);
    expect(planEvents([early], TUE, 9 * 60 - 30, none, none).map((e) => e.kind)).toEqual(['snart']);
    expect(planEvents([item({ remind: 0 })], TUE, 9 * 60 - 5, none, none)).toEqual([]);
    const husk = item({ type: 'husk', place: undefined, minutes: 15, title: 'Ring' });
    expect(activeItem([husk], TUE, 9 * 60 + 5)).toBeNull();
    expect(planEvents([husk], TUE, 9 * 60 + 5, none, none).map((e) => e.kind)).toEqual(['start']);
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

describe('weekDays', () => {
  it('torsdag: resten av uka er fre–søn, neste uke man–søn', () => {
    const w = weekDays('2026-12-10');
    expect(w.rest).toEqual(['2026-12-11', '2026-12-12', '2026-12-13']);
    expect(w.next[0]).toBe('2026-12-14');
    expect(w.next[6]).toBe('2026-12-20');
  });
  it('søndag: ingen dager igjen av uka', () => {
    const w = weekDays('2026-12-13');
    expect(w.rest).toEqual([]);
    expect(w.next[0]).toBe('2026-12-14');
  });
  it('mandag: seks dager igjen', () => {
    expect(weekDays('2026-12-14').rest).toHaveLength(6);
  });
});

describe('isDoneFor', () => {
  // 10. des 2026 er vintertid: Oslo = UTC + 1.
  const at = (hhmm: string) => new Date(`2026-12-10T${hhmm}:00+01:00`);
  const fyskne = { start: 8 * 60 + 30, minutes: 360 }; // 08:30–14:30
  it('vises til 30 min etter slutt', () => {
    expect(isDoneFor(fyskne, at('14:45'))).toBe(false);
    expect(isDoneFor(fyskne, at('15:00'))).toBe(true);
    expect(isDoneFor(fyskne, at('20:06'))).toBe(true);
  });
  it('like før midnatt er dagens avtaler fortsatt ferdige', () => {
    expect(isDoneFor(fyskne, new Date('2026-12-10T23:59:00+01:00'))).toBe(true);
  });
  it('avtale som ikke har startet er ikke ferdig', () => {
    expect(isDoneFor({ start: 23 * 60, minutes: 30 }, at('20:00'))).toBe(false);
  });
});

describe('avlys én dag av en fast avtale (Rikard 31. des)', () => {
  const NESTE_TUE = '2026-12-15';
  const klinikk = item({
    type: 'poliklinikk',
    clinic: 'orttek',
    repeat: 'weekly',
    weekday: 2,
    date: undefined,
    cancelled: [TUE],
  });

  it('gjelder ikke den dagen, men uka etter er som vanlig', () => {
    expect(itemsForDay([klinikk], TUE)).toEqual([]);
    expect(itemsForDay([klinikk], NESTE_TUE)).toEqual([klinikk]);
  });

  it('kan vises som avlyst bare den dagen den skulle vært', () => {
    expect(isCancelledOn(klinikk, TUE)).toBe(true);
    expect(isCancelledOn(klinikk, NESTE_TUE)).toBe(false);
    expect(isCancelledOn({ ...klinikk, weekday: 3 }, TUE)).toBe(false);
  });

  it('gir ingen påminnelse og vises ikke ved navnet', () => {
    const none = new Set<string>();
    expect(planEvents([klinikk], TUE, 9 * 60 - 5, none, none)).toEqual([]);
    expect(activeItem([klinikk], TUE, 9 * 60 + 5)).toBeNull();
    expect(restOfDayLines([klinikk], TUE, 8 * 60)).toEqual([]);
  });

  it('avlyser og angrer, og glemmer dager som er passert', () => {
    expect(toggleCancelled(undefined, TUE, true, TUE)).toEqual([TUE]);
    expect(toggleCancelled([TUE], NESTE_TUE, true, '2026-12-09')).toEqual([NESTE_TUE]);
    expect(toggleCancelled([TUE], TUE, true, TUE)).toEqual([TUE]);
    expect(toggleCancelled([TUE, NESTE_TUE], TUE, false, TUE)).toEqual([NESTE_TUE]);
  });

  it('leses fra databasen', () => {
    const d = { uid: 'meg', type: 'mote', start: 540, minutes: 60, repeat: 'weekly', weekday: 2 };
    expect(toPlanItem('x', { ...d, cancelled: [TUE, 5] })?.cancelled).toEqual([TUE]);
    expect(toPlanItem('x', d)?.cancelled).toBeUndefined();
  });
});
