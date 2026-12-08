import { Linking, Platform } from 'react-native';

/** Testbank Fysio ligger som en egen, frittstående side (public/testbank.html). */
export const TESTBANK_PATH = '/testbank.html';

/**
 * Åpner Testbank Fysio. På nett i samme vindu (også fra hjemskjerm-appen), med «← Hjelpe(h)ånd»
 * øverst for å komme tilbake. Siden lagrer og sender ingenting.
 */
export function openTestbank() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.location.assign(TESTBANK_PATH);
  } else {
    Linking.openURL(`https://hjelphand.web.app${TESTBANK_PATH}`);
  }
}
