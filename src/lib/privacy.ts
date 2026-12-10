// Felles sperre for fritekst: stopper noe som ligner et fødselsnummer (11 siffer). De seks
// første kan stå som dato (01.01.90, 01-01-90, 01/01/90), og det kan stå mellomrom, punktum,
// bindestrek eller skråstrek før de fem siste (gjennomgang 10. des). Brukes i alle fritekstfelt,
// visningsnavn og nye steder, og samme mønster står i reglene (`noIdNumber`).

export const ID_NUMBER_MESSAGE = 'Dette ligner et fødselsnummer. Ikke skriv pasientinformasjon.';

/** Sann hvis teksten inneholder noe som ligner et fødselsnummer. */
export function looksLikeIdNumber(text: string): boolean {
  return /\d{2}[-./ ]?\d{2}[-./ ]?\d{2}[-./\s]*\d{5}/.test(text);
}

/** Feilmelding for teksten, eller null når den er grei. */
export const privacyProblem = (text: string): string | null =>
  looksLikeIdNumber(text) ? ID_NUMBER_MESSAGE : null;

/** Sann hvis en annen i teamet allerede har dette navnet (store/små bokstaver og mellomrom likt). */
export function sameNameTaken(name: string, otherNames: string[]): boolean {
  const norm = (n: string) => n.trim().replace(/\s+/g, ' ').toLocaleLowerCase('nb');
  const mine = norm(name);
  return otherNames.some((n) => norm(n) === mine);
}
