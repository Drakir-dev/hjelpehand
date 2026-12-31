// Påminnelse om teamets faste møter (Rikard 11. des) på låst skjerm. Ren logikk uten nett,
// testes i tests/meeting-reminders.test.ts. Kjøres i samme 5-minutters cron som Min plan.
// Møtene blir til vanlige avtaler for hver person på jobb i dag, så teksten blir den samme som
// for egne avtaler («📋 Fagmøte om 10 min»). Egne versjoner av møtet («Endre for meg») får
// påminnelse som vanlige avtaler og tas ikke med her.
import { withMeetings, type Meeting, type MeetingSkip } from '../../src/lib/meetings';
import { addDays, weekdayOf, type PlanItem } from '../../src/lib/plan';
import { onDuty } from './eventReminders';
import type { PushMember } from './logic';

/** Møteavtalene som kan gi påminnelse i dag: bare de som er på jobb og ikke har valgt det bort. */
export function meetingReminderItems(
  meetings: Meeting[],
  members: PushMember[],
  skips: MeetingSkip[],
  ownVersions: PlanItem[],
  workDay: string,
): PlanItem[] {
  const today = meetings.filter((m) => m.weekday === weekdayOf(workDay));
  if (!today.length) return [];
  const uids = members.filter((m) => onDuty(m, workDay)).map((m) => m.uid);
  return withMeetings(ownVersions, today, uids, skips).filter((i) => i.meeting);
}

/**
 * Trengs avlysningene (`meetingCancels`, Rikard 31. des)? Bare når noe som starter, er et teammøte
 * eller kan være en egen versjon av et. Ellers sparer vi lesingen.
 */
export const needsCancels = (items: PlanItem[]) => items.some((i) => i.meeting || i.clinic);

/** Hele uka: en egen versjon kan stå på en annen ukedag enn møtet som er avlyst. */
export function cancelQueryDays(workDay: string): string[] {
  const monday = addDays(workDay, 1 - weekdayOf(workDay));
  return [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(monday, n));
}
