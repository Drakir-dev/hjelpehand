// Frivillig telefonnummer, så kollegaer kan ringe hverandre fra appen.
import { Linking } from 'react-native';

/** Rydder mellomrom og bindestreker: «+47 912 34 567» → «+4791234567». */
export function cleanPhone(raw: string): string {
  return raw.replace(/[\s-]/g, '');
}

/** 8–15 siffer, kan starte med +. Samme regel som i firestore.rules. */
export function isValidPhone(raw: string): boolean {
  return /^\+?[0-9]{8,15}$/.test(cleanPhone(raw));
}

/** Viser norske nummer som «912 34 567». */
export function formatPhone(phone: string): string {
  const m = /^(\+47)?(\d{3})(\d{2})(\d{3})$/.exec(phone);
  return m ? `${m[2]} ${m[3]} ${m[4]}` : phone;
}

export function callPhone(phone: string) {
  return Linking.openURL(`tel:${phone}`).catch(() => {});
}
