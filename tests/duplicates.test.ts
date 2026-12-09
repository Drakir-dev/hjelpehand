import { describe, expect, it } from 'vitest';

import { hasTwin, possibleOldMe, sameName } from '../src/lib/duplicates';
import type { Member } from '../src/lib/members';

const day = (d: number, h = 9) => new Date(Date.UTC(2026, 11, d, h));
const m = (uid: string, name: string, joined: Date, updated: Date): Member => ({
  uid,
  displayName: name,
  status: 'ikke_pa_jobb',
  place: 'annet',
  workDay: '2026-12-01',
  joinedAt: joined,
  updatedAt: updated,
});

describe('sameName', () => {
  it('ser bort fra store bokstaver og mellomrom', () => {
    expect(sameName(' Kari ', 'kari')).toBe(true);
    expect(sameName('Kari  B', 'kari b')).toBe(true);
    expect(sameName('Kari', 'Kari B')).toBe(false);
    expect(sameName('', ' ')).toBe(false);
  });
});

describe('possibleOldMe', () => {
  const old = m('gammel', 'Kari', day(1), day(3));
  const me = m('ny', 'kari', day(8), day(8));

  it('finner eldre bruker med samme navn', () => {
    expect(possibleOldMe(me, [old, me], [], day(8, 12))?.uid).toBe('gammel');
  });
  it('ikke når jeg har sagt «Nei»', () => {
    expect(possibleOldMe(me, [old, me], ['gammel'], day(8, 12))).toBeNull();
  });
  it('ikke når den andre har vært brukt etter at jeg ble med (to personer)', () => {
    const active = m('gammel', 'Kari', day(1), day(8, 11));
    expect(possibleOldMe(me, [active, me], [], day(8, 12))).toBeNull();
  });
  it('ikke når jeg ble med for over 14 dager siden', () => {
    expect(possibleOldMe(me, [old, me], [], day(28))).toBeNull();
  });
  it('ikke en nyere bruker, og ikke annet navn', () => {
    const newer = m('nyere', 'Kari', day(9), day(9));
    const other = m('per', 'Per', day(1), day(2));
    expect(possibleOldMe(me, [newer, other, me], [], day(9, 12))).toBeNull();
  });
});

describe('hasTwin', () => {
  it('merker doble navn', () => {
    const a = m('a', 'Kari', day(1), day(1));
    const b = m('b', 'kari', day(2), day(2));
    const c = m('c', 'Per', day(2), day(2));
    expect(hasTwin(a, [a, b, c])).toBe(true);
    expect(hasTwin(c, [a, b, c])).toBe(false);
  });
});
