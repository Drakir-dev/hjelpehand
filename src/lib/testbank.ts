import { Linking } from 'react-native';

/**
 * Testbank Fysio utvikles i Rikards eget repo og ligger på GitHub Pages (Rikard 8. des), så
 * teamet alltid får nyeste versjon. Den er helt adskilt fra Hjelpe(h)ånd og databasen.
 */
export const TESTBANK_URL = 'https://drakir-dev.github.io/testbank/';

/** Åpner Testbank Fysio i nettleseren (ny fane, eller nettleservindu fra hjemskjerm-appen). */
export function openTestbank() {
  Linking.openURL(TESTBANK_URL);
}
