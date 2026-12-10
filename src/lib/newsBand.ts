// Båndet «Nytt i dag» under toppen (skisse F, Rikard 10. des): DIPS, hvem som er borte i dag og
// dagens arrangementer som tekst som glir forbi. Ren logikk, testes i tests/newsBand.test.ts.
import { eventTime, type DayEntry } from './calendar';
import { workDayFor, osloClock } from './workDay';
import type { DipsCheck } from './dips';

/** Én bit i båndet: fet del først, så vanlig tekst. */
export type NewsItem = { strong: string; rest: string };

export function newsItems(dips: DipsCheck | null, entries: DayEntry[], now: Date): NewsItem[] {
  const out: NewsItem[] = [];
  if (dips && dips.workDay === workDayFor(now)) {
    const what = dips.count === 0 ? '' : dips.count === 1 ? ' · 1 ny' : ` · ${dips.count} nye`;
    out.push({ strong: 'DIPS', rest: `sjekket ${osloClock(dips.at)} av ${dips.name}${what}` });
  } else {
    out.push({ strong: 'DIPS', rest: 'ikke sjekket i dag' });
  }
  const away = [...new Set(entries.flatMap((e) => (e.type === 'away' ? [e.abs.name] : [])))].sort(
    (a, b) => a.localeCompare(b, 'nb'),
  );
  if (away.length) out.push({ strong: 'Borte i dag:', rest: away.join(', ') });
  for (const e of entries) {
    if (e.type !== 'event') continue;
    out.push({
      strong: e.event.title,
      rest: e.event.start === undefined ? 'hele dagen' : `kl. ${eventTime(e.event)}`,
    });
  }
  return out;
}

/** Hele båndet som én setning, for skjermleser og når teksten står stille. */
export function newsText(items: NewsItem[]): string {
  return items.map((i) => `${i.strong} ${i.rest}`).join(' · ');
}
