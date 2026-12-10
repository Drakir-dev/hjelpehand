// Kort stedsliste i «Be om hjelp» (Rikard 10. des): de stedene man bruker mest vises først,
// resten ligger under «Flere steder». Huskes bare på denne enheten (AsyncStorage /
// nettleserlagring), aldri i Firestore.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { splitRoom } from '../config/places';
import type { Place } from './places';

/** Hvor mange steder som vises før «Flere steder». */
export const SHORT_COUNT = 6;
const MAX_RECENT = 10;

/** De fire postene og Gymsal fyller opp lista når man ikke har brukt noe ennå. */
const DEFAULT_FIRST = ['s105', 's205', 's305', 's401', 'treningssal'];

/** Legger et sted (uten rom) først i «sist brukt». */
export function addRecent(recent: string[], id: string): string[] {
  const base = splitRoom(id).base;
  if (!base) return recent;
  if (recent[0] === base) return recent;
  return [base, ...recent.filter((r) => r !== base)].slice(0, MAX_RECENT);
}

/**
 * Deler stedene i en kort liste (valgt sted, sist brukte, så postene og Gymsal) og resten.
 * Rekkefølgen i den korte lista følger stedslista, så knappene ikke hopper rundt.
 */
export function splitPlaces(
  places: Place[],
  current: string | null,
  recent: string[],
  count = SHORT_COUNT,
): { first: Place[]; rest: Place[] } {
  const known = new Set(places.map((p) => p.id));
  const wanted: string[] = [];
  const base = current ? splitRoom(current).base : null;
  for (const id of [base, ...recent, ...DEFAULT_FIRST, ...places.map((p) => p.id)]) {
    if (id && known.has(id) && !wanted.includes(id)) wanted.push(id);
    if (wanted.length >= count) break;
  }
  return {
    first: places.filter((p) => wanted.includes(p.id)),
    rest: places.filter((p) => !wanted.includes(p.id)),
  };
}

function parse(raw: string | null): string[] {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (Array.isArray(v)) return v.filter((x) => typeof x === 'string').slice(0, MAX_RECENT);
  } catch {
    // Ødelagt lagring: start på nytt.
  }
  return [];
}

export function useRecentPlaces(team: string, uid: string) {
  const key = `hjelpehand.steder.${team}.${uid}`;
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key)
      .then((raw) => alive && setRecent(parse(raw)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key]);

  const remember = useCallback(
    (id: string) => {
      setRecent((cur) => {
        const next = addRecent(cur, id);
        if (next !== cur) AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [key],
  );

  return [recent, remember] as const;
}
