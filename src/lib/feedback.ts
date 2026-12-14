// Tilbakemeldinger fra teamet (9. des): forslag til forbedringer eller noe som ikke virker.
// `teams/{team}/feedback/{id}` = { uid, name, kind, text, createdAt, done? }.
// Alle medlemmer kan sende. Bare admin (`admins` i team-dokumentet) kan lese, merke som ferdig
// og slette. Samme fødselsnummer-stopp som andre fritekstfelt (privacy.ts og reglene).
// Firestore-delen ligger i feedbackStore.ts.
import { privacyProblem } from './privacy';

export type FeedbackKind = 'forslag' | 'feil';

// Strek-ikon i stedet for emoji (Rikard 14. des), navnene er fra `Icon` i components/icons.tsx.
export const FEEDBACK_KINDS: { kind: FeedbackKind; label: string; icon: 'bulb' | 'alert' }[] = [
  { kind: 'forslag', label: 'Forslag', icon: 'bulb' },
  { kind: 'feil', label: 'Noe virker ikke', icon: 'alert' },
];

export const FEEDBACK_MIN = 3;
export const FEEDBACK_MAX = 300;

export type Feedback = {
  id: string;
  uid: string;
  name: string;
  kind: FeedbackKind;
  text: string;
  createdAt: Date | null;
  done: boolean;
};

/** Feilmelding for teksten, eller null når den kan sendes. */
export function feedbackProblem(text: string): string | null {
  const t = text.trim();
  if (t.length < FEEDBACK_MIN) return 'Skriv litt mer.';
  if (t.length > FEEDBACK_MAX) return `Maks ${FEEDBACK_MAX} tegn.`;
  return privacyProblem(t);
}

export function toFeedback(id: string, d: Record<string, unknown>): Feedback | null {
  if (typeof d.uid !== 'string' || typeof d.name !== 'string' || typeof d.text !== 'string') {
    return null;
  }
  const ts = d.createdAt as { toDate?: () => Date } | null | undefined;
  return {
    id,
    uid: d.uid,
    name: d.name,
    kind: d.kind === 'feil' ? 'feil' : 'forslag',
    text: d.text,
    createdAt: ts && typeof ts.toDate === 'function' ? ts.toDate() : null,
    done: d.done === true,
  };
}

/** Ikke ferdige først, så nyeste først. */
export function sortFeedback(list: Feedback[]): Feedback[] {
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return (
      (b.createdAt?.getTime() ?? Number.MAX_SAFE_INTEGER) -
      (a.createdAt?.getTime() ?? Number.MAX_SAFE_INTEGER)
    );
  });
}
