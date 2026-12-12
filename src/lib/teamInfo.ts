// «Nyttig å vite» (Rikard 12. des: «spesielt for nye folk»): korte notater teamet deler, f.eks.
// hvor nøkler og utstyr ligger, rutiner og hvem man spør. Alle i teamet kan lage, endre og fjerne.
// `teams/{team}/info/{id}` = { title, text, byName, updatedAt }.
import { privacyProblem } from './privacy';

export const MAX_INFO_TITLE = 40;
export const MAX_INFO_TEXT = 300;
export const MAX_INFO = 30;
/** Hvor lenge man regnes som ny i teamet (og får kortet på Hjem). */
export const NEW_MEMBER_DAYS = 14;

export type TeamInfo = { id: string; title: string; text: string; byName: string; updatedAt: Date };

export function toInfo(id: string, d: Record<string, unknown>): TeamInfo | null {
  if (typeof d.title !== 'string' || typeof d.text !== 'string') return null;
  const at = d.updatedAt as { toDate?: () => Date } | null | undefined;
  return {
    id,
    title: d.title,
    text: d.text,
    byName: typeof d.byName === 'string' ? d.byName : '',
    updatedAt: at && typeof at.toDate === 'function' ? at.toDate() : new Date(),
  };
}

/** Alfabetisk etter overskrift, så det er lett å finne igjen. */
export const sortInfo = (list: TeamInfo[]) =>
  [...list].sort((a, b) => a.title.localeCompare(b.title, 'nb'));

export function infoProblem(title: string, text: string): string | null {
  const t = title.trim();
  const x = text.trim();
  if (t.length < 2) return 'Skriv en kort overskrift.';
  if (t.length > MAX_INFO_TITLE) return `Overskriften kan være høyst ${MAX_INFO_TITLE} tegn.`;
  if (!x) return 'Skriv litt tekst.';
  if (x.length > MAX_INFO_TEXT) return `Teksten kan være høyst ${MAX_INFO_TEXT} tegn.`;
  return privacyProblem(t) ?? privacyProblem(x);
}

/** Er medlemmet nytt i teamet (de første 14 dagene)? */
export const isNewMember = (joinedAt: Date, now: Date) =>
  now.getTime() - joinedAt.getTime() < NEW_MEMBER_DAYS * 24 * 60 * 60 * 1000;

/** Søk i overskrift og tekst (små og store bokstaver likt). */
export function searchInfo(list: TeamInfo[], query: string): TeamInfo[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((i) => `${i.title} ${i.text}`.toLowerCase().includes(q));
}
