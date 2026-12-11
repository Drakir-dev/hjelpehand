// Poliklinikker og noen møter fra arbeidsplanen (Rikard, 8. des). Lett å endre: rett tid eller
// dager her. Bare navn på poliklinikken, tid og ukedager, aldri hvem som jobber der.
// days: 1 = mandag … 5 = fredag. place: sted fra src/config/places.ts.
import type { PlanType } from '../lib/plan';

import { DEFAULT_MEETINGS } from './meetings';

export type Clinic = {
  id: string;
  navn: string;
  type: PlanType;
  /** «08:30» */
  start: string;
  end: string;
  days: number[];
  place: string;
};

export const CLINICS: Clinic[] = [
  // Faste møter for hele teamet ligger nå i databasen per team (src/config/meetings.ts).
  {
    id: 'ortfys',
    navn: 'ORTFYS',
    type: 'poliklinikk',
    start: '08:30',
    end: '14:00',
    days: [1],
    place: 's401',
  },
  {
    id: 'orttek',
    navn: 'ORTTEK',
    type: 'poliklinikk',
    start: '08:30',
    end: '15:00',
    days: [2],
    place: 's401',
  },
  {
    id: 'fysskulder',
    navn: 'FYSSKULDER',
    type: 'poliklinikk',
    start: '08:30',
    end: '15:00',
    days: [3],
    place: 's401',
  },
  {
    id: 'fyskne',
    navn: 'FYSKNE',
    type: 'poliklinikk',
    start: '08:30',
    end: '14:30',
    days: [4],
    place: 's401',
  },
  {
    id: 'ortktr',
    navn: 'ORTKTR',
    type: 'poliklinikk',
    start: '08:30',
    end: '12:00',
    days: [5],
    place: 's401',
  },
  {
    id: 'ortboy',
    navn: 'ORTBØY/FYSHÅND',
    type: 'poliklinikk',
    start: '08:30',
    end: '15:00',
    days: [1, 4, 5],
    place: 's401',
  },
  {
    id: 'amppol',
    navn: 'AMPPOL',
    type: 'poliklinikk',
    start: '12:00',
    end: '15:00',
    days: [5],
    place: 's401',
  },
  {
    id: 'fysdks',
    navn: 'FYSDKS preop. ACL',
    type: 'poliklinikk',
    start: '09:30',
    end: '10:00',
    days: [1],
    place: 's401',
  },
  {
    id: 'korsband',
    navn: 'Korsbåndgruppe',
    type: 'poliklinikk',
    start: '08:30',
    end: '09:30',
    days: [1, 3],
    place: 'treningssal',
  },
  {
    id: 'ortger',
    navn: 'Ort-ger møte',
    type: 'mote',
    start: '08:45',
    end: '10:15',
    days: [2, 4],
    place: 'moterom',
  },
];

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Navnet på en poliklinikk, eller et gammelt fast teammøte som noen la inn selv før 11. des. */
export const clinicName = (id: string | undefined) =>
  CLINICS.find((c) => c.id === id)?.navn ?? DEFAULT_MEETINGS.find((m) => m.id === id)?.name;
