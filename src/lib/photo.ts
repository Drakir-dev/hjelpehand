// Profilbilde (Rikard 12. des): små JPEG-bilder som data-adresse i Firestore (Storage krever
// betalt plan). Ren logikk, testes i tests/photo.test.ts. Selve bildevalget er i pickPhoto.*.ts.

/** Bildet lagres som et kvadrat i denne størrelsen (piksler). Nok til rundingene i appen. */
export const PHOTO_SIZE = 160;

/** Største lagrede bilde (tegn i data-adressen). Samme grense i reglene. */
export const MAX_PHOTO_CHARS = 60_000;

const PREFIX = 'data:image/jpeg;base64,';

/** Er dette et gyldig, lite bilde som kan lagres? */
export function validPhoto(img: unknown): img is string {
  return (
    typeof img === 'string' &&
    img.length <= MAX_PHOTO_CHARS &&
    img.startsWith(PREFIX) &&
    /^[A-Za-z0-9+/=]+$/.test(img.slice(PREFIX.length))
  );
}

/** Utsnittet i midten av et bilde som blir kvadratet (beskjæring før forminsking). */
export function centerSquare(w: number, h: number): { x: number; y: number; side: number } {
  const side = Math.min(w, h);
  return { x: Math.round((w - side) / 2), y: Math.round((h - side) / 2), side };
}
