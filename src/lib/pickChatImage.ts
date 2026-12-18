// Expo Go: bildevalg krever egen modul, så bilder i chatten sendes bare fra nettversjonen
// (som teamet bruker). Bilder fra andre vises likevel.
export const chatImageAvailable = false;

export type PickedImage = { img: string; w: number; h: number };

export async function pickChatImage(): Promise<PickedImage | null> {
  return null;
}
