// Nettversjon: getAuth husker innloggingen i nettleseren (IndexedDB) av seg selv.
// Mobilversjonen ligger i auth.native.ts.
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';

import { app, firebaseConfigMissing, useEmulators } from './firebaseApp';

// null hvis .env mangler, så appen viser en feilmelding i stedet for å krasje.
export const auth: Auth | null = firebaseConfigMissing ? null : getAuth(app);

if (auth && useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
