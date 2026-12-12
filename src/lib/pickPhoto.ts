// Expo Go: bildevalg krever egen modul, så profilbilde er bare i nettversjonen (som teamet bruker).
export const photoAvailable = false;

export async function pickPhoto(): Promise<string | null> {
  return null;
}
