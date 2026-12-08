// Felles sperre for fritekst: stopper noe som ligner et fødselsnummer (11 siffer, evt. med
// mellomrom etter de seks første). Brukes i alle fritekstfelt, og samme mønster står i reglene.

export const ID_NUMBER_MESSAGE = 'Dette ligner et fødselsnummer. Ikke skriv pasientinformasjon.';

/** Sann hvis teksten inneholder noe som ligner et fødselsnummer. */
export function looksLikeIdNumber(text: string): boolean {
  return /\d{6}\s?\d{5}/.test(text);
}

/** Feilmelding for teksten, eller null når den er grei. */
export const privacyProblem = (text: string): string | null =>
  looksLikeIdNumber(text) ? ID_NUMBER_MESSAGE : null;
