import { describe, expect, it } from 'vitest';

import type { ChatMsg } from '../src/lib/chat';
import { MORNING, remindChoices, remindTitle } from '../src/lib/remindMe';

// Tirsdag 8. des 2026, 10:02 norsk tid (UTC+1).
const TUE_1002 = new Date('2026-12-08T09:02:00Z');
const msg = (o: Partial<ChatMsg> = {}): ChatMsg => ({
  id: 'x',
  uid: 'kari',
  name: 'Kari Nordmann',
  at: TUE_1002,
  text: 'Kan noen ta fagmøtet på torsdag?',
  month: '2026-12',
  raw: {},
  ...o,
});

describe('remindChoices', () => {
  it('gir 30 min, 1 time og i morgen kl. 08, rundet opp til hele 5 min', () => {
    expect(remindChoices(TUE_1002)).toEqual([
      { id: '30m', label: 'Om 30 min', date: '2026-12-08', start: 10 * 60 + 35 },
      { id: '1t', label: 'Om 1 time', date: '2026-12-08', start: 11 * 60 + 5 },
      { id: 'morgen', label: 'I morgen kl. 08', date: '2026-12-09', start: MORNING },
    ]);
  });

  it('hopper over helgen: fra fredag blir det mandag', () => {
    const fri = new Date('2026-12-11T13:00:00Z');
    expect(remindChoices(fri).at(-1)).toEqual({
      id: 'morgen',
      label: 'Mandag kl. 08',
      date: '2026-12-14',
      start: MORNING,
    });
  });

  it('dropper valg som går over midnatt', () => {
    const late = new Date('2026-12-08T22:45:00Z'); // 23:45
    expect(remindChoices(late).map((c) => c.id)).toEqual(['morgen']);
  });
});

describe('remindTitle', () => {
  it('fornavn + tekst for andres meldinger', () => {
    expect(remindTitle(msg({ text: 'Kan noen bytte?' }), 'meg')).toBe('Kari: Kan noen bytte?');
  });

  it('bare teksten for egne meldinger', () => {
    expect(remindTitle(msg({ text: 'Bestill utstyr' }), 'kari')).toBe('Bestill utstyr');
  });

  it('kutter til 40 tegn med …', () => {
    const t = remindTitle(
      msg({ text: 'Kan noen ta fagmøtet på torsdag, jeg er på kurs hele dagen' }),
      'meg',
    );
    expect(t.length).toBeLessThanOrEqual(40);
    expect(t.endsWith('…')).toBe(true);
  });

  it('vaktbytte og kommer sent', () => {
    expect(
      remindTitle(msg({ kind: 'bytte', day: '2026-12-09', text: undefined }), 'meg', '2026-12-08'),
    ).toBe('Vaktbytte Kari i morgen');
    expect(
      remindTitle(msg({ kind: 'sent', day: '2026-12-08', text: undefined }), 'meg', '2026-12-08'),
    ).toBe('Kari kommer sent i dag');
  });

  it('aldri noe som ligner fødselsnummer', () => {
    expect(remindTitle(msg({ text: '010190 12345' }), 'kari')).toBe('Melding i chatten');
  });
});
