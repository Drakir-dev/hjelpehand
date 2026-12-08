// Hurtigknappene under «Be om hjelp». Ingen fritekst (aldri pasientinformasjon).
// Nye typer må også legges inn i firestore.rules (kind-listen).
export type HelpKind = 'forflytning' | 'to_personsloft' | 'sporsmal' | 'annet';

export const HELP_KINDS: { id: HelpKind; navn: string }[] = [
  { id: 'forflytning', navn: 'Forflytning' },
  { id: 'to_personsloft', navn: 'To-personsløft' },
  { id: 'sporsmal', navn: 'Spørsmål' },
  { id: 'annet', navn: 'Annet' },
];

export function helpKindName(id: string): string {
  return HELP_KINDS.find((k) => k.id === id)?.navn ?? 'Hjelp';
}
