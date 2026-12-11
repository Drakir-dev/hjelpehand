// Startforslag til teamets faste møter (Rikard 11. des). Møtene ligger nå i databasen per team
// (`teams/{team}/meetings`, styres av admin under Meny › Faste møter). Denne lista brukes bare
// når et team ikke har noen faste møter ennå: admin kan legge dem inn med ett trykk.
// Id-ene er de samme som i den gamle lista i clinics.ts, så avtaler kollegene allerede har lagt
// inn selv («Fagmøte» fra «Faste møter og poliklinikker»), kjennes igjen.
export type MeetingSeed = {
  id: string;
  name: string;
  /** 1 = mandag … 5 = fredag. */
  weekday: number;
  /** Minutter etter midnatt. */
  start: number;
  minutes: number;
  place?: string;
};

export const DEFAULT_MEETINGS: MeetingSeed[] = [
  { id: 'fagmote', name: 'Fagmøte', weekday: 1, start: 14 * 60, minutes: 60, place: 'moterom' },
  {
    id: 'sektormote',
    name: 'Sektormøte',
    weekday: 2,
    start: 12 * 60 + 30,
    minutes: 45,
    place: 'moterom',
  },
  {
    id: 'seksjonsmote',
    name: 'Seksjonsmøte',
    weekday: 3,
    start: 12 * 60 + 30,
    minutes: 45,
    place: 'moterom',
  },
];
