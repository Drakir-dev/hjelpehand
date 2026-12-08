import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/firebaseApp', () => ({ db: {} }));

const { splitRequests } = await import('../src/lib/requests');
type R = Parameters<typeof splitRequests>[0][number];

const at = (min: number) => new Date(Date.UTC(2026, 11, 8, 8, min));
const r = (id: string, fromUid: string, min: number, extra: Partial<R> = {}): R => ({
  id,
  fromUid,
  fromName: fromUid,
  place: 'treningssal',
  kind: 'forflytning',
  createdAt: at(min),
  workDay: '2026-12-08',
  state: 'open',
  ...extra,
});

describe('splitRequests', () => {
  it('viser andres åpne forespørsler, eldste først, og ikke mine', () => {
    const s = splitRequests([r('b', 'per', 5), r('a', 'kari', 1), r('m', 'meg', 2)], 'meg');
    expect(s.open.map((x) => x.id)).toEqual(['a', 'b']);
    expect(s.mine?.id).toBe('m');
  });

  it('skjuler tatte og avsluttede forespørsler for andre', () => {
    const s = splitRequests(
      [
        r('a', 'kari', 1, { state: 'accepted', acceptedByUid: 'per' }),
        r('b', 'kari', 2, { state: 'closed' }),
      ],
      'meg',
    );
    expect(s.open).toEqual([]);
    expect(s.helping).toEqual([]);
  });

  it('viser det jeg har sagt «Jeg kommer» til', () => {
    const s = splitRequests([r('a', 'kari', 1, { state: 'accepted', acceptedByUid: 'meg' })], 'meg');
    expect(s.helping.map((x) => x.id)).toEqual(['a']);
  });

  it('min avsluttede forespørsel vises ikke, den nyeste aktive gjør', () => {
    const s = splitRequests(
      [r('gammel', 'meg', 1, { state: 'closed' }), r('ny', 'meg', 9, { state: 'accepted' })],
      'meg',
    );
    expect(s.mine?.id).toBe('ny');
    expect(splitRequests([r('x', 'meg', 1, { state: 'closed' })], 'meg').mine).toBeNull();
  });
});

describe('helpKindName', async () => {
  const { helpKindName } = await import('../src/config/helpKinds');
  it('viser antall pasienter', () => {
    expect(helpKindName('pasienter', 1)).toBe('Ta 1 pasient');
    expect(helpKindName('pasienter', 3)).toBe('Ta 3 pasienter');
    expect(helpKindName('forflytning')).toBe('Forflytning');
  });
});
