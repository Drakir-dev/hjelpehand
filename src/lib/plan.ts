// «Dagens plan» (valgt 8. des): faste og enkeltstående avtaler (møte, poliklinikk, fleks) med
// påminnelse før start og forslag om status. Ren logikk uten database, testes i tests/plan.test.ts.
// Ingen fritekst: bare type, sted og tid, så pasientinformasjon ikke kan havne her.
import { clinicName } from '../config/clinics';

import type { Status } from './workDay';

export type PlanType = 'mote' | 'poliklinikk' | 'fleks' | 'annet';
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
};

export const PLAN_TYPES: { id: PlanType; navn: string; emoji: string }[] = [
  { id: 'mote', navn: 'Møte', emoji: '👥' },
  { id: 'poliklinikk', navn: 'Poliklinikk', emoji: '🩺' },
  { id: 'fleks', navn: 'Fleks', emoji: '🏠' },
  { id: 'annet', navn: 'Annet', emoji: '📌' },
];

/** Hele timer man kan velge som start. */
export const PLAN_HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
export const PLAN_QUARTERS = [0, 15, 30, 45];
export const PLAN_DURATIONS = [30, 60, 90, 120, 180, 240];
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

/** Navnet som vises: poliklinikkens navn («ORTTEK») eller typen («Møte»). */
export const itemName = (i: Pick<PlanItem, 'type' | 'clinic'>) =>
  clinicName(i.clinic) ?? typeName(i.type);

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
    (i) => i.start <= nowMin && nowMin < i.start + i.minutes,
  );
  return on[on.length - 1] ?? null;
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
 * - «snart»: fra 10 min før til start (påminnelse, én gang)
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
    if (nowMin >= item.start - REMIND_BEFORE && nowMin < item.start && !handled.has(k('snart'))) {
      out.push({ kind: 'snart', item, key: k('snart') });
    }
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
    clinic: typeof d.clinic === 'string' ? d.clinic : undefined,
  };
}
