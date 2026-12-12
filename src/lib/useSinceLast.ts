// Husker når appen sist var i bruk på denne telefonen (aldri i Firestore), og gir tidspunktet
// «Siden sist»-linja skal telle fra når man kommer tilbake etter minst 30 min (AWAY_MS).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { AWAY_MS } from './sinceLast';

/** Hvor ofte «sist i bruk» lagres mens appen er åpen (bare på telefonen). */
const SAVE_EVERY_MS = 5 * 60_000;

export function useSinceLast(team: string, uid: string) {
  const key = `hjelpehand.sistBrukt.${team}.${uid}`;
  const [since, setSince] = useState<number | null>(null);
  const lastActive = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    const save = () => {
      const t = Date.now();
      lastActive.current = t;
      AsyncStorage.setItem(key, String(t)).catch(() => {});
    };
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!alive) return;
        const before = raw ? Number(raw) : NaN;
        if (Number.isFinite(before) && Date.now() - before >= AWAY_MS) setSince(before);
        save();
      })
      .catch(() => save());
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') save();
    }, SAVE_EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        const before = lastActive.current;
        if (before !== null && Date.now() - before >= AWAY_MS) setSince(before);
      }
      save();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [key]);

  const dismiss = useCallback(() => setSince(null), []);
  return { since, dismiss };
}
