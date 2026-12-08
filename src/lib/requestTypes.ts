// Typen for en hjelpeforespørsel. Egen fil uten Firebase-import, så varseltjenesten (push/)
// kan bruke den.
export type RequestState = 'open' | 'accepted' | 'closed';

/** Kort fritekstsvar under en forespørsel (valgt 8. des). Aldri pasientinformasjon. */
export type Reply = { uid: string; name: string; text: string };

export const MAX_REPLY_LENGTH = 80;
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
};
