// Gjenopprettingskode (Rikard 9. des): én kode per bruker, vist under ⚙ Meny. Med koden kan man
// logge inn som samme bruker på en ny telefon eller i hjemskjerm-appen, så alt følger med.
// Rene funksjoner her (brukes også av varseltjenesten i push/), Firestore i recoveryStore.ts.

/** Uten I, O, 0 og 1, så koden ikke kan leses feil. 32 tegn, 8 tegn lang (ca. 10^12 koder). */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 8;

/** Ny tilfeldig kode, f.eks. «K7QM4XTB». `random` gir tall 0–255 (crypto.getRandomValues). */
export function makeRecoveryCode(random: (n: number) => Uint8Array): string {
  const bytes = random(CODE_LENGTH);
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return code;
}

/** Rydder det man skriver: store bokstaver, uten mellomrom og bindestrek. */
export function normalizeRecoveryCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]+/g, '');
}

export function isValidRecoveryCode(code: string): boolean {
  return new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`).test(code);
}

/** Visning med bindestrek i midten: «K7QM-4XTB». */
export function formatRecoveryCode(code: string): string {
  return code.length === CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
