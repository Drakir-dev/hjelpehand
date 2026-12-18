// Nettversjonen: telefonen viser «Ta bilde» eller «Bildebibliotek». Bildet beskjæres til et
// kvadrat i midten, gjøres lite (PHOTO_SIZE) og lagres som JPEG-data, aldri originalen.
import { centerSquare, MAX_PHOTO_CHARS, PHOTO_SIZE, validPhoto } from './photo';

export const photoAvailable = typeof document !== 'undefined';

export function chooseFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
      input.remove();
    };
    // Avbrutt valg: noen nettlesere sier ikke fra, da blir løftet bare liggende.
    input.addEventListener('cancel', () => {
      resolve(null);
      input.remove();
    });
    document.body.appendChild(input);
    input.click();
  });
}

export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Kunne ikke lese bildet'));
    };
    img.src = url;
  });
}

/** Lager det lille bildet. Gir null hvis man avbryter; kaster feil hvis bildet ikke kan leses. */
export async function pickPhoto(): Promise<string | null> {
  const file = await chooseFile();
  if (!file) return null;
  const img = await loadImage(file);
  const { x, y, side } = centerSquare(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Ingen tegneflate');
  ctx.drawImage(img, x, y, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  for (const q of [0.8, 0.65, 0.5, 0.35]) {
    const data = canvas.toDataURL('image/jpeg', q);
    if (data.length <= MAX_PHOTO_CHARS && validPhoto(data)) return data;
  }
  throw new Error('Bildet ble for stort');
}
