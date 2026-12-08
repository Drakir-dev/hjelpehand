// Statusene med tekst og farge. Tekst i tillegg til farge (fargeblinde).
import type { ShownStatus, Status } from '@/lib/workDay';

export const STATUS_ORDER: Status[] = ['ledig', 'opptatt', 'pause', 'ikke_pa_jobb'];

/** color = sterk farge, tint = lys bakgrunn, textOn = tekst på sterk farge. */
export const STATUS_INFO: Record<
  ShownStatus,
  { label: string; color: string; tint: string; textOn: string }
> = {
  ledig: { label: 'Ledig', color: '#15803D', tint: '#DCFCE7', textOn: '#FFFFFF' },
  opptatt: { label: 'Opptatt', color: '#DC2626', tint: '#FEE2E2', textOn: '#FFFFFF' },
  pause: { label: 'Pause', color: '#EAB308', tint: '#FEF9C3', textOn: '#1F2937' },
  ikke_pa_jobb: { label: 'Ikke på jobb', color: '#64748B', tint: '#F1F5F9', textOn: '#FFFFFF' },
  usikker: { label: 'Usikker', color: '#94A3B8', tint: '#F1F5F9', textOn: '#FFFFFF' },
};
