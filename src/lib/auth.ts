// Nettversjon: getAuth husker innloggingen i nettleseren (IndexedDB) av seg selv.
// Mobilversjonen ligger i auth.native.ts.
import { getAuth, type Auth } from 'firebase/auth';

import { app, firebaseConfigMissing } from './firebaseApp';

// null hvis .env mangler, så appen viser en feilmelding i stedet for å krasje.
export const auth: Auth | null = firebaseConfigMissing ? null : getAuth(app);
