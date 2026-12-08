// Påminnelse om teamets arrangementer (teamkalenderen, valgt 8. des): 15 min før går et varsel
// til alle på jobb, også på låst skjerm. Ren logikk uten nett, testes i
// tests/event-reminders.test.ts. Kjøres i samme 5-minutters cron som påminnelsene fra Min plan.
// Arrangementer starter på hele kvarter, så «15 min før» faller alltid på et slag.
import { clock } from '../../src/lib/plan';
import type { PushMember } from './logic';
import type { Slot } from './planReminders';

export const EVENT_REMIND_BEFORE = 15;

export type CalEvent = {
  id: string;
  title: string;
  day: string;
  start?: number;
  minutes?: number;
};
export type EventReminder = { uid: string; title: string; body: string; tag: string; ttl: number };

/** Starttiden som gir påminnelse i dette slaget. */
export const eventStart = (slot: Slot) => slot.minute + EVENT_REMIND_BEFORE;

/** På jobb i dag: ikke Borte, og har åpnet appen i dag (samme arbeidsdag). */
export const onDuty = (m: PushMember, workDay: string) =>
  m.workDay === workDay && m.status !== 'ikke_pa_jobb';

/** Hvem som skal ha påminnelse nå, og hva den sier. «Hele dagen» gir ingen påminnelse. */
export function eventReminders(
  events: CalEvent[],
  members: PushMember[],
  slot: Slot,
): EventReminder[] {
  const out: EventReminder[] = [];
  for (const e of events) {
    if (e.day !== slot.workDay || e.start !== eventStart(slot)) continue;
    for (const m of members) {
      if (!onDuty(m, slot.workDay)) continue;
      out.push({
        uid: m.uid,
        title: `📌 ${e.title} om ${EVENT_REMIND_BEFORE} min`,
        body: e.minutes
          ? `Kl. ${clock(e.start)}–${clock(e.start + e.minutes)}`
          : `Kl. ${clock(e.start)}`,
        tag: `event-${e.id}`,
        ttl: EVENT_REMIND_BEFORE * 60,
      });
    }
  }
  return out;
}

export function toCalEvent(id: string, f: Record<string, unknown>): CalEvent | null {
  if (typeof f.title !== 'string' || typeof f.day !== 'string') return null;
  return {
    id,
    title: f.title,
    day: f.day,
    start: typeof f.start === 'number' ? f.start : undefined,
    minutes: typeof f.minutes === 'number' ? f.minutes : undefined,
  };
}
