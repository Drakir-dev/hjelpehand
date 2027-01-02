// Teamchat (valgt 8. des): ren logikk uten Firebase, så den kan testes. Se CLAUDE.md («Teamchat»).
//
// - Meldinger ligger samlet per måned i `teams/{team}/chat/{YYYY-MM}` som en liste `msgs`.
//   Da koster det én lesing å hente (eller søke i) en hel måned.
// - Fravær og «Syk i dag» ligger i `teams/{team}/absences/{id}` (datakilde for teamkalenderen)
//   og slettes når datoen er passert. De vises i chatten sammen med meldingene.
import { weekdayOf } from './plan';
import { privacyProblem } from './privacy';

export const MAX_TEXT = 200;
/** Kommentar til Syk og Fravær (Rikard 13. des). */
export const MAX_ABSENCE_NOTE = 100;
export const MAX_PER_MONTH = 2000;

export type ChatKind = 'bytte' | 'sent' | 'avstemning';
export type ChatMsg = {
  id: string;
  uid: string;
  name: string;
  at: Date;
  text?: string;
  kind?: ChatKind;
  /** Dagen det gjelder (bytte, kommer sent). */
  day?: string;
  /** «Kommer sent»: klokkeslett. */
  sub?: string;
  /** Reaksjoner: uid → reaksjon (lagret i `reacts.{id}` i månedsdokumentet). */
  reacts?: Reacts;
  /** Svar på en annen melding (dens id). Bare tekstmeldinger. */
  re?: string;
  /** Avstemning: svaralternativene (2–4). Spørsmålet står i `text`. */
  opts?: string[];
  /** Avstemning: uid → plassen til valget (lagret i `votes.{id}` i månedsdokumentet). */
  votes?: Record<string, number>;
  /** Kollegaer meldingen nevner med @navn (uid-er, Rikard 12. des). De får varsel. */
  to?: string[];
  /** Vaktbytte som er ordnet (`ordnet.{id}` i månedsdokumentet). */
  ordnet?: boolean;
  /** Bilde (id i `chatImages`, Rikard 18. des). Bare i vanlige meldinger; teksten er da frivillig. */
  img?: string;
  /** Teksten er endret etterpå (Rikard 11. des). Vises som «endret». */
  edited?: boolean;
  /** Plassen i månedens liste (reglene trenger den for «Ordnet»). */
  index?: number;
  /** Måneden meldingen er lagret i (for sletting). */
  month: string;
  /** Det lagrede objektet, så sletting kan fjerne nøyaktig det. */
  raw: Record<string, unknown>;
};

export type AbsenceKind = 'syk' | 'fravaer';
export type Absence = {
  id: string;
  uid: string;
  name: string;
  kind: AbsenceKind;
  sub?: string;
  from: string;
  to: string;
  at: Date;
  /** Frivillig kort kommentar (Rikard 13. des), f.eks. «Er tilbake på mandag». */
  note?: string;
  /** Bare i Plan, ikke i chatten (Rikard 31. des). Gjelder planlagt fravær, aldri «Syk». */
  quiet?: boolean;
  /** Reaksjoner: uid → reaksjon (felt `reacts` i fraværsdokumentet). */
  reacts?: Reacts;
};

export const ABSENCE_TYPES = [
  { id: 'ferie', navn: 'Ferie' },
  // Fridagene før og etter helgevakt (Rikard 31. des). Én dag om gangen.
  { id: 'f1', navn: 'F1' },
  { id: 'f2', navn: 'F2' },
  { id: 'kurs', navn: 'Kurs' },
  { id: 'avspasering', navn: 'Avspasering' },
  { id: 'permisjon', navn: 'Permisjon' },
  { id: 'annet', navn: 'Annet fravær' },
] as const;

export const LATE_TIMES = ['08:30', '09:00', '09:30', '10:00', '11:00', '12:00'];

const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
const DAYS = ['man', 'tir', 'ons', 'tor', 'fre', 'lør', 'søn'];

/** Måneden for en arbeidsdag: '2026-12-08' → '2026-12'. */
export const monthOf = (day: string) => day.slice(0, 7);

/** Måneden før: '2026-01' → '2025-12'. */
export function prevMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
}

/** '2026-12-08' + 3 → '2026-12-11'. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** «ons 9. des». Med `today`: «I dag» / «I morgen» / «I går». */
export function dayLabel(day: string, today?: string): string {
  if (today) {
    if (day === today) return 'I dag';
    if (day === addDays(today, 1)) return 'I morgen';
    if (day === addDays(today, -1)) return 'I går';
  }
  const [, m, d] = day.split('-').map(Number);
  return `${DAYS[weekdayOf(day) - 1]} ${d}. ${MONTHS[m - 1]}`;
}

/** Hverdagene (man–fre) i uka som vises: denne uka, eller neste i helgen. */
export function weekDays(today: string): string[] {
  const wd = weekdayOf(today);
  const monday = wd >= 6 ? addDays(today, 8 - wd) : addDays(today, 1 - wd);
  return [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
}

/** Kommende dager å velge mellom (fra og med `start`). */
export const nextDays = (start: string, count: number) =>
  Array.from({ length: count }, (_, i) => addDays(start, i));

export const absenceName = (a: Pick<Absence, 'kind' | 'sub'>) =>
  a.kind === 'syk' ? 'Syk' : (ABSENCE_TYPES.find((t) => t.id === a.sub)?.navn ?? 'Fravær');

/** F1 og F2 gjelder én dag om gangen. */
export const isSingleDay = (sub: string) => sub === 'f1' || sub === 'f2';

/** Fraværet midt i en setning: «ferie», «syk», men «F1» og «F2» med stor bokstav. */
export const absenceInText = (a: Pick<Absence, 'kind' | 'sub'>) =>
  a.kind === 'fravaer' && a.sub && isSingleDay(a.sub)
    ? absenceName(a)
    : absenceName(a).toLowerCase();

/** Planlagt fravær som ikke er over, tidligste først (Rikard 31. des). «Syk» er ikke planlagt. */
export const plannedAbsences = (list: Absence[], today: string) =>
  list
    .filter((a) => a.kind === 'fravaer' && a.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from) || a.name.localeCompare(b.name, 'nb'));

export function absenceWhen(a: Pick<Absence, 'from' | 'to'>, today?: string): string {
  return a.from === a.to
    ? dayLabel(a.from, today)
    : `${dayLabel(a.from, today)} – ${dayLabel(a.to, today)}`;
}

/** Fravær som gjelder en bestemt dag. */
export const absentOn = (list: Absence[], day: string) =>
  list.filter((a) => a.from <= day && day <= a.to);

/** Fravær som er over (slettes av eieren eller admin). */
export const expiredAbsences = (list: Absence[], today: string) => list.filter((a) => a.to < today);

/** Gyldig tekst: 1–200 tegn, og ikke noe som ligner et fødselsnummer (11 siffer). */
export function textProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return 'Skriv en melding først.';
  if (t.length > MAX_TEXT) return `Maks ${MAX_TEXT} tegn.`;
  return privacyProblem(t);
}

/** Ett innslag i chatten: en melding eller et fravær, sortert på tid. */
export type TimelineItem =
  { type: 'msg'; at: Date; msg: ChatMsg } | { type: 'abs'; at: Date; abs: Absence };

/** Meldinger og fravær i chatten. Fravær lagt inn uten «Si fra i chatten» er ikke med. */
export function timeline(msgs: ChatMsg[], absences: Absence[]): TimelineItem[] {
  const items: TimelineItem[] = [
    ...msgs.map((msg) => ({ type: 'msg' as const, at: msg.at, msg })),
    ...absences.filter((a) => !a.quiet).map((abs) => ({ type: 'abs' as const, at: abs.at, abs })),
  ];
  return items.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Teksten et innslag kan søkes på. */
function searchText(i: TimelineItem): string {
  if (i.type === 'abs') return `${i.abs.name} ${absenceName(i.abs)} ${dayLabel(i.abs.from)}`;
  const m = i.msg;
  const kind = m.kind === 'bytte' ? 'bytter vakt' : m.kind === 'sent' ? 'kommer sent' : '';
  return `${m.name} ${m.text ?? ''} ${kind} ${m.img ? 'bilde' : ''} ${m.day ? dayLabel(m.day) : ''}`;
}

/** Søk: alle ordene må finnes (store/små bokstaver likegyldig). Nyeste først. */
export function search(items: TimelineItem[], query: string): TimelineItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items
    .filter((i) => {
      const t = searchText(i).toLowerCase();
      return words.every((w) => t.includes(w));
    })
    .reverse();
}

/** Nye innslag fra andre siden sist jeg så chatten. */
export function unreadCount(items: TimelineItem[], myUid: string, lastSeen: number): number {
  return items.filter((i) => {
    const uid = i.type === 'msg' ? i.msg.uid : i.abs.uid;
    return uid !== myUid && i.at.getTime() > lastSeen;
  }).length;
}

// Reaksjoner (chatforbedring 9. des): rask kvittering uten å skrive, og uten varsel.
// Lagres som korte id-er (ikke selve emojien), så reglene kan sjekke dem enkelt.
export const REACTIONS = [
  { id: 'tommel', emoji: '👍', navn: 'Tommel opp' },
  { id: 'ok', emoji: '✅', navn: 'Ok' },
  { id: 'hjerte', emoji: '❤️', navn: 'Hjerte' },
  { id: 'ler', emoji: '😂', navn: 'Ler' },
  { id: 'takk', emoji: '🙏', navn: 'Takk' },
] as const;
export type ReactionId = (typeof REACTIONS)[number]['id'];
export type Reacts = Record<string, ReactionId>;

const isReaction = (v: unknown): v is ReactionId => REACTIONS.some((r) => r.id === v);

/** Leser et reaksjonskart (uid → id). Ukjente verdier hoppes over. */
export function toReacts(raw: unknown): Reacts | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Reacts = {};
  for (const [uid, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isReaction(v)) out[uid] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export type ReactionCount = {
  id: ReactionId;
  emoji: string;
  count: number;
  mine: boolean;
  /** Hvem som har reagert (navn der vi kjenner dem). */
  who: string[];
};

/** Reaksjonene på en melding, gruppert og i fast rekkefølge. */
export function reactionCounts(
  reacts: Reacts | undefined,
  myUid: string,
  names: Record<string, string> = {},
): ReactionCount[] {
  if (!reacts) return [];
  return REACTIONS.map((r) => {
    const uids = Object.keys(reacts).filter((u) => reacts[u] === r.id);
    return {
      id: r.id,
      emoji: r.emoji,
      count: uids.length,
      mine: reacts[myUid] === r.id,
      who: uids.map((u) => (u === myUid ? 'Deg' : (names[u] ?? 'En kollega'))),
    };
  }).filter((c) => c.count > 0);
}

/** Trykk på en reaksjon: samme som jeg har fra før → fjern, ellers sett ny. */
export const nextReaction = (current: ReactionId | undefined, tapped: ReactionId) =>
  current === tapped ? null : tapped;

/** Første innslag fra andre som er nyere enn `lastSeen` (for «Nye meldinger»-linja). */
export function firstUnreadIndex(items: TimelineItem[], myUid: string, lastSeen: number): number {
  return items.findIndex((i) => {
    const uid = i.type === 'msg' ? i.msg.uid : i.abs.uid;
    return uid !== myUid && i.at.getTime() > lastSeen;
  });
}

/** Kort tekst om en melding, til «Svar til …»-stripen. */
export function msgPreview(m: ChatMsg, today?: string): string {
  const t =
    m.kind === 'bytte'
      ? `🔁 Vil bytte vakt ${m.day ? dayLabel(m.day, today).toLowerCase() : ''}`.trim()
      : m.kind === 'sent'
        ? `⏰ Kommer sent ${m.day ? dayLabel(m.day, today).toLowerCase() : ''}`.trim()
        : m.kind === 'avstemning'
          ? `📊 ${m.text ?? ''}`
          : m.img
            ? `📷 ${m.text ?? 'Bilde'}`
            : (m.text ?? '');
  return t.length > 60 ? `${t.slice(0, 59)}…` : t;
}

/** Meldingen et svar gjelder, hvis den er lastet. */
export const findMsg = (msgs: ChatMsg[], id: string | undefined) =>
  id ? msgs.find((m) => m.id === id) : undefined;

/** Kort, tilfeldig id for en melding i månedslisten. */
export function newMsgId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 12; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function toVotes(v: unknown): Record<string, number> | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const out: Record<string, number> = {};
  for (const [u, n] of Object.entries(v as Record<string, unknown>)) {
    if (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 3) out[u] = n;
  }
  return out;
}

/** Leser ett element fra `msgs`-listen. Ukjent form → null. */
export function toChatMsg(
  month: string,
  raw: unknown,
  extra: { reacts?: unknown; ordnet?: unknown; votes?: unknown; index?: number } = {},
): ChatMsg | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const at = r.at as { toDate?: () => Date } | undefined;
  if (typeof r.id !== 'string' || typeof r.uid !== 'string' || typeof r.name !== 'string')
    return null;
  if (!at || typeof at.toDate !== 'function') return null;
  return {
    id: r.id,
    uid: r.uid,
    name: r.name,
    at: at.toDate(),
    text: typeof r.text === 'string' ? r.text : undefined,
    kind: r.kind === 'bytte' || r.kind === 'sent' || r.kind === 'avstemning' ? r.kind : undefined,
    day: typeof r.day === 'string' ? r.day : undefined,
    sub: typeof r.sub === 'string' ? r.sub : undefined,
    reacts: toReacts(extra.reacts),
    re: typeof r.re === 'string' && !r.kind ? r.re : undefined,
    img: typeof r.img === 'string' && !r.kind ? r.img : undefined,
    to: Array.isArray(r.to) ? r.to.filter((x): x is string => typeof x === 'string') : undefined,
    ordnet: r.kind === 'bytte' && extra.ordnet === true ? true : undefined,
    opts:
      r.kind === 'avstemning' && Array.isArray(r.opts)
        ? r.opts.filter((x): x is string => typeof x === 'string').slice(0, 4)
        : undefined,
    votes: r.kind === 'avstemning' ? toVotes(extra.votes) : undefined,
    edited: r.edited === true ? true : undefined,
    index: extra.index,
    month,
    raw: r,
  };
}

export function toAbsence(id: string, d: Record<string, unknown>): Absence | null {
  const at = d.createdAt as { toDate?: () => Date } | null | undefined;
  if (typeof d.uid !== 'string' || typeof d.name !== 'string') return null;
  if (d.kind !== 'syk' && d.kind !== 'fravaer') return null;
  if (typeof d.from !== 'string' || typeof d.to !== 'string') return null;
  return {
    id,
    uid: d.uid,
    name: d.name,
    kind: d.kind,
    sub: typeof d.sub === 'string' ? d.sub : undefined,
    from: d.from,
    to: d.to,
    note: typeof d.note === 'string' && d.note.trim() ? d.note : undefined,
    quiet: d.kind === 'fravaer' && d.quiet === true ? true : undefined,
    reacts: toReacts(d.reacts),
    // createdAt er null rett etter sending (servertid kommer straks).
    at: at && typeof at.toDate === 'function' ? at.toDate() : new Date(),
  };
}

/**
 * «Sett av N» (Rikard 10. des, bare antall): hvor mange andre i teamet som har hatt chatten
 * åpen etter at meldingen kom. Avsenderen telles ikke, og bare nåværende medlemmer telles.
 */
export function seenCount(
  at: Date,
  sender: string,
  seen: Record<string, Date>,
  members: Iterable<string>,
): number {
  let n = 0;
  for (const uid of members) {
    if (uid === sender) continue;
    const t = seen[uid];
    if (t && t.getTime() >= at.getTime()) n++;
  }
  return n;
}
