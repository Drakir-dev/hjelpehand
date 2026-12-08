// Kolleger som ikke har brukt appen på lenge skjules fra listen (valgt 8. des).
// `updatedAt` oppdateres hver gang man endrer status eller åpner appen en ny arbeidsdag.

export const INACTIVE_DAYS = 14;

export function isInactive(updatedAt: Date, now: Date): boolean {
  return now.getTime() - updatedAt.getTime() > INACTIVE_DAYS * 24 * 60 * 60 * 1000;
}
