// Fra- og til-dato i en vanlig månedskalender (Rikard 31. des: ferie skal kunne legges inn lenge
// før). Ren logikk uten skjerm, så den kan testes. Brukes av `DateRangePicker.tsx`.
import { addDays } from './chat';
import { weekdayOf } from './plan';

export type DateRange = { from: string; to: string };
/** Hvilken av datoene neste trykk i kalenderen setter. */
export type RangeEnd = 'from' | 'to';

/** Hvor langt frem man kan velge (dager). Under ett år til samme dato, så «ons 9. des» er entydig. */
export const RANGE_DAYS_AHEAD = 364;

const pad = (n: number) => String(n).padStart(2, '0');

const MONTH_NAMES = [
  'Januar',
  'Februar',
  'Mars',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/** «Juli 2027». */
export function monthTitle(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** Måneden `n` måneder etter: '2026-12' + 1 → '2027-01'. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}

/** Ukene i en måned, mandag først. `null` = dagen hører til en annen måned. */
export function monthWeeks(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const weeks: (string | null)[][] = [];
  let monday = addDays(first, 1 - weekdayOf(first));
  do {
    const start = monday;
    weeks.push(
      [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const d = addDays(start, i);
        return d.startsWith(month) ? d : null;
      }),
    );
    monday = addDays(monday, 7);
  } while (monday.startsWith(month));
  return weeks;
}

/**
 * Trykk på en dag. «Fra» flytter også «Til» når de er like (én dag) eller når «Til» ville havnet
 * før «Fra», og neste trykk gjelder «Til». En «Til» før «Fra» blir ny «Fra» i stedet for en feil.
 */
export function pickRange(
  r: DateRange,
  end: RangeEnd,
  day: string,
): { range: DateRange; next: RangeEnd } {
  if (end === 'from') {
    const to = r.to === r.from || r.to < day ? day : r.to;
    return { range: { from: day, to }, next: 'to' };
  }
  if (day < r.from) return { range: { from: day, to: day }, next: 'to' };
  return { range: { from: r.from, to: day }, next: 'to' };
}

/** Antall dager fra og med – til og med. */
export function rangeDays({ from, to }: DateRange): number {
  const utc = (d: string) => {
    const [y, m, dd] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, dd);
  };
  return Math.round((utc(to) - utc(from)) / 86400000) + 1;
}
