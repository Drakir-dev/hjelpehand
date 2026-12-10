// Nettversjon: innloggingen huskes i nettleseren (IndexedDB, ellers localStorage), som med getAuth.
// Mobilversjonen ligger i auth.native.ts.
//
// Vi bruker initializeAuth i stedet for getAuth (10. des): getAuth tar med støtte for innlogging
// med Google-vindu, og på iPhone og andre mobiler laster den da et skript fra apis.google.com og
// en skjult ramme med en gang appen åpnes. Appen bruker bare anonym innlogging, så det trengs ikke.
// Det gir raskere start og fjerner kilden til «Script error.» i feilrapportene.
// Samme lagring og rekkefølge som getAuth, så ingen blir logget ut.
import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';

import { app, firebaseConfigMissing, useEmulators } from './firebaseApp';

// null hvis .env mangler, så appen viser en feilmelding i stedet for å krasje.
export const auth: Auth | null = firebaseConfigMissing
  ? null
  : initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
    });

if (auth && useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
