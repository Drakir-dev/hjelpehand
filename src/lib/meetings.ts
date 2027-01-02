// Faste teammøter (Rikard 11. des: «Kan jeg som admin legge til faste møter på alle i teamet?
// Men at de fortsatt kan endre og legge til selv?»). Ren logikk uten database, testes i
// tests/meetings.test.ts. Firestore-kallene ligger i meetingStore.ts.
//
// - Møtene ligger per team i `teams/{team}/meetings/{id}` (navn, ukedag, tid, sted). Bare admin
//   legger til, endrer og fjerner. Per team, så hver sektor får sine egne møter senere.
// - Alle i teamet får dem i planen sin av seg selv (Plan › Meg og Begge), med påminnelse og
//   «Fagmøte til 15:00» ved navnet. Appen lager avtalene her; de lagres ikke per person.
// - «Jeg deltar ikke»: `teams/{team}/meetingSkips/{uid}_{møte}`. Da forsvinner møtet bare hos meg.
// - «Endre for meg»: en vanlig egen avtale med `clinic` = møtets id. Hver uke: erstatter
//   teammøtet helt. Én gang: erstatter det bare den dagen.
// - «Avlys denne gangen» (Rikard 31. des): `teams/{team}/meetingCancels/{møte}_{dag}`. Alle i
//   teamet kan avlyse og angre. Gjelder alle, også egne versjoner, men bare den ene uka.
import type { MeetingSeed } from '../config/meetings';
import { dayLabel } from './chat';
import { privacyProblem } from './privacy';
import { REMIND_BEFORE, WEEKDAY_NAMES, addDays, clock, weekdayOf, type PlanItem } from './plan';

export type Meeting = MeetingSeed;

/** «Jeg deltar ikke» på et møte. */
export type MeetingSkip = { uid: string; meeting: string };

/** Et teammøte som er avlyst én dag, og hvem som avlyste det. */
export type MeetingCancel = {
  id: string;
  meeting: string;
  day: string;
  uid: string;
  name: string;
  /** Avlyst uten melding i chatten. Da sier heller ikke «Møtet går likevel» fra der. */
  quiet?: boolean;
};

/** Dokument-id for en avlysning. */
export const cancelId = (meeting: string, day: string) => `${meeting}_${day}`;

export const MIN_MEETING_NAME = 2;
export const MAX_MEETING_NAME = 40;
/** Ukedagene admin kan velge (mandag–fredag). */
export const MEETING_WEEKDAYS = [1, 2, 3, 4, 5];

/** Id-en til avtalen appen lager av et teammøte (lagres aldri). */
export const meetingItemId = (id: string) => `m_${id}`;

/** Dokument-id for «Jeg deltar ikke». */
export const skipId = (uid: string, meeting: string) => `${uid}_${meeting}`;

/** Ny id for et møte: små bokstaver og tall, samme form som `clinic` i reglene. */
export function newMeetingId(random: () => number = Math.random): string {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = 'm';
  for (let n = 0; n < 9; n++) s += abc[Math.floor(random() * abc.length)];
  return s;
}

/** Feilmelding for navnet, eller null når det er greit. */
export function meetingNameProblem(name: string): string | null {
  const t = name.trim();
  if (t.length < MIN_MEETING_NAME) return `Skriv minst ${MIN_MEETING_NAME} tegn.`;
  if (t.length > MAX_MEETING_NAME) return `Høyst ${MAX_MEETING_NAME} tegn.`;
  return privacyProblem(t);
}

/** «mandag 14:00–15:00». */
export const meetingWhen = (m: Pick<Meeting, 'weekday' | 'start' | 'minutes'>) =>
  `${WEEKDAY_NAMES[m.weekday - 1] ?? ''} ${clock(m.start)}–${clock(m.start + m.minutes)}`;

/** Møtene sortert etter ukedag og klokkeslett. */
export const sortMeetings = (list: Meeting[]) =>
  [...list].sort(
    (a, b) => a.weekday - b.weekday || a.start - b.start || a.name.localeCompare(b.name, 'nb'),
  );

/** Er avtalen min egen versjon av et teammøte («Endre for meg»)? */
export const replacesMeeting = (i: Pick<PlanItem, 'clinic'>, meetings: Meeting[]) =>
  !!i.clinic && meetings.some((m) => m.id === i.clinic);

/**
 * Hele teamets plan med de faste møtene lagt inn for hver person: alle i `uids` som ikke har
 * sagt «Jeg deltar ikke», og som ikke har sin egen versjon av møtet hver uke. En egen versjon
 * én gang tar bort teammøtet bare den dagen (`except`).
 */
export function withMeetings(
  plan: PlanItem[],
  meetings: Meeting[],
  uids: string[],
  skips: MeetingSkip[],
): PlanItem[] {
  if (meetings.length === 0) return plan;
  const skipped = new Set(skips.map((s) => skipId(s.uid, s.meeting)));
  const out = [...plan];
  for (const uid of new Set(uids)) {
    for (const m of meetings) {
      if (skipped.has(skipId(uid, m.id))) continue;
      const own = plan.filter((i) => i.uid === uid && i.clinic === m.id);
      if (own.some((i) => i.repeat !== 'once')) continue;
      const except = own.map((i) => i.date).filter((d): d is string => !!d);
      out.push({
        id: meetingItemId(m.id),
        uid,
        type: 'mote',
        place: m.place,
        start: m.start,
        minutes: m.minutes,
        repeat: 'weekly',
        weekday: m.weekday,
        title: m.name,
        meeting: m.id,
        ...(except.length ? { except } : {}),
      });
    }
  }
  return out;
}

/**
 * Dagen en avlysning gjelder for avtalen. Har jeg flyttet møtet til en annen ukedag («Endre for
 * meg»), er det min dag i samme uke som er avlyst.
 */
const cancelledDay = (i: PlanItem, day: string) =>
  i.repeat === 'weekly' && i.weekday ? addDays(day, i.weekday - weekdayOf(day)) : day;

const cancelsOf = (i: PlanItem, cancels: MeetingCancel[]) => {
  const id = i.meeting ?? i.clinic;
  return id ? cancels.filter((c) => c.meeting === id) : [];
};

/** Planen med avlyste teammøter merket (`cancelled`), også i egne versjoner av møtet. */
export function withCancels(plan: PlanItem[], cancels: MeetingCancel[]): PlanItem[] {
  if (cancels.length === 0) return plan;
  return plan.map((i) => {
    const days = cancelsOf(i, cancels).map((c) => cancelledDay(i, c.day));
    return days.length ? { ...i, cancelled: [...(i.cancelled ?? []), ...days] } : i;
  });
}

/** Avlysningen for teamet som gjelder avtalen denne dagen (så den kan vises og angres). */
export const cancelFor = (i: PlanItem, day: string, cancels: MeetingCancel[]) =>
  cancelsOf(i, cancels).find((c) => cancelledDay(i, c.day) === day);

/** Avlysninger fra tidligere uker, som kan slettes. */
export const expiredCancels = (cancels: MeetingCancel[], today: string) =>
  cancels.filter((c) => c.day < addDays(today, 1 - weekdayOf(today)));

const meetingDay = (m: Pick<Meeting, 'name' | 'start'>, day: string) =>
  `${m.name} · ${dayLabel(day)} kl. ${clock(m.start)}`;

/** Beskjedene i teamchatten når et møte avlyses, og når det går likevel. */
export const cancelAnnouncement = (m: Pick<Meeting, 'name' | 'start'>, day: string) =>
  `🚫 Avlyst: ${meetingDay(m, day)}`;
export const uncancelAnnouncement = (m: Pick<Meeting, 'name' | 'start'>, day: string) =>
  `✅ Går likevel: ${meetingDay(m, day)}`;

/**
 * Mine gamle kopier av et teammøte (lagt inn selv fra «Faste møter og poliklinikker» før
 * 11. des) som er helt like møtet. De kan slettes: møtet kommer nå av seg selv, og da får jeg
 * også med meg når admin endrer det. Kopier jeg har endret, beholdes som min egen versjon.
 */
export function sameAsMeetingCopies(mine: PlanItem[], meetings: Meeting[]): PlanItem[] {
  return mine.filter((i) => {
    const m = meetings.find((x) => x.id === i.clinic);
    return (
      !!m &&
      !i.meeting &&
      i.repeat === 'weekly' &&
      i.weekday === m.weekday &&
      i.start === m.start &&
      i.minutes === m.minutes &&
      (i.place ?? '') === (m.place ?? '') &&
      (!i.title || i.title === m.name) &&
      (i.remind ?? REMIND_BEFORE) === REMIND_BEFORE
    );
  });
}

/** Leser et møte trygt (app og varseltjeneste). */
export function toMeeting(id: string, d: Record<string, unknown>): Meeting | null {
  if (typeof d.name !== 'string' || !d.name.trim()) return null;
  if (typeof d.weekday !== 'number' || d.weekday < 1 || d.weekday > 7) return null;
  if (typeof d.start !== 'number' || typeof d.minutes !== 'number') return null;
  return {
    id,
    name: d.name,
    weekday: d.weekday,
    start: d.start,
    minutes: d.minutes,
    place: typeof d.place === 'string' && d.place ? d.place : undefined,
  };
}

export function toSkip(d: Record<string, unknown>): MeetingSkip | null {
  if (typeof d.uid !== 'string' || typeof d.meeting !== 'string') return null;
  return { uid: d.uid, meeting: d.meeting };
}

/** Leser en avlysning trygt (app og varseltjeneste). */
export function toCancel(id: string, d: Record<string, unknown>): MeetingCancel | null {
  if (typeof d.meeting !== 'string' || typeof d.day !== 'string') return null;
  if (typeof d.uid !== 'string' || typeof d.name !== 'string') return null;
  return {
    id,
    meeting: d.meeting,
    day: d.day,
    uid: d.uid,
    name: d.name,
    ...(d.quiet === true ? { quiet: true } : {}),
  };
}
