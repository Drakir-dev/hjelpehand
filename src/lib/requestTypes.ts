// Typen for en hjelpeforespørsel. Egen fil uten Firebase-import, så varseltjenesten (push/)
// kan bruke den.
export type RequestState = 'open' | 'accepted' | 'closed';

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
};
