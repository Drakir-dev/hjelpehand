import { describe, expect, it } from 'vitest';
import {
  badgeLive,
  badgeSince,
  OFFER_TTL_MIN,
  offerExpired,
  offerLive,
} from '../src/lib/offers';

const t0 = new Date('2026-12-14T10:00:00Z');
const min = (n: number) => new Date(t0.getTime() + n * 60_000);
const offer = (extra: Partial<{ fromUid: string; kind: string; state: string; createdAt: Date }> = {}) => ({
  fromUid: 'zerina',
  kind: 'kanhjelpe',
  state: 'open',
  createdAt: t0,
  ...extra,
});

describe('tilbud om hjelp utløper (Rikard 14. des)', () => {
  it('står i én time', () => {
    expect(OFFER_TTL_MIN).toBe(60);
    expect(offerExpired(t0, min(59))).toBe(false);
    expect(offerExpired(t0, min(60))).toBe(true);
  });

  it('vises bare mens tilbyderen er Ledig og tilbudet er ferskt', () => {
    expect(offerLive(offer(), true, min(30))).toBe(true);
    expect(offerLive(offer(), false, min(30))).toBe(false);
    expect(offerLive(offer(), true, min(61))).toBe(false);
    expect(offerLive(offer({ state: 'closed' }), true, min(5))).toBe(false);
    expect(offerLive(offer({ kind: 'kapasitet', state: 'accepted' }), true, min(5))).toBe(true);
  });

  it('merket ved navnet regnes fra nyeste tilbud, ellers fra siste endring', () => {
    const updated = min(-30);
    expect(badgeSince('zerina', updated, [])).toEqual(updated);
    expect(badgeSince('zerina', updated, [offer({ createdAt: min(-10) }), offer()])).toEqual(t0);
    // Avsluttede tilbud og andres tilbud teller ikke.
    expect(badgeSince('zerina', updated, [offer({ state: 'closed' })])).toEqual(updated);
    expect(badgeSince('zerina', updated, [offer({ fromUid: 'ola' })])).toEqual(updated);
    expect(badgeSince('zerina', updated, [offer({ kind: 'forflytning' })])).toEqual(updated);
  });

  it('merket forsvinner etter en time eller når hun ikke er Ledig', () => {
    expect(badgeLive(true, 'zerina', t0, [], min(59))).toBe(true);
    expect(badgeLive(true, 'zerina', t0, [], min(60))).toBe(false);
    expect(badgeLive(false, 'zerina', t0, [], min(1))).toBe(false);
    // Nytt tilbud etter 50 min: står en time fra det.
    expect(badgeLive(true, 'zerina', t0, [offer({ createdAt: min(50) })], min(100))).toBe(true);
  });
});
