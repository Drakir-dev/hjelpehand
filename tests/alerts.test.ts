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
  ...extra,
});

describe('computeAlerts', () => {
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
});
