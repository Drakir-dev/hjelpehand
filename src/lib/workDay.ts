// All logikk for arbeidsdag og gammel status. Se CLAUDE.md («Arbeidsdag og nattlig nullstilling»).
//
// Arbeidsdag: datoen (YYYY-MM-DD) i Europe/Oslo, der dagen skifter kl. DAY_SHIFT_HOUR norsk tid
// (nå midnatt). Regnes ut fra norsk klokke, så overgang til og fra sommertid håndteres riktig.

/**
 * Klokketimen (norsk tid) da arbeidsdagen skifter: status nullstilles, forespørsler fra i går
 * forsvinner, DIPS «sist sjekket», plan og kalender går til ny dag. 0 = midnatt (Rikard 12. des:
 * teamet jobber 08.00–15.12). Settes høyere (f.eks. 3) hvis et team får kveldsvakter over midnatt;
 * da hører tidspunkter før denne timen til dagen før.
 */
export const DAY_SHIFT_HOUR = 0;
export const UNCERTAIN_AFTER_MS = 3 * 60 * 60 * 1000;

export type Status = 'ledig' | 'opptatt' | 'pause' | 'ikke_pa_jobb';
/**
 * Det som vises. Bare fire statuser (Rikard 14. des): gammel status vises som Borte, ikke som en
 * egen «Ukjent».
 */
export type ShownStatus = Status;

const osloParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Oslo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function oslo(date: Date) {
  const parts: Record<string, string> = {};
  for (const p of osloParts.formatToParts(date)) parts[p.type] = p.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Arbeidsdagen for et tidspunkt (standard: nå), som 'YYYY-MM-DD'. */
export function workDayFor(date: Date = new Date()): string {
  const t = oslo(date);
  // Kalenderregning uten tidssone: trekk fra én dag hvis klokken er før DAY_SHIFT_HOUR.
  const d = new Date(Date.UTC(t.year, t.month - 1, t.day));
  if (t.hour < DAY_SHIFT_HOUR) d.setUTCDate(d.getUTCDate() - 1);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Klokkeslett i norsk tid, «HH:MM». */
export function osloClock(date: Date): string {
  const t = oslo(date);
  return `${pad(t.hour)}:${pad(t.minute)}`;
}

/** Minutter siden midnatt i norsk tid (09:30 → 570). */
export function osloMinutes(date: Date): number {
  const t = oslo(date);
  return t.hour * 60 + t.minute;
}

/** Ledig, Opptatt eller Pause som ikke er oppdatert på 3 timer, er gammel og vises som Borte. */
export function isUncertain(status: Status, updatedAt: Date, now: Date = new Date()): boolean {
  if (status === 'ikke_pa_jobb') return false;
  return now.getTime() - updatedAt.getTime() > UNCERTAIN_AFTER_MS;
}

/**
 * Statusen som skal vises for et medlem:
 * - annen arbeidsdag enn i dag → Borte (nattlig nullstilling)
 * - Ledig/Opptatt/Pause som ikke er oppdatert på 3 timer → Borte (Rikard 14. des: ingen «Ukjent»)
 */
export function shownStatus(
  member: { status: Status; workDay: string; updatedAt: Date },
  now: Date = new Date(),
): ShownStatus {
  if (member.workDay !== workDayFor(now)) return 'ikke_pa_jobb';
  if (isUncertain(member.status, member.updatedAt, now)) return 'ikke_pa_jobb';
  return member.status;
}

/**
 * Har satt Ledig, Opptatt eller Pause i dag, også om det er over 3 timer siden. Brukes for varsler
 * til «alle på jobb» og chatvarsel «bare på jobb», så den som glemmer å oppdatere statusen fortsatt
 * får dem, selv om kollegene ser henne som Borte.
 */
export function onDutyToday(
  member: { status: Status; workDay: string },
  now: Date = new Date(),
): boolean {
  return member.workDay === workDayFor(now) && member.status !== 'ikke_pa_jobb';
}

/** Sant når egen lagrede arbeidsdag er gammel, og appen skal skrive Ikke på jobb + ny dag. */
export function needsDailyReset(myWorkDay: string, now: Date = new Date()): boolean {
  return myWorkDay !== workDayFor(now);
}
