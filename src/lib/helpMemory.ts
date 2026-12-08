// Husker på denne enheten hva jeg har hjulpet med (valgt 8. des, design F):
// - «Jeg kommer» setter meg Opptatt. Da husker vi forespørselen, så appen kan spørre
//   «Ferdig – sett meg Ledig» også etter at den som spurte har avsluttet.
// - «Ferdig» skjuler hjelpekortet, også etter omstart av appen.
// Lagres lokalt (AsyncStorage / nettleserlagring), aldri i Firestore.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import type { Status } from '@/lib/workDay';

export type HelpMemory = {
  /** Forespørsler der «Jeg kommer» satte meg Opptatt: id → tidspunkt (ms). */
  busy: Record<string, number>;
  /** Forespørsler jeg har trykket «Ferdig» på. */
  done: string[];
};

export const EMPTY_MEMORY: HelpMemory = { busy: {}, done: [] };
const MAX_DONE = 50;

/**
 * Glemmer «Opptatt fordi jeg hjelper» når jeg selv har byttet status etterpå
 * (status er ikke lenger Opptatt, og den ble endret etter at jeg sa «Jeg kommer»).
 */
export function pruneBusy(mem: HelpMemory, status: Status, updatedAt: Date): HelpMemory {
  if (status === 'opptatt') return mem;
  const t = updatedAt.getTime();
  const busy = Object.fromEntries(Object.entries(mem.busy).filter(([, at]) => at >= t));
  return Object.keys(busy).length === Object.keys(mem.busy).length ? mem : { ...mem, busy };
}

export function markBusy(mem: HelpMemory, id: string, at: number): HelpMemory {
  return { ...mem, busy: { ...mem.busy, [id]: at } };
}

/** «Ferdig» eller «Fortsatt opptatt»: ikke spør mer om denne. */
export function markDone(mem: HelpMemory, ids: string[]): HelpMemory {
  const busy = { ...mem.busy };
  for (const id of ids) delete busy[id];
  const done = [...mem.done.filter((d) => !ids.includes(d)), ...ids].slice(-MAX_DONE);
  return { busy, done };
}

function parse(raw: string | null): HelpMemory {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v && typeof v.busy === 'object' && Array.isArray(v.done)) return v as HelpMemory;
  } catch {
    // Ødelagt lagring: start på nytt.
  }
  return EMPTY_MEMORY;
}

export function useHelpMemory(team: string, uid: string) {
  const key = `hjelpehand.hjelp.${team}.${uid}`;
  const [mem, setMem] = useState<HelpMemory>(EMPTY_MEMORY);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key)
      .then((raw) => alive && setMem(parse(raw)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key]);

  const update = useCallback(
    (change: (m: HelpMemory) => HelpMemory) => {
      setMem((cur) => {
        const next = change(cur);
        if (next !== cur) AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [key],
  );

  return [mem, update] as const;
}
