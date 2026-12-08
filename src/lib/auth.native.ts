// Mobil (Expo Go / Android / iPhone): innloggingen lagres med AsyncStorage,
// så den huskes når appen lukkes. Nettversjonen ligger i auth.ts.
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import * as FirebaseAuth from 'firebase/auth';
import {
  connectAuthEmulator,
  getAuth,
  initializeAuth,
  type Auth,
  type Persistence,
} from 'firebase/auth';

import { app, firebaseConfigMissing, useEmulators } from './firebaseApp';

// getReactNativePersistence finnes bare i React Native-utgaven av firebase/auth,
// som Metro velger automatisk. TypeScript ser nettutgaven, derfor denne omveien.
const { getReactNativePersistence } = FirebaseAuth as unknown as {
  getReactNativePersistence: (storage: typeof ReactNativeAsyncStorage) => Persistence;
};

function createAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(ReactNativeAsyncStorage),
    });
  } catch {
    // Allerede startet (f.eks. etter hurtig omlasting under utvikling).
    return getAuth(app);
  }
}

// null hvis .env mangler, så appen viser en feilmelding i stedet for å krasje.
export const auth: Auth | null = firebaseConfigMissing ? null : createAuth();

if (auth && useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
