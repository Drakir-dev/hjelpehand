// Lager .env på GitHub (automatisk publisering) fra hemmeligheten FIREBASE_WEB_CONFIG.
// Hemmeligheten er kodebiten fra Firebase-konsollen (const firebaseConfig = { ... }),
// limt inn som den er. Vi plukker ut verdiene og skriver dem som EXPO_PUBLIC_FIREBASE_*.
import { writeFileSync } from 'node:fs';

const raw = process.env.FIREBASE_WEB_CONFIG ?? '';
const KEYS = {
  apiKey: 'API_KEY',
  authDomain: 'AUTH_DOMAIN',
  projectId: 'PROJECT_ID',
  storageBucket: 'STORAGE_BUCKET',
  messagingSenderId: 'MESSAGING_SENDER_ID',
  appId: 'APP_ID',
};

const lines = [];
for (const [key, name] of Object.entries(KEYS)) {
  const m = raw.match(new RegExp(`["']?${key}["']?\\s*[:=]\\s*["']([^"']+)["']`));
  if (m) lines.push(`EXPO_PUBLIC_FIREBASE_${name}=${m[1]}`);
}

const missing = ['apiKey', 'projectId', 'appId'].filter(
  (k) => !lines.some((l) => l.startsWith(`EXPO_PUBLIC_FIREBASE_${KEYS[k]}=`)),
);
if (missing.length) {
  console.error(`FIREBASE_WEB_CONFIG mangler: ${missing.join(', ')}. Se OPPDATERING.md.`);
  process.exit(1);
}
writeFileSync('.env', lines.join('\n') + '\n');
console.log(`Skrev .env med ${lines.length} verdier.`);
