// Statusene med tekst og farge. Tekst i tillegg til farge (fargeblinde).
import { colors } from '@/config/colors';
import type { ShownStatus, Status } from '@/lib/workDay';

export const STATUS_ORDER: Status[] = ['ledig', 'opptatt', 'pause', 'ikke_pa_jobb'];

/** color = sterk farge, tint = lys bakgrunn, textOn = tekst på sterk farge. */
export const STATUS_INFO: Record<
  ShownStatus,
  { label: string; color: string; tint: string; textOn: string }
> = {
  ledig: { label: 'Ledig', color: '#15803D', tint: colors.greenTint, textOn: '#FFFFFF' },
  opptatt: { label: 'Opptatt', color: '#DC2626', tint: colors.redBg, textOn: '#FFFFFF' },
  pause: { label: 'Pause', color: '#EAB308', tint: colors.pauseTint, textOn: '#1F2937' },
  ikke_pa_jobb: { label: 'Borte', color: '#64748B', tint: colors.neutralBg, textOn: '#FFFFFF' },
  usikker: { label: 'Usikker', color: '#78716C', tint: colors.neutralBg, textOn: '#FFFFFF' },
};
