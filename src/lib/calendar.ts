// Teamkalender (valgt 8. des): ren logikk uten Firebase, så den kan testes. Se CLAUDE.md
// («Teamkalender»). Erstatter teamets papirkalender: én uke om gangen, med
// - felles hendelser (`teams/{team}/events/{id}`: tittel, dag, frivillig klokkeslett),
// - fravær og «Syk» fra `absences` (samme data som teamchatten),
// - «Kommer sent» og «Bytter vakt» fra chatten.
// Gamle hendelser og fravær slettes når datoen er passert.
import { absenceName, addDays, dayLabel, type Absence, type ChatMsg } from './chat';
import { clock, isDoneFor, weekdayOf } from './plan';
import { meetingWhen, type Meeting } from './meetings';
import { privacyProblem } from './privacy';

export const MAX_TITLE = 40;

export type TeamEvent = {
  id: string;
  uid: string;
  name: string;
  title: string;
  day: string;
  /** Minutter etter midnatt. Mangler = hele dagen. */
  start?: number;
  /** Varighet i minutter (bare med klokkeslett). Mangler = bare starttid. */
  minutes?: number;
  /** Siste dag for arrangement over flere dager (bare «Hele dagen»). */
  to?: string;
  /** Når det ble lagt inn (for «Siden sist», 12. des). */
  createdAt?: Date;
};

/**
 * Er en linje i teamkalenderen ferdig for mer enn 30 min siden (samme regel som Min plan)?
 * Gjelder arrangement med klokkeslett og faste teammøter; hele dagen og fravær står hele dagen.
 * Bare visning for i dag, ingenting slettes.
 */
export function entryDoneFor(e: DayEntry, now: Date): boolean {
  if (e.type === 'event' && e.event.start != null)
    return isDoneFor({ start: e.event.start, minutes: e.event.minutes ?? 0 }, now);
  if (e.type === 'fixed') return isDoneFor(e.meeting, now);
  return false;
}

/** Hurtigvalg for varighet (valgt 8. des: «man må kunne sette hvor lenge noe varer»). */
export const EVENT_DURATIONS = [30, 60, 90, 120, 180, 240];

/** Siste dag arrangementet gjelder. */
export const lastDay = (e: Pick<TeamEvent, 'day' | 'to'>) => (e.to && e.to > e.day ? e.to : e.day);

/** Gjelder arrangementet denne dagen? */
export const eventOn = (e: Pick<TeamEvent, 'day' | 'to'>, day: string) =>
  e.day <= day && day <= lastDay(e);

/** Hurtigvalg for tittel, så de fleste slipper å skrive. */
export const EVENT_PRESETS = [
  'Julelunsj',
  'Fagdag',
  'Internundervisning',
  'Teammøte',
  'Samarbeidsmøte',
  'Sosialt',
];

/** Klokkeslett å velge mellom (hele timer 07–16, så kvarter). */
export const EVENT_HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
export const EVENT_QUARTERS = [0, 15, 30, 45];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
const DAYS = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'];

/** Mandagen i uka dagen hører til. */
export const mondayOf = (day: string) => addDays(day, 1 - weekdayOf(day));

/** Alle sju dagene i uka, fra mandag. */
export const weekOf = (monday: string) => [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i));

/** ISO-ukenummer (uke 1 er uka med årets første torsdag). */
export function weekNumber(day: string): number {
  const thursday = addDays(day, 4 - weekdayOf(day));
  const [y] = thursday.split('-').map(Number);
  const jan1 = Date.UTC(y, 0, 1);
  const [ty, tm, td] = thursday.split('-').map(Number);
  const days = (Date.UTC(ty, tm - 1, td) - jan1) / 86400000;
  return Math.floor(days / 7) + 1;
}

/** «Uke 51 · 14.–20. des» (eller «28. des – 3. jan»). */
export function weekTitle(monday: string): string {
  const sunday = addDays(monday, 6);
  const [, m1, d1] = monday.split('-').map(Number);
  const [, m2, d2] = sunday.split('-').map(Number);
  const range =
    m1 === m2
      ? `${d1}.–${d2}. ${MONTHS[m2 - 1]}`
      : `${d1}. ${MONTHS[m1 - 1]} – ${d2}. ${MONTHS[m2 - 1]}`;
  return `Uke ${weekNumber(monday)} · ${range}`;
}

/** «Mandag 14. des». */
export function longDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${DAYS[weekdayOf(day) - 1]} ${d}. ${MONTHS[m - 1]}`;
}

/** Gyldig tittel: 2–40 tegn, og ikke noe som ligner et fødselsnummer. */
export function titleProblem(title: string): string | null {
  const t = title.trim();
  if (t.length < 2) return 'Velg eller skriv hva det gjelder.';
  if (t.length > MAX_TITLE) return `Maks ${MAX_TITLE} tegn.`;
  return privacyProblem(t);
}

/** «12:00–13:00», «12:00» eller «Hele dagen». */
export const eventTime = (e: Pick<TeamEvent, 'start' | 'minutes'>) =>
  e.start === undefined
    ? 'Hele dagen'
    : e.minutes
      ? `${clock(e.start)}–${clock(e.start + e.minutes)}`
      : clock(e.start);

/** Én linje i en dag i kalenderen. */
export type DayEntry =
  | { type: 'event'; key: string; sort: number; event: TeamEvent }
  | { type: 'away'; key: string; sort: number; abs: Absence }
  | { type: 'late'; key: string; sort: number; msg: ChatMsg }
  | { type: 'swap'; key: string; sort: number; msg: ChatMsg }
  /** Fast møte for hele teamet (`meetings.ts`), vises dempet. `skipped` = jeg deltar ikke. */
  | { type: 'fixed'; key: string; sort: number; meeting: Meeting; skipped?: boolean };

/**
 * Faste teammøter en dag (Fagmøte, Sektormøte …), som linjer i teamkalenderen. Møtene styres av
 * admin per team (Rikard 11. des). `skipped` = møter jeg har sagt «Jeg deltar ikke» til.
 */
export function teamMeetingsOn(
  day: string,
  meetings: Meeting[],
  skipped: ReadonlySet<string> = new Set(),
): DayEntry[] {
  const wd = weekdayOf(day);
  return meetings
    .filter((m) => m.weekday === wd)
    .map((m) => ({
      type: 'fixed' as const,
      key: `f-${m.id}`,
      sort: m.start,
      meeting: m,
      ...(skipped.has(m.id) ? { skipped: true } : {}),
    }));
}

/** Teamets dag med de faste møtene flettet inn etter klokkeslett. */
export function withTeamMeetings(
  day: string,
  entries: DayEntry[],
  meetings: Meeting[],
  skipped?: ReadonlySet<string>,
): DayEntry[] {
  return [...entries, ...teamMeetingsOn(day, meetings, skipped)].sort(
    (a, b) => a.sort - b.sort || entryText(a).localeCompare(entryText(b), 'nb'),
  );
}

/**
 * Alt som skjer en dag: hendelser (hele dagen først, så etter klokkeslett), så hvem som er
 * borte, kommer sent og vil bytte vakt. Fravær som dekker hele uka står i `allWeek` i stedet.
 */
export function dayEntries(
  day: string,
  events: TeamEvent[],
  absences: Absence[],
  msgs: ChatMsg[],
  skipAbsenceIds: Set<string> = new Set(),
): DayEntry[] {
  const out: DayEntry[] = [];
  for (const e of events) {
    if (eventOn(e, day))
      out.push({ type: 'event', key: `e-${e.id}`, sort: e.start ?? -1, event: e });
  }
  for (const a of absences) {
    if (a.from <= day && day <= a.to && !skipAbsenceIds.has(a.id))
      out.push({ type: 'away', key: `a-${a.id}`, sort: 2000, abs: a });
  }
  for (const m of msgs) {
    if (m.day !== day) continue;
    if (m.kind === 'sent') out.push({ type: 'late', key: `l-${m.id}`, sort: 3000, msg: m });
    if (m.kind === 'bytte' && !m.ordnet)
      out.push({ type: 'swap', key: `s-${m.id}`, sort: 4000, msg: m });
  }
  return out.sort((a, b) => a.sort - b.sort || entryText(a).localeCompare(entryText(b), 'nb'));
}

/** Kort tekst for en linje (brukes også til skjermleser og sortering). */
export function entryText(e: DayEntry): string {
  switch (e.type) {
    case 'event':
      return `${eventTime(e.event)} ${e.event.title}`;
    case 'away':
      return `${e.abs.name}: ${absenceName(e.abs).toLowerCase()}`;
    case 'late':
      return `${e.msg.name} kommer ${e.msg.sub ?? 'sent'}`;
    case 'swap':
      return `${e.msg.name} vil bytte vakt`;
    case 'fixed':
      return `${clock(e.meeting.start)} ${e.meeting.name}`;
  }
}

/** Fravær som dekker alle hverdagene (man–fre) i uka: vises én gang øverst. */
export function awayAllWeek(absences: Absence[], monday: string): Absence[] {
  const friday = addDays(monday, 4);
  return absences.filter((a) => a.from <= monday && a.to >= friday);
}

/** Hendelser som er over (slettes av den som la dem inn, eller admin). */
export const expiredEvents = (list: TeamEvent[], today: string) =>
  list.filter((e) => lastDay(e) < today);

/** Hvor langt frem man kan bla og legge inn (uker). */
export const WEEKS_AHEAD = 52;

export function toEvent(id: string, d: Record<string, unknown>): TeamEvent | null {
  if (typeof d.uid !== 'string' || typeof d.name !== 'string') return null;
  if (typeof d.title !== 'string' || typeof d.day !== 'string') return null;
  return {
    id,
    uid: d.uid,
    name: d.name,
    title: d.title,
    day: d.day,
    start: typeof d.start === 'number' ? d.start : undefined,
    minutes: typeof d.minutes === 'number' ? d.minutes : undefined,
    to: typeof d.to === 'string' ? d.to : undefined,
    createdAt:
      d.createdAt && typeof (d.createdAt as { toDate?: unknown }).toDate === 'function'
        ? (d.createdAt as { toDate: () => Date }).toDate()
        : undefined,
  };
}

/** Kort sammendrag for en dag, f.eks. til hovedskjermen: «Julelunsj 12:00 · 2 borte». */
export function daySummary(entries: DayEntry[]): string {
  const events = entries.filter((e) => e.type === 'event');
  const away = entries.filter((e) => e.type === 'away').length;
  const parts = events.map((e) =>
    e.type === 'event'
      ? e.event.start === undefined
        ? e.event.title
        : `${e.event.title} ${eventTime(e.event)}`
      : '',
  );
  if (away) parts.push(`${away} borte`);
  return parts.join(' · ');
}

/** Beskjeden i teamchatten når et arrangement legges inn: «📌 Julelunsj · ons 16. des kl. 12:00». */
export function eventAnnouncement(e: {
  title: string;
  day: string;
  start?: number;
  minutes?: number;
  to?: string;
}): string {
  const days =
    lastDay(e) !== e.day ? `${dayLabel(e.day)} – ${dayLabel(lastDay(e))}` : dayLabel(e.day);
  const when = e.start === undefined ? days : `${days} kl. ${eventTime(e)}`;
  return `📌 ${e.title.trim()} · ${when}`;
}

/** Fargen på en linje i kalenderen (Rikard 11. des, skisse A): blå arrangement, lilla borte,
 * burgunder syk, oransje kommer sent eller bytter vakt. */
export type EntryTone = 'event' | 'away' | 'sick' | 'late' | 'fixed';

export function entryTone(e: DayEntry): EntryTone {
  if (e.type === 'event') return 'event';
  if (e.type === 'away') return e.abs.kind === 'syk' ? 'sick' : 'away';
  if (e.type === 'fixed') return 'fixed';
  return 'late';
}

/**
 * Prikkene under en dag i ukestripa: én per farge, i fast rekkefølge, høyst tre. Faste møter
 * gir ingen prikk (de kommer hver uke og ville druknet det som er nytt).
 */
export function dayDots(entries: DayEntry[]): EntryTone[] {
  const has = new Set(entries.map(entryTone));
  return (['event', 'away', 'sick', 'late'] as EntryTone[]).filter((t) => has.has(t)).slice(0, 3);
}

/** Én linje i dagens tidslinje: tid til venstre, tittel og en kort undertekst. */
export function entryParts(e: DayEntry): { time: string; title: string; sub: string } {
  switch (e.type) {
    case 'event': {
      const t = eventTime(e.event);
      const to = e.event.to ? `til og med ${longDay(e.event.to).toLowerCase()}` : '';
      return e.event.start === undefined
        ? { time: 'Hele dagen', title: e.event.title, sub: to }
        : { time: t.slice(0, 5), title: e.event.title, sub: t };
    }
    case 'away':
      return {
        time: 'Hele dagen',
        title: `${e.abs.name} – ${absenceName(e.abs).toLowerCase()}`,
        sub: e.abs.from === e.abs.to ? '' : `til og med ${longDay(e.abs.to).toLowerCase()}`,
      };
    case 'late':
      return { time: e.msg.sub ?? '', title: `${e.msg.name} kommer sent`, sub: '' };
    case 'swap':
      return { time: '', title: `${e.msg.name} vil bytte vakt`, sub: 'Fra teamchatten' };
    case 'fixed':
      return {
        time: clock(e.meeting.start),
        title: e.meeting.name,
        sub: `${meetingWhen(e.meeting).split(' ')[1]} · ${e.skipped ? 'du deltar ikke' : 'fast hver uke'}`,
      };
  }
}

/** To bokstaver til den lille rundingen («Kari Nord» → «KN», «Ola» → «OL»). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
