// Sjekker om nettappen er åpnet fra hjemskjermen, og hvilken telefon det er.
import { Platform } from 'react-native';

export type HomeScreenHint = 'iphone' | 'android' | null;

/**
 * Hvilket hjemskjerm-tips som skal vises på Velkommen-skjermen.
 * null: ikke nettleser, allerede åpnet fra hjemskjermen, eller PC.
 */
export function homeScreenHint(): HomeScreenHint {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true;
  if (standalone) return null;
  const ua = window.navigator.userAgent;
  // iPad med nyere iPadOS later som den er en Mac, men har berøringsskjerm.
  const isIos =
    /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (isIos) return 'iphone';
  if (/Android/.test(ua)) return 'android';
  return null;
}
