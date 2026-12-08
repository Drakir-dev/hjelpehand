import { describe, expect, it } from 'vitest';

import { eventReminders, eventStart, toCalEvent } from '../push/src/eventReminders';
import type { PushMember } from '../push/src/logic';

const slot = { workDay: '2026-12-08', minute: 11 * 60 + 45 };
const m = (uid: string, status: PushMember['status'], workDay = '2026-12-08'): PushMember => ({
  uid,
  status,
  workDay,
  updatedAt: new Date(),
});
const members = [
  m('kari', 'ledig'),
  m('ola', 'opptatt'),
  m('per', 'ikke_pa_jobb'),
  m('lise', 'ledig', '2026-12-07'),
];

describe('påminnelse om arrangement', () => {
  it('15 min før, til alle på jobb i dag', () => {
    expect(eventStart(slot)).toBe(720);
    const r = eventReminders(
      [{ id: 'e1', title: 'Julelunsj', day: '2026-12-08', start: 720 }],
      members,
      slot,
    );
    expect(r.map((x) => x.uid)).toEqual(['kari', 'ola']);
    expect(r[0]).toMatchObject({
      title: '📌 Julelunsj om 15 min',
      body: 'Kl. 12:00',
      tag: 'event-e1',
    });
  });

  it('viser sluttid når varighet er satt', () => {
    const r = eventReminders(
      [{ id: 'e1', title: 'Julelunsj', day: '2026-12-08', start: 720, minutes: 60 }],
      members,
      slot,
    );
    expect(r[0].body).toBe('Kl. 12:00–13:00');
  });

  it('ikke for hele dagen, annen dag eller annet klokkeslett', () => {
    const r = eventReminders(
      [
        { id: 'a', title: 'Fagdag', day: '2026-12-08' },
        { id: 'b', title: 'X', day: '2026-12-09', start: 720 },
        { id: 'c', title: 'Y', day: '2026-12-08', start: 735 },
      ],
      members,
      slot,
    );
    expect(r).toEqual([]);
  });

  it('leser dokumentet', () => {
    expect(toCalEvent('e', { title: 'T', day: '2026-12-08', start: 720 })).toEqual({
      id: 'e',
      title: 'T',
      day: '2026-12-08',
      start: 720,
    });
    expect(toCalEvent('e', { day: '2026-12-08' })).toBeNull();
  });
});
