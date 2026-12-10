// Oppsummeringen under «Alle kolleger» (skisse F, Rikard 10. des): «3 ledige · 1 opptatt · 1 borte».
// Ren logikk, testes i tests/colleagueSummary.test.ts.
import type { ShownStatus } from './workDay';

export type SummaryPart = { status: ShownStatus; text: string };

const ORDER: ShownStatus[] = ['ledig', 'opptatt', 'pause', 'usikker', 'ikke_pa_jobb'];
const WORD: Record<ShownStatus, string> = {
  ledig: 'ledige',
  opptatt: 'opptatt',
  pause: 'pause',
  usikker: 'usikre',
  ikke_pa_jobb: 'borte',
};

/** Bare statuser som finnes, i fast rekkefølge. */
export function colleagueSummary(statuses: ShownStatus[]): SummaryPart[] {
  return ORDER.flatMap((st) => {
    const n = statuses.filter((x) => x === st).length;
    if (n === 0) return [];
    const word =
      st === 'ledig' && n === 1 ? 'ledig' : st === 'usikker' && n === 1 ? 'usikker' : WORD[st];
    return [{ status: st, text: `${n} ${word}` }];
  });
}
