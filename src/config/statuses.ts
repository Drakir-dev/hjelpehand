// Statusene med tekst og farge. Tekst i tillegg til farge (fargeblinde).
import type { ShownStatus, Status } from '@/lib/workDay';

export const STATUS_ORDER: Status[] = ['ledig', 'opptatt', 'pause', 'ikke_pa_jobb'];

export const STATUS_INFO: Record<ShownStatus, { label: string; color: string; textOn: string }> = {
  ledig: { label: 'Ledig', color: '#1B873F', textOn: '#FFFFFF' },
  opptatt: { label: 'Opptatt', color: '#C62828', textOn: '#FFFFFF' },
  pause: { label: 'Pause', color: '#F2C200', textOn: '#1A1A1A' },
  ikke_pa_jobb: { label: 'Ikke på jobb', color: '#757575', textOn: '#FFFFFF' },
  usikker: { label: 'Usikker', color: '#9E9E9E', textOn: '#FFFFFF' },
};
