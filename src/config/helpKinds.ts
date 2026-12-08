// Hurtigknappene under «Be om hjelp». Ingen fritekst (aldri pasientinformasjon).
// Nye typer må også legges inn i firestore.rules (kind-listen).
// «Tungt løft» kan ha 1–4 hjelpere, alle andre har én. «To-personsløft» er slått sammen med
// «Tungt løft» (valgt 8. des), men står fortsatt i typen og reglene for gamle forespørsler.
export type HelpKind =
  | 'forflytning'
  | 'to_personsloft'
  | 'pasienter'
  | 'tung'
  | 'sporsmal'
  | 'annet';

export const HELP_KINDS: { id: HelpKind; navn: string }[] = [
  { id: 'forflytning', navn: 'Forflytning' },
  { id: 'tung', navn: 'Tungt løft' },
  { id: 'pasienter', navn: 'Noen må ta pasienter' },
  { id: 'sporsmal', navn: 'Spørsmål' },
  { id: 'annet', navn: 'Annet' },
];

/** Valg for «Noen må ta pasienter» (jeg trenger at andre tar X av mine pasienter). Bare et antall, aldri hvem pasientene er. */
export const PATIENT_COUNTS = [1, 2, 3, 4, 5, 6];
export const MAX_PATIENT_COUNT = 10;

/** Typene som kan ha en kort tekst (valgt 8. des). Samme liste som i firestore.rules. */
export const NOTE_KINDS: HelpKind[] = ['sporsmal', 'annet'];
export const MAX_NOTE_LENGTH = 80;

/** Valg for «Tungt løft»: hvor mange hjelpere som trengs (1 = to-personsløft). */
export const HELPER_COUNTS = [1, 2, 3, 4];

export function helpKindName(id: string, count?: number, helpersNeeded?: number): string {
  if (id === 'tung' && helpersNeeded && helpersNeeded > 1) {
    return `Tungt løft, trenger ${helpersNeeded}`;
  }
  if (id === 'to_personsloft') return 'To-personsløft';
  if (id === 'pasienter' && count) {
    return count === 1 ? 'Trenger at noen tar 1 pasient' : `Trenger at noen tar ${count} pasienter`;
  }
  return HELP_KINDS.find((k) => k.id === id)?.navn ?? 'Hjelp';
}
