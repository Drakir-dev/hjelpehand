// Logger inn anonymt første gang, og gir tilbake brukeren.
// Firebase husker brukeren, så samme ID kommer tilbake neste gang appen åpnes.
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';

import { auth } from './auth';

type AuthState =
  | { status: 'laster' }
  | { status: 'innlogget'; user: User }
  | { status: 'feil'; message: string };

export function useAnonymousUser(): AuthState {
  const [state, setState] = useState<AuthState>(
    auth === null
      ? { status: 'feil', message: 'Firebase-oppsett mangler (.env).' }
      : { status: 'laster' },
  );

  useEffect(() => {
    const a = auth;
    if (a === null) return;
    return onAuthStateChanged(a, (user) => {
      if (user) {
        setState({ status: 'innlogget', user });
        return;
      }
      signInAnonymously(a).catch((e: unknown) => {
        const code = (e as { code?: string }).code ?? 'ukjent';
        setState({ status: 'feil', message: `Kunne ikke logge inn (${code}).` });
      });
    });
  }, []);

  return state;
}
