// «Siden sist» (Rikard 12. des, idé fra Slack «Catch up»): når appen åpnes etter en pause, vises
// én linje på Hjem, f.eks. «Siden sist: 3 nye meldinger · 1 nytt arrangement». Ren logikk,
// testes i tests/sinceLast.test.ts. Når man sist var inne, huskes bare på telefonen.
import { unreadCount, type TimelineItem } from './chat';
import type { TeamEvent } from './calendar';

/** Så lenge man må ha vært borte før linja vises. */
export const AWAY_MS = 30 * 60_000;

export type SinceLine = { parts: string[]; chat: number };

const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? n;

export function sinceLast(input: {
  since: number;
  myUid: string;
  chat: TimelineItem[];
  events: TeamEvent[];
  members: { uid: string; displayName: string; joinedAt: Date }[];
}): SinceLine | null {
  const { since, myUid } = input;
  const parts: string[] = [];
  const chat = unreadCount(input.chat, myUid, since);
  if (chat > 0) parts.push(chat === 1 ? '1 ny melding' : `${chat} nye meldinger`);
  const events = input.events.filter(
    (e) => e.uid !== myUid && e.createdAt && e.createdAt.getTime() > since,
  ).length;
  if (events > 0) parts.push(events === 1 ? '1 nytt arrangement' : `${events} nye arrangementer`);
  const joined = input.members
    .filter((m) => m.uid !== myUid && m.joinedAt.getTime() > since)
    .map((m) => firstName(m.displayName));
  if (joined.length === 1) parts.push(`${joined[0]} er ny i teamet`);
  else if (joined.length > 1) parts.push(`${joined.length} nye kolleger`);
  return parts.length ? { parts, chat } : null;
}
