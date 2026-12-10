// Statusene med tekst og farge. Tekst i tillegg til farge (fargeblinde).
import { colors } from '@/config/colors';
import type { ShownStatus, Status } from '@/lib/workDay';

export const STATUS_ORDER: Status[] = ['ledig', 'opptatt', 'pause', 'ikke_pa_jobb'];

/** color = sterk farge, tint = lys bakgrunn, textOn = tekst på sterk farge. */
export const STATUS_INFO: Record<
  ShownStatus,
  { label: string; color: string; tint: string; textOn: string }
> = {
  // Ahus-profilen (10. des): grønn-700, rød-700, gul-700 og grå.
  ledig: { label: 'Ledig', color: '#006651', tint: colors.greenTint, textOn: '#FFFFFF' },
  opptatt: { label: 'Opptatt', color: '#AF2C2C', tint: colors.redBg, textOn: '#FFFFFF' },
  pause: { label: 'Pause', color: '#FBB04C', tint: colors.pauseTint, textOn: '#002042' },
  ikke_pa_jobb: { label: 'Borte', color: '#5F6B78', tint: colors.neutralBg, textOn: '#FFFFFF' },
  usikker: { label: 'Usikker', color: '#78716C', tint: colors.neutralBg, textOn: '#FFFFFF' },
};
