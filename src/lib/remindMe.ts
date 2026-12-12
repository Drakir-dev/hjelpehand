// «Minn meg på dette» (Rikard 12. des, idé fra Slack og Loop): fra en chatmelding lages en
// huskelapp i Min plan med påminnelse når tiden kommer. Ren logikk, testes i tests/remindMe.test.ts.
// Huskelappen får bare de første ordene av meldingen (maks 40 tegn, samme grense og
// fødselsnummer-stopp som «Hva er det?»).
import { dayLabel, type ChatMsg } from './chat';
import { addDays, MAX_PLAN_TITLE, weekdayOf } from './plan';
import { privacyProblem } from './privacy';
import { osloMinutes, workDayFor } from './workDay';

export type RemindChoice = { id: string; label: string; date: string; start: number };

/** Klokkeslett for «I morgen»-valget (08:00, når arbeidsdagen starter). */
export const MORNING = 8 * 60;

/** Rund opp til neste hele 5 minutter (varseltjenesten sjekker hvert 5. minutt). */
const up5 = (min: number) => Math.ceil(min / 5) * 5;

/**
 * Valgene som vises: «Om 30 min», «Om 1 time» (bare samme dag) og neste arbeidsdag kl. 08
 * («I morgen kl. 08», eller «Mandag kl. 08» fra fredag til søndag).
 */
export function remindChoices(now: Date = new Date()): RemindChoice[] {
  const today = workDayFor(now);
  const nowMin = osloMinutes(now);
  const out: RemindChoice[] = [];
  for (const [id, label, after] of [
    ['30m', 'Om 30 min', 30],
    ['1t', 'Om 1 time', 60],
  ] as const) {
    const start = up5(nowMin + after);
    if (start < 1440) out.push({ id, label, date: today, start });
  }
  let next = addDays(today, 1);
  while (weekdayOf(next) > 5) next = addDays(next, 1);
  const label = next === addDays(today, 1) ? 'I morgen kl. 08' : 'Mandag kl. 08';
  out.push({ id: 'morgen', label, date: next, start: MORNING });
  return out;
}

/** Teksten på huskelappen: «Kari: Kan noen ta …» eller «Vaktbytte Kari fre 18.12». */
export function remindTitle(m: ChatMsg, myUid: string, today?: string): string {
  const first = m.name.trim().split(/\s+/)[0] ?? '';
  let t: string;
  if (m.kind === 'bytte')
    t = `Vaktbytte ${first} ${m.day ? dayLabel(m.day, today).toLowerCase() : ''}`;
  else if (m.kind === 'sent')
    t = `${first} kommer sent ${m.day ? dayLabel(m.day, today).toLowerCase() : ''}`;
  else t = m.uid === myUid ? (m.text ?? '') : `${first}: ${m.text ?? ''}`;
  t = t.replace(/\s+/g, ' ').trim();
  if (t.length > MAX_PLAN_TITLE) t = `${t.slice(0, MAX_PLAN_TITLE - 1).trimEnd()}…`;
  // Meldingen er allerede sjekket, men en avkuttet tekst skal heller ikke stoppes i reglene.
  if (!t || privacyProblem(t)) return 'Melding i chatten';
  return t;
}
