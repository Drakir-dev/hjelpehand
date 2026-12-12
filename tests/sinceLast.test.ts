import { describe, expect, it } from 'vitest';

import type { TeamEvent } from '../src/lib/calendar';
import type { TimelineItem } from '../src/lib/chat';
import { sinceLast } from '../src/lib/sinceLast';

const SINCE = new Date('2026-12-14T08:00:00Z').getTime();
const after = new Date('2026-12-14T09:00:00Z');
const before = new Date('2026-12-14T07:00:00Z');
const msg = (uid: string, at: Date): TimelineItem =>
  ({
    type: 'msg',
    at,
    msg: { id: 'm', uid, name: 'X', at, month: '2026-12', raw: {} },
  }) as TimelineItem;
const ev = (uid: string, createdAt?: Date): TeamEvent => ({
  id: 'e',
  uid,
  name: 'X',
  title: 'Julelunsj',
  day: '2026-12-18',
  createdAt,
});
const base = { since: SINCE, myUid: 'meg', chat: [], events: [], members: [] };

describe('sinceLast', () => {
  it('ingenting nytt gir ingen linje', () => {
    expect(sinceLast({ ...base, chat: [msg('kari', before), msg('meg', after)] })).toBeNull();
  });

  it('teller andres meldinger, nye arrangementer og nye kolleger', () => {
    const line = sinceLast({
      ...base,
      chat: [msg('kari', after), msg('ola', after), msg('meg', after), msg('kari', before)],
      events: [ev('kari', after), ev('meg', after), ev('ola', before), ev('ola')],
      members: [
        { uid: 'nina', displayName: 'Nina Berg', joinedAt: after },
        { uid: 'kari', displayName: 'Kari', joinedAt: before },
      ],
    });
    expect(line).toEqual({
      parts: ['2 nye meldinger', '1 nytt arrangement', 'Nina er ny i teamet'],
      chat: 2,
    });
  });

  it('entall og flere nye kolleger', () => {
    const line = sinceLast({
      ...base,
      chat: [msg('kari', after)],
      members: [
        { uid: 'a', displayName: 'A', joinedAt: after },
        { uid: 'b', displayName: 'B', joinedAt: after },
      ],
    });
    expect(line?.parts).toEqual(['1 ny melding', '2 nye kolleger']);
  });
});
