// Nettversjonen: telefonen viser «Ta bilde» eller «Bildebibliotek». Bildet gjøres mindre
// (lengste side CHAT_IMG_MAX_SIDE) og lagres som ny JPEG. Originalen lastes aldri opp, og når
// bildet tegnes på nytt, forsvinner skjult info som GPS-posisjon og kameradata.
import { CHAT_IMG_MAX_SIDE, fitSize, validChatImg } from './chatImage';
import { chooseFile, loadImage } from './pickPhoto.web';

export const chatImageAvailable = typeof document !== 'undefined';

export type PickedImage = { img: string; w: number; h: number };

/** Gir null hvis man avbryter; kaster feil hvis bildet ikke kan leses. */
export async function pickChatImage(): Promise<PickedImage | null> {
  const file = await chooseFile();
  if (!file) return null;
  const img = await loadImage(file);
  // Prøv full størrelse først, så mindre hvis bildet blir for stort.
  for (const max of [CHAT_IMG_MAX_SIDE, 960, 720]) {
    const { w, h } = fitSize(img.naturalWidth, img.naturalHeight, max);
    if (!w || !h) break;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Ingen tegneflate');
    ctx.drawImage(img, 0, 0, w, h);
    for (const q of [0.75, 0.6, 0.45]) {
      const data = canvas.toDataURL('image/jpeg', q);
      if (validChatImg(data)) return { img: data, w, h };
    }
  }
  throw new Error('Bildet ble for stort');
}
