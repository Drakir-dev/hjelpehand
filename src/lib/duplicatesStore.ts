// Lokalt minne for «Nei, vi er to som heter Kari» (se duplicates.ts).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/** Gamle brukere jeg har sagt «Nei, det er ikke meg» om (huskes på enheten). */
export function useNotMe(team: string, uid: string) {
  const key = `hjelpehand.notMe.${team}.${uid}`;
  const [list, setList] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!alive) return;
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        setList(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []);
      })
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [key]);
  const add = useCallback(
    (oldUid: string) => {
      setList((prev) => {
        const next = [...(prev ?? []), oldUid];
        AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [key],
  );
  // null = ikke lest ennå (da spør vi ikke).
  return { notMe: list, addNotMe: add };
}
