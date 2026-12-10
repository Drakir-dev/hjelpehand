import { describe, expect, it } from 'vitest';

import { dayEntries, type TeamEvent } from '../src/lib/calendar';
import type { Absence } from '../src/lib/chat';
import { newsItems, newsText } from '../src/lib/newsBand';
import { workDayFor } from '../src/lib/workDay';

const now = new Date('2026-12-10T07:40:00Z'); // 08:40 norsk tid
const today = workDayFor(now);

const away = (id: string, name: string): Absence => ({
  id,
  uid: id,
  name,
  kind: 'fravaer',
  from: today,
  to: today,
  at: now,
});
const event: TeamEvent = {
  id: 'e',
  uid: 'r',
  name: 'Rikard',
  title: 'Fagmøte',
  day: today,
  start: 840,
};

describe('båndet «Nytt i dag»', () => {
  it('viser DIPS, hvem som er borte og arrangementer', () => {
    const entries = dayEntries(today, [event], [away('b', 'Siri'), away('a', 'Per')], []);
    const items = newsItems(
      { uid: 'e', name: 'Eva', at: now, count: 0, workDay: today },
      entries,
      now,
    );
    expect(newsText(items)).toBe(
      'DIPS sjekket 08:40 av Eva · Borte i dag: Per, Siri · Fagmøte kl. 14:00',
    );
  });

  it('sier fra når DIPS ikke er sjekket i dag, og viser antall nye', () => {
    expect(newsItems(null, [], now)).toEqual([{ strong: 'DIPS', rest: 'ikke sjekket i dag' }]);
    const old = { uid: 'e', name: 'Eva', at: now, count: 2, workDay: '2026-12-09' };
    expect(newsItems(old, [], now)[0].rest).toBe('ikke sjekket i dag');
    expect(newsItems({ ...old, workDay: today }, [], now)[0].rest).toBe(
      'sjekket 08:40 av Eva · 2 nye',
    );
  });
});
