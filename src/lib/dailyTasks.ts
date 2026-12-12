// Faste dagsoppgaver (Rikard 12. des): f.eks. «Sjekke DIPS til lunsj», «Vaske kjøkken»,
// «Rydde gymsal». Alle i teamet kan lage, endre og fjerne dem. Hver dag kan én trykke
// «Jeg tar den» og så «Ferdig». Neste dag starter alle på nytt (eget dagsdokument).
//
// - Oppgaver: `teams/{team}/tasks/{id}` = { title, time?, days?, createdByUid, createdAt }
// - Dagens fordeling: `teams/{team}/taskDay/{YYYY-MM-DD}` = { take: { [oppgave-id]: { uid, name, done } } }
import { privacyProblem } from './privacy';
import { weekdayOf } from './plan';

export const MAX_TASK_TITLE = 40;
export const MAX_TASKS = 20;
/** Tidspunkt man kan velge for «til kl.» (ingen = i løpet av dagen). */
export const TASK_TIMES = ['09:00', '10:00', '11:30', '13:00', '14:30'];
export const WORK_WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKDAY_SHORT = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];

/** Forslag når lista er tom (Rikards eksempler 12. des). */
export const SUGGESTED_TASKS: TaskInput[] = [
  { title: 'Sjekke DIPS', time: '11:30' },
  { title: 'Vaske kjøkken' },
  { title: 'Rydde gymsal' },
];

export type DailyTask = {
  id: string;
  title: string;
  /** «Til kl.», f.eks. '11:30'. Uten = i løpet av dagen. */
  time?: string;
  /** Ukedager 1–7 (man = 1). Uten = alle hverdager. */
  days?: number[];
};
export type TaskInput = Omit<DailyTask, 'id'>;

export type TaskTake = { uid: string; name: string; done: boolean };

const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function toTask(id: string, d: Record<string, unknown>): DailyTask | null {
  if (typeof d.title !== 'string' || !d.title.trim()) return null;
  const t: DailyTask = { id, title: d.title };
  if (typeof d.time === 'string' && TIME_RE.test(d.time)) t.time = d.time;
  if (Array.isArray(d.days)) {
    const days = d.days.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 7);
    if (days.length) t.days = [...new Set(days)].sort();
  }
  return t;
}

export function toTakes(v: unknown): Record<string, TaskTake> {
  const out: Record<string, TaskTake> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    const r = x as Record<string, unknown> | null;
    if (r && typeof r.uid === 'string' && typeof r.name === 'string') {
      out[k] = { uid: r.uid, name: r.name, done: r.done === true };
    }
  }
  return out;
}

/** Feilmelding for en oppgavetittel, eller null. */
export function taskProblem(title: string): string | null {
  const t = title.trim();
  if (t.length < 2) return 'Skriv hva oppgaven er.';
  if (t.length > MAX_TASK_TITLE) return `Høyst ${MAX_TASK_TITLE} tegn.`;
  return privacyProblem(t);
}

/** Gjelder oppgaven denne dagen? Uten valgte dager: hverdager. */
export function taskOn(task: DailyTask, workDay: string): boolean {
  return (task.days ?? WORK_WEEKDAYS).includes(weekdayOf(workDay));
}

/** Dagens oppgaver: de med klokkeslett først (tidligst først), så resten etter navn. */
export function tasksForDay(tasks: DailyTask[], workDay: string): DailyTask[] {
  return tasks
    .filter((t) => taskOn(t, workDay))
    .sort((a, b) => {
      if (a.time && b.time && a.time !== b.time) return a.time < b.time ? -1 : 1;
      if (!!a.time !== !!b.time) return a.time ? -1 : 1;
      return a.title.localeCompare(b.title, 'nb');
    });
}

/** Alle oppgaver i lista, sortert som over (for redigering). */
export const sortTasks = (tasks: DailyTask[]) =>
  [...tasks].sort((a, b) => a.title.localeCompare(b.title, 'nb'));

/** «Hverdager», «Man, ons» eller «Hver dag». */
export function daysText(days: number[] | undefined): string {
  const d = days ?? WORK_WEEKDAYS;
  if (d.length === 7) return 'Hver dag';
  if (d.length === 5 && WORK_WEEKDAYS.every((x) => d.includes(x))) return 'Hverdager';
  return d.map((x) => WEEKDAY_SHORT[x - 1]).join(', ');
}

/** Kort oppsummering: «1 av 3 gjort». */
export function doneSummary(today: DailyTask[], takes: Record<string, TaskTake>) {
  const done = today.filter((t) => takes[t.id]?.done).length;
  const open = today.filter((t) => !takes[t.id]).length;
  return { done, open, total: today.length };
}

/** Er oppgaven forsinket (klokkeslettet er passert og ingen er ferdig)? */
export function isLate(task: DailyTask, take: TaskTake | undefined, nowMin: number): boolean {
  if (!task.time || take?.done) return false;
  const [h, m] = task.time.split(':').map(Number);
  return nowMin > h * 60 + m;
}

export function newTaskId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 12; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
