// Bytter tekststørrelse i appen (Meny → Utseende). Valget huskes på enheten, og appen lastes
// på nytt så alle skriftnivåene får ny størrelse.
import { Platform } from 'react-native';

import { TEXT_SIZE_KEY, type TextSizeId } from '@/config/typography';

export const textSizeAvailable = Platform.OS === 'web';

export function setTextSize(id: TextSizeId) {
  if (typeof window === 'undefined') return;
  try {
    if (id === 'normal') window.localStorage.removeItem(TEXT_SIZE_KEY);
    else window.localStorage.setItem(TEXT_SIZE_KEY, id);
  } catch {
    return;
  }
  window.location.reload();
}
