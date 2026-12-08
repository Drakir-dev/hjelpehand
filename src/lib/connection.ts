// Kontakt med serveren: viser en tydelig melding når nettet er borte eller lytting feiler.
// Firestore kobler seg til igjen av seg selv når nettet kommer tilbake, men en lytter som har
// fått en feil (f.eks. brukt opp gratiskvoten) starter ikke igjen. Da må appen lastes på nytt.
import { useEffect, useState } from 'react';

export type ConnectionProblem = null | 'uten_nett' | 'kvote' | 'feil';

type State = { fromCache: boolean; browserOffline: boolean; error: 'kvote' | 'feil' | null };

let state: State = { fromCache: false, browserOffline: false, error: null };
const listeners = new Set<() => void>();

function update(patch: Partial<State>) {
  const next = { ...state, ...patch };
  if (
    next.fromCache === state.fromCache &&
    next.browserOffline === state.browserOffline &&
    next.error === state.error
  ) {
    return;
  }
  state = next;
  listeners.forEach((l) => l());
}

/** Kalles fra en lytter (onSnapshot) som får feil. */
export function reportListenError(e: unknown) {
  const code = (e as { code?: string } | null)?.code;
  update({ error: code === 'resource-exhausted' ? 'kvote' : 'feil' });
}

/** Kalles med `snap.metadata.fromCache` fra medlemslisten: true = ikke i kontakt med serveren. */
export function reportFromCache(fromCache: boolean) {
  update({ fromCache });
}

/** Nullstiller feil (før appen lastes på nytt). */
export function clearListenError() {
  update({ error: null });
}

/** Ren funksjon (testes): hvilken melding som skal vises. */
export function problemFrom(s: State, cacheLongEnough: boolean): ConnectionProblem {
  if (s.error) return s.error;
  if (s.browserOffline) return 'uten_nett';
  if (s.fromCache && cacheLongEnough) return 'uten_nett';
  return null;
}

/** Hold øye med nettleserens «online/offline» (bare nett). */
function watchBrowser(): () => void {
  // Bare i nettleseren (React Native har ikke navigator.onLine). Ingen react-native-import her,
  // så filen kan testes og brukes fra requests.ts/places.ts.
  if (
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function' ||
    typeof navigator === 'undefined' ||
    typeof navigator.onLine !== 'boolean'
  ) {
    return () => {};
  }
  const set = () => update({ browserOffline: navigator.onLine === false });
  set();
  window.addEventListener('online', set);
  window.addEventListener('offline', set);
  return () => {
    window.removeEventListener('online', set);
    window.removeEventListener('offline', set);
  };
}

/** Problemet som skal vises nå. Uten kontakt vises først etter noen sekunder, så det ikke blinker. */
export function useConnectionProblem(delayMs = 6000): ConnectionProblem {
  const [snapshot, setSnapshot] = useState(state);
  const [cacheLongEnough, setCacheLongEnough] = useState(false);

  useEffect(() => {
    const l = () => setSnapshot(state);
    listeners.add(l);
    const stop = watchBrowser();
    l();
    return () => {
      listeners.delete(l);
      stop();
    };
  }, []);

  useEffect(() => {
    setCacheLongEnough(false);
    if (!snapshot.fromCache) return;
    const t = setTimeout(() => setCacheLongEnough(true), delayMs);
    return () => clearTimeout(t);
  }, [snapshot.fromCache, delayMs]);

  return problemFrom(snapshot, cacheLongEnough);
}
