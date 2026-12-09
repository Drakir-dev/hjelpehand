// Påminnelser fra «Dagens plan» på låst skjerm (del 2, valgt 8. des). Ren logikk uten nett,
// testes i tests/plan-reminders.test.ts. Tjenesten kjøres hvert 5. minutt (cron i wrangler.toml).
// Alle starttider er hele kvarter, så «10 min før» og «nå» faller alltid på et 5-minutters slag.
import {
  REMIND_CHOICES,
  clock,
  itemName,
  leadText,
  occursOn,
  remindBefore,
  statusFor,
  type PlanItem,
} from '../../src/lib/plan';
import { osloMinutes, workDayFor } from '../../src/lib/workDay';

/** Påminnelser sendes bare mellom disse klokkeslettene (norsk tid), ellers leses ingenting. */
export const REMIND_FROM = 6 * 60;
export const REMIND_TO = 20 * 60;
export const SLOT_MINUTES = 5;

export type Slot = { workDay: string; minute: number };

/**
 * 5-minutters slaget nå, rundet til nærmeste (cron kan komme noen sekunder for sent).
 * null utenfor 06:00–20:00, så tjenesten ikke leser databasen om natten.
 */
export function reminderSlot(now: Date): Slot | null {
  const minute = Math.round(osloMinutes(now) / SLOT_MINUTES) * SLOT_MINUTES;
  if (minute < REMIND_FROM || minute > REMIND_TO) return null;
  return { workDay: workDayFor(now), minute };
}

/** Starttidene som kan gi påminnelse i dette slaget: «nå» og hvert valg av «X min før». */
export const slotStarts = (slot: Slot) => REMIND_CHOICES.map((m) => slot.minute + m);

export type PlanReminder = { uid: string; title: string; body: string; tag: string; ttl: number };

const statusWord = (i: PlanItem) => (statusFor(i.type) === 'ikke_pa_jobb' ? 'Borte' : 'Opptatt');

/** Hvem som skal ha påminnelse nå, og hva den sier. Samme tekst som banneret i appen. */
export function planReminders(
  items: PlanItem[],
  slot: Slot,
  placeName: (id: string) => string,
): PlanReminder[] {
  const out: PlanReminder[] = [];
  for (const i of items) {
    if (!occursOn(i, slot.workDay)) continue;
    const husk = i.type === 'husk';
    const icon = husk ? '📝' : '📋';
    const what = husk
      ? `Huskelapp kl. ${clock(i.start)}`
      : `${clock(i.start)}–${clock(i.start + i.minutes)}${i.place ? ` · ${placeName(i.place)}` : ''}`;
    const tag = `plan-${i.id}`;
    const lead = remindBefore(i);
    if (lead > 0 && i.start === slot.minute + lead) {
      out.push({
        uid: i.uid,
        title: `${icon} ${itemName(i)} ${leadText(lead)}`,
        body: what,
        tag,
        ttl: lead * 60,
      });
    } else if (i.start === slot.minute) {
      out.push({
        uid: i.uid,
        title: `${icon} ${itemName(i)} nå`,
        body: husk ? what : `${what}. Trykk for å sette deg ${statusWord(i)}.`,
        tag,
        ttl: 15 * 60,
      });
    }
  }
  return out;
}
