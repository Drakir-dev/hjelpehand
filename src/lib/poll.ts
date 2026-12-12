// Avstemning i chatten (Rikard 12. des): et kort spørsmål med 2–4 svar. Hver stemmer på ett
// svar, kan bytte og angre. Alle ser hvem som har stemt hva (lite team, åpent som reaksjoner).
import { privacyProblem } from './privacy';

export const MIN_OPTS = 2;
export const MAX_OPTS = 4;
export const MAX_OPT = 30;
export const MAX_QUESTION = 200;

/** Feilmelding for et spørsmål med svar, eller null hvis det kan sendes. Tomme svar hoppes over. */
export function pollProblem(question: string, opts: string[]): string | null {
  const q = question.trim();
  if (!q) return 'Skriv spørsmålet.';
  if (q.length > MAX_QUESTION) return `Spørsmålet kan være høyst ${MAX_QUESTION} tegn.`;
  const filled = opts.map((o) => o.trim()).filter(Boolean);
  if (filled.length < MIN_OPTS) return 'Skriv minst to svar.';
  if (filled.length > MAX_OPTS) return `Høyst ${MAX_OPTS} svar.`;
  if (filled.some((o) => o.length > MAX_OPT)) return `Hvert svar kan være høyst ${MAX_OPT} tegn.`;
  const lower = filled.map((o) => o.toLowerCase());
  if (new Set(lower).size !== lower.length) return 'To svar er like.';
  for (const t of [q, ...filled]) {
    const p = privacyProblem(t);
    if (p) return p;
  }
  return null;
}

/** De utfylte svarene, trimmet (det som lagres). */
export const cleanOpts = (opts: string[]) => opts.map((o) => o.trim()).filter(Boolean);

export type PollRow = {
  label: string;
  /** Hvem som har stemt på dette svaret (uid-er). */
  uids: string[];
  mine: boolean;
  /** Andel av alle stemmer, 0–1. */
  share: number;
};

/** Resultatet per svar. Stemmer på et svar som ikke finnes, telles ikke. */
export function pollRows(
  opts: string[],
  votes: Record<string, number> | undefined,
  myUid: string,
): { rows: PollRow[]; total: number } {
  const v = votes ?? {};
  const valid = Object.keys(v).filter((u) => v[u] >= 0 && v[u] < opts.length);
  const total = valid.length;
  const rows = opts.map((label, i) => {
    const uids = valid.filter((u) => v[u] === i);
    return { label, uids, mine: v[myUid] === i, share: total ? uids.length / total : 0 };
  });
  return { rows, total };
}

/** Kort tekst om hvor mange som har stemt. */
export const votedText = (total: number) =>
  total === 0 ? 'Ingen har stemt ennå' : total === 1 ? '1 har stemt' : `${total} har stemt`;
