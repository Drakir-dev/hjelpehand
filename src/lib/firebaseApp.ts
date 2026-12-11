// Starter Firebase-appen og Firestore. Verdiene kommer fra .env (se .env.example).
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

/** Sann hvis .env mangler eller er ufullstendig. Da kan appen ikke koble til. */
export const firebaseConfigMissing =
  !firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId;

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
/**
 * På nett huskes data i nettleseren (gjennomgang 10. des): appen viser siste kjente status
 * med en gang, også uten nett, og trenger færre lesinger når den åpnes igjen.
 * Går det ikke (f.eks. privat fane), brukes vanlig minne som før.
 */
function startFirestore(): Firestore {
  if (Platform.OS !== 'web') return getFirestore(app);
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    return getFirestore(app);
  }
}

export const db = startFirestore();

/** Bare for utvikling: EXPO_PUBLIC_USE_EMULATORS=1 kobler til lokale Firebase-emulatorer. */
export const useEmulators = process.env.EXPO_PUBLIC_USE_EMULATORS === '1';
if (useEmulators) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
