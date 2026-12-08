// Hurtigknappene under «Be om hjelp». Ingen fritekst (aldri pasientinformasjon).
// Nye typer må også legges inn i firestore.rules (kind-listen).
// «Tung pasient» kan ha 2–4 hjelpere, alle andre har én.
export type HelpKind =
  | 'forflytning'
  | 'to_personsloft'
  | 'pasienter'
  | 'tung'
  | 'sporsmal'
  | 'annet';

export const HELP_KINDS: { id: HelpKind; navn: string }[] = [
  { id: 'forflytning', navn: 'Forflytning' },
  { id: 'to_personsloft', navn: 'To-personsløft' },
  { id: 'pasienter', navn: 'Ta pasienter' },
  { id: 'tung', navn: 'Tung pasient' },
  { id: 'sporsmal', navn: 'Spørsmål' },
  { id: 'annet', navn: 'Annet' },
];

/** Valg for «Ta pasienter». Bare et antall, aldri hvem pasientene er. */
export const PATIENT_COUNTS = [1, 2, 3, 4, 5, 6];
export const MAX_PATIENT_COUNT = 10;

/** Typene som kan ha en kort tekst (valgt 8. des). Samme liste som i firestore.rules. */
export const NOTE_KINDS: HelpKind[] = ['sporsmal', 'annet'];
export const MAX_NOTE_LENGTH = 80;

/** Valg for «Tung pasient»: hvor mange hjelpere som trengs. */
export const HELPER_COUNTS = [2, 3, 4];

export function helpKindName(id: string, count?: number, helpersNeeded?: number): string {
  if (id === 'tung' && helpersNeeded && helpersNeeded > 1) {
    return `Tung pasient, trenger ${helpersNeeded}`;
  }
  if (id === 'pasienter' && count) {
    return count === 1 ? 'Ta 1 pasient' : `Ta ${count} pasienter`;
  }
  return HELP_KINDS.find((k) => k.id === id)?.navn ?? 'Hjelp';
}
