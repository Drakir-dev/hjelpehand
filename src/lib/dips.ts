// «Sist sjekket DIPS» (Rikard 9. des): hvem som sist sjekket journalsystemet for nye pasienter,
// og hvor mange nye det var. Ren logikk, testes i tests/dips.test.ts.
import { osloClock, workDayFor } from './workDay';

export type DipsCheck = { uid: string; name: string; at: Date; count: number; workDay: string };

export const MAX_DIPS_COUNT = 10;

/** Leser dokumentet `status/dips`. Gir null for rare verdier. */
export function toDipsCheck(
  d: Record<string, unknown> | undefined,
  at: Date | null,
): DipsCheck | null {
  if (!d || typeof d.name !== 'string' || typeof d.count !== 'number' || !at) return null;
  return {
    uid: String(d.uid ?? ''),
    name: d.name,
    at,
    count: d.count,
    workDay: String(d.workDay ?? ''),
  };
}

/** «Sist sjekket DIPS 11:40 · Rikard · ingen nye». Tom når det ikke er sjekket i dag. */
/** Kompakt linje (typografi 9. des): «DIPS sjekket 13:18» + «Rikard · ingen nye». */
export function dipsCheckLines(
  c: DipsCheck | null,
  now: Date = new Date(),
): { main: string; sub?: string } {
  if (!c || c.workDay !== workDayFor(now)) return { main: 'DIPS ikke sjekket i dag' };
  const what = c.count === 0 ? 'ingen nye' : c.count === 1 ? '1 ny' : `${c.count} nye`;
  return { main: `DIPS sjekket ${osloClock(c.at)}`, sub: `${c.name} · ${what}` };
}

export function dipsCheckText(c: DipsCheck | null, now: Date = new Date()): string {
  if (!c || c.workDay !== workDayFor(now)) return 'DIPS er ikke sjekket i appen i dag';
  const what = c.count === 0 ? 'ingen nye' : c.count === 1 ? '1 ny' : `${c.count} nye`;
  return `Sist sjekket DIPS ${osloClock(c.at)} · ${c.name} · ${what}`;
}
