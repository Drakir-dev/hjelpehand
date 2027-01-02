// Tilbud om hjelp («Jeg kan hjelpe»: `kanhjelpe` og `kapasitet`) utløper av seg selv (Rikard 14. des):
// etter OFFER_TTL_MIN minutter, eller med en gang den som tilbød ikke lenger er Ledig.
// Ren logikk uten Firebase, så den kan testes og brukes i varseltjenesten.
import { OFFER_KINDS } from '../config/helpKinds';

/** Hvor lenge et tilbud om hjelp står, i minutter. Én konstant, lett å endre. */
export const OFFER_TTL_MIN = 60;

type OfferLike = { fromUid: string; kind: string; state: string; createdAt: Date };

export function isOffer(r: { kind: string }): boolean {
  return OFFER_KINDS.includes(r.kind);
}

/** Er tilbudet eldre enn OFFER_TTL_MIN? */
export function offerExpired(createdAt: Date, now: Date = new Date()): boolean {
  return now.getTime() - createdAt.getTime() >= OFFER_TTL_MIN * 60_000;
}

/**
 * Når merket «Kan hjelpe»/«Kan ta X» ved navnet ble satt: det nyeste tilbudet som ikke er avsluttet,
 * ellers siste endring på medlemmet (merket alene, «Vis i kollegalisten uten å varsle»).
 */
export function badgeSince(uid: string, updatedAt: Date, requests: OfferLike[]): Date {
  let since: Date | undefined;
  for (const r of requests) {
    if (r.fromUid !== uid || !isOffer(r) || r.state === 'closed') continue;
    if (!since || r.createdAt.getTime() > since.getTime()) since = r.createdAt;
  }
  return since ?? updatedAt;
}

/** Skal merket ved navnet vises? Bare mens personen er Ledig, og bare i OFFER_TTL_MIN minutter. */
export function badgeLive(
  isFree: boolean,
  uid: string,
  updatedAt: Date,
  requests: OfferLike[],
  now: Date = new Date(),
): boolean {
  return isFree && !offerExpired(badgeSince(uid, updatedAt, requests), now);
}

/** Skal tilbudet vises for de andre? Ikke avsluttet, ikke for gammelt, og tilbyderen er Ledig. */
export function offerLive(r: OfferLike, isFree: boolean, now: Date = new Date()): boolean {
  return r.state !== 'closed' && isFree && !offerExpired(r.createdAt, now);
}
