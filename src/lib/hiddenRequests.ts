// «Kan ikke nå» (Rikard 9. des): skjuler en forespørsel eller et tilbud bare for meg, uten
// varsel til noen. Huskes lokalt på denne enheten for dagens arbeidsdag, aldri i Firestore.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';

export type Hidden = { day: string; ids: string[] };

const MAX_HIDDEN = 50;
export const NO_HIDDEN: Hidden = { day: '', ids: [] };

/** Skjulte forespørsler i dag (en ny arbeidsdag starter tomt). */
export function hiddenOn(h: Hidden, day: string): string[] {
  return h.day === day ? h.ids : [];
}

export function hideRequest(h: Hidden, day: string, id: string): Hidden {
  const ids = hiddenOn(h, day).filter((x) => x !== id);
  return { day, ids: [...ids, id].slice(-MAX_HIDDEN) };
}

export function parseHidden(raw: string | null): Hidden {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v && typeof v.day === 'string' && Array.isArray(v.ids)) {
      return { day: v.day, ids: v.ids.filter((x: unknown) => typeof x === 'string') };
    }
  } catch {
    // Ødelagt lagring: start på nytt.
  }
  return NO_HIDDEN;
}

export function useHiddenRequests(team: string, uid: string, day: string) {
  const key = `hjelpehand.skjult.${team}.${uid}`;
  const [h, setH] = useState<Hidden>(NO_HIDDEN);
  // Varsler venter til lagringen er lest, så et skjult kort ikke varsler ved oppstart.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key)
      .then((raw) => alive && setH(parseHidden(raw)))
      .catch(() => {})
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [key]);

  const save = useCallback(
    (change: (cur: Hidden) => Hidden) =>
      setH((cur) => {
        const next = change(cur);
        AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
        return next;
      }),
    [key],
  );

  const hide = useCallback((id: string) => save((cur) => hideRequest(cur, day, id)), [save, day]);
  const showAll = useCallback(() => save(() => ({ day, ids: [] })), [save, day]);

  const hidden = useMemo(() => hiddenOn(h, day), [h, day]);
  return { hidden, ready, hide, showAll };
}
