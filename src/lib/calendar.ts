// Teamkalender (valgt 8. des): ren logikk uten Firebase, så den kan testes. Se CLAUDE.md
// («Teamkalender»). Erstatter teamets papirkalender: én uke om gangen, med
// - felles hendelser (`teams/{team}/events/{id}`: tittel, dag, frivillig klokkeslett),
// - fravær og «Syk» fra `absences` (samme data som teamchatten),
// - «Kommer sent» og «Bytter vakt» fra chatten.
// Gamle hendelser og fravær slettes når datoen er passert.
import { absenceName, addDays, dayLabel, type Absence, type ChatMsg } from './chat';
import { clock, weekdayOf } from './plan';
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
};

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
  | { type: 'swap'; key: string; sort: number; msg: ChatMsg };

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

type EventWhen = { title: string; day: string; start?: number; minutes?: number; to?: string };

/**
 * Beskjed i chatten når et arrangement endres: «✏️ Endret: Julelunsj · ons 16. des kl. 13:00».
 * Null når bare skrivemåten av tittelen er endret (ikke verdt en melding).
 */
export function eventChangeAnnouncement(old: EventWhen, e: EventWhen): string | null {
  const norm = (x: EventWhen) =>
    eventAnnouncement({
      title: x.title.trim().toLocaleLowerCase('nb'),
      day: x.day,
      start: x.start,
      minutes: x.start !== undefined ? x.minutes : undefined,
      to: x.start === undefined ? x.to : undefined,
    });
  if (norm(old) === norm(e)) return null;
  return eventAnnouncement(e).replace(/^📌 /, '✏️ Endret: ');
}
