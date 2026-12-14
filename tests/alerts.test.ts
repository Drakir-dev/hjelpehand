import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/firebaseApp', () => ({ db: {} }));

const { computeAlerts, emptyMemory } = await import('../src/lib/alerts');
type R = Parameters<typeof computeAlerts>[1][number];

const r = (id: string, fromUid: string, extra: Partial<R> = {}): R => ({
  id,
  fromUid,
  fromName: fromUid,
  place: 'treningssal',
  kind: 'forflytning',
  createdAt: new Date(),
  workDay: '2026-12-08',
  state: 'open',
  helpersNeeded: 1,
  helperUids: [],
  helperNames: [],
  replies: [],
  ...extra,
});

describe('computeAlerts', () => {
  it('«Kan ikke nå»: skjult gir ikke varsel, heller ikke når den vises igjen', () => {
    const hid = computeAlerts(emptyMemory(), [r('a', 'kari')], 'meg', 'ledig', ['a']);
    expect(hid.alerts).toEqual([]);
    const shownAgain = computeAlerts(hid.memory, [r('a', 'kari')], 'meg', 'ledig', []);
    expect(shownAgain.alerts).toEqual([]);
    // Nye svar på en skjult forespørsel varsler heller ikke.
    const withReply = r('a', 'kari', {
      replies: [{ uid: 'per', name: 'Per', text: 'Hvor er du?' }],
    });
    const r1 = computeAlerts(emptyMemory(), [r('a', 'kari')], 'meg', 'ledig', ['a']);
    expect(computeAlerts(r1.memory, [withReply], 'meg', 'ledig', ['a']).alerts).toEqual([]);
    // En annen forespørsel varsler som før.
    const other = computeAlerts(hid.memory, [r('a', 'kari'), r('b', 'per')], 'meg', 'ledig', ['a']);
    expect(other.alerts.map((a) => a.request.id)).toEqual(['b']);
  });

  it('varsler én gang om ny forespørsel når jeg er Ledig', () => {
    const first = computeAlerts(emptyMemory(), [r('a', 'kari')], 'meg', 'ledig');
    expect(first.alerts.map((a) => a.type)).toEqual(['ny']);
    const again = computeAlerts(first.memory, [r('a', 'kari')], 'meg', 'ledig');
    expect(again.alerts).toEqual([]);
  });

  it('varsler ikke når jeg ikke er Ledig, men gjør det når jeg blir Ledig', () => {
    const busy = computeAlerts(emptyMemory(), [r('a', 'kari')], 'meg', 'opptatt');
    expect(busy.alerts).toEqual([]);
    const free = computeAlerts(busy.memory, [r('a', 'kari')], 'meg', 'ledig');
    expect(free.alerts.map((a) => a.type)).toEqual(['ny']);
  });

  it('varsler ikke om min egen, om tatte eller om dem jeg har svart på', () => {
    const res = computeAlerts(
      emptyMemory(),
      [
        r('egen', 'meg'),
        r('tatt', 'kari', {
          state: 'accepted',
          helperUids: ['per'],
          helperNames: ['Per'],
        }),
        r('svart', 'kari', {
          kind: 'tung',
          helpersNeeded: 2,
          helperUids: ['meg'],
          helperNames: ['Meg'],
        }),
      ],
      'meg',
      'ledig',
    );
    expect(res.alerts).toEqual([]);
  });

  it('min forespørsel: varsler når noen kommer, ikke ved oppstart', () => {
    const start = computeAlerts(
      emptyMemory(),
      [
        r('m', 'meg', {
          helperUids: ['x'],
          helperNames: ['X'],
          kind: 'tung',
          helpersNeeded: 2,
        }),
      ],
      'meg',
      'opptatt',
    );
    expect(start.alerts).toEqual([]);
    const next = computeAlerts(
      start.memory,
      [
        r('m', 'meg', {
          helperUids: ['x', 'kari'],
          helperNames: ['X', 'Kari'],
          kind: 'tung',
          helpersNeeded: 2,
          state: 'accepted',
        }),
      ],
      'meg',
      'opptatt',
    );
    expect(next.alerts).toEqual([expect.objectContaining({ type: 'kommer', name: 'Kari' })]);
  });

  it('ny egen forespørsel uten hjelpere gir varsel når første kommer', () => {
    const sent = computeAlerts(emptyMemory(), [r('m', 'meg')], 'meg', 'ledig');
    const came = computeAlerts(
      sent.memory,
      [
        r('m', 'meg', {
          state: 'accepted',
          helperUids: ['k'],
          helperNames: ['Kari'],
        }),
      ],
      'meg',
      'ledig',
    );
    expect(came.alerts.map((a) => a.type === 'kommer' && a.name)).toEqual(['Kari']);
  });
});

describe('hvem varsles', () => {
  it('direkte: bare den som er spurt, uansett status', () => {
    const req = r('d', 'kari', { toUid: 'meg', toName: 'Meg' });
    expect(computeAlerts(emptyMemory(), [req], 'meg', 'opptatt').alerts).toHaveLength(1);
    expect(computeAlerts(emptyMemory(), [req], 'per', 'ledig').alerts).toHaveLength(0);
  });

  it('«alle på jobb»: alle som er på jobb, ikke de som har gått hjem', () => {
    const req = r('a', 'kari', { notifyAll: true });
    expect(computeAlerts(emptyMemory(), [req], 'meg', 'opptatt').alerts).toHaveLength(1);
    expect(computeAlerts(emptyMemory(), [req], 'meg', 'pause').alerts).toHaveLength(1);
    expect(computeAlerts(emptyMemory(), [req], 'meg', 'ikke_pa_jobb').alerts).toHaveLength(0);
  });

  it('gammel status (vises som Borte) får «alle på jobb», men ikke «ledige»', () => {
    const all = r('a', 'kari', { notifyAll: true });
    const free = r('b', 'kari');
    const res = computeAlerts(emptyMemory(), [all, free], 'meg', 'ikke_pa_jobb', [], new Date(), true);
    expect(res.alerts.map((a) => a.request.id)).toEqual(['a']);
  });
});

describe('fritekstsvar', () => {
  const kari = { uid: 'kari', name: 'Kari', text: 'Kommer om 5 min' };
  it('den som spurte varsles om nye svar fra andre, ikke ved oppstart', () => {
    const start = computeAlerts(
      emptyMemory(),
      [r('m', 'meg', { replies: [kari] })],
      'meg',
      'ledig',
    );
    expect(start.alerts).toEqual([]);
    const per = { uid: 'per', name: 'Per', text: 'Jeg kan om litt' };
    const next = computeAlerts(
      start.memory,
      [r('m', 'meg', { replies: [kari, per] })],
      'meg',
      'ledig',
    );
    expect(next.alerts).toEqual([
      expect.objectContaining({ type: 'svar', name: 'Per', text: per.text }),
    ]);
  });

  it('egne svar og svar i samtaler jeg ikke er med i gir ikke varsel', () => {
    const start = computeAlerts(emptyMemory(), [r('a', 'anna')], 'meg', 'opptatt');
    const mine = { uid: 'meg', name: 'Meg', text: 'Hei' };
    const own = computeAlerts(
      start.memory,
      [r('a', 'anna', { replies: [mine] })],
      'meg',
      'opptatt',
    );
    expect(own.alerts).toEqual([]);
    // Nå har jeg svart, så jeg er med: svar fra andre varsles.
    const more = computeAlerts(
      own.memory,
      [r('a', 'anna', { replies: [mine, kari] })],
      'meg',
      'opptatt',
    );
    expect(more.alerts.map((a) => a.type)).toEqual(['svar']);
    // Per er ikke med i samtalen.
    const perStart = computeAlerts(emptyMemory(), [r('a', 'anna')], 'per', 'opptatt');
    expect(
      computeAlerts(perStart.memory, [r('a', 'anna', { replies: [kari] })], 'per', 'opptatt')
        .alerts,
    ).toEqual([]);
  });

  it('hjelperen varsles om svar fra den som spurte', () => {
    const base = { helperUids: ['meg'], helperNames: ['Meg'], state: 'accepted' as const };
    const start = computeAlerts(emptyMemory(), [r('a', 'anna', base)], 'meg', 'opptatt');
    const anna = { uid: 'anna', name: 'Anna', text: 'Rom 07, takk!' };
    const next = computeAlerts(
      start.memory,
      [r('a', 'anna', { ...base, replies: [anna] })],
      'meg',
      'opptatt',
    );
    expect(next.alerts).toEqual([expect.objectContaining({ type: 'svar', name: 'Anna' })]);
  });

  it('når den er tatt, varsles bare den som spurte og hjelperne', () => {
    const accepted = { helperUids: ['kari'], helperNames: ['Kari'], state: 'accepted' as const };
    const per = { uid: 'per', name: 'Per', text: 'Kan om 20 min' };
    const start = computeAlerts(
      emptyMemory(),
      [r('a', 'anna', { ...accepted, replies: [per] })],
      'per',
      'ledig',
    );
    const anna = { uid: 'anna', name: 'Anna', text: 'Takk' };
    const next = computeAlerts(
      start.memory,
      [r('a', 'anna', { ...accepted, replies: [per, anna] })],
      'per',
      'ledig',
    );
    expect(next.alerts).toEqual([]);
  });

  it('«Kommer om 5 min» gir ett varsel med teksten, ikke to', () => {
    const start = computeAlerts(emptyMemory(), [r('m', 'meg')], 'meg', 'ledig');
    const came = computeAlerts(
      start.memory,
      [
        r('m', 'meg', {
          helperUids: ['kari'],
          helperNames: ['Kari'],
          state: 'accepted',
          replies: [kari],
        }),
      ],
      'meg',
      'ledig',
    );
    expect(came.alerts).toEqual([
      expect.objectContaining({ type: 'kommer', name: 'Kari', text: 'Kommer om 5 min' }),
    ]);
  });
});

describe('utløpte tilbud om hjelp varsler ikke (Rikard 14. des)', () => {
  it('nytt tilbud varsler, men ikke når det er over en time gammelt', () => {
    const now = new Date();
    const fresh = r('a', 'zerina', { kind: 'kanhjelpe', notifyAll: true, createdAt: now });
    const old = r('b', 'zerina', {
      kind: 'kanhjelpe',
      notifyAll: true,
      createdAt: new Date(now.getTime() - 61 * 60_000),
    });
    const res = computeAlerts(emptyMemory(), [fresh, old], 'meg', 'ledig', [], now);
    expect(res.alerts.map((a) => a.request.id)).toEqual(['a']);
  });
});
