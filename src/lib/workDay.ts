// Arbeidsdag: datoen (YYYY-MM-DD) i Europe/Oslo for tidspunktet minus 3 timer.
// Dagen skifter altså kl. 03.00 norsk tid. Se CLAUDE.md («Arbeidsdag»).
// Steg 4 utvider denne filen (usikker status) og testene.

const DAY_SHIFT_HOURS = 3;

const osloDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Oslo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Arbeidsdagen for et tidspunkt (standard: nå), som 'YYYY-MM-DD'. */
export function workDayFor(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() - DAY_SHIFT_HOURS * 60 * 60 * 1000);
  return osloDate.format(shifted);
}
