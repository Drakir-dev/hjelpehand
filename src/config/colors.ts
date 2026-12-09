// `colors` brukes av alle komponentene. På nett peker hver farge på en CSS-variabel
// (se theme.ts), så lys/mørk modus byttes uten ny tegning. I Expo Go: bare lyse farger.
import { Platform } from 'react-native';

import '@/lib/themeMode';
import { cssVarName, lightPalette, type Palette } from '@/config/theme';

function webColors(): Palette {
  const out = {} as Palette;
  for (const k of Object.keys(lightPalette) as (keyof Palette)[]) {
    out[k] = `var(${cssVarName(k)})`;
  }
  return out;
}

export const colors: Palette = Platform.OS === 'web' ? webColors() : lightPalette;
