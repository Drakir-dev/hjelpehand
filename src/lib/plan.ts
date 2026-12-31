// «Dagens plan» (valgt 8. des): faste og enkeltstående avtaler (møte, poliklinikk, fleks) med
// påminnelse før start og forslag om status. Ren logikk uten database, testes i tests/plan.test.ts.
// Eneste fritekst er en kort, frivillig tittel («Hva er det?», maks 40 tegn, Rikard 9. des) med
// «Ikke skriv pasientinformasjon» og fødselsnummer-stopp i appen og reglene.
import { clinicName } from '../config/clinics';

import { DAY_SHIFT_HOUR, osloMinutes, type Status } from './workDay';

export type PlanType = 'mote' | 'poliklinikk' | 'fleks' | 'annet' | 'husk';
export type Repeat = 'once' | 'weekly' | 'weekdays';

export type PlanItem = {
  id: string;
  uid: string;
  type: PlanType;
  /** Sted (id som i members.place). Mangler for fleks. */
  place?: string;
  /** Start i minutter etter midnatt, norsk tid. */
  start: number;
  /** Varighet i minutter. */
  minutes: number;
  repeat: Repeat;
  /** «Bare i dag»: arbeidsdagen (YYYY-MM-DD). */
  date?: string;
  /** «Hver tirsdag»: 1 = mandag … 7 = søndag. */
  weekday?: number;
  /** Poliklinikk fra arbeidsplanen (src/config/clinics.ts), f.eks. «orttek». */
  clinic?: string;
  /** Frivillig kort tekst, «Hva er det?» (1–40 tegn), f.eks. «Kurs». */
  title?: string;
  /** Påminnelse så mange minutter før start (REMIND_CHOICES). Mangler = 10 min. */
  remind?: number;
  /**
   * Fast teammøte (Rikard 11. des): satt på møter appen legger inn fra teamets liste
   * (`meetings.ts`). Lagres aldri; id-en er `m_<møte-id>`.
   */
  meeting?: string;
  /** Dager (YYYY-MM-DD) avtalen ikke gjelder, f.eks. når man har endret teammøtet bare den dagen. */
  except?: string[];
  /**
   * Dager (YYYY-MM-DD) avtalen er avlyst (Rikard 31. des). Som `except`: ingen påminnelse og ikke
   * ved navnet, men planen viser den overstreket. Lagres på egne faste avtaler; på teammøter
   * fylles den ut fra `meetingCancels` (`withCancels` i meetings.ts).
   */
  cancelled?: string[];
};

/** Lengste tittel på en avtale. */
export const MAX_PLAN_TITLE = 40;

export const PLAN_TYPES: { id: PlanType; navn: string; emoji: string }[] = [
  { id: 'mote', navn: 'Møte', emoji: '👥' },
  { id: 'poliklinikk', navn: 'Poliklinikk', emoji: '🩺' },
  { id: 'fleks', navn: 'Fleks', emoji: '🏠' },
  { id: 'annet', navn: 'Annet', emoji: '📌' },
  // Huskelapp (Rikard 9. des): bare tekst + tid og påminnelse. Ikke noe sted, endrer ikke
  // status og vises ikke for kollegene.
  { id: 'husk', navn: 'Huskelapp', emoji: '📝' },
];

/** Typer uten sted. */
export const hasPlace = (t: PlanType) => t !== 'fleks' && t !== 'husk';

/** Hvor lenge før man kan få påminnelse (minutter). 0 = når det starter. */
export const REMIND_CHOICES = [0, 5, 10, 15, 30, 60];

/** Valgt påminnelse for avtalen (standard 10 min før). */
export const remindBefore = (i: Pick<PlanItem, 'remind'>) => i.remind ?? REMIND_BEFORE;

/** «om 10 min», «om 1 t». */
export const leadText = (min: number) => (min >= 60 ? `om ${durationText(min)}` : `om ${min} min`);

/** Varighet for en huskelapp (den har ingen egentlig lengde, men reglene krever minst 15). */
export const HUSK_MINUTES = 15;

/** Hele timer man kan velge som start. */
export const PLAN_HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
export const PLAN_QUARTERS = [0, 15, 30, 45];
export const PLAN_DURATIONS = [30, 60, 90, 120, 180, 240];
/** Alle starttider i nedtrekket: hvert kvarter 07:00–17:45 (minutter etter midnatt). */
export const PLAN_STARTS = PLAN_HOURS.flatMap((h) => PLAN_QUARTERS.map((q) => h * 60 + q));

/** Foreslått start: neste hele time, innenfor 07:00–17:00. */
export function defaultStart(nowMinutes: number): number {
  const next = Math.floor(nowMinutes / 60) * 60 + 60;
  return Math.min(17 * 60, Math.max(7 * 60, next));
}
/** Påminnelse så mange minutter før start. */
export const REMIND_BEFORE = 10;
/** Hvor lenge «Ferdig – sett meg Ledig?» står etter slutt. */
export const END_PROMPT_MINUTES = 30;

export const WEEKDAY_NAMES = [
  'mandag',
  'tirsdag',
  'onsdag',
  'torsdag',
  'fredag',
  'lørdag',
  'søndag',
];

export const typeName = (t: PlanType) => PLAN_TYPES.find((x) => x.id === t)?.navn ?? 'Avtale';

/** Navnet som vises: egen tittel («Kurs»), poliklinikkens navn («ORTTEK») eller typen («Møte»). */
export const itemName = (i: Pick<PlanItem, 'type' | 'clinic' | 'title'>) =>
  i.title || clinicName(i.clinic) || typeName(i.type);

const pad = (n: number) => String(n).padStart(2, '0');

/** 570 → «09:30». */
export function clock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** 90 → «1,5 t», 30 → «30 min». */
export function durationText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = minutes / 60;
  return `${String(h).replace('.', ',')} t`;
}

/** Ukedag for en arbeidsdag: 1 = mandag … 7 = søndag. */
export function weekdayOf(workDay: string): number {
  const [y, m, d] = workDay.split('-').map(Number);
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = søndag
  return js === 0 ? 7 : js;
}

/**
 * Dagene etter i dag delt i uker (Rikard 10. des: «Resten av uka» skal stoppe på søndag).
 * `rest` = i morgen til og med søndag (tom på søndag), `next` = mandag–søndag neste uke.
 */
export function weekDays(today: string): { rest: string[]; next: string[] } {
  const left = 7 - weekdayOf(today);
  return {
    rest: Array.from({ length: left }, (_, n) => addDays(today, n + 1)),
    next: Array.from({ length: 7 }, (_, n) => addDays(today, left + 1 + n)),
  };
}

/** Arbeidsdag + n dager: ('2026-12-08', 1) → '2026-12-09'. */
export function addDays(workDay: string, n: number): string {
  const [y, m, d] = workDay.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  const p = (x: number) => String(x).padStart(2, '0');
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`;
}

const SHORT_WEEKDAYS = ['man', 'tir', 'ons', 'tor', 'fre', 'lør', 'søn'];

/** «I dag», «I morgen», «tir 15.12». */
export function dateText(workDay: string, today: string): string {
  if (workDay === today) return 'I dag';
  if (workDay === addDays(today, 1)) return 'I morgen';
  const [, m, d] = workDay.split('-');
  return `${SHORT_WEEKDAYS[weekdayOf(workDay) - 1]} ${d}.${m}`;
}

export function occursOn(item: PlanItem, workDay: string): boolean {
  return !item.cancelled?.includes(workDay) && scheduledOn(item, workDay);
}

/** Skulle avtalen vært denne dagen, men er avlyst? Vises overstreket i planen. */
export function isCancelledOn(item: PlanItem, workDay: string): boolean {
  return !!item.cancelled?.includes(workDay) && scheduledOn(item, workDay);
}

/** Avlyste dager etter at `day` er avlyst (`on`) eller angret. Dager som er passert, glemmes. */
export function toggleCancelled(
  list: string[] | undefined,
  day: string,
  on: boolean,
  today: string,
): string[] {
  const rest = (list ?? []).filter((d) => d >= today && d !== day);
  return on ? [...rest, day].sort() : rest;
}

/** Hører avtalen til denne dagen, avlyst eller ikke? */
function scheduledOn(item: PlanItem, workDay: string): boolean {
  if (item.except?.includes(workDay)) return false;
  if (item.repeat === 'once') return item.date === workDay;
  const wd = weekdayOf(workDay);
  if (item.repeat === 'weekly') return item.weekday === wd;
  return wd <= 5;
}

/** «Bare i dag», «Hver tirsdag», «Hver hverdag». */
export function repeatText(item: Pick<PlanItem, 'repeat' | 'weekday'>): string {
  if (item.repeat === 'once') return 'Bare i dag';
  if (item.repeat === 'weekdays') return 'Hver hverdag';
  return `Hver ${WEEKDAY_NAMES[(item.weekday ?? 1) - 1]}`;
}

/** Dagens avtaler, tidligst først. */
export function itemsForDay(items: PlanItem[], workDay: string): PlanItem[] {
  return items.filter((i) => occursOn(i, workDay)).sort((a, b) => a.start - b.start);
}

/** Avtalen som pågår nå (den som startet sist hvis flere overlapper). */
export function activeItem(items: PlanItem[], workDay: string, nowMin: number): PlanItem | null {
  const on = itemsForDay(items, workDay).filter(
    (i) => i.type !== 'husk' && i.start <= nowMin && nowMin < i.start + i.minutes,
  );
  return on[on.length - 1] ?? null;
}

/**
 * Resten av dagen i kortet når man trykker på en kollega (Rikard 10. des): det som pågår og det
 * som kommer, uten huskelapper. «09:00–10:00 Fagmøte», «nå» foran det som pågår.
 */
export function restOfDayLines(items: PlanItem[], workDay: string, nowMin: number): string[] {
  return itemsForDay(items, workDay)
    .filter((i) => i.type !== 'husk' && i.start + i.minutes > nowMin)
    .map(
      (i) =>
        `${i.start <= nowMin ? 'Nå: ' : ''}${clock(i.start)}–${clock(i.start + i.minutes)} ${itemName(i)}`,
    );
}

/** Det kollegene ser ved navnet: «Møte til 10:00». */
export function busyText(item: PlanItem): string {
  return `${itemName(item)} til ${clock(item.start + item.minutes)}`;
}

/** Statusen appen foreslår når avtalen starter. Fleks = Borte. */
export function statusFor(type: PlanType): Status {
  return type === 'fleks' ? 'ikke_pa_jobb' : 'opptatt';
}

export type PlanEvent =
  | { kind: 'snart'; item: PlanItem; key: string }
  | { kind: 'start'; item: PlanItem; key: string }
  | { kind: 'slutt'; item: PlanItem; key: string };

/** Nøkkel som er unik per avtale, dag og hendelse (så påminnelser ikke gjentas). */
export const eventKey = (day: string, id: string, kind: PlanEvent['kind']) =>
  `${day}:${id}:${kind}`;

/**
 * Hva som skal skje nå for mine avtaler i dag:
 * - «snart»: fra valgt tid før (standard 10 min) til start (påminnelse, én gang)
 * - «start»: mens avtalen pågår (forslag om status til jeg svarer)
 * - «slutt»: inntil 30 min etter slutt, men bare hvis jeg sa ja ved start
 * `handled` er nøklene jeg allerede er varslet om eller har svart på.
 */
export function planEvents(
  mine: PlanItem[],
  workDay: string,
  nowMin: number,
  handled: ReadonlySet<string>,
  acceptedStart: ReadonlySet<string>,
): PlanEvent[] {
  const out: PlanEvent[] = [];
  for (const item of itemsForDay(mine, workDay)) {
    const end = item.start + item.minutes;
    const k = (kind: PlanEvent['kind']) => eventKey(workDay, item.id, kind);
    const lead = remindBefore(item);
    if (
      lead > 0 &&
      nowMin >= item.start - lead &&
      nowMin < item.start &&
      !handled.has(k('snart'))
    ) {
      out.push({ kind: 'snart', item, key: k('snart') });
    }
    // Huskelapp: bare et varsel ved start (i 15 min), ingen spørsmål om status.
    if (nowMin >= item.start && nowMin < end && !handled.has(k('start'))) {
      out.push({ kind: 'start', item, key: k('start') });
    }
    if (
      nowMin >= end &&
      nowMin < end + END_PROMPT_MINUTES &&
      acceptedStart.has(k('start')) &&
      !handled.has(k('slutt'))
    ) {
      out.push({ kind: 'slutt', item, key: k('slutt') });
    }
  }
  return out;
}

/** Gamle «Bare i dag»-avtaler som kan slettes. */
export function expiredItems(items: PlanItem[], workDay: string): PlanItem[] {
  return items.filter((i) => i.repeat === 'once' && (i.date ?? '') < workDay);
}

/** Leser et dokument trygt (app og varseltjeneste). */
export function toPlanItem(id: string, d: Record<string, unknown>): PlanItem | null {
  const type = d.type as PlanType;
  if (!PLAN_TYPES.some((t) => t.id === type)) return null;
  if (typeof d.uid !== 'string' || typeof d.start !== 'number' || typeof d.minutes !== 'number') {
    return null;
  }
  const repeat = d.repeat as Repeat;
  if (!['once', 'weekly', 'weekdays'].includes(repeat)) return null;
  const cancelled = Array.isArray(d.cancelled)
    ? d.cancelled.filter((x): x is string => typeof x === 'string')
    : [];
  return {
    id,
    uid: d.uid,
    type,
    place: typeof d.place === 'string' ? d.place : undefined,
    start: d.start,
    minutes: d.minutes,
    repeat,
    date: typeof d.date === 'string' ? d.date : undefined,
    weekday: typeof d.weekday === 'number' ? d.weekday : undefined,
    remind: typeof d.remind === 'number' ? d.remind : undefined,
    clinic: typeof d.clinic === 'string' ? d.clinic : undefined,
    title: typeof d.title === 'string' && d.title.trim() ? d.title : undefined,
    ...(cancelled.length ? { cancelled } : {}),
  };
}

/** Ferdige avtaler skjules fra «I dag» så mange minutter etter sluttid (Rikard 10. des). */
export const DONE_HIDE_AFTER = 30;

/**
 * Er avtalen ferdig for mer enn `DONE_HIDE_AFTER` min siden? Bare visning: gjentakende avtaler
 * kommer igjen neste gang. Klokka før DAY_SHIFT_HOUR hører til arbeidsdagen før (teller som 24:xx).
 */
export function isDoneFor(item: { start: number; minutes: number }, now: Date): boolean {
  const m = osloMinutes(now);
  const nowMin = m < DAY_SHIFT_HOUR * 60 ? m + 24 * 60 : m;
  return item.start + item.minutes + DONE_HIDE_AFTER <= nowMin;
}
