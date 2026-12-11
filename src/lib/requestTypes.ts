// Typen for en hjelpeforespørsel. Egen fil uten Firebase-import, så varseltjenesten (push/)
// kan bruke den.
export type RequestState = 'open' | 'accepted' | 'closed';

/** Kort fritekstsvar under en forespørsel (valgt 8. des). Aldri pasientinformasjon. */
export type Reply = { uid: string; name: string; text: string };

export const MAX_REPLY_LENGTH = 80;

/** Samme svar (for sletting av ett svar). */
export function sameReply(a: Reply, b: Reply): boolean {
  return a.uid === b.uid && a.name === b.name && a.text === b.text;
}
export const MAX_REPLIES = 30;

/** Leser svarlisten fra databasen (app og varseltjeneste). Tåler rare verdier. */
export function toReplies(v: unknown): Reply[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({
      uid: String(x.uid ?? ''),
      name: String(x.name ?? ''),
      text: String(x.text ?? ''),
    }))
    .filter((x) => x.text);
}

export type HelpRequest = {
  id: string;
  fromUid: string;
  fromName: string;
  place: string;
  kind: string;
  /** Antall pasienter for «Noen må ta pasienter» og tilbudet «Kan ta X pasienter». */
  count?: number;
  /** Frivillig kort tekst ved «Spørsmål» og «Annet». */
  note?: string;
  /** Direkte til én kollega («Spør»). */
  toUid?: string;
  toName?: string;
  /** Varsle alle på jobb, ikke bare de som er Ledig. */
  notifyAll?: boolean;
  createdAt: Date;
  workDay: string;
  state: RequestState;
  /** Hvor mange hjelpere som trengs (1, eller 1–4 ved «Tungt løft»). */
  helpersNeeded: number;
  /** De som har trykket «Jeg kommer», i rekkefølge. */
  helperUids: string[];
  helperNames: string[];
  /** Fritekstsvar, eldste først. */
  replies: Reply[];
  /**
   * «Ta noen av pasientene» (Rikard 9. des): hvor mange som gjenstår ved «Noen må ta pasienter»
   * og «Kan ta X pasienter». Mangler på gamle forespørsler (da tar én alle).
   */
  left?: number;
  /** Hvor mange hver hjelper tok, i samme rekkefølge som `helperUids`. */
  takes?: number[];
};

/** Leser `takes` fra databasen (bare hele tall 1–10). */
export function toTakes(v: unknown): number[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v.map((x) => (typeof x === 'number' ? x : 0));
}

/** Hvor mange `helperUids[i]` tok, eller undefined på gamle forespørsler. */
export function tookAt(r: Pick<HelpRequest, 'takes'>, i: number): number | undefined {
  const n = r.takes?.[i];
  return typeof n === 'number' && n > 0 ? n : undefined;
}

/** Antallet som vises nå: det som gjenstår, ellers det opprinnelige. */
export function shownCount(r: Pick<HelpRequest, 'count' | 'left'>): number | undefined {
  return typeof r.left === 'number' && r.left > 0 ? r.left : r.count;
}

/**
 * «Kan ta X pas.» ved navnet, justert etter tilbudet (Rikard 9. des): er noen av pasientene i det
 * nyeste tilbudet tatt, vises bare det som gjenstår, og ingenting når alt er tatt. Gamle tilbud
 * uten `left` regnes som brukt opp når de er tatt imot. Avsluttede tilbud teller ikke.
 */
export function canTakeNow(
  canTake: number | undefined,
  uid: string,
  requests: Pick<HelpRequest, 'fromUid' | 'kind' | 'state' | 'count' | 'left' | 'createdAt'>[],
): number | undefined {
  if (!canTake) return undefined;
  let offer: (typeof requests)[number] | undefined;
  for (const r of requests) {
    if (r.fromUid !== uid || r.kind !== 'kapasitet' || r.state === 'closed') continue;
    if (!offer || r.createdAt.getTime() > offer.createdAt.getTime()) offer = r;
  }
  if (!offer) return canTake;
  const left =
    typeof offer.left === 'number' ? offer.left : offer.state === 'accepted' ? 0 : canTake;
  return left > 0 ? Math.min(canTake, left) : undefined;
}

/** «Kari tar 1, Ola tar 2» (pasienter) eller bare navnene. */
export function takersText(r: Pick<HelpRequest, 'helperNames' | 'takes'>): string {
  return r.helperNames
    .map((name, i) => {
      const n = tookAt(r, i);
      return n ? `${name} tar ${n}` : name;
    })
    .join(', ');
}
