// Hurtigknappene under «Be om hjelp». Ingen fritekst (aldri pasientinformasjon).
// Nye typer må også legges inn i firestore.rules (kind-listen).
export type HelpKind = 'forflytning' | 'to_personsloft' | 'pasienter' | 'sporsmal' | 'annet';

export const HELP_KINDS: { id: HelpKind; navn: string }[] = [
  { id: 'forflytning', navn: 'Forflytning' },
  { id: 'to_personsloft', navn: 'To-personsløft' },
  { id: 'pasienter', navn: 'Ta pasienter' },
  { id: 'sporsmal', navn: 'Spørsmål' },
  { id: 'annet', navn: 'Annet' },
];

/** Valg for «Ta pasienter». Bare et antall, aldri hvem pasientene er. */
export const PATIENT_COUNTS = [1, 2, 3, 4, 5, 6];
export const MAX_PATIENT_COUNT = 10;

export function helpKindName(id: string, count?: number): string {
  if (id === 'pasienter' && count) {
    return count === 1 ? 'Ta 1 pasient' : `Ta ${count} pasienter`;
  }
  return HELP_KINDS.find((k) => k.id === id)?.navn ?? 'Hjelp';
}
