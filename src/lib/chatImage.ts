// Bilder i teamchatten (Rikard 18. des, valgt: «bilder som slettes etter 7 dager»).
// Storage krever betalt plan, så bildet lagres som forminsket JPEG-data i et eget dokument
// `teams/{team}/chatImages/{id}` = { uid, img, w, h, at }. Meldingen har bare id-en (`img`).
// Ingen video: et Firestore-dokument kan være maks 1 MiB. Ren logikk, testes i tests/chatImage.test.ts.

/** Lengste side på bildet som lagres (piksler). Nok til å se detaljer på telefonen. */
export const CHAT_IMG_MAX_SIDE = 1280;

/** Største lagrede bilde (tegn i data-adressen, ca. 300 kB). Samme grense i reglene. */
export const MAX_CHAT_IMG_CHARS = 400_000;

/** Bildene slettes etter så mange dager (meldingen blir stående med «Bildet er slettet»). */
export const CHAT_IMG_DAYS = 7;

const PREFIX = 'data:image/jpeg;base64,';

/** Er dette et gyldig JPEG-bilde som er lite nok til å lagres? */
export function validChatImg(img: unknown): img is string {
  return (
    typeof img === 'string' &&
    img.length <= MAX_CHAT_IMG_CHARS &&
    img.startsWith(PREFIX) &&
    /^[A-Za-z0-9+/=]+$/.test(img.slice(PREFIX.length))
  );
}

/** Id-en til et bildedokument (Firestores automatiske id-er er 20 tegn). */
export const validImgId = (id: unknown): id is string =>
  typeof id === 'string' && /^[A-Za-z0-9]{20}$/.test(id);

/** Ny størrelse som får plass innenfor `max` på lengste side (gjør aldri bildet større). */
export function fitSize(w: number, h: number, max = CHAT_IMG_MAX_SIDE): { w: number; h: number } {
  if (w <= 0 || h <= 0) return { w: 0, h: 0 };
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** Størrelsen bildet vises i i chatten: maks `maxW` bredt og `maxH` høyt. */
export function displaySize(
  w: number,
  h: number,
  maxW = 240,
  maxH = 300,
): { width: number; height: number } {
  if (w <= 0 || h <= 0) return { width: maxW, height: Math.round(maxW * 0.75) };
  const scale = Math.min(maxW / w, maxH / h, 1);
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

/** Er bildet så gammelt at det skal slettes? */
export function imgExpired(at: Date, now: Date = new Date()): boolean {
  return now.getTime() - at.getTime() >= CHAT_IMG_DAYS * 24 * 60 * 60 * 1000;
}

/** Tidspunktet der eldre bilder skal slettes. */
export const imgCutoff = (now: Date = new Date()) =>
  new Date(now.getTime() - CHAT_IMG_DAYS * 24 * 60 * 60 * 1000);
