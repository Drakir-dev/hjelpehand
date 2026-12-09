// Sjekker om nettappen er åpnet fra hjemskjermen, og hvilken telefon/nettleser det er.
// Viktig fordi innloggingen ligger i nettleserens lagring (se CLAUDE.md «Personvern»):
// - iPhone: hjemskjerm-appen har egen lagring, adskilt fra Safari. Blir man med i Safari
//   og legger appen på hjemskjermen etterpå, blir man en ny bruker der.
//   Safari sletter dessuten lagringen etter 7 dager uten bruk (hjemskjerm-appen gjør ikke det).
// - App-nettlesere (Messenger, Instagram, Google-appen, Android-«wv») har egen lagring
//   og kan ikke legge appen på hjemskjermen.
import { Platform } from 'react-native';

import { deviceKindFrom } from './device';

/**
 * 'iphone' / 'android': vanlig nettleser på telefon, ikke åpnet fra hjemskjermen.
 * 'inapp-iphone' / 'inapp-android': lenken er åpnet inne i en annen app.
 * null: Expo Go, åpnet fra hjemskjermen, eller PC.
 */
export type HomeScreenHint = 'iphone' | 'android' | 'inapp-iphone' | 'inapp-android' | null;

const IN_APP =
  /FBAN|FBAV|FB_IAB|Messenger|Instagram|LinkedInApp|Snapchat|Line\/|MicroMessenger|GSA\/|; wv\)/;

export function homeScreenHintFrom(
  userAgent: string,
  standalone: boolean,
  touchPoints = 0,
): HomeScreenHint {
  if (standalone) return null;
  const kind = deviceKindFrom(userAgent, touchPoints);
  if (kind === 'pc') return null;
  if (IN_APP.test(userAgent)) return kind === 'iphone' ? 'inapp-iphone' : 'inapp-android';
  return kind;
}

/** Hvilket hjemskjerm-tips som skal vises på Velkommen-skjermen. */
export function homeScreenHint(): HomeScreenHint {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true;
  return homeScreenHintFrom(
    window.navigator.userAgent,
    standalone === true,
    navigator.maxTouchPoints ?? 0,
  );
}

/**
 * Skal navnefeltet ligge bak «Bruk nettleseren likevel»? Ja når det å bli med her
 * nesten sikkert gir en bruker som mistes (iPhone i Safari, eller app-nettleser).
 */
export function shouldHoldBackJoin(hint: HomeScreenHint): boolean {
  return hint === 'iphone' || hint === 'inapp-iphone' || hint === 'inapp-android';
}
